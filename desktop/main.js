import {equipped as equippedMedals} from '../ui/badge-rules.js'
import {collectionStore} from './ornament-packs.js'
let ornamentStore
import {parseTrainerOrder} from '../ui/trainer.js'
import { parseTrainingCommand } from '../ui/training.js'
import { liveLocalSettings } from '../ui/live-local-settings.js'
import { activeTmLearn, applyTmLearn, learnedTmMoves, parseTmCommand } from '../ui/tm.js'
import { hatchAsset } from '../ui/hatch-assets.js'
import { app, BrowserWindow, dialog, safeStorage, session, shell } from 'electron'
import { createHash, randomBytes } from 'node:crypto'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import { appendFileSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs'
import { cueType, maxCueBytes } from '../ui/shiny-cue.js'
import { normalizeCommand, recognizedChatCommand } from './commands.js'
import { createChatReplyQueue } from './chat-replies.js'
import { connectTwitch } from './twitch.js'
import { startCloudSync } from './cloud-sync.js'
import { sendLocalState } from './local-state.js'
import { openProgress } from './progress.js'
import { openAnalytics } from './analytics.js'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { createBotSocket } from './bot-socket.js'
import { createChatClock } from './chat-clock.js'
import { openKickChatProbe } from './kick-chat-probe.js'
import { readTikTokChat } from './tiktok.js'
import { botCategory, chatBotEnabled, botCopy, botResponse, botSignature, defaultBot, formatBotReply, validateBot } from '../ui/bot-copy.js'
import { createEncounterNotices } from './notices.js'
import { createGame, creatures, validRaidRewards, isRaidMegaStone } from './game.js'
import { level } from '../ui/levels.js'
import { spriteScale } from '../ui/sprites.js'
import { specialEncounterTag } from '../ui/capture-rates.js'
import { projectLinks } from '../ui/about.js'
import { hasAppArchive, stageUpdate } from './install-update.js'
import { legendaryRewardAlerts, raidMegaStoneAlert } from './legendary-rewards.js'
import { checkForUpdate } from './update-check.js'
import { evolutionParent, isFirstStage } from '../ui/evolution.js'

if (!app.requestSingleInstanceLock()) app.exit(0)
let mainWindow
const previewPort = !app.isPackaged && Number(app.commandLine.getSwitchValue('sc-local-port'))
const localPort = Number.isInteger(previewPort) && previewPort >= 1024 && previewPort <= 65535 ? previewPort : 43127
const localOrigin = 'http://127.0.0.1:' + localPort
const controlToken = randomBytes(32).toString('hex')
const hasLocalControl = req => (req.headers.cookie ?? '').split(';').some(part => part.trim() === 'sc_local_control=' + controlToken)
app.on('second-instance', () => {
  if (!mainWindow || mainWindow.isDestroyed()) return
  if (mainWindow.isMinimized()) mainWindow.restore()
  mainWindow.show()
  mainWindow.focus()
})

const battleRules = await import('../dev/battle.js')
const battleStats = battleRules.battleSpecies
const { activeAbilityData, abilityRoster, applyAbilities, parseAbilityCommand } = await import('../ui/abilities.js')
const { activeMegaBalance, applyMegaBalance, megaForms, megaName } = await import('../ui/megas.js')
const { raidBossEntry, randomRaidBoss, simEntry, simulateMatchup } = await import('./balance-sim.js')
let simulating = false
const defaultRaidBosses = JSON.parse(await readFile(new URL('../ui/raid-bosses.json', import.meta.url)))
const raidBossKey = boss => String(boss.id ?? boss.species)
function validateRaidBosses(data) {
  data = migrateRaidRoster(data)
  if (!Array.isArray(data?.bosses) || !data.bosses.length || data.bosses.length > 100 ||
      data.bosses.some(boss => !battleStats(boss?.species) || !manifest.species.some(item => Number(item.id) === boss.species) ||
        !['easy', 'medium', 'hard', 'expert'].includes(boss.difficulty) ||
        (boss.id !== undefined && (typeof boss.id !== 'string' || !/^[a-z0-9-]{1,60}$/.test(boss.id))) ||
        (boss.megaForm && (megaForms[boss.megaForm]?.id !== boss.species || !boss.id)) ||
        (boss.dropTable !== undefined && !validRaidRewards(boss.dropTable)) ||
        (boss.viewerTarget !== undefined && (!Number.isInteger(boss.viewerTarget) || boss.viewerTarget < 1 || boss.viewerTarget > 100)) ||
        (boss.stageHpFactor !== undefined && (!Number.isFinite(boss.stageHpFactor) || boss.stageHpFactor < .25 || boss.stageHpFactor > 2)) ||
        (boss.replaceGlobalDrops !== undefined && typeof boss.replaceGlobalDrops !== 'boolean')) ||
      new Set(data.bosses.map(raidBossKey)).size !== data.bosses.length) throw new Error('Invalid raid boss roster')
  const bosses = data.bosses.map(boss => {
    const reference = defaultRaidBosses.bosses.find(entry => raidBossKey(entry) === '9')
    const defaults = defaultRaidBosses.bosses.find(entry => raidBossKey(entry) === raidBossKey(boss)) ??
      defaultRaidBosses.bosses.find(entry => entry.species === boss.species) ?? reference
    const previousLopunnyMoves = boss.moves?.join(',') === 'quick,punch,focus'
    const supplied = raidBossKey(boss) === 'mega-428' && previousLopunnyMoves ? defaults.moves : boss.moves ?? defaults.moves
    if (!Array.isArray(supplied) || supplied.some(id => id !== 'dragonaura' && (!battleRules.moves[id] || battleRules.moves[id].ultimate))) throw new Error('Invalid boss moveset')
    const moves = [...new Set([...supplied.filter(id => id !== 'dragonaura'), ...defaults.moves])].slice(0, 6)
    const isArea = id => ['area', 'pierce'].includes(battleRules.moves[id]?.kind) && battleRules.moves[id].power > 0
    const defaultArea = defaults.moves.find(isArea)
    if (defaultArea && !moves.some(isArea)) moves[5] = defaultArea
    const stats = { ...defaults.stats, ...boss.stats, maxHp: 100_000 }
    const keys = ['attack', 'defense', 'specialAttack', 'specialDefense', 'speed']
    if (keys.some(key => !Number.isFinite(stats[key]) || stats[key] <= 0)) throw new Error('Invalid boss stats')
    const dropTable = boss.dropTable?.filter(reward => !isRaidMegaStone(reward))
    return { ...defaults, ...boss, difficulty: boss.difficulty === 'expert' ? 'hard' : boss.difficulty, moves, stats, dropTable }
  })
  for (const stock of defaultRaidBosses.bosses.filter(boss => manifest.species.some(item => Number(item.id) === boss.species))) {
    if (!bosses.some(boss => raidBossKey(boss) === raidBossKey(stock))) bosses.push(stock)
  }
  if (bosses.some(boss => ['attack','defense','specialAttack','specialDefense','speed','damageScale','damageReceivedScale','chipHp']
    .some(key => !Number.isFinite(boss.stats[key]) || boss.stats[key] <= 0) ||
      (boss.moves && (!Array.isArray(boss.moves) || boss.moves.length !== 6 ||
      new Set(boss.moves).size !== boss.moves.length || boss.moves.some(id => !Object.hasOwn(battleRules.moves, id) || battleRules.moves[id].ultimate))) ||
      (boss.ultimate && !battleRules.moves[boss.ultimate]?.ultimate) ||
      (boss.ultimatePp !== undefined && (!Number.isInteger(boss.ultimatePp) || boss.ultimatePp < 1 || boss.ultimatePp > 10)))) throw new Error('Invalid boss moveset')
  return { ...data, balanceVersion: defaultRaidBosses.balanceVersion, bosses }
}
function migrateRaidRoster(data) {
  if (!Array.isArray(data?.bosses) || data.balanceVersion === defaultRaidBosses.balanceVersion) return data
  if ([1, 2].includes(data.balanceVersion)) {
    const previousHp = new Map(Object.entries({
      6: 1.15, 25: .92, 869: .88, 'mega-charizard-x': .91, 'mega-65': 1.08, 'mega-80': .77,
      'mega-142': .69, 'mega-229': .95, 'mega-254': 1.06, 'mega-303': .94, 'mega-308': .76,
      'mega-310': .85, 'mega-334': .90, 'mega-354': .94, 'mega-359': .95, 'mega-428': .48,
      'mega-475': .75, 'mega-530': .88, 'mega-604': .94, 'mega-670': .92, 'mega-701': .84
    }))
    if (data.balanceVersion === 1) {
      previousHp.set('9', .68)
      previousHp.set('mega-248', 1.08)
      previousHp.set('mega-381', .68)
    }
    return { ...data, bosses: data.bosses.map(boss => {
      if (!boss) return boss
      const key = raidBossKey(boss)
      if (!previousHp.has(key) || boss.stageHpFactor !== previousHp.get(key)) return boss
      const stock = defaultRaidBosses.bosses.find(entry => raidBossKey(entry) === key)
      return { ...boss, stageHpFactor: stock.stageHpFactor }
    }) }
  }
  const oldRotationIds = new Set(['raid-easy', 'raid-normal', 'raid-hard'])
  return { ...data, bosses: data.bosses.filter(boss => !oldRotationIds.has(boss?.id)).map(boss => {
    if (!boss) return boss
    const stock = defaultRaidBosses.bosses.find(entry => raidBossKey(entry) === raidBossKey(boss))
    return stock ? { ...boss, ...stock, dropTable: boss.dropTable, replaceGlobalDrops: boss.replaceGlobalDrops } : boss
  }) }
}
let raidBosses = defaultRaidBosses
let queuedRaid
let queuedCycleEvent
let battleRetryAt = 0
const raidDifficulties = { easy: ['Fácil', 'Easy'], medium: ['Normal', 'Normal'], hard: ['Difícil', 'Hard'], expert: ['Difícil', 'Hard'] }
let communityBattle
let lastTeamWinner
let duelStreak
let previewBattle
const attackPreviews = new Map()
import {createRosterLease} from './battle-roster.js'
let battleTimer
function communityBattleActive() {
  return Boolean(communityBattle && !(communityBattle.series ?? communityBattle.battle).over)
}
let battleDueAt = 0
let battleBannerUntil = 0
let battleStarting = false
let startingEvent
let syncDevice
let pendingReset
let resetRequest
let kickStatus = ''
const kickDirectEnabled = !app.commandLine.hasSwitch('sc-kick-webhook-only')
const kickChatReceipts = new Map()
const kickIdentityLinks = new Map()
let kickDirectWindow
let kickDirectStarting = false
let kickDirectConnected = false
let kickDirectLogin
const pendingKickRelay = new Map()
let tiktokStatus = ''
let tiktokLogin = ''
let stopTikTok
let tiktokPairing
let stopTikTokPairing
let tiktokLinks = new Map()
const tiktokMessages = []
const tikTokNotice = message => {
  if (!message) return
  const at = Date.now()
  if (tiktokMessages.some(item => item.text === message && at - item.at < 5000)) return
  tiktokMessages.push({ id: randomBytes(8).toString('hex'), at, text: message.slice(0, 220) })
  if (tiktokMessages.length > 16) tiktokMessages.shift()
}

let kickCursor = 0
const chatClock = createChatClock()
let kickTimer
const botTestStatus = {}
const lastBotTest = new Map()
const liveChannels = new Map()
const activityLog = []
let diagnosticsFile
let analytics
const analyticsSalt = randomBytes(32)
const auditEvents = new Set([
  'app_started', 'shop_order_result', 'shop_ack_error', 'shop_ack',
  'web_game_result', 'web_game_ack_error', 'web_game_ack', 'web_admin_action'
])
let lastOverlayRoster = ''
function logDiagnostic(event, fields = {}) {
  if (auditEvents.has(event)) analytics?.record(event, fields)
  if (!diagnosticsFile) return
  try {
    if ((statSync(diagnosticsFile, { throwIfNoEntry: false })?.size ?? 0) >= 2_000_000) {
      rmSync(diagnosticsFile + '.previous', { force: true })
      renameSync(diagnosticsFile, diagnosticsFile + '.previous')
    }
    appendFileSync(diagnosticsFile, JSON.stringify({ at: new Date().toISOString(), event, ...fields }) + '\n')
  } catch (error) { console.warn('Could not write game diagnostics:', error.code ?? error.name) }
}
const localChat = []
const commandTimes = new Map()
let lastWild = null
const remember = (list, entry) => { list.push({ ...entry, at: Date.now() }); if (list.length > 100) list.shift() }
const rememberChat = (platform, name, message) => remember(localChat, { platform, name, message: message.slice(0, 500) })
const isLive = provider => liveChannels.get(provider)?.live === true
function publicCommunityLink() {
  const portal = new URL(setup.webUrl || syncDevice?.url || publicPortal)
  portal.username = ''
  portal.password = ''
  portal.search = ''
  portal.hash = ''
  if (syncDevice?.community) portal.searchParams.set('community', syncDevice.community)
  return portal.href
}

let challengeOffer
let pendingChallengeStart

function expireChallengeOffer(now = Date.now()) {
  if (!challengeOffer || challengeOffer.expires > now) return
  const { names } = challengeOffer
  challengeOffer = undefined
  announceChallenge('challengeExpired', names)
}

function announceChallenge(code, names) {
  const message = formatBotReply(bot, code, { from: names[0], to: names[1] })
  if (message) announceInLiveChats(botSignature(bot, message))
}

function challengeCommand(id, text, platform) {
  const [command, target, amount, extra] = normalizeCommand(text).split(' ')
  const reply = (code, values = {}) => {
    if (['challengeOffered', 'challengeAccepted', 'challengeDeclined'].includes(code)) {
      const message = botSignature(bot, formatBotReply(bot, code, values))
      if (message && platform === 'twitch' && kickConnected && isLive('kick')) void sendKickMessage(message).catch(() => {})
      if (message && platform === 'kick' && twitchAllowed() && isLive('twitch')) void disconnectTwitch?.announce(message).catch(() => {})
    }
    return { code, ...values }
  }
  expireChallengeOffer()
  const offer = challengeOffer
  if (command === '!decline') {
    if (offer?.to !== id) return reply('challengeMissing')
    challengeOffer = undefined
    return reply('challengeDeclined', { from: offer.names[0], to: offer.names[1] })
  }
  if (game.config.running === false || battleStarting || communityBattleActive() || game.fateWheel() || game.challengePending()) {
    return reply('challengeBusy')
  }
  const minimum = game.config.shopPrices['challenge-ticket']
  const fundsReply = (problem, names) => reply({
    minimum: 'challengeMinimum', ticket: 'challengeTicket', hostFunds: 'challengeNoFunds',
    guestFunds: 'challengeNoFunds', roster: 'challengeRoster'
  }[problem], { minimum, viewer: names[problem === 'guestFunds' ? 1 : 0] })
  if (command === '!accept') {
    if (offer?.to !== id) return reply('challengeMissing')
    challengeOffer = undefined
    const problem = game.challengeCheck(offer.from, id, offer.stake)
    if (problem) return fundsReply(problem, offer.names)
    if (!game.beginChallenge(offer.from, id, offer.stake)) return reply('challengeBusy')
    game.setBattleActive(true)
    pendingChallengeStart = { ...offer, at: Date.now() + 30_000 }
    persistGame()
    return reply('challengeAccepted', { from: offer.names[0], to: offer.names[1] })
  }
  if (offer) return reply('challengeBusy')
  if (!target || extra || !amount || !/^\d+$/.test(amount) || !Number.isSafeInteger(Number(amount))) return reply('challengeUsage', { minimum })
  const viewers = game.snapshot().viewers
  const name = target.replace(/^@/, '')
  const matches = Object.entries(viewers).filter(([key, viewer]) => /^(twitch|kick|tiktok-chat):\d+$/.test(key) &&
    viewer.active && viewer.displayName?.toLowerCase() === name)
  if (matches.length !== 1 || matches[0][0] === id) return reply('challengeRoster')
  const [to, guest] = matches[0]
  const stake = Number(amount)
  const names = [viewers[id]?.displayName ?? id, guest.displayName]
  const problem = game.challengeCheck(id, to, stake)
  if (problem) return fundsReply(problem, names)
  challengeOffer = { from: id, to, stake, names, expires: Date.now() + 60_000 }
  return reply('challengeOffered', { from: names[0], to: names[1], stake })
}

function startDueChallenge() {
  if (!pendingChallengeStart || pendingChallengeStart.at > Date.now()) return
  const offer = pendingChallengeStart
  pendingChallengeStart = undefined
  const fail = () => {
    if (game.config.running === false) return
    finishChallenge(undefined, true)
    announceChallenge('challengeInvalidTeams', offer.names)
  }
  void startCommunityBattle(false, undefined, true, undefined, offer)
    .then(status => { if (status !== 204) fail() })
    .catch(error => { console.error('Could not start challenge:', error); fail() })
}

function finishChallenge(winner, cancelled = false) {
  pendingChallengeStart = undefined
  game.setBattleActive(false)
  const elapsed = game.settleChallenge(winner, cancelled)
  if (battleDueAt) battleDueAt += elapsed
  if (battleRetryAt) battleRetryAt += elapsed
  game.setWildPaused(Boolean(battleDueAt), true)
  persistGame()
}

function chatAction(viewer, displayName, text, platform, save = true, sharedSummon = false) {
  if (pendingReset || !isLive(platform)) return ''
  const [action, ball = 'normal'] = normalizeCommand(text).split(' ')
  if (['!challenge', '!accept', '!decline'].includes(action)) return challengeCommand(viewer, text, platform)
  if (!sharedSummon && action === '!top' && game.trainerEnabled && normalizeCommand(text) === '!top') {
    const message = game.prestigePosition(viewer, bot.language === 'en')
    return message ? {code:'trainerCard',message} : {code:'joinFirst',viewer:displayName}
  }
  if (!sharedSummon && (action === '!trainercard' || (action === '!medallas' && game.trainerEnabled))) {
    const message = action === '!medallas' ? game.medalCard(viewer, bot.language === 'en') : game.trainerCard(viewer, bot.language === 'en')
    return message ? {code:'trainerCard',message} : {code:'joinFirst',viewer:displayName}
  }
  if (action.startsWith('!') && action !== '!balls') {
    if (!['!poke', '!catch', '!summon', '!summonshiny', '!evolve', '!candy', '!balls', '!legendaryticket', '!shiny'].includes(action)) return ''
    const now = performance.now()
    for (const [id, at] of commandTimes) if (now - at >= 5000) commandTimes.delete(id)
    if (commandTimes.has(viewer)) {
      if (action === '!catch') analytics?.record('capture_rejected', { platform, reason: 'cooldown' })
      return ''
    }
    commandTimes.set(viewer, now)
  }
  const balls = game.ballInventory(viewer)
  const en = bot.language === 'en'
  const names = { normal: 'Poké Ball', great: en ? 'Great Ball' : 'Super Ball', ultra: 'Ultra Ball', master: 'Master Ball' }
  if (action === '!balls') {
    if (!balls) return { code: 'joinFirst', viewer: displayName }
    game.recordAction(viewer, { platform, action: '!inventory', result: 'ballInventory' })
    if (save) persistGame()
    const inventory = Object.entries(names).filter(([key]) => balls[key] > 0)
      .map(([key, name]) => name + ' ×' + balls[key]).join(' · ')
    return { code: 'ballInventory', viewer: displayName, inventory: inventory || (en ? 'No Poké Balls' : 'Sin Poké Balls') }
  }
  const result = game.chat(viewer, text, displayName, platform)
  if (action === '!catch' && !['caught','duplicateReward','escaped'].includes(result)) {
    analytics?.record('capture_rejected', { platform, encounter: game.encounterId(), reason: result })
  }
  if (action.startsWith('!')) logDiagnostic('game_command', { source: sharedSummon ? 'web' : 'chat', platform, command: action, result,
    ...(result === 'missingCreature' ? { viewerId: viewer, requested: normalizeCommand(text).slice(0, 100) } : {}) })
  const balance = { ball: names[ball], remaining: balls?.[ball] }
  if (action.startsWith('!')) {
    remember(activityLog, { platform, name: displayName, message: text.slice(0, 120), result })
    const capture = ['caught', 'duplicateReward', 'escaped'].includes(result) ? {
      ball, remaining: balance.remaining, ...(result !== 'escaped' ? { pokemon: game.latestCapture()?.pokemon } : {})
    } : undefined
    game.recordAction(viewer, { platform, action: normalizeCommand(text).slice(0, 120), result, ...(capture ? { capture } : {}) })
    if (save || (platform === 'kick' && !sharedSummon && result === 'candyUsed')) {
      persistGame(result === 'candyUsed' ? { urgentViewers: new Set([viewer]) } : undefined)
    }
  }
  if (result === 'caught' || result === 'duplicateReward') return { code: 'catchSuccess', ...game.latestCapture(), ...balance }
  if (result === 'escaped' || result === 'noBalls') return { code: result, viewer: displayName, ...balance }
  if (result === 'joined' && game.starterName(viewer)) return { code: 'joined', viewer: displayName, pokemon: game.starterName(viewer) }
  return result === 'joined' ? '' : { code: result, viewer: displayName }
}
let kickConnected
let kickRegistration
let stopKickPairing
let twitchPaired = false
const twitchAllowed = () => (!syncDevice?.community.startsWith('kick-') && !syncDevice?.community.startsWith('tiktok-')) || twitchPaired
const lastKickLink = new Map()
const kickAbort = new AbortController()
const privateChatDiagnostics = []
let diagnosticCommunity
let chatDiagnosticTimer
function queueChatDiagnostic(event) {
  if (!syncDevice || syncDevice.url !== publicPortal || kickAbort.signal.aborted) return
  if (diagnosticCommunity !== syncDevice.community) {
    diagnosticCommunity = syncDevice.community
    privateChatDiagnostics.length = 0
  }
  if (privateChatDiagnostics.length >= 48) privateChatDiagnostics.shift()
  privateChatDiagnostics.push(event)
  chatDiagnosticTimer ??= setTimeout(flushChatDiagnostics, 60_000)
}
async function flushChatDiagnostics() {
  if (kickAbort.signal.aborted) return
  if (!syncDevice || syncDevice.url !== publicPortal || syncDevice.community !== diagnosticCommunity) {
    privateChatDiagnostics.length = 0
  }
  const community = diagnosticCommunity
  const events = privateChatDiagnostics.splice(0, 24)
  if (events.length) {
    try {
      const response = await deviceRequest('/api/chat-diagnostics', { events })
      if (!response.ok) throw new Error('Diagnostic upload failed')
    } catch {
      if (syncDevice?.community === community && diagnosticCommunity === community && !kickAbort.signal.aborted) {
        privateChatDiagnostics.unshift(...events)
        if (privateChatDiagnostics.length > 48) privateChatDiagnostics.splice(0, privateChatDiagnostics.length - 48)
      }
    }
  }
  chatDiagnosticTimer = !kickAbort.signal.aborted && privateChatDiagnostics.length ?
    setTimeout(flushChatDiagnostics, 60_000) : undefined
}
const reportChatReply = platform => (result, queueMs, sendMs) => {
  if (result !== 'sent' || queueMs >= 2000 || sendMs >= 2000) {
    logDiagnostic('chat_reply', { platform, result, queueMs, sendMs })
    queueChatDiagnostic({ platform, kind: 'reply', result, queueMs, sendMs })
  }
}
const queueKickReply = createChatReplyQueue(sendKickMessage, { signal: kickAbort.signal, report: reportChatReply('kick') })

let shinyCue
let fateCue
let syncedAbilityRoster
let syncingAbilityRoster = false
const gameDataOverrides = {}
let gameDataRevision = 0
let syncedGameData
let syncingGameData = false
const shinyCueFile = () => join(app.getPath('userData'), 'shiny-cue')
const fateCueFile = () => join(app.getPath('userData'), 'fate-cue.mp3')

async function syncAbilityRoster() {
  if (!syncDevice || game.config.running === false || syncingAbilityRoster) return
  const device = syncDevice
  const roster = abilityRoster()
  if (syncedAbilityRoster?.device === device && syncedAbilityRoster.roster === roster) return
  syncingAbilityRoster = true
  try {
    const response = await fetch(new URL('/api/ability-roster', device.url), {
      method: 'PUT', headers: { Authorization: 'Bearer ' + device.token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ roster }), signal: AbortSignal.timeout(8000), redirect: 'error'
    })
    if (response.ok) syncedAbilityRoster = { device, roster }
  } finally {
    syncingAbilityRoster = false
  }
}

async function syncGameData() {
  if (!syncDevice || game.config.running === false || syncingGameData) return false
  const device = syncDevice
  const revision = gameDataRevision
  if (syncedGameData?.device === device && syncedGameData.revision === revision) return true
  syncingGameData = true
  try {
    const packed = gzipSync(JSON.stringify(gameDataOverrides)).toString('base64')
    if (packed.length > 700_000) return false
    const response = await fetch(new URL('/api/game-data', device.url), {
      method: 'PUT', headers: { Authorization: 'Bearer ' + device.token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ packed }), signal: AbortSignal.timeout(10000), redirect: 'error'
    })
    if (response.ok) syncedGameData = { device, revision }
    return response.ok
  } finally {
    syncingGameData = false
    if (device !== syncDevice || revision !== gameDataRevision) void syncGameData().catch(() => {})
  }
}

const configDirectory = () => join(process.env.PORTABLE_EXECUTABLE_DIR ?? (app.isPackaged ? dirname(app.getPath('exe')) : process.cwd()), 'data')
const configFiles = ['learnsets', 'base-stats', 'pokemon-abilities', 'statusmoves', 'egg-pool', 'catch-rates', 'encounter-rarities', 'raid-bosses', 'tmlearn', 'mega-balance']
// Public builds share combat rules with the static replay engine.
const communityFiles = new Set(['egg-pool','catch-rates','encounter-rarities','raid-bosses'])
function applyConfigFile(name, data, legacy = false) {
  if (app.isPackaged && !communityFiles.has(name)) throw new Error('Bundled combat rules only')
  switch (name) {
    case 'learnsets': {
      const sets = battleRules.addNewMovesToLegacyLearnsets(data)
      const bosses = sets.raidBosses === undefined ? null : validateRaidBosses(sets.raidBosses)
      battleRules.applyLearnsets(sets)
      if (bosses) raidBosses = bosses
      data = sets
      break
    }
    case 'base-stats': battleRules.applyBaseStats(data); break
    case 'pokemon-abilities': applyAbilities(data, { legacy }); return
    case 'statusmoves': battleRules.applyStatusMoves(data); break
    case 'egg-pool': game.setEggPool(data); break
    case 'catch-rates': game.setSpeciesRules('catch', data); break
    case 'encounter-rarities': game.setSpeciesRules('rarity', data); break
    case 'raid-bosses': data = raidBosses = validateRaidBosses(data); break
    case 'tmlearn': applyTmLearn(data, battleRules.moves); data = activeTmLearn(); break
    case 'mega-balance': applyMegaBalance(data); break
    default: throw new Error('Unsupported configuration')
  }
  gameDataOverrides[name] = data
  if (name === 'learnsets' || name === 'raid-bosses') {
    if (gameDataOverrides.learnsets) gameDataOverrides.learnsets = { ...gameDataOverrides.learnsets, raidBosses }
  }
  gameDataRevision++
}

function parseConfig(name, bytes) {
  if (bytes.length > (name === 'learnsets' ? 10_000_000 : 1_000_000)) throw new Error('JSON exceeds size limit')
  return JSON.parse(bytes.toString('utf8').replace(/^\uFEFF/, ''))
}

function reloadGameData(startup = false) {
  const loaded = [], errors = []
  let embeddedBossesAt = -1
  for (const name of configFiles) {
    if (app.isPackaged && !communityFiles.has(name)) continue
    const paths = [join(configDirectory(), name + '.json'), join(app.getPath('userData'), name + '.json')]
    const available = paths.map(path => ({ path, file: statSync(path, { throwIfNoEntry: false }) })).filter(({ file }) => file?.isFile())
    if (startup) available.sort((a, b) => b.file.mtimeMs - a.file.mtimeMs)
    if (!available.length) continue
    if (name === 'raid-bosses' && available[0].file.mtimeMs < embeddedBossesAt) continue
    try {
      const data = parseConfig(name, readFileSync(available[0].path))
      applyConfigFile(name, data, startup && available[0].path === paths[1])
      if (!startup && available[0].path === paths[0]) writeFileSync(paths[1], JSON.stringify(data))
      if (name === 'learnsets' && data.raidBosses) embeddedBossesAt = available[0].file.mtimeMs
      loaded.push(name + '.json')
    } catch (error) { errors.push(name + '.json — ' + error.message) }
  }
  return { loaded, errors }
}

function restoreBundledGameData() {
  const folder = configDirectory()
  const profile = app.getPath('userData')
  const files = configFiles.map(name => {
    const filename = name + '.json'
    const defaults = readFileSync(new URL('../ui/' + filename, import.meta.url))
    parseConfig(name, defaults)
    return { filename, defaults }
  })
  const backupPath = join(folder, 'backup-' + new Date().toISOString().replace(/[:.]/g, '-') + '-' + randomBytes(3).toString('hex'))
  mkdirSync(folder, { recursive: true })
  for (const [source, label] of [[folder, 'data'], [profile, 'profile']]) {
    for (const { filename } of files) {
      const from = join(source, filename)
      if (!statSync(from, { throwIfNoEntry: false })?.isFile()) continue
      const destination = join(backupPath, label)
      mkdirSync(destination, { recursive: true })
      writeFileSync(join(destination, filename), readFileSync(from), { flag: 'wx' })
    }
  }
  try {
    for (const { filename, defaults } of files) {
      const file = join(folder, filename)
      const pending = file + '.restore-' + randomBytes(6).toString('hex')
      try {
        writeFileSync(pending, defaults, { flag: 'wx' })
        renameSync(pending, file)
      } finally {
        rmSync(pending, { force: true })
      }
    }
    return { ...reloadGameData(), backupPath: statSync(backupPath, { throwIfNoEntry: false }) ? backupPath : undefined }
  } catch (error) {
    return { loaded: [], errors: [error.message], backupPath: statSync(backupPath, { throwIfNoEntry: false }) ? backupPath : undefined }
  }
}

function refreshStockCombatJson(profile) {
  const previous = {
    learnsets: ['21e7c9c7571f793bf01b392dd8f98ffa66797771b42bb889a3c7442a561857b5', '847944b8ef838797a62d1d1442a38a26875f065a82b2213a52d17898fb72345d'],
    'pokemon-abilities': 'a818a98110b10a10938a4d3895cb640f03f582de783c16c19ecd4925af1d312a',
    tmlearn: '9493047fb66b299560d6c95f0fabccd3bfcb14524bca4461c8b2aabbbf754b76'
  }
  for (const [name, digests] of Object.entries(previous)) {
    const filename = name + '.json'
    for (const directory of new Set([configDirectory(), profile])) {
      const file = join(directory, filename)
      const info = statSync(file, { throwIfNoEntry: false })
      if (!info?.isFile()) continue
      const stock = parseConfig(name, readFileSync(file))
      if (![].concat(digests).includes(createHash('sha256').update(JSON.stringify(stock)).digest('hex'))) continue
      const defaults = readFileSync(new URL('../ui/' + filename, import.meta.url))
      if (JSON.stringify(parseConfig(name, defaults)) === JSON.stringify(stock)) continue
      const temporary = file + '.refresh-' + randomBytes(6).toString('hex')
      try {
        writeFileSync(temporary, defaults, { flag: 'wx' })
        utimesSync(temporary, info.atime, info.mtime)
        renameSync(temporary, file)
      } finally {
        rmSync(temporary, { force: true })
      }
    }
  }
}

function setShinyCue(bytes) {
  const type = cueType(bytes)
  if (!type || bytes.length > maxCueBytes) return false
  shinyCue = { bytes, type, key: createHash('sha256').update(bytes).digest('hex') }
  return true
}

let spriteFolder = join(app.getAppPath(), 'pmd')
async function readSpriteManifest(folder) {
  return readFile(join(folder, 'manifest.json'), 'utf8').then(JSON.parse, error => {
    if (error.code !== 'ENOENT') throw error
    return null
  })
}
let manifest = await readSpriteManifest(spriteFolder)
if (!manifest && app.isPackaged) {
  spriteFolder = join(dirname(process.execPath), 'pmd')
  manifest = await readSpriteManifest(spriteFolder)
}
manifest ??= { species: creatures.map(name => ({ name, normal: null, shiny: null })) }
const catalogVersion = createHash('sha256').update(JSON.stringify(manifest.species))
  .update(await readFile(new URL('../ui/ui.js', import.meta.url)))
  .update(await readFile(new URL('../ui/ornaments.js', import.meta.url)))
  .update(await readFile(new URL('../ui/sprites.js', import.meta.url)))
  .update(await readFile(new URL('../ui/sprite-instances.js', import.meta.url)))
  .update(await readFile(new URL('../ui/battle-fx.js', import.meta.url)))
  .update(await readFile(new URL('../ui/battle-elemental.js', import.meta.url)))
  .update(await readFile(new URL('../ui/battle-signatures.js', import.meta.url)))
  .update(await readFile(new URL('../ui/battle-fx-gpu.js', import.meta.url))).digest('hex').slice(0, 16)
let game
let progress
let checkpoint
let stopSync
let shopTimer
const rewardSourceClients = new Set()

function broadcastRewardAlert(alert) {
  const event = 'data: ' + JSON.stringify(alert) + '\n\n'
  for (const client of rewardSourceClients) {
    if (client.writableLength < 65_536) client.write(event)
    else client.destroy()
  }
}
let shopDue = Infinity
let shopBusy = false
const botSocket = createBotSocket()
let shopSocket
let shopSocketDevice
let shopEventPresence = false
let shopReady = false
let identityRevision
let socketRunning
let publishedShopState
let shopConnectTimer
let shopRetryMs = 1000
let shopDrainRequested = false
let subscribeKickStream = true

function requestShopDrain(delay) {
  shopDrainRequested = true
  scheduleShop(delay)
}

function scheduleShop(delay) {
  const due = Date.now() + delay
  if (kickAbort.signal.aborted || due >= shopDue) return
  shopDue = due
  if (shopBusy) return
  clearTimeout(shopTimer)
  shopTimer = setTimeout(syncShop, delay)
}

function publishShopPresence(running) {
  if (!shopEventPresence || shopSocket?.readyState !== WebSocket.OPEN || socketRunning === running) return
  shopSocket.send(running ? 'running' : 'paused')
  socketRunning = running
}

function connectShopEvents() {
  if (shopSocketDevice !== syncDevice) {
    const previous = shopSocket
    shopSocket = undefined
    previous?.close()
    shopEventPresence = false
    shopReady = false
    subscribeKickStream = true
    identityRevision = undefined
    socketRunning = undefined
    publishedShopState = undefined
    shopSocketDevice = syncDevice
    clearTimeout(shopConnectTimer)
    shopConnectTimer = undefined
    shopRetryMs = 1000
  }
  if (!syncDevice || shopSocket || shopConnectTimer || kickAbort.signal.aborted) return
  const endpoint = new URL('/api/shop/events', syncDevice.url)
  endpoint.protocol = endpoint.protocol === 'https:' ? 'wss:' : 'ws:'
  const socket = new WebSocket(endpoint, ['sc-wake-v3', 'sc-wake-v2', 'sc-wake-v1', 'auth.' + syncDevice.token])
  shopSocket = socket
  const timeout = setTimeout(() => { if (socket.readyState === WebSocket.CONNECTING) socket.close() }, 8000)
  socket.addEventListener('open', () => {
    clearTimeout(timeout)
    if (shopSocket !== socket) return
    shopRetryMs = 1000
    if (socket.protocol === 'sc-wake-v3') botSocket.open(socket)
    shopEventPresence = ['sc-wake-v2','sc-wake-v3'].includes(socket.protocol)
    socketRunning = undefined
    publishedShopState = undefined
    void Promise.resolve(refreshLiveChannels()).then(() => {
      if (shopSocket !== socket) return
      shopReady = true
      requestShopDrain(0)
      scheduleKick(0)
    })
    void refreshTikTokLinks()
    publishGameSettings()
  })
  socket.addEventListener('message', event => {
    if (shopSocket !== socket) return
    if (botSocket.receive(socket,event.data)) return
    if (event.data === 'wake') requestShopDrain(40)
    if (event.data === 'kick') scheduleKick(40)
    if (event.data === 'kick-connected') {
      subscribeKickStream = true
      void refreshLiveChannels()
      scheduleKick(0)
    }
    if (event.data === 'tiktok-connected') void loadTikTokChannel()
    if (event.data === 'stream' || event.data === 'identity') void refreshLiveChannels()
    if (event.data === 'identity') void refreshTikTokLinks()
    if (event.data === 'tiktok-links') void refreshTikTokLinks()
  })
  socket.addEventListener('close', () => {
    botSocket.close(socket)
    clearTimeout(timeout)
    if (shopSocket !== socket) return
    shopSocket = undefined
    shopReady = false
    socketRunning = undefined
    if (kickAbort.signal.aborted) return
    shopConnectTimer = setTimeout(() => {
      shopConnectTimer = undefined
      connectShopEvents()
    }, shopRetryMs)
    shopRetryMs = Math.min(60_000, shopRetryMs * 2)
  })
  socket.addEventListener('error', () => socket.close())
}

function portalWinterUntil(now = new Date()) {
  return game.config.holidaysEnabled && now.getMonth() === 11 && now.getDate() >= 5
    ? new Date(now.getFullYear() + 1, 0, 1).getTime() : -1
}

let publishedPortalSeason
let portalSeasonRequest
let portalSeasonTimer
let portalSeasonRetry
function schedulePortalSeason() {
  clearTimeout(portalSeasonTimer)
  syncPortalSeason()
  if (!game.config.holidaysEnabled || kickAbort.signal.aborted) return
  const now = new Date()
  const boundary = portalWinterUntil(now) > 0 ? new Date(now.getFullYear() + 1, 0, 1) : new Date(now.getFullYear(), 11, 5)
  portalSeasonTimer = setTimeout(schedulePortalSeason, Math.min(2_147_483_647, boundary - now))
  portalSeasonTimer.unref()
}

function syncPortalSeason() {
  if (!syncDevice || game.config.running === false || pendingReset || kickAbort.signal.aborted || portalSeasonRequest || portalSeasonRetry) return
  const device = syncDevice
  const until = portalWinterUntil()
  if (publishedPortalSeason?.device === device && publishedPortalSeason.until === until) return
  portalSeasonRequest = deviceRequest('/api/portal-season', { until })
    .then(response => {
      if (!response.ok) throw new Error('HTTP ' + response.status)
      publishedPortalSeason = { device, until }
    })
    .catch(error => {
      if (kickAbort.signal.aborted) return
      console.warn('Could not sync portal season:', error.message)
      portalSeasonRetry = setTimeout(() => {
        portalSeasonRetry = undefined
        syncPortalSeason()
      }, 60_000)
      portalSeasonRetry.unref()
    })
    .finally(() => {
      portalSeasonRequest = undefined
      syncPortalSeason()
    })
}

function publishGameSettings() {
  if (game.config.running === false) return
  schedulePortalSeason()
  return Promise.allSettled([syncAbilityRoster(), syncGameData()])
}

let shopLocalSignature
let shopWasActive = false
function checkShopState() {
  if (!stopSync || !syncDevice) return
  const active = game.config.running !== false
  const signature = JSON.stringify([active, active ? game.encounterId() : null, active ? game.encounterDeadline() : null, game.config.shopPrices, game.config.luckyBallSkin])
  if (shopLocalSignature !== signature) {
    shopLocalSignature = signature
    if (!active) {
      publishShopPresence(false)
      kickDirectWindow?.close()
    }
    if (active && !shopWasActive) {
      const publishing = publishGameSettings()
      if (isLive('kick') && kickDirectLogin) startKickDirect(kickDirectLogin)
      requestShopDrain(0)
      shopWasActive = true
      return publishing
    } else if (active) scheduleShop(0)
    shopWasActive = active
  }
}
let publishedEncounter
let syncStatus = ''
let disconnectTwitch
let twitchStatus = ''
let twitchAuthorizationUrl
const defaultClientId = 'm2vfvdba9flbjxhbq3nndyqx4tsdar'
const publicPortal = 'https://stream-companions.developeronly4g.workers.dev'
let updateStatus = { status: 'checking' }
let installingUpdate = false
let mandatoryUpdate = false
async function installAvailableUpdate(onReady) {
  if (installingUpdate || pendingReset || !updateStatus.archive) return false
  const update = updateStatus
  installingUpdate = true
  updateStatus = { ...update, status: 'installing' }
  try {
    const exe = await stageUpdate(app.getPath('userData'), update, kickAbort.signal)
    onReady(() => {
      app.relaunch({ execPath: exe, args: [...process.argv.slice(1).filter(arg => arg !== '--sc-activate-update'), '--sc-activate-update'] })
      app.quit()
    })
    return true
  } catch (error) {
    if (!kickAbort.signal.aborted) {
      updateStatus = { ...update, status: 'installFailed' }
      console.warn('Update could not be installed:', error.code ?? error.name)
    }
    return false
  } finally { installingUpdate = false }
}
const updateMarker = profile => join(profile, 'app-updates', 'active.json')
const stageNamePattern = /^v(\d{1,8}\.\d{1,8}\.\d{1,8})-[a-z0-9]{6}$/i
function useInstalledUpdate(profile) {
  if (!app.isPackaged || process.platform !== 'win32') return false
  try {
    const { folder } = JSON.parse(readFileSync(updateMarker(profile), 'utf8'))
    const match = stageNamePattern.exec(folder)
    if (!match) return false
    const installed = match[1].split('.').map(Number)
    const current = app.getVersion().split('.').map(Number)
    const delta = installed.map((part, index) => part - current[index]).find(Boolean) ?? 0
    if (delta <= 0) return false
    const executable = join(profile, 'app-updates', folder, 'app', 'Stream Companions.exe')
    if (!statSync(executable).isFile() || !hasAppArchive(join(dirname(executable), 'resources', 'app.asar'))) return false
    app.relaunch({ execPath: executable })
    app.quit()
    return true
  } catch { return false }
}
function activateInstalledUpdate(profile) {
  if (!process.argv.includes('--sc-activate-update')) return
  const parent = dirname(dirname(process.execPath))
  if (dirname(parent) !== join(profile, 'app-updates')) return
  const folder = parent.slice(dirname(parent).length + 1)
  if (!stageNamePattern.test(folder)) return
  const marker = updateMarker(profile)
  writeFileSync(marker + '.tmp', JSON.stringify({ folder }))
  renameSync(marker + '.tmp', marker)
}
let updateRequest
let lastUpdateCheck = -Infinity
function refreshUpdateStatus() {
  if (mandatoryUpdate || installingUpdate || updateRequest || Date.now() - lastUpdateCheck < 10_000) return updateRequest
  lastUpdateCheck = Date.now()
  updateStatus = { status: 'checking' }
  updateRequest = checkForUpdate(app.getVersion(), kickAbort.signal).then(result => {
    updateStatus = result
    updateRequest = undefined
  })
  return updateRequest
}
let twitchClientId = process.env.STREAM_COMPANIONS_TWITCH_CLIENT_ID
let setup
let setupFile
let botFile
let bot = defaultBot
let setupComplete = false
let noticeTimer

function acknowledgeReceiptProgress(submitted, synced) {
  if (!Array.isArray(synced) || !synced.length) return
  const confirmed = submitted.flatMap(({ viewer }) => viewer &&
    synced.some(ack => ack?.id === viewer.id && ack.revision === viewer.revision) ? [viewer] : [])
  if (confirmed.length) progress.acknowledge(confirmed)
}

function persistGame(options) {
  progress.save({ ...game.progress(), kickCursor, kickChatReceipts: [...kickChatReceipts], activityLog, lastTeamWinner, duelStreak }, options)
}

function applyPrivacy(erasures) {
  const changed = []
  for (const entry of erasures) {
    if (!/^(twitch|kick|tiktok-chat):\d{1,24}$/.test(entry?.viewer_id) || !Number.isSafeInteger(entry.generation) ||
        entry.generation < 1 || ![0, 1].includes(entry.active)) continue
    if (game.applyErasure(entry)) changed.push(entry.viewer_id)
  }
  if (!changed.length) return
  if (changed.includes(lastTeamWinner?.id)) lastTeamWinner = undefined
  if (changed.includes(duelStreak?.id)) duelStreak = undefined
  if (communityBattle?.battle.actors.some(actor => changed.includes(actor.viewerId))) {
    clearInterval(battleTimer)
    void communityBattle?.lease?.release()
    game.setBattleActive(false)
    if (communityBattle.challenge) finishChallenge(undefined, true)
    communityBattle = undefined
  }
  persistGame()
}

function applyKickLinks(links) {
  const linked = new Map(links.filter(link => /^kick:\d{1,24}$/.test(link?.kickId ?? '') &&
    /^twitch:\d{1,24}$/.test(link?.twitchId ?? '')).map(link => [link.kickId, link.twitchId]))
  kickIdentityLinks.clear()
  for (const [kickId, twitchId] of linked) kickIdentityLinks.set(kickId, twitchId)
  let changed = false
  for (const [kickId, twitchId] of linked) changed = mergeLinkedViewers(kickId, twitchId) || changed
  if (changed) persistGame()
  return linked
}

let liveStatusPending = false
let liveStatusRequest
let liveStatusRetry
function refreshLiveChannels() {
  liveStatusPending = true
  if (!syncDevice || shopSocket?.readyState !== WebSocket.OPEN || liveStatusRequest || liveStatusRetry || kickAbort.signal.aborted) return liveStatusRequest
  liveStatusPending = false
  liveStatusRequest = publishLiveChannels().catch(error => {
    if (kickAbort.signal.aborted) return
    console.warn('Could not synchronize live channels:', error.message)
    if (shopSocket?.readyState === WebSocket.OPEN) {
      liveStatusRetry = setTimeout(() => {
        liveStatusRetry = undefined
        refreshLiveChannels()
      }, 2000)
    }
  }).finally(() => {
    liveStatusRequest = undefined
    if (liveStatusPending && !liveStatusRetry) refreshLiveChannels()
  })
  return liveStatusRequest
}

async function publishLiveChannels() {
  const device = syncDevice
  if (shopEventPresence && device) {
    const subscribe = subscribeKickStream
    const response = await fetch(new URL('/api/stream-status', device.url), {
      method: 'POST', redirect: 'error',
      headers: { Authorization: 'Bearer ' + device.token, 'Content-Type': 'application/json', 'X-App-Maintenance': '1',
        ...(identityRevision !== undefined ? { 'X-Identity-Version': String(identityRevision) } : {}),
        ...(subscribe ? { 'X-Kick-Stream-Events': '1' } : {}) },
      body: JSON.stringify({ viewers: [...liveChannels.values()].filter(channel => channel.provider !== 'kick') }),
      signal: AbortSignal.any([kickAbort.signal, AbortSignal.timeout(8000)])
    })
    if (!response.ok) throw Error('HTTP ' + response.status)
    if (subscribe && device === syncDevice) subscribeKickStream = false
    if (response.status !== 204 && !kickAbort.signal.aborted && device === syncDevice) {
      const { kick, erasures, links, identityRevision: revision, kickStreamEvents } = await response.json()
      if (kickAbort.signal.aborted || device !== syncDevice) return
      if (kick) liveChannels.set('kick', { ...kick, provider: 'kick' })
      else liveChannels.delete('kick')
      if (Array.isArray(erasures)) applyPrivacy(erasures)
      if (Array.isArray(links)) applyKickLinks(links)
      if (Number.isSafeInteger(revision)) identityRevision = revision
      if (kickStreamEvents === false) console.warn('Kick live status notifications are unavailable')
      if (kickDirectEnabled && isLive('kick') && game.config.running !== false && kickDirectLogin) startKickDirect(kickDirectLogin)
      else kickDirectWindow?.close()
    }
    return
  }
  const result = await kickRequest('live')
  const { channel: kick } = result.ok ? await result.json() : {}
  if (kickAbort.signal.aborted || device !== syncDevice) return
  if (kick) liveChannels.set('kick', { ...kick, provider: 'kick' })
  else liveChannels.delete('kick')
  if (kickDirectEnabled && isLive('kick') && game.config.running !== false && kickDirectLogin) {
    startKickDirect(kickDirectLogin)
  } else {
    kickDirectWindow?.close()
  }
  if (!syncDevice) return
  const [status, privacy] = await Promise.all([
    deviceRequest('/api/stream-status', { viewers: [...liveChannels.values()] }),
    deviceRequest('/api/privacy')
  ])
  if (!status.ok || !privacy.ok) throw Error('HTTP ' + (!status.ok ? status.status : privacy.status))
  const { erasures } = await privacy.json()
  if (device === syncDevice && Array.isArray(erasures)) applyPrivacy(erasures)
}

async function syncShop() {
  shopDue = Infinity
  shopBusy = true
  let drain = false
  let requestedDrain = false
  let drainRead = false
  let publicationPending = false
  try {
    if (pendingReset) { await finishCommunityReset(); return }
    if (!stopSync || !shopReady || shopSocket?.readyState !== WebSocket.OPEN || kickAbort.signal.aborted || game.config.running === false) return
    const eventPresence = shopEventPresence
    const socket = shopSocket
    const encounter = game.currentEncounter()
    const webGame = encounter ? { id: encounter.id, catchUntil: encounter.catchUntil, speciesId: game.encounterSpecies(encounter.name), rarity: encounter.rarity, shiny: Boolean(encounter.shiny), en: game.encounterDifficulty(encounter.name, 'en'), es: game.encounterDifficulty(encounter.name, 'es') } : {}
    const endpoint = new URL('/api/shop', syncDevice.url)
    const encounterSignal = endpoint.href + ':' + JSON.stringify(webGame)
    const prices = JSON.stringify(game.config.shopPrices)
    const shopState = JSON.stringify([encounterSignal, prices, game.config.luckyBallSkin])
    requestedDrain = shopDrainRequested
    const fetchLinks = !eventPresence && requestedDrain
    const fetchAdmin = requestedDrain
    if (!requestedDrain && publishedShopState === shopState) return
    shopDrainRequested = false
    publicationPending = true
    const request = body => fetch(endpoint, {
      method: body ? 'POST' : 'GET', redirect: 'error',
      headers: { Authorization: 'Bearer ' + syncDevice.token, 'Content-Type': 'application/json',
        ...(!body ? { ...(!requestedDrain ? { 'X-Shop-Maintenance': '1' } : {}), ...(eventPresence ? { 'X-Shop-Presence': '1' } : {}), 'X-Shop-Prices': prices, 'X-Lucky-Ball-Skin': game.config.luckyBallSkin, 'X-Shop-Family-Dna': '4', 'X-Shop-Quantity': '3', 'X-Web-Game': 'v2:' + Buffer.from(JSON.stringify(webGame)).toString('base64url'), 'X-Identity-Orders': '1', ...(publishedEncounter !== encounterSignal ? { 'X-Encounter-Changed': '1' } : {}), ...(fetchAdmin ? { 'X-Admin-Actions': '1' } : {}), ...(fetchLinks ? { 'X-Identity-Links': '1' } : {}) } : { 'X-Progress-Ack': '1' }) },
      body: body && JSON.stringify({ viewers: body }),
      signal: AbortSignal.any([kickAbort.signal, AbortSignal.timeout(8000)])
    })
    const response = await request()
    if (!response.ok || pendingReset || kickAbort.signal.aborted || game.config.running === false) return
    publicationPending = false
    publishedEncounter = encounterSignal
    if (shopSocket === socket) {
      publishedShopState = shopState
      if (eventPresence) publishShopPresence(true)
    }
    const { orders, webActions, links, adminActions } = await response.json()
    if (pendingReset || kickAbort.signal.aborted || game.config.running === false) return
    analytics?.record('web_received', {
      orders: Array.isArray(orders) ? orders.length : 0,
      gameActions: Array.isArray(webActions) ? webActions.length : 0,
      adminActions: Array.isArray(adminActions) ? adminActions.length : 0
    })
    drainRead = true
    const linkedKickAccounts = Array.isArray(links) ? applyKickLinks(links) : kickIdentityLinks
    if (Array.isArray(adminActions) && adminActions.length) {
      const acknowledged = await processAdminActions(adminActions)
      drain = adminActions.length === 5 && acknowledged
      if (!acknowledged) shopDrainRequested = true
    }
    if (Array.isArray(webActions) && webActions.length) {
      const acknowledged = await processWebGame(webActions)
      drain ||= webActions.length === 10 && acknowledged
      if (!acknowledged) shopDrainRequested = true
    }
    if (!Array.isArray(orders) || !orders.length || orders.length > 10 || orders.some(order =>
      !/^[a-f0-9-]{36}$/.test(order?.id ?? '') || !/^(twitch|kick|tiktok-chat):\d{1,24}$/.test(order?.viewerId ?? ''))) return
    const uniqueOrders = [...new Set(orders.map(order => order.id))].map(id => {
      const order = orders.find(candidate => candidate.id === id)
      return { ...order, viewerId: tiktokLinks.get(order.viewerId) ?? linkedKickAccounts.get(order.viewerId) ?? order.viewerId }
    })
    const receipts = uniqueOrders.map(order => {
      if (order.item !== 'lucky-ball') return { id: order.id, result: game.fulfillOrder(order), hatch: game.shopHatch(order.id) }
      const receipt = order.speciesKey
        ? game.openLuckyBallEggs({ ...order, type: order.speciesKey })
        : game.fulfillLuckyBall(order)
      return { id: order.id, ...receipt }
    })
    receipts.forEach(({ id, result }, index) => logDiagnostic('shop_order_result', {
      requestId: id, result, item: uniqueOrders[index].item, quantity: uniqueOrders[index].quantity ?? 1
    }))
    persistGame()
    const submitted = receipts.map((receipt, index) => ({ ...receipt,
      ...(receipt.result === 'purchased' ? { viewer: progress.viewer(uniqueOrders[index].viewerId) } : {})
    }))
    const acknowledgement = await request(submitted)
    if (!acknowledgement.ok) logDiagnostic('shop_ack_error', { status: acknowledgement.status, count: receipts.length })
    if (!acknowledgement.ok || kickAbort.signal.aborted) { shopDrainRequested = true; return }
    const { received, synced } = await acknowledgement.json()
    if (kickAbort.signal.aborted) return
    acknowledgeReceiptProgress(submitted, synced)
    drain ||= orders.length === 10 && Array.isArray(received) && received.length === orders.length
    if (!Array.isArray(received) || receipts.some(receipt => !received.includes(receipt.id))) shopDrainRequested = true
    if (Array.isArray(received) && received.some(id => receipts.some(receipt => receipt.id === id))) {
      logDiagnostic('shop_ack', { requestIds: received })
      const alerts = receipts.flatMap((receipt, index) => received.includes(receipt.id)
        ? legendaryRewardAlerts(receipt, progress.viewer(uniqueOrders[index].viewerId)?.displayName) : [])
      game.acknowledgeOrders(receipts.filter(receipt => received.includes(receipt.id)).map(({ id }) => id))
      persistGame()
      for (const alert of alerts) broadcastRewardAlert(alert)
    }
  } catch (error) {
    if (drainRead && requestedDrain) shopDrainRequested = true
    if (!kickAbort.signal.aborted) console.warn('Could not sync shop:', error.message)
  } finally {
    shopBusy = false
    if (drain || requestedDrain && !drainRead) shopDrainRequested = true
    const pendingDelay = shopDue - Date.now()
    shopDue = Infinity
    if (Number.isFinite(pendingDelay)) scheduleShop(Math.max(0, pendingDelay))
    else if (drain) scheduleShop(25)
    else if ((shopDrainRequested || publicationPending) && shopReady && shopSocket?.readyState === WebSocket.OPEN && game.config.running !== false) scheduleShop(2000)
  }
}

function mergeLinkedViewers(kickId, twitchId) {
  const changed = game.linkKickViewer(kickId, twitchId)
  if (commandTimes.has(kickId)) {
    commandTimes.set(twitchId, Math.max(commandTimes.get(twitchId) ?? 0, commandTimes.get(kickId)))
    commandTimes.delete(kickId)
  }
  return changed
}

function queueManualBattle() {
  if (!game.config.battleEnabled || game.config.running === false || battleDueAt || battleStarting ||
      (communityBattleActive()) || game.fateWheel() || game.challengePending()) return 409
  const active = Object.keys(game.overlay('companions').viewers).filter(id => /^(twitch|kick|tiktok-chat):\d+$/.test(id))
  if (active.length < 2) return 422
  battleDueAt = Date.now() + 60_000
  game.setWildPaused(true)
  const message = botSignature(bot, bot.language === 'en' ? 'Battle royale starts in 1 minute!' : '¡La batalla campal empieza en 1 minuto!')
  void announceInLiveChats(message)
  return 204
}

function clearQueuedBattle() {
  battleDueAt = 0
  queuedRaid = undefined
  queuedCycleEvent = undefined
}

async function processAdminActions(actions) {
  const receipts = []
  for (const action of actions.slice(0, 5)) {
    const id = action?.id
    if (!/^[a-f0-9-]{36}$/.test(id ?? '')) continue
    const key = 'admin:' + id
    let result = game.webReceipt(key)
    if (!result) {
      let done = false
      try {
        if (action.type === 'speciesRules' && game.config.running === false) {
          game.setSpeciesRules(action.kind, action.rules)
          done = true
        }
        if (action.type === 'grant') done = game.grantAdmin(action)
        if (action.type === 'spawn' && game.config.running !== false && !game.trackerPending()) {
          game.spawn(action.pokemon)
          done = true
        }
        if (action.type === 'battle') done = queueManualBattle() === 204
      } catch { /* Tournament and encounter rules can reject an action. */ }
      result = done ? 'done' : 'rejected'
      game.rememberWebReceipt(key, result)
      persistGame()
      logDiagnostic('web_admin_action', { id, type: action.type, result })
    }
    receipts.push({ id, result })
  }
  if (!receipts.length) return true
  const response = await deviceRequest('/api/admin-actions', { viewers: receipts }).catch(() => null)
  if (!response?.ok) return false
  const { received } = await response.json()
  if (!Array.isArray(received)) return false
  game.acknowledgeOrders(receipts.filter(receipt => received.includes(receipt.id)).map(receipt => 'web:admin:' + receipt.id))
  persistGame()
  return receipts.every(receipt => received.includes(receipt.id))
}

async function processWebGame(actions) {
  const receipts = []
  const progressionViewers = new Map()
  const announcements = []
  for (const action of actions.slice(0, 10)) {
    const { id, viewerId, platform, command, encounterId, twitchId, kickId } = action
    const training = parseTrainingCommand(command)
    const tm = parseTmCommand(command)
    const ability = parseAbilityCommand(command)
    const trainer = typeof command === 'string' && command.startsWith('!tp1 ')
    if (!/^[a-f0-9-]{36}$/.test(id) || !/^(twitch|kick|tiktok-chat):\d{1,24}$/.test(viewerId) ||
        !['twitch', 'kick', 'tiktok'].includes(platform) || typeof command !== 'string' || command.length > 120 ||
        (!training && !tm && !ability && !trainer && !/^!(?:catch (?:normal|great|ultra|master)|summon .+|summonshiny .+|candy \d{1,2}|legendaryticket|shiny)$/.test(command))) continue
    let result = game.webReceipt(id)
    const replay = Boolean(result)
    const linked = /^twitch:\d{1,24}$/.test(twitchId ?? '') && /^kick:\d{1,24}$/.test(kickId ?? '') &&
        [twitchId, kickId].includes(viewerId)
    const owner = tiktokLinks.get(viewerId) ?? (linked ? twitchId : viewerId)
    if (training || tm || ability || trainer || /^!(?:catch|candy) /.test(command)) progressionViewers.set(id, owner)
    if (!result) {
      if (linked) mergeLinkedViewers(kickId, twitchId)
      if (training) result = game.train(owner, training.pokemon, training.operation, training.value, training.expectedForm)
      else if (tm) result = game.learnTm(owner, tm[2], tm[1])
      else if (trainer){
        if(ornamentStore && /[ ,]fx[ase]/.test(command) && !parseTrainerOrder(command))
          await Promise.race([ornamentStore.refresh(),new Promise(resolve=>setTimeout(resolve,2500))])
        const order=parseTrainerOrder(command)
        if(game.trainerEnabled&&order?.op==='gym'){
          try{
            if(Number.isSafeInteger(action.serverDay))order.serverDay=action.serverDay
            if(owner===viewerId&&Array.isArray(action.gymTeam)){
              result=await game.gym(owner,action.gymTeam,order)
            }else{
              const res=await deviceRequest('/api/movesets',{teams:[owner]})
              result=res.ok?await game.gym(owner,(await res.json())[owner]??[],order):'tpUnavailable'
            }
          }catch(error){console.warn('DEV gym',error.message);result='tpUnavailable'}
        }else result=game.trainerOrder(owner,command)
      }
      else if (ability) result = game.changeAbility(owner, ability[2], ability[1])
      else if (!isLive(platform)) result = 'offline'
      else if (encounterId && game.currentEncounter()?.id !== encounterId) result = 'expired'
      else {
        const response = chatAction(owner, undefined, command, platform, false, true)
        result = response?.code || 'cooldown'
        if (result === 'catchSuccess') announcements.push([platform, botSignature(bot, formatBotReply(bot, result, response))])
      }
      game.rememberWebReceipt(id, result)
    }
    logDiagnostic('web_game_result', { requestId: id, platform, command: command.split(' ')[0], result, replay })
    receipts.push({ id, result })
  }
  if (!receipts.length) return
  persistGame()
  for (const [platform, message] of announcements) {
    if (!message) continue
    publishPortalMessage(message)
    if (!chatBotEnabled(bot, 'capture')) continue
    if (platform === 'tiktok') tikTokNotice(message)
    else if (platform === 'kick') sendKickMessage(message).catch(() => {})
    else disconnectTwitch?.announce(message)
  }
  const included = new Set()
  const updates = receipts.map(receipt => {
    const owner = progressionViewers.get(receipt.id)
    if (!owner || included.has(owner)) return receipt
    included.add(owner)
    return { ...receipt, viewer: progress.viewer(owner) }
  })
  const response = await fetch(new URL('/api/web-game', syncDevice.url), {
    method: 'POST', redirect: 'error', headers: { Authorization: 'Bearer ' + syncDevice.token, 'Content-Type': 'application/json', 'X-Progress-Ack': '1' },
    body: JSON.stringify({ viewers: updates }), signal: AbortSignal.any([kickAbort.signal, AbortSignal.timeout(8000)])
  })
  if (!response.ok) {
    logDiagnostic('web_game_ack_error', { status: response.status, count: receipts.length })
    return
  }
  const { received, synced } = await response.json()
  if (kickAbort.signal.aborted) return false
  acknowledgeReceiptProgress(updates, synced)
  if (Array.isArray(received)) {
    logDiagnostic('web_game_ack', { requestIds: received })
    game.acknowledgeOrders(receipts.filter(receipt => received.includes(receipt.id)).map(receipt => 'web:' + receipt.id))
    persistGame()
    return received.length === receipts.length
  }
  return false
}

async function pairNewCommunity(profile, identity, accessToken) {
  if (identity.client_id !== defaultClientId || !safeStorage.isEncryptionAvailable()) return
  const existing = syncDevice
  if (existing?.owner === identity.user_id) {
    twitchPaired = true
    ensureCloudSync()
    return
  }
  if (existing && existing.url !== publicPortal) return
  if (kickRegistration?.expires > Date.now() && !existing) return
  const pending = join(profile, 'cloud-registration.enc')
  let registration = existing
  if (!existing) try { registration = JSON.parse(safeStorage.decryptString(readFileSync(pending))) } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  if (!existing && registration?.owner !== identity.user_id) {
    registration = { owner: identity.user_id, token: randomBytes(32).toString('hex') }
    writeFileSync(pending + '.tmp', safeStorage.encryptString(JSON.stringify(registration)))
    renameSync(pending + '.tmp', pending)
  }
  const response = await fetch(publicPortal + '/api/devices/register', {
    method: 'POST', redirect: 'error', signal: AbortSignal.any([kickAbort.signal, AbortSignal.timeout(9000)]),
    headers: { Authorization: 'OAuth ' + accessToken,
      'X-Device-Fingerprint': createHash('sha256').update(registration.token).digest('hex'),
      ...(existing ? { 'X-Community-Device': existing.token } : {}) }
  })
  if (!response.ok) {
    syncStatus = response.status === 409 ? 'Comunidad ya vinculada a otro dispositivo' : 'No se pudo vincular la comunidad (HTTP ' + response.status + ')'
    return
  }
  const { community } = await response.json()
  if (!/^(?:[a-z0-9_]{2,25}|kick-\d{1,24}|tiktok-[a-f0-9]{32})$/.test(community ?? '') || (existing && existing.community !== community)) throw new Error('Invalid community')
  const device = { ...registration, owner: identity.user_id, url: publicPortal, community }
  saveCloudDevice(profile, device)
  twitchPaired = true
  ensureCloudSync()
  if (!existing) scheduleKick(100)
}

function finishCommunityReset() {
  if (resetRequest) return resetRequest
  resetRequest = (async () => {
    const reset = pendingReset
    if (!reset || !syncDevice || reset.community !== syncDevice.community) return false
    try {
      const endpoint = publicPortal + '/api/devices/'
      const fetchDevice = (path, token, options = {}) => fetch(endpoint + path, {
        method: options.method ?? 'GET', redirect: 'error',
        headers: { Authorization: 'Bearer ' + token, ...options.headers },
        signal: AbortSignal.any([kickAbort.signal, AbortSignal.timeout(8000)])
      })
      const status = await fetchDevice('status', reset.token)
      if (status.ok) {
        if ((await status.json()).community !== reset.community) return false
      } else {
        const response = await fetchDevice('reset', reset.previous, { method: 'POST', headers: {
          'X-Device-Fingerprint': createHash('sha256').update(reset.token).digest('hex')
        } })
        if (!response.ok) return false
      }
      if (kickAbort.signal.aborted) return false
      const profile = app.getPath('userData')
      clearInterval(battleTimer)
      void communityBattle?.lease?.release()
      game.setBattleActive(false)
      communityBattle = undefined
      clearQueuedBattle()
      battleBannerUntil = battleRetryAt = 0
      game.resetCommunity()
      challengeOffer = pendingChallengeStart = undefined
      lastTeamWinner = undefined
      duelStreak = undefined
      activityLog.length = 0
      kickChatReceipts.clear()
      kickIdentityLinks.clear()
      kickDirectLogin = undefined
      progress.save({ ...game.progress(), kickCursor, activityLog, lastTeamWinner }, { clearQueue: true })
      saveCloudDevice(profile, { ...syncDevice, token: reset.token })
      rmSync(join(profile, 'community-reset.enc'), { force: true })
      pendingReset = undefined
      ensureCloudSync()
      return true
    } catch { return false }
  })().finally(() => { resetRequest = undefined })
  return resetRequest
}

function saveCloudDevice(profile, device) {
  const file = join(profile, 'cloud-device.enc')
  writeFileSync(file + '.tmp', safeStorage.encryptString(JSON.stringify(device)))
  renameSync(file + '.tmp', file)
  syncDevice = device
}

async function checkKickRegistration(profile) {
  const pending = kickRegistration
  if (!pending || kickAbort.signal.aborted || syncDevice) return
  try {
    const result = await fetch(publicPortal + '/api/devices/status', {
      headers: { Authorization: 'Bearer ' + pending.token }, redirect: 'error',
      signal: AbortSignal.any([kickAbort.signal, AbortSignal.timeout(6000)])
    })
    if (kickRegistration !== pending || kickAbort.signal.aborted) return
    if (result.ok) {
      const { community } = await result.json()
      if (kickRegistration !== pending || !/^kick-\d{1,24}$/.test(community ?? '') || syncDevice) return
      const nextSetup = { ...setup, platform: 'kick' }
      writeFileSync(setupFile + '.tmp', JSON.stringify(nextSetup))
      renameSync(setupFile + '.tmp', setupFile)
      saveCloudDevice(profile, { token: pending.token, url: publicPortal, community })
      app.relaunch()
      app.quit()
      return true
    }
  } catch { /* A later pairing event or reconnection can recover the result. */ }
  return false
}

function watchPairing(provider, token, expires, check, onExpire = () => {}) {
  const endpoint = new URL('/api/pairing/events', publicPortal)
  endpoint.protocol = 'wss:'
  endpoint.searchParams.set('provider', provider)
  let socket, reconnect, pending, checking, closed
  const stop = () => {
    closed = true
    clearTimeout(reconnect)
    clearTimeout(deadline)
    socket?.close()
  }
  const deadline = setTimeout(() => { stop(); onExpire() }, Math.max(0, expires - Date.now()))
  async function receive() {
    if (closed || kickAbort.signal.aborted) return
    if (checking) { pending = true; return }
    checking = true
    try {
      if (await check()) stop()
    } finally {
      checking = false
      if (pending) { pending = false; void receive() }
    }
  }
  function connect() {
    if (closed || kickAbort.signal.aborted || Date.now() >= expires) return
    socket = new WebSocket(endpoint, ['sc-pair-v1', 'auth.' + token])
    socket.addEventListener('open', receive)
    socket.addEventListener('message', event => { if (event.data === 'paired') void receive() })
    socket.addEventListener('error', () => socket.close())
    socket.addEventListener('close', () => {
      if (!closed && !kickAbort.signal.aborted) reconnect = setTimeout(connect, 2000)
    })
  }
  connect()
  return stop
}

async function startKickRegistration(profile) {
  if (!safeStorage.isEncryptionAvailable()) return new Response(null, { status: 503 })
  const pending = { token: kickRegistration?.token ?? randomBytes(32).toString('hex'), expires: Date.now() + 600_000 }
  const file = join(profile, 'kick-registration.enc')
  writeFileSync(file + '.tmp', safeStorage.encryptString(JSON.stringify(pending)))
  renameSync(file + '.tmp', file)
  kickRegistration = pending
  stopKickPairing?.()
  const response = await fetch(publicPortal + '/api/kick/register', {
    method: 'POST', redirect: 'error',
    headers: { 'X-Device-Fingerprint': createHash('sha256').update(pending.token).digest('hex') },
    signal: AbortSignal.any([kickAbort.signal, AbortSignal.timeout(9000)])
  })
  if (response.ok) stopKickPairing = watchPairing('kick', pending.token, pending.expires, () => checkKickRegistration(profile))
  return response
}

import {publishRankings} from './rankings.js'
let finishRanks
function ensureCloudSync() {
  if (!syncDevice || pendingReset) return
  if (stopSync) { connectShopEvents(); return }
  persistGame()
  try {
    stopSync = startCloudSync({ progress, url: syncDevice.url, token: syncDevice.token,
      onAnalytics: (event, fields) => analytics?.record(event, fields),
      onStatus: message => { syncStatus = message } })
    if (game.trainerEnabled && new URL(syncDevice.url).origin === new URL(publicPortal).origin)
      finishRanks = publishRankings(game, syncDevice, publicPortal)
    connectShopEvents()
  } catch (error) {
    syncStatus = error.message
  }
}

async function startTikTokPairing() {
  if (tiktokPairing || !safeStorage.isEncryptionAvailable() || (syncDevice && syncDevice.url !== publicPortal)) return 409
  const token = syncDevice?.token ?? randomBytes(32).toString('hex')
  const headers = { 'X-TikTok-Pairing': token, ...(syncDevice ? { Authorization: 'Bearer ' + syncDevice.token } : {}) }
  const endpoint = publicPortal + '/api/tiktok/register'
  const request = method => fetch(endpoint, { method, headers, redirect: 'error',
    signal: AbortSignal.any([kickAbort.signal, AbortSignal.timeout(8000)]) })
  const response = await request('POST')
  if (!response.ok) return response.status
  const authorize = new URL((await response.json()).url)
  if (authorize.origin !== publicPortal || authorize.pathname !== '/auth/tiktok/desktop') return 502
  const pairing = { expires: Date.now() + 600_000 }
  tiktokPairing = pairing
  try { await shell.openExternal(authorize.href) } catch (error) { tiktokPairing = undefined; throw error }
  async function check() {
    if (kickAbort.signal.aborted || tiktokPairing !== pairing || pairing.expires <= Date.now()) { tiktokPairing = undefined; return }
    try {
      const result = await request('GET')
      if (result.status === 200) {
        const { community, login } = await result.json()
        if (!/^[a-z0-9_-]{2,64}$/.test(community) || !/^[a-z0-9_.]{1,24}$/i.test(login)) throw Error('Invalid TikTok pairing')
        if (!syncDevice) {
          saveCloudDevice(app.getPath('userData'), { community, url: publicPortal, token })
          writeFileSync(setupFile + '.tmp', JSON.stringify({ ...setup, platform: 'tiktok' }))
          renameSync(setupFile + '.tmp', setupFile)
          app.relaunch()
          app.quit()
          return true
        }
        if (syncDevice.community === community) {
          ensureCloudSync()
          connectTikTok(login)
        }
        tiktokPairing = undefined
        return true
      }
    } catch { /* A later pairing event or reconnection can recover the result. */ }
    return false
  }
  stopTikTokPairing = watchPairing('tiktok', token, pairing.expires, check, () => { tiktokPairing = undefined })
  return 204
}

async function loadTikTokChannel() {
  try {
    if (syncDevice?.url !== publicPortal) return
    const response = await deviceRequest('/api/tiktok/channel')
    if (!response.ok) return
    const { login } = await response.json()
    if (login) { ensureCloudSync(); connectTikTok(login) }
  } catch { /* A later connection can recover the configured channel. */ }
}

let tikTokLinkRefresh
function refreshTikTokLinks() {
  if (!syncDevice || !tiktokLogin) return Promise.resolve()
  return tikTokLinkRefresh ??= deviceRequest('/api/tiktok/links').then(async response => {
    if (!response.ok) return
    const links = await response.json()
    if (!Array.isArray(links)) return
    tiktokLinks = new Map(links.filter(link => /^tiktok-chat:\d{1,24}$/.test(link.source) &&
      /^(?:twitch|kick|tiktok-chat):\d{1,24}$/.test(link.target)).map(link => [link.source, link.target]))
    let changed = false
    for (const [source, target] of tiktokLinks) if (source !== target) changed = mergeLinkedViewers(source, target) || changed
    if (changed) persistGame()
  }).catch(() => {}).finally(() => { tikTokLinkRefresh = undefined })
}

function connectTikTok(login) {
  if (!/^[a-z0-9_.]{1,24}$/i.test(login ?? '') || tiktokLogin === login) return
  stopTikTok?.()
  tiktokLogin = login
  tiktokStatus = '@' + login
  void refreshTikTokLinks()
  stopTikTok = readTikTokChat(login, {
    signal: kickAbort.signal,
    status(live, reason) {
      liveChannels.set('tiktok', { provider: 'tiktok', login, live, thumbnail: '' })
      tiktokStatus = '@' + login + (reason ? ' · ' + reason : '')
      void refreshLiveChannels()
    },
    message(event) {
      if (!isLive('tiktok')) return
      const command = event.text.trim()
      if (!command.startsWith('!')) return
      const pairing = /^!poke link ([a-f0-9]{16})$/i.exec(command)
      if (pairing) {
        void deviceRequest('/api/tiktok/chat-link', { id: event.id, login: event.login, code: pairing[1].toLowerCase() }).catch(() => {})
        return
      }
      if (!game.config.running) return
      rememberChat('tiktok', event.login, command)
      const viewer = tiktokLinks.get(event.id) ?? event.id
      if (game.viewerGeneration(viewer) % 2 === 1 || game.viewerGeneration(event.id) % 2 === 1) return
      const result = chatAction(viewer, event.login, command, 'tiktok')
      if (result?.code === 'joined') tikTokNotice('@' + event.login + (bot.language === 'en' ? ' received ' : ' recibió a ') +
        result.pokemon + ' · !summon ' + result.pokemon)
      else if (['catchSuccess', 'escaped', 'noBalls', 'joinFirst', 'ballInventory', 'trainerCard'].includes(result?.code)) {
        tikTokNotice(formatBotReply(bot, result.code, result) || (result.code === 'escaped'
          ? '@' + event.login + (bot.language === 'en' ? ' · The Pokémon escaped.' : ' · El Pokémon escapó.') : ''))
      }
    }
  })
}


function kickRequest(path, body) {
  return deviceRequest('/api/kick/' + path, body)
}

function deviceRequest(path, body) {
  return fetch(new URL(path, syncDevice.url), {
    method: body ? 'POST' : 'GET', redirect: 'error',
    headers: { Authorization: 'Bearer ' + syncDevice.token, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.any([kickAbort.signal, AbortSignal.timeout(['/api/kick/reply', '/api/kick/chat-delivery'].includes(path) ? 22_000 : 6500)])
  })
}

function publishPortalMessage(message) {
  if (message) logDiagnostic('bot_message', { message })
}

function announceInLiveChats(message) {
  if (!message) return
  publishPortalMessage(message)
  if (isLive('tiktok')) tikTokNotice(message)
  if (!chatBotEnabled(bot, 'announcement')) return
  if (shopSocket?.protocol === 'sc-wake-v3') {
    const platforms = []
    if (twitchAllowed() && isLive('twitch') && syncDevice?.url === publicPortal && disconnectTwitch?.canAnnounce()) platforms.push('twitch')
    if (kickConnected && isLive('kick')) platforms.push('kick')
    if (platforms.length) return botSocket.send(shopSocket, platforms, message)
    return
  }
  return Promise.allSettled([
    twitchAllowed() && isLive('twitch') ? disconnectTwitch?.announce(message) : undefined,
    kickConnected && isLive('kick') ? sendKickMessage(message) : undefined
  ])
}

async function sendKickMessage(message, test = false) {
  if (shopSocket?.protocol === 'sc-wake-v3') {
    const result = (await botSocket.send(shopSocket,['kick'],message))?.kick
    if (result === 'bot') return result
    return test && ['kickPermission','kickRateLimited','kickRejected','kickSameAccount','kickUnavailable'].includes(result) ? result : false
  }
  const response = await kickRequest('reply', { message: message.slice(0, 500), projectBotOnly: true })
  if (!response.ok) {
    if (!test) return false
    const { reason } = await response.json().catch(() => ({}))
    return ['kickPermission', 'kickRateLimited', 'kickRejected', 'kickSameAccount', 'kickUnavailable'].includes(reason) ? reason : false
  }
  return response.headers.get('X-Chat-Identity') || 'bot'
}

let kickDue = Infinity
let kickBusy = false

function scheduleKick(delay) {
  const due = performance.now() + delay
  if (kickAbort.signal.aborted || due >= kickDue) return
  kickDue = due
  if (kickBusy) return
  clearTimeout(kickTimer)
  kickTimer = setTimeout(drainKickEvents, delay)
}

function runKickCommand({ id, viewer, name, content, receivedAt, encounterId }) {
  const text = recognizedChatCommand(content)
  if (!text || id && kickChatReceipts.has(id)) return
  rememberChat('kick', name, text)
  if (!isLive('kick') || game.config.running === false || pendingReset) return
  if (encounterId && game.encounterId() !== encounterId) return
  let reply
  if (id) {
    // Keep the recent ID window across clock corrections and app restarts.
    kickChatReceipts.set(id, receivedAt)
    if (kickChatReceipts.size > 1000) kickChatReceipts.delete(kickChatReceipts.keys().next().value)
  }
  if (['!web', '!poke web', '!poke help'].includes(text)) {
    const help = text === '!poke help'
    if (Date.now() - (lastKickLink.get(help) ?? -Infinity) >= 60_000) {
      const url = publicCommunityLink()
      reply = formatBotReply(bot, 'web', { url: help ? new URL('/?tab=help', url).href : url })
      lastKickLink.set(help, Date.now())
    }
  } else {
    if (chatClock.now() - receivedAt >= 7000) {
      const receivedMs = Math.round(chatClock.now() - receivedAt)
      logDiagnostic('chat_ingress_delay', { platform: 'kick', receivedMs })
      queueChatDiagnostic({ platform: 'kick', kind: 'ingress', result: 'sent', receivedMs })
    }
    const result = chatAction(viewer, name, text, 'kick', false)
    if (result?.code) {
      const message = formatBotReply(bot, result.code, result)
      if (result.code === 'catchSuccess' && message) publishPortalMessage(botSignature(bot, message))
      if (chatBotEnabled(bot, botCategory(result.code, text))) reply = message
    }
  }
  if (reply) queueKickReply(botSignature(bot, reply))
}

function startKickDirect(login) {
  if (!kickDirectEnabled || kickDirectStarting || kickDirectWindow || !syncDevice ||
      !/^[a-z0-9_-]{1,50}$/i.test(login)) return
  kickDirectStarting = true
  const device = syncDevice
  void openKickChatProbe(login, join(app.getPath('userData'), 'kick-chat.jsonl'), undefined, {
    onStatus(connected) {
      if (device !== syncDevice) return
      kickDirectConnected = connected
      kickStatus = connected ? 'Kick · ' + login + ' · chat de respaldo listo' : 'Kick · ' + login
    },
    now: chatClock.now,
    receivedIds: () => kickChatReceipts.keys(),
    encounter: () => null,
    onCommand(command) {
      if (syncDevice !== device || !isLive('kick') || game.config.running === false || pendingReset ||
          kickChatReceipts.has(command.id) || pendingKickRelay.has(command.id) || pendingKickRelay.size >= 128) return
      if (chatClock.check(command.sentAt, command.command)) return
      const catchCommand = command.command.split(' ', 1)[0] === '!catch'
      const encounter = catchCommand ? game.encounterId() : undefined
      if (catchCommand && !encounter) return
      const tryRelay = async () => {
        try {
          if (syncDevice !== device || !isLive('kick') || game.config.running === false || pendingReset ||
              kickChatReceipts.has(command.id) || (catchCommand && encounter !== game.encounterId())) return
          const response = await kickRequest('desktop-chat', command)
          if (!response.ok) logDiagnostic('kick_chat_relay', { status: response.status })
        } catch { /* Keep official webhook delivery available during a relay failure. */ }
        finally { pendingKickRelay.delete(command.id) }
      }
      const timer = setTimeout(() => void tryRelay(), 750)
      pendingKickRelay.set(command.id, timer)
    }
  }).then(window => {
    if (device !== syncDevice || !isLive('kick') || game.config.running === false || kickAbort.signal.aborted) {
      window.close()
      return
    }
    kickDirectWindow = window
    window.once('closed', () => {
      kickDirectWindow = undefined
      kickDirectConnected = false
      for (const timer of pendingKickRelay.values()) clearTimeout(timer)
      pendingKickRelay.clear()
    })
  }).catch(error => console.warn('Kick chat backup unavailable:', error.message))
    .finally(() => { kickDirectStarting = false })
}

async function drainKickEvents() {
  kickDue = Infinity
  kickBusy = true
  let next = Infinity
  try {
    if (pendingReset) return
    const started = performance.now()
    const response = await kickRequest('events?privacy=2&after=' + kickCursor)
    if (!response.ok) throw Error('Kick gateway HTTP ' + response.status)
    const data = await response.json()
    if (pendingReset) return
    kickConnected = data.connected === true
    if (!kickConnected) { kickStatus = ''; return }
    const server = data.serverNow ?? Date.parse(response.headers.get('Date'))
    if (!chatClock.sample(server, started)) throw Error('Kick time sample unavailable')
    ensureCloudSync()
    kickDirectLogin = data.login
    if (data.direct) {
      const restored = await kickRequest('chat-delivery', { mode: 'webhook' })
      if (!restored.ok) throw Error('Could not restore Kick webhook')
    }
    kickStatus = 'Kick · ' + data.login + (kickDirectConnected ? ' · chat de respaldo listo' : '')
    if (data.events.length === 50) next = 25
    if (Array.isArray(data.erasures)) applyPrivacy(data.erasures)
    if (data.events.length && !isLive('kick') && game.config.running !== false) await refreshLiveChannels()
    if (kickDirectEnabled && isLive('kick') && game.config.running !== false) startKickDirect(data.login)
    else kickDirectWindow?.close()
    for (const event of data.events) {
      if (!Number.isSafeInteger(event.sequence) || event.sequence <= kickCursor) continue
      kickCursor = event.sequence
      const ignored = kickChatReceipts.has(event.kick_chat_id) ? 'duplicate' :
        chatClock.check(event.received_at, event.content)
      const message = event.kick_chat_id && createHash('sha256').update(event.kick_chat_id).digest('hex').slice(0, 20)
      logDiagnostic('kick_delivery', { sequence: event.sequence, origin: event.origin ?? 'legacy', message,
        ageMs: Math.round(chatClock.now() - event.received_at), ignored: ignored || undefined })
      if (ignored) continue
      if (game.viewerGeneration(event.viewer_id) !== event.kick_generation ||
          (event.twitch_id && game.viewerGeneration(event.twitch_id) !== event.twitch_generation)) continue
      if (event.twitch_id) mergeLinkedViewers(event.viewer_id, event.twitch_id)
      runKickCommand({
        id: event.kick_chat_id, viewer: event.twitch_id || event.viewer_id,
        name: event.display_name, content: event.content, receivedAt: event.received_at
      })
    }
    if (data.events.length) persistGame()
  } catch {
    kickConnected = false
    if (shopSocket?.readyState === WebSocket.OPEN) next = 4000
    if (!kickAbort.signal.aborted) kickStatus = 'Kick · reconectando'
  } finally {
    kickBusy = false
    const pendingDelay = kickDue - performance.now()
    kickDue = Infinity
    if (Number.isFinite(Math.min(next, pendingDelay))) scheduleKick(Math.max(0, Math.min(next, pendingDelay)))
  }
}
function battleTicker(battle, onFrame, { runWhilePaused = false } = {}) {
  const step = 1 / 60
  let previous = performance.now()
  let pending = 0
  return setInterval(() => {
    const now = performance.now()
    if (!runWhilePaused && game.config.running === false) { previous = now; return }
    pending = Math.min(.25, pending + (now - previous) / 1000)
    previous = now
    while (!battle.over && pending >= step) {
      battle.step(step)
      pending -= step
    }
    onFrame()
  }, 1000 / 60)
}

function raidBattleOptions() {
  const { raidDamageMultiplier, raidBossBaseHpMultiplier, raidHpPerViewer } = game.config
  return { raid: true, duration: game.config.raidDuration, raidStageSeconds: game.config.raidDuration, raidDamageMultiplier, raidBossBaseHpMultiplier, raidHpPerViewer }
}

function makeRaidBoss(boss) {
  const art = manifest.species.find(entry => Number(entry.id) === boss.species)
  return { ...raidBossEntry(boss), name: art.name,
    bossForm: boss.megaForm ?? (art.battleForms?.gigantamax ? 'gigantamax' : null), bossScale: game.config.raidSizePercent / 100,
    bossOpacity: game.config.raidBossOpacity / 100 }
}

function previewEntry(id, team, ownerName) {
  const name = manifest.species.find(item => Number(item.id) === id)?.name
  if (!name || !battleStats(id)) return null
  return { ...simEntry(id, 45, 0), name, team, ownerName }
}

function stepOverlayPreview(preview, now, limit = Infinity) {
  const elapsed = Math.min(.25, Math.max(0, (now - preview.last) / 1000))
  preview.last = now
  preview.accumulator = (preview.accumulator ?? 0) + elapsed
  while (!preview.battle.over && preview.battle.time < limit && preview.accumulator >= 1 / 60) {
    preview.battle.step(1 / 60)
    preview.accumulator -= 1 / 60
  }
  if (preview.battle.over) preview.finished ??= now
  return publicBattle(preview.battle)
}

function previewAttack(params, now) {
  const run = params.get('run') ?? ''
  const id = params.get('move') ?? ''
  if (!/^[a-f0-9-]{36}$/.test(run)) return
  const stone = params.get('mega')
  if (params.get('preview') === 'mega') {
    const form = Object.hasOwn(megaForms, stone) && megaForms[stone]
    if (!form || !manifest.species.some(item => Number(item.id) === form.id && item.battleForms?.[stone])) return
    let demo = attackPreviews.get(run)
    if (!demo) {
      const entry = { ...previewEntry(form.id, 'demo-team', ''), heldItem: stone, canMegaEvolve: true }
      const battle = battleRules.createBattle([entry], { auto: false })
      battle.actors[0].x = battleRules.arena.width / 2
      if (attackPreviews.size >= 8) attackPreviews.delete(attackPreviews.keys().next().value)
      demo = { battle, last: now }
      attackPreviews.set(run, demo)
    }
    return stepOverlayPreview(demo, now, 2)
  }
  if (!Object.hasOwn(battleRules.moves, id)) return
  let demo = attackPreviews.get(run)
  if (!demo) {
    const attacker = previewEntry(Number(params.get('attacker')) || 6, 'demo-team', 'A')
    const target = previewEntry(Number(params.get('target')) || 9, 'demo-rivals', 'B')
    if (!attacker || !target) return
    const move = battleRules.moves[id]
    const entries = [attacker, target]
    if (move.tags?.includes('support')) entries.push(previewEntry(25, 'demo-team', 'A'), previewEntry(35, 'demo-team', 'A'))
    const battle = battleRules.createBattle(entries.filter(Boolean), { auto: false })
    const [source, rival, ...allies] = battle.actors
    source.x = 790
    rival.x = 790 + Math.min(235, Math.max(50, Math.floor((battleRules.moveBaseReach(move) ?? 260) * .75)))
    allies.forEach((ally, index) => {
      ally.x = 700 - index * 62
      ally.hp = move.reviveAlly && index === 0 ? 0 : Math.round(ally.maxHp * .43)
      if (!ally.hp) ally.faintedAt = 0
      if (move.teamCleanse) ally.status = { kind: 'poison', ends: 10, tick: 2, severity: 0 }
    })
    if (move.heal) source.hp = Math.round(source.maxHp * .15)
    if (move.needsSleep) rival.status = { kind: 'sleep', ends: 10 }
    battle.manual(0, id)
    demo = { battle, last: now }
    if (attackPreviews.size >= 8) attackPreviews.delete(attackPreviews.keys().next().value)
    attackPreviews.set(run, demo)
  }
  return stepOverlayPreview(demo, now, 12)
}

let sourcePreview
let sourcePreviewTimer
const battleResultDuration = 4500
function launchBattlePreview(mode, species) {
  if (!['raid', 'team'].includes(mode)) return 400
  if (battleStarting || communityBattleActive()) return 409
  const names = new Map(manifest.species.map(item => [Number(item.id), item.name]))
  const info = (id, rank, team, extras) => ({ ...simEntry(id, rank, 2), name: names.get(id), team, ...extras })
  let battle
  if (mode === 'raid') {
    const boss = raidBosses.bosses.find(item => raidBossKey(item) === String(species) && names.has(item.species))
    if (!boss) return 404
    const teamCount = ['hard', 'expert'].includes(boss.difficulty) ? Math.min(12, Math.max(10, boss.viewerTarget ?? 10)) :
      boss.difficulty === 'medium' ? 5 : 3
    const series = battleRules.createRoyalePreview({ teamCount, level: 50,
      seed: Math.floor(Math.random() * 2 ** 32), format: 'raid', boss: makeRaidBoss(boss),
      raidBuild: 'full', species: id => names.has(id) ? info(id, 50, 'party') : undefined,
      raidOptions: { ...raidBattleOptions(), ultimateChargePercent: game.config.ultimateChargePercent } })
    if (!series) return 404
    battle = series.battle
  } else {
    const left = [3, 6, 9, 149].map(id => info(id, 45, 'a'))
    const right = [94, 130, 65, 242].map(id => info(id, 45, 'b'))
    battle = battleRules.createBattle([...left, ...right], { hpMultiplier: game.config.battleHpMultiplier,
      ultimateChargePercent: game.config.ultimateChargePercent })
  }
  clearInterval(sourcePreviewTimer)
  const duration = mode === 'raid' ? Infinity : 45_000
  const preview = { kind: 'battle', battle, until: Date.now() + duration }
  sourcePreview = preview
  sourcePreviewTimer = battleTicker(battle, () => {
    if (communityBattleActive()) preview.until = 0
    if (battle.over) preview.until = Math.min(preview.until, Date.now() + battleResultDuration)
    if (battle.over || preview.until <= Date.now()) clearInterval(sourcePreviewTimer)
  }, { runWhilePaused: true })
  return 204
}

import {battleView} from '../dev/battle-view.js'
function publicBattle(battle,series){
  return battleView(battle,series,raidDifficulties,bot)
}

const sheets = new Set(manifest.species.flatMap(item => [item, ...Object.values(item.battleForms ?? {})]).flatMap(item => [
  item.portrait, item.shinyPortrait,
  ...[item.normal, item.shiny].filter(Boolean).flatMap(variant => Object.values(variant.animations).map(animation => animation.url))
].filter(path => /^\/pmd\/[a-z0-9-]+\/[a-z0-9_-]+\.(?:png|webp)$/i.test(path))))
async function startCommunityBattle(waitForBanner = false, raidBoss, manual = false, cycleEvent, challenge, format) {
  if (battleStarting || game.fateWheel() || !challenge && game.challengePending() ||
      !manual && !raidBoss && !game.config.battleEnabled) return 409
  battleStarting = true
  startingEvent = challenge ? 'challenge' : raidBoss ? 'raid' : 'royale'
  const device=syncDevice
  const lease=game.trainerEnabled && device && stopSync && !communityBattleActive()
    ?createRosterLease((path,body)=>{
      if(syncDevice!==device)throw Error('Device changed')
      return deviceRequest(path,body)
    }):null
  try { return await runCommunityBattle(waitForBanner, raidBoss, manual, cycleEvent, challenge, format,lease) }
  finally {
    if(lease&&communityBattle?.lease!==lease)await lease.release()
    battleStarting = false
    startingEvent = undefined
  }
}

async function runCommunityBattle(waitForBanner, raidBoss, manual, cycleEvent, challenge, format,lease) {
  if (!battleRules || (!twitchClientId && !syncDevice) || game.config.running === false || (communityBattleActive())) {
    return 409
  }
  const byName = new Map(manifest.species.map(species => [species.name.toLowerCase(), species]))
  const viewers = game.snapshot().viewers
  const activeIds = challenge ? [challenge.from, challenge.to] :
    Object.keys(viewers).filter(id => viewers[id].active && /^(twitch|kick|tiktok-chat):\d{1,24}$/.test(id))
  const teamMode = !raidBoss
  const duels = teamMode && (Boolean(challenge) || (format ?? game.config.teamBattleFormat) === 'duels')
  const fullDuelTeams = Boolean(challenge) || format === 'duels'
  if (teamMode && !challenge) for (let index = activeIds.length - 1; index > 0; index--) {
    const next = Math.floor(Math.random() * (index + 1))
    ;[activeIds[index], activeIds[next]] = [activeIds[next], activeIds[index]]
  }
  let savedTeams = {}
  if(lease){
    try{savedTeams=await lease.prepare(activeIds)}
    catch(error){
      console.warn('Could not confirm battle teams:',error.message)
      return 503
    }
  }else if (syncDevice && stopSync) {
    for (let offset = 0; offset < activeIds.length; offset += 12) {
      if (game.config.running === false) return 409
      try {
        const response = await deviceRequest('/api/movesets', { teams: activeIds.slice(offset, offset + 12) })
        if (response.ok) Object.assign(savedTeams, await response.json())
      } catch { /* single summon fallback for this batch */ }
    }
  }
  const entriesForViewer = (viewerId, pokemon, heldItem, behaviour, loadout,code) => {
    const viewer = viewers[viewerId]
    if (!Object.hasOwn(viewer.collection, pokemon)) return null
    const secret=game.secret(pokemon)
    const species = secret?manifest.species.find(s=>Number(s.id)===secret.source):byName.get(pokemon.replace(/ ✦$/, '').toLowerCase())
    if (!species) return null
    const rank = level(viewer.collection[pokemon])
    const id = Number(species.id)
    const row = battleStats(id)
    if (!row) return null
    const selected=game.variant(viewer,id,code)
    const letter=id===201&&game.trainerEnabled?(viewer.trainer?.letters?.includes(code)?code:viewer.trainer?.letter??viewer.trainer?.letters?.[0]??'A'):undefined
    const [, baseStats, baseTypes, final] = row
    const stats=selected?.stats??baseStats, types=selected?.types??baseTypes
    const form = manifest.species.find(item => Number(item.id) === id) ?? species
    const variant = pokemon.endsWith(' ✦') ? form.shiny ?? form.normal : form.normal
    return { viewerId, speciesKey: pokemon, team: teamMode ? viewerId : 'raid-party', id, stats, types, final, level: rank,
      training: game.battleTraining(viewer, pokemon, id,code),
      ...(id===351 && game.trainerEnabled ? {forecast:['auto','sun','rain','hail'].includes(code)?code:viewer.trainer?.forecast??'auto'} : {}),
      tmMoves: learnedTmMoves(id, viewer.tmMoves, battleRules.moves),
      ...(id===555 && game.trainerEnabled ? {normalOnly:true} : {}),
      selectedAbility: viewer.selectedAbilities?.[pokemon],
      behaviour,
      ...(loadout ? { selectedMoves: loadout.moves, selectedAt: loadout.selectedAt, selectedUltimate: loadout.ultimate } : {}),
      canMegaEvolve: Boolean(viewer.megaBracelet && form.battleForms?.[heldItem]),
      heldItem: viewer.heldItems?.includes(heldItem) ? heldItem : undefined,
      ...(selected?{variantLabel:selected.label,variantCode:selected.code}:{}),
      ...(letter?{variantLabel:letter,artKey:'alt'+'ABCDEFGHIJKLMNOPQRSTUVWXYZ!?'.indexOf(letter)}:{}),
      ...(secret?{variantCode:-1,artKey:'alt'+secret.code}:{}),
      name: secret?.name??form.name, margin: Math.max(75, ...Object.values(variant?.animations ?? {}).map(clip => clip.width * spriteScale(clip, 3) / 2 + 18)),
      ownerName: viewer.displayName,
      shiny: pokemon.endsWith(' ✦') }
  }
  let entries = activeIds.flatMap(viewerId => {
    const slots = savedTeams[viewerId] ?? []
    const team = slots.slice(0, battleRules.battleTeamSize)
      .map(slot => entriesForViewer(viewerId, slot.pokemon, slot.heldItem, slot.behaviour, slot.loadout,slot.form)).filter(Boolean)
    if(!team.length&&!fullDuelTeams){
      const lead=entriesForViewer(viewerId,viewers[viewerId].active.key,slots[0]?.heldItem)
      if(lead)team.push(lead)
    }
    if(game.trainerEnabled){
      const medals=equippedMedals(slots[0]?.medals,viewers[viewerId].trainer?.badges??0)
      if(team.length&&medals.length)team[0].medals=medals
    }
    if (fullDuelTeams) return team.length === battleRules.battleTeamSize ? team : []
    return team
  })
  if (new Set(entries.map(entry => entry.viewerId)).size < (raidBoss ? 1 : 2)) {
    return 422
  }
  if (syncDevice && stopSync) {
    const legacyEntries = entries.filter(entry => !entry.selectedMoves && (!lease || !savedTeams[entry.viewerId]?.some(slot=>slot.pokemon===entry.speciesKey)))
    for (let offset = 0; offset < legacyEntries.length; offset += 36) {
      if (game.config.running === false) return 409
      const batch = legacyEntries.slice(offset, offset + 36)
      try {
        const response = await fetch(new URL('/api/movesets', syncDevice.url), {
          method: 'POST', redirect: 'error', signal: AbortSignal.timeout(2500),
          headers: { Authorization: 'Bearer ' + syncDevice.token, 'Content-Type': 'application/json' },
          body: JSON.stringify(batch.map(({ viewerId, speciesKey }) => ({ viewerId, speciesKey })))
        })
        if (!response.ok) continue
        const results = await response.json()
        for (const entry of batch) {
          const loadout = results.find(item => item.viewerId === entry.viewerId && item.speciesKey === entry.speciesKey)
          entry.selectedMoves = loadout?.moves
          entry.selectedAt = loadout?.selectedAt
          entry.selectedUltimate = loadout?.ultimate
        }
      } catch (error) { console.warn('Could not load community movesets:', error.message) }
    }
  }
  if (game.config.running === false) return 409
  if (waitForBanner) {
    battleBannerUntil = Date.now() + 2000
    await new Promise(resolve => setTimeout(resolve, 2000))
    battleBannerUntil = 0
  }
  if (kickAbort.signal.aborted || !manual && !raidBoss && !game.config.battleEnabled || game.config.running === false || (communityBattleActive())) return 409
  if (cycleEvent && cycleEvent !== game.nextCycleEvent()) return 409
  const active = game.overlay('companions').viewers
  const currentViewers = game.snapshot().viewers
  entries = entries.filter(entry => active[entry.viewerId] && Object.hasOwn(currentViewers[entry.viewerId].collection, entry.speciesKey))
  if (fullDuelTeams) {
    const teams = Map.groupBy(entries, entry => entry.viewerId)
    entries = [...teams.values()].filter(team => team.length === battleRules.battleTeamSize).flat()
  }
  if (new Set(entries.map(entry => entry.viewerId)).size < (raidBoss ? 1 : 2)) return 422
  if (challenge && entries.length !== 2 * battleRules.battleTeamSize) return 422
  const raidEntry = raidBoss && makeRaidBoss(raidBoss)
  const moveRewards = new Map()
  const options = {
    ultimateChargePercent: game.config.ultimateChargePercent,
    ...(raidBoss ? raidBattleOptions() :
      { bodyCollision: duels, hpMultiplier: game.config.battleHpMultiplier }),
    onMoveReward(actor, amount) {
      if (actor.viewerId != null) {
        moveRewards.set(actor.viewerId, (moveRewards.get(actor.viewerId) ?? 0) + amount)
      }
    }
  }
  const series = duels ? battleRules.createTeamDuelSeries(entries, options) :
    raidEntry || new Set(entries.map(entry => entry.viewerId)).size > 10 ? battleRules.createBatchedBattle(entries, options, { boss: raidEntry }) : undefined
  const battle = series?.battle ?? battleRules.createBattle(entries, options)
  if (challenge) battle.challengeTitle = challenge.names.join(' vs ')
  game.setBattleActive(true)
  const boss = battle.actors.find(actor => actor.boss)
  const viewerCount = new Set(entries.filter(entry => !entry.boss).map(entry => entry.viewerId)).size
  logDiagnostic('battle_started', { participants: entries.length, viewers: viewerCount,
    ...(boss ? { boss: boss.id, baseHp: boss.raidBaseHp, maxHp: boss.maxHp, hpMultiplier: boss.hpBoost,
      duration: game.config.raidDuration } : {}) })
  const current = { battle, series, finishedAt: 0, rewarded: new Set(), challenge,lease }
  communityBattle = current
  battleTimer = battleTicker(series ?? battle, () => {
    if (communityBattle !== current || current.finishedAt) return
    if (series) current.battle = series.battle
    if (raidBoss) {
      const earned = series.rewardedViewers.filter(id => !current.rewarded.has(id))
      if (earned.length) {
        const stoneRecipients = game.grantRaidRewards(earned, raidBoss.dropTable, raidBoss.replaceGlobalDrops, raidBoss.difficulty)
        for (const id of earned) current.rewarded.add(id)
        persistGame()
        for (const id of stoneRecipients) broadcastRewardAlert(raidMegaStoneAlert(progress.viewer(id)?.displayName))
      }
    }
    if (!(series ?? battle).over) return
    const winner = challenge ? battle.winner : series?.winner ?? battle.winner
    current.finishedAt = Date.now()
    game.recordSupport(series?.performances ?? battle.actors)
    for (const [id, amount] of moveRewards) game.creditBattleMove(id, amount)
    clearInterval(battleTimer)
    void communityBattle?.lease?.release()
    game.setBattleActive(false)
    if (cycleEvent) game.completeCycleEvent(cycleEvent)
    if (raidBoss) {
      const participants = series.rewardedViewers
      if (winner && !winner.boss) {
        if (game.config.raidCatch && participants.length) {
          game.setWildPaused(false)
          game.spawnRaidPrize(raidEntry.name, participants)
        }
        announceInLiveChats(botSignature(bot, bot.language === 'en' ? 'The Dynamax boss was defeated!' : '¡Derrotaron al jefe Dinamax!'))
      } else {
        announceInLiveChats(botSignature(bot, bot.language === 'en' ? 'The Dynamax boss raid ended.' : 'Terminó la incursión Dinamax.'))
      }
      persistGame()
      return
    }
    if (teamMode && !challenge && winner?.viewerId) {
      const id = winner.viewerId
      if (duels) duelStreak = { id, count: duelStreak?.id === id ? duelStreak.count + 1 : 1 }
      lastTeamWinner = { id, name: winner.ownerName || winner.name, ...(duels ? { stars: duelStreak.count } : {}) }
    }
    if (challenge) {
      finishChallenge(winner?.viewerId)
      return
    }
    const money = game.recordBattle(entries.map(entry => entry.viewerId), winner?.viewerId, winner?.speciesKey, series?.performances ?? battle.actors)
    logDiagnostic('battle_finished', { winner: Boolean(winner), money, ...(series && { rounds: series.total }) })
    persistGame()
  })
  return 204
}

function tickBattleSchedule() {
  if (game.fateWheel() || communityBattle?.challenge && !communityBattle.finishedAt || game.challengePending()) return
  const running = game.config.running !== false
  const due = running ? game.nextCycleEvent() : null
  const inBattle = communityBattleActive()
  const active = game.activeCommunityCount()
  const enough = due && active >= (due === 'royale' ? 2 : 1)
  const cancelled = Boolean(battleDueAt && (!running || !game.config.battleEnabled ||
    queuedCycleEvent && queuedCycleEvent !== due || active < (queuedRaid ? 1 : 2)))
  if (cancelled) clearQueuedBattle()
  game.setWildPaused(Boolean(battleDueAt || battleStarting || inBattle), cancelled || Boolean(due && !enough))
  if (!running || battleStarting || inBattle || game.hasEncounter()) return
  const now = Date.now()
  if (battleDueAt) {
    if (now < battleDueAt) return
    const raid = queuedRaid, event = queuedCycleEvent
    clearQueuedBattle()
    const delayRetry = () => { battleRetryAt = Date.now() + 15_000 }
    startCommunityBattle(true, raid, false, event).then(result => {
      if (result !== 204) delayRetry()
    }).catch(delayRetry)
    return
  }
  if (!enough || now < battleRetryAt) return
  if (due === 'wheel') { game.startFateWheel(); return }
  const english = bot.language === 'en'
  let message = game.config.teamBattleFormat === 'duels' ?
    (english ? '4v4 team duels start in 1 minute!' : '¡Los duelos 4v4 empiezan en 1 minuto!') :
    english ? 'Battle royale starts in 1 minute!' : '¡La batalla campal empieza en 1 minuto!'
  if (due === 'raid') {
    queuedRaid = randomRaidBoss(raidBosses.bosses, boss => manifest.species.some(item => Number(item.id) === boss.species))
    if (!queuedRaid) return
    const difficulty = raidDifficulties[queuedRaid.difficulty][Number(english)]
    const mega = megaForms[queuedRaid.megaForm]
    const name = mega ? megaName(mega) : manifest.species.find(item => Number(item.id) === queuedRaid.species).name
    const recommendedViewers = queuedRaid.difficulty === 'medium' ? Math.max(5, queuedRaid.viewerTarget ?? 5) : queuedRaid.viewerTarget
    const groupHint = recommendedViewers ? (english ? ' · Suggested viewers: ' : ' · Viewers recomendados: ') + recommendedViewers : ''
    message = english ? name + ' · ' + difficulty + groupHint + ' · raid starts in 1 minute. Set your team for a ' + game.config.raidDuration + '-second fight.' :
      name + ' · dificultad ' + difficulty + groupHint + ' · incursión en 1 minuto. Prepara tu equipo para una pelea de ' + game.config.raidDuration + ' segundos.'
  }
  queuedCycleEvent = due
  battleDueAt = now + 60_000
  game.setWildPaused(true)
  void announceInLiveChats(botSignature(bot, message))
}

function nextScheduledEvent(nextWildAt) {
  if (game.config.running === false) return null
  if (pendingChallengeStart) return { kind: 'challenge', at: pendingChallengeStart.at }
  if (communityBattle?.challenge && communityBattleActive()) return { kind: 'challenge', status: 'active' }
  if (startingEvent) return { kind: startingEvent, status: 'starting' }
  if (communityBattleActive()) return { kind: communityBattle.battle.raid ? 'raid' : 'royale', status: 'active' }
  if (game.fateWheel()) return { kind: 'wheel', status: 'active' }
  if (game.nextCycleEvent() === 'wheel' && game.activeCommunityCount()) return { kind: 'wheel', at: Math.max(Date.now(), game.encounterDeadline()) }
  if (battleDueAt) return { kind: queuedRaid ? 'raid' : 'royale', at: Math.max(battleDueAt, game.encounterDeadline()) }
  return nextWildAt ? { kind: 'wild', at: Math.max(nextWildAt, game.encounterDeadline()) } : null
}

const feedSpecies = new Map(manifest.species.map(entry => [entry.name, entry]))
const routes = new Map([
  ['/animation-preview.js', ['animation-preview.js', 'text/javascript']],
  ['/', ['index.html', 'text/html']],
  ...['power','rings','world','pets','trails','veil','winter','rare'].map(p=>['/fx-'+p+'.webp',['fx-'+p+'.webp','image/webp']]),
  ['/ornaments.js', ['ornaments.js', 'text/javascript']],
  ['/sprites.js', ['sprites.js', 'text/javascript']],
  ['/sprite-instances.js', ['sprite-instances.js', 'text/javascript']],
  ['/battle-fx.js', ['battle-fx.js', 'text/javascript']],
  ['/battle-fx-gpu.js', ['battle-fx-gpu.js', 'text/javascript']],
  ['/battle-elemental.js', ['battle-elemental.js', 'text/javascript']],
  ['/battle-signatures.js', ['battle-signatures.js', 'text/javascript']],
  ['/battle-signatures.webp', ['battle-signatures.webp', 'image/webp']],
  ['/battle-elements.webp', ['battle-elements.webp', 'image/webp']],
  ['/battle-hud.webp', ['battle-hud.webp', 'image/webp']],
  ['/battle-render-r187.js', ['battle-render-r187.js', 'text/javascript']],
  ['/battle-vfx-atlas.webp', ['battle-vfx-atlas.webp', 'image/webp']],
  ['/sfx/shiny.wav', ['sfx/shiny.wav', 'audio/wav']],
  ['/bot-copy.js', ['bot-copy.js', 'text/javascript']],
  ['/live-local-settings.js', ['live-local-settings.js', 'text/javascript']],
  ['/levels.js', ['levels.js', 'text/javascript']],
  ['/ui/levels.js', ['levels.js', 'text/javascript']],
  ['/ui/held-items.js', ['held-items.js', 'text/javascript']],
  ['/ui/egg-rules.js', ['egg-rules.js', 'text/javascript']],
  ['/ui/egg-pool.json', ['egg-pool.json', 'application/json']],
  ['/ui/learnsets.json', ['learnsets.json', 'application/json']],
  ['/ui/moves.json', ['moves.json', 'application/json']],
  ['/ui/battle-moves.json', ['battle-moves.json', 'application/json']],
  ['/ui/tactical-moves.json', ['tactical-moves.json', 'application/json']],
  ['/ui/move-animation.js', ['move-animation.js', 'text/javascript']],
  ['/ui/combat-balance.json', ['combat-balance.json', 'application/json']],
  ['/ui/move-tags.json', ['move-tags.json', 'application/json']],
  ['/ui/tmlearn.json', ['tmlearn.json', 'application/json']],
  ['/ui/training.js', ['training.js', 'text/javascript']],
  ['/ui/training.json', ['training.json', 'application/json']],
  ['/ui/shop.js', ['shop.js', 'text/javascript']],
  ['/ui/megas.js', ['megas.js', 'text/javascript']],
  ['/ui/mega-forms.json', ['mega-forms.json', 'application/json']],
  ['/ui/catch-rates.json', ['catch-rates.json', 'application/json']],
  ['/ui/encounter-rarities.json', ['encounter-rarities.json', 'application/json']],
  ['/ui/capture-rates.js', ['capture-rates.js', 'text/javascript']],
  ['/ui/base-stats.json', ['base-stats.json', 'application/json']],
  ['/ui/raid-bosses.json', ['raid-bosses.json', 'application/json']],
  ['/ui/abilities.js', ['abilities.js', 'text/javascript']],
  ['/ui/about.js', ['about.js', 'text/javascript']],
  ['/ui/local-state.js', ['local-state.js', 'text/javascript']],
  ['/ui/evolution.js', ['evolution.js', 'text/javascript']],
  ['/ui/regional-species.js', ['regional-species.js', 'text/javascript']],
  ['/ui/evolution-data.js', ['evolution-data.js', 'text/javascript']],
  ['/ui.js', ['ui.js', 'text/javascript']],
  ['/style.css', ['style.css', 'text/css']],
  ['/encounter', ['index.html', 'text/html']],
  ['/companions', ['index.html', 'text/html']],
  ['/legendary-rewards', ['legendary-rewards.html', 'text/html']],
  ['/legendary-rewards.js', ['legendary-rewards.js', 'text/javascript']],
  ['/legendary-rewards.css', ['legendary-rewards.css', 'text/css']],
  ['/tiktok-notices', ['tiktok-notices.html', 'text/html']],
  ['/tiktok-notices.js', ['tiktok-notices.js', 'text/javascript']],
  ['/tiktok-notices.css', ['tiktok-notices.css', 'text/css']],
  ['/knockouts', ['knockouts.html', 'text/html']],
  ['/knockouts.css', ['knockouts.css', 'text/css']],
  ['/knockouts.js', ['knockouts.js', 'text/javascript']],
  ['/fate-wheel', ['fate-wheel.html', 'text/html']],
  ['/fate-wheel.js', ['fate-wheel.js', 'text/javascript']],
  ['/fate-wheel.css', ['fate-wheel.css', 'text/css']]
])
const server = createServer(async (req, res) => {
  try {
    if (req.headers.host !== new URL(localOrigin).host) { res.writeHead(403).end(); return }
    const { pathname, searchParams } = new URL(req.url, 'http://localhost')
    if (req.method === 'GET' && pathname.startsWith('/ornament-packs/') && ornamentStore) return await ornamentStore.serve(req,res,pathname)
    if (req.method === 'GET' && pathname === '/legendary-rewards/events') {
      if (rewardSourceClients.size >= 12) return res.writeHead(503).end()
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' })
      res.write(': ready\n\n')
      rewardSourceClients.add(res)
      res.once('close', () => rewardSourceClients.delete(res))
      return
    }
    if (req.method === 'GET' && pathname === '/ui/pokemon-abilities.json') {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      res.end(JSON.stringify(activeAbilityData()))
      return
    }
    const asset = req.method === 'GET' && hatchAsset(pathname)
    if (asset) {
      res.writeHead(200, { 'Content-Type': asset.type ?? 'text/javascript; charset=utf-8',
        'Cache-Control': asset.immutable ? 'public, max-age=31536000, immutable' : 'no-cache', 'X-Content-Type-Options': 'nosniff' })
      res.end(asset.source)
      return
    }
    if (req.method === 'GET' && /^\/ui\/(base-stats|statusmoves|tmlearn|raid-bosses|egg-pool|catch-rates|encounter-rarities|mega-balance)\.json$/.test(pathname)) {
      const name = pathname.slice(4, -5)
      const data = name === 'tmlearn' ? activeTmLearn() : name === 'base-stats' ? battleRules.activeBaseStats() :
        name === 'statusmoves' ? battleRules.activeStatusMoves() : name === 'raid-bosses' ? raidBosses :
          name === 'mega-balance' ? activeMegaBalance() : gameDataOverrides[name]
      if (data) {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
        return res.end(JSON.stringify(data, null, 2))
      }
    }
    if (req.method === 'GET' && pathname === '/animation-preview/options') {
      if (!hasLocalControl(req)) return res.writeHead(403).end()
      const moves = Object.entries(battleRules.moves).map(([id, move]) => ({ id, name: move.name, type: battleRules.moveElement(move) }))
      const species = manifest.species.filter(item => battleStats(Number(item.id))).map(({ id, name }) => ({ id: Number(id), name }))
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      const megas = Object.entries(megaForms).filter(([id, form]) => manifest.species.some(
        item => Number(item.id) === form.id && item.battleForms?.[id])).map(([id, form]) => ({ id, name: megaName(form) }))
      return res.end(JSON.stringify({ moves, species, megas }))
    }
    if (req.method === 'GET' && pathname === '/dev/community-battle' && battleRules) {
      if (!hasLocalControl(req)) { res.writeHead(403).end(); return }
      const data = communityBattle?.battle
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      res.end(JSON.stringify(data ? {
        time: data.time, actors: data.actors.map(({ cast, viewerId, ...actor }) => ({
          ...actor, cast: cast ? { move: cast.move } : null
        })), effects: data.effects, projectiles: data.projectiles.map(shot => ({
          ...shot, actor: { types: shot.actor.types }
        })), field: data.field, suddenDeath: data.suddenDeath, ultimate: data.ultimate, over: data.over,
        winner: data.winner ? { name: data.winner.ownerName || data.winner.name } : null
      } : null))
      return
    }
    if (req.method === 'GET' && pathname === '/ui/learnsets.json') {
      const data = battleRules.activeLearnsets()
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      res.end(JSON.stringify({ ...data, raidBosses }))
      return
    }
    if (req.method === 'GET' && pathname === '/fate-wheel/state') {
      return sendLocalState(res, searchParams, () => {
        const test = sourcePreview?.kind === 'wheel' && sourcePreview.until > Date.now()
        const preview = searchParams.has('preview') ? searchParams.get('preview') || 'invalid' : test ? 'money' : null
        const event = game.fateWheel() ?? (preview ? game.fateWheel(preview, searchParams.get('start') ?? (test ? String(sourcePreview.at) : null)) : null)
        return event && { ...event, language: bot.language }
      }, event => event ? 150 : 500)
    }
    if (req.method === 'GET' && pathname === '/tiktok-notices/state') {
      return sendLocalState(res, searchParams, () => {
        const test = sourcePreview?.kind === 'tiktok' && sourcePreview.until > Date.now()
        const live = game.config.running && isLive('tiktok')
        return { live: live || test, language: bot.language, messages: test ?
          [{ id: String(sourcePreview.at), text: bot.language === 'en' ? 'Luna caught Eevee!' : '¡Luna capturó a Eevee!' }] :
          live ? tiktokMessages.filter(item => Date.now() - item.at < 30_000) : [] }
      })
    }
    if (req.method === 'GET' && pathname === '/knockouts/state') {
      return sendLocalState(res, searchParams, () => {
      const current = communityBattle
      const battle = current?.battle
      const preview = searchParams.get('preview') ?? (sourcePreview?.kind === 'knockouts' && sourcePreview.until > Date.now() && !communityBattleActive() ? '1' : null)
      const now = Date.now()
      const clock = battle ? battle.time + (current.finishedAt ? (now - current.finishedAt) / 1000 : 0) : 0
      const portrait = fighter => {
        const appearance = fighter.appearance ?? fighter
        const entry = feedSpecies.get(appearance.name)??manifest.species.find(s=>Number(s.id)===appearance.id)
        const extra=appearance.disguised?undefined:entry?.battleForms?.[fighter.artKey??('alt'+fighter.variantCode)]
        const art = entry?.battleForms?.[appearance.form ?? fighter.bossForm ?? fighter.form] ?? extra??entry
        const animations = (appearance.shiny ? art?.shiny ?? art?.normal : art?.normal)?.animations
        const frame = animations?.Idle ?? animations?.Walk ?? Object.values(animations ?? {})[0]
        return {
          sprite: appearance.shiny ? art?.shinyPortrait ?? (art?.shiny ? undefined : art?.portrait) : art?.portrait,
          frame: frame && { url: frame.url, width: frame.width, height: frame.height },
          name: appearance.name, viewer: fighter.ownerName || fighter.name, boss: Boolean(fighter.boss)
        }
      }
      const samples = [
        [{ name: 'Pikachu' }, { name: 'Blastoise', ownerName: 'Viewer 3' }],
        [{ name: 'Charizard' }, { name: 'Venusaur', ownerName: 'Viewer 1' }],
        [{ name: 'Alolan Exeggutor' }, { name: 'Dragonite', ownerName: 'Viewer 2' }]
      ]
      const rows = preview === 'raid' ? [{
        id: 'raid', target: portrait({ name: 'Pikachu' }), killer: portrait({ name: 'Blastoise', boss: true })
      }] : preview === '1' ? samples.map(([target, killer], i) => ({
        id: String(i), target: portrait(target), killer: portrait(killer)
      })) : (battle?.knockouts ?? []).flatMap(({ killer, target, at }) => {
        const remaining = 5 - (clock - at)
        if (remaining <= 0) return []
        return [{ id: target + ':' + at, target: portrait(battle.actors[target]), killer: portrait(battle.actors[killer]), expiresAt: now + remaining * 1000 }]
      }).reverse()
      const active = battleStarting || battleBannerUntil > now || Boolean(battle && !battle.over)
      const raidBoss = battle?.raid && !battle.over ? battle.actors.find(actor => actor.boss) : undefined
      const boss = preview === 'raid' ? { name: 'Blastoise', difficulty: raidDifficulties.hard[Number(bot.language === 'en')], hp: 1474, maxHp: 2100, remaining: 89 } :
        !preview && raidBoss ? { name: raidBoss.bossForm?.startsWith('mega-stone-') ? megaName(megaForms[raidBoss.bossForm]) : raidBoss.name,
          difficulty: raidDifficulties[raidBoss.difficulty]?.[Number(bot.language === 'en')], armorHitsLeft: raidBoss.raidArmorHitsLeft,
          hp: Math.ceil(raidBoss.hp), maxHp: raidBoss.maxHp, remaining: battle.remaining, enragePercent: battle.raidEnragePercent } : undefined
      const next = !preview && !active && !game.hasEncounter() && !game.fateWheel() && nextScheduledEvent(game.schedule())
      const english = bot.language === 'en'
      const nextEvent = next?.at ? { at: next.at, name: next.kind !== 'wild' ?
        queuedRaid ? queuedRaid.megaForm ? megaName(megaForms[queuedRaid.megaForm]) : queuedRaid.name :
          game.config.teamBattleFormat === 'duels' ? (english ? 'Team duels' : 'Duelos por equipos') : 'Battle Royale' :
        game.nextWildName() ?? (english ? 'Wild Pokémon' : 'Pokémon salvaje') } : undefined
        return { rows, boss, language: bot.language, active, nextEvent,
          winner: preview === '1' ? 'Viewer 1' : preview || active ? undefined : lastTeamWinner?.name,
          winnerStars: preview || active ? undefined : lastTeamWinner?.stars }
      }, state => state.active || state.rows.length ? 180 : 600)
    }
    if (req.method === 'GET' && pathname === '/state') {
      const overlay = searchParams.get('overlay')
      if (!['encounter', 'companions'].includes(overlay) && !hasLocalControl(req)) { res.writeHead(403).end(); return }
      return sendLocalState(res, searchParams, () => {
        const state = ['encounter', 'companions'].includes(overlay)
          ? { ...game.overlay(overlay), catalogVersion, bot: { language: bot.language } }
          : { ...game.snapshot(), twitchStatus, kickStatus, tiktokStatus, tiktokConnected: isLive('tiktok'), syncStatus, setup, bot, setupComplete, version: app.getVersion(), updateStatus, mandatoryUpdate,
            twitchConnected: twitchAllowed() && Boolean(disconnectTwitch?.connected()), kickConnected: Boolean(kickConnected), battleLab: !app.isPackaged, canInstallUpdate: app.isPackaged && process.platform === 'win32', activityLog, localChat, botTestStatus, canReset: syncDevice?.url === publicPortal, resettingCommunity: Boolean(pendingReset), raidBosses: raidBosses.bosses.map(boss => ({ ...boss, name: boss.megaForm ? megaName(megaForms[boss.megaForm]) : manifest.species.find(item => Number(item.id) === boss.species)?.name ?? boss.name })), live: setup.platform !== 'demo' }
        if (!overlay) state.nextEvent = nextScheduledEvent(state.nextAt)
        const test = sourcePreview?.until > Date.now() ? sourcePreview : null
        if (overlay === 'encounter' && !state.encounter && test?.kind === 'wild') {
          const id = 'source-preview:' + test.at
          const capturedAt = test.at + 1500
          state.encounter = { id, name: test.names[0], level: 1, endsAt: test.until }
          state.recentCaptures = Date.now() >= capturedAt ? [{
            id: 1, encounterId: id, viewer: bot.language === 'en' ? 'Luna (test)' : 'Luna (prueba)', pokemon: test.names[0], at: capturedAt
          }] : []
        }
        if (overlay === 'encounter') state.config = { ...state.config, encounterCryEnabled: false }
        if (overlay === 'encounter' && state.encounter) state.encounter = { ...state.encounter,
          speciesId: game.encounterSpecies(state.encounter.name),
          difficulty: game.encounterDifficulty(state.encounter.name, bot.language) }
        if (overlay === 'companions' && ['attack', 'mega'].includes(searchParams.get('preview'))) {
          state.viewers = {}
          if (hasLocalControl(req)) state.battle = previewAttack(searchParams, Date.now())
        } else if (overlay === 'companions' && ['summon', 'battle'].includes(searchParams.get('preview'))) {
          const demo = searchParams.get('preview')
          const samples = demo === 'battle'
            ? [6, 122, 149, 9, 94, 242].map(id => manifest.species.find(entry => Number(entry.id) === id)).filter(Boolean)
            : manifest.species.filter(entry => entry.normal && !evolutionParent(Number(entry.id))).slice(0, 3)
          state.viewers = Object.fromEntries(samples.map(({ name }, index) => [index, {
            displayName: 'Preview ' + (index + 1), active: { key: name, layer: index + 1, expires: Date.now() + 60_000 },
            collection: { [name]: 0 }
          }]))
          if (demo === 'battle' && samples.length > 1) {
            const now = Date.now()
            if (!previewBattle || now - previewBattle.last > 5000 || previewBattle.finished && now - previewBattle.finished > 4000) {
              const entries = samples.map(({id}, index) => previewEntry(Number(id), index < 3 ? 'a' : 'b', index < 3 ? 'A' : 'B')).filter(Boolean)
              previewBattle = { battle: battleRules.createBattle(entries, {
                hpMultiplier: game.config.battleHpMultiplier,
                ultimateChargePercent: game.config.ultimateChargePercent
              }), last: now }
            }
            state.battle = stepOverlayPreview(previewBattle, now)
          }
        } else if (overlay === 'companions') {
          const roster = Object.values(state.viewers).map(({ active }) => ({ layer: active.layer, species: active.key }))
          const packed = JSON.stringify(roster)
          if (packed !== lastOverlayRoster) {
            lastOverlayRoster = packed
            logDiagnostic('overlay_roster', { summons: roster })
          }
          state.viewers = Object.fromEntries(Object.values(state.viewers).map(viewer => [viewer.active.layer, { ...viewer, displayName: viewer.displayName || 'Viewer' }]))
          state.battleStart = battleBannerUntil > Date.now()
          if (!communityBattleActive() && test?.kind === 'battle') state.battle = { ...publicBattle(test.battle), displayUntil: test.until }
          if (!communityBattleActive() && test?.kind === 'summon') {
            const previews = test.names.map((name, index) => {
              const layer = 999997 + index
              return [layer, { displayName: ['Luna', 'Nova', 'Sol'][index], active: { key: name, layer, expires: test.until },
                collection: { [name]: 120 * (index + 2) ** 2 } }]
            })
            state.viewers = { ...state.viewers, ...Object.fromEntries(previews) }
          }
          const current = communityBattle
          if (game.config.running !== false && !state.battle && current && (!current.finishedAt || Date.now() - current.finishedAt < battleResultDuration)) {
            const battle = current.battle
            state.battle = { ...publicBattle(battle, current.series),
              ...(current.finishedAt && { displayUntil: current.finishedAt + battleResultDuration }) }
          }
        }
        if (!overlay && communityBattle && (!communityBattle.finishedAt || Date.now() - communityBattle.finishedAt < battleResultDuration)) {
          state.battle = publicBattle(communityBattle.battle, communityBattle.series)
          state.battleStart = battleBannerUntil > Date.now()
        }
        return state
      }, state => overlay && state.battle && !state.battle.over ? 50 : 500)
    }
    if (req.method === 'GET' && pathname === '/sfx/shiny.wav' && shinyCue) {
      res.writeHead(200, { 'Content-Type': shinyCue.type, 'Cache-Control': 'no-store' })
      res.end(shinyCue.bytes)
      return
    }
    if (req.method === 'GET' && pathname === '/sfx/fate-cue.mp3') {
      if (!hasLocalControl(req)) return res.writeHead(403).end()
      if (!fateCue) return res.writeHead(404).end()
      res.writeHead(200, { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store' })
      return res.end(fateCue)
    }
    const cryPath = /^\/sfx\/cry\/(latest|legacy)\/([1-9]\d{0,5})\.ogg$/.exec(pathname)
    if (req.method === 'GET' && cryPath && hasLocalControl(req)) {
      const [, recording, species] = cryPath
      try {
        const upstream = await fetch('https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon/' +
          recording + '/' + species + '.ogg', { signal: AbortSignal.timeout(4000) })
        if (!upstream.ok) { res.writeHead(upstream.status === 404 ? 404 : 502).end(); return }
        const bytes = Buffer.from(await upstream.arrayBuffer())
        const signature = bytes.toString('ascii', 0, 4)
        const type = signature === 'OggS' ? 'audio/ogg' :
          signature.startsWith('ID3') || bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0 ? 'audio/mpeg' : null
        if (!type) { res.writeHead(502).end(); return }
        res.writeHead(200, { 'Content-Type': type, 'Content-Length': bytes.length,
          'Cache-Control': 'private, max-age=86400' })
        res.end(bytes)
      } catch {
        res.writeHead(502).end()
      }
      return
    }
    if (req.method === 'POST' && pathname === '/demo') {
      if (!hasLocalControl(req) || req.headers.origin !== localOrigin || req.headers['content-type'] !== 'application/json') {
        res.writeHead(403).end()
        return
      }
      let body = ''
      for await (const chunk of req) {
        body += chunk
        if (body.length > 16384) throw new Error('Request too large')
      }
      const action = JSON.parse(body)
      if (mandatoryUpdate && ![action.installUpdate, action.openUpdateNotes, action.exportAnalytics].includes(true)) {
        return res.writeHead(409).end()
      }
      if (action.sourcePreview === 'rewards') {
        broadcastRewardAlert({ kind: 'egg', name: bot.language === 'en' ? 'Test' : 'Prueba', reward: 'Rayquaza' })
        return res.writeHead(204).end()
      }
      if (['wild', 'summon', 'battle', 'knockouts', 'tiktok'].includes(action.sourcePreview)) {
        if (battleStarting || communityBattleActive() || game.hasEncounter() || game.fateWheel()) return res.writeHead(409).end()
        if (action.sourcePreview === 'battle') return res.writeHead(launchBattlePreview('team')).end()
        const featured = [25, 133, 258].map(id => manifest.species.find(entry => Number(entry.id) === id && entry.normal)?.name).filter(Boolean)
        const names = [...new Set([...featured, ...manifest.species.filter(entry => entry.normal).slice(0, 3).map(entry => entry.name)])].slice(0, 3)
        if (['wild', 'summon'].includes(action.sourcePreview) && !names.length) return res.writeHead(422).end()
        const at = Date.now()
        clearInterval(sourcePreviewTimer)
        sourcePreview = { kind: action.sourcePreview, at, names, until: at + (['wild', 'summon'].includes(action.sourcePreview) ? 30_000 : 12_000) }
        return res.writeHead(204).end()
      }
      if (app.isPackaged && (action.openGameData === true || action.restoreGameDefaults === true ||
          action.reloadGameData === true || configFiles.includes(action.balanceData) ||
          action.learnsets === 'choose' || action.raidBosses === 'choose' || ['catch','rarity'].includes(action.speciesRules))) {
        return res.writeHead(403).end()
      }
      if (action.openGameData === true) {
        const folder = configDirectory()
        mkdirSync(folder, { recursive: true })
        for (const name of configFiles) {
          const file = name + '.json'
          const target = join(folder, file)
          if (statSync(target, { throwIfNoEntry: false })) continue
          const archived = join(app.getPath('userData'), file)
          const bundled = fileURLToPath(new URL('../ui/' + file, import.meta.url))
          writeFileSync(target, readFileSync(statSync(archived, { throwIfNoEntry: false }) ? archived : bundled), { flag: 'wx' })
        }
        return res.writeHead(await shell.openPath(folder) ? 500 : 204).end()
      }
      if (action.fateCue === 'choose' || action.fateCue === 'reset') {
        if (action.fateCue === 'reset') {
          rmSync(fateCueFile(), { force: true })
          fateCue = undefined
        } else {
          const selection = await dialog.showOpenDialog(mainWindow, {
            properties: ['openFile'], filters: [{ name: 'MP3', extensions: ['mp3'] }]
          })
          if (selection.canceled) return res.writeHead(204).end()
          const file = selection.filePaths[0]
          if (statSync(file).size > maxCueBytes) return res.writeHead(422).end()
          const bytes = await readFile(file)
          if (bytes.length > maxCueBytes || cueType(bytes) !== 'audio/mpeg') return res.writeHead(422).end()
          const target = fateCueFile()
          writeFileSync(target + '.tmp', bytes)
          renameSync(target + '.tmp', target)
          fateCue = bytes
        }
        return res.writeHead(204).end()
      }
      if (action.backupCommunity === true) {
        const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
          defaultPath: 'Stream-Companions-' + new Date().toISOString().slice(0, 10) + '.sqlite',
          filters: [{ name: 'SQLite', extensions: ['sqlite'] }]
        })
        if (canceled || !filePath) return res.writeHead(204).end()
        const destination = resolve(filePath)
        const withinProfile = relative(app.getPath('userData'), destination)
        if (!withinProfile || (withinProfile !== '..' && !withinProfile.startsWith('..' + sep) && !isAbsolute(withinProfile))) {
          return res.writeHead(409).end()
        }
        const temporary = destination + '.' + randomBytes(6).toString('hex') + '.partial'
        try {
          persistGame()
          await progress.backup(temporary)
          renameSync(temporary, destination)
          return res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ path: destination }))
        } finally { rmSync(temporary, { force: true }) }
      }
      if (action.shinyCue === 'choose' || action.shinyCue === 'reset') {
        if (action.shinyCue === 'reset') {
          rmSync(shinyCueFile(), { force: true })
          shinyCue = undefined
        } else {
          const selection = await dialog.showOpenDialog(mainWindow, {
            properties: ['openFile'], filters: [{ name: 'MP3 / WAV', extensions: ['mp3', 'wav'] }]
          })
          if (selection.canceled) { res.writeHead(204).end(); return }
          const file = selection.filePaths[0]
          if (statSync(file).size > maxCueBytes || !setShinyCue(await readFile(file))) {
            res.writeHead(422).end()
            return
          }
          writeFileSync(shinyCueFile(), shinyCue.bytes)
        }
        res.writeHead(204).end()
        return
      }
      if (action.adminGrant) {
        if (!game.grantAdmin(action.adminGrant)) { res.writeHead(422).end(); return }
        persistGame({ urgentViewers: new Set([action.adminGrant.viewerId]) })
        const { viewerId, kind, item, amount } = action.adminGrant
        logDiagnostic('admin_grant', { viewerId, kind, item, amount })
        res.writeHead(204).end()
        return
      }
      if (action.checkUpdates === true) {
        await refreshUpdateStatus()
        res.writeHead(204).end()
        return
      }
      if (typeof action.projectLink === 'string' && Object.hasOwn(projectLinks, action.projectLink)) {
        await shell.openExternal(projectLinks[action.projectLink])
        res.writeHead(204).end()
        return
      }
      if (action.openUpdateNotes === true && /^\d+\.\d+\.\d+$/.test(updateStatus.version ?? '')) {
        await shell.openExternal(projectLinks.releases + '/tag/v' + updateStatus.version)
        res.writeHead(204).end()
        return
      }
      if (action.exportAnalytics === true) {
        const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
          defaultPath: 'Stream-Companions-analytics-' + new Date().toISOString().slice(0, 10) + '.jsonl',
          filters: [{ name: 'JSON Lines', extensions: ['jsonl'] }]
        })
        if (canceled || !filePath) return res.writeHead(204).end()
        const destination = resolve(filePath)
        if (!destination.toLowerCase().endsWith('.jsonl')) return res.writeHead(400).end()
        const withinProfile = relative(app.getPath('userData'), destination)
        if (withinProfile !== '..' && !withinProfile.startsWith('..' + sep) && !isAbsolute(withinProfile)) {
          return res.writeHead(409).end()
        }
        writeFileSync(destination, analytics.export())
        return res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ path: destination }))
      }
      if (action.installUpdate === true) {
        if (installingUpdate || pendingReset || !app.isPackaged || process.platform !== 'win32' ||
            !['available', 'installFailed'].includes(updateStatus.status) || !updateStatus.archive) { res.writeHead(409).end(); return }
        installingUpdate = true
        const update = updateStatus
        updateStatus = { ...update, status: 'installing' }
        try {
          const latest = await checkForUpdate(app.getVersion(), kickAbort.signal)
          const selected = latest.status === 'available' && latest.archive ? latest : update
          const exe = await stageUpdate(app.getPath('userData'), selected, kickAbort.signal)
          res.once('finish', () => { app.relaunch({ execPath: exe, args: [...process.argv.slice(1), '--sc-activate-update'] }); app.quit() })
          res.writeHead(204).end()
        } catch (error) {
          if (!kickAbort.signal.aborted) {
            const failure = { at: new Date().toISOString(), from: app.getVersion(), to: update.version,
              error: error.name, code: error.code ?? error.cause?.code,
              detail: typeof error.exitCode === 'number' || error.cmd ? 'Archive utility failed' : error.message }
            try { writeFileSync(join(app.getPath('userData'), 'update-error.json'), JSON.stringify(failure, null, 2)) } catch {}
            updateStatus = { ...update, status: 'installFailed' }
          }
          res.writeHead(503).end()
        } finally { installingUpdate = false }
        return
      }
      if (action.forceWild === true) return res.writeHead(battleStarting || communityBattleActive() || battleDueAt ? 409 : game.forceWildEncounter(action.wildSpecies)).end()
      if (action.startRaid) {
        if (game.hasEncounter() || battleDueAt) return res.writeHead(409).end()
        const difficulty = action.raidDifficulty ?? 'any'
        if (!['any', 'easy', 'medium', 'hard'].includes(difficulty)) return res.writeHead(400).end()
        const available = boss => (difficulty === 'any' || boss.difficulty === difficulty ||
          difficulty === 'hard' && boss.difficulty === 'expert') &&
          manifest.species.some(entry => Number(entry.id) === boss.species)
        const boss = action.startRaid === 'random' ? randomRaidBoss(raidBosses.bosses, available) :
          raidBosses.bosses.find(item => raidBossKey(item) === String(action.startRaid) && available(item))
        if (!boss) return res.writeHead(404).end()
        const result = await startCommunityBattle(false, boss)
        if (result === 204) clearQueuedBattle()
        return res.writeHead(result).end()
      }
      if (action.forceBattle) return res.writeHead(launchBattlePreview(action.forceBattle, action.species)).end()
      if (action.balanceSimulation) {
        if (simulating) { res.writeHead(409).end(); return }
        simulating = true
        try {
          const report = await simulateMatchup(action.balanceSimulation)
          res.writeHead(200, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify(report))
        } finally { simulating = false }
        return
      }
      if (action.startEventBattle === true || action.startEventDuel === true) {
        if (game.hasEncounter() || battleDueAt) return res.writeHead(409).end()
        const result = await startCommunityBattle(false, undefined, true, undefined, undefined, action.startEventDuel ? 'duels' : 'royale')
        if (result === 204) clearQueuedBattle()
        return res.writeHead(result).end()
      }
      if (action.startCommunityBattle === true) return res.writeHead(queueManualBattle()).end()
      if (action.startFateWheel === true) {
        const status = battleStarting || communityBattleActive() || battleDueAt ? 409 : game.startFateWheel()
        return res.writeHead(status).end()
      }
      if (action.bot || Object.hasOwn(action, 'language')) {
        const edited = validateBot(action.bot
          ? { ...action.bot, language: bot.language }
          : { ...bot, language: action.language })
        if (!edited) { res.writeHead(400).end(); return }
        writeFileSync(botFile + '.tmp', JSON.stringify(edited))
        renameSync(botFile + '.tmp', botFile)
        bot = { ...edited, nickname: "" }
        res.writeHead(204).end()
        return
      }
      if (action.openPortal === true) {
        await shell.openExternal(publicPortal)
        res.writeHead(204).end()
        return
      }
      if (action.connectTikTok === true) {
        res.writeHead(await startTikTokPairing()).end()
        return
      }
      if (action.openAccounts === true) {
        await shell.openExternal('https://stream-companions.developeronly4g.workers.dev/?account=1')
        res.writeHead(204).end()
        return
      }
      if (action.resetCommunity === 'RESET' && syncDevice && syncDevice.url === publicPortal) {
        if (!pendingReset) {
          const file = join(app.getPath('userData'), 'community-reset.enc')
          const reset = { previous: syncDevice.token, token: randomBytes(32).toString('hex'), community: syncDevice.community }
          writeFileSync(file + '.tmp', safeStorage.encryptString(JSON.stringify(reset)))
          renameSync(file + '.tmp', file)
          pendingReset = reset
          stopSync?.()
          stopSync = undefined
          finishRanks = undefined
        }
        const result = await finishCommunityReset()
        res.writeHead(result ? 204 : 503).end()
        return
      }
      if (['twitch', 'kick'].includes(action.testBot)) {
        const platform = action.testBot
        if (Date.now() - (lastBotTest.get(platform) ?? 0) < 5000) { res.writeHead(429).end(); return }
        lastBotTest.set(platform, Date.now())
        const connected = platform === 'kick' ? kickConnected : twitchAllowed() && disconnectTwitch?.connected()
        if (!connected) {
          botTestStatus[platform] = 'offline'
        } else {
          const message = bot.language === 'es' ? 'Stream Companions: mensaje de prueba.' : 'Stream Companions: test message.'
          try {
            const sent = platform === 'kick' ? await sendKickMessage(botSignature(bot, message), true) :
              await disconnectTwitch.testChat(botSignature(bot, message))
            botTestStatus[platform] = sent || 'failed'
          } catch { botTestStatus[platform] = 'failed' }
        }
        res.writeHead(204).end()
        return
      }
      if (action.connectKick === true) {
        if (!syncDevice && twitchClientId) { res.writeHead(409).end(); return }
        const response = syncDevice ? await kickRequest('connect', {}) : await startKickRegistration(app.getPath('userData'))
        if (!response.ok) { res.writeHead(response.status).end(); return }
        const { url } = await response.json()
        const authorize = new URL(url)
        if (authorize.origin !== 'https://id.kick.com' || authorize.pathname !== '/oauth/authorize') { res.writeHead(502).end(); return }
        await shell.openExternal(authorize.href)
        res.writeHead(204).end()
        return
      }
      if (action.setup) {
        const { platform, clientId, webUrl } = action.setup
        if (!['demo', 'kick', 'twitch'].includes(platform) || typeof clientId !== 'string' ||
            (platform === 'twitch' && !/^[a-z0-9]{20,64}$/.test(clientId)) ||
            typeof webUrl !== 'string' || webUrl.length > 500 ||
            (webUrl && new URL(webUrl).protocol !== 'https:')) {
          res.writeHead(400).end()
          return
        }
        if (platform === 'twitch' && !syncDevice && kickRegistration?.expires > Date.now()) { res.writeHead(409).end(); return }
        writeFileSync(setupFile + '.tmp', JSON.stringify({ platform, clientId, webUrl }))
        renameSync(setupFile + '.tmp', setupFile)
        const changed = platform !== setup.platform || (platform === 'twitch' && clientId !== setup.clientId) || webUrl !== setup.webUrl
        const reconnect = changed || (action.connectTwitch === true && !twitchAuthorizationUrl &&
          !twitchStatus.startsWith('Twitch: conectado como '))
        if (!changed && action.connectTwitch === true && twitchAuthorizationUrl) {
          await shell.openExternal(twitchAuthorizationUrl)
        }
        setup = { platform, clientId, webUrl }
        setupComplete = true
        if (reconnect) res.once('finish', () => {
          app.relaunch()
          app.quit()
        })
        res.writeHead(204).end()
        return
      }
      if (typeof action.paused === 'boolean') {
        if (battleStarting) return res.writeHead(409).end()
        const publishSummary = !action.paused && game.isPaused()
        const elapsed = game.setPaused(action.paused)
        if (elapsed && battleDueAt) battleDueAt += elapsed
        if (elapsed && pendingChallengeStart) pendingChallengeStart.at += elapsed
        persistGame({ publishSummary })
        checkShopState()
        return res.writeHead(204).end()
      }
      let publishSummary = false
      if (typeof action.running === 'boolean') {
        if (action.running && battleStarting) return res.writeHead(409).end()
        publishSummary = action.running && game.config.running === false
        game.setRunning(action.running)
        battleRetryAt = 0
        if (!action.running) {
          clearInterval(battleTimer)
          void communityBattle?.lease?.release()
          clearInterval(sourcePreviewTimer)
          sourcePreview = undefined
          challengeOffer = undefined
          clearQueuedBattle()
          game.setBattleActive(false)
          if (game.challengePending()) finishChallenge(undefined, true)
          communityBattle = undefined
          battleBannerUntil = 0
        }
      }
      else if (action.queueLegendary) {
        if (game.queueLegendary(action.queueLegendary) === false) { res.writeHead(409).end(); return }
      }
      else if (action.demoMasterBall && !app.isPackaged && !twitchClientId && !syncDevice) {
        if (!game.grantDemoMasterBall(String(action.demoMasterBall))) { res.writeHead(404).end(); return }
      }
      else if (action.spawn) {
        if (game.config.running === false || game.trackerPending() || game.challengePending() || game.fateWheel() ||
            battleStarting || communityBattleActive()) { res.writeHead(409).end(); return }
        game.spawn(action.spawn)
      }
      else if (action.clearStatistics === true) game.clearStatistics()
      else if (['catch', 'rarity'].includes(action.speciesRules)) {
        if (game.config.running !== false) return res.writeHead(409).end()
        const name = action.speciesRules === 'catch' ? 'catch-rates' : 'encounter-rarities'
        if (action.reset === true) {
          game.setSpeciesRules(action.speciesRules, null)
          delete gameDataOverrides[name]
          gameDataRevision++
        }
        else {
          const selected = await dialog.showOpenDialog(mainWindow, {
            properties: ['openFile'], filters: [{ name: 'JSON', extensions: ['json'] }]
          })
          if (selected.canceled) { res.writeHead(204).end(); return }
          const [file] = selected.filePaths
          const bytes = await readFile(file)
          if (bytes.length > 256_000) throw new Error('Species rules exceed size limit')
          if (game.config.running !== false) return res.writeHead(409).end()
          applyConfigFile(name, parseConfig(name, bytes))
        }
      }
      else if (action.restoreGameDefaults === true || action.reloadGameData === true || configFiles.includes(action.balanceData) || action.learnsets === 'choose' || action.raidBosses === 'choose') {
        if (game.config.running !== false || simulating || battleStarting || communityBattleActive()) return res.writeHead(409).end()
        let report
        if (action.restoreGameDefaults === true) {
          const english = action.defaultsLanguage === 'en'
          const choice = await dialog.showMessageBox(mainWindow, {
            type: 'warning', defaultId: 0, cancelId: 0,
            buttons: english ? ['Cancel', 'Load defaults'] : ['Cancelar', 'Cargar predeterminados'],
            message: english ? 'Restore the JSON files bundled with this version?' : '¿Restaurar los JSON incluidos en esta versión?',
            detail: english ? 'Your current JSON files will be backed up in DATA. Changes will sync when you start the game.'
              : 'Los JSON actuales se respaldarán en DATA. Los cambios se sincronizarán al iniciar el juego.'
          })
          if (choice.response !== 1) { res.writeHead(204).end(); return }
          if (game.config.running !== false || simulating || battleStarting || communityBattleActive()) return res.writeHead(409).end()
          try { report = restoreBundledGameData() }
          catch (error) { report = { loaded: [], errors: [error.message] } }
        } else if (action.reloadGameData === true) report = reloadGameData()
        else {
          const name = action.learnsets === 'choose' ? 'learnsets' : action.raidBosses === 'choose' ? 'raid-bosses' : action.balanceData
          const selection = await dialog.showOpenDialog(mainWindow, { properties: ['openFile'], filters: [{ name: 'JSON', extensions: ['json'] }] })
          if (selection.canceled) { res.writeHead(204).end(); return }
          if (game.config.running !== false || simulating || battleStarting || communityBattleActive()) return res.writeHead(409).end()
          try {
            const data = parseConfig(name, await readFile(selection.filePaths[0]))
            if (game.config.running !== false) return res.writeHead(409).end()
            applyConfigFile(name, data)
            writeFileSync(join(app.getPath('userData'), name + '.json'), JSON.stringify(data))
            report = { loaded: [name + '.json'], errors: [] }
          } catch (error) { report = { loaded: [], errors: [name + '.json — ' + error.message] } }
        }
        persistGame()
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ ...report, pendingSync: Boolean(syncDevice && report.loaded.length) }))
        return
      }
      else if (action.capturePercentages) {
        if (game.config.running !== false) return res.writeHead(409).end()
        game.setCapturePercentages(action.capturePercentages)
      }
      else if (typeof action.holidaysEnabled === 'boolean') {
        if (!game.isPaused()) return res.writeHead(409).end()
        game.config.holidaysEnabled = action.holidaysEnabled
        clearTimeout(portalSeasonRetry)
        portalSeasonRetry = undefined
        schedulePortalSeason()
      }
      else if (action.shopPrices) {
        if (game.config.running !== false) return res.writeHead(409).end()
        game.setShopPrices(action.shopPrices, action.luckyBallSkin)
      }
      else if (action.config) {
        if (game.config.running !== false && (action.raidRewards !== undefined ||
            Object.keys(action.config).some(key => !liveLocalSettings.has(key)))) return res.writeHead(409).end()
        if (action.raidRewards !== undefined && !validRaidRewards(action.raidRewards)) return res.writeHead(400).end()
        if (Object.hasOwn(action.config, 'holidaysEnabled')) return res.writeHead(400).end()
        game.configure({ ...game.config, ...action.config })
        if (action.raidRewards !== undefined) game.setRaidRewards(action.raidRewards)
      }
      else if (twitchClientId) {
        res.writeHead(403).end()
        return
      } else game.chat(String(action.viewer || 'Demo').slice(0, 32), String(action.message || ''))
      persistGame({ publishSummary, publishPassive: action.running === false })
      const publication = checkShopState()
      if (typeof action.running === 'boolean') {
        if (action.running) await publication
        else if (!action.running && stopSync) await stopSync.flush()
      }
      res.writeHead(204).end()
      return
    }
    if (req.method === 'GET' && pathname === '/catalog') {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      res.end(JSON.stringify({ ...manifest, catalogVersion, species: manifest.species.map(item => {
        const id = Number(item.id)
        const legendary = Boolean(battleStats(id)?.[5])
        const specialTag = specialEncounterTag(id, legendary)
        return { ...item, legendary, specialTag, wildEligible: Boolean(specialTag) || isFirstStage(id) }
      }) }))
      return
    }
    if (req.method === 'GET' && sheets.has(pathname)) {
      const image = await readFile(join(spriteFolder, pathname.slice('/pmd/'.length)))
      res.writeHead(200, { 'Content-Type': pathname.endsWith('.webp') ? 'image/webp' : 'image/png', 'Cache-Control': 'public, max-age=3600' })
      res.end(image)
      return
    }
    if (req.method === 'GET' && (pathname === '/dev/battle-vfx.js' || hasLocalControl(req) && ['/dev/battle.js', '/dev/battle-ui.js', '/dev/national-stats.js', '/dev/battle.css'].includes(pathname))) {
      const content = await readFile(new URL('..' + pathname, import.meta.url))
      res.writeHead(200, { 'Content-Type': pathname.endsWith('.css') ? 'text/css' : 'text/javascript', 'X-Content-Type-Options': 'nosniff' })
      res.end(content)
      return
    }
    const route = routes.get(pathname)
    if (req.method !== 'GET' || !route) {
      res.writeHead(404).end()
      return
    }
    const file = await readFile(new URL('../ui/' + route[0], import.meta.url))
    res.writeHead(200, { 'Content-Type': route[1], 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' })
    res.end(file)
  } catch {
    res.writeHead(400).end()
  }
})

app.whenReady().then(async () => {
  const profile = app.getPath('userData')
  mkdirSync(profile, { recursive: true })
  try { setShinyCue(readFileSync(shinyCueFile())) } catch { /* use the built-in cue */ }
  try {
    if (statSync(fateCueFile()).size <= maxCueBytes) {
      const bytes = readFileSync(fateCueFile())
      if (cueType(bytes) === 'audio/mpeg') fateCue = bytes
    }
  } catch { /* wheel is silent before an MP3 has been selected */ }
  if (useInstalledUpdate(profile)) return
  if (app.isPackaged && process.platform === 'win32') {
    updateStatus = await checkForUpdate(app.getVersion(), kickAbort.signal)
    lastUpdateCheck = Date.now()
    mandatoryUpdate = updateStatus.status === 'available' && Boolean(updateStatus.archive)
  }
  setupFile = join(profile, 'startup.json')
  setup = {
    platform: twitchClientId ? 'twitch' : 'demo', clientId: twitchClientId || defaultClientId,
    webUrl: process.env.STREAM_COMPANIONS_WEB_URL || ''
  }
  try {
    setup = { ...setup, ...JSON.parse(readFileSync(setupFile, 'utf8')) }
    setupComplete = true
  } catch (error) {
    if (error.code !== 'ENOENT') console.warn('Could not read startup configuration')
  }
  botFile = join(profile, 'bot.json')
  try {
    bot = { ...(validateBot(JSON.parse(readFileSync(botFile, 'utf8'))) ?? defaultBot), nickname: '' }
  } catch (error) {
    if (error.code === 'ENOENT' && typeof setup.template === 'string' && setup.template !== botCopy.es.notice) {
      bot = { ...defaultBot, responses: { notice: setup.template } }
      writeFileSync(botFile, JSON.stringify(bot))
    }
  }
  delete setup.template
  twitchClientId = setup.platform === 'twitch' ? setup.clientId : undefined
  progress = openProgress(join(profile, setup.platform === 'demo' ? 'demo-progress.sqlite' : 'twitch-progress.sqlite'), {
    passiveWindowMs: setup.platform === 'demo' ? 0 : 10 * 60_000
  })
  const catalog = manifest.species.map(item => ({ id: Number(item.id), name: item.name, shiny: !item.normal || Boolean(item.shiny),
    legendary: Boolean(battleStats(Number(item.id))?.[5]) }))
  if(app.isPackaged)ornamentStore=collectionStore(profile)
  if(ornamentStore){
    await ornamentStore.restore()
    void ornamentStore.refresh()
  }
  const savedProgress = progress.load()
  const savedGameConfig = savedProgress?.config
  if (savedGameConfig && !savedGameConfig.eventDefaultsMigrated) {
    // Replace the previous defaults once. Keep settings that differ from them.
    if (savedGameConfig.interval === 30) savedGameConfig.interval = 10
    if (savedGameConfig.raidDuration === 30) savedGameConfig.raidDuration = 60
    if (savedGameConfig.summonMoneyPerMinute === 50) savedGameConfig.summonMoneyPerMinute = 200
    if (savedGameConfig.battleMoneyPerWin === 0) savedGameConfig.battleMoneyPerWin = 5000
  }
  for (const [id, at] of (savedProgress?.kickChatReceipts ?? []).slice(-1000)) {
    if (typeof id === 'string' && Number.isFinite(at)) kickChatReceipts.set(id, at)
  }
  activityLog.push(...(savedProgress?.activityLog ?? []).slice(-100))
  kickCursor = savedProgress?.kickCursor ?? 0
  lastTeamWinner = savedProgress?.lastTeamWinner
  duelStreak = savedProgress?.duelStreak
  diagnosticsFile = join(profile, 'game-diagnostics.jsonl')
  analytics = openAnalytics(join(profile, 'game-analytics.jsonl'))
  logDiagnostic('app_started', { version: app.getVersion() })
  game = createGame({ trainerEnabled: app.isPackaged && JSON.parse(readFileSync(join(app.getAppPath(), 'package.json'), 'utf8')).scBigUpdate === true,
    catalog, progress: savedProgress, allowFateWheel: false, streamStarters: setup.platform !== 'demo',
    onAnalytics(event, { viewerId, ...fields }) {
      const player = viewerId && createHash('sha256').update(analyticsSalt).update(viewerId).digest('hex').slice(0, 16)
      analytics.record(event, { ...fields, ...(player ? { player } : {}) })
    },
    summonBonus: id => duelStreak?.id === id ? duelStreak.count / 400 : 0,
    onWildChanged() {
      chatClock.encounter(Boolean(game?.encounterId()))
      checkShopState()
    },
    onFateStart() {
      if (fateCue && mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('fate-start-cue')
    },
    onFateResolved(viewers) {
      queueMicrotask(() => persistGame({ urgentViewers: new Set(viewers) }))
    },
    onEncounter(cry) {
      if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('encounter-cry', cry)
    },
    onSummonChange(change) { logDiagnostic('summon_change', { change }) },
    onEvolution(viewer, forms) {
      for (const pokemon of forms) {
        const command = pokemon.endsWith(' ✦') ? '!summonshiny ' + pokemon.slice(0, -2) : '!summon ' + pokemon
        const message = bot.language === 'en' ? 'You unlocked ' + pokemon + '. Summon it with ' + command :
          'Desbloqueaste a ' + pokemon + '. Invócalo con ' + command
        announceInLiveChats(botSignature(bot, (viewer ? '@' + viewer + ' · ' : '') + message))
      }
    } })
  const balanceMigration = join(profile, 'balance-defaults-1.3.json')
  let bootConfig
  if (app.isPackaged) {
    // Keep legacy JSON intact on disk. Only non-combat community settings can override defaults.
    bootConfig = reloadGameData(true)
  } else if (statSync(balanceMigration, { throwIfNoEntry: false })?.isFile()) {
    try { refreshStockCombatJson(profile) }
    catch (error) { console.warn('Stock combat JSON refresh:', error.message) }
    bootConfig = reloadGameData(true)
  }
  else {
    try {
      bootConfig = restoreBundledGameData()
      if (!bootConfig.errors.length) writeFileSync(balanceMigration, JSON.stringify({
        version: app.getVersion(), backupPath: bootConfig.backupPath
      }), { flag: 'wx' })
    } catch (error) {
      bootConfig = { errors: ['Balance defaults: ' + error.message] }
    }
  }
  for (const error of bootConfig.errors) console.warn(error)
  const summonHandoff = join(profile, 'restore-summons-once.json')
  try {
    const handoff = JSON.parse(readFileSync(summonHandoff, 'utf8'))
    if (handoff.version === app.getVersion() && handoff.platform === setup.platform) {
      rmSync(summonHandoff)
      logDiagnostic('summons_restored', { count: game.restoreSummons(handoff.summons) })
    }
  } catch (error) {
    if (error.code !== 'ENOENT') console.warn('Could not restore active summons:', error.message)
  }
  if (mandatoryUpdate) game.setPaused(true)
  else if (savedProgress) persistGame()
  else game.setRunning(false)
  if (setup.platform !== 'demo' && safeStorage.isEncryptionAvailable()) {
    const file = join(profile, 'cloud-device.enc')
    try {
      syncDevice = JSON.parse(safeStorage.decryptString(readFileSync(file)))
    } catch (error) {
      if (error.code !== 'ENOENT') syncStatus = 'No se pudo recuperar la vinculación'
    }
    let settings
    try {
      settings = JSON.parse(readFileSync(join(profile, 'cloud-pairing.json'), 'utf8'))
    } catch (error) {
      if (error.code !== 'ENOENT') syncStatus = 'Configuración de vinculación inválida'
    }
    const { community, url } = settings ?? {}
    if (!syncDevice && community && url) {
      syncDevice = { community, url, token: randomBytes(32).toString('hex') }
      writeFileSync(file + '.tmp', safeStorage.encryptString(JSON.stringify(syncDevice)))
      renameSync(file + '.tmp', file)
    }
    if (syncDevice && community === syncDevice.community) {
      const fingerprint = createHash('sha256').update(syncDevice.token).digest('hex')
      writeFileSync(join(profile, 'cloud-device.fingerprint'), fingerprint)
    }
  }
  if (!mandatoryUpdate && !syncDevice && !twitchClientId && safeStorage.isEncryptionAvailable()) {
    try {
      kickRegistration = JSON.parse(safeStorage.decryptString(readFileSync(join(profile, 'kick-registration.enc'))))
      if (/^[0-9a-f]{64}$/.test(kickRegistration?.token ?? '')) {
        stopKickPairing = watchPairing('kick', kickRegistration.token, kickRegistration.expires, () => checkKickRegistration(profile))
      }
    } catch { /* the app may never have started Kick setup */ }
  }
  if (syncDevice?.url === publicPortal && safeStorage.isEncryptionAvailable()) {
    try {
      const reset = JSON.parse(safeStorage.decryptString(readFileSync(join(profile, 'community-reset.enc'))))
      if (reset.community === syncDevice.community && /^[0-9a-f]{64}$/.test(reset.previous) && /^[0-9a-f]{64}$/.test(reset.token)) pendingReset = reset
    } catch { /* no pending reset */ }
  }
  if (!mandatoryUpdate && syncDevice && !pendingReset) ensureCloudSync()
  if (!mandatoryUpdate && twitchClientId) {
    twitchStatus = 'Twitch: esperando autorización…'
    const sessionFile = join(profile, 'twitch-session.enc')
    let savedToken
    if (safeStorage.isEncryptionAvailable()) {
      try {
        const session = JSON.parse(safeStorage.decryptString(readFileSync(sessionFile)))
        if (session.clientId === twitchClientId) savedToken = session.token
      } catch (error) {
        if (error.code !== 'ENOENT') console.warn('Could not restore Twitch session')
      }
    }
    disconnectTwitch = connectTwitch({
      savedToken,
      saveToken(token) {
        if (!safeStorage.isEncryptionAvailable()) return
        const encrypted = safeStorage.encryptString(JSON.stringify({ clientId: twitchClientId, token }))
        writeFileSync(sessionFile + '.tmp', encrypted)
        renameSync(sessionFile + '.tmp', sessionFile)
      },
      clientId: twitchClientId,
      webUrl: publicCommunityLink,
      onAuthorized(identity, token) {
        pairNewCommunity(profile, identity, token).catch(() => {
          if (!kickAbort.signal.aborted) syncStatus = 'No se pudo vincular la comunidad'
        })
      },
      getBot: () => bot,
      isRunning: () => twitchAllowed() && isLive('twitch') && game.config.running !== false,
      allowOwner: true,
      onChat: (name, message) => rememberChat('twitch', name, message),
      onBotMessage: publishPortalMessage,
      botOnly: true,
      onReplyStatus: reportChatReply('twitch'),
      async sendReply(_broadcaster, message) {
        if (!syncDevice || syncDevice.url !== publicPortal) return false
        if (shopSocket?.protocol === 'sc-wake-v3')
          return (await botSocket.send(shopSocket,['twitch'],message))?.twitch === 'bot'
        return deviceRequest('/api/twitch/bot-reply', { message: message.slice(0, 500) })
          .then(response => response.ok, () => false)
      },
      announceCode(url, code) {
        twitchAuthorizationUrl = url
        twitchStatus = 'Twitch: código ' + code
        shell.openExternal(url).catch(() => {})
      },
      onStatus(status) {
        twitchStatus = status
        twitchAuthorizationUrl = undefined
        if (syncDevice && status === 'Twitch: conectado como ' + syncDevice.community) ensureCloudSync()
      },
      onLive(channel) {
        if (channel && twitchAllowed()) liveChannels.set('twitch', { ...channel, provider: 'twitch' })
        else liveChannels.delete('twitch')
        void refreshLiveChannels()
      },
      async command(viewer, displayName, message) {
        if (!twitchAllowed()) return
        if (syncDevice && normalizeCommand(message) === '!poke join' && isLive('twitch')) {
          const url = new URL('/api/identity-link', syncDevice.url)
          url.searchParams.set('viewer', viewer)
          try {
            const response = await fetch(url, { headers: { Authorization: 'Bearer ' + syncDevice.token }, redirect: 'error',
              signal: AbortSignal.any([kickAbort.signal, AbortSignal.timeout(1500)]) })
            if (response.ok) {
              const { kickId } = await response.json()
              if (/^kick:\d{1,24}$/.test(kickId ?? '')) mergeLinkedViewers(kickId, viewer)
            }
          } catch { /* The local Twitch profile remains available during a sync outage. */ }
        }
        return chatAction(viewer, displayName, message, 'twitch')
      }
    })
  }
  if (disconnectTwitch || syncDevice) {
    const notices = createEncounterNotices(message => announceInLiveChats(botSignature(bot, message)))
    noticeTimer = setInterval(() => {
      expireChallengeOffer()
      if (game.config.running === false) return
      startDueChallenge()
      tickBattleSchedule()
      const wild = game.overlay('encounter').encounter
      if (wild && wild.id !== lastWild) {
        lastWild = wild.id
        const pokemon = wild.name + (wild.shiny ? ' ✦' : '')
        const difficulty = game.encounterDifficulty(wild.name, bot.language)
        remember(activityLog, { name: pokemon, message: wild.specialTag ? 'Ultra-rare encounter' : 'Wild encounter', result: difficulty })
        const encounterReply = formatBotReply(bot, 'wildAppeared', { pokemon, difficulty, chance: difficulty })
        const specialPrefix = wild.specialTag ? (bot.language === 'en' ? 'Ultra-rare encounter · ' : 'Aparición ultrarrara · ') : ''
        const message = botSignature(bot, encounterReply && specialPrefix + encounterReply)
        if (message) announceInLiveChats(message)
      }
      notices(game.schedule(), botResponse(bot, 'notice'), bot.language).catch(error => {
        console.warn('Could not send encounter notice:', error.message)
      })
    }, 1000)
  }
  if (!mandatoryUpdate) {
    void loadTikTokChannel()
    checkpoint = setInterval(persistGame, 5_000)
  }
  const probeChannel = app.commandLine.getSwitchValue('sc-kick-chat-test')
  if (/^[a-z0-9_-]{1,50}$/i.test(probeChannel)) {
    openKickChatProbe(probeChannel, join(app.getPath('userData'), 'kick-chat-probe.jsonl'))
      .catch(error => console.warn('Kick chat probe unavailable:', error.message))
  }
  if (pendingReset) scheduleShop(0)
  kickAbort.signal.addEventListener('abort', () => clearTimeout(shopConnectTimer), { once: true })
  server.once('error', error => {
    console.error(error.code === 'EADDRINUSE' ? 'El puerto ' + localPort + ' está ocupado. Cierra la otra instancia de Stream Companions.' : error.message)
    app.quit()
  })
  server.listen(localPort, '127.0.0.1', async () => {
    try {
      await session.defaultSession.cookies.set({ url: localOrigin, name: 'sc_local_control', value: controlToken, httpOnly: true, sameSite: 'strict' })
    } catch (error) {
      console.error('No se pudo iniciar el panel local:', error.message)
      app.quit()
      return
    }
    if (kickAbort.signal.aborted) return
    mainWindow = new BrowserWindow({ width: 1040, height: 780, webPreferences: {
      sandbox: true, preload: fileURLToPath(new URL('./audio-preload.cjs', import.meta.url))
    } })
    mainWindow.removeMenu()
    mainWindow.webContents.on('will-navigate', (event, url) => {
      if (new URL(url).origin !== localOrigin) event.preventDefault()
    })
    mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    mainWindow.on('closed', () => { mainWindow = undefined })
    try { activateInstalledUpdate(profile) } catch { /* current build still runs */ }
    mainWindow.loadURL(localOrigin)
    if (mandatoryUpdate) void installAvailableUpdate(relaunch => relaunch())
    else if (!app.isPackaged) refreshUpdateStatus()
  })
})
app.on('before-quit', event => {
  if (finishRanks?.(event, app)) return
  analytics?.flush()
  clearInterval(sourcePreviewTimer)
  clearInterval(battleTimer)
  void communityBattle?.lease?.release()
  kickAbort.abort()
  stopTikTokPairing?.()
  stopTikTok?.()
  stopKickPairing?.()
  clearTimeout(kickTimer)
  kickDirectWindow?.close()
  clearTimeout(chatDiagnosticTimer)
  clearTimeout(shopTimer)
  clearTimeout(liveStatusRetry)
  shopSocket?.close()
  disconnectTwitch?.()
  stopSync?.()
  clearInterval(checkpoint)
  clearInterval(noticeTimer)
  for (const client of rewardSourceClients) client.end()
  server.close()
  server.closeAllConnections()
  if (progress) {
    try { if (!mandatoryUpdate) persistGame() } catch (error) { console.error('No se pudo guardar el progreso al cerrar:', error.message) }
    finally { progress.close() }
  }
})
app.on('window-all-closed', () => app.quit())
