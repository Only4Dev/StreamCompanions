import { trainerState } from '../ui/trainer.js'
import { receiptProgress } from './receipt-progress.js'
import { notifyPairing, notifyReceipts, pairingChannel, wakeDevice } from './encounter-events.js'
import { EncounterEvents as EventChannel } from './encounter-events.js'
export class EncounterEvents extends EventChannel {
  initialState(headers, socket) {
    return sendInitialState(this.env, headers, socket)
  }
  deliverBot(platform, message, device) {
    const url = new URL(platform === 'kick' ? '/api/kick/reply' : '/api/twitch/bot-reply', 'https://events.internal')
    const request = new Request(url, {method:'POST', body:JSON.stringify({message,projectBotOnly:true})})
    return platform === 'kick' ? kickDevice(request,url,this.env,device) : twitchProjectReply(request,this.env,device)
  }
}
import { completeProjectBot, projectBotAuthorization, twitchProjectReply } from './project-bots.js'
import { deviceWebGame, finishWebGame } from './web-game.js'
import { expireShopOrders, dispatchOrders } from './shop-queue.js'
import { applyPassiveProgress } from './passive-progress.js'
import { finishAdminActions, pendingAdminActions } from './admin.js'
import { portal, sendInitialState } from './portal.js'
import { readBattleTeams, readMovesets } from './movesets.js'
import { tiktokDesktopOAuth, tiktokDevice, validTikTokLogin } from './tiktok.js'
import { completeKickLink, kickDevice, kickWebhook, seal, startKickLink } from './kick.js'
import { prizes } from '../ui/lucky-ball.js'
import { arenaShopItems, heldItems } from '../ui/held-items.js'
import { isFirstStage } from '../ui/evolution.js'
import { battleSpecies, moves } from '../dev/battle.js'
import { decodeGameData, validateGameData } from './game-data.js'
import { eggRarities } from '../ui/egg-rules.js'
import { eggRarity, shinyCaptureGoal, specialEncounterTag } from '../ui/capture-rates.js'
import { validTraining } from '../ui/training.js'
import { validTmMoves } from '../ui/tm.js'
import { abilitiesData, validAbilityRoster } from '../ui/abilities.js'
import { featuredShopItems, stackableKeyItems, normalizeShopPrices, shopItems, validShopQuantity } from '../ui/shop.js'
import { materialIds, megaBracelet, megaRecipes } from '../ui/megas.js'

const json = (data, status = 200) => Response.json(data, {
  status, headers: { 'Cache-Control': 'no-store' }
})
const types = ['normal', 'great', 'ultra', 'master']
const shopNegotiatedItems = ['master-ball', ...arenaShopItems, ...featuredShopItems]
const excludesShopItems = items => 'item NOT IN (' + items.map(() => '?').join(', ') + ')'
const communityIdentityPairs = "SELECT DISTINCT CASE WHEN i.viewer_id LIKE 'twitch:%' THEN sibling.viewer_id ELSE i.viewer_id END AS kickId, " +
  "CASE WHEN i.viewer_id LIKE 'twitch:%' THEN i.viewer_id ELSE sibling.viewer_id END AS twitchId " +
  "FROM viewer_progress p CROSS JOIN account_identities i ON i.viewer_id = p.viewer_id " +
  "CROSS JOIN account_identities sibling ON sibling.account_id = i.account_id " +
  "WHERE p.community_id = ? AND i.detached_at IS NULL AND sibling.detached_at IS NULL AND " +
  "((i.viewer_id LIKE 'twitch:%' AND sibling.viewer_id LIKE 'kick:%') OR (i.viewer_id LIKE 'kick:%' AND sibling.viewer_id LIKE 'twitch:%'))"
const activeIdentityPairs = "FROM account_identities t JOIN account_identities k USING (account_id) WHERE t.viewer_id LIKE 'twitch:%' AND t.detached_at IS NULL AND k.detached_at IS NULL AND k.viewer_id LIKE 'kick:%' AND EXISTS (SELECT 1 FROM viewer_progress p WHERE p.community_id = ? AND p.viewer_id IN (t.viewer_id, k.viewer_id))"

async function registerDevice(request, db) {
  const token = request.headers.get('Authorization')?.match(/^OAuth ([a-zA-Z0-9]{20,128})$/)?.[1]
  const hash = request.headers.get('X-Device-Fingerprint')
  if (!token || !/^[0-9a-f]{64}$/.test(hash ?? '')) return json({ error: 'unauthorized' }, 401)
  let identity
  try {
    const result = await fetch('https://id.twitch.tv/oauth2/validate', {
      headers: { Authorization: 'OAuth ' + token }, redirect: 'manual', signal: AbortSignal.timeout(6000)
    })
    if (result.status === 401) return json({ error: 'unauthorized' }, 401)
    if (!result.ok) return json({ error: 'provider unavailable' }, 503)
    identity = await result.json()
  } catch { return json({ error: 'provider unavailable' }, 503) }
  const { client_id: client, user_id: id, login } = identity
  if (client !== 'm2vfvdba9flbjxhbq3nndyqx4tsdar' || !/^\d{1,24}$/.test(id ?? '') || !/^[a-z0-9_]{2,25}$/.test(login ?? '')) {
    return json({ error: 'unauthorized' }, 401)
  }
  const linkedToken = request.headers.get('X-Community-Device')
  if (linkedToken) {
    const linked = await authorizedDevice(request, db, 'Bearer ' + linkedToken)
    if (!linked || linked.key_hash !== hash) return json({ error: 'unauthorized' }, 401)
    await db.prepare('INSERT OR IGNORE INTO community_owners SELECT ?, community_id, key_hash FROM devices WHERE key_hash = ? AND revoked_at IS NULL')
      .bind(id, hash).run()
  }
  await db.batch([
    db.prepare('INSERT OR IGNORE INTO community_owners SELECT ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM devices WHERE community_id = ? OR key_hash = ?)')
      .bind(id, login, hash, login, hash),
    db.prepare('INSERT OR IGNORE INTO devices (key_hash, community_id) SELECT key_hash, community_id FROM community_owners WHERE twitch_id = ? AND key_hash = ?')
      .bind(id, hash)
  ])
  const device = await db.prepare('SELECT o.community_id FROM community_owners o JOIN devices d USING (key_hash) WHERE o.twitch_id = ? AND o.key_hash = ? AND d.community_id = o.community_id AND d.revoked_at IS NULL')
    .bind(id, hash).first()
  return device ? json({ community: device.community_id }) : json({ error: 'community already paired' }, 409)
}

async function readBatch(request, key = 'viewers', maxBytes = 1_600_000) {
  const reader = request.body?.getReader()
  if (!reader) return null
  const decoder = new TextDecoder()
  let text = ''
  let bytes = 0
  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    bytes += value.byteLength
    if (bytes > maxBytes) {
      await reader.cancel()
      return null
    }
    text += decoder.decode(value, { stream: true })
  }
  const batch = JSON.parse(text + decoder.decode())
  return key === null ? batch : batch?.[key]
}

async function authorizedDevice(request, db, authorization = request.headers.get('Authorization')) {
  const token = authorization?.match(/^Bearer ([0-9a-f]{64})$/)?.[1]
  if (!token) return null
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))
  const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
  return db.prepare('SELECT community_id, key_hash FROM devices WHERE key_hash = ? AND revoked_at IS NULL').bind(hash).first()
}

async function synchronize(request, db, passiveEnabled, events, ctx) {
  const device = await authorizedDevice(request, db)
  if (!device) return json({ error: 'unauthorized' }, 401)
  let batch
  try { batch = await readBatch(request, null) } catch { return json({ error: 'invalid batch' }, 400) }
  const viewers = batch?.viewers ?? []
  const passive = batch?.passive ?? []
  const notify = batch?.notify ?? []
  if (!Array.isArray(viewers) || !Array.isArray(passive) || viewers.length + passive.length < 1 ||
      viewers.length + passive.length > (viewers.length ? 10 : 100) || (!passiveEnabled && passive.length) ||
      viewers.some(viewer => passive.some(patch => patch?.id === viewer?.id)) || !Array.isArray(notify) ||
      notify.length > viewers.length + passive.length || notify.some(id => ![...viewers, ...passive].some(row => row?.id === id))) {
    return json({ error: 'invalid batch' }, 400)
  }
  const writes = viewerWrites(db, device, viewers)
  if (writes instanceof Response) return writes
  const received = passive.length ? await applyPassiveProgress(db, device, passive) : []
  if (!received) return json({ error: 'invalid passive batch' }, 400)
  const results = writes.length ? await db.batch(writes) : []
  if (events && ctx && notify.length) {
    const committed = new Set([...received.map(row => row.id), ...viewers.filter((_, index) => results[index * 2]?.meta?.changes).map(row => row.id)])
    const ids = [...new Set(notify.filter(id => committed.has(id)))]
    if (ids.length) ctx.waitUntil((async () => {
      const { results: accounts } = await db.prepare('SELECT DISTINCT account_id FROM account_identities WHERE detached_at IS NULL AND viewer_id IN (' +
        ids.map(() => '?').join(',') + ')').bind(...ids).all()
      await notifyReceipts(events, device.community_id, accounts.map(({ account_id }) => ({ account: account_id, id: '' })), 'progress-updated')
    })().catch(() => {}))
  }
  return json({ received: [...received, ...viewers.map(({ id, revision }) => ({ id, revision }))], passive: passiveEnabled })
}

function viewerWrites(db, device, viewers, shopOrder, compact) {
  const ids = new Set()
  const writes = []
  const pendingOrder = shopOrder
    ? " AND EXISTS (SELECT 1 FROM shop_orders WHERE community_id = ? AND id = ? AND (result IS NULL OR result = 'review'))"
    : ''
  const orderKey = shopOrder ? [device.community_id, shopOrder] : []
  for (const viewer of viewers) {
    if (typeof viewer?.id !== 'string' || !/^(twitch|kick|tiktok-chat):\d{1,24}$/.test(viewer.id) || ids.has(viewer.id) ||
        !Number.isSafeInteger(viewer.revision) || viewer.revision < 1 ||
        typeof viewer.displayName !== 'string' || viewer.displayName.length > 100 ||
        !types.every(type => Number.isSafeInteger(viewer.balls?.[type]) && viewer.balls[type] >= 0) ||
        !viewer.collection || typeof viewer.collection !== 'object' || Array.isArray(viewer.collection)) {
      return json({ error: 'invalid viewer' }, 400)
    }
    const collection = Object.entries(viewer.collection)
    if (collection.length > 2050 || collection.some(([name, xp]) =>
      !name || name.length > 64 || !Number.isSafeInteger(xp) || xp < 0)) {
      return json({ error: 'invalid collection' }, 400)
    }
      const metrics = viewer.metrics ?? { wins: 0, losses: 0, summonMinutes: 0 }
      if (!['wins', 'losses', 'summonMinutes'].every(key => Number.isSafeInteger(metrics[key]) && metrics[key] >= 0)) {
        return json({ error: 'invalid metrics' }, 400)
      }
    const items = viewer.heldItems ?? []
    const rareCandies = viewer.rareCandies ?? 0
    const legendaryTrackers = viewer.legendaryTrackers ?? 0
    const shinyDust = viewer.shinyDust ?? 0
    const vitamins = viewer.vitamins ?? 0
    const { tmDisks = 0, tmFragments = 0, tmMoves = {}, abilityCapsules = 0, challengeTickets = 0, selectedAbilities = {} } = viewer
    if (!validTmMoves(tmMoves, moves)) return json({ error: 'invalid TM moves' }, 400)
    if (!selectedAbilities || typeof selectedAbilities !== 'object' || Array.isArray(selectedAbilities) ||
        Object.entries(selectedAbilities).some(([pokemon, ability]) =>
          !Object.hasOwn(viewer.collection, pokemon) || typeof ability !== 'string' || !Object.hasOwn(abilitiesData.definitions, ability))) {
      return json({ error: 'invalid selected abilities' }, 400)
    }
    const luckyBall = viewer.luckyBall
    const validCount = value => Number.isSafeInteger(value) && value >= 0
    if (luckyBall !== undefined && (!luckyBall || !validCount(luckyBall.misses) || luckyBall.misses > 55 ||
        !validCount(luckyBall.credits) || !luckyBall.eggs || Object.keys(luckyBall.eggs).some(type =>
          !['normal', 'legendary'].includes(type) || !validCount(luckyBall.eggs[type])))) {
      return json({ error: 'invalid Lucky Ball inventory' }, 400)
    }
    const eggPity = viewer.eggPity
    if (eggPity !== undefined && (!eggPity || Array.isArray(eggPity) || Object.keys(eggPity).length !== 3 ||
        !['rare', 'epic', 'legendary'].every(tier => Number.isSafeInteger(eggPity[tier]) && eggPity[tier] >= 0))) {
      return json({ error: 'invalid egg pity' }, 400)
    }
    const training = viewer.training ?? {}
    if (!training || Array.isArray(training) || typeof training !== 'object' || Object.entries(training).some(([id,row]) => !/^\d{1,5}$/.test(id) || !validTraining(row))) return json({error:'invalid training'},400)
    const pokeDollars = viewer.pokeDollars ?? 0
    const { expShare = false, megaBracelet = false, materials = {} } = viewer
    if (typeof expShare !== 'boolean' || typeof megaBracelet !== 'boolean' || !materials || typeof materials !== 'object' || Array.isArray(materials) ||
        Object.entries(materials).some(([id, count]) => !materialIds.has(id) || !Number.isSafeInteger(count) || count < 0)) {
      return json({ error: 'invalid crafting inventory' }, 400)
    }
    const dnaBoosters = viewer.dnaBoosters ?? {}
    const dexAcquired = viewer.dexAcquired ?? {}
    const shinyCaptures = viewer.shinyCaptures ?? {}
    if (typeof shinyCaptures !== 'object' || Array.isArray(shinyCaptures) || Object.entries(shinyCaptures).some(([id, count]) =>
      !/^[1-9]\d{0,4}$/.test(id) || !battleSpecies(Number(id)) || !Number.isInteger(count) || count < 1 || count > shinyCaptureGoal)) {
      return json({ error: 'invalid shiny capture counts' }, 400)
    }
    if (!dexAcquired || typeof dexAcquired !== 'object' || Array.isArray(dexAcquired) || Object.entries(dexAcquired).some(([name, at]) =>
      !Object.hasOwn(viewer.collection, name) || !Number.isSafeInteger(at) || at < 0)) return json({ error: 'invalid dex acquisitions' }, 400)
    if (typeof dnaBoosters !== 'object' || Array.isArray(dnaBoosters) || Object.entries(dnaBoosters).some(([key, count]) =>
      !Object.hasOwn(viewer.collection, key) || !Number.isInteger(count) || count < 0 || count > 10)) return json({ error: 'invalid DNA boosters' }, 400)
    if (![rareCandies, legendaryTrackers, shinyDust, vitamins, pokeDollars, tmDisks, tmFragments, abilityCapsules, challengeTickets].every(value => Number.isSafeInteger(value) && value >= 0)) return json({ error: 'invalid rewards' }, 400)
    if (!Array.isArray(items) || items.length > Object.keys(heldItems).length ||
        items.some(item => typeof item !== 'string' || !Object.hasOwn(heldItems, item))) return json({ error: 'invalid items' }, 400)
    const generation = viewer.generation ?? 0
    if (!Number.isSafeInteger(generation) || generation < 0) return json({ error: 'invalid generation' }, 400)
    const log = viewer.log ?? []
    const validCapture = ({ capture, result, action }) => capture === undefined ||
      (capture !== null && typeof capture === 'object' && !Array.isArray(capture) &&
       ['caught', 'duplicateReward', 'escaped'].includes(result) && /^!catch(?: |$)/.test(action) &&
       types.includes(capture.ball) && Number.isSafeInteger(capture.remaining) && capture.remaining >= 0 &&
       (capture.pokemon === undefined || (typeof capture.pokemon === 'string' && capture.pokemon.length <= 80)))
    if (!Array.isArray(log) || log.length > 30 || log.some(entry => !entry || !['kick', 'twitch', 'tiktok'].includes(entry.platform) ||
        typeof entry.action !== 'string' || !entry.action.startsWith('!') || entry.action.length > 120 ||
        typeof entry.result !== 'string' || entry.result.length > 50 || !Number.isSafeInteger(entry.at) || entry.at < 0 || entry.at > 8.64e15 || !validCapture(entry))) {
      return json({ error: 'invalid activity log' }, 400)
    }
    ids.add(viewer.id)
    const balls = Object.fromEntries(types.map(type => [type, viewer.balls[type]]))
    const payload = JSON.stringify({ displayName: viewer.displayName, balls, collection: viewer.collection, trainer: trainerState(viewer.trainer), heldItems: [...new Set(items)], rareCandies, pokeDollars, dnaBoosters, ...(legendaryTrackers ? { legendaryTrackers } : {}), ...(shinyDust ? { shinyDust } : {}), ...(vitamins ? { vitamins } : {}), ...(Object.keys(training).length ? { training } : {}),
          ...(tmDisks ? { tmDisks } : {}), ...(tmFragments ? { tmFragments } : {}), ...(Object.keys(tmMoves).length ? { tmMoves } : {}),
          ...(abilityCapsules ? { abilityCapsules } : {}), ...(challengeTickets ? { challengeTickets } : {}), ...(Object.keys(selectedAbilities).length ? { selectedAbilities } : {}),
          ...(expShare ? {expShare} : {}), ...(megaBracelet ? { megaBracelet } : {}), ...(Object.keys(materials).length ? { materials } : {}),
          ...(luckyBall ? { luckyBall } : {}), ...(eggPity ? { eggPity } : {}), ...(Object.keys(dexAcquired).length ? { dexAcquired } : {}),
          ...(Object.keys(shinyCaptures).length ? { shinyCaptures } : {}), log: log.slice(-8).map(({ at, platform, action, result, capture }) => ({
            at, platform, action, result, ...(capture ? { capture: { ball: capture.ball, remaining: capture.remaining, pokemon: capture.pokemon } } : {})
          })), metrics: { wins: metrics.wins, losses: metrics.losses, summonMinutes: metrics.summonMinutes } })
    compact?.push({ id: viewer.id, revision: viewer.revision, generation, payload, order: shopOrder })
    writes.push(db.prepare(
      'INSERT INTO viewer_progress (community_id, viewer_id, revision, payload, updated_at) SELECT ?, ?, ?, ?, ? ' +
      'WHERE COALESCE((SELECT generation FROM erased_viewers WHERE viewer_id = ?), 0) = ? ' +
      'AND (? = 0 OR EXISTS (SELECT 1 FROM account_identities WHERE viewer_id = ?)) ' +
      'AND EXISTS (SELECT 1 FROM devices WHERE key_hash = ? AND revoked_at IS NULL)' + pendingOrder + ' ' +
      'ON CONFLICT(community_id, viewer_id) DO UPDATE SET revision = excluded.revision, payload = excluded.payload, updated_at = excluded.updated_at ' +
      'WHERE excluded.revision > (SELECT revision FROM viewer_public_progress p ' +
      'WHERE p.community_id = excluded.community_id AND p.viewer_id = excluded.viewer_id)'
    ).bind(device.community_id, viewer.id, viewer.revision,
        payload, Date.now(), viewer.id, generation, generation, viewer.id, device.key_hash, ...orderKey))
    writes.push(db.prepare('INSERT OR IGNORE INTO erasure_devices SELECT ?, viewer_id FROM erased_viewers WHERE viewer_id = ?' + pendingOrder)
      .bind(device.community_id, viewer.id, ...orderKey))
  }
  return writes
}

async function deviceErasure(request, db) {
  const device = await authorizedDevice(request, db)
  if (!device) return json({ error: 'unauthorized' }, 401)
  const { results } = await deviceErasures(db, device.community_id)
  return json({ viewers: results.map(row => row.viewer_id), erasures: results })
}

function deviceErasures(db, community) {
  return db.prepare('SELECT e.viewer_id, v.generation, EXISTS (SELECT 1 FROM account_identities i WHERE i.viewer_id = e.viewer_id) AS active ' +
    'FROM erasure_devices e JOIN erased_viewers v ON v.viewer_id = e.viewer_id WHERE e.community_id = ?')
    .bind(community).all()
}

import {battleRoster} from './battle-roster.js'
async function movesets(request, db, dev) {
  const device = await authorizedDevice(request, db)
  if (!device) return json({ error: 'unauthorized' }, 401)
  let candidates
  try {
    const body = await request.text()
    if (body.length > 6000) return json({ error: 'invalid roster' }, 400)
    candidates = JSON.parse(body)
  } catch { return json({ error: 'invalid roster' }, 400) }
  if(dev && candidates?.operation){
    const response=await battleRoster(db,device.community_id,candidates)
    return response?json(response):json({error:'invalid battle'},400)
  }
  if (Array.isArray(candidates?.teams) && candidates.teams.length >= 1 && candidates.teams.length <= 12 &&
      candidates.teams.every(id => /^(twitch|kick|tiktok-chat):\d{1,24}$/.test(id))) return json(await readBattleTeams(db, device.community_id, candidates.teams))
  if (!Array.isArray(candidates) || !candidates.length || candidates.length > 36 || candidates.some(entry =>
    !/^(twitch|kick|tiktok-chat):\d{1,24}$/.test(entry?.viewerId ?? '') || typeof entry.speciesKey !== 'string' ||
    !entry.speciesKey.length || entry.speciesKey.length > 64)) return json({ error: 'invalid roster' }, 400)
  return json(await readMovesets(db, device.community_id, candidates))
}

async function broadcastEncounterEvent(events, community, event) {
  try {
    await events.getByName(community).fetch('https://encounters.internal/', {
      method: 'POST', body: JSON.stringify(event)
    })
  } catch (error) {
    console.warn('Encounter broadcast failed:', error.message)
  }
}

async function deviceShop(request, db, events, compactEnabled, compactDispatch) {
  const device = await authorizedDevice(request, db)
  if (!device) return json({ error: 'unauthorized' }, 401)
  const community = device.community_id
  if (request.method === 'GET') {
    const header = request.headers.get('X-Shop-Prices')
    let prices = null
    let dna = false
    if (header !== null) {
      try {
        const raw = header.length <= 8192 ? JSON.parse(header) : null
        prices = normalizeShopPrices(raw)
        dna = Boolean(prices && Object.hasOwn(raw, 'dna-booster'))
        for (const item of ['move-unlock', ...shopNegotiatedItems]) {
          if (prices && !Object.hasOwn(raw, item)) delete prices[item]
        }
      } catch { /* invalid header */ }
      if (!prices) return json({ error: 'invalid prices' }, 400)
    }
    const luckyBallSkin = request.headers.get('X-Lucky-Ball-Skin')
    if (prices?.['lucky-ball'] && ['cyan-dragon', 'classic'].includes(luckyBallSkin)) {
      prices.luckyBallSkin = luckyBallSkin
    }
    const winterHeader = request.headers.get('X-Portal-Winter-Until')
    const winterUntil = /^(?:0|[0-9]{13})$/.test(winterHeader ?? '') &&
      Number(winterHeader) <= Date.now() + 32 * 86_400_000 ? Number(winterHeader) || -1 : null
    const packed = prices ? JSON.stringify(prices) : null
    const familyDna = request.headers.get('X-Shop-Family-Dna')
    const quantityVersion = request.headers.get('X-Shop-Quantity')
    const supportsQuantity = quantityVersion === '3' ? 3 : quantityVersion === '2' ? 2 : Number(quantityVersion === '1')
    const dnaLevel = dna ? (familyDna === '4' ? 5 : familyDna === '3' ? 4 : familyDna === '2' ? 3 : familyDna === '1' ? 2 : 1) : 0
    const now = Date.now()
    const drainQueue = request.headers.get('X-Shop-Maintenance') !== '1'
    const eventPresence = Number(request.headers.get('X-Shop-Presence') === '1')
    const online = db.prepare('INSERT INTO shop_online (community_id, seen_at, prices, supports_dna, supports_quantity, winter_until, event_presence) VALUES (?, ?, ?, ?, ?, COALESCE(?, 0), ?) ' +
        'ON CONFLICT (community_id) DO UPDATE SET seen_at = excluded.seen_at, prices = excluded.prices, supports_dna = excluded.supports_dna, supports_quantity = excluded.supports_quantity, winter_until = COALESCE(?, shop_online.winter_until), event_presence = excluded.event_presence ' +
        'WHERE (excluded.prices IS NOT NULL OR shop_online.prices IS NULL) AND ' +
        '((excluded.event_presence = 0 AND shop_online.seen_at <= excluded.seen_at - 15000) OR shop_online.event_presence != excluded.event_presence OR shop_online.prices IS NOT excluded.prices OR ' +
        'shop_online.supports_dna != excluded.supports_dna OR shop_online.supports_quantity != excluded.supports_quantity OR (? IS NOT NULL AND shop_online.winter_until != ?))').bind(community, Date.now(), packed, dnaLevel, supportsQuantity, winterUntil, eventPresence, winterUntil, winterUntil, winterUntil)
    let orders = []
    if (drainQueue) {
      const conditions = ['community_id = ?', 'result IS NULL']
      const queue = [community]
      if (!prices) conditions.push('price IS NULL')
      if (dnaLevel < 3) conditions.push('species_key IS NULL')
      if (!supportsQuantity) conditions.push('quantity = 1')
      else if (supportsQuantity < 3) {
        const singleItems = supportsQuantity === 1 ? [...stackableKeyItems, 'poke-egg'] : stackableKeyItems
        conditions.push('(' + excludesShopItems(singleItems) + ' OR quantity = 1)')
        queue.push(...singleItems)
      }
      const unsupported = shopNegotiatedItems.filter(item => !prices || !Object.hasOwn(prices, item))
      if (unsupported.length) {
        conditions.push(excludesShopItems(unsupported))
        queue.push(...unsupported)
      }
      if (!prices?.[megaBracelet]) conditions.push("item NOT LIKE 'mega-stone-%'")
      const eligible = 'FROM shop_orders WHERE ' + conditions.join(' AND ') + ' ORDER BY created_at, id LIMIT 10'
      const results = await db.batch([
        expireShopOrders(db, community, now, undefined, undefined, compactDispatch),
        online,
        ...dispatchOrders(db, community, now, eligible, queue, compactDispatch),
        db.prepare('SELECT id, viewer_id AS viewerId, item, price, species_key AS speciesKey, quantity ' + eligible).bind(...queue)
      ])
      orders = results.at(-1).results
    } else await online.run()
    const state = request.headers.get('X-Web-Game')
    const broadcast = events && request.headers.get('X-Encounter-Changed') === '1'
      ? encounter => broadcastEncounterEvent(events, community, encounter) : undefined
    const webActions = state === null ? undefined : await deviceWebGame(db, device, state, broadcast, drainQueue, eventPresence)
    const linksRequested = request.headers.get('X-Identity-Links') === '1' ||
      request.headers.get('X-Identity-Orders') === '1' && orders.some(order => order.viewerId.startsWith('kick:'))
    const links = linksRequested ? (await db.prepare(communityIdentityPairs).bind(community).all()).results : undefined
    const adminActions = request.headers.get('X-Admin-Actions') === '1' ? await pendingAdminActions(db, device) : undefined
    return json({ webActions, links, adminActions, orders: orders.map(({ price, speciesKey, quantity, ...order }) => ({ ...order,
      ...(quantity === 1 ? {} : { quantity }), ...(price === null ? {} : { price }), ...(speciesKey === null ? {} : { speciesKey }) })) })
  }
  if (request.method !== 'POST') return json({ error: 'invalid method' }, 405)
  let receipts
  try { receipts = (await readBatch(request)) } catch { return json({ error: 'invalid receipts' }, 400) }
  if (!Array.isArray(receipts) || receipts.length < 1 || receipts.length > 10) {
    return json({ error: 'invalid receipts' }, 400)
  }
  const received = new Set()
  const synced = []
  const reject = (receipt, reason) => console.warn(JSON.stringify({ event: 'shop_receipt_rejected', receipt: receipt.id, reason }))
  const seenReceipts = new Set()
  const candidates = []
  for (const receipt of receipts) {
    if (seenReceipts.has(receipt?.id) || !/^[a-f0-9-]{36}$/.test(receipt?.id ?? '') ||
        !['unavailable', 'owned', 'funds', 'purchased', 'maxed', 'repriced', 'battleLocked'].includes(receipt?.result)) continue
    seenReceipts.add(receipt.id)
    candidates.push(receipt)
  }
  if (!candidates.length) return json({ error: 'no valid shop receipts' }, 400)
  const ordersFor = ids => db.prepare('SELECT o.id, o.viewer_id, o.result, o.item, o.quantity, o.species_key ' +
    'FROM json_each(?) i CROSS JOIN shop_orders o ON o.id = i.value AND o.community_id = ?')
    .bind(JSON.stringify(ids), community).all()
  const { results: orders } = await ordersFor([...seenReceipts])
  const ordersById = new Map(orders.map(order => [order.id, order]))
  const notifications = []
  const statements = []
  const compact = compactEnabled ? [] : null
  const confirmations = []
  for (const receipt of candidates) {
    const order = ordersById.get(receipt.id)
    const submittedViewer = receipt.viewer?.id
    const linkedOwner = order && submittedViewer && submittedViewer !== order.viewer_id &&
      await db.prepare('SELECT 1 AS linked ' + activeIdentityPairs + ' AND k.viewer_id = ? AND t.viewer_id = ?').bind(community, order.viewer_id, submittedViewer).first()
    if (!order || (receipt.viewer !== undefined && (receipt.result !== 'purchased' || (submittedViewer !== order.viewer_id && !linkedOwner)))) {
      reject(receipt, 'viewer')
      continue
    }
    if (order.result !== null && order.result !== 'review') { received.add(receipt.id); continue }
    const hatch = receipt.hatch
    const hatches = Array.isArray(hatch) ? hatch : hatch ? [hatch] : []
    const luckySpin = receipt.result === 'purchased' && order.item === 'lucky-ball' && !order.species_key
    if (luckySpin && (!Array.isArray(receipt.spins) || receipt.spins.length < order.quantity || receipt.spins.length > 40 ||
        receipt.spins.some(spin => !Number.isInteger(spin?.index) || !prizes[spin.index] ||
          (prizes[spin.index].icon === 'mega-stone' ? !Object.hasOwn(megaRecipes, spin.stone ?? '') : spin.stone !== undefined)) ||
        !Number.isSafeInteger(receipt.credits) || receipt.credits < 0 || receipt.viewer?.luckyBall?.credits !== receipt.credits)) {
      reject(receipt, 'Lucky Ball outcome')
      continue
    }
    const expectedCount = receipt.result === 'purchased' && (order.item === 'poke-egg' ||
      order.item === 'lucky-ball' && order.species_key) ? Number(order.quantity ?? 1) : 0
    if (expectedCount !== hatches.length ||
        (Array.isArray(hatch) && (hatches.length < 2 || !validShopQuantity(shopItems['poke-egg'], hatches.length)))) {
      reject(receipt, 'hatch quantity')
      continue
    }
    const invalidHatch = hatches.some(hatch => {
      const row = battleSpecies(hatch?.id)
      const special = row && specialEncounterTag(hatch.id, Boolean(row[5]))
      let expected
      if (hatch?.rules === 5) {
        if (row && isFirstStage(hatch.id) && eggRarities.includes(hatch.rarity)) expected = hatch.rarity
      } else if (hatch?.rules === 3 || hatch?.rules === 4) {
        if (row && isFirstStage(hatch.id)) {
          if (special === 'legendary') expected = 'legendary'
          else if (!special && ['common', 'uncommon', 'rare', 'epic'].includes(hatch.rarity)) expected = hatch.rarity
        }
      } else expected = special === 'legendary' ? 'legendary' : !special && row ? eggRarity(hatch.id) : null
      return !row || row[0] !== hatch.id || !expected ||
          ((hatch.rules === 2 || special === 'legendary') && !isFirstStage(hatch.id)) ||
          typeof hatch.name !== 'string' || (hatch.shiny !== undefined && typeof hatch.shiny !== 'boolean') ||
          !Object.hasOwn(receipt.viewer?.collection ?? {}, hatch.name + (hatch.shiny ? ' ✦' : '')) ||
          hatch.rarity !== expected ||
          typeof hatch.duplicate !== 'boolean' || !Number.isFinite(hatch.xp) || hatch.xp < 0 || hatch.xp > Number.MAX_SAFE_INTEGER
    })
    if (invalidHatch) { reject(receipt, 'hatch'); continue }
    const results = hatches.map(hatch => ({ id: hatch.id, name: hatch.name, rarity: hatch.rarity,
      duplicate: hatch.duplicate, xp: Math.floor(hatch.xp), ...(hatch.shiny ? { shiny: true } : {}),
      ...(hatch.levelUp === true && hatch.duplicate && hatch.xp > 0 ? { levelUp: true } : {}) }))
    const { id, result } = receipt
    const writes = viewerWrites(db, device, receipt.viewer ? [receipt.viewer] : [], id, compact)
    if (writes instanceof Response) { reject(receipt, 'progress'); continue }
    statements.push(...writes, db.prepare(
      "UPDATE shop_orders SET result = ?, hatch = ? WHERE community_id = ? AND id = ? AND (result IS NULL OR result = 'review') AND " +
      'EXISTS (SELECT 1 FROM devices WHERE key_hash = ? AND revoked_at IS NULL) ' +
      'RETURNING (SELECT account_id FROM account_identities WHERE viewer_id = shop_orders.viewer_id AND detached_at IS NULL) AS account_id'
    ).bind(result, luckySpin ? JSON.stringify({ spins: receipt.spins, credits: receipt.credits }) : results.length ? JSON.stringify(results.length === 1 ? results[0] : results) : null, community, id, device.key_hash))
    confirmations.push({ receipt, statementIndex: statements.length - 1 })
  }
  if (statements.length) {
    const grouped = receiptProgress(db, device, compact)
    const commits = grouped ? (await db.batch([grouped, ...statements])).slice(1) : await db.batch(statements)
    const raced = []
    for (const { receipt, statementIndex } of confirmations) {
      const completed = commits[statementIndex]?.results?.[0]
      if (!completed) {
        raced.push(receipt.id)
        continue
      }
      if (receipt.viewer) synced.push({ id: receipt.viewer.id, revision: receipt.viewer.revision })
      if (events && completed.account_id) notifications.push({ account: completed.account_id, id: receipt.id })
      received.add(receipt.id)
    }
    if (raced.length) {
      const { results: settled } = await ordersFor(raced)
      for (const order of settled) {
        if (order.result !== null && order.result !== 'review') received.add(order.id)
      }
    }
  }
  await notifyReceipts(events, community, notifications, 'shop-receipt').catch(() => {})
  return received.size ? json({ received: [...seenReceipts].filter(id => received.has(id)),
    ...(request.headers.get('X-Progress-Ack') === '1' ? { synced } : {}) }) : json({ error: 'no valid shop receipts' }, 400)
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url)
    const path = url.pathname
    function notifyConnected(provider, community, hash) {
      const done = Promise.allSettled([
        notifyPairing(env.ENCOUNTER_EVENTS, provider, hash),
        wakeDevice(env.ENCOUNTER_EVENTS, community, provider === 'kick' ? 'kick-connected' : 'tiktok-connected')
      ])
      ctx?.waitUntil(done)
    }
    const setupProvider = /^\/api\/project-bot\/(kick|twitch)$/.exec(path)?.[1]
    if (setupProvider && request.method === 'POST') return projectBotAuthorization(request, url, env, setupProvider)
    const callbackProvider = /^\/auth\/(kick|twitch)\/callback$/.exec(path)?.[1]
    if (callbackProvider && request.method === 'GET' && url.searchParams.get('state')?.startsWith('sc-project-bot-')) {
      return completeProjectBot(url, env, callbackProvider, seal)
    }
    if (path === '/api/twitch/bot-reply' && request.method === 'POST') return twitchProjectReply(request, env, await authorizedDevice(request, env.DB))
    if (path === '/webhooks/kick' && request.method === 'POST') return kickWebhook(request, env.DB, (community, message = 'kick') => {
      const notification = wakeDevice(env.ENCOUNTER_EVENTS, community, message).catch(() => {})
      ctx?.waitUntil(notification)
    })
    if (path === '/webhooks/kick' && request.method === 'GET') return json({ status: 'ready' })
    if (path === '/auth/kick/callback' && request.method === 'GET' && url.searchParams.get('state')?.startsWith('sc-kick-')) {
      return completeKickLink(url, env, (community, hash) => notifyConnected('kick', community, hash))
    }
    if (path === '/api/kick/register' && request.method === 'POST') {
      const hash = request.headers.get('X-Device-Fingerprint')
      if (!/^[0-9a-f]{64}$/.test(hash ?? '')) return json({ error: 'invalid device' }, 400)
      return startKickLink(url, env, hash)
    }
    if (path === '/api/devices/reset' && request.method === 'POST') {
      const device = await authorizedDevice(request, env.DB)
      const replacement = request.headers.get('X-Device-Fingerprint')
      if (!device || !/^[0-9a-f]{64}$/.test(replacement ?? '') || replacement === device.key_hash) return json({ error: 'invalid reset' }, 400)
      const db = env.DB
      const active = 'EXISTS (SELECT 1 FROM devices WHERE key_hash = ? AND revoked_at IS NULL)'
      const statements = [
        db.prepare('INSERT INTO devices (key_hash, community_id) SELECT ?, ? WHERE ' + active)
          .bind(replacement, device.community_id, device.key_hash),
        ...['viewer_progress', 'community_passive_progress', 'viewer_movesets', 'viewer_held_items', 'viewer_battle_teams', 'shop_orders', 'kick_messages', 'shop_online', 'community_stream_status', 'web_game_runtime', 'web_game_actions', 'portal_announcements']
          .map(table => db.prepare('DELETE FROM ' + table + ' WHERE community_id = ? AND ' + active).bind(device.community_id, device.key_hash)),
        db.prepare('UPDATE community_owners SET key_hash = ? WHERE key_hash = ? AND ' + active).bind(replacement, device.key_hash, device.key_hash),
        db.prepare('UPDATE devices SET revoked_at = ? WHERE key_hash = ? AND revoked_at IS NULL').bind(Date.now(), device.key_hash)
      ]
      const results = await db.batch(statements)
      return results[0].meta.changes ? new Response(null, { status: 204 }) : json({ error: 'device changed' }, 409)
    }
    if (path === '/api/devices/status' && request.method === 'GET') {
      const device = await authorizedDevice(request, env.DB)
      return device ? json({ community: device.community_id }) : json({ error: 'not paired' }, 404)
    }
    if (path === '/auth/tiktok/desktop' || (path === '/auth/tiktok/callback' && url.searchParams.get('state')?.startsWith('sc-tiktok-'))) {
      return tiktokDesktopOAuth(request, url, env, (community, hash) => notifyConnected('tiktok', community, hash))
    }
    if (path === '/api/pairing/events' && request.method === 'GET') {
      if (!env.ENCOUNTER_EVENTS || request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return new Response(null, { status: 426 })
      const provider = url.searchParams.get('provider')
      if (provider !== 'kick' && provider !== 'tiktok') return new Response(null, { status: 400 })
      const protocols = request.headers.get('Sec-WebSocket-Protocol')?.split(',').map(value => value.trim()) ?? []
      const token = protocols.find(protocol => /^auth\.[a-f0-9]{64}$/.test(protocol))
      if (!token || !protocols.includes('sc-pair-v1')) return new Response(null, { status: 401 })
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token.slice(5)))
      const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
      const pairings = provider === 'kick' ? 'kick_pairings' : 'tiktok_device_pairings'
      const channels = provider === 'kick' ? 'kick_channels' : 'tiktok_channels'
      const allowed = await env.DB.prepare('SELECT 1 AS allowed WHERE EXISTS (SELECT 1 FROM ' + pairings +
        ' WHERE device_hash = ? AND expires_at > ?) OR EXISTS (SELECT 1 FROM devices JOIN ' + channels +
        ' USING (community_id) WHERE key_hash = ? AND revoked_at IS NULL)').bind(hash, Date.now(), hash).first()
      if (!allowed) return new Response(null, { status: 401 })
      return env.ENCOUNTER_EVENTS.getByName(pairingChannel(provider, hash))
        .fetch('https://events.internal/pairing', { headers: { Upgrade: 'websocket' } })
    }
    if (path.startsWith('/api/tiktok/')) return tiktokDevice(request, url, env, await authorizedDevice(request, env.DB))
    if (path.startsWith('/api/kick/')) return kickDevice(request, url, env, await authorizedDevice(request, env.DB), community => {
      ctx?.waitUntil(wakeDevice(env.ENCOUNTER_EVENTS, community, 'kick').catch(() => {}))
    })
    if (request.method === 'GET' && path === '/api/health') {
      const migration = await env.DB.prepare('SELECT version FROM schema_version WHERE version = 1').first()
      return json({ status: migration ? 'ok' : 'unavailable' }, migration ? 200 : 503)
    }
    if((path==='/api/rankings'||path==='/api/dev/ranks') && env.SC_TRAINER_DEV==='1' && request.method==='POST'){
      const device=await authorizedDevice(request,env.DB)
      if(!device)return new Response(null,{status:401})
      let boards
      try{boards=await readBatch(request,'boards')}catch{}
      const queries=[]
      for(const key of ['stars','species','wins','bestRun']){
        const pages=boards?.[key]
        if(!Array.isArray(pages)||pages.some(page=>!Array.isArray(page)||page.length>20||page.some(row=>
          !Array.isArray(row)||row.length!==3||typeof row[0]!=='string'||row[0].length>160||
          !Number.isSafeInteger(row[1])||row[1]<0||!Number.isSafeInteger(row[2])||row[2]<1)))
          return new Response(null,{status:400})
        queries.push(env.DB.prepare('INSERT INTO community_rankings VALUES(?,?,?) ON CONFLICT(community_id,metric) '+
          'DO UPDATE SET pages=excluded.pages WHERE pages!=excluded.pages').bind(device.community_id,key,JSON.stringify(pages)))
      }
      await env.DB.batch(queries)
      return new Response(null,{status:204})
    }
    if (path === '/api/chat-diagnostics') {
      if (request.method !== 'POST') return new Response(null, { status: 404 })
      const device = await authorizedDevice(request, env.DB)
      if (!device) return new Response(null, { status: 401 })
      let input
      try { input = await readBatch(request, 'events', 6144) } catch { return new Response(null, { status: 400 }) }
      const kinds = ['ingress', 'reply']
      const results = ['sent', 'failed', 'expired', 'queueFull', 'kickPermission', 'kickRateLimited', 'kickRejected', 'kickSameAccount', 'kickUnavailable']
      const duration = value => value == null || Number.isSafeInteger(value) && value >= 0 && value <= 600_000
      if (!Array.isArray(input) || !input.length || input.length > 24 || input.some(event => !event ||
          !['kick', 'twitch'].includes(event.platform) || !kinds.includes(event.kind) || !results.includes(event.result) ||
          !duration(event.queueMs) || !duration(event.sendMs) || !duration(event.receivedMs))) {
        return new Response(null, { status: 400 })
      }
      const events = input.map(({platform, kind, result, queueMs, sendMs, receivedMs}) =>
        ({ platform, kind, result, queueMs, sendMs, receivedMs }))
      const bucket = Math.floor(Date.now() / 60_000)
      await env.DB.batch([
        env.DB.prepare('INSERT OR IGNORE INTO private_chat_diagnostics VALUES (?, ?, ?)').bind(device.community_id, bucket, JSON.stringify(events)),
        env.DB.prepare('DELETE FROM private_chat_diagnostics WHERE bucket < ?').bind(bucket - 1440)
      ])
      return new Response(null, { status: 204 })
    }
    if (request.method === 'POST' && path === '/api/portal-season') {
      const device = await authorizedDevice(request, env.DB)
      if (!device) return json({ error: 'unauthorized' }, 401)
      let until
      try { until = await readBatch(request, 'until', 128) } catch { return json({ error: 'invalid season' }, 400) }
      if (!Number.isSafeInteger(until) || (until !== -1 && (until < 1_000_000_000_000 ||
          until > Date.now() + 32 * 86_400_000))) return json({ error: 'invalid season' }, 400)
      await env.DB.prepare('INSERT INTO shop_online (community_id, seen_at, winter_until) VALUES (?, 0, ?) ' +
        'ON CONFLICT(community_id) DO UPDATE SET winter_until = excluded.winter_until ' +
        'WHERE shop_online.winter_until != excluded.winter_until').bind(device.community_id, until).run()
      return new Response(null, { status: 204 })
    }
    if (request.method === 'POST' && path === '/api/stream-status') {
      const device = await authorizedDevice(request, env.DB)
      if (!device) return json({ error: 'unauthorized' }, 401)
      let platforms
      try { platforms = await readBatch(request) } catch { return json({ error: 'invalid status' }, 400) }
      if (!Array.isArray(platforms) || platforms.length > 3 || new Set(platforms.map(item => item?.provider)).size !== platforms.length ||
          platforms.some(item => !['twitch', 'kick', 'tiktok'].includes(item?.provider) || !(item.provider === 'tiktok' ? validTikTokLogin(item.login) : /^[a-z0-9_-]{1,30}$/i.test(item.login ?? '')) ||
            typeof item.live !== 'boolean' || typeof item.thumbnail !== 'string' || item.thumbnail.length > 500)) return json({ error: 'invalid status' }, 400)
      const maintenance = request.headers.get('X-App-Maintenance') === '1'
      let kick, erasures, links, identityRevision, kickStreamEvents
      if (maintenance) {
        const kickUrl = new URL('/api/kick/live', url)
        if (request.headers.get('X-Kick-Stream-Events') === '1') kickUrl.searchParams.set('events', '1')
        const [kickResponse, privacy, identityVersion] = await Promise.all([
          kickDevice(new Request(kickUrl), kickUrl, env, device),
          deviceErasures(env.DB, device.community_id),
          env.DB.prepare('SELECT revision FROM identity_link_revision WHERE id = ?').bind(1).first()
        ])
        const kickStatus = await kickResponse.json()
        kick = kickStatus.channel ?? null
        erasures = privacy.results
        identityRevision = identityVersion.revision
        if (request.headers.get('X-Identity-Version') !== String(identityRevision)) {
          links = (await env.DB.prepare(communityIdentityPairs).bind(device.community_id).all()).results
        }
        platforms = platforms.filter(item => item.provider !== 'kick')
        if (kick) platforms.push({ ...kick, provider: 'kick' })
        kickStreamEvents = kickStatus.streamEvents
      }
      await env.DB.prepare('INSERT INTO community_stream_status (community_id, seen_at, platforms, event_presence) VALUES (?, ?, ?, ?) ' +
        'ON CONFLICT(community_id) DO UPDATE SET seen_at = excluded.seen_at, platforms = excluded.platforms, event_presence = excluded.event_presence, disconnected = 0 ' +
        'WHERE community_stream_status.platforms IS NOT excluded.platforms OR community_stream_status.event_presence != excluded.event_presence ' +
        'OR community_stream_status.disconnected = 1 OR excluded.event_presence = 0')
        .bind(device.community_id, Date.now(), JSON.stringify(platforms), Number(maintenance)).run()
      return maintenance ? json({ kick, erasures, links, identityRevision, kickStreamEvents }) : new Response(null, { status: 204 })
    }
    if (request.method === 'POST' && path === '/api/announcements') {
      const device = await authorizedDevice(request, env.DB)
      if (!device) return json({ error: 'unauthorized' }, 401)
      let events
      try { events = await readBatch(request) } catch { return json({ error: 'invalid announcements' }, 400) }
      if (!Array.isArray(events) || !events.length || events.length > 12 || events.some(event =>
        !/^[a-f0-9]{32}$/.test(event?.id ?? '') || typeof event.message !== 'string' ||
        !event.message.trim() || event.message.length > 500)) return json({ error: 'invalid announcements' }, 400)
      return json({ received: events.length })
    }
    if (path === '/api/game-data') {
      const device = await authorizedDevice(request, env.DB)
      if (!device) return json({ error: 'unauthorized' }, 401)
      if (request.method !== 'PUT') return new Response(null, { status: 405 })
      let packed
      try {
        packed = await readBatch(request, 'packed')
        validateGameData(await decodeGameData(packed))
      } catch { return json({ error: 'invalid game data' }, 400) }
      const authorized = 'EXISTS (SELECT 1 FROM devices WHERE key_hash = ? AND revoked_at IS NULL)'
      await env.DB.batch([
        env.DB.prepare('DELETE FROM community_game_data WHERE community_id = ? AND ' + authorized).bind(device.community_id, device.key_hash),
        ...packed.match(/.{1,48000}/g).map((part, index) =>
          env.DB.prepare('INSERT INTO community_game_data SELECT ?, ?, ? WHERE ' + authorized)
            .bind(device.community_id, index, part, device.key_hash))
      ])
      return new Response(null, { status: 204 })
    }
    if (path === '/api/ability-roster') {
      const device = await authorizedDevice(request, env.DB)
      if (!device) return json({ error: 'unauthorized' }, 401)
      if (request.method !== 'PUT') return new Response(null, { status: 405 })
      let roster
      try { roster = await readBatch(request, 'roster') } catch { return json({ error: 'invalid ability roster' }, 400) }
      if (!validAbilityRoster(roster)) return json({ error: 'invalid ability roster' }, 400)
      const packed = JSON.stringify(Object.fromEntries(Object.entries(roster).map(([id, { abilities }]) => [id, { abilities }])))
      await env.DB.prepare('INSERT INTO community_ability_rosters (community_id, roster) SELECT ?, ? WHERE EXISTS ' +
        '(SELECT 1 FROM devices WHERE key_hash = ? AND revoked_at IS NULL) ON CONFLICT (community_id) DO UPDATE SET roster = excluded.roster ' +
        'WHERE community_ability_rosters.roster IS NOT excluded.roster').bind(device.community_id, packed, device.key_hash).run()
      return new Response(null, { status: 204 })
    }
    if (path === '/live/shiny-cue') return new Response(null, { status: 410 })
    if (path === '/api/shiny-cue') return new Response(null, { status: 204 })
    if (path === '/api/web-game') {
      const device = await authorizedDevice(request, env.DB)
      if (!device) return json({ error: 'unauthorized' }, 401)
      let receipts
      try { receipts = await readBatch(request) } catch { return json({ error: 'invalid receipts' }, 400) }
      const updates = Array.isArray(receipts) ? receipts.flatMap(receipt => receipt?.viewer ? [receipt.viewer] : []) : []
      const compact = env.SC_PASSIVE_PROGRESS === '1' ? [] : null
      const writes = viewerWrites(env.DB, device, updates, undefined, compact)
      if (writes instanceof Response) return writes
      const grouped = receiptProgress(env.DB, device, compact)
      if (grouped) writes.unshift(grouped)
      const notices = []
      const received = await finishWebGame(request, env.DB, device, receipts, writes, env.ENCOUNTER_EVENTS &&
        ((account, id) => notices.push({ account, id })))
      await notifyReceipts(env.ENCOUNTER_EVENTS, device.community_id, notices).catch(() => {})
      return received ? json({ received, ...(request.headers.get('X-Progress-Ack') === '1' ?
        { synced: updates.map(({ id, revision }) => ({ id, revision })) } : {}) }) : json({ error: 'invalid receipts' }, 400)
    }
    if (request.method === 'POST' && path === '/api/sync') return synchronize(request, env.DB, env.SC_PASSIVE_PROGRESS === '1', env.ENCOUNTER_EVENTS, ctx)
    if (request.method === 'POST' && path === '/api/devices/register') return registerDevice(request, env.DB)
    if (request.method === 'POST' && path === '/api/movesets') return movesets(request, env.DB, env.SC_TRAINER_DEV==='1')
    if (path === '/api/identity-link' && request.method === 'GET') {
      const device = await authorizedDevice(request, env.DB)
      if (!device) return json({ error: 'unauthorized' }, 401)
      const viewer = url.searchParams.get('viewer') ?? ''
      if (!/^twitch:\d{1,24}$/.test(viewer)) return json({ error: 'invalid viewer' }, 400)
      const linked = await env.DB.prepare('SELECT k.viewer_id ' + activeIdentityPairs + ' AND t.viewer_id = ? LIMIT 1')
        .bind(device.community_id, viewer).first()
      return json({ kickId: linked?.viewer_id ?? null })
    }
    if (path === '/api/admin-actions' && request.method === 'POST') {
      const device = await authorizedDevice(request, env.DB)
      if (!device) return json({ error: 'unauthorized' }, 401)
      let receipts
      try { receipts = await readBatch(request) } catch { return json({ error: 'invalid admin receipts' }, 400) }
      const received = await finishAdminActions(env.DB, device, receipts)
      return received ? json({ received }) : json({ error: 'invalid admin receipts' }, 400)
    }
    if (path === '/api/shop/events' && request.method === 'GET') {
      if (!env.ENCOUNTER_EVENTS || request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return new Response(null, { status: 426 })
      const protocols = request.headers.get('Sec-WebSocket-Protocol')?.split(',').map(value => value.trim()) ?? []
      const token = protocols.find(protocol => /^auth\.[a-f0-9]{64}$/.test(protocol))?.slice(5)
      const version = env.SC_BOT_SOCKET === '1' && protocols.includes('sc-wake-v3') ? 3 : protocols.includes('sc-wake-v2') ? 2 : protocols.includes('sc-wake-v1') ? 1 : 0
      const device = version && token && await authorizedDevice(request, env.DB, 'Bearer ' + token)
      if (!device) return new Response(null, { status: 401 })
      const events = env.ENCOUNTER_EVENTS
      return events.get(events.idFromName('orders:' + device.community_id))
        .fetch(version === 3 ? 'https://events.internal/device-v3' : version === 2 ? 'https://events.internal/device-v2' : 'https://events.internal/device', {
          headers: { Upgrade: 'websocket', ...(version >= 2 ? { 'X-Device-Community': device.community_id } : {}), ...(version === 3 ? { 'X-Device-Key': device.key_hash } : {}) }
        })
    }
    if (path === '/api/shop') return deviceShop(request, env.DB, env.ENCOUNTER_EVENTS, env.SC_PASSIVE_PROGRESS === '1', env.SC_BATCH_DISPATCH === '1')
    if (request.method === 'GET' && path === '/api/privacy') return deviceErasure(request, env.DB)
    return await portal(request, new URL(request.url), env, ctx) ?? json({ error: 'not found' }, 404)
  }
}
