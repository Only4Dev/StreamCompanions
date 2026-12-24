import {hiddenSpecies,selectedVariant,slotVariant} from '../ui/variant-data.js'
import {gymCount,routes as gymRoutes} from '../ui/gym-routes.js'
import { catchesPerTP, rewardActivity, randomLetter, collectLetter, applyTrainerOrder, trainerState, trainerCard, trainerSummary, milestone, mergeTrainer, trackCapture, advance, regionEnds, upgradeTiers } from '../ui/trainer.js'
import { encounterRarities, normalizeSpeciesRules, rarityFor, specialRarities } from '../ui/species-rules.js'
import { decodeAllocation, validTraining, normalizeTraining, trainingRules, trainingKey } from '../ui/training.js'
import { regionalSpecies } from '../ui/regional-species.js'
import { abilitiesFor, activeAbility } from '../ui/abilities.js'
import { normalizeCommand } from './commands.js'
import { evolutionChildren, evolutionParent, familyDnaCount, familyRoot, isFirstStage, maxDnaBoosters, nextEvolutionLevel, previousFamilyRoot, sharesRegionalBase } from '../ui/evolution.js'
import { defaultSummonXpPerSecond, level, maxLevel, maxXp, xpAtLevel } from '../ui/levels.js'
import { captureCategories, catchChance, catchChanceAfterMisses, catchDifficulty, normalizeCapturePercentages, shinyCaptureGoal, specialEncounterTag } from '../ui/capture-rates.js'
import { heldItems } from '../ui/held-items.js'
import { canCraftMega, materialIds, megaBracelet, megaRecipes, rawMegaStone } from '../ui/megas.js'
import { eggPool, eggProbabilities, eggRarities, eggShinyOdds, nextEggPity, parseEggPool } from '../ui/egg-rules.js'
import { normalizeShopPrices, shopItems, validShopPrice, validShopQuantity } from '../ui/shop.js'
import { nextMisses, roll } from '../ui/lucky-ball.js'
import { ancestralFragmentCost, tmCost } from '../ui/tm.js'

export const creatures = ['Brasa', 'Musgo', 'Gota']

export { catchChance }
const minimumWildMinutes = 10
export const raidMegaStoneChance = { easy: 5, medium: 12, hard: 20, expert: 20 }
export const isRaidMegaStone = reward => reward?.kind === 'material' && reward.item === rawMegaStone
export const validRaidRewards = rewards => Array.isArray(rewards) && rewards.length <= 10 &&
  rewards.every(reward => reward && typeof reward === 'object') && rewards.every(({kind, item, amount, chance = 100}) =>
    Number.isFinite(chance) && chance >= 0 && chance <= 100 &&
    ['money', 'candy', 'tracker', 'balls', 'held', 'dust', 'material'].includes(kind) &&
    Number.isSafeInteger(amount) && amount >= 1 && amount <= (kind === 'money' ? 1_000_000 : 999) &&
    (kind !== 'balls' || ['normal', 'great', 'ultra', 'master'].includes(item)) &&
    (kind !== 'held' || Object.hasOwn(heldItems, item) && amount === 1) &&
    (kind !== 'material' || materialIds.has(item)))

const wheelCounters = { money: 'pokeDollars', candy: 'rareCandies', vitamins: 'vitamins', tm: 'tmDisks' }
const wheelColors = ['#a43861', '#6749aa', '#a56524', '#167a72', '#416ab2']
function normalizeWheelOutcomes(rows) {
  if (!Array.isArray(rows) || rows.length > 24) return null
  let weight = 0
  const clean = []
  for (const row of rows) {
    if (!row || !['give', 'take'].includes(row.action) || !Number.isSafeInteger(row.amount) ||
        row.amount < 1 || row.amount > 1_000_000 || !Number.isFinite(row.weight) ||
        row.weight <= 0 || row.weight > 100 || Math.abs(row.weight * 100 - Math.round(row.weight * 100)) > 1e-8) return null
    if (row.action === 'take' ? !['money', 'candy'].includes(row.item) :
        !Object.hasOwn(wheelCounters, row.item) && !materialIds.has(row.item)) return null
    clean.push({ action: row.action, item: row.item, amount: row.amount, weight: row.weight })
    weight += Math.round(row.weight * 100)
  }
  return !clean.length || weight === 10_000 ? clean : null
}
export function createGame({ trainerEnabled = false, now = Date.now, random = Math.random, streamStarters = false, allowFateWheel = true, progress, summonBonus = () => 0, onEvolution = () => {}, onSummonChange = () => {}, onEncounter = () => {}, onWildChanged = () => {}, onFateStart = () => {}, onFateResolved = () => {}, onAnalytics = () => {}, catalog = creatures.map(name => ({ name, shiny: true })) } = {}) {
  const species = catalog.map(item => item.name)
  const starterSpecies = catalog.filter(item => item.id && !item.legendary && !evolutionParent(item.id) && [1,4,7,152,155,158,252,255,258,387,390,393,495,498,501,650,653,656,722,725,728,810,813,816,906,909,912].includes(item.id))
  const shinySpecies = new Set(catalog.filter(item => item.shiny).map(item => item.name))
  const byName = new Map(catalog.map(item => [item.name, item]))
  const byId = new Map(catalog.filter(item => item.id).map(item => [item.id, item]))
  let catchOverrides = normalizeSpeciesRules('catch', progress?.catchOverrides)
  let rarityOverrides = normalizeSpeciesRules('rarity', progress?.rarityOverrides)
  let specialSpecies, wildSpecies, wildWeight
  const specialTags = new Map(catalog.map(item => [item.name, specialEncounterTag(item.id, item.legendary)]))
  const rarityOf = item => rarityFor(item?.id, item?.legendary, rarityOverrides)
  function updateEncounterPools() {
    specialSpecies = catalog.filter(item => specialRarities.has(rarityOf(item))).map(item => item.name)
    const weights = rarityOverrides?.weights ?? encounterRarities.weights
    wildWeight = 0
    wildSpecies = catalog.filter(item => !specialRarities.has(rarityOf(item)) && isFirstStage(item.id))
      .map(item => ({ name: item.name, upper: (wildWeight += weights[rarityOf(item)]) }))
  }
  updateEncounterPools()
  const trackers = catalog.filter(item => specialTags.get(item.name) === 'legendary')
  let eggChoices, eggWeights
  function updateEggPool(input, custom = false) {
    const rules = parseEggPool(input)
    const choices = ['legendary', ...eggRarities.slice(0, -1)].map(rarity => ({ rarity, weight: rules.weights[rarity],
      pool: catalog.filter(item => rules.tierFor(item.id) === rarity) }))
      .filter(choice => choice.pool.length && choice.weight > 0)
    if (custom && !choices.length) throw new Error('No eligible Pokémon in egg tiers')
    eggChoices = choices
    eggWeights = Object.fromEntries(eggRarities.map(rarity => [rarity, choices.find(choice => choice.rarity === rarity)?.weight ?? 0]))
  }
  updateEggPool(eggPool)
  const recentCaptures = []
  let captureSequence = 0
  const initialMetrics = () => ({ wins: 0, losses: 0, summonSeconds: 0 })
  const viewers = new Map(Object.entries(progress?.viewers ?? {}).map(([id, viewer]) =>
    [id, { ...viewer, metrics: { ...initialMetrics(), ...viewer.metrics }, active: null }]))
  function reward(v,key,n=1){
    if(trainerEnabled && v)advance(v,key,n,now())
  }
  const hisuiForms=new Set(regionalSpecies.filter(form=>form.region==='hisui').map(form=>form.id))
  function collectionGoals(v,history=false){
    if(!trainerEnabled || !v)return
    const ids=new Set(),regions=regionEnds.map(()=>0)
    let trained=0,sparkles=0
    for(const [name,xp] of Object.entries(v.collection??{})){
      const species=byName.get(name.replace(/ ✦$/,''))
      if(name.endsWith(' ✦'))sparkles++
      if(level(xp)===maxLevel)trained++
      const id=Number(species?.id)
      if(!id||ids.has(id))continue
      ids.add(id)
      const region=hisuiForms.has(id)?8:regionEnds.findIndex(end=>id<=end)
      if(region>=0)regions[region]++
    }
    const uniqueItems=new Set(v.heldItems??[])
    const stones=[...uniqueItems].filter(id=>Object.hasOwn(megaRecipes,id)).length
    const facts={dex:ids.size,sparkles,trained,items:uniqueItems.size,crafts:stones}
    regions.forEach((n,i)=>{if(n)facts['region'+i]=n})
    for(const [key,value] of Object.entries(facts)){
      const delta=value-(v.trainer?.[key]??0)
      if(delta<=0)continue
      if(history)(v.trainer??=trainerState({v:1,tiers:10}))[key]=value
      else reward(v,key,delta)
    }
  }
  const chained = new Set()
  for (const [id,viewer] of viewers) {
    if(viewer.heldItems?.includes('exp-share')){
      viewer.expShare=true
      viewer.heldItems=viewer.heldItems.filter(k=>k!=='exp-share')
    }
    if(trainerEnabled)for(const s of hiddenSpecies){
      if(viewer.trainer?.hidden?.includes(s.id))viewer.collection[s.name]??=0
    }
    const legacy=trainerEnabled&&!viewer.trainer
    collectionGoals(viewer,true)
    if(trainerEnabled){
      const t=viewer.trainer??=trainerState({v:1,tiers:10})
      t.catalog=2
      if(legacy){
        // The old shiny counters were capped. Credit the larger lower bound once.
        const recorded=Object.values(viewer.shinyCaptures??{}).reduce((sum,n)=>sum+(Number.isSafeInteger(n)&&n>0?Math.min(n,shinyCaptureGoal):0),0)
        const total=Math.max(t.dex??0,recorded)
        if(total){
          t.captures=t.legacyCatches=total
          t.activityTP=Math.floor(total/catchesPerTP)
          t.tpCycle=total%catchesPerTP
        }
      }
    }
    if(trainerEnabled&&!viewer.trainer&&Object.keys(viewer.collection??{}).some(n=>/^Unown( ✦)?$/.test(n)))collectLetter(viewer,'A',now())
    if (!viewer.trainer) continue
    viewer.trainer = trainerState(viewer.trainer)
    if(trainerEnabled){
      upgradeTiers(viewer)
      if(!viewer.trainer?.letters&&Object.keys(viewer.collection??{}).some(n=>/^Unown( ✦)?$/.test(n)))collectLetter(viewer,'A',now())
    }
    if (viewer.trainer?.chain) chained.add(id)
  }
  function settleChains() {
    if (!encounter?.natural) return
    for (const id of chained) {
      const v = viewers.get(id)
      if (v?.caughtEncounter === encounter.id) continue
      if (v?.trainer) v.trainer.chain = 0
      chained.delete(id)
    }
  }
  const shopReceipts = new Map(Object.entries(progress?.shopReceipts ?? {}))
  const viewerGenerations = new Map(Object.entries(progress?.viewerGenerations ?? {}))
  const erasedViewers = new Set(progress?.erasedViewers ?? [])
  for (const id of erasedViewers) viewers.delete(id)
  let layer = 0
  const savedConfig = { ...progress?.config }
  delete savedConfig.teamBattles
  delete savedConfig.duplicateMode
  delete savedConfig.duplicateXpPercent
  delete savedConfig.duplicateXp
  const config = { interval: 10, duration: 3, catchGraceSeconds: 10, legendaryChancePercent: .01, shiny: 128, nameLimit: 50, showPokemonName: true, showViewerName: true, showOrnaments: true, showScenes: true, visibleLimit: 100, spriteScale: 100, wildEnabled: true, raidEnabled: (savedConfig.raidChance ?? 0) > 0, raidChance: 0, raidDuration: 60, raidSizePercent: 400, raidCatch: false, raidRewards: [{ kind: 'money', amount: 2500 }, { kind: 'candy', amount: 1 }], teamBattles: true, ...savedConfig }
  config.eventDefaultsMigrated = true
  if (!savedConfig.summonXpTuned && config.summonXpPerSecond === 1) config.summonXpPerSecond = defaultSummonXpPerSecond
  config.summonXpPerSecond ??= defaultSummonXpPerSecond
  delete config.battleXpPerOpponent
  config.battleXpPercentPerWin = Number.isFinite(config.battleXpPercentPerWin) &&
    config.battleXpPercentPerWin >= 0 && config.battleXpPercentPerWin <= 100 ? config.battleXpPercentPerWin : 25
  config.battleMoneyPerWin ??= 5000
  config.summonMoneyPerMinute ??= 200
  if (savedConfig.raidEveryRoyales === undefined) {
    config.battleEveryEncounters = 3
    config.raidEveryRoyales = 3
    config.battleEnabled = 1
    config.raidEnabled = true
  }
  delete config.raidChance
  config.battleEveryEncounters ??= 3
  config.battleEnabled ??= 0
  let cycleWilds = 0
  let cycleRoyales = 0
  let wheelDue = false
  let pausedAt = null
  config.wheelOutcomes = normalizeWheelOutcomes(config.wheelOutcomes) ?? []
  config.wheelEnabled = allowFateWheel && config.wheelEnabled === true && config.wheelOutcomes.length > 0
  const nextCycleEvent = () => {
    if (wheelDue && config.wheelEnabled) return 'wheel'
    if (!config.battleEnabled || !config.battleEveryEncounters) return null
    if (config.raidEnabled && config.raidEveryRoyales && cycleRoyales >= config.raidEveryRoyales) return 'raid'
    return cycleWilds >= config.battleEveryEncounters ? 'royale' : null
  }
  config.battleHpMultiplier ??= 1
  config.raidBossOpacity ??= 80
  if (!Number.isSafeInteger(config.raidDuration) || config.raidDuration < 1 || config.raidDuration > 3600) config.raidDuration = 60
  config.raidDamageMultiplier ??= 3
  config.raidBossBaseHpMultiplier ??= 1
  config.raidHpPerViewer ??= 1.25
  config.encounterCryEnabled ??= true
  config.encounterCryVolume ??= 55
  config.ultimateChargePercent ??= 100
  delete config.battleFocusSpread
  config.teamBattleFormat = config.teamBattleFormat === 'duels' ? 'duels' : 'royale'
  config.capturePercentages = normalizeCapturePercentages(config.capturePercentages) ??
    Object.fromEntries(captureCategories.map(({ id, defaults }) => [id, [...defaults]]))
  config.holidaysEnabled = config.holidaysEnabled !== false
  config.luckyBallSkin = config.luckyBallSkin === 'classic' ? 'classic' : 'cyan-dragon'
  config.shopPrices = normalizeShopPrices(config.shopPrices ?? {}) ?? normalizeShopPrices({})
  // The previous DEV build sold Exp. Share as a regular held item.
  if(config.shopPrices['exp-share']===5000)config.shopPrices['exp-share']=shopItems['exp-share'].price
  config.raidTmChance ??= .5
  config.raidRewards = (Array.isArray(config.raidRewards) ? config.raidRewards : []).filter(reward => !isRaidMegaStone(reward))
  if (!Number.isSafeInteger(config.interval) || config.interval < 1 || config.interval > 1440) config.interval = 30
  config.interval = Math.max(config.interval, minimumWildMinutes)
  if (!Number.isSafeInteger(config.duration) || config.duration < 1 || config.duration > 1440) config.duration = 3
  let encounter = null
  const missedThrows = new Map()
  let wildPaused = false
  let battleActive = false
  let challenge
  let forceShiny = progress?.forceShiny === true
  for (const id of progress?.challengeEscrow?.ids ?? []) {
    const viewer = viewers.get(id)
    if (viewer) viewer.pokeDollars = (viewer.pokeDollars ?? 0) + progress.challengeEscrow.stake
  }
  const interruptedHost = viewers.get(progress?.challengeEscrow?.ids?.[0])
  if (interruptedHost) interruptedHost.challengeTickets = (interruptedHost.challengeTickets ?? 0) + 1
  let fate
  const fateOptions = [
    { id: 'levels', text: '−20 niveles a todos', weight: 25, color: '#a43861' },
    { id: 'egg', text: 'Huevo para todos', weight: 50, color: '#6749aa' },
    { id: 'money', text: '50 000 Pokédólares para todos', weight: 15, color: '#a56524' },
    { id: 'shiny', text: 'Próxima aparición shiny', weight: 10, color: '#167a72' }
  ]
  let encounterCount = 0
  let savedEncounters = progress?.statistics?.encounters ?? 0
  let savedCaptures = progress?.statistics?.captures ?? 0
  let encounterBaseline = 0
  let captureBaseline = 0
  const statistics = () => ({ encounters: savedEncounters + encounterCount - encounterBaseline,
    captures: savedCaptures + captureSequence - captureBaseline })
  let wildPity=trainerEnabled && Number.isSafeInteger(progress?.wildPity)?Math.max(0,Math.min(59,progress.wildPity)):0
  let nextLegendary = specialSpecies.includes(progress?.nextLegendary) ? progress.nextLegendary : undefined
  let trackerAt = nextLegendary && Number.isSafeInteger(progress?.trackerAt) ? progress.trackerAt : undefined
  let nextAt = trackerAt ?? now() + config.interval * 60_000
  let lastWildAt = Number.isSafeInteger(progress?.lastWildAt) ? Math.min(progress.lastWildAt, now()) : undefined
  const automaticWildAt = () => Math.max(nextAt, (lastWildAt ?? -Infinity) + minimumWildMinutes * 60_000)
  let notice = ''

  const families = new Map()
  for (const item of byId.values()) {
    const root = familyRoot(item.id)
    if (!families.has(root)) families.set(root, [])
    families.get(root).push(item)
  }

  const regionalBase = new Map(regionalSpecies.map(form => [form.id, form.baseId]))
  const shinyRoot = id => familyRoot(regionalBase.get(id) ?? id)
  const shinyLines = Map.groupBy(catalog.filter(entry => entry.id), entry => shinyRoot(entry.id))
  function syncShinyUnlocks(viewer, root) {
    if (!viewer.shinyFamilies?.includes(root)) return
    for (const entry of shinyLines.get(root) ?? []) {
      const { name } = entry
      if (!entry.shiny || !Object.hasOwn(viewer.collection, name)) continue
      const variant = name + ' ✦'
      if (Object.hasOwn(viewer.collection, variant)) continue
      viewer.collection[variant] = viewer.collection[name]
      ;(viewer.dexAcquired ??= {})[variant] = now()
    }
  }

  function shareFamily(viewer, key, xp, announce = true) {
    const shiny = key.endsWith(' ✦')
    const suffix = shiny ? ' ✦' : ''
    const entry = byName.get(key.replace(/ ✦$/, ''))
    const reachedCap=xp>=maxXp && viewer.collection[key]<maxXp
    const members = entry?.id ? families.get(familyRoot(entry.id)) : null
    if (!members) {
      viewer.collection[key] = xp
      if(reachedCap)collectionGoals(viewer)
      return
    }
    const unlocked = new Set(members.filter(item => Object.hasOwn(viewer.collection, item.name + suffix)).map(item => item.id))
    const rank = level(xp)
    for (const id of unlocked) {
      let parent = evolutionParent(id)
      while (parent && rank >= nextEvolutionLevel(parent)) {
        if (byId.has(parent) && (!shiny || byId.get(parent).shiny)) unlocked.add(parent)
        parent = evolutionParent(parent)
      }
    }
    const visited = new Set(unlocked)
    const queue = [...unlocked]
    for (let i = 0; i < queue.length; i++) {
      const id = queue[i]
      if (!(rank >= nextEvolutionLevel(id))) continue
      for (const target of evolutionChildren(id)) {
        const item = byId.get(target)
        if (visited.has(target)) continue
        visited.add(target)
        // Allow later shiny forms to unlock even when an intermediate shiny is unavailable.
        queue.push(target)
        if (item && (!shiny || item.shiny)) unlocked.add(target)
      }
    }
    const newForms = []
    for (const member of members) {
      if (!unlocked.has(member.id)) continue
      const form = member.name + suffix
      if (!Object.hasOwn(viewer.collection, form)) {
        newForms.push(form)
        if (announce) (viewer.dexAcquired ??= {})[form] = now()
      }
      viewer.collection[form] = xp
    }
    if (!shiny) syncShinyUnlocks(viewer, shinyRoot(entry.id))
    if (announce && (newForms.length || reachedCap))collectionGoals(viewer)
    if (!announce || !newForms.length) return
    if (viewer.active?.key === key) {
      const next = newForms.filter(form => {
        const id = byName.get(form.replace(/ ✦$/, ''))?.id
        return !sharesRegionalBase(id) && evolutionParent(id) === entry.id
      })
      if (next.length === 1) {
        const [target] = next
        viewer.active.key = target
        viewer.active.evolvedAt = now()
        onSummonChange({ event: 'evolved', from: key, species: target, layer: viewer.active.layer })
      }
    }
    onEvolution(viewer.displayName, newForms)
  }

  function familyXp(viewer, key) {
    const item = byName.get(key.replace(/ ✦$/, ''))
    if (!item?.id) return viewer.collection[key] ?? 0
    const suffix = key.endsWith(' ✦') ? ' ✦' : ''
    return Math.max(0, ...families.get(familyRoot(item.id)).map(member => viewer.collection[member.name + suffix] ?? 0))
  }

  function dnaKeys(viewer, key) {
    const name = key.replace(/ ✦$/, '')
    const id = byName.get(name)?.id
    const names = id ? families.get(familyRoot(id)).map(member => member.name) : [name]
    return names.flatMap(name => [name, name + ' ✦'])
      .filter(name => Object.hasOwn(viewer.collection, name)).sort()
  }

  const mergedFamilies = [...families].map(([root, members]) =>
    [root, Map.groupBy(members, member => previousFamilyRoot(member.id))]).filter(([, groups]) => groups.size > 1)
  for (const viewer of viewers.values()) {
    for (const [root, groups] of mergedFamilies) {
      const legacyKeys = members => members.flatMap(({ name }) => [name, name + ' ✦'])
      const sources = [...groups].map(([oldRoot, members]) => {
        const keys = legacyKeys(members)
        return { oldRoot, keys, row: normalizeTraining(viewer.training?.[oldRoot], familyDnaCount(viewer.dnaBoosters, keys)) }
      })
      if (!sources.some(({ oldRoot, row }) => oldRoot !== root && row.points > 0)) continue
      const points = sources.reduce((total, { row }) => total + row.points, 0)
      const stats = Object.fromEntries(trainingRules.stats.map(stat =>
        [stat, Math.min(trainingRules.maxPerStat, sources.reduce((total, { row }) => total + (row.stats[stat] ?? 0), 0))]))
      ;(viewer.training ??= {})[root] = { points: Math.min(trainingRules.maxPoints, points), stats }
      if (points > trainingRules.maxPoints) viewer.vitamins = (viewer.vitamins ?? 0) + points - trainingRules.maxPoints
      for (const { oldRoot, keys } of sources) {
        if (oldRoot === root) continue
        delete viewer.training[oldRoot]
        if (viewer.dnaBoosters) for (const key of keys) delete viewer.dnaBoosters[key]
      }
    }
    for (const key of Object.keys(viewer.collection)) shareFamily(viewer, key, familyXp(viewer, key), false)
  }

  function spawn(name, eligible, { manual = false, weighted = false } = {}) {
    if (wildPaused || challenge || fate) throw new Error("Wild encounters are paused for an active event")
    const entry = byName.get(name)
    const rarity = entry && rarityOf(entry)
    const specialTag = specialRarities.has(rarity) ? rarity : null
    if (!entry || (!eligible && !specialTag && !isFirstStage(entry.id))) throw new Error('Invalid wild creature')
    const time = now()
    const legendary = Boolean(specialTag)
    const endsAt = time + (specialTag ? 5 : config.duration) * 60_000
    const catchUntil = endsAt + config.catchGraceSeconds * 1000
    if (!manual && !eligible) settleChains()
    encounter = { natural: trainerEnabled && !manual && !eligible, id: time + ':' + ++encounterCount, name, level: 1, legendary, specialTag, rarity,
      ...(eligible ? { eligible } : {}), shiny: shinySpecies.has(name) && ((!eligible && forceShiny) || random() < 1 / config.shiny), endsAt, catchUntil }
    missedThrows.clear()
    lastWildAt = time
    if(trainerEnabled && Number(entry.id)===201)encounter.letter=randomLetter(random)
    if (!eligible && encounter.shiny) forceShiny = false
    if (!manual && !eligible && config.battleEnabled && config.battleEveryEncounters) {
      cycleWilds = Math.min(config.battleEveryEncounters, cycleWilds + 1)
    }
    if(weighted&&encounter.natural)wildPity=encounter.legendary?0:Math.min(59,wildPity+1)
    if (!manual) nextAt = Math.max(trackerAt ?? time + config.interval * 60_000, catchUntil)
    onWildChanged()
    if (config.encounterCryEnabled && config.encounterCryVolume > 0) {
      onEncounter({ species: Number(entry.id), volume: config.encounterCryVolume / 100 })
    }
  }

  function resolveFate() {
    fate.resolved = true
    const { action, item, amount } = fate.options[fate.selected]
    for (const [id] of fate.participants) {
      const viewer = viewers.get(id)
      if (!viewer) continue
      if (Object.hasOwn(wheelCounters, item)) {
        const counter = wheelCounters[item]
        viewer[counter] = Math.max(0, Math.min(Number.MAX_SAFE_INTEGER, (viewer[counter] ?? 0) + (action === 'take' ? -amount : amount)))
      } else {
        viewer.materials ??= {}
        viewer.materials[item] = Math.min(Number.MAX_SAFE_INTEGER, (viewer.materials[item] ?? 0) + amount)
      }
    }
    onFateResolved(fate.participants.map(([id]) => id))
  }

  function fateParticipants() {
    return [...viewers].filter(([id, viewer]) => viewer.active && /^(twitch|kick):\d+$/.test(id))
      .map(([id, viewer]) => [id, viewer.active.key])
  }

  function openFate(time, participants) {
    let roll = random() * 100
    const options = config.wheelOutcomes.map((option, index) => ({
      ...option, id: option.item, color: wheelColors[index % wheelColors.length]
    }))
    const selected = options.findIndex(option => (roll -= option.weight) < 0)
    fate = { startAt: time, revealAt: time + 7000, endAt: time + 12_550, selected: selected < 0 ? options.length - 1 : selected, participants, options }
    wheelDue = false
    onFateStart()
  }

  function spawnWeightedWild(options) {
    const automatic=trainerEnabled&&!options?.manual&&!options?.eligible
    const guaranteed=automatic&&wildPity>=59&&specialSpecies.length>0
    const shinyWild = forceShiny && !guaranteed ? wildSpecies.filter(item => shinySpecies.has(item.name)) : []
    const pool = shinyWild.length ? shinyWild : specialSpecies.length && (guaranteed || random() < config.legendaryChancePercent / 100) ?
      specialSpecies.map(name => ({ name })) : null
    const roll = pool || !wildWeight ? 0 : random() * wildWeight
    const selected = pool ? pool[Math.floor(random() * pool.length)] : wildSpecies.find(item => roll < item.upper)
    if (!selected) return false
    spawn(selected.name, undefined, {...options,weighted:automatic})
    return true
  }

  function tick() {
    if (config.running === false) return
    const time = now()
    if (!challenge && encounter?.catchUntil <= time) {
      settleChains()
      encounter = null
      onWildChanged()
    }
    if (fate && !fate.resolved && time >= fate.revealAt) resolveFate()
    if (fate && time >= fate.endAt) fate = undefined
    if (!fate && !challenge && !wildPaused && (!trackerAt || !battleActive) && !encounter && automaticWildAt() <= time) {
      if (nextLegendary) {
        trackerAt = undefined
        spawn(nextLegendary)
        nextLegendary = undefined
      } else if (config.wildEnabled) {
        if (!wheelDue || !config.wheelEnabled || !fateParticipants().length) spawnWeightedWild()
      }
    }
    if (battleActive) return
    for (const [id, viewer] of viewers) {
      const active = viewer.active
      if (!active) continue
      const until = time
      const seconds = Math.max(0, until - active.last) / 1000
      const xp = viewer.collection[active.key] ?? 0
      const bonus = summonBonus(id)
      if (seconds && config.summonXpPerSecond && xp < maxXp) shareFamily(viewer, active.key,
        Math.min(maxXp, xp + seconds * config.summonXpPerSecond * (1 + bonus + (trainerEnabled ? Math.min(10,viewer.trainer?.chain ?? 0) : 0) / 100)))
      const before = Math.floor(viewer.metrics.summonSeconds / 60)
      viewer.metrics.summonSeconds += seconds
      const after = Math.floor(viewer.metrics.summonSeconds / 60)
      if (trainerEnabled && after !== before && Math.floor(after / 60) > Math.floor(before / 60))
        milestone(viewer,'hours',Math.floor(before / 60),Math.floor(after / 60),time)
      const speciesId = byName.get(active.key.replace(/ ✦$/, ''))?.id
      const itemDropChance = activeAbility(speciesId, viewer.selectedAbilities?.[active.key]) === 'pickup' ? .052 : .002
      for (let minute = before; minute < after; minute++) {
        const candy = random() < .05
        let money = config.summonMoneyPerMinute
        if (money && bonus) {
          const total = (viewer.summonBonusRemainder ?? 0) + money * Math.round(bonus * 400)
          money += Math.floor(total / 400)
          viewer.summonBonusRemainder = total % 400
        }
        if (candy) viewer.rareCandies = (viewer.rareCandies ?? 0) + 1
        if (money) viewer.pokeDollars = (viewer.pokeDollars ?? 0) + money
        if (random() < itemDropChance) money += grantHeldItem(viewer, true)
        const masterBall = random() < .0001
        if (masterBall) {
          viewer.balls ??= { normal: 0, great: 0, ultra: 0, master: 0 }
          viewer.balls.master = (viewer.balls.master ?? 0) + 1
        }
        if (candy || money || masterBall) active.pickup = { at: until, candy, money, ...(masterBall ? { masterBall } : {}) }
      }
      active.last = until
    }
  }

  function chat(id, raw, displayName, channel) {
    if (erasedViewers.has(id)) return ''
    if (config.running === false) return ''
    const message = normalizeCommand(raw).toLowerCase()
    if (message !== '!legendaryticket') tick()
    const viewer = viewers.get(id)
    if (battleActive && /^(?:!poke join|!catch|!summon|!summonshiny|!evolve|!candy|!legendaryticket|!shiny)(?: |$)/.test(message)) return 'battleLocked'
    if (message === '!poke join') {
      if (viewer && (!streamStarters || Object.keys(viewer.collection).length)) return 'alreadyJoined'
      const collection = viewer?.collection ?? {}
      if (streamStarters && starterSpecies.length) {
        collection[starterSpecies[Math.floor(random() * starterSpecies.length)].name] = 0
      }
      if (!viewer) viewers.set(id, { displayName, balls: { normal: 5, great: 0, ultra: 0, master: 0 },
        collection, ...(trainerEnabled?{trainer:trainerState({v:1,tiers:10,catalog:2})}:{}), metrics: initialMetrics(), active: null })
      return 'joined'
    }
    if (viewer && displayName) viewer.displayName = displayName
    if (!viewer) return 'joinFirst'
    if (message === '!shiny') {
      const key = viewer.active?.key
      if (!key || !Object.hasOwn(viewer.collection, key)) return 'shinySummonFirst'
      if (key.endsWith(' ✦')) return 'shinyAlreadyOwned'
      const root = shinyRoot(byName.get(key)?.id)
      if (root && viewer.shinyFamilies?.includes(root)) return 'shinyAlreadyOwned'
      if (!shinySpecies.has(key)) return 'shinyUnavailable'
      if (!(viewer.shinyDust > 0)) return 'shinyDustMissing'
      const shiny = key + ' ✦'
      viewer.shinyDust--
      if (root) {
        ;(viewer.shinyFamilies ??= []).push(root)
        syncShinyUnlocks(viewer, root)
      }
      viewer.collection[shiny] ??= familyXp(viewer, key)
      ;(viewer.dexAcquired ??= {})[shiny] ??= now()
      shareFamily(viewer, shiny, viewer.collection[shiny])
      viewer.active.key = shiny
      onSummonChange({ event: 'shinyConverted', species: shiny, layer: viewer.active.layer })
      return 'shinyConverted'
    }
    if (message === '!legendaryticket') {
      if (wildPaused) return 'battleLocked'
      if (nextLegendary) return 'trackerQueued'
      if (!(viewer.legendaryTrackers > 0)) return 'trackerMissing'
      if (!trackers.length) return 'unavailable'
      nextLegendary = trackers[Math.floor(random() * trackers.length)].name
      trackerAt = Math.max(automaticWildAt(), now() + 300_000, encounter?.catchUntil ?? 0)
      nextAt = trackerAt
      viewer.legendaryTrackers--
      return 'trackerUsed'
    }
    if (message === '!summon out') {
      if (viewer.active) onSummonChange({ event: 'withdrawn', species: viewer.active.key, layer: viewer.active.layer })
      viewer.active = null
      return 'removed'
    }
    const [command, ...parts] = message.split(/\s+/)
    const argument = parts.join(' ')
    if (command === '!candy') {
      const key = viewer.active?.key
      if (!key) return 'candyNoSummon'
      const quantity = argument ? Number(argument) : 1
      if (argument && (!/^\d+$/.test(argument) || !Number.isSafeInteger(quantity) || quantity < 1)) return 'candyQuantity'
      const rank = level(viewer.collection[key])
      if (rank + quantity > maxLevel) return 'candyMaxLevel'
      if ((viewer.rareCandies ?? 0) < quantity) return 'noCandy'
      viewer.rareCandies -= quantity
      shareFamily(viewer, key, xpAtLevel(rank + quantity))
      return 'candyUsed'
    }
    if (command === '!evolve') return 'automaticEvolution'
    if (command === '!catch') {
      const ball = argument || 'normal'
      if (!encounter) return 'noEncounter'
      if (encounter.eligible && !encounter.eligible.includes(id)) return 'raidCatchIneligible'
      const key = encounter.name + (encounter.shiny ? ' ✦' : '')
      const owned = Object.hasOwn(viewer.collection, key)
      const canLevel = owned && viewer.collection[key] < maxXp
      const species = byName.get(encounter.name)
      const shinyKey = encounter.name + ' ✦'
      const canProgressShiny = !encounter.shiny && species?.id && !Object.hasOwn(viewer.collection, shinyKey)
      if (viewer.caughtEncounter === encounter.id) return 'alreadyCaught'
      if (!Object.hasOwn(viewer.balls, ball)) return 'invalidBall'
      if (!viewer.balls[ball]) return 'noBalls'
      viewer.balls[ball]--
      const misses = missedThrows.get(id) ?? 0
      const baseChance = catchChanceAfterMisses(ball, species?.id, encounter.legendary, misses,
        config.capturePercentages, catchOverrides?.species[species?.id])
      const chance = Math.min(1, baseChance + (encounter.natural ? Math.min(10,viewer.trainer?.chain ?? 0) : 0) / 100)
      const escaped = chance < 1 && random() >= chance
      onAnalytics('capture', { viewerId: id, platform: channel, encounter: encounter.id, species: species?.id,
        difficulty: catchDifficulty(species?.id, encounter.legendary, 'en', catchOverrides?.species[species?.id]?.rate),
        ball, attempt: misses + 1, chance, spent: true, result: escaped ? 'escaped' : owned ? 'duplicateReward' : 'caught' })
      if (escaped) {
        missedThrows.set(id, misses + 1)
        return 'escaped'
      }
      missedThrows.delete(id)
      viewer.caughtEncounter = encounter.id
      if (encounter.natural) {
        const t = viewer.trainer ??= trainerState({v:1,tiers:10})
        if(trainerEnabled)rewardActivity(viewer,true)
        t.captures++
        if(trainerEnabled&&Number(species.id)===201)collectLetter(viewer,encounter.letter??randomLetter(random),now())
        trackCapture(viewer,species,encounter,owned,misses,now())
        t.chain = Math.min(500,t.chain+1)
        chained.add(id)
        milestone(viewer,'captures',t.captures-1,t.captures,now())
        milestone(viewer,'bestChain',t.bestChain,t.chain,now())
        t.bestChain = Math.max(t.bestChain,t.chain)
      }
      recentCaptures.push({ id: ++captureSequence, encounterId: encounter.id, viewer: viewer.displayName || id,
        pokemon: key, at: now() })
      if (recentCaptures.length > 40) recentCaptures.shift()
      if (canProgressShiny) {
        const counts = viewer.shinyCaptures ??= {}
        counts[species.id] = Math.min(shinyCaptureGoal, (counts[species.id] ?? 0) + 1)
      }
      if (!owned) {
        ;(viewer.dexAcquired ??= {})[key] = now()
        viewer.collection[key] = familyXp(viewer, key)
        shareFamily(viewer, key, viewer.collection[key])
      } else if (canLevel) {
        shareFamily(viewer, key, xpAtLevel(Math.min(maxLevel, level(viewer.collection[key]) + 1)))
      }
      if (owned) viewer.pokeDollars = (viewer.pokeDollars ?? 0) + 1000
      if (canProgressShiny && viewer.shinyCaptures[species.id] === shinyCaptureGoal) {
        viewer.collection[shinyKey] ??= familyXp(viewer, key)
        ;(viewer.dexAcquired ??= {})[shinyKey] ??= now()
        shareFamily(viewer, shinyKey, viewer.collection[shinyKey])
      }
      if(!owned||canProgressShiny && viewer.shinyCaptures[species.id]===shinyCaptureGoal)collectionGoals(viewer)
      if(encounter.natural && Number(species?.id)>10000 && encounter.shiny)reward(viewer,'rarity')
      return owned ? 'duplicateReward' : 'caught'
    }
    if (command === '!summon' || command === '!summonshiny') {
      const name = species.find(item => item.toLowerCase() === argument) ??
        (trainerEnabled?hiddenSpecies.find(s=>s.name.toLowerCase()===argument&&viewer.trainer?.hidden?.includes(s.id))?.name:undefined)
      if (!name) return 'missingCreature'
      const key = name + (command === '!summonshiny' ? ' ✦' : '')
      if (!Object.hasOwn(viewer.collection, key)) return 'missingCreature'
      viewer.active = { key, channel, expires: Number.MAX_SAFE_INTEGER, last: now(), layer: viewer.active?.layer ?? ++layer }
      onSummonChange({ event: 'summoned', species: key, layer: viewer.active.layer })
      return 'summoned'
    }
    return 'ignored'
  }

  function hatchEgg(viewer, legendary = false) {
    let roll = random()
    const chances = eggProbabilities(eggWeights, viewer.eggPity)
    const { rarity, pool } = legendary ? eggChoices.find(choice => choice.rarity === 'legendary') :
      eggChoices.find(choice => (roll -= chances[choice.rarity]) < 0) ??
      eggChoices.findLast(choice => chances[choice.rarity] > 0)
    const pokemon = pool[Math.floor(random() * pool.length)]
    const shiny = random() < 1 / eggShinyOdds
    const key = pokemon.name + (shiny ? ' ✦' : '')
    const duplicate = Object.hasOwn(viewer.collection, key)
    const xp = familyXp(viewer, key)
    const rank = level(xp)
    const bonus = duplicate && rank < maxLevel ? xpAtLevel(rank + 1) - xp : 0
    const earned = Math.min(bonus, maxXp - xp)
    if (!duplicate) {
      viewer.collection[key] = xp
      ;(viewer.dexAcquired ??= {})[key] = now()
    }
    shareFamily(viewer, key, xp + earned)
    if(trainerEnabled&&Number(pokemon.id)===201)collectLetter(viewer,randomLetter(random),now())
    reward(viewer,'eggs')
    collectionGoals(viewer)
    if (!legendary) viewer.eggPity = nextEggPity(viewer.eggPity, rarity)
    return { id: pokemon.id, name: pokemon.name, rarity, duplicate, xp: earned, rules: 5,
      ...(shiny ? { shiny: true } : {}), ...(duplicate && earned > 0 ? { levelUp: true } : {}) }
  }

  function grantHeldItem(viewer, roaming = false) {
    viewer.heldItems ??= []
    const available = Object.keys(heldItems).filter(item => !Object.hasOwn(megaRecipes, item) && (roaming || !viewer.heldItems.includes(item)))
    if (!available.length) return 0
    const item = available[Math.floor(random() * available.length)]
    if (!viewer.heldItems.includes(item)) {
      viewer.heldItems.push(item)
      collectionGoals(viewer)
      onAnalytics('drop', { source: roaming ? 'summon' : 'battle', item, result: 'new' })
      return 0
    }
    const refund = Math.floor(config.shopPrices[item] / 2)
    onAnalytics('drop', { source: 'summon', item, result: 'converted', amount: refund })
    viewer.pokeDollars = (viewer.pokeDollars ?? 0) + refund
    return refund
  }

  return {
    config,
    creditBattleMove(id, amount) {
      const viewer = viewers.get(id)
      if (!viewer || !battleActive || (!Number.isSafeInteger(amount) || amount <= 0)) return false
      viewer.pokeDollars = (viewer.pokeDollars ?? 0) + amount
      return true
    },
    viewerGeneration: id => viewerGenerations.get(id) ?? 0,
    applyErasure({ viewer_id: id, generation, active }) {
      const previous = viewerGenerations.get(id) ?? 0
      if (generation < previous) return false
      if (generation === previous && erasedViewers.has(id) === !active) return false
      if (generation > previous || !active) {
        chained.delete(id)
        viewers.delete(id)
        missedThrows.delete(id)
      }
      viewerGenerations.set(id, generation)
      if (active) erasedViewers.delete(id)
      else erasedViewers.add(id)
      recentCaptures.length = 0
      return true
    },
    setSpeciesRules(kind, values) {
      const rules = values === null ? null : normalizeSpeciesRules(kind, values)
      if (values !== null && !rules) throw new Error('Invalid species rules')
      if (kind === 'catch') catchOverrides = rules
      else if (kind === 'rarity') {
        rarityOverrides = rules
        updateEncounterPools()
      } else throw new Error('Invalid species rule type')
    },
    setCapturePercentages(values) {
      const percentages = normalizeCapturePercentages(values)
      if (!percentages) throw new Error('Invalid capture percentages')
      config.capturePercentages = percentages
    },
    setEggPool: input => updateEggPool(input, true),
    setRaidRewards(rewards) {
      if (!validRaidRewards(rewards)) throw new Error('Invalid raid rewards')
      config.raidRewards = rewards.filter(reward => !isRaidMegaStone(reward)).map(reward => ({ ...reward, chance: reward.chance ?? 100 }))
    },
    grantRaidRewards(viewerIds, bossDrops = [], replaceGlobalDrops = false, difficulty) {
      const megaStoneRecipients = []
      const multiplier = difficulty === 'easy' ? .5 : ['hard', 'expert'].includes(difficulty) ? 2 : 1
      const rewards = [...(replaceGlobalDrops ? [] : config.raidRewards), ...bossDrops].filter(reward => !isRaidMegaStone(reward))
      const awardQuantity = amount => Math.floor(amount) + Number(amount % 1 > 0 && random() < amount % 1)
      const roll = chance => chance >= 100 || chance > 0 && random() * 100 < chance
      for (const viewerId of new Set(viewerIds)) {
        const participant=viewers.get(viewerId)
        if(trainerEnabled&&participant){
          rewardActivity(participant)
          advance(participant,'raids',1,now())
        }
        for (const reward of rewards) {
          const chance = reward.chance ?? 100
          if (reward.kind === 'held') {
            if (roll(chance * multiplier)) this.grantAdmin({ ...reward, viewerId })
          } else if (roll(chance)) {
            const amount = awardQuantity(reward.amount * multiplier)
            const limit = reward.kind === 'money' ? 1_000_000 : 999
            for (let given = 0; given < amount; given += limit) {
              this.grantAdmin({ ...reward, viewerId, amount: Math.min(limit, amount - given) })
            }
          }
        }
        const viewer = viewers.get(viewerId)
        if (viewer && roll(raidMegaStoneChance[difficulty] ?? 0) &&
            this.grantAdmin({ viewerId, kind: 'material', item: rawMegaStone, amount: 1 })) megaStoneRecipients.push(viewerId)
        if (viewer && config.raidTmChance > 0 && random() * 100 < config.raidTmChance) {
          viewer.tmFragments = (viewer.tmFragments ?? 0) + awardQuantity(multiplier)
        }
      }
      return megaStoneRecipients
    },
    setShopPrices(values, luckyBallSkin = config.luckyBallSkin) {
      const prices = normalizeShopPrices(values)
      if (!prices || !['classic', 'cyan-dragon'].includes(luckyBallSkin)) throw new Error('Invalid shop settings')
      config.shopPrices = prices
      config.luckyBallSkin = luckyBallSkin
    },
    openLuckyBallEggs({ id, viewerId, type, quantity = 1 }) {
      if (shopReceipts.has(id)) return shopReceipts.get(id)
      const viewer = viewers.get(viewerId)
      const eggs = viewer?.luckyBall?.eggs
      const legendary = type === 'legendary'
      let receipt = { result: 'unavailable' }
      if (battleActive) receipt = { result: 'battleLocked' }
      else if ((type === 'normal' || legendary) && [1, 5, 10].includes(quantity) &&
          (!legendary || quantity === 1) && (eggs?.[type] ?? 0) >= quantity &&
          eggChoices.some(choice => !legendary || choice.rarity === 'legendary')) {
        eggs[type] -= quantity
        const hatches = Array.from({ length: quantity }, () => hatchEgg(viewer, legendary))
        receipt = { result: 'purchased', hatch: quantity === 1 ? hatches[0] : hatches }
      }
      shopReceipts.set(id, receipt)
      return receipt
    },
    fulfillLuckyBall({ id, viewerId, price, quantity = 1 }) {
      if (shopReceipts.has(id)) return shopReceipts.get(id)
      const viewer = viewers.get(viewerId)
      const unitPrice = config.shopPrices['lucky-ball']
      const cost = unitPrice * quantity
      let result = 'unavailable'
      if (battleActive) result = 'battleLocked'
      else if (viewer && [1, 5, 10].includes(quantity) && Number.isSafeInteger(cost)) {
        if (price !== unitPrice) result = 'repriced'
        else if ((viewer.pokeDollars ?? 0) < cost) result = 'funds'
        else {
          const lucky = structuredClone(viewer.luckyBall ?? { misses: 0, credits: 0, eggs: {} })
          const next = structuredClone(viewer)
          next.balls ??= {}
          next.pokeDollars -= cost
          let remaining = quantity + lucky.credits
          const spins = []
          const counters = { 'ability-capsule': 'abilityCapsules', 'challenge-ticket': 'challengeTickets',
            'vitamin-complex': 'vitamins', 'legendary-tracker': 'legendaryTrackers', 'shiny-dust': 'shinyDust' }
          while (remaining > 0 && spins.length < 40) {
            const prize = roll(random, lucky.misses)
            if(prize.tier==='rainbow')reward(next,'rainbow')
            lucky.misses = nextMisses(lucky.misses, prize)
            remaining += prize.credits - 1
            let refund
            if (prize.money) next.pokeDollars += prize.money
            else if (prize.eggs) {
              const { type, count } = prize.eggs
              lucky.eggs[type] = (lucky.eggs[type] ?? 0) + count
            } else if (prize.stone) {
              if (next.heldItems?.includes(prize.stone)) {
                const value = Object.entries(megaRecipes[prize.stone]).reduce((sum, [item, count]) =>
                  sum + (config.shopPrices[item] ?? 0) * count, 0)
                refund = Math.floor(value / 2)
              } else (next.heldItems ??= []).push(prize.stone)
            } else if (prize.icon === 'mega-bracelet') {
              if (next.megaBracelet) refund = Math.floor(config.shopPrices[megaBracelet] / 2)
              else next.megaBracelet = true
            } else if (shopItems[prize.icon]?.ball) {
              const ball = shopItems[prize.icon].ball
              next.balls[ball] = (next.balls[ball] ?? 0) + prize.quantity
            } else if (Object.hasOwn(counters, prize.icon)) {
              const key = counters[prize.icon]
              next[key] = (next[key] ?? 0) + prize.quantity
            }
            if (refund) next.pokeDollars += refund
            spins.push({ index: prize.index, ...(prize.stone && { stone: prize.stone }), ...(refund && { refund }) })
          }
          lucky.credits = remaining
          next.luckyBall = lucky
          reward(next,'spins',spins.length)
          collectionGoals(next)
          viewers.set(viewerId, next)
          const receipt = { result: 'purchased', spins, credits: remaining }
          shopReceipts.set(id, receipt)
          return receipt
        }
      }
      const receipt = { result }
      shopReceipts.set(id, receipt)
      return receipt
    },
    fulfillOrder({ id, viewerId, item, price, speciesKey, quantity = 1 }) {
      if (shopReceipts.has(id)) return shopReceipts.get(id)?.result ?? shopReceipts.get(id)
      if (battleActive) {
        shopReceipts.set(id, 'battleLocked')
        return 'battleLocked'
      }
      const product = Object.hasOwn(shopItems, item) && !shopItems[item].priceOnly ? shopItems[item] : null
      const viewer = viewers.get(viewerId)
      if (Object.hasOwn(megaRecipes, item)) {
        let result = 'unavailable'
        if (viewer && quantity === 1 && (price == null || price === 0)) {
          if (viewer.heldItems?.includes(item)) result = 'owned'
          else if (canCraftMega(item, viewer.materials, viewer.heldItems)) {
            for (const [material, total] of Object.entries(megaRecipes[item])) viewer.materials[material] -= total
            ;(viewer.heldItems ??= []).push(item)
            collectionGoals(viewer)
            result = 'purchased'
          }
        }
        shopReceipts.set(id, result)
        return result
      }
      let result = 'unavailable'
      let hatch
      const unitPrice = config.shopPrices?.[item] ?? product?.price
      const charge = unitPrice * quantity
      if (viewer && product && validShopPrice(unitPrice) && Number.isSafeInteger(charge) &&
          (price == null || validShopPrice(price)) && validShopQuantity(product, quantity) && (!product.ball || Number.isSafeInteger((viewer.balls[product.ball] ?? 0) + quantity)) && (!product.dna || Object.hasOwn(viewer.collection, speciesKey ?? ''))) {
        const keys = product.dna ? dnaKeys(viewer, speciesKey) : []
        const dna = familyDnaCount(viewer.dnaBoosters, keys)
        if (price != null && price !== unitPrice) result = 'repriced'
        else if (product.held && viewer.heldItems?.includes(item)) result = 'owned'
        else if (item === 'exp-share' && viewer.expShare) result = 'owned'
        else if (item === megaBracelet && viewer.megaBracelet) result = 'owned'
        else if (product.dna && dna + quantity > maxDnaBoosters) result = 'maxed'
        else if ((viewer.pokeDollars ?? 0) < charge) result = 'funds'
        else if (item === 'poke-egg' && !eggChoices.length) result = 'unavailable'
        else {
          viewer.pokeDollars -= charge
          if (product.ball) viewer.balls[product.ball] = (viewer.balls[product.ball] ?? 0) + quantity
          else if (item === 'exp-share') viewer.expShare = true
          else if (item === megaBracelet) viewer.megaBracelet = true
          else if (product.material) {
            viewer.materials ??= {}
            viewer.materials[item] = (viewer.materials[item] ?? 0) + quantity
          }
          else if (product.dna) {
            viewer.dnaBoosters ??= {}
            for (const key of keys) delete viewer.dnaBoosters[key]
            viewer.dnaBoosters[keys[0]] = dna + quantity
          }
          else if (item === 'vitamin-complex') viewer.vitamins = (viewer.vitamins ?? 0) + quantity
          else if (item === 'challenge-ticket') viewer.challengeTickets = (viewer.challengeTickets ?? 0) + quantity
          else if (item === 'tm-disk') viewer.tmDisks = (viewer.tmDisks ?? 0) + quantity
          else if (item === 'ability-capsule') viewer.abilityCapsules = (viewer.abilityCapsules ?? 0) + quantity
          else if (item === 'shiny-dust') viewer.shinyDust = (viewer.shinyDust ?? 0) + 1
          else if (item === 'legendary-tracker') viewer.legendaryTrackers = (viewer.legendaryTrackers ?? 0) + 1
          else if (item === 'poke-egg') {
            const hatches = Array.from({ length: quantity }, () => hatchEgg(viewer))
            hatch = quantity === 1 ? hatches[0] : hatches
          } else (viewer.heldItems ??= []).push(item)
          result = 'purchased'
        }
      }
      if(result==='purchased')collectionGoals(viewer)
      shopReceipts.set(id, hatch ? { result, hatch } : result)
      return result
    },
    grantAdmin({ viewerId, kind, item, amount }) {
      const viewer = viewers.get(viewerId)
      if (!viewer || erasedViewers.has(viewerId) || !Number.isSafeInteger(amount) || amount < 1) return false
      if (kind === 'pokemon') {
        const secret=trainerEnabled&&hiddenSpecies.find(s=>s.name===String(item).replace(/ ✦$/,''))
        if(secret){
          if(amount!==1||Object.hasOwn(viewer.collection,item)||item!==secret.name&&!viewer.trainer?.hidden?.includes(secret.id))return false
          const t=viewer.trainer??=trainerState({v:1,tiers:10})
          if(!(t.hidden??=[]).includes(secret.id))t.hidden.push(secret.id)
          viewer.collection[item]??=0
          ;(viewer.dexAcquired??={})[item]=now()
          return true
        }
        const entry = byName.get(typeof item === 'string' ? item.replace(/ ✦$/, '') : '')
        if (amount !== 1 || !entry || item.endsWith(' ✦') && !entry.shiny || Object.hasOwn(viewer.collection, item)) return false
        ;(viewer.dexAcquired ??= {})[item] = now()
        viewer.collection[item] = familyXp(viewer, item)
        shareFamily(viewer, item, viewer.collection[item])
        collectionGoals(viewer)
        return true
      }
      if (kind === 'held') {
        if (amount !== 1 || !Object.hasOwn(heldItems, item) || viewer.heldItems?.includes(item)) return false
        ;(viewer.heldItems ??= []).push(item)
        collectionGoals(viewer)
        return true
      }
      if (kind === 'balls') {
        if (amount > 999 || !['normal', 'great', 'ultra', 'master'].includes(item)) return false
        viewer.balls ??= { normal: 0, great: 0, ultra: 0, master: 0 }
        viewer.balls[item] = (viewer.balls[item] ?? 0) + amount
        return true
      }
      if (kind === 'material') {
        if (!materialIds.has(item) || amount > 999) return false
        viewer.materials ??= {}
        const total = (viewer.materials[item] ?? 0) + amount
        if (!Number.isSafeInteger(total)) return false
        viewer.materials[item] = total
        return true
      }
      const counter = { money: 'pokeDollars', candy: 'rareCandies', tracker: 'legendaryTrackers', dust: 'shinyDust', ...(trainerEnabled?{vitamin:'vitamins'}:{}) }
      if (!Object.hasOwn(counter, kind) || amount > (kind === 'money' ? 1_000_000 : 999)) return false
      const key = counter[kind]
      const total = (viewer[key] ?? 0) + amount
      if (!Number.isSafeInteger(total)) return false
      viewer[key] = total
      return true
    },
    changeAbility(viewerId, pokemon, ability) {
      const viewer = viewers.get(viewerId)
      const id = byName.get(pokemon.replace(/ ✦$/, ''))?.id
      if (!id || !viewer || !Object.hasOwn(viewer.collection, pokemon)) return 'missingCreature'
      if (battleActive) return 'battleLocked'
      if (trainerEnabled && Number(id)===351) return 'abilityUnavailable'
      if (!abilitiesFor(id).includes(ability)) return 'abilityUnavailable'
      if (activeAbility(id, viewer.selectedAbilities?.[pokemon]) === ability) return 'abilityAlreadyActive'
      if (!(viewer.abilityCapsules > 0)) return 'abilityNoCapsule'
      viewer.abilityCapsules--
      ;(viewer.selectedAbilities ??= {})[pokemon] = ability
      return 'abilityChanged'
    },
    learnTm(viewerId, pokemon, move) {
      const viewer = viewers.get(viewerId)
      const id = byName.get(pokemon.replace(/ ✦$/, ''))?.id
      if (!id || !viewer || !Object.hasOwn(viewer.collection, pokemon)) return 'missingCreature'
      if (battleActive) return 'battleLocked'
      const cost = tmCost(id, move)
      if (!cost) return 'tmUnavailable'
      const family = familyRoot(id)
      const learned = viewer.tmMoves?.[family] ?? []
      if (learned.includes(move)) return 'tmKnown'
      const counter = cost === 'ancestral' ? 'tmFragments' : 'tmDisks'
      const amount = cost === 'ancestral' ? ancestralFragmentCost : 1
      if ((viewer[counter] ?? 0) >= amount) viewer[counter] -= amount
      else if (cost === 'ancestral') return 'tmUnavailable'
      else {
        const price = config.shopPrices['move-unlock']
        if ((viewer.pokeDollars ?? 0) < price) return 'funds'
        viewer.pokeDollars -= price
      }
      ;(viewer.tmMoves ??= {})[family] = [...learned, move]
      return 'tmLearned'
    },
    train(viewerId, pokemon, operation, stat, expectedForm) {
      const viewer = viewers.get(viewerId)
      const id = byName.get(pokemon.replace(/ ✦$/, ''))?.id??(trainerEnabled?hiddenSpecies.find(s=>s.name===pokemon?.replace(/ ✦$/,''))?.source:undefined)
      if (!id || !viewer || !Object.hasOwn(viewer.collection, pokemon)) return 'missingCreature'
      if (battleActive) return 'battleLocked'
      const variant=trainerEnabled&&(hiddenSpecies.find(s=>s.name===pokemon?.replace(/ ✦$/,''))||selectedVariant(viewer.trainer,id))
      if(expectedForm!==undefined&&expectedForm!==(variant?.code??0))return 'trainingUnavailable'
      const key = variant?.training??trainingKey(id)
      const legacy = variant?.training?0:familyDnaCount(viewer.dnaBoosters, dnaKeys(viewer, pokemon))
      const family = viewer.training?.[key] ?? normalizeTraining(undefined, legacy)
      const row = normalizeTraining(family, legacy, id)
      const spent = Object.values(row.stats).reduce((a,b)=>a+b,0)
      if (operation === 'apply') {
        const quantity = stat === '-' || stat === undefined ? 1 : Number(stat)
        if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > (viewer.vitamins ?? 0) ||
            row.points + quantity > trainingRules.maxPoints) return 'trainingUnavailable'
        viewer.vitamins -= quantity
        row.points += quantity
      } else if (operation === 'save') {
        const stats = decodeAllocation(stat)
        if (stats && stats.supportPower === undefined && row.stats.supportPower !== undefined) stats.supportPower = row.stats.supportPower
        if (!stats || !validTraining({ points: row.points, stats })) return 'trainingUnavailable'
        row.stats = stats
      } else if (operation === 'reset') row.stats = {}
      else if (operation === 'plus' && trainingRules.stats.includes(stat) && row.points > spent && (row.stats[stat] ?? 0) < trainingRules.maxPerStat) row.stats[stat] = (row.stats[stat] ?? 0) + 1
      else if (operation === 'minus' && trainingRules.stats.includes(stat) && row.stats[stat] > 0) row.stats[stat]--
      else return 'trainingUnavailable'
      ;(viewer.training ??= {})[key] = {
        ...family,
        points: row.points,
        ...(operation !== 'apply' && { allocations: { ...family.allocations, [id]: row.stats } })
      }
      return 'trainingUpdated'
    },
    secret(name){return trainerEnabled?hiddenSpecies.find(s=>s.name===name?.replace(/ ✦$/,'')):undefined},
    variant: (viewer,id,code)=>trainerEnabled?slotVariant(viewer.trainer,id,code):undefined,
    battleTraining(viewer,pokemon,id,code){
      const key=trainerEnabled&&(hiddenSpecies.find(s=>s.name===pokemon?.replace(/ ✦$/,''))?.training??slotVariant(viewer.trainer,id,code)?.training)
      return normalizeTraining(viewer.training?.[key||trainingKey(id)], key?0:familyDnaCount(viewer.dnaBoosters,dnaKeys(viewer,pokemon)),id).stats
    },
    shopHatch: id => shopReceipts.get(id)?.hatch,
    dnaCount: (viewer, key) => familyDnaCount(viewer.dnaBoosters, dnaKeys(viewer, key)),
    acknowledgeOrders(ids) {
      const time = now()
      for (const id of ids) {
        const receipt = shopReceipts.get(id)
        if (id.startsWith('web:')) shopReceipts.delete(id)
        else if (receipt && receipt.completedAt === undefined) {
          shopReceipts.set(id, { ...(typeof receipt === 'string' ? { result: receipt } : receipt), completedAt: time })
        }
      }
      for (const [id, receipt] of shopReceipts) {
        if (receipt?.completedAt !== undefined && time - receipt.completedAt > 86_400_000) shopReceipts.delete(id)
      }
    },
    encounterCount: () => encounterCount,
    nextCycleEvent,
    completeCycleEvent(kind) {
      if (kind === 'royale') {
        cycleWilds = 0
        cycleRoyales = Math.min(config.raidEveryRoyales || 100, cycleRoyales + 1)
      } else if (kind === 'raid') {
        cycleWilds = cycleRoyales = 0
        wheelDue = config.wheelEnabled
      }
    },
    clearStatistics() {
      savedEncounters = 0
      savedCaptures = 0
      encounterBaseline = encounterCount
      captureBaseline = captureSequence
    },
    trackerPending: () => Boolean(trackerAt),
    queueLegendary(name) {
      if (trackerAt) return false
      if (!specialSpecies.includes(name)) throw new Error('Invalid legendary')
      nextLegendary = name
    },
    grantDemoMasterBall(id) {
      const viewer = viewers.get(id)
      if (!viewer) return false
      viewer.balls.master++
      return true
    },
    webReceipt: id => shopReceipts.get('web:' + id),
    rememberWebReceipt: (id, result) => shopReceipts.set('web:' + id, result),
    isPaused: () => pausedAt !== null || config.running === false,
    encounterId: () => encounter?.catchUntil > now() ? encounter.id : null,
    currentEncounter() {
      tick()
      return encounter
    },
    forceWildEncounter(name) {
      if (config.running === false || battleActive || wildPaused || challenge || fate || trackerAt) return 409
      if (name === undefined || name === '') return spawnWeightedWild({ manual: true }) ? 204 : 422
      const entry = byName.get(name)
      if (!entry || (!isFirstStage(entry.id) && !specialRarities.has(rarityOf(entry)))) return 422
      spawn(name, undefined, { manual: true })
      return 204
    },
    startFateWheel() {
      const time = now()
      if (!config.wheelEnabled) return 409
      if (config.running === false || battleActive || wildPaused || challenge || fate || encounter?.catchUntil > time) return 409
      const participants = fateParticipants()
      if (!participants.length) return 422
      openFate(time, participants)
      nextAt = Math.max(nextAt, fate.endAt + config.interval * 60_000)
      return 204
    },
    fateWheel(preview = null, requestedStart = null) {
      if (pausedAt !== null && !preview) return null
      if (preview) {
        const time = now()
        const selected = fateOptions.findIndex(option => option.id === (preview === '1' ? 'egg' : preview))
        const startAt = preview === '1' && requestedStart === null ? Math.floor(time / 20_000) * 20_000 : Number(requestedStart)
        if (selected < 0 || preview !== '1' && !requestedStart || !Number.isSafeInteger(startAt) ||
            startAt > time || time >= startAt + 15_500) return null
        const option = fateOptions[selected]
        const egg = option.id === 'egg' ? eggChoices.find(choice => choice.rarity === 'epic')?.pool[0] ?? { id: 147, name: 'Dratini' } : null
        return { startAt, revealAt: startAt + 7000, endAt: startAt + 15_500, selected, options: fateOptions,
          hatch: time >= startAt + 7000 && egg ? { id: egg.id, name: egg.name, rarity: 'epic' } : undefined }
      }
      if (!fate) return null
      if (!fate.resolved && now() >= fate.revealAt) resolveFate()
      if (now() >= fate.endAt) {
        fate = undefined
        return null
      }
      const { startAt, revealAt, endAt, selected, options } = fate
      return { startAt, revealAt, endAt, selected, options }
    },
    challengePending: () => Boolean(challenge),
    challengeCheck(from, to, stake) {
      const host = viewers.get(from), guest = viewers.get(to)
      if (from === to || !host?.active || !guest?.active) return 'roster'
      if (!Number.isSafeInteger(stake) || stake < config.shopPrices['challenge-ticket']) return 'minimum'
      if (!host.challengeTickets) return 'ticket'
      if ((guest.pokeDollars ?? 0) < stake || !Number.isSafeInteger((guest.pokeDollars ?? 0) + stake)) return 'guestFunds'
      if ((host.pokeDollars ?? 0) < stake || !Number.isSafeInteger((host.pokeDollars ?? 0) + stake)) return 'hostFunds'
      return null
    },
    beginChallenge(from, to, stake) {
      if (challenge || battleActive || fate || this.challengeCheck(from, to, stake)) return false
      challenge = { ids: [from, to], stake, since: now() }
      viewers.get(from).challengeTickets--
      for (const id of challenge.ids) {
        const viewer = viewers.get(id)
        viewer.pokeDollars = (viewer.pokeDollars ?? 0) - stake
      }
      return true
    },
    settleChallenge(winner, refundTicket = false) {
      if (!challenge) return 0
      const { ids, stake, since } = challenge
      if (ids.includes(winner) && viewers.has(winner)) {
        viewers.get(winner).pokeDollars += 2 * stake
        if(trainerEnabled&&!refundTicket)rewardActivity(viewers.get(winner))
      }
      else for (const id of ids) {
        const viewer = viewers.get(id)
        if (viewer) viewer.pokeDollars += stake
      }
      const host = viewers.get(ids[0])
      if (refundTicket && host) host.challengeTickets++
      const elapsed = now() - since
      nextAt += elapsed
      if (trackerAt) trackerAt += elapsed
      if (encounter) { encounter.endsAt += elapsed; encounter.catchUntil += elapsed }
      challenge = undefined
      return elapsed
    },
    hasEncounter: () => Boolean(encounter && encounter.catchUntil > now()),
    ballInventory: id => viewers.get(id)?.balls,
    setBattleActive(active) {
      if (battleActive === active) return
      if (active) tick()
      else for (const viewer of viewers.values()) if (viewer.active) viewer.active.last = now()
      battleActive = active
    },
    activeCommunityCount: () => [...viewers].filter(([id, viewer]) => viewer.active && /^(twitch|kick):\d+$/.test(id)).length,
    encounterDeadline: () => encounter?.catchUntil ?? 0,
    setWildPaused(paused, preserveSchedule = false) {
      if (wildPaused && !paused && !preserveSchedule) nextAt = trackerAt ? Math.max(trackerAt, now() + 60_000) : now() + config.interval * 60_000
      wildPaused = paused
    },
    spawn,
    spawnRaidPrize(name, viewerIds) { spawn(name, viewerIds) },
    setPaused(paused) {
      const time = now()
      if (paused) {
        if (config.running === false) return 0
        tick()
        pausedAt = time
        config.running = false
        return 0
      }
      if (pausedAt === null) { this.setRunning(true); return 0 }
      const elapsed = time - pausedAt
      pausedAt = null
      config.running = true
      nextAt += elapsed
      if (trackerAt) trackerAt += elapsed
      if (encounter) { encounter.endsAt += elapsed; encounter.catchUntil += elapsed }
      if (fate) { fate.startAt += elapsed; fate.revealAt += elapsed; fate.endAt += elapsed }
      if (challenge) challenge.since += elapsed
      for (const viewer of viewers.values()) if (viewer.active) {
        viewer.active.last += elapsed
        if (Number.isFinite(viewer.active.expires)) viewer.active.expires += elapsed
      }
      return elapsed
    },
    setRunning(running) {
      if ((config.running !== false) === running && pausedAt === null) return
      if (running && pausedAt !== null) return this.setPaused(false)
      tick()
      config.running = running
      pausedAt = null
      notice = ''
      if (running) {
        cycleWilds = cycleRoyales = 0
        wheelDue = false
        wildPaused = false
        nextAt = trackerAt ? Math.max(trackerAt, now() + 60_000) : now() + config.interval * 60_000
      }
      else {
        encounter = null
        fate = undefined
        wildPaused = false
        recentCaptures.length = 0
        for (const viewer of viewers.values()) viewer.active = null
      }
    },
    schedule() {
      tick()
      return config.running === false || (!config.wildEnabled && !nextLegendary) || wildPaused || challenge || fate ? null : automaticWildAt()
    },
    nextWildName: () => nextLegendary,
    restoreSummons(summons) {
      if (!Array.isArray(summons) || config.running === false) return 0
      const time = now()
      let restored = 0
      for (const summon of summons) {
        const viewer = viewers.get(summon?.id)
        if (!viewer || viewer.active || typeof summon.key !== 'string' || !Object.hasOwn(viewer.collection, summon.key) ||
            !Number.isSafeInteger(summon.layer) || summon.layer < 1) continue
        const { key, channel, layer: slot } = summon
        viewer.active = { key, channel, layer: slot, expires: Number.MAX_SAFE_INTEGER, last: time }
        layer = Math.max(layer, slot)
        restored++
      }
      return restored
    },
    chat(id, message, displayName, channel = 'local') {
      const result = chat(id, message, displayName, channel)
      notice = result
      return result
    },
    resetCommunity() {
      chained.clear()
      viewers.clear()
      missedThrows.clear()
      lastWildAt = undefined
      shopReceipts.clear()
      recentCaptures.length = 0
      encounter = null
      challenge = fate = undefined
      forceShiny = false
      cycleWilds = cycleRoyales = 0
      wheelDue = false
      nextLegendary = undefined
      trackerAt = undefined
      notice = ''
      nextAt = now() + config.interval * 60_000
    },
    latestCapture: () => recentCaptures.at(-1),
    recordAction(id, action) {
      const viewer = viewers.get(id)
      if (viewer) viewer.log = [...(viewer.log ?? []).slice(-29), { ...action, at: now() }]
    },
    trainerEnabled,
    async gym(id,slots,order){
      if(!trainerEnabled)return 'tpUnavailable'
      const {challengeGym}=await import('./gym-engine.js')
      const viewer=viewers.get(id)
      return challengeGym(this,viewer,slots,order,name=>byName.get(name)?.id,
        ()=>!!fate||viewers.get(id)!==viewer||erasedViewers.has(id),random)
    },
    trainerOrder(id,command) {
      if (!trainerEnabled || erasedViewers.has(id)) return 'tpUnavailable'
      return applyTrainerOrder(viewers.get(id),command)
    },
    prestigePosition(id,en=false){
      const viewer=viewers.get(id)
      if(!viewer||!trainerEnabled)return null
      const {stars,rank}=trainerSummary(viewer,en)
      let place=1
      for(const other of viewers.values()){
        if(other!==viewer&&trainerSummary(other,false,false).stars>stars)place++
      }
      const total=viewers.size
      const position=en?'#'+place+' of '+total+(total===1?' trainer':' trainers'):'#'+place+' de '+total+(total===1?' entrenador':' entrenadores')
      return ['🏆 '+viewer.displayName,position,rank,'⭐ '+stars+(en?' prestige':' de prestigio')].join(' · ')
    },
    medalCard(id,en=false){
      const viewer=viewers.get(id)
      if(!viewer||!trainerEnabled)return null
      const total=gymCount(viewer.trainer)
      return [viewer.displayName,(en?'Badges ':'Medallas ')+total+'/'+gymRoutes.length*8].filter(Boolean).join(' · ')
    },
    trainerCard: (id,en) => viewers.has(id) ? trainerCard(viewers.get(id),en) : null,
    starterName: id => Object.keys(viewers.get(id)?.collection ?? {})[0],
    encounterSpecies: name => byName.get(name)?.id,
    encounterDifficulty: (name, language) => catchDifficulty(byName.get(name)?.id, encounter?.name === name ? encounter.legendary : specialRarities.has(rarityOf(byName.get(name))), language, catchOverrides?.species[byName.get(name)?.id]?.rate),
    linkKickViewer(kickId, twitchId) {
      if (erasedViewers.has(kickId) || erasedViewers.has(twitchId)) return
      const source = viewers.get(kickId)
      if (!source) return
      const target = viewers.get(twitchId)
      if (!target) {
        viewers.set(twitchId, source)
      } else {
        for (const [name, xp] of Object.entries(source.collection)) {
          target.collection[name] = Math.max(target.collection[name] ?? 0, xp)
        }
        for (const name of Object.keys(target.collection)) shareFamily(target, name, familyXp(target, name), false)
        target.balls ??= { normal: 0, great: 0, ultra: 0, master: 0 }
        for (const key of Object.keys(target.balls)) target.balls[key] = Math.max(target.balls[key], source.balls?.[key] ?? 0)
        for (const key of Object.keys(target.metrics)) target.metrics[key] = Math.max(target.metrics[key], source.metrics[key] ?? 0)
        for (const [name, at] of Object.entries(source.dexAcquired ?? {})) {
          const acquired = target.dexAcquired ??= {}
          acquired[name] = Math.max(acquired[name] ?? 0, at)
        }
        for (const [id, count] of Object.entries(source.shinyCaptures ?? {})) {
          const captures = target.shinyCaptures ??= {}
          captures[id] = Math.max(captures[id] ?? 0, count)
        }
        target.heldItems = [...new Set([...(target.heldItems ?? []), ...(source.heldItems ?? [])])]
        if (source.expShare) target.expShare = true
        if (source.megaBracelet) target.megaBracelet = true
        for (const [item, count] of Object.entries(source.materials ?? {})) {
          target.materials ??= {}
          target.materials[item] = Math.max(count, target.materials[item] ?? 0)
        }
        target.shinyFamilies = [...new Set([...(target.shinyFamilies ?? []), ...(source.shinyFamilies ?? [])])]
        for (const root of target.shinyFamilies) syncShinyUnlocks(target, root)
        target.vitamins = Math.max(target.vitamins ?? 0, source.vitamins ?? 0)
        target.eggPity ??= source.eggPity
        if (source.luckyBall) {
          const lucky = target.luckyBall ??= { misses: 0, credits: 0, eggs: {} }
          lucky.misses = Math.max(lucky.misses, source.luckyBall.misses)
          lucky.credits = Math.max(lucky.credits, source.luckyBall.credits)
          for (const [type, count] of Object.entries(source.luckyBall.eggs)) {
            lucky.eggs[type] = Math.max(lucky.eggs[type] ?? 0, count)
          }
        }
        target.tmDisks = Math.max(target.tmDisks ?? 0, source.tmDisks ?? 0)
        target.abilityCapsules = Math.max(target.abilityCapsules ?? 0, source.abilityCapsules ?? 0)
        target.challengeTickets = Math.max(target.challengeTickets ?? 0, source.challengeTickets ?? 0)
        target.selectedAbilities = { ...source.selectedAbilities, ...target.selectedAbilities }
        target.tmFragments = Math.max(target.tmFragments ?? 0, source.tmFragments ?? 0)
        if (source.tmMoves) for (const [family, keys] of Object.entries(source.tmMoves)) {
          const learned = target.tmMoves ??= {}
          learned[family] = [...new Set([...(learned[family] ?? []), ...keys])]
        }
        target.training = { ...source.training, ...target.training }
        target.shinyDust = Math.max(target.shinyDust ?? 0, source.shinyDust ?? 0)
        target.legendaryTrackers = Math.max(target.legendaryTrackers ?? 0, source.legendaryTrackers ?? 0)
        target.rareCandies = Math.max(target.rareCandies ?? 0, source.rareCandies ?? 0)
        target.log = [...(target.log ?? []), ...(source.log ?? [])].sort((a, b) => a.at - b.at).slice(-30)
        target.pokeDollars = Math.max(target.pokeDollars ?? 0, source.pokeDollars ?? 0)
        if (source.dnaBoosters) {
          const imported = new Set()
          for (const key of Object.keys(source.dnaBoosters)) {
            const keys = dnaKeys(target, key)
            if (!keys.length || imported.has(keys[0])) continue
            imported.add(keys[0])
            const count = Math.max(familyDnaCount(target.dnaBoosters, keys), familyDnaCount(source.dnaBoosters, keys))
            target.dnaBoosters ??= {}
            for (const member of keys) delete target.dnaBoosters[member]
            target.dnaBoosters[keys[0]] = count
          }
        }
        if (source.caughtEncounter === encounter?.id) target.caughtEncounter = source.caughtEncounter
        if (source.active && target.active) onSummonChange({ event: 'linkedSummonsMerged', layers: [source.active.layer, target.active.layer] })
        if (!target.active || source.active && source.active.layer < target.active.layer) target.active = source.active
      }
      const sourceMisses = missedThrows.get(kickId)
      if (sourceMisses) {
        missedThrows.set(twitchId, (missedThrows.get(twitchId) ?? 0) + sourceMisses)
        missedThrows.delete(kickId)
      }
      chained.delete(kickId)
      if (target && source.trainer) target.trainer = mergeTrainer(target.trainer,source.trainer)
      if (viewers.get(twitchId)?.trainer?.chain) chained.add(twitchId)
      viewers.delete(kickId)
      return true
    },
    snapshot() {
      tick()
      const visibleEncounter = !challenge && encounter && now() < encounter.endsAt ? encounter : null
      return structuredClone({ config, paused: pausedAt !== null, encounter: visibleEncounter, nextAt: wildPaused || challenge || fate || (!config.wildEnabled && !nextLegendary) ? null : automaticWildAt(), nextLegendary, notice, recentCaptures,
        encounterCount: encounterCount - encounterBaseline, captureCount: captureSequence - captureBaseline,
        statistics: statistics(), eventCycle: { wilds: cycleWilds, royales: cycleRoyales, due: nextCycleEvent() },
        viewers: Object.fromEntries(viewers) })
    },
    overlay(kind) {
      if (pausedAt !== null) return kind === 'encounter' ? { config, encounter: null, recentCaptures: [] } : { config, viewers: {} }
      tick()
      if (kind === 'encounter') {
        return { config, encounter: !challenge && encounter && now() < encounter.endsAt ? encounter : null, recentCaptures: challenge ? [] : recentCaptures }
      }
      const activeViewers = []
      for (const [id, viewer] of viewers) {
        const { active, displayName, collection } = viewer
        if (!active) continue
        const secret=trainerEnabled&&hiddenSpecies.find(s=>s.name===active.key?.replace(/ ✦$/,''))
        const variant=trainerEnabled&&selectedVariant(viewer.trainer,byName.get(active.key.replace(/ ✦$/,''))?.id)
        activeViewers.push([id, { active, displayName,
          ...(secret?{sourceId:secret.source,variantCode:-1,artKey:'alt'+secret.code}:{}),
          ...(variant?{variantLabel:variant.label,variantCode:variant.code}:{}),
          ...(trainerEnabled && /^Unown( ✦)?$/.test(active.key) ? {letter:viewer.trainer?.letter??viewer.trainer?.letters?.[0]} : {}),
          ...(trainerEnabled && /^Castform( ✦)?$/.test(active.key) && viewer.trainer?.forecast ? {form:viewer.trainer.forecast} : {}),
          ...(trainerEnabled && viewer.trainer?.pet ? {pet:viewer.trainer.pet} : {}),
          ...(trainerEnabled && viewer.trainer?.trail ? {trail:viewer.trainer.trail} : {}),
          ...(trainerEnabled && viewer.trainer?.scene ? {scene:viewer.trainer.scene} : {}),
          ...(trainerEnabled && viewer.trainer?.growth ? {growth:viewer.trainer.growth} : {}),
          ...(trainerEnabled && viewer.trainer?.aura ? {aura:viewer.trainer.aura} : {}),
          ...(trainerEnabled && viewer.trainer?.spark ? {spark:viewer.trainer.spark} : {}), collection: { [active.key]: collection[active.key] } }])
      }
      return { config, viewers: Object.fromEntries(activeViewers) }
    },
    progress() {
      tick()
      return {
        config, catchOverrides, rarityOverrides,
        statistics: statistics(),
        nextLegendary,
        ...(trainerEnabled?{wildPity}:{}),
        trackerAt, lastWildAt, forceShiny, challengeEscrow: challenge,
        erasedViewers: [...erasedViewers],
        viewerGenerations: Object.fromEntries(viewerGenerations),
        shopReceipts: Object.fromEntries(shopReceipts),
        viewers: Object.fromEntries([...viewers].map(([id, { balls, collection, displayName, metrics, trainer, heldItems, rareCandies, legendaryTrackers, shinyDust, shinyFamilies, shinyCaptures, vitamins, eggPity, luckyBall, training, pokeDollars, dnaBoosters, log, dexAcquired, tmDisks, tmFragments, tmMoves, abilityCapsules, selectedAbilities, expShare, megaBracelet, materials, challengeTickets, summonBonusRemainder }]) =>
          [id, { balls, collection, displayName, metrics, ...(trainer ? { trainer } : {}), heldItems, rareCandies, legendaryTrackers, shinyDust, shinyFamilies, shinyCaptures, vitamins, eggPity, luckyBall, training, pokeDollars, dnaBoosters, log, dexAcquired, tmDisks, tmFragments, tmMoves, abilityCapsules, selectedAbilities, expShare, megaBracelet, materials, challengeTickets, summonBonusRemainder }]))
      }
    },
    recordSupport(performances){
      if(!trainerEnabled)return
      for(const actor of performances){
        const v=viewers.get(actor.viewerId)
        if(!v||actor.boss)continue
        for(const key of ['healing','tanking','statuses'])if(actor[key]>0)reward(v,key,Math.floor(actor[key]))
        if(actor.tanking>=1000)reward(v,'shield')
      }
    },
    recordBattle(participants, winner, speciesKey, performances = []) {
      const fighters = new Set(participants)
      if (fighters.size < 2) return 0
      // Split one bonus pool per award, once per participating family.
      const parties=new Map()
      const family=key=>{
        const id=byName.get(key.replace(/ ✦$/,''))?.id
        return id?familyRoot(id):key
      }
      for(const {viewerId,speciesKey} of performances){
        const viewer=viewers.get(viewerId)
        if(!viewer?.expShare||!speciesKey||!Object.hasOwn(viewer.collection,speciesKey))continue
        if(!parties.has(viewerId))parties.set(viewerId,new Map())
        parties.get(viewerId).set(family(speciesKey),speciesKey)
      }
      function battleXp(id,viewer,key,xp,reward){
        if(!(reward>0))return
        shareFamily(viewer,key,Math.min(maxXp,xp+reward))
        const party=parties.get(id)
        if(!party)return
        const recipients=[...party].filter(([root,k])=>root!==family(key)&&viewer.collection[k]<maxXp)
        if(!recipients.length)return
        const extra=Math.min(maxXp-xp,reward)*.25/recipients.length
        for(const [,k] of recipients)shareFamily(viewer,k,Math.min(maxXp,viewer.collection[k]+extra))
      }
      for (const actor of performances) {
        if (!fighters.has(actor.viewerId)) continue
        const viewer = viewers.get(actor.viewerId)
        if (!viewer || !Object.hasOwn(viewer.collection, actor.speciesKey)) continue
        const score = Math.min(100, (actor.damageFraction ?? 0) * 100 + (actor.knockouts ?? 0) * 35)
        if (score <= 0) continue
        const xp = viewer.collection[actor.speciesKey]
        const rank = level(xp)
        if (rank < maxLevel) battleXp(actor.viewerId,viewer,actor.speciesKey,xp,(xpAtLevel(rank + 1)-xpAtLevel(rank))*score*.0012)
        const bonus = Math.round(config.battleMoneyPerWin * score / 200)
        if (bonus) viewer.pokeDollars = (viewer.pokeDollars ?? 0) + bonus
      }
      if (!winner || !fighters.has(winner)) return 0
      for (const id of fighters) {
        const metrics = viewers.get(id)?.metrics
        if (!metrics) continue
        metrics[id === winner ? 'wins' : 'losses']++
        if (!trainerEnabled) continue
        const player = viewers.get(id)
        if (id === winner) {
          const t = player.trainer ??= trainerState({v:1,tiers:10})
          rewardActivity(player)
          t.run++
          milestone(player,'wins',metrics.wins-1,metrics.wins,now())
          milestone(player,'bestRun',t.bestRun,t.run,now())
          t.bestRun = Math.max(t.bestRun,t.run)
        } else if (player.trainer) player.trainer.run = 0
      }
      const viewer = viewers.get(winner)
      if(trainerEnabled&&viewer){
        const team=performances.filter(a=>a.viewerId===winner)
        if(team.some(a=>a.synergies?.size))reward(viewer,'synergy')
        for(const key of ['rats','ghosts'])if(team.some(a=>a.synergies?.has(key)))reward(viewer,key)
        if(team.length===4&&team.every(a=>a.id&&isFirstStage(a.id)))reward(viewer,'babies')
        const alive=team.filter(a=>a.hp>0)
        if(team.length>=2&&alive.length===team.length&&team.every(a=>!a.fainted))reward(viewer,'untouched')
        if(team.length>=2&&alive.length===1&&alive[0].hp<alive[0].maxHp*.05)reward(viewer,'miracle')
      }
      const money = viewer && fighters.size > 1 ? config.battleMoneyPerWin : 0
      if (money) viewer.pokeDollars = (viewer.pokeDollars ?? 0) + money
      if (viewer && speciesKey && Object.hasOwn(viewer.collection, speciesKey)) {
        const xp = viewer.collection[speciesKey]
        if (fighters.size > 1 && xp < maxXp && config.battleXpPercentPerWin) {
          const rank = level(xp)
          const levelSpan = xpAtLevel(rank + 1) - xpAtLevel(rank)
          const reward = levelSpan * config.battleXpPercentPerWin / 100
          battleXp(winner,viewer,speciesKey,xp,reward)
        }
        if (fighters.size > 1) grantHeldItem(viewer)
      }
      return money
    },
    configure(values) {
      const { summonMoneyPerMinute = config.summonMoneyPerMinute, summonXpPerSecond = config.summonXpPerSecond, battleXpPercentPerWin = config.battleXpPercentPerWin } = values
      const { battleEveryEncounters = config.battleEveryEncounters, battleMoneyPerWin = config.battleMoneyPerWin } = values
      const { raidEveryRoyales = config.raidEveryRoyales, raidDuration = config.raidDuration } = values
      const { battleEnabled = config.battleEnabled, battleHpMultiplier = config.battleHpMultiplier, teamBattleFormat = config.teamBattleFormat } = values
      const { ultimateChargePercent = config.ultimateChargePercent } = values
      const { interval, duration, catchGraceSeconds = config.catchGraceSeconds, legendaryChancePercent = config.legendaryChancePercent, shiny, nameLimit = config.nameLimit, visibleLimit = config.visibleLimit, spriteScale = config.spriteScale } = values
      if (!Number.isSafeInteger(raidDuration) || raidDuration < 1 || raidDuration > 3600 || !Number.isSafeInteger(interval) || interval < minimumWildMinutes || interval > 1440 ||
          !Number.isInteger(duration) || duration < 1 || duration > 1440 ||
          !Number.isFinite(legendaryChancePercent) || legendaryChancePercent < 0 || legendaryChancePercent > 100 ||
          !Number.isInteger(catchGraceSeconds) || catchGraceSeconds < 0 || catchGraceSeconds > 120 ||
          !Number.isInteger(shiny) || shiny < 1 || shiny > 100000 ||
          !Number.isInteger(nameLimit) || nameLimit < 0 || nameLimit > 250 ||
          !Number.isInteger(visibleLimit) || visibleLimit < 1 || visibleLimit > 1000 ||
          !Number.isInteger(spriteScale) || spriteScale < 50 || spriteScale > 300 ||
          !Number.isInteger(summonMoneyPerMinute) || summonMoneyPerMinute < 0 || summonMoneyPerMinute > 100_000 ||
          !Number.isFinite(summonXpPerSecond) || summonXpPerSecond < 0 || summonXpPerSecond > 100 ||
          !Number.isSafeInteger(battleMoneyPerWin) || battleMoneyPerWin < 0 || battleMoneyPerWin > 1_000_000 ||
          !Number.isFinite(battleXpPercentPerWin) || battleXpPercentPerWin < 0 || battleXpPercentPerWin > 100 ||
          !Number.isSafeInteger(battleEveryEncounters) || battleEveryEncounters < 0 ||
          !Number.isSafeInteger(raidEveryRoyales) || raidEveryRoyales < 0 ||
          !['royale', 'duels'].includes(teamBattleFormat) || ![0, 1].includes(battleEnabled) || ![1, 1.5, 2].includes(battleHpMultiplier) ||
          !Number.isInteger(ultimateChargePercent) || ultimateChargePercent < 25 || ultimateChargePercent > 250) throw new Error('Invalid configuration')
      if (values.raidSizePercent !== undefined && (!Number.isInteger(values.raidSizePercent) || values.raidSizePercent < 100 || values.raidSizePercent > 600)) throw new Error('Invalid boss size')
      if (values.raidBossOpacity !== undefined && (!Number.isInteger(values.raidBossOpacity) || values.raidBossOpacity < 20 || values.raidBossOpacity > 100)) throw new Error('Invalid boss opacity')
      for (const [key, min, max] of [['raidDamageMultiplier', .1, 10], ['raidBossBaseHpMultiplier', .1, 10], ['raidHpPerViewer', 1, 2]]) {
        if (values[key] !== undefined && (!Number.isFinite(values[key]) || values[key] < min || values[key] > max)) throw new Error('Invalid raid multiplier: ' + key)
      }
      if (values.encounterCryVolume !== undefined && (!Number.isInteger(values.encounterCryVolume) || values.encounterCryVolume < 0 || values.encounterCryVolume > 100)) throw new Error('Invalid cry volume')
      if (values.raidTmChance !== undefined && (!Number.isFinite(values.raidTmChance) || values.raidTmChance < 0 || values.raidTmChance > 100)) throw new Error('Invalid raid TM chance')
      const wheelOutcomes = normalizeWheelOutcomes(values.wheelOutcomes ?? config.wheelOutcomes)
      const wheelEnabled = values.wheelEnabled ?? config.wheelEnabled
      if (!wheelOutcomes || typeof wheelEnabled !== 'boolean' || wheelEnabled && !wheelOutcomes.length) throw new Error('Invalid wheel outcomes')
      if (!wheelEnabled) wheelDue = false
      Object.assign(config, { wheelEnabled: allowFateWheel && wheelEnabled, wheelOutcomes })
      const intervalChanged = interval !== config.interval
      Object.assign(config, { interval, duration, catchGraceSeconds, legendaryChancePercent, shiny, nameLimit, visibleLimit, spriteScale })
      if (values.raidTmChance !== undefined) config.raidTmChance = values.raidTmChance
      if (values.raidSizePercent !== undefined) config.raidSizePercent = values.raidSizePercent
      if (values.raidBossOpacity !== undefined) config.raidBossOpacity = values.raidBossOpacity
      for (const key of ['raidDamageMultiplier', 'raidBossBaseHpMultiplier', 'raidHpPerViewer']) {
        if (values[key] !== undefined) config[key] = values[key]
      }
      if (values.encounterCryVolume !== undefined) config.encounterCryVolume = values.encounterCryVolume
      for (const name of ['showPokemonName', 'showViewerName', 'showOrnaments', 'showScenes', 'raidCatch', 'wildEnabled', 'raidEnabled', 'encounterCryEnabled']) if (typeof values[name] === 'boolean') config[name] = values[name]
      Object.assign(config, { summonMoneyPerMinute, summonXpPerSecond, battleXpPercentPerWin, battleMoneyPerWin, battleEveryEncounters, raidEveryRoyales, raidDuration, battleEnabled, battleHpMultiplier, teamBattleFormat })
      config.ultimateChargePercent = ultimateChargePercent
      if (Object.hasOwn(values, 'summonXpPerSecond')) config.summonXpTuned = true
      if (intervalChanged) nextAt = Math.max(trackerAt ?? now() + interval * 60_000, encounter?.catchUntil ?? 0)
    }
  }
}
