import { mkdtempSync, rmSync, rmdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openProgress } from '../desktop/progress.js'
import { parseTrainingCommand } from '../ui/training.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { catchChance, createGame } from '../desktop/game.js'
import { captureCategories, catchChanceAfterMisses, catchDifficulty } from '../ui/capture-rates.js'
import { xpAtLevel } from '../ui/levels.js'
import { abilitiesFor, activeAbility, activeAbilityData, applyAbilities } from '../ui/abilities.js'

test('challenge escrows both stakes, freezes the encounter and shifts the next event by elapsed time', () => {
  let time = 0
  const make = progress => createGame({ now: () => time, random: () => .5, progress,
    catalog: [{ id: 19, name: 'Rattata', shiny: true }] })
  const from = 'twitch:1', to = 'kick:2'
  const game = make({ config: { summonMoneyPerMinute: 0, summonXpPerSecond: 0, shopPrices: { 'challenge-ticket': 5_000 } }, viewers: {
    [from]: { collection: { Rattata: 0 }, pokeDollars: 20_000 },
    [to]: { collection: { Rattata: 0 }, pokeDollars: 20_000, balls: { master: 1 } }
  } })
  for (const id of [from, to]) game.chat(id, '!summon Rattata')
  assert.equal(game.fulfillOrder({ id: 'ticket', viewerId: from, item: 'challenge-ticket' }), 'purchased')
  game.spawn('Rattata')
  const next = game.schedule()
  const deadline = game.encounterDeadline()
  assert.equal(game.challengeCheck(from, to, 4_999), 'minimum')
  assert.equal(game.challengeCheck(from, to, 20_001), 'guestFunds')
  assert.equal(game.beginChallenge(from, to, 15_001), false)
  assert.equal(game.beginChallenge(from, to, 5_000), true)
  game.setBattleActive(true)
  assert.equal(game.chat(from, '!summon out'), 'battleLocked')
  assert.equal(game.chat(to, '!catch master'), 'battleLocked')
  const recovered = make(game.progress()).progress()
  assert.equal(recovered.viewers[from].challengeTickets, 1)
  assert.equal(recovered.viewers[from].pokeDollars, 15_000)
  assert.equal(recovered.viewers[to].pokeDollars, 20_000)
  time = 12_000
  game.setBattleActive(false)
  assert.equal(game.settleChallenge(to), 12_000)
  assert.equal(game.settleChallenge(to), 0)
  assert.equal(game.schedule(), next + 12_000)
  assert.equal(game.encounterDeadline(), deadline + 12_000)
  assert.equal(game.progress().viewers[from].pokeDollars, 10_000)
  assert.equal(game.progress().viewers[to].pokeDollars, 25_000)
})

test('the configured wheel follows a raid, affects only active viewers and resolves once', () => {
  let time = 100_000
  const id = 'kick:1'
  const uninvoked = 'twitch:2'
  const config = { interval: 1, duration: 3, summonXpPerSecond: 0, summonMoneyPerMinute: 0 }
  const game = createGame({ now: () => time, random: () => .8, catalog: [{ id: 19, name: 'Rattata' }],
    progress: { config, viewers: {
      [id]: { collection: { Rattata: 0 }, pokeDollars: 100 },
      [uninvoked]: { collection: { Rattata: 0 }, pokeDollars: 200 }
    } } })
  assert.equal(game.startFateWheel(), 409)
  assert.throws(() => game.configure({ ...game.config, wheelEnabled: true, wheelOutcomes: [{ action: 'give', item: 'money', amount: 50, weight: 95 }] }), /wheel/)
  game.configure({ ...game.config, wheelEnabled: true, wheelOutcomes: [
    { action: 'give', item: 'vitamins', amount: 20, weight: 45 },
    { action: 'take', item: 'money', amount: 150, weight: 55 }
  ] })
  assert.equal(game.startFateWheel(), 422)
  game.chat(id, '!summon Rattata')
  game.completeCycleEvent('raid')
  assert.equal(game.nextCycleEvent(), 'wheel')
  assert.equal(game.startFateWheel(), 204)
  assert.equal(game.startFateWheel(), 409)
  const wheel = game.fateWheel()
  assert.equal(wheel.options[wheel.selected].item, 'money')
  time = wheel.revealAt
  const progress = game.progress()
  assert.equal(progress.viewers[id].pokeDollars, 0)
  assert.equal(progress.viewers[uninvoked].pokeDollars, 200)
  assert.deepEqual(game.progress().viewers, progress.viewers)
  time = wheel.endAt
  assert.equal(game.fateWheel(), null)
  assert.equal(game.nextCycleEvent(), null)
})

test('manual wilds replace active encounters and still respect game pauses', () => {
  const game = createGame({ random: () => .5, catalog: [{ id: 19, name: 'Rattata' }] })
  assert.equal(game.forceWildEncounter(), 204)
  let previous = game.currentEncounter()
  for (let index = 1; index < 5; index++) {
    assert.equal(game.forceWildEncounter(), 204)
    const current = game.currentEncounter()
    assert.equal(current.name, 'Rattata')
    assert.notEqual(current.id, previous.id)
    previous = current
  }
  assert.equal(game.forceWildEncounter('Rattata'), 204)
  assert.equal(game.currentEncounter().name, 'Rattata')
  const chosen = game.currentEncounter().id
  assert.equal(game.forceWildEncounter('Missing Pokémon'), 422)
  assert.equal(game.currentEncounter().id, chosen)
  game.setPaused(true)
  assert.equal(game.forceWildEncounter('Rattata'), 409)
})

test('manual wild replacements leave the automatic schedule and event cycle intact', () => {
  let time = 0
  const game = createGame({ now: () => time, random: () => .5, catalog: [{ id: 19, name: 'Rattata' }],
    progress: { config: { battleEnabled: 1, raidEveryRoyales: 3, battleEveryEncounters: 3 } } })
  const next = game.schedule()
  for (let index = 0; index < 5; index++) assert.equal(game.forceWildEncounter(), 204)
  assert.equal(game.schedule(), next)
  assert.equal(game.snapshot().eventCycle.wilds, 0)
  for (let index = 1; index <= 3; index++) {
    time = game.schedule()
    const wild = game.currentEncounter()
    assert.ok(wild)
    assert.equal(game.snapshot().eventCycle.wilds, index)
    assert.equal(game.forceWildEncounter(), 204)
    assert.equal(game.snapshot().eventCycle.wilds, index)
  }
  assert.equal(game.nextCycleEvent(), 'royale')
})

test('pausing keeps the encounter, summon and next event without accruing idle XP', () => {
  let time = 0
  const game = createGame({ now: () => time, random: () => .5, catalog: [{ id: 19, name: 'Rattata' }],
    progress: { viewers: { 'twitch:1': { collection: { Rattata: 0 } } } } })
  game.chat('twitch:1', '!summon Rattata')
  game.spawn('Rattata')
  const original = game.currentEncounter()
  const next = game.schedule()
  game.setPaused(true)
  time = 120_000
  assert.equal(game.overlay('encounter').encounter, null)
  assert.deepEqual(game.overlay('companions').viewers, {})
  assert.equal(game.setPaused(false), 120_000)
  assert.equal(game.currentEncounter().id, original.id)
  assert.equal(game.schedule(), next + 120_000)
  assert.deepEqual(game.snapshot().viewers['twitch:1'].collection, { Rattata: 0 })
  assert.ok(game.snapshot().viewers['twitch:1'].active)
})

test('Wheel previews choose each outcome without opening an event or granting a reward', () => {
  const start = 100_000
  let time = start
  const game = createGame({ now: () => time, random: () => .5 })
  for (const [index, id] of ['levels', 'egg', 'money', 'shiny'].entries()) {
    const preview = game.fateWheel(id, String(start))
    assert.equal(preview.selected, index)
    assert.equal(preview.hatch, undefined)
  }
  assert.equal(game.fateWheel('unknown', String(start)), null)
  assert.equal(game.fateWheel('egg'), null)
  time += 7000
  assert.equal(game.fateWheel('egg', String(start)).hatch.rarity, 'epic')
  assert.equal(game.fateWheel('shiny', String(start)).hatch, undefined)
  assert.equal(game.fateWheel(), null)
  assert.equal(game.progress().forceShiny, false)
  assert.deepEqual(game.progress().viewers, {})
  time = start + 15_500
  assert.equal(game.fateWheel('egg', String(start)), null)
})

test('the automatic cycle runs three wilds per royale and three royales per raid', () => {
  const catalog = [{ id: 19, name: 'Rattata' }]
  let now = 0
  let game = createGame({ catalog, now: () => now, random: () => .5, progress: {
    config: { raidChance: 30, battleEveryEncounters: 5 }
  } })
  assert.equal(game.config.battleEveryEncounters, 3)
  assert.equal(game.config.raidEveryRoyales, 3)
  assert.equal(game.config.battleEnabled, 1)
  assert.equal(game.config.raidEnabled, true)
  for (let royale = 0; royale < 3; royale++) {
    for (let wild = 0; wild < 3; wild++) {
      assert.equal(game.nextCycleEvent(), null)
      game.spawn('Rattata')
    }
    assert.equal(game.nextCycleEvent(), 'royale')
    const count = game.encounterCount()
    now += 60 * 60_000
    game.snapshot()
    assert.ok(game.encounterCount() > count, 'wild encounters continue without enough summons')
    assert.equal(game.nextCycleEvent(), 'royale')
    game.completeCycleEvent('royale')
  }
  assert.equal(game.nextCycleEvent(), 'raid')
  const restarted = createGame({ catalog, now: () => now, progress: game.progress() })
  assert.deepEqual(restarted.snapshot().eventCycle, { wilds:0, royales:0, due:null })
  game.completeCycleEvent('raid')
  game.spawnRaidPrize('Rattata', ['twitch:1'])
  assert.deepEqual(game.snapshot().eventCycle, { wilds:0, royales:0, due:null })
  game.spawn('Rattata')
  assert.deepEqual(game.snapshot().eventCycle, { wilds:1, royales:0, due:null })
  game.setRunning(false)
  game.setRunning(true)
  assert.deepEqual(game.snapshot().eventCycle, { wilds:0, royales:0, due:null })
})

test('a capsule purchase and exact-variant ability change survive reload without a duplicate charge', () => {
  const viewerId = 'twitch:4'
  const catalog = [{ id: 35, name: 'Clefairy', shiny: true }]
  const game = createGame({ catalog, progress: { viewers: { [viewerId]: {
    collection: { Clefairy: 0, 'Clefairy ✦': 0 }, pokeDollars: 20_000
  } } } })
  const [initial, alternative] = abilitiesFor(35)
  const order = { id: 'capsule-order', viewerId, item: 'ability-capsule', price: 10_000 }
  assert.equal(game.changeAbility(viewerId, 'Clefairy', alternative), 'abilityNoCapsule')
  assert.equal(game.fulfillOrder(order), 'purchased')
  assert.equal(game.fulfillOrder(order), 'purchased')
  assert.equal(game.progress().viewers[viewerId].abilityCapsules, 1)
  assert.equal(game.changeAbility(viewerId, 'Clefairy', initial), 'abilityAlreadyActive')
  assert.equal(game.changeAbility(viewerId, 'Clefairy', 'executioner'), 'abilityUnavailable')
  assert.equal(game.changeAbility(viewerId, 'Clefairy ✦', alternative), 'abilityChanged')
  const restarted = createGame({ catalog, progress: game.progress() })
  const saved = restarted.progress().viewers[viewerId]
  assert.equal(saved.pokeDollars, 10_000)
  assert.equal(saved.abilityCapsules, 0)
  assert.equal(saved.selectedAbilities['Clefairy ✦'], alternative)
  assert.equal(activeAbility(35, saved.selectedAbilities.Clefairy), initial)
  assert.equal(restarted.changeAbility(viewerId, 'Clefairy ✦', alternative), 'abilityAlreadyActive')
})

test('the editable roster accepts a third choice, rejects a fourth and ignores old choices removed by import', () => {
  const original = activeAbilityData()
  const withOptions = keys => ({ ...original, species: { ...original.species, 35: { name: 'Clefairy', abilities: keys } } })
  try {
    const three = ['regeneration', 'first-aid', 'sturdy']
    applyAbilities(withOptions(three))
    assert.equal(activeAbility(35, 'sturdy'), 'sturdy')
    assert.equal(activeAbility(35, 'friend-guard'), 'regeneration')
    assert.throws(() => applyAbilities(withOptions([...three, 'sniper'])), /Invalid ability file/)
    assert.deepEqual(abilitiesFor(35), three)
  } finally {
    applyAbilities(original)
  }
})

test('the encounter cry switch and volume persist and reject out of range settings', () => {
  const game = createGame()
  assert.equal(game.overlay('encounter').config.encounterCryVolume, 55)
  assert.equal(game.overlay('encounter').config.encounterCryEnabled, true)
  game.configure({ ...game.config, encounterCryVolume: 27, encounterCryEnabled: false })
  const restored = createGame({ progress: game.progress() })
  assert.equal(restored.overlay('encounter').config.encounterCryVolume, 27)
  assert.equal(restored.overlay('encounter').config.encounterCryEnabled, false)
  assert.throws(() => restored.configure({ ...restored.config, encounterCryVolume: 101 }))
})

test('a wild spawn emits one app audio cue regardless of overlay polls and honors mute', () => {
  const events = []
  const game = createGame({
    catalog: [{ id: 19, name: 'Rattata' }], now: () => 1, onEncounter: cue => events.push(cue)
  })
  game.spawn('Rattata')
  game.snapshot()
  game.overlay('encounter')
  game.overlay('encounter')
  assert.deepEqual(events, [{ species: 19, volume: .55 }])
  game.configure({ ...game.config, encounterCryVolume: 0 })
  game.spawn('Rattata')
  game.configure({ ...game.config, encounterCryVolume: 24, encounterCryEnabled: false })
  game.spawn('Rattata')
  assert.equal(events.length, 1)
  game.configure({ ...game.config, encounterCryEnabled: true })
  game.spawn('Rattata')
  assert.deepEqual(events.at(-1), { species: 19, volume: .24 })
})

test('imported capture rules and overlay switches survive restart; Pheromosa stays special', () => {
  const catalog = [{ id: 19, name: 'Rattata' }, { id: 795, name: 'Pheromosa' }]
  const game = createGame({ catalog, now: () => 0, random: () => .5 })
  assert.throws(() => game.setSpeciesRules('rarity', { species: { 795: { rarity: 'common' } } }))
  game.spawn('Pheromosa')
  assert.equal(game.currentEncounter().specialTag, 'ultraBeast')
  game.setSpeciesRules('catch', { species: { 19: { rate: 10, percentages: [100, 100, 100] } } })
  game.configure({ ...game.config, showPokemonName: false, showViewerName: true })
  const next = createGame({ catalog, now: () => 0, random: () => .5, progress: game.progress() })
  assert.equal(next.overlay('companions').config.showPokemonName, false)
  assert.equal(next.overlay('companions').config.showViewerName, true)
  next.chat('A', '!poke join')
  next.spawn('Rattata')
  assert.equal(next.encounterDifficulty('Rattata', 'es'), 'Muy difícil')
  assert.equal(next.chat('A', '!catch'), 'caught')
})

test('Shiny Dust unlocks later evolved forms and the trailing shiny summon alias', () => {
  const catalog = [{ id: 19, name: 'Rattata', shiny: true }, { id: 20, name: 'Raticate', shiny: true }]
  const game = createGame({ catalog, now: () => 1, progress: { viewers: { A: { collection: { Rattata: 0 }, shinyDust: 1, rareCandies: 30 } } } })
  assert.equal(game.chat('A', '!summon Rattata'), 'summoned')
  assert.equal(game.chat('A', '!shiny'), 'shinyConverted')
  assert.equal(game.chat('A', '!summon Rattata shiny'), 'summoned')
  assert.equal(game.chat('A', '!summon Rattata'), 'summoned')
  assert.equal(game.chat('A', '!candy 30'), 'candyUsed')
  assert.equal(game.chat('A', '!summon Raticate shiny'), 'summoned')
  const restored = createGame({ catalog, now: () => 1, progress: game.progress() })
  assert.equal(restored.chat('A', '!summon Raticate shiny'), 'summoned')
  assert.equal(restored.snapshot().viewers.A.shinyDust, 0)
})

test('vitamins persist, release allocations on reset and preserve legacy DNA training', () => {
  const game = createGame({now:()=>1000,catalog:[{id:19,name:'Rattata'}],progress:{viewers:{
    a:{collection:{Rattata:0},pokeDollars:2500,dnaBoosters:{Rattata:2}}
  }}})
  assert.equal(game.fulfillOrder({id:'vitamin',viewerId:'a',item:'vitamin-complex',price:2500}),'purchased')
  assert.equal(game.train('a','Rattata','apply','-'),'trainingUpdated')
  assert.equal(game.train('a','Rattata','plus','attack'),'trainingUpdated')
  assert.equal(game.progress().viewers.a.training['19'].allocations['19'].attack,3)
  assert.equal(game.train('a','Rattata','reset','-'),'trainingUpdated')
  const row=game.progress().viewers.a
  assert.equal(row.training['19'].points,13)
  assert.deepEqual(row.training['19'].allocations['19'],{})
  assert.equal(row.vitamins,0)
})

test('training applies several vitamins and saves a complete allocation atomically', () => {
  const game = createGame({catalog:[{id:19,name:'Rattata'}],progress:{viewers:{
    a:{collection:{Rattata:0},vitamins:10}
  }}})
  for (const command of ['!training apply 4 Rattata', '!training save 2,1,1,0,0,0 Rattata']) {
    const action = parseTrainingCommand(command)
    assert.ok(action)
    assert.equal(game.train('a', action.pokemon, action.operation, action.value), 'trainingUpdated')
  }
  assert.equal(game.train('a','Rattata','apply','7'),'trainingUnavailable')
  assert.equal(game.train('a','Rattata','save','2,1,1,0,0,1'),'trainingUnavailable')
  assert.equal(game.train('a','Rattata','save','0,26,0,0,0,0'),'trainingUnavailable')
  const viewer = game.progress().viewers.a
  assert.equal(viewer.vitamins,6)
  assert.equal(viewer.training['19'].points,4)
  assert.deepEqual(viewer.training['19'].allocations['19'],{hp:2,attack:1,defense:1,specialAttack:0,specialDefense:0,speed:0})
})

test('vitamin allocations can train and retain Support within the existing budget', () => {
  const game = createGame({ catalog: [{ id: 19, name: 'Rattata' }], progress: { viewers: {
    a: { collection: { Rattata: 0 }, vitamins: 75 }
  } } })
  for (const command of ['!training apply 75 Rattata', '!training save 25,25,0,0,0,0,25 Rattata']) {
    const action = parseTrainingCommand(command)
    assert.ok(action)
    assert.equal(game.train('a', action.pokemon, action.operation, action.value), 'trainingUpdated')
  }
  assert.equal(game.train('a', 'Rattata', 'save', '25,25,1,0,0,0,25'), 'trainingUnavailable')
  assert.equal(game.train('a', 'Rattata', 'save', '0,0,0,0,0,0,26'), 'trainingUnavailable')
  assert.equal(game.train('a', 'Rattata', 'save', '25,0,0,0,0,0'), 'trainingUpdated')
  assert.equal(game.progress().viewers.a.training['19'].allocations['19'].supportPower, 25)
})

test('Shiny Dust upgrades the active companion once, preserving XP and its normal dex entry', () => {
  const catalog = [{ id: 19, name: 'Rattata', shiny: true }]
  const game = createGame({ catalog, now: () => 0, progress: { viewers: { A: { collection: { Rattata: 120 }, pokeDollars: 1_000_000 } } } })
  assert.equal(game.fulfillOrder({ id: 'dust', viewerId: 'A', item: 'shiny-dust', price: 1_000_000 }), 'purchased')
  assert.equal(game.chat('A', '!shiny'), 'shinySummonFirst')
  assert.equal(game.chat('A', '!summon Rattata'), 'summoned')
  assert.equal(game.chat('A', '!shiny'), 'shinyConverted')
  assert.equal(game.chat('A', '!shiny'), 'shinyAlreadyOwned')
  const { A } = game.snapshot().viewers
  assert.equal(A.active.key, 'Rattata ✦')
  assert.equal(A.shinyDust, 0)
  assert.equal(A.pokeDollars, 0)
  assert.equal(A.collection['Rattata ✦'], 120)
  assert.equal(A.collection.Rattata, 120)
})

test('a duplicate held item grants half the configured price while summoned', () => {
  let now = 0
  const rolls = [.5, 0, 0, .5]
  const game = createGame({ now: () => now, random: () => rolls.shift() ?? .5, catalog: [{ id: 19, name: 'Rattata' }],
    progress: { config: { summonMoneyPerMinute: 0, shopPrices: { 'sitrus-berry': 4200 } }, viewers: { A: { collection: { Rattata: 0 }, heldItems: ['sitrus-berry'] } } } })
  assert.equal(game.chat('A', '!summon Rattata'), 'summoned')
  now = 60_000
  const { A } = game.snapshot().viewers
  assert.equal(A.pokeDollars, 2100)
  assert.deepEqual(A.heldItems, ['sitrus-berry'])
  assert.equal(A.active.pickup.money, 2100)
})

test('battle performance adds XP and money independently of the win bonus', () => {
  const game = createGame({ now: () => 0, catalog: [{ id: 19, name: 'Rattata' }, { id: 52, name: 'Meowth' }],
    progress: { config: { battleMoneyPerWin: 1000, battleXpPercentPerWin: 25 }, viewers: { A: { collection: { Rattata: 0 } }, B: { collection: { Meowth: 0 } } } } })
  assert.equal(game.recordBattle(['A', 'B'], 'A', 'Rattata', [
    { viewerId: 'A', speciesKey: 'Rattata', damageFraction: .6, knockouts: 1 },
    { viewerId: 'B', speciesKey: 'Meowth', damageFraction: .4 }
  ]), 1000)
  const { A, B } = game.progress().viewers
  assert.equal(A.pokeDollars, 1475)
  assert.equal(B.pokeDollars, 200)
  assert.ok(A.collection.Rattata > B.collection.Meowth && B.collection.Meowth > 0)
})

test('regional forms evolve within their own line and do not unlock from the original', () => {
  const catalog = [{ id: 19, name: 'Rattata' }, { id: 20, name: 'Raticate' },
    { id: 10091, name: 'Alolan Rattata' }, { id: 10092, name: 'Alolan Raticate' }]
  const game = createGame({ catalog, now: () => 0, progress: { viewers: { A: { collection: {} } } } })
  assert.equal(game.grantAdmin({ viewerId: 'A', kind: 'pokemon', item: 'Rattata', amount: 1 }), true)
  assert.equal(game.chat('A', '!summon alolan rattata'), 'missingCreature')
  assert.equal(game.grantAdmin({ viewerId: 'A', kind: 'pokemon', item: 'Alolan Rattata', amount: 1 }), true)
  assert.equal(game.chat('A', '!summon alolan rattata'), 'summoned')
  assert.equal(game.grantAdmin({ viewerId: 'A', kind: 'candy', amount: 30 }), true)
  assert.equal(game.chat('A', '!candy 30'), 'candyUsed')
  const { collection } = game.progress().viewers.A
  assert.equal(collection['Alolan Raticate'], xpAtLevel(31))
  assert.equal(collection.Rattata, 0)
  assert.equal(collection.Raticate, undefined)
})

test('raid reward odds roll independently for each distinct viewer and default to guaranteed', () => {
  const draws = [.2, .8]
  const game = createGame({ random: () => draws.shift(), progress: { viewers: { A: { collection: {} }, B: { collection: {} } } } })
  game.setRaidRewards([{ kind: 'money', amount: 100 }, { kind: 'candy', amount: 2, chance: 50 }, { kind: 'dust', amount: 1, chance: 0 }])
  game.grantRaidRewards(['A', 'A', 'B'])
  const { A, B } = game.progress().viewers
  assert.equal(A.pokeDollars, 100)
  assert.equal(B.pokeDollars, 100)
  assert.equal(A.rareCandies, 2)
  assert.equal(B.rareCandies ?? 0, 0)
  assert.equal(A.shinyDust ?? 0, 0)
  assert.throws(() => game.setRaidRewards([{ kind: 'candy', amount: 1, chance: 101 }]), /Invalid raid rewards/)
})

test('difficulty scales configured drops and rolls one Mega Stone at the fixed odds', () => {
  for (const [difficulty, chance, money, candy] of [['easy', .05, 50, 1], ['medium', .12, 100, 2], ['hard', .20, 200, 4]]) {
    for (const [draw, stones] of [[chance - .001, 1], [chance + .001, 0]]) {
      const oldStoneDrop = { kind: 'material', item: 'raw-mega-stone', amount: 99, chance: 100 }
      const game = createGame({ random: () => draw, progress: {
        config: { raidTmChance: 0, raidRewards: [oldStoneDrop] }, viewers: { A: { collection: {} } }
      } })
      game.setRaidRewards([{ kind: 'money', amount: 100 }, { kind: 'candy', amount: 2 }, oldStoneDrop])
      assert.deepEqual(game.grantRaidRewards(['A', 'A'], [oldStoneDrop], false, difficulty), stones ? ['A'] : [])
      const { A } = game.progress().viewers
      assert.equal(A.pokeDollars, money)
      assert.equal(A.rareCandies, candy)
      assert.equal(A.materials?.['raw-mega-stone'] ?? 0, stones)
    }
  }
})

test('streamer grants persist with inventory and reject invalid changes', () => {
  const catalog = [{ id: 19, name: 'Rattata', shiny: true }]
  const game = createGame({ catalog, progress: { viewers: { A: { collection: {} } } } })
  const grant = (kind, item, amount, viewerId = 'A') => game.grantAdmin({ viewerId, kind, item, amount })
  assert.equal(grant('money', '', 5000, 'missing'), false)
  assert.equal(grant('money', '', -5000), false)
  assert.equal(grant('money', '', 5000), true)
  assert.equal(grant('pokemon', 'Rattata ✦', 1), true)
  assert.equal(grant('pokemon', 'Rattata ✦', 1), false)
  assert.equal(grant('held', 'sitrus-berry', 1), true)
  assert.equal(grant('tracker', '', 2), true)
  const viewer = createGame({ catalog, progress: game.progress() }).progress().viewers.A
  assert.equal(viewer.pokeDollars, 5000)
  assert.deepEqual(viewer.collection, { 'Rattata ✦': 0 })
  assert.deepEqual(viewer.heldItems, ['sitrus-berry'])
  assert.equal(viewer.legendaryTrackers, 2)
})

test('the base legendary hatch threshold is 0.5% and eggs exclude evolved species', () => {
  const catalog = [
    { id: 19, name: 'Rattata' }, { id: 20, name: 'Raticate' }, { id: 10114, name: 'Alolan Exeggutor' },
    { id: 150, name: 'Mewtwo', legendary: true }, { id: 790, name: 'Cosmoem', legendary: true }, { id: 151, name: 'Mew' },
    { id: 1, name: 'Bulbasaur' }, { id: 147, name: 'Dratini' }
  ]
  for (const [roll, expected] of [[.004999, 'Mewtwo'], [.005, 'Rattata']]) {
    const draws = [roll, .9999]
    const game = createGame({ catalog, now: () => 0, random: () => draws.shift() ?? .5,
      progress: { viewers: { A: { collection: {}, pokeDollars: 5000 } } } })
    assert.equal(game.fulfillOrder({ id: 'egg', viewerId: 'A', item: 'poke-egg' }), 'purchased')
    assert.equal(game.shopHatch('egg').name, expected)
    assert.equal(game.shopHatch('egg').rarity, expected === 'Mewtwo' ? 'legendary' : 'common')
    assert.throws(() => game.spawn('Alolan Exeggutor'), /Invalid wild creature/)
  }
})

test('Exeggcute unlocks both evolutions and shares later XP with Alolan Exeggutor', () => {
  const catalog = [{ id: 102, name: 'Exeggcute' }, { id: 103, name: 'Exeggutor' }, { id: 10114, name: 'Alolan Exeggutor' }]
  const game = createGame({ catalog, now: () => 0, progress: { viewers: { A: { collection: { Exeggcute: xpAtLevel(30) }, rareCandies: 2 } } } })
  assert.equal(game.chat('A', '!summon exeggcute', 'A', 'twitch'), 'summoned')
  assert.equal(game.chat('A', '!candy', 'A', 'kick'), 'candyUsed')
  const first = game.progress().viewers.A.collection
  assert.equal(first.Exeggutor, xpAtLevel(31))
  assert.equal(game.chat('A', '!summon alolan exeggutor'), 'summoned')
  assert.equal(first['Alolan Exeggutor'], xpAtLevel(31))
  assert.equal(game.chat('A', '!candy', 'A', 'kick'), 'candyUsed')
  const second = game.progress().viewers.A.collection
  assert.equal(second.Exeggutor, xpAtLevel(32))
  assert.equal(second['Alolan Exeggutor'], xpAtLevel(32))
})

test('a shared regional branch migrates the highest level and both training budgets once', () => {
  const catalog = [{ id: 102, name: 'Exeggcute' }, { id: 103, name: 'Exeggutor' }, { id: 10114, name: 'Alolan Exeggutor' }]
  const game = createGame({ catalog, progress: { viewers: { A: {
    collection: { Exeggutor: xpAtLevel(32), 'Alolan Exeggutor': xpAtLevel(45) },
    vitamins: 3,
    training: { 102: { points: 50, stats: { attack: 20 } }, 10114: { points: 32, stats: { attack: 8, specialAttack: 12 } } }
  } } } })
  const viewer = game.progress().viewers.A
  for (const name of ['Exeggcute', 'Exeggutor', 'Alolan Exeggutor']) assert.equal(viewer.collection[name], xpAtLevel(45))
  assert.equal(viewer.training[102].points, 75)
  assert.equal(viewer.training[102].stats.attack, 25)
  assert.equal(viewer.training[102].stats.specialAttack, 12)
  assert.equal(viewer.training[10114], undefined)
  assert.equal(viewer.vitamins, 10)
  const restarted = createGame({ catalog, progress: game.progress() })
  assert.deepEqual(restarted.progress().viewers.A.training, viewer.training)
  assert.equal(restarted.progress().viewers.A.vitamins, 10)
})

test('a Poké Egg hatches only a regular base species and keeps its receipt across restart', () => {
  const catalog = [{ id: 150, name: 'Mewtwo', legendary: true }, { id: 151, name: 'Mew' },
    { id: 793, name: 'Nihilego' }, { id: 984, name: 'Great Tusk' },
    { id: 19, name: 'Rattata' }, { id: 20, name: 'Raticate' }]
  const options = { catalog, now: () => 0, random: () => .5 }
  const game = createGame({ ...options, progress: { viewers: { A: { collection: {}, pokeDollars: 11000 } } } })
  const order = { id: 'egg', viewerId: 'A', item: 'poke-egg', price: 5000 }
  assert.equal(game.fulfillOrder(order), 'purchased')
  assert.deepEqual(game.shopHatch('egg'), { id: 19, name: 'Rattata', rarity: 'common', duplicate: false, xp: 0, rules: 5 })
  const restarted = createGame({ ...options, progress: game.progress() })
  restarted.acknowledgeOrders(['egg'])
  const replay = createGame({ ...options, progress: restarted.progress() })
  assert.equal(replay.fulfillOrder(order), 'purchased')
  assert.equal(replay.progress().viewers.A.pokeDollars, 6000)
  assert.deepEqual(restarted.shopHatch('egg'), game.shopHatch('egg'))
  assert.deepEqual(restarted.progress().viewers.A.collection, { Rattata: 0 })
  assert.equal(restarted.progress().viewers.A.pokeDollars, 6000)
  assert.equal(restarted.fulfillOrder({ ...order, id: 'egg-two' }), 'purchased')
  assert.equal(restarted.shopHatch('egg-two').duplicate, true)
  assert.ok(restarted.progress().viewers.A.collection.Rattata > 0)
})

test('Legendary Tracker survives restart, protects the last five minutes and is unavailable during battle', () => {
  let time = 0
  const options = { now: () => time, random: () => 0, catalog: [
    { id: 19, name: 'Rattata' }, { id: 151, name: 'Mew' }, { id: 150, name: 'Mewtwo', legendary: true }] }
  const game = createGame({ ...options, progress: { viewers: { A: { collection: {}, pokeDollars: 210000 } } } })
  for (const id of ['first', 'second']) assert.equal(game.fulfillOrder({ id, viewerId: 'A', item: 'legendary-tracker', price: 100000 }), 'purchased')
  const ordinary = game.schedule()
  time = ordinary - 60_000
  game.setBattleActive(true)
  assert.equal(game.chat('A', '!legendaryticket'), 'battleLocked')
  assert.equal(game.progress().viewers.A.legendaryTrackers, 2)
  game.setBattleActive(false)
  assert.equal(game.chat('A', '!legendaryticket'), 'trackerUsed')
  assert.equal(game.chat('A', '!legendaryticket'), 'trackerQueued')
  assert.equal(game.schedule(), time + 300_000)
  const restarted = createGame({ ...options, progress: game.progress() })
  assert.equal(restarted.progress().viewers.A.legendaryTrackers, 1)
  time = restarted.schedule()
  assert.equal(restarted.currentEncounter().name, 'Mewtwo')
})

test('an existing viewer with no Pokémon can claim a starter without a community reset', () => {
  const catalog = [{ id: 1, name: 'Bulbasaur' }, { id: 150, name: 'Mewtwo', legendary: true }]
  const game = createGame({ catalog, streamStarters: true, random: () => 0, progress: { viewers: {
    'kick:1': { balls: { normal: 0 }, collection: {}, pokeDollars: 42 }
  } } })
  assert.equal(game.chat('kick:1', '!poke join', 'Viewer', 'kick'), 'joined')
  assert.equal(game.starterName('kick:1'), 'Bulbasaur')
  assert.equal(game.chat('kick:1', '!poke join', 'Viewer', 'kick'), 'alreadyJoined')
  assert.equal(game.progress().viewers['kick:1'].pokeDollars, 42)
  assert.equal(game.progress().viewers['kick:1'].balls.normal, 0)
})

test('the legendary encounter slider supports zero and guaranteed odds', () => {
  const catalog = [{ id: 1, name: 'Bulbasaur' }, { id: 150, name: 'Mewtwo', legendary: true }]
  for (const [legendaryChancePercent, expected] of [[0, 'Bulbasaur'], [100, 'Mewtwo']]) {
    let now = 0
    const game = createGame({ catalog, now: () => now, random: () => 0, progress: { config: { legendaryChancePercent } } })
    now += 30 * 60_000
    assert.equal(game.snapshot().encounter.name, expected)
  }
})

test('DNA Booster purchases affect both variants and use a shared cap', () => {
  const viewerId = 'twitch:4'
  const game = createGame({ progress: { viewers: { [viewerId]: { collection: { Brasa: 0, 'Brasa ✦': 0 },
    dnaBoosters: { Brasa: 9 }, pokeDollars: 30_000 } } } })
  const buy = (id, speciesKey) => game.fulfillOrder({ id, viewerId, item: 'dna-booster', speciesKey })
  assert.equal(buy('1', 'Brasa'), 'purchased')
  assert.equal(buy('1', 'Brasa'), 'purchased')
  assert.equal(buy('2', 'Brasa'), 'maxed')
  assert.equal(buy('3', 'Gota'), 'unavailable')
  assert.equal(buy('4', 'Brasa ✦'), 'maxed')
  const saved = game.progress().viewers[viewerId]
  assert.deepEqual(saved.dnaBoosters, { Brasa: 10 })
  assert.equal(saved.pokeDollars, 20_000)
})

test('DNA purchases share one cap across an evolution branch and survive reconnecting', () => {
  const id = 'kick:4'
  const catalog = [{ id: 79, name: 'Slowpoke', shiny: true }, { id: 80, name: 'Slowbro', shiny: true }, { id: 199, name: 'Slowking', shiny: true }]
  const game = createGame({ catalog, progress: { viewers: { [id]: {
    collection: { Slowpoke: xpAtLevel(16), 'Slowpoke ✦': 0 },
    dnaBoosters: { Slowpoke: 4, Slowbro: 3 }, pokeDollars: 50_000
  } } } })
  const buy = (idempotencyKey, speciesKey, quantity) => game.fulfillOrder({ id: idempotencyKey, viewerId: id, item: 'dna-booster', speciesKey, quantity })
  assert.equal(buy('too-many', 'Slowking', 4), 'maxed')
  assert.equal(buy('shared', 'Slowking', 3), 'purchased')
  assert.equal(buy('cap', 'Slowpoke'), 'maxed')
  const reopened = createGame({ catalog, progress: game.progress() })
  assert.equal(reopened.fulfillOrder({ id: 'shared', viewerId: id, item: 'dna-booster', speciesKey: 'Slowking', quantity: 3 }), 'purchased')
  const viewer = reopened.progress().viewers[id]
  for (const key of ['Slowpoke', 'Slowbro', 'Slowking']) assert.equal(reopened.dnaCount(viewer, key), 10)
  assert.equal(reopened.dnaCount(viewer, 'Slowpoke ✦'), 10)
  assert.equal(viewer.pokeDollars, 20_000)
})

test('an erased viewer cannot be recreated by chat after a restart', () => {
  const game = createGame({ progress: { viewers: { 'twitch:1': { collection: { Brasa: 120 } } } } })
  const erased = { viewer_id: 'twitch:1', generation: 1, active: 0 }
  assert.equal(game.applyErasure(erased), true)
  assert.equal(game.applyErasure(erased), false)
  const reopened = createGame({ progress: game.progress() })
  assert.equal(reopened.chat('twitch:1', '!poke join'), '')
  assert.equal(reopened.snapshot().viewers['twitch:1'], undefined)
  assert.equal(reopened.applyErasure({ ...erased, generation: 2, active: 1 }), true)
  reopened.chat('twitch:1', '!poke join')
  assert.equal(reopened.applyErasure(erased), false)
  assert.deepEqual(reopened.snapshot().viewers['twitch:1'].collection, {})
})

test('shop retry after restart neither charges nor delivers twice', () => {
  const order = { id: 'retry', viewerId: 'twitch:1', item: 'sitrus-berry' }
  const game = createGame({ progress: { viewers: { 'twitch:1': { collection: {}, pokeDollars: 8000 } } } })
  assert.equal(game.fulfillOrder(order), 'purchased')
  const reopened = createGame({ progress: game.progress() })
  assert.equal(reopened.fulfillOrder(order), 'purchased')
  assert.equal(reopened.fulfillOrder({ ...order, id: 'separate' }), 'owned')
  assert.deepEqual(reopened.progress().viewers['twitch:1'].heldItems, ['sitrus-berry'])
  assert.equal(reopened.progress().viewers['twitch:1'].pokeDollars, 5500)
})

test('the desktop shop denies insufficient funds and preserves inventory', () => {
  const viewerId = 'twitch:1'
  const game = createGame({ progress: { viewers: { [viewerId]: { collection: {}, balls: { normal: 5 }, pokeDollars: 99 } } } })
  assert.equal(game.fulfillOrder({ id: 'first', viewerId, item: 'poke-ball' }), 'funds')
  assert.equal(game.fulfillOrder({ id: 'second', viewerId, item: 'poke-ball', price: 0 }), 'unavailable')
  assert.equal(game.progress().viewers[viewerId].pokeDollars, 99)
  assert.equal(game.progress().viewers[viewerId].balls.normal, 5)
})

test('bulk purchases use the current unit price and deliver the entire order once', () => {
  const viewerId = 'twitch:1'
  const game = createGame({ progress: { viewers: { [viewerId]: { collection: {}, balls: { normal: 5 }, pokeDollars: 500 } } } })
  const order = { id: 'bulk', viewerId, item: 'poke-ball', price: 100, quantity: 3 }
  assert.equal(game.fulfillOrder({ ...order, id: 'stale', price: 90 }), 'repriced')
  assert.equal(game.fulfillOrder({ ...order, id: 'too-many', quantity: 6 }), 'funds')
  assert.equal(game.fulfillOrder({ ...order, id: 'unique', item: 'sitrus-berry' }), 'unavailable')
  assert.equal(game.fulfillOrder(order), 'purchased')
  assert.equal(createGame({ progress: game.progress() }).fulfillOrder(order), 'purchased')
  assert.equal(game.progress().viewers[viewerId].pokeDollars, 200)
  assert.equal(game.progress().viewers[viewerId].balls.normal, 8)
})

test('Master Balls cost 500,000 by default and use the configured purchase price', () => {
  const viewerId = 'twitch:1'
  const game = createGame({ progress: { viewers: { [viewerId]: {
    collection: {}, balls: { normal: 5, great: 0, ultra: 0, master: 0 }, pokeDollars: 1_000_000
  } } } })
  const order = { viewerId, item: 'master-ball', price: 500_000 }
  assert.equal(game.config.shopPrices['master-ball'], 500_000)
  assert.equal(game.fulfillOrder({ ...order, id: 'first' }), 'purchased')
  game.setShopPrices({ ...game.config.shopPrices, 'master-ball': 450_000 })
  assert.equal(game.fulfillOrder({ ...order, id: 'stale' }), 'repriced')
  assert.equal(game.fulfillOrder({ ...order, id: 'second', price: 450_000 }), 'purchased')
  assert.equal(game.ballInventory(viewerId).master, 2)
  assert.equal(game.progress().viewers[viewerId].pokeDollars, 50_000)
})

test('a configured battle prize pays only the winner of a completed contested round', () => {
  const game = createGame({ progress: { viewers: {
    A: { collection: { Brasa: 0 }, pokeDollars: 10 },
    B: { collection: { Gota: 0 }, pokeDollars: 10 }
  } } })
  assert.equal(game.config.battleMoneyPerWin, 5000)
  assert.throws(() => game.configure({ ...game.config, battleMoneyPerWin: -1 }))
  game.configure({ ...game.config, battleMoneyPerWin: 250 })
  assert.equal(game.recordBattle(['A', 'B'], null), 0)
  assert.equal(game.recordBattle(['A'], 'A'), 0)
  assert.equal(game.recordBattle(['A', 'B', 'B'], 'A', 'Brasa'), 250)
  assert.equal(game.progress().viewers.A.pokeDollars, 260)
  assert.equal(game.progress().viewers.B.pokeDollars, 10)
  assert.equal(createGame({ progress: game.progress() }).config.battleMoneyPerWin, 250)
})

test('capture rates vary by species and ball, with guaranteed Master Ball', () => {
  assert.ok(catchChance('normal', 19) > catchChance('normal', 1))
  assert.ok(catchChance('ultra', 1) > catchChance('great', 1))
  assert.equal(catchChance('normal', 150, true), .01)
  assert.equal(catchChance('master', 150, true), 1)
})

test('streamer capture settings apply to throws and persist without changing Master Ball', () => {
  const percentages = Object.fromEntries(captureCategories.map(({ id, defaults }) => [id, [...defaults]]))
  percentages.superEasy[0] = 0
  const catalog = [{ id: 19, name: 'Rattata' }]
  const game = createGame({ catalog, random: () => 0 })
  game.setCapturePercentages(percentages)
  game.chat('player', '!poke join')
  game.spawn('Rattata')
  assert.equal(game.chat('player', '!catch'), 'escaped')
  assert.throws(() => game.setCapturePercentages({ ...percentages, superEasy: [101, 56, 75] }))
  assert.deepEqual(createGame({ catalog, progress: game.progress() }).config.capturePercentages, percentages)
  assert.equal(catchChance('master', 19, false, percentages), 1)
})

test('valid misses boost the next throw for the same viewer and encounter', () => {
  const catalog = [{ id: 359, name: 'Absol' }, { id: 374, name: 'Beldum' }, { id: 150, name: 'Mewtwo', legendary: true }]
  assert.ok(['Difícil', 'Muy difícil'].includes(catchDifficulty(359)))
  assert.equal(catchDifficulty(374), 'Muy difícil')
  for (const [species, throws] of [['Absol', 5], ['Beldum', 5], ['Mewtwo', 10]]) {
    const game = createGame({ catalog, random: () => .9999, progress: { viewers: {
      'twitch:1': { collection: {}, balls: { normal: 10, great: 1, ultra: 0 } },
      'kick:2': { collection: {}, balls: { normal: 10, great: 1 } }
    } } })
    assert.equal(game.forceWildEncounter(species), 204)
    for (let misses = 0; misses < throws - 1; misses++) {
      assert.equal(game.chat('twitch:1', '!catch ultra'), 'noBalls')
      assert.equal(game.chat('twitch:1', '!catch normal'), 'escaped')
    }
    assert.equal(game.chat('kick:2', '!catch great'), 'escaped')
    assert.equal(game.chat('twitch:1', '!catch great'), 'caught')
    assert.equal(game.ballInventory('twitch:1').normal, 11 - throws)
    assert.equal(game.ballInventory('twitch:1').great, 0)
    assert.equal(game.chat('twitch:1', '!catch'), 'alreadyCaught')
    assert.equal(game.forceWildEncounter(species), 204)
    assert.equal(game.chat('twitch:1', '!catch normal'), 'escaped')
  }
  assert.ok(catchChanceAfterMisses('normal', 359, false, 0) > catchChance('normal', 359))
  for (let misses = 0; misses < 4; misses++) {
    assert.ok(catchChanceAfterMisses('great', 359, false, misses) > catchChanceAfterMisses('normal', 359, false, misses))
    assert.equal(catchChanceAfterMisses('master', 359, false, misses), 1)
  }
})

test('the regular pool excludes legendary, mythical, Ultra Beast, and Paradox species', () => {
  const catalog = [
    { id: 19, name: 'Rattata' }, { id: 150, name: 'Mewtwo', legendary: true },
    { id: 151, name: 'Mew' }, { id: 793, name: 'Nihilego' },
    { id: 804, name: 'Naganadel' }, { id: 984, name: 'Great Tusk' }
  ]
  let time = 0
  const game = createGame({ catalog, now: () => time, random: () => .999,
    progress: { config: { legendaryChancePercent: 0 } } })
  time = game.schedule()
  assert.equal(game.snapshot().encounter.name, 'Rattata')
  assert.equal(game.snapshot().encounter.specialTag, null)
  game.queueLegendary('Naganadel')
  time = game.schedule()
  assert.equal(game.snapshot().encounter.specialTag, 'ultraBeast')
  assert.equal(game.snapshot().encounter.endsAt - time, 300_000)
  game.spawn('Great Tusk')
  assert.equal(game.snapshot().encounter.specialTag, 'paradox')
  game.spawn('Mew')
  assert.equal(game.snapshot().encounter.specialTag, 'mythical')
})

test('a scheduled legendary survives restart and appears at level 1 for five minutes', () => {
  let time = 0
  const catalog = [{ id: 19, name: 'Rattata' }, { id: 20, name: 'Raticate' }, { id: 150, name: 'Mewtwo', legendary: true }]
  const first = createGame({ catalog, now: () => time })
  assert.throws(() => first.spawn('Raticate'))
  first.queueLegendary('Mewtwo')
  const game = createGame({ catalog, progress: first.progress(), now: () => time, random: () => .5 })
  time = game.schedule()
  const spawned = game.snapshot().encounter
  assert.equal(spawned.name, 'Mewtwo')
  assert.equal(spawned.level, 1)
  assert.equal(spawned.endsAt - time, 300_000)
  assert.equal(game.snapshot().nextLegendary, undefined)
})

test('linked accounts share one summon and candy evolution replaces the sprite in the same layer', () => {
  const twitch = 'twitch:1'
  const kick = 'kick:2'
  const catalog = [{ id: 884, name: 'Duraludon' }, { id: 1018, name: 'Archaludon' }]
  const diagnostics = []
  const game = createGame({ catalog, onSummonChange: change => diagnostics.push(change), progress: { viewers: {
    [twitch]: { collection: { Duraludon: xpAtLevel(30) }, rareCandies: 1 },
    [kick]: { collection: { Duraludon: xpAtLevel(30) }, rareCandies: 1 }
  } } })
  assert.equal(game.chat(twitch, '!summon duraludon', 'Viewer', 'twitch'), 'summoned')
  assert.equal(game.chat(kick, '!summon duraludon', 'Viewer', 'kick'), 'summoned')
  const before = game.overlay('companions').viewers[twitch].active.layer
  game.linkKickViewer(kick, twitch)
  const web = { sharedSummon: true }
  assert.equal(game.chat(twitch, '!candy', undefined, 'kick', web), 'candyUsed')
  const visible = game.overlay('companions').viewers
  assert.deepEqual(Object.keys(visible), [twitch])
  assert.equal(visible[twitch].active.key, 'Archaludon')
  assert.equal(visible[twitch].active.layer, before)
  assert.equal(game.chat(twitch, '!summon out', undefined, 'kick', web), 'removed')
  assert.deepEqual(game.overlay('companions').viewers, {})
  assert.equal(diagnostics.filter(change => change.event === 'evolved').length, 1)
})

test('Rare Candy levels the owned variant and preserves candy at the cap', () => {
  const game = createGame({ progress: { viewers: { a: { collection: { Brasa: xpAtLevel(49) }, rareCandies: 2 } } } })
  assert.equal(game.chat('a', '!candy'), 'candyNoSummon')
  assert.equal(game.chat('a', '!summon brasa'), 'summoned')
  assert.equal(game.chat('a', '!candy 0'), 'candyQuantity')
  assert.equal(game.chat('a', '!candy 2'), 'candyMaxLevel')
  assert.equal(game.chat('a', '!caramelo 1'), 'candyUsed')
  assert.equal(game.chat('a', '!candy'), 'candyMaxLevel')
  assert.equal(game.progress().viewers.a.rareCandies, 1)
})

test('a real battle blocks game commands and never catches up paused summon rewards', () => {
  let time = 0
  const game = createGame({ now: () => time, random: () => 0, progress: { viewers: {
    viewer: { collection: { Brasa: 0 }, rareCandies: 2 }
  } } })
  assert.equal(game.chat('viewer', '!summon brasa', 'Viewer', 'twitch'), 'summoned')
  game.setBattleActive(true)
  time = 120_000
  assert.equal(game.chat('viewer', '!candy 2', 'Viewer', 'twitch'), 'battleLocked')
  assert.equal(game.chat('viewer', '!summon out', 'Viewer', 'twitch'), 'battleLocked')
  assert.equal(game.snapshot().viewers.viewer.metrics.summonSeconds, 0)
  assert.equal(game.snapshot().viewers.viewer.rareCandies, 2)
  game.setBattleActive(false)
  time += 1000
  assert.equal(game.snapshot().viewers.viewer.metrics.summonSeconds, 1)
  assert.equal(game.chat('viewer', '!candy 2', 'Viewer', 'twitch'), 'candyUsed')
  assert.equal(game.snapshot().viewers.viewer.rareCandies, 0)
})

test('Master Ball drops use one 0.01 percent roll per active minute and persist in inventory', () => {
  for (const [roll, expected] of [[.000099, 1], [.0001, 0]]) {
    let time = 0
    const values = [.5, .5, roll]
    const game = createGame({ now: () => time, random: () => values.shift() ?? .5,
      progress: { viewers: { A: { collection: { Brasa: 0 }, balls: { normal: 5, great: 0, ultra: 0, master: 0 } } } } })
    game.chat('A', '!summon brasa')
    time = 59_999
    assert.equal(game.snapshot().viewers.A.balls.master, 0)
    time = 60_000
    assert.equal(game.snapshot().viewers.A.balls.master, expected)
    const restarted = createGame({ progress: game.progress(), random: () => .99 })
    assert.equal(restarted.ballInventory('A').master, expected)
    restarted.spawn('Gota')
    assert.equal(restarted.chat('A', '!catch master'), expected ? 'caught' : 'noBalls')
    assert.equal(restarted.ballInventory('A').master, 0)
  }
})

test('Pickup boosts held-item drops without boosting the Master Ball roll', () => {
  const catalog = [{ id: 19, name: 'Rattata' }, { id: 4, name: 'Charmander' }]
  for (const [name, expected] of [['Rattata', 1], ['Charmander', 0]]) {
    let time = 0
    const game = createGame({ catalog, now: () => time, random: () => .03,
      progress: { viewers: { A: { collection: { [name]: 0 } } } } })
    assert.equal(game.chat('A', '!summon ' + name.toLowerCase()), 'summoned')
    time = 60_000
    const viewer = game.snapshot().viewers.A
    assert.equal(viewer.heldItems?.length ?? 0, expected)
    assert.equal(game.ballInventory('A')?.master ?? 0, 0)
  }
})

test('roaming rewards roll once per completed active minute and survive restart', () => {
  let time = 0
  const game = createGame({ now: () => time, random: () => 0,
    progress: { viewers: { A: { collection: { Brasa: 0 } } } } })
  game.chat('A', '!summon brasa')
  time = 59_000
  assert.equal(game.snapshot().viewers.A.rareCandies, undefined)
  time = 60_000
  const viewer = game.overlay('companions').viewers.A
  assert.deepEqual(viewer.active.pickup, { at: 60_000, candy: true, money: 200, masterBall: true })
  assert.equal(viewer.collection.Brasa, 480)
  const restarted = createGame({ progress: game.progress() })
  assert.equal(restarted.progress().viewers.A.rareCandies, 1)
  assert.equal(restarted.progress().viewers.A.pokeDollars, 200)
})

test('each battle win awards the same percentage of the winner’s current level span', () => {
  const game = createGame({ random: () => 0, progress: { viewers: {
    A: { collection: { Brasa: 5, 'Brasa ✦': 10 } },
    B: { collection: { Gota: 0 } }, C: { collection: { Musgo: 0 } }
  } } })
  game.recordBattle(['A', 'B', 'B', 'C'], 'A', 'Brasa ✦')
  const viewers = game.progress().viewers
  assert.deepEqual(viewers.A.collection, { Brasa: 5, 'Brasa ✦': 40 })
  assert.deepEqual(viewers.A.heldItems, ['sitrus-berry'])
  assert.equal(viewers.B.collection.Gota, 0)
  const veteran = createGame({ progress: { config: { battleXpPerOpponent: 120 }, viewers: {
    A: { collection: { Brasa: xpAtLevel(40) } }, B: { collection: { Gota: 0 } }
  } } })
  veteran.configure({ ...veteran.config, battleXpPercentPerWin: 50 })
  veteran.recordBattle(['A', 'B'], 'A', 'Brasa')
  assert.equal(veteran.progress().viewers.A.collection.Brasa, (xpAtLevel(40) + xpAtLevel(41)) / 2)
  assert.throws(() => veteran.configure({ ...veteran.config, battleXpPercentPerWin: 101 }))
})

test('stopping hides the encounter and summons, preserves XP and persists across restart', () => {
  let now = 0
  const game = createGame({ now: () => now, random: () => 0.02 })
  game.chat('viewer', '!poke join')
  game.spawn('Brasa')
  assert.equal(game.chat('viewer', '!catch'), 'caught')
  assert.equal(game.chat('viewer', '!summon brasa'), 'summoned')
  now = 5000
  game.setRunning(false)
  now = 60 * 60_000
  const saved = game.progress()
  const restarted = createGame({ now: () => now, progress: saved })
  assert.equal(game.snapshot().encounter, null)
  assert.equal(game.snapshot().viewers.viewer.active, null)
  assert.equal(saved.viewers.viewer.metrics.summonSeconds, 5)
  assert.equal(restarted.chat('viewer', '!summon brasa'), '')
  restarted.setRunning(true)
  assert.equal(restarted.schedule(), now + restarted.config.interval * 60_000)
  assert.equal(restarted.chat('viewer', '!summon brasa'), 'summoned')
})

test('evolution forms unlock at 16 and 31 and keep shared XP and evolve the active summon', () => {
  let now = 0
  const catalog = [{ id: 885, name: 'Dreepy' }, { id: 886, name: 'Drakloak' }, { id: 887, name: 'Dragapult' }]
  const saved = { config: { summonXpPerSecond: 1, summonXpTuned: true }, viewers: { owner: { collection: { Dreepy: xpAtLevel(16) - 1 } } } }
  const game = createGame({ catalog, progress: saved, now: () => now })
  assert.equal(game.chat('owner', '!summon drakloak'), 'missingCreature')
  assert.equal(game.chat('owner', '!summon dreepy'), 'summoned')
  now = 1000
  assert.equal(game.snapshot().viewers.owner.active.key, 'Drakloak')
  assert.equal(game.snapshot().viewers.owner.collection.Drakloak, xpAtLevel(16))
  assert.equal(game.chat('owner', '!summon drakloak'), 'summoned')
  now += 3000
  assert.deepEqual(game.snapshot().viewers.owner.collection, { Dreepy: xpAtLevel(16) + 3, Drakloak: xpAtLevel(16) + 3 })
  const high = createGame({ catalog, progress: { viewers: { owner: {
    collection: { Dreepy: xpAtLevel(31), Drakloak: xpAtLevel(17) }
  } } } })
  assert.deepEqual(high.snapshot().viewers.owner.collection, {
    Dreepy: xpAtLevel(31), Drakloak: xpAtLevel(31), Dragapult: xpAtLevel(31)
  })
  const evolvedSave = createGame({ catalog, progress: { viewers: { owner: { collection: { Drakloak: xpAtLevel(16) } } } } })
  assert.deepEqual(evolvedSave.snapshot().viewers.owner.collection, { Dreepy: xpAtLevel(16), Drakloak: xpAtLevel(16) })
})

test('branching forms unlock together at 16 and single direct evolutions unlock at 31', () => {
  const catalog = [{ id: 79, name: 'Slowpoke', shiny: true }, { id: 80, name: 'Slowbro', shiny: false },
    { id: 199, name: 'Slowking', shiny: true }, { id: 114, name: 'Tangela' }, { id: 465, name: 'Tangrowth' }]
  const game = createGame({ catalog, progress: { viewers: { owner: {
    collection: { Slowpoke: xpAtLevel(16), 'Slowpoke ✦': xpAtLevel(17), Tangela: xpAtLevel(30) },
  }, high: { collection: { Tangela: xpAtLevel(31) } } } } })
  const viewers = game.snapshot().viewers
  assert.equal(viewers.owner.collection.Slowbro, xpAtLevel(16))
  assert.equal(viewers.owner.collection.Slowking, xpAtLevel(16))
  assert.equal(viewers.owner.collection['Slowking ✦'], xpAtLevel(17))
  assert.equal(viewers.owner.collection['Slowbro ✦'], undefined)
  assert.equal(viewers.owner.collection.Tangrowth, undefined)
  assert.equal(viewers.high.collection.Tangrowth, xpAtLevel(31))
})

test('a linked account shares its catch, summon and candy across chats', () => {
  const game = createGame({ now: () => 1000, random: () => .25 })
  game.chat('linked-account', '!poke join', 'Viewer', 'twitch')
  game.spawn('Brasa')
  assert.equal(game.chat('linked-account', '!catch', 'Viewer', 'twitch'), 'caught')
  assert.equal(game.chat('linked-account', '!catch', 'Viewer', 'twitch'), 'alreadyCaught')
  assert.equal(game.chat('linked-account', '!catch', 'Viewer', 'kick'), 'alreadyCaught')
  assert.equal(game.snapshot().recentCaptures.length, 1)
  assert.equal(game.chat('linked-account', '!summon brasa', 'Viewer', 'twitch'), 'summoned')
  assert.equal(game.grantAdmin({ viewerId: 'linked-account', kind: 'candy', amount: 3 }), true)
  assert.equal(game.chat('linked-account', '!candy 3', 'Viewer', 'kick'), 'candyUsed')
  assert.equal(game.progress().viewers['linked-account'].collection.Brasa, xpAtLevel(4))
  assert.equal(game.chat('linked-account', '!summon brasa', 'Viewer', 'kick'), 'summoned')
  assert.equal(game.chat('linked-account', '!summon out', 'Viewer', 'twitch'), 'removed')
  assert.equal(game.chat('linked-account', '!summon brasa', 'Viewer', 'kick'), 'summoned')
})

test('a verified Kick link uses the Twitch record without doubling its inventory or active summon', () => {
  const game = createGame({ random: () => .25 })
  game.chat('twitch:22', '!poke join', 'Twitch viewer', 'twitch')
  game.chat('kick:87', '!poke join', 'Kick viewer', 'kick')
  game.spawn('Brasa')
  game.chat('twitch:22', '!catch', 'Twitch viewer', 'twitch')
  game.chat('kick:87', '!catch', 'Kick viewer', 'kick')
  game.chat('twitch:22', '!summon brasa', 'Twitch viewer', 'twitch')
  game.chat('kick:87', '!summon brasa', 'Kick viewer', 'kick')
  game.linkKickViewer('kick:87', 'twitch:22')
  const { viewers } = game.snapshot()
  assert.deepEqual(Object.keys(viewers), ['twitch:22'])
  assert.equal(viewers['twitch:22'].balls.normal, 4)
  assert.equal(viewers['twitch:22'].active.channel, 'twitch')
  assert.equal(game.chat('twitch:22', '!catch', 'Kick viewer', 'kick'), 'alreadyCaught')
  assert.equal(game.chat('twitch:22', '!summon brasa', 'Kick viewer', 'kick'), 'summoned')
})

test('automatic wild encounters can be disabled independently of manual spawning', () => {
  let now = 0
  const game = createGame({ now: () => now, random: () => .25, progress: { config: { wildEnabled: false } } })
  now = 60 * 60 * 1000
  assert.equal(game.currentEncounter(), null)
  game.spawn('Brasa')
  assert.equal(game.currentEncounter().name, 'Brasa')
})

test('manual spawn resets schedule and both viewers can catch', () => {
  let now = 0
  const game = createGame({ now: () => now, random: () => .25 })
  game.chat('A', '!poke join')
  game.chat('B', '!poke join')
  assert.equal(game.chat('A', '!poke join'), 'alreadyJoined')
  now = 28 * 60_000
  game.spawn('Brasa')
  assert.equal(game.snapshot().nextAt, 38 * 60_000)
  assert.equal(game.chat('A', '!catch'), 'caught')
  assert.equal(game.chat('B', '!catch'), 'caught')
  assert.equal(game.chat('A', '!catch'), 'alreadyCaught')
  assert.equal(game.snapshot().viewers.A.balls.normal, 4)
})

test('summons keep earning XP and money without chat activity', () => {
  let now = 0
  const game = createGame({ now: () => now, random: () => .25 })
  game.chat('A', '!poke join')
  game.spawn('Brasa')
  game.chat('A', '!catch')
  assert.equal(game.chat('A', '!summon brasa'), 'summoned')
  now = 1_100_000
  const viewer = game.snapshot().viewers.A
  assert.equal(viewer.active.key, 'Brasa')
  assert.equal(viewer.pokeDollars, 3600)
  assert.equal(viewer.collection.Brasa, 8800)
  assert.equal(viewer.metrics.summonSeconds, 1100)
  game.chat('A', '!summon brasa')
  assert.equal(game.chat('A', '!summon out'), 'removed')
  assert.equal(game.snapshot().viewers.A.collection.Brasa, 8800)
})

test('a viewer battle records one result per participant and keeps it across restart', () => {
  const game = createGame()
  for (const id of ['A', 'B', 'C']) game.chat(id, '!poke join')
  game.recordBattle(['A', 'B', 'B'], null)
  game.recordBattle(['A', 'B', 'B'], 'A')
  const saved = createGame({ progress: game.progress() }).snapshot().viewers
  assert.deepEqual(saved.A.metrics, { wins: 1, losses: 0, summonSeconds: 0 })
  assert.deepEqual(saved.B.metrics, { wins: 0, losses: 1, summonSeconds: 0 })
  assert.deepEqual(saved.C.metrics, { wins: 0, losses: 0, summonSeconds: 0 })
})

test('sprite scale persists and rejects values outside the slider range', () => {
  const game = createGame()
  assert.equal(game.config.spriteScale, 100)
  game.configure({ ...game.config, spriteScale: 175 })
  const restored = createGame({ progress: game.progress() })
  assert.equal(restored.config.spriteScale, 175)
  assert.throws(() => restored.configure({ ...restored.config, spriteScale: 301 }))
  assert.equal(restored.config.spriteScale, 175)
})

test('repeated eggs give one level and raid catches only accept winners', () => {
  const catalog = [{ id: 19, name: 'Rattata' }, { id: 9, name: 'Blastoise' }]
  const game = createGame({ catalog, random: () => .1, now: () => 1, progress: { viewers: {
    A: { collection: { Rattata: 49 }, pokeDollars: 5000, balls: { master: 1 } },
    B: { collection: {}, balls: { master: 1 } }
  } } })
  assert.equal(game.fulfillOrder({ id: 'repeat-egg', viewerId: 'A', item: 'poke-egg', price: 5000 }), 'purchased')
  assert.equal(game.shopHatch('repeat-egg').levelUp, true)
  assert.equal(game.progress().viewers.A.collection.Rattata, xpAtLevel(2))
  game.spawnRaidPrize('Blastoise', ['A'])
  assert.equal(game.chat('B', '!catch master'), 'raidCatchIneligible')
  assert.equal(game.chat('A', '!catch master'), 'caught')
})

test('a repeat catch gives exactly one level per encounter', () => {
  const game = createGame({ random: () => .25 })
  game.chat('a', '!poke join')
  game.spawn('Brasa')
  assert.equal(game.chat('a', '!catch'), 'caught')
  game.spawn('Brasa')
  assert.equal(game.chat('a', '!catch'), 'duplicateReward')
  assert.equal(game.chat('a', '!catch'), 'alreadyCaught')
  assert.equal(game.progress().viewers.a.collection.Brasa, xpAtLevel(2))
  game.spawn('Brasa')
  assert.equal(game.chat('a', '!catch'), 'duplicateReward')
  assert.equal(game.progress().viewers.a.collection.Brasa, xpAtLevel(3))
  assert.equal(game.progress().viewers.a.balls.normal, 2)
})

test('Mega materials craft an equipable stone once and persist alongside the bracelet', () => {
  const game = createGame({ random: () => .1, progress: { viewers: {
    a: { collection: {}, balls: { normal: 5 }, pokeDollars: 200_000 }
  } } })
  const order = (id, item, price) => game.fulfillOrder({ id, viewerId: 'a', item, price })
  assert.equal(order('invalid-recipe', 'mega-stone-282', 0), 'unavailable')
  assert.equal(order('stone-purchase', 'raw-mega-stone', 50_000), 'unavailable')
  game.grantRaidRewards(['a', 'a'], [], true, 'medium')
  for (const item of ['gem-fairy', 'gem-psychic']) assert.equal(order(item, item, 50_000), 'purchased')
  assert.equal(order('bracelet', 'mega-bracelet', 100_000), 'purchased')
  assert.equal(order('duplicate-bracelet', 'mega-bracelet', 100_000), 'owned')
  assert.equal(order('craft', 'mega-stone-282', 0), 'purchased')
  assert.equal(order('craft', 'mega-stone-282', 0), 'purchased')
  assert.equal(order('new-craft', 'mega-stone-282', 0), 'owned')
  const saved = game.progress().viewers.a
  assert.deepEqual(saved.heldItems, ['mega-stone-282'])
  assert.deepEqual(saved.materials, { 'raw-mega-stone': 0, 'gem-fairy': 0, 'gem-psychic': 0 })
  assert.equal(saved.megaBracelet, true)
  assert.equal(saved.pokeDollars, 0)
  game.setShopPrices({ 'gem-fairy': 71_000_000 })
  assert.equal(game.config.shopPrices['gem-fairy'], 71_000_000)
})

test('repeat catch gives one level regardless of old settings', () => {
  const xpAtLevel49 = xpAtLevel(49)
  const game = createGame({
    random: () => .25,
    progress: { config: { duplicateXp: 120 }, viewers: {
      a: { collection: { Brasa: xpAtLevel49 }, balls: { normal: 5 } }
    } }
  })
  assert.equal(game.config.duplicateXpPercent, undefined)
  assert.equal(game.config.duplicateXp, undefined)
  game.spawn('Brasa')
  assert.equal(game.chat('a', '!catch'), 'duplicateReward')
  assert.equal(game.progress().viewers.a.collection.Brasa, xpAtLevel(50))
})

test('capture grace hides the encounter immediately but still accepts late viewers', () => {
  let time = 0
  const game = createGame({ now: () => time, random: () => .25 })
  for (const id of ['a', 'b']) game.chat(id, '!poke join')
  game.spawn('Brasa')
  time = 180_000
  assert.equal(game.snapshot().encounter, null)
  assert.equal(game.chat('a', '!catch'), 'caught')
  assert.equal(game.chat('a', '!catch'), 'alreadyCaught')
  time = 190_000
  assert.equal(game.chat('b', '!catch'), 'noEncounter')
  assert.equal(game.progress().viewers.b.balls.normal, 5)
})

test('delay compensation can be disabled, and the next spawn cannot overlap an active grace window', () => {
  let time = 0
  const game = createGame({ now: () => time, random: () => .25 })
  game.chat('a', '!poke join')
  game.configure({ ...game.config, interval: 10, duration: 10, catchGraceSeconds: 10 })
  game.spawn('Brasa')
  time = 600_000
  assert.equal(game.snapshot().encounter, null)
  assert.equal(game.schedule(), 610_000)
  game.configure({ ...game.config, catchGraceSeconds: 0 })
  game.spawn('Musgo')
  time = 1_200_000
  assert.equal(game.snapshot().encounter.name, 'Brasa')
  assert.equal(game.progress().viewers.a.balls.normal, 5)
})

test('old settings migrate to a ten-minute minimum for automatic wilds', () => {
  let time = 0
  const options = { now: () => time, random: () => .5,
    catalog: [{ id: 19, name: 'Rattata' }, { id: 150, name: 'Mewtwo', legendary: true }] }
  const game = createGame({ ...options, progress: { config: { interval: 3 }, viewers: {
    player: { collection: {}, legendaryTrackers: 1 }
  } } })
  assert.equal(game.config.interval, 10)
  assert.throws(() => game.configure({ ...game.config, interval: 9 }), /Invalid configuration/)
  game.configure({ ...game.config, interval: 12 })
  assert.equal(game.schedule(), 720_000)
  time = 600_000
  assert.equal(game.forceWildEncounter('Rattata'), 204)
  assert.equal(game.chat('player', '!legendaryticket'), 'trackerUsed')
  assert.equal(game.schedule(), 1_200_000)
  const restarted = createGame({ ...options, progress: game.progress() })
  time = 1_199_999
  assert.equal(restarted.currentEncounter(), null)
  time++
  assert.equal(restarted.currentEncounter()?.name, 'Mewtwo')
})

test('Spanish aliases register, catch, summon shiny and withdraw on the same state', () => {
  const game = createGame({ random: () => .25 })
  game.configure({ ...game.config, shiny: 1 })
  assert.equal(game.chat('a', '!poke unir'), 'joined')
  game.spawn('Brasa')
  assert.equal(game.chat('a', '!captura'), 'caught')
  assert.equal(game.chat('a', '!catch'), 'alreadyCaught')
  assert.equal(game.chat('a', '!invocar shiny Brasa'), 'summoned')
  assert.equal(game.snapshot().viewers.a.active.key, 'Brasa ✦')
  assert.equal(game.chat('a', '!retirar'), 'removed')
})

test('a battle pause keeps a live encounter catchable and resets the next spawn', () => {
  let now = 0
  const catalog = [{ id: 1, name: 'Bulbasaur' }]
  const game = createGame({ catalog, now: () => now, random: () => 0 })
  game.chat('viewer', '!poke join')
  game.spawn('Bulbasaur')
  game.setWildPaused(true)
  assert.equal(game.chat('viewer', '!catch ball'), 'caught')
  assert.equal(game.ballInventory('viewer').normal, 4)
  now += 31 * 60_000
  assert.equal(game.schedule(), null)
  assert.equal(game.hasEncounter(), false)
  assert.throws(() => game.spawn('Bulbasaur'), /paused/)
  game.setWildPaused(false)
  assert.equal(game.schedule(), now + 10 * 60_000)
})

test('stopping a paused game clears live activity and starts a fresh schedule with saved progress', () => {
  let now = 1_000
  const game = createGame({
    catalog: [{ id: 19, name: 'Rattata' }], now: () => now,
    progress: { viewers: { A: { collection: { Rattata: 0 }, pokeDollars: 3200 } } }
  })
  assert.equal(game.chat('A', '!summon Rattata'), 'summoned')
  game.spawn('Rattata')
  game.setPaused(true)
  assert.equal(game.snapshot().paused, true)
  assert.equal(game.hasEncounter(), true)
  game.setRunning(false)
  const stopped = game.snapshot()
  assert.equal(stopped.paused, false)
  assert.equal(stopped.config.running, false)
  assert.equal(stopped.viewers.A.active, null)
  assert.equal(game.hasEncounter(), false)
  assert.equal(game.progress().viewers.A.pokeDollars, 3200)
  assert.deepEqual(game.progress().viewers.A.collection, { Rattata: 0 })
  game.configure({ ...game.config, interval: 15 })
  now += 60_000
  game.setRunning(true)
  assert.equal(game.schedule(), now + 15 * 60_000)
  assert.equal(game.snapshot().viewers.A.active, null)
})

test('standard moves can be unlocked with the configured price only once per family', () => {
  const game = createGame({ catalog: [{ id: 7, name: 'Squirtle' }, { id: 9, name: 'Blastoise' }],
    progress: { viewers: { A: { collection: { Squirtle: 0, Blastoise: 0 }, pokeDollars: 3200 } } } })
  game.setShopPrices({ ...game.config.shopPrices, 'move-unlock': 2500 })
  assert.equal(game.learnTm('A', 'Blastoise', 'liquidation'), 'tmLearned')
  assert.equal(game.learnTm('A', 'Squirtle', 'liquidation'), 'tmKnown')
  const viewer = game.progress().viewers.A
  assert.equal(viewer.pokeDollars, 700)
  assert.deepEqual(viewer.tmMoves, { 7: ['liquidation'] })
})

test('TM disks and ancestral fragments unlock only the owned Pokémon family', () => {
  const catalog = [{id:7,name:'Squirtle'}, {id:8,name:'Wartortle'}, {id:9,name:'Blastoise'}, {id:4,name:'Charmander'}]
  const make = progress => createGame({ catalog, now: () => 0, random: () => .5, progress })
  const game = make({ viewers: { A: { collection: { Squirtle: 0, Blastoise: 0, Charmander: 0 }, pokeDollars: 20000, tmFragments: 4 } } })
  assert.equal(game.fulfillOrder({ id: 'disk', viewerId: 'A', item: 'tm-disk' }), 'purchased')
  assert.equal(game.learnTm('A', 'Charmander', 'liquidation'), 'tmUnavailable')
  assert.equal(game.learnTm('A', 'Blastoise', 'liquidation'), 'tmLearned')
  assert.equal(game.learnTm('A', 'Squirtle', 'liquidation'), 'tmKnown')
  assert.equal(game.learnTm('A', 'Squirtle', 'aurorafountain'), 'tmUnavailable')
  game.configure({ ...game.config, raidTmChance: 100 })
  game.grantRaidRewards(['A', 'A'])
  assert.equal(game.learnTm('A', 'Squirtle', 'aurorafountain'), 'tmLearned')
  const viewer = make(game.progress()).progress().viewers.A
  assert.equal(viewer.tmFragments, 0)
  assert.equal(viewer.tmDisks, 0)
  assert.deepEqual(viewer.tmMoves, { 7: ['liquidation', 'aurorafountain'] })
})

test('raid fragment drops roll independently once per participant', () => {
  const draws = [.001, .8]
  const game = createGame({ now: () => 0, random: () => draws.shift() ?? .5,
    progress: { config: { raidTmChance: .5, raidRewards: [] },
      viewers: { A: { collection: {} }, B: { collection: {} } } } })
  game.grantRaidRewards(['A', 'A', 'B'])
  const { A, B } = game.progress().viewers
  assert.equal(A.tmFragments, 1)
  assert.equal(B.tmFragments, undefined)
})

test('Lucky Ball debits and awards a retried order only once, including after restart', () => {
  const viewerId = 'kick:42'
  const order = { id: 'lucky-order', viewerId, quantity: 5, price: 7500 }
  const game = createGame({ random: () => .1, progress: { viewers: {
    [viewerId]: { collection: {}, pokeDollars: 40_000, balls: {} }
  } } })
  const receipt = game.fulfillLuckyBall(order)
  assert.equal(receipt.result, 'purchased')
  assert.equal(receipt.spins.length, 5)
  assert.deepEqual(game.fulfillLuckyBall(order), receipt)
  const saved = JSON.parse(JSON.stringify(game.progress()))
  const restored = createGame({ random: () => { throw Error('Retry must not reroll') }, progress: saved })
  assert.deepEqual(restored.fulfillLuckyBall(order), receipt)
  assert.equal(restored.progress().viewers[viewerId].pokeDollars, 2500)
  assert.equal(restored.progress().viewers[viewerId].balls.normal, 25)
  assert.equal(restored.fulfillLuckyBall({ ...order, id: 'other-order' }).result, 'funds')
})

test('paid eggs and Lucky Ball replay the committed SQLite receipts after restarting before acknowledgement', t => {
  const directory = mkdtempSync(join(tmpdir(), 'sc-shop-receipts-'))
  const file = join(directory, 'progress.sqlite')
  t.after(() => { rmSync(file, { force: true }); rmdirSync(directory) })
  const viewerId = 'twitch:42'
  const options = { now: () => 0, catalog: [{ id: 19, name: 'Rattata' }] }
  const lucky = { id: 'local-lucky', viewerId, price: 7500 }
  const egg = { id: 'local-egg', viewerId, item: 'poke-egg', price: 5000 }
  const game = createGame({ ...options, random: () => .1, progress: { viewers: {
    [viewerId]: { collection: {}, pokeDollars: 15000 }
  } } })
  const luckyReceipt = game.fulfillLuckyBall(lucky)
  assert.equal(luckyReceipt.result, 'purchased')
  assert.equal(game.fulfillOrder(egg), 'purchased')
  const hatch = game.shopHatch(egg.id)
  const store = openProgress(file)
  try { store.save(game.progress()) } finally { store.close() }

  const reopened = openProgress(file)
  try {
    const restored = createGame({ ...options, progress: reopened.load(), random() { throw Error('Order rerolled') } })
    assert.deepEqual(restored.fulfillLuckyBall(lucky), luckyReceipt)
    assert.equal(restored.fulfillOrder(egg), 'purchased')
    assert.deepEqual(restored.shopHatch(egg.id), hatch)
    assert.equal(restored.progress().viewers[viewerId].pokeDollars, 2500)
    assert.deepEqual(restored.progress().viewers[viewerId], game.progress().viewers[viewerId])
  } finally { reopened.close() }
})

test('Lucky Ball bounds a long free-spin chain and preserves the remaining credits', () => {
  const viewerId = 'kick:42'
  const game = createGame({ random: () => .37, progress: { viewers: {
    [viewerId]: { collection: {}, pokeDollars: 7500, luckyBall: { misses: 0, credits: 50, eggs: {} } }
  } } })
  const receipt = game.fulfillLuckyBall({ id: 'lucky-order', viewerId, quantity: 1, price: 7500 })
  assert.equal(receipt.spins.length, 40)
  assert.ok(receipt.credits >= 11)
  assert.equal(game.progress().viewers[viewerId].luckyBall.credits, receipt.credits)
})

test('evolutions share applied vitamins and keep separate battle allocations across restarts', () => {
  const catalog = [{ id: 19, name: 'Rattata' }, { id: 20, name: 'Raticate' }]
  const game = createGame({ catalog, progress: { viewers: { a: {
    collection: { Rattata: 0, Raticate: 0, 'Rattata ✦': 0 }, vitamins: 50,
    training: { 19: { points: 25, stats: { speed: 25 } } }
  } } } })
  let viewer = game.progress().viewers.a
  assert.deepEqual(game.battleTraining(viewer, 'Raticate', 20), { speed: 25 })
  assert.equal(game.train('a', 'Raticate', 'apply', '50'), 'trainingUpdated')
  assert.equal(game.train('a', 'Raticate', 'save', '25,0,25,0,25,0,0'), 'trainingUpdated')
  assert.equal(game.train('a', 'Rattata ✦', 'save', '25,25,0,0,0,25,0'), 'trainingUpdated')
  const restored = createGame({ catalog, progress: JSON.parse(JSON.stringify(game.progress())) })
  viewer = restored.progress().viewers.a
  assert.equal(viewer.vitamins, 0)
  assert.equal(viewer.training['19'].points, 75)
  assert.equal(restored.battleTraining(viewer, 'Raticate', 20).defense, 25)
  assert.equal(restored.battleTraining(viewer, 'Rattata', 19).speed, 25)
  assert.equal(restored.train('a', 'Raticate', 'reset', '-'), 'trainingUpdated')
  viewer = restored.progress().viewers.a
  assert.deepEqual(restored.battleTraining(viewer, 'Raticate', 20), {})
  assert.equal(restored.battleTraining(viewer, 'Rattata', 19).attack, 25)
})

test('admin Pokédollar gifts update only the chosen viewer and reject invalid amounts', () => {
  const game = createGame({ progress: { viewers: {
    'twitch:1': { collection: {}, pokeDollars: 1000 },
    'twitch:2': { collection: {}, pokeDollars: 250 }
  } } })
  const grant = { viewerId: 'twitch:1', kind: 'money' }
  assert.equal(game.grantAdmin({ ...grant, amount: 5000 }), true)
  for (const amount of [0, -1, 1.5, 1_000_001]) {
    assert.equal(game.grantAdmin({ ...grant, amount }), false)
  }
  const restored = createGame({ progress: game.progress() }).progress().viewers
  assert.equal(restored['twitch:1'].pokeDollars, 6000)
  assert.equal(restored['twitch:2'].pokeDollars, 250)
})

test('Lucky Ball converts a duplicate Mega Bracelet to half the configured price once', async () => {
  const { prizes } = await import('../ui/lucky-ball.js')
  const index = prizes.findIndex(prize => prize.icon === 'mega-bracelet')
  const roll = (prizes.slice(0, index).reduce((sum, prize) => sum + prize.weight, 0) + 1) / 10000
  const game = createGame({ random: () => roll, progress: {
    config: { shopPrices: { 'mega-bracelet': 82000 } },
    viewers: { A: { collection: {}, pokeDollars: 7500, megaBracelet: true } }
  } })
  const order = { id: 'duplicate-bracelet', viewerId: 'A', price: 7500 }
  const receipt = game.fulfillLuckyBall(order)
  assert.deepEqual(receipt.spins, [{ index, refund: 41000 }])
  assert.deepEqual(game.fulfillLuckyBall(order), receipt)
  assert.equal(game.progress().viewers.A.pokeDollars, 41000)
})
