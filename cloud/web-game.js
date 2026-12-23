import {isFestive,decemberEvent} from '../ui/ornaments.js'
import { parseTrainerOrder, wallet } from '../ui/trainer.js'
import { deviceAvailable } from './encounter-events.js'
import { decodeAllocation, trainingRules } from '../ui/training.js'
import { captureCategories, catchDifficulty } from '../ui/capture-rates.js'
import { encounterRarities, rarityFor, specialRarities } from '../ui/species-rules.js'
import {gymDay,gymRemaining,gymCount} from '../ui/gym-routes.js'
import { pokemonId, speciesName, readBattleTeams } from './movesets.js'
import { tmCost } from '../ui/tm.js'
import { battleSpecies } from '../dev/battle.js'
import { regionalSpecies } from '../ui/regional-species.js'
import { abilitiesFor, activeAbility } from '../ui/abilities.js'
import { readAbilityRoster } from './ability-roster.js'
import { readCommunityGameData } from './game-data.js'

const regionalBase = new Map(regionalSpecies.map(form => [form.id, form.baseId]))
export function encounterPokemon(id) {
  if (!id) return null
  const baseId = regionalBase.get(id)
  return { id, name: speciesName(id), ...(baseId ? { baseId } : {}) }
}

export const pendingMs = 15_000
const cooldownMs = 5_000
const receiptRetentionMs = 3_600_000
const accountActions = ' FROM account_identities i CROSS JOIN web_game_actions a ON i.viewer_id = a.viewer_id WHERE a.community_id = ? AND i.account_id = ? AND i.detached_at IS NULL '

export async function webActionLock(db, account, community) {
  const now = Date.now()
  const row = await db.prepare('SELECT MAX(CASE WHEN a.result IS NULL AND a.created_at > ? THEN 1 ELSE 0 END) AS pending, MAX(a.finished_at) AS finished' +
    accountActions + 'AND a.created_at > ?').bind(now - pendingMs, community, account, now - pendingMs - cooldownMs).first()
  return { pending: Boolean(row?.pending), cooldown: Math.max(0, (row?.finished ?? 0) + cooldownMs - now) }
}

const actionId = /^[a-f0-9-]{36}$/
const encounterId = /^\d{1,16}:\d{1,12}$/
const viewerId = /^(twitch|kick|tiktok-chat):\d{1,24}$/
const isPlatform = value => ['twitch', 'kick', 'tiktok'].includes(value)

export async function deviceWebGame(db, device, header, onEncounter, drainQueue = true, eventPresence = 0) {
  if (header.length > 2048) return []
  let runtime
  try {
    const data = header.startsWith('v2:')
      ? new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(header.slice(3).replaceAll('-', '+').replaceAll('_', '/')), char => char.charCodeAt(0)))
      : header
    runtime = JSON.parse(data)
  } catch { return [] }
  const id = encounterId.test(runtime?.id ?? '') ? runtime.id : null
  const species = id && Number.isSafeInteger(runtime.speciesId) ? battleSpecies(runtime.speciesId) : null
  const speciesId = species ? runtime.speciesId : null
  const rarity = speciesId ? (specialRarities.has(runtime.rarity) || Object.hasOwn(encounterRarities.weights, runtime.rarity)
    ? runtime.rarity : rarityFor(speciesId, species[5])) : null
  const category = captureCategories.find(entry => entry.names[1] === runtime?.en)
  const difficulty = language => {
    if (!id) return null
    if (category) return category.names[Number(language === 'en')]
    return speciesId ? catchDifficulty(speciesId, specialRarities.has(rarity), language) :
      typeof runtime[language] === 'string' ? runtime[language].slice(0, 40) : null
  }
  const now = Date.now()
  const catchUntil = id && Number.isSafeInteger(runtime.catchUntil) && runtime.catchUntil > 0 && runtime.catchUntil <= now + 86400000 ? runtime.catchUntil : null
  const online = db.prepare(
      'INSERT INTO web_game_runtime (community_id, seen_at, encounter_id, difficulty_en, difficulty_es, shiny, species_id, rarity, catch_until, event_presence) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (community_id) DO UPDATE SET ' +
      'seen_at = excluded.seen_at, encounter_id = excluded.encounter_id, difficulty_en = excluded.difficulty_en, ' +
      'difficulty_es = excluded.difficulty_es, shiny = excluded.shiny, species_id = excluded.species_id, rarity = excluded.rarity, catch_until = excluded.catch_until, event_presence = excluded.event_presence WHERE (excluded.event_presence = 0 AND web_game_runtime.seen_at <= excluded.seen_at - 10000) OR web_game_runtime.event_presence != excluded.event_presence OR ' +
      '((excluded.encounter_id IS NOT NULL OR web_game_runtime.catch_until IS NULL OR web_game_runtime.catch_until > excluded.seen_at) AND (' +
      'web_game_runtime.encounter_id IS NOT excluded.encounter_id OR web_game_runtime.species_id IS NOT excluded.species_id OR web_game_runtime.rarity IS NOT excluded.rarity OR ' +
      'web_game_runtime.difficulty_en IS NOT excluded.difficulty_en OR web_game_runtime.shiny != excluded.shiny OR web_game_runtime.catch_until IS NOT excluded.catch_until))'
    ).bind(device.community_id, now, id, difficulty('en'), difficulty('es'), Number(Boolean(id && runtime.shiny === true)), speciesId, rarity, catchUntil, eventPresence)
  let actions = []
  if (drainQueue) {
    const [, pending] = await db.batch([online, db.prepare('SELECT a.id, a.viewer_id AS viewerId, a.platform, a.command, a.created_at AS queuedAt, a.encounter_id AS encounterId, ' +
      "(SELECT linked.viewer_id FROM account_identities linked WHERE linked.account_id = i.account_id AND linked.detached_at IS NULL " +
      "AND linked.viewer_id LIKE 'twitch:%' ORDER BY linked.viewer_id LIMIT 1) AS twitchId, " +
      "(SELECT linked.viewer_id FROM account_identities linked WHERE linked.account_id = i.account_id AND linked.detached_at IS NULL " +
      "AND linked.viewer_id LIKE 'kick:%' ORDER BY linked.viewer_id LIMIT 1) AS kickId " +
      'FROM web_game_actions a JOIN account_identities i ON i.viewer_id = a.viewer_id ' +
      'WHERE a.community_id = ? AND a.result IS NULL AND a.created_at > ? ORDER BY a.created_at, a.id LIMIT 10')
      .bind(device.community_id, now - 15000)])
    actions = pending.results
    const gyms=[]
    for(const action of actions){
      if(action.command.startsWith('!tp1 ')&&parseTrainerOrder(action.command)?.op==='gym'){
        action.serverDay=gymDay(action.queuedAt)
        gyms.push(action)
      }
      delete action.queuedAt
    }
    if(gyms.length){
      const selections=new Map()
      for(const a of gyms){
        const preset=parseTrainerOrder(a.command).preset
        if(preset)selections.set(a.viewerId,preset)
      }
      const teams=await readBattleTeams(db,device.community_id,[...new Set(gyms.map(a=>a.viewerId))],selections)
      for(const a of gyms)a.gymTeam=teams[a.viewerId]??[]
    }
  } else await online.run()
  if (onEncounter) await onEncounter({ encounter: id, catchUntil, species: encounterPokemon(speciesId), rarity, en: difficulty('en'), es: difficulty('es'), shiny: Boolean(id && runtime.shiny === true) })
  return actions
}

export async function finishWebGame(request, db, device, receipts, writes = [], onReceipt) {
  if (request.method !== 'POST' || !Array.isArray(receipts) || !receipts.length || receipts.length > 10 ||
      receipts.some(receipt => !actionId.test(receipt?.id ?? '') || !/^[a-zA-Z]{1,40}$/.test(receipt?.result ?? ''))) return null
  const commits = await db.batch([...writes, ...receipts.map(({ id, result }) => db.prepare(
    'UPDATE web_game_actions SET result = ?, finished_at = ? WHERE community_id = ? AND id = ? AND result IS NULL ' +
    'AND EXISTS (SELECT 1 FROM devices WHERE key_hash = ? AND revoked_at IS NULL) ' +
    'RETURNING id, (SELECT account_id FROM account_identities WHERE viewer_id = web_game_actions.viewer_id AND detached_at IS NULL) AS account_id'
  ).bind(result, Date.now(), device.community_id, id, device.key_hash))])
  if (onReceipt) await Promise.allSettled(commits.slice(writes.length).flatMap(({ results }) => results
    .filter(row => row.account_id).map(row => onReceipt(row.account_id, row.id))))
  for (const { id, result } of receipts) console.info(JSON.stringify({ event: 'web_game_receipt', requestId: id, result }))
  return receipts.map(({ id }) => id)
}

export async function webGameViewer(db, account, community, platform) {
  if (!isPlatform(platform)) return null
  return db.prepare(
    'SELECT p.viewer_id, p.payload FROM viewer_public_progress p JOIN account_identities i ON i.viewer_id = p.viewer_id ' +
    'WHERE p.community_id = ? AND i.account_id = ? AND i.detached_at IS NULL ' +
    "ORDER BY CASE WHEN p.viewer_id LIKE 'twitch:%' THEN 0 ELSE 1 END, p.updated_at DESC, p.viewer_id LIMIT 1"
  ).bind(community, account).first()
}

export function webGameAccess(db, account, community, platform) {
  if (!isPlatform(platform)) return null
  return db.prepare('SELECT 1 AS available FROM account_identities i CROSS JOIN viewer_progress p ON p.viewer_id = i.viewer_id ' +
    'WHERE i.account_id = ? AND i.detached_at IS NULL AND p.community_id = ? LIMIT 1')
    .bind(account, community).first()
}

export async function enqueueWebGame(db, account, community, platform, form, onQueued, events, economy = false) {
  const id = form.get('id')
  const action = form.get('action')
  if (!actionId.test(id ?? '') || !isPlatform(platform)) return null
  const viewer = await webGameViewer(db, account, community, platform)
  if (!viewerId.test(viewer?.viewer_id ?? '')) return null
  const progress = JSON.parse(viewer.payload)
  const training = action === 'train'
  const tm = action === 'learnTm'
  const ability = action === 'changeAbility'
  const trainer = action === 'trainer' && economy
  const progression = training || tm || ability || trainer
  const runtime = await db.prepare('SELECT seen_at, encounter_id, catch_until, event_presence FROM web_game_runtime WHERE community_id = ?')
    .bind(community).first()
  if (!await deviceAvailable(events, community, runtime, 20_000)) return 'offline'
  const stream = progression ? null : await db.prepare('SELECT platforms, seen_at, event_presence, disconnected FROM community_stream_status WHERE community_id = ?')
    .bind(community).first()
  if (!progression && !(stream && (stream.event_presence ? !stream.disconnected : stream.seen_at > Date.now() - 90000) && JSON.parse(stream.platforms).some(channel => channel.live && channel.provider === platform))) {
    return 'offline'
  }
  let command
  let encounter = null
  if (trainer) {
    command = form.get('order')
    const order=parseTrainerOrder(command,true)
    if (!order) return null
    if(order.op==='buy'&&(order.key==='december'||isFestive(order.key))&&!decemberEvent())return 'tpUnavailable'
    if(order.op==='gym'){
      if(!gymRemaining(progress.trainer))return 'gymLimit'
      if(order.index>gymCount(progress.trainer)||(order.mode==='rematch'&&order.index===gymCount(progress.trainer)))return 'tpChanged'
    }
    if (wallet(progress.trainer).revision !== order.revision) return 'tpChanged'
  } else if (training) {
    const pokemon = form.get('pokemon') ?? ''
    const operation = form.get('operation')
    let stat = form.get('stat') ?? '-'
    if (!Object.hasOwn(progress.collection, pokemon) || !['apply','plus','minus','reset','save'].includes(operation) ||
        (['plus','minus'].includes(operation) && !trainingRules.stats.includes(stat))) return null
    if (operation === 'save' || (operation === 'apply' && form.has('quantity')) || stat === 'supportPower') {
      const client = await db.prepare('SELECT supports_dna FROM shop_online WHERE community_id = ?').bind(community).first()
      if (!(client?.supports_dna >= (stat === 'supportPower' ? 5 : 4))) return 'offline'
      if (operation === 'save') {
        stat = form.get('allocation')
        const allocation = decodeAllocation(stat)
        if (!allocation) return null
        if (Object.hasOwn(allocation, 'supportPower') && client.supports_dna < 5) return 'offline'
      } else if (operation === 'apply') {
        stat = form.get('quantity')
        if (!/^\d{1,2}$/.test(stat ?? '') || Number(stat) < 1 || Number(stat) > trainingRules.maxPoints) return null
      }
    } else if (operation === 'apply' || operation === 'reset') stat = '-'
    const code=economy?form.get('variant'):null
    if(code!=null&&!/^[0-9]{1,2}$/.test(code))return null
    command = '!training ' + operation + ' ' + stat + ' ' + (code==null?'':'@'+code+':') + pokemon
  } else if (tm) {
    const pokemon = form.get('pokemon') ?? ''
    const move = form.get('move')
    if (!Object.hasOwn(progress.collection, pokemon)) return null
    const data = await readCommunityGameData(db, community)
    if (!tmCost(pokemonId(pokemon), move, data?.tmlearn)) return null
    const client = await db.prepare('SELECT prices FROM shop_online WHERE community_id = ?').bind(community).first()
    const prices = JSON.parse(client?.prices ?? '{}')
    if (!Object.hasOwn(prices, 'move-unlock') && !Object.hasOwn(prices, 'tm-disk')) return 'offline'
    command = '!learntm ' + move + ' ' + pokemon
  } else if (ability) {
    const pokemon = form.get('pokemon') ?? ''
    const key = form.get('ability')
    const id = pokemonId(pokemon)
    if (!id || !Object.hasOwn(progress.collection, pokemon)) return null
    const client = await db.prepare('SELECT prices FROM shop_online WHERE community_id = ?').bind(community).first()
    if (!Object.hasOwn(JSON.parse(client?.prices ?? '{}'), 'ability-capsule')) return 'offline'
    const roster = await readAbilityRoster(db, community)
    if (!abilitiesFor(id, roster).includes(key)) return 'abilityUnavailable'
    if (activeAbility(id, progress.selectedAbilities?.[pokemon], roster) === key) return 'abilityAlreadyActive'
    if (!(progress.abilityCapsules > 0)) return 'abilityNoCapsule'
    command = '!ability ' + key + ' ' + pokemon
  } else if (action === 'catch' && ['normal', 'great', 'ultra', 'master'].includes(form.get('ball'))) {
    encounter = form.get('encounter')
    if (!encounter || encounter !== runtime.encounter_id || (runtime.catch_until !== null && runtime.catch_until <= Date.now())) return 'expired'
    command = '!catch ' + form.get('ball')
  } else if (action === 'summon' && Object.hasOwn(progress.collection, form.get('pokemon') ?? '')) {
    const pokemon = form.get('pokemon')
    command = pokemon.endsWith(' ✦') ? '!summonshiny ' + pokemon.slice(0, -2) : '!summon ' + pokemon
  } else if (action === 'shiny' && progress.shinyDust > 0) {
    command = '!shiny'
  } else if (action === 'tracker') {
    command = '!legendaryticket'
  } else if (action === 'withdraw') {
    command = '!summon out'
  } else if (action === 'candy' && /^\d{1,2}$/.test(form.get('quantity') ?? '') && Number(form.get('quantity')) > 0) {
    command = '!candy ' + form.get('quantity')
  } else return null
  const now = Date.now()
  const caughtEncounter = "a.encounter_id = ? AND a.result = 'catchSuccess' AND a.command LIKE '!catch %'"
  const canQueue = 'NOT EXISTS (SELECT 1' + accountActions +
    'AND ((a.result IS NULL AND a.created_at > ?) OR (? = 0 AND a.finished_at > ?) OR (' + caughtEncounter + ')))'
  const eligibility = [community, account, now - pendingMs, Number(progression), now - cooldownMs, encounter]
  const activeEncounter = runtime.catch_until !== null && runtime.catch_until <= now ? null : runtime.encounter_id
  // Reuse a receipt after its retention window, unless it belongs to the current encounter.
  // The fallback insert sees the new pending action in the same D1 transaction.
  const [reused, queued] = await db.batch([
    db.prepare('UPDATE OR IGNORE web_game_actions SET id = ?, platform = ?, command = ?, encounter_id = ?, created_at = ?, ' +
      'result = NULL, finished_at = NULL WHERE id = (SELECT id FROM web_game_actions ' +
      'WHERE viewer_id = ? AND community_id = ? AND created_at < ? AND id != ? ' +
      'AND (? IS NULL OR encounter_id IS NOT ?) ORDER BY created_at, id LIMIT 1) AND ' + canQueue)
      .bind(id, platform, command, encounter, now, viewer.viewer_id, community, now - receiptRetentionMs, id,
        activeEncounter, activeEncounter, ...eligibility),
    db.prepare('INSERT OR IGNORE INTO web_game_actions (id, community_id, viewer_id, platform, command, encounter_id, created_at) ' +
      'SELECT ?, ?, ?, ?, ?, ?, ? WHERE ' + canQueue)
      .bind(id, community, viewer.viewer_id, platform, command, encounter, now, ...eligibility)
  ])
  if (reused.meta.changes || queued.meta.changes) {
    onQueued?.(community)
    return id
  }
  const order = await webGameStatus(db, account, community, id)
  if (!order && encounter && await db.prepare('SELECT 1 AS caught' + accountActions + 'AND ' + caughtEncounter + ' LIMIT 1')
    .bind(community, account, encounter).first()) return 'alreadyCaught'
  console.info(JSON.stringify({ event: 'web_game_queue', requestId: id, platform, action, result: order?.id ? 'accepted' : 'pending' }))
  return order?.id ? id : (await webActionLock(db, account, community)).cooldown ? 'cooldown' : 'pending'
}

export async function webGameStatus(db, account, community, id) {
  if (!actionId.test(id ?? '')) return null
  return db.prepare(
    'SELECT a.id, a.result, a.created_at FROM web_game_actions a JOIN account_identities i ON i.viewer_id = a.viewer_id ' +
    'WHERE a.id = ? AND a.community_id = ? AND i.account_id = ? AND i.detached_at IS NULL'
  ).bind(id, community, account).first()
}
