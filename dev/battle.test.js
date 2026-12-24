import assert from 'node:assert/strict'
import { activeMegaBalance, battleLevelFactor, megaStats } from '../ui/megas.js'
import raidRoster from '../ui/raid-bosses.json' with { type: 'json' }
import test from 'node:test'
import { activeLearnsets, addNewMovesToLegacyLearnsets, battleMovePp, battleSpecies, arenaBaseStats, createBattle, createBatchedBattle, createTeamDuelSeries, raidRoundSeconds, formAtLevel, moveOptions, movePp, moves, movesFor, hpColor, ultimateOptions, validBattleBehaviour, withBattleData } from './battle.js'
import { raidBossEntry, randomRaidBoss, simEntry } from '../desktop/balance-sim.js'
import { nationalStats } from './national-stats.js'
import { activeStatusMoves, applyStatusMoves } from './battle.js'

const example = (id, level = 20) => {
  const [, stats, types, final] = battleSpecies(id)
  return { id, stats, types, final, level }
}
const run = (battle, seconds) => {
  for (let i = 0; i < seconds * 30; i++) battle.step(1 / 30)
}

test('viewer battles continue past 60 seconds until only one team or fighter remains', () => {
  for (const entries of [[example(25), example(19)], [
    { ...example(25), team: 'a' }, { ...example(19), team: 'b' }
  ]]) {
    const battle = createBattle(entries, { random: () => .5 })
    for (const actor of battle.actors) actor.next = 100
    run(battle, 65)
    assert.equal(battle.over, false)
    assert.equal(battle.suddenDeath, false)
    battle.actors[1].hp = 0
    battle.step(1 / 30)
    assert.equal(battle.over, true)
    assert.equal(battle.winner, battle.actors[0])
  }
})

test('duels burn one percent of maximum HP at two minutes and ramp every three seconds', () => {
  const duel = createTeamDuelSeries([
    { ...example(9), team: 'a' }, { ...example(242), team: 'b' }
  ], { auto: false })
  const hp = () => duel.battle.actors.map(actor => Math.round(100 * actor.hp / actor.maxHp))
  duel.step(119)
  assert.deepEqual(hp(), [100, 100])
  duel.step(1)
  assert.deepEqual(hp(), [99, 99])
  duel.step(2)
  assert.deepEqual(hp(), [97, 97])
  duel.step(1)
  assert.deepEqual(hp(), [95, 95])
  for (let i = 0; i < 40 && !duel.over; i++) duel.step(1)
  assert.equal(duel.over, true)
})

test('six viewers play five consecutive duels with fresh teams of four', () => {
  const entries = Array.from({ length: 6 }, (_, team) =>
    [25, 19, 122, 6].map(id => ({ ...example(id), team, viewerId: 'team-' + team, speciesKey: String(id) }))).flat()
  const series = createTeamDuelSeries(entries, { auto: false }, { intermission: .2 })
  assert.equal(series.total, 5)
  for (let round = 1; round <= 5; round++) {
    const battle = series.battle
    assert.equal(series.round, round)
    assert.equal(battle.actors.length, 8)
    assert.deepEqual([...new Set(battle.actors.map(actor => actor.team))], [round - 1, round])
    for (const actor of battle.actors) assert.equal(actor.hp, actor.maxHp)
    for (const actor of battle.actors.slice(0, 4)) actor.hp = 0
    series.step(1 / 30)
    assert.equal(battle.winner.team, round)
    if (round < 5) {
      assert.equal(series.over, false)
      assert.equal(series.battle, battle)
      for (let i = 0; i < 8; i++) series.step(1 / 30)
    }
  }
  assert.equal(series.over, true)
  assert.equal(series.winner.team, 5)
  assert.equal(series.performances.length, 24)
})

test('a raid rewards all participants once in every difficulty, including fallen and zero-damage players', () => {
  const players = Array.from({ length: 4 }, (_, i) =>
    [25, 19, 122, 6].map(id => ({ ...example(id), team: 'party', viewerId: i + 1 }))).flat()
  for (const difficulty of ['easy', 'medium', 'hard', 'expert']) {
    const boss = { ...example(9), boss: true, team: 'boss', difficulty }
    const series = createBatchedBattle(players, { auto: false, raid: true, random: () => .5 }, { boss, intermission: 0 })
    assert.equal(series.total, 1)
    assert.equal(series.battle.actors.length, 17)
    assert.deepEqual(series.rewardedViewers, [])
    for (const actor of series.battle.actors.filter(actor => actor.viewerId === 4)) actor.hp = 0
    series.battle.actors.at(-1).hp = 0
    series.step(1 / 30)
    assert.deepEqual(series.rewardedViewers, [1, 2, 3, 4])
    assert.equal(series.over, true)
  }
})

test('raid bosses receive a single HP bonus within the spawn range', () => {
  const players = [{ ...example(25, 50), team: 'party', viewerId: 'a' }]
  const boss = { ...example(9, 50), boss: true, team: 'boss',
    raidStats: { maxHp: 100000, chipHp: 1000, damageReceivedScale: 1 } }
  for (const [roll, expected] of [[0, 2658], [.5, 2847], [1, 3037]]) {
    const series = createBatchedBattle(players, { auto: false, random: () => roll }, { boss })
    const actor = series.battle.actors.at(-1)
    assert.equal(actor.hp, expected)
    assert.equal(actor.maxHp, expected)
    assert.equal(actor.raidBaseHp, 1000)
    series.step(1 / 60)
    assert.equal(actor.maxHp, expected)
  }
  assert.equal(boss.raidStats.maxHp, 100000)
})

test('older learnsets drop Dragon Rally while keeping the four elemental auras', () => {
  const data = activeLearnsets()
  const legacy = { ...data, moves: { ...data.moves, dragonaura: { name: 'Aura Dracónica' } },
    species: { ...data.species, 885: { ...data.species[885], moves: [...data.species[885].moves, ['dragonaura', 16]] } } }
  withBattleData({ learnsets: legacy }, () => {
    const options = moveOptions(885, ['dragon', 'ghost'], false, 50)
    assert.deepEqual(options.filter(id => /aura$/.test(id)), [
      'dragonfireaura', 'dragonwateraura', 'dragonearthaura', 'dragonwindaura'
    ])
    assert.equal(Object.hasOwn(moves, 'dragonaura'), false)
    assert.equal(Object.hasOwn(activeLearnsets().moves, 'dragonaura'), false)
  })
  assert.ok(legacy.species[885].moves.some(([id]) => id === 'dragonaura'))
})

test('a roster boss budgets HP for its recommended group and keeps the independent HP roll', () => {
  const config = raidRoster.bosses.find(entry => entry.species === 9)
  const boss = raidBossEntry(config)
  const create = (viewers, roll) => {
    const party = Array.from({ length: viewers }, (_, viewerId) => [25, 145, 242, 76].map(id =>
      ({ ...example(id, 50), viewerId, team: 'party' }))).flat()
    return createBatchedBattle(party, { random: () => roll, raidHpPerViewer: 2 }, { boss }).battle.actors.at(-1)
  }
  const small = create(4, 0)
  const recommended = create(config.viewerTarget, 0)
  const strongRoll = create(config.viewerTarget, 1)
  assert.equal(small.maxHp, recommended.maxHp)
  assert.equal(small.damageReceivedScale, recommended.damageReceivedScale)
  assert.ok(Math.abs(strongRoll.maxHp / recommended.maxHp - 1.20 / 1.05) < .0001)
  assert.equal(strongRoll.damageReceivedScale, recommended.damageReceivedScale)
  assert.ok(recommended.raidArmorActive)
})

test('Metagross deals equal Steel damage to Alcremie with two or five viewers', () => {
  const boss = raidBossEntry(raidRoster.bosses.find(entry => entry.species === 869))
  function landHit(viewers, defenseStage) {
    const entries = Array.from({ length: viewers }, (_, viewerId) => ({
      ...simEntry(viewerId === 0 ? 376 : 143, 50, 0), training: { attack: 5 }, team: 'party', viewerId
    }))
    const { battle } = createBatchedBattle(entries, { auto: false, random: () => .5 }, { boss })
    const metagross = battle.actors[0]
    const alcremie = battle.actors.at(-1)
    metagross.x = 800
    alcremie.x = 900
    alcremie.stages.defense = defenseStage
    assert.equal(alcremie.maxHp, viewers === 2 ? 23_807 : 24_433)
    assert.equal(alcremie.raidArmorActive, undefined)
    assert.ok(battle.manual(0, 'ironhead'))
    run(battle, 2)
    assert.equal(metagross.raidBossDamage, alcremie.maxHp - alcremie.hp)
    return alcremie.maxHp - alcremie.hp
  }
  const damage = landHit(2, 0)
  assert.ok(damage >= 100)
  assert.equal(landHit(5, 0), damage)
  assert.ok(landHit(2, -2) > damage)
})

test('automatic raids can select every available boss', () => {
  for (const [index, boss] of raidRoster.bosses.entries()) {
    const roll = (index + .5) / raidRoster.bosses.length
    assert.equal(randomRaidBoss(raidRoster.bosses, () => true, () => roll), boss)
    assert.equal(boss.moves.length, 6, boss.name)
    assert.equal(new Set(boss.moves).size, 6, boss.name)
    assert.ok(boss.moves.every(id => moves[id] && !moves[id].ultimate), boss.name)
    assert.ok(boss.moves.some(id => moves[id].power > 0), boss.name)
    assert.ok(moves[boss.ultimate]?.ultimate, boss.name)
  }
  assert.equal(randomRaidBoss(raidRoster.bosses, boss => boss.species === 9, () => 0)?.species, 9)
  assert.equal(randomRaidBoss(raidRoster.bosses, () => false), undefined)
})

test('Hard raid armor breaks on the 48th damaging hit without healing', () => {
  const hits = []
  const attacker = { ...example(25, 50), team: 'party' }
  const boss = { ...raidBossEntry(raidRoster.bosses.find(entry => entry.species === 9)) }
  const battle = createBattle([attacker, boss], { auto: false, raid: true, stagedRaid: true,
    random: () => .5, onCombatEvent: event => hits.push(event) })
  const [fighter, defender] = battle.actors
  fighter.x = defender.x - 40
  for (let hit = 1; hit <= 49; hit++) {
    assert.ok(battle.manual(0, 'tackle'))
    run(battle, 1)
    assert.equal(defender.raidArmorHitsLeft, Math.max(0, 48 - hit))
    assert.equal(defender.raidArmorActive, hit < 48)
  }
  const damage = hits.filter(event => event.kind === 'damage')
  assert.equal(damage.length, 49)
  assert.ok(damage[48].amount > damage[47].amount)
  assert.equal(hits.filter(event => event.kind === 'raid-armor-break').length, 1)
})

test('two royale pools of ten send their winners into one final duel', () => {
  const players = Array.from({ length: 20 }, (_, i) =>
    [25, 19, 122, 6].map(id => ({ ...example(id), team: i + 1, viewerId: i + 1 }))).flat()
  const series = createBatchedBattle(players, { auto: false }, { intermission: 0 })
  for (const [round, team, slots] of [[1, 1, 40], [2, 11, 40], [3, 11, 8]]) {
    assert.equal(series.round, round)
    assert.equal(series.battle.actors.length, slots)
    for (const actor of series.battle.actors) if (actor.team !== team) actor.hp = 0
    series.step(1 / 30)
    assert.equal(series.winner.team, team)
    if (round < 3) series.step(1 / 30)
  }
  assert.equal(series.over, true)
})

test('Golden Sanctuary prevents incoming damage for three seconds', () => {
  const battle = createBattle([{ ...example(242, 50), team: 'a' }, { ...example(25, 50), team: 'a' },
    { ...example(6, 50), team: 'b' }], { auto: false, random: () => .5 })
  const [healer, ally, foe] = battle.actors
  healer.x = 690
  ally.x = 800
  foe.x = 895
  assert.ok(battle.manual(0, 'ultimate-sanctuary'))
  run(battle, .8)
  assert.ok(ally.sanctuaryUntil - battle.time > 2.8)
  assert.ok(battle.manual(2, 'psychic'))
  run(battle, .8)
  assert.equal(ally.hp, ally.maxHp)
  run(battle, 2.3)
  assert.ok(battle.manual(2, 'psychic'))
  run(battle, .8)
  assert.ok(ally.hp < ally.maxHp)
})

test('a healer can use its ally heal on itself and scales it with support power', () => {
  function heal(supportPower) {
    const battle = createBattle([{ ...example(242, 50), team: 'a', training: { supportPower } },
      { ...example(25, 50), team: 'b' }], { auto: false, random: () => .5 })
    const [healer] = battle.actors
    healer.abilities.clear()
    healer.hp = 1
    assert.ok(battle.manual(0, 'healbeam'))
    run(battle, 1)
    assert.equal(healer.hp, 1 + Math.round(healer.maxHp * .35 * healer.supportPower / 100))
    return healer
  }
  const baseline = heal(0)
  const trained = heal(25)
  assert.equal(trained.supportPower, baseline.supportPower + 25)
  assert.ok(trained.hp > baseline.hp)
})

test('the ice ridge telegraphs its reach and only hits in front', () => {
  const battle = createBattle([131, 19, 25, 6].map((id, i) => ({ ...example(id, 50), team: i ? 'b' : 'a' })),
    { auto: false, random: () => .5 })
  const [caster, front, behind, out] = battle.actors
  caster.x = 700
  front.x = 795
  behind.x = 570
  out.x = 1300
  assert.ok(battle.manual(0, 'icefanfare'))
  const warning = battle.effects.find(effect => effect.kind === 'area-range')
  assert.equal(warning.direction, 1)
  assert.equal(warning.reach, moves.icefanfare.reach)
  run(battle, 1)
  assert.ok(front.hp < front.maxHp)
  assert.equal(behind.hp, behind.maxHp)
  assert.equal(out.hp, out.maxHp)
  assert.ok(battle.effects.some(effect => effect.kind === 'ice-wave'))
})

test('staged raids keep fighting after their timer and end when one side is defeated', () => {
  const boss = { ...example(9, 50), team: 'boss', boss: true }
  const players = [{ ...example(25, 50), team: 'party', viewerId: 'a' }]
  const series = createBatchedBattle(players, { duration: 120, random: () => .5 }, { boss })
  for (const actor of series.battle.actors) actor.next = 100
  while (series.battle.time < raidRoundSeconds + 10) series.step(1 / 17)
  assert.equal(series.over, false)
  assert.equal(series.battle.remaining, 0)
  assert.equal(series.battle.raidEnrageSeconds, 10)
  series.battle.actors.at(-1).hp = 0
  series.step(1 / 17)
  assert.equal(series.over, true)
  assert.equal(series.winner.boss, undefined)
})

test('hard Blastoise cannot one-shot a full-health trained defender with both cannons', () => {
  const boss = raidRoster.bosses.find(row => row.species === 9 && row.difficulty === 'hard')
  const events = []
  const battle = createBattle([
    { ...simEntry(213, 50, 10), team: 'party', behaviour: 'defender', selectedMoves: ['taunt', 'rockslide'], selectedAt: 50,
      training: { hp: 25, defense: 25, specialDefense: 25 } },
    raidBossEntry(boss)
  ], { raid: true, stagedRaid: true, auto: false, random: () => .5, raidDamageMultiplier: 10,
    onCombatEvent: event => events.push(event) })
  const [tank, attacker] = battle.actors
  assert.equal(tank.behaviour, 'defender')
  tank.x = 1000
  attacker.x = 960
  assert.ok(battle.manual(1, 'raidcannons'))
  run(battle, 5)
  const hits = events.filter(event => event.kind === 'damage' && event.source === 1)
  assert.ok(hits.length > 0)
  assert.ok(hits.every(event => event.amount <= Math.floor(tank.maxHp * .85 / 2)))
  assert.ok(tank.hp >= tank.maxHp * .15)
})

test('a raid boss can damage another rival when its current focus is immune', () => {
  const events = []
  const battle = createBattle([
    { ...example(92), team: 'party' }, { ...example(19), team: 'party' },
    { ...example(143), team: 'boss', boss: true, bossMoves: ['tackle'] }
  ], { raid: true, stagedRaid: true, random: () => .5, onCombatEvent: event => events.push(event) })
  const [immune, rival, boss] = battle.actors
  immune.x = 980
  rival.x = 970
  boss.x = 900
  boss.focusIndex = immune.index
  immune.next = rival.next = 99
  run(battle, 3)
  assert.ok(events.some(e => e.kind === 'damage' && e.source === boss.index && e.target === rival.index))
})

test('raid enrage adds 2% base damage per second to strikes and area caps', () => {
  function damageAfter(move, seconds, raidDamageMultiplier) {
    const events = []
    const battle = createBattle([
      { ...example(143, 50), team: 'party' },
      { ...example(9, 50), team: 'boss', boss: true }
    ], { raid: true, stagedRaid: true, auto: false, duration: 60, random: () => .5, raidDamageMultiplier,
      onCombatEvent: event => events.push(event) })
    const [player, boss] = battle.actors
    player.x = 960
    boss.x = 900
    run(battle, seconds)
    assert.ok(battle.manual(1, move))
    run(battle, 2)
    return events.find(event => event.kind === 'damage' && event.source === 1)?.amount
  }
  const regular = damageAfter('slash', 10, 1)
  const regularEnraged = damageAfter('slash', 80, 1)
  const area = damageAfter('quake', 10, 100)
  const areaEnraged = damageAfter('quake', 80, 100)
  assert.ok(Math.abs(regularEnraged - 1.4 * regular) <= 2)
  assert.ok(Math.abs(areaEnraged - 1.4 * area) <= 2)
})

test('raid bosses take burn and seal but reject forced movement and movement control', () => {
  const boss = { ...example(9, 50), team: 'boss', boss: true, bossMoves: ['water', 'aquatail'] }
  const battle = createBattle([{ ...example(94, 50), team: 'party', viewerId: 'a' }, boss],
    { raid: true, stagedRaid: true, auto: false, random: () => .5 })
  const [source, target] = battle.actors
  source.x = 800
  target.x = 940
  assert.equal(battle.manual(0, 'gravityanchor'), false)
  assert.equal(battle.manual(0, 'vinegrip'), false)
  assert.ok(battle.manual(0, 'hypnosis'))
  run(battle, 1)
  assert.notEqual(target.status?.kind, 'sleep')
  assert.ok(battle.manual(0, 'wisp'))
  run(battle, 1)
  assert.equal(target.status?.kind, 'burn')
  assert.ok(battle.manual(0, 'string'))
  run(battle, 1)
  assert.ok(!(target.slowUntil > battle.time))
  assert.equal(target.x, 940)
  assert.equal(target.knockback, 0)
  assert.ok(battle.manual(0, 'elementalseal'))
  run(battle, 1)
  assert.equal(battle.manual(1, 'water'), false)
  assert.ok(battle.manual(1, 'aquatail'))
  run(battle, 1)
  assert.notEqual(target.x, 940)
  assert.ok(battle.manual(0, 'thunderwave'))
  run(battle, 2)
  assert.notEqual(target.status?.kind, 'paralysis')
})

test('every raid boss can use all of its own moves and ultimate', () => {
  for (const boss of raidRoster.bosses) for (const id of [...boss.moves, boss.ultimate]) {
    const events = []
    const battle = createBattle([{ ...example(boss.species, 50), team: 'boss', boss: true, raidStats: boss.stats,
      bossMoves: boss.moves, bossUltimate: boss.ultimate },
    { ...example(242, 50), types: [], team: 'party', viewerId: 'party' }],
    { raid: true, stagedRaid: true, auto: false, random: () => .5, onCombatEvent: event => events.push(event) })
    const [caster, target] = battle.actors
    target.hp = target.maxHp = 100000
    caster.x = 840
    target.x = 925
    const label = boss.name + ' / ' + id
    assert.ok(battle.manual(0, id), label)
    run(battle, 7)
    assert.equal(caster.cast, null, label)
    assert.equal(battle.ultimate, null, label)
    if (moves[id].power > 0) assert.ok(events.some(event =>
      event.kind === 'damage' && event.source === caster.index && event.target === target.index), label)
  }
})

test('Mega Lopunny adds base points without multiplying vitamin investment', () => {
  const balance = activeMegaBalance()['mega-stone-428']
  const stats = { attack: 400, defense: 380, specialAttack: 123, specialDefense: 450, speed: 320 }
  const boosted = megaStats(stats, balance, 50)
  assert.deepEqual(balance.baseBoosts, { attack: 60, defense: 10, speed: 30 })
  assert.equal(boosted.attack, stats.attack + 60 * battleLevelFactor(50))
  assert.equal(boosted.specialDefense, stats.specialDefense)
})

test('five stacking debuffs reduce each defense by 50 percent and cannot exceed the cap', () => {
  const battle = createBattle([{ ...example(94, 50), team: 'party', viewerId: 'a' },
    { ...example(9, 50), team: 'boss', boss: true }],
  { raid: true, stagedRaid: true, auto: false, random: () => .5 })
  const [caster, boss] = battle.actors
  caster.x = 800
  boss.x = 920
  for (let i = 1; i <= 5; i++) {
    assert.ok(battle.manual(0, 'guarderosion'))
    run(battle, 1)
    assert.equal(boss.stages.defense, -i)
    assert.equal(boss.stages.specialDefense, -i)
  }
  assert.equal(battle.manual(0, 'guarderosion'), false)
})

test('raid HP counts each unique viewer once and does not scale the party', () => {
  const boss = { ...example(9, 50), boss: true, team: 'boss',
    raidStats: { maxHp:100000, attack:100, specialAttack:100, defense:100, specialDefense:100, speed:100, chipHp:1000 } }
  const player = { ...example(25, 45), team: 'party', viewerId: 'a' }
  for (const [viewers, expected] of [[['a', 'a', 'a'], 100000], [['a', 'a', 'b'], 125000], [['a', 'b', 'c'], 156250]]) {
    const entries = [...viewers.map(viewerId => ({ ...player, viewerId })), boss]
    const baseline = createBattle(entries, { raid:true })
    const scaled = createBattle(entries, { raid:true, raidHpPerViewer:1.25 })
    assert.equal(scaled.actors.at(-1).maxHp, expected)
    assert.deepEqual(scaled.actors.slice(0,-1).map(actor => actor.maxHp), baseline.actors.slice(0,-1).map(actor => actor.maxHp))
    assert.equal(scaled.actors.at(-1).raidBaseHp, 1000)
  }
})

test('raid damage multiplier increases boss hits without increasing player hits', () => {
  function damage(attacker, multiplier) {
    const battle = createBattle([{ ...example(25, 45), team:'party' }, {
      ...example(9, 50), boss:true, team:'boss',
      raidStats:{maxHp:100000,attack:100,specialAttack:100,defense:100,specialDefense:100,speed:100,chipHp:1000,damageScale:.5,damageReceivedScale:1}
    }], { raid:true, auto:false, random:() => .5, raidDamageMultiplier:multiplier })
    battle.actors.forEach((actor, i) => { actor.x = 750 + i * 70; actor.abilities.clear() })
    assert.ok(battle.manual(attacker, 'tackle'))
    run(battle, 1)
    const target = battle.actors[1 - attacker]
    return target.maxHp - target.hp
  }
  assert.ok(Math.abs(damage(1, 3) - damage(1, 1) * 3) <= 2)
  assert.equal(damage(0, 3), damage(0, 1))
})

test('a battle uses only the selected passive and falls back to the primary option', () => {
  const [primary, selected, fallback, ultra] = createBattle([
    example(35), { ...example(35), selectedAbility: 'friend-guard' },
    { ...example(35), selectedAbility: 'regeneration' }, { ...example(796), selectedAbility: 'steadfast' }
  ], { auto: false }).actors
  assert.deepEqual([...primary.abilities], ['steadfast'])
  assert.deepEqual([...selected.abilities], ['friend-guard'])
  assert.deepEqual([...fallback.abilities], ['steadfast'])
  assert.deepEqual([...ultra.abilities], ['steadfast'])
})

test('Mega Evolution queues matching holders before the battle clock starts', () => {
  const setup = [
    { ...example(282, 50), team:'a', viewerId:'first', heldItem:'mega-stone-282', canMegaEvolve:true },
    { ...example(448, 50), team:'a', viewerId:'first', heldItem:'mega-stone-448', canMegaEvolve:true },
    { ...example(65, 50), team:'b', viewerId:'second', heldItem:'mega-stone-282', canMegaEvolve:true },
    { ...example(282, 50), team:'b', viewerId:'second', heldItem:'mega-stone-282', canMegaEvolve:true },
    { ...example(282, 50), team:'b', viewerId:'third', heldItem:'mega-stone-282' }
  ]
  const battle = createBattle(setup, { auto: false })
  const plain = createBattle([example(282, 50), example(19)], { auto: false }).actors[0]
  assert.equal(battle.megaIntro.index, 0)
  assert.equal(battle.manual(0, 'psychic'), false)
  run(battle, 1.1)
  assert.equal(battle.time, 0)
  assert.equal(battle.actors[3].megaForm, undefined)
  assert.equal(battle.actors[0].form, 'mega-stone-282')
  assert.equal(battle.actors[0].maxHp, plain.maxHp)
  assert.equal(battle.actors[0].specialAttack, plain.specialAttack + 40 * battleLevelFactor(50))
  assert.deepEqual([...battle.actors[0].abilities], ['serene-grace'])
  run(battle, .6)
  assert.equal(battle.megaIntro.index, 3)
  assert.equal(battle.time, 0)
  run(battle, 1.7)
  assert.deepEqual(battle.actors.map(actor => actor.megaForm), ['mega-stone-282', undefined, undefined, 'mega-stone-282', undefined])
  assert.ok(battle.time > 0)
})

function tacticalScenario(fighters, log, raid = false) {
  const battle = createBattle(fighters.map(({ species = 25, side = 'a', viewerId = side, boss = false }) =>
    ({ ...example(species, 45), team: side, viewerId, boss })), { raid, random: () => .5, onCombatEvent: event => log.push(event) })
  battle.actors.forEach((actor, index) => {
    const { x, kit, health = 1, wait = 0 } = fighters[index]
    actor.x = x
    actor.kit = kit
    actor.pp = Object.fromEntries(kit.map(id => [id, 5]))
    actor.hp = Math.round(actor.maxHp * health)
    actor.next = wait
    actor.abilities.clear()
  })
  return battle
}

test('an exposed healer draws DPS fire even with a tank closer', () => {
  const battle = tacticalScenario([
    { x: 650, kit: ['psychic', 'shadow'] },
    { x: 785, kit: ['taunt', 'tackle'], side: 'b', wait: 99 },
    { x: 945, kit: ['healbeam', 'tackle'], side: 'b', wait: 99 }
  ], [])
  const [dps, tank, healer] = battle.actors
  dps.behaviour = 'ranged'
  tank.behaviour = 'defender'
  healer.behaviour = 'support'
  battle.step(1 / 30)
  assert.equal(dps.cast?.target, healer)
})

test('healers reserve different wounded allies instead of stacking the same heal in a frame', () => {
  const log = []
  const battle = tacticalScenario([
    { x: 660, kit: ['healbeam'] }, { x: 710, kit: ['healbeam'] },
    { x: 785, kit: ['tackle'], health: .33, wait: 99 },
    { x: 839, kit: ['tackle'], health: .42, wait: 99 },
    { x: 1020, kit: ['tackle'], side: 'b', wait: 99 }
  ], log)
  run(battle, 1)
  const heals = log.filter(event => event.kind === 'heal')
  assert.deepEqual(heals.map(event => event.target), [2, 3])
  assert.equal(log.filter(event => event.kind === 'cast' && event.moveId === 'healbeam').length, 2)
})

test('a support moves into reach and heals a hurt teammate instead of chasing the enemy', () => {
  const log = []
  const battle = tacticalScenario([
    { x: 590, kit: ['wish', 'psychic'] },
    { x: 1110, kit: ['tackle'], health: .38, wait: 99 },
    { x: 1460, kit: ['tackle'], side: 'b', wait: 99 }
  ], log)
  battle.actors[1].rootedUntil = 99
  run(battle, 4)
  assert.ok(log.some(event => event.kind === 'support-position' && event.source === 0 && event.target === 1))
  assert.ok(log.some(event => event.kind === 'heal' && event.source === 0 && event.target === 1))
})

test('a backline support can heal at 460 px and retreats after a contact attack', () => {
  const log = []
  const battle = tacticalScenario([
    { x: 730, kit: ['healpulse','renewal','tackle'] },
    { x: 1190, kit: ['tackle'], health: .38, wait: 99 },
    { x: 1450, kit: ['tackle'], side:'b', wait: 99 }
  ], log)
  const [healer, ally, enemy] = battle.actors
  healer.behaviour = 'support'
  ally.rootedUntil = enemy.rootedUntil = 99
  run(battle, 1)
  assert.ok(log.some(event => event.kind === 'heal' && event.source === 0 && event.target === 1))
  healer.x = 1100
  ally.x = 1100
  enemy.x = 1375
  healer.pp.healpulse = healer.pp.renewal = 0
  let retreatDistance = 0
  for (let tick = 0; tick < 180; tick++) {
    battle.step(1 / 60)
    if (log.some(event => event.kind === 'cast' && event.source === 0 && event.moveId === 'tackle')) {
      retreatDistance = Math.max(retreatDistance, enemy.x - healer.x)
    }
  }
  assert.ok(log.some(event => event.kind === 'cast' && event.source === 0 && event.moveId === 'tackle'))
  assert.ok(retreatDistance > 245)
})

test('Follow Me pulls a targeted windup onto its tank and leaves the wounded ally unharmed', () => {
  const log = []
  const battle = tacticalScenario([
    { x: 800, species: 143, kit: ['followme', 'tackle'] },
    { x: 900, kit: ['tackle'], health: .40, wait: 99 },
    { x: 1010, kit: ['psychic'], side: 'b' }
  ], log)
  const [, ally, opponent] = battle.actors
  const before = ally.hp
  assert.ok(battle.manual(2, 'psychic'))
  assert.equal(opponent.cast.target, ally)
  run(battle, .8)
  assert.ok(log.some(event => event.kind === 'tactic' && event.effect === 'taunt' && event.target === 2))
  assert.ok(log.some(event => event.kind === 'damage' && event.source === 2 && event.target === 0))
  assert.equal(ally.hp, before)
})

test('Mofa interrupts Wish and Señuelo redirects a raid boss without spending Mofa', () => {
  const log = []
  const duel = tacticalScenario([
    { x: 750, kit: ['taunt', 'tackle'] },
    { x: 950, kit: ['wish', 'tackle'], side: 'b' },
    { x: 1030, kit: ['tackle'], side: 'b', health: .42, wait: 99 }
  ], log)
  assert.ok(duel.manual(1, 'wish'))
  run(duel, .75)
  assert.ok(log.some(event => event.kind === 'tactic' && event.effect === 'mute' && event.target === 1), JSON.stringify(log))
  assert.notEqual(duel.actors[1].cast?.moveId, 'wish')
  assert.equal(duel.manual(1, 'wish'), false)

  const raid = tacticalScenario([
    { x: 805, kit: ['followme', 'taunt', 'tackle'] },
    { x: 905, kit: ['tackle'], health: .42, wait: 99 },
    { x: 1000, species: 9, kit: ['psychic', 'wish'], side: 'boss', boss: true }
  ], [], true)
  assert.ok(raid.manual(2, 'psychic'))
  run(raid, .7)
  assert.equal(raid.actors[0].pp.followme, 4)
  assert.equal(raid.actors[2].tactics['taunt+'].source, raid.actors[0])
  assert.equal(raid.actors[0].pp.taunt, 5)
})

test('a second screen waits and picks the incoming category from another Royale team', () => {
  const log = []
  const battle = tacticalScenario([
    { x: 720, kit: ['reflect', 'lightscreen'] }, { x: 780, kit: ['lightscreen'] },
    { x: 840, kit: ['tackle'], wait: 99 },
    { x: 645, kit: ['tackle'], side: 'b', wait: 99 },
    { x: 1010, kit: ['psychic'], side: 'c' }
  ], log)
  assert.ok(battle.manual(4, 'psychic'))
  run(battle, .7)
  assert.equal(log.filter(event => event.kind === 'cast' && event.moveId === 'lightscreen').length, 1)
  assert.equal(log.filter(event => event.kind === 'cast' && event.moveId === 'reflect').length, 0)
  assert.ok(log.some(event => event.kind === 'absorbed' && event.source === 4))
})

test('a second taunt waits through the four-second recovery window and keeps the boss focus unchanged', () => {
  const battle = tacticalScenario([
    { x: 855, kit: ['followme'] }, { x: 900, kit: ['taunt'] },
    { x: 945, kit: ['tackle'], health: .42, wait: 99 },
    { x: 1000, species: 9, kit: ['psychic'], side: 'boss', boss: true, wait: 99 }
  ], [], true)
  const [first, second, ally, boss] = battle.actors
  boss.focusIndex = ally.index
  boss.next = 0
  assert.ok(battle.manual(boss.index, 'psychic'))
  boss.next = 99
  first.next = second.next = 99
  assert.equal(battle.manual(first.index, 'followme'), false)
  first.next = 0
  assert.ok(battle.manual(first.index, 'followme'))
  second.next = 0
  assert.equal(battle.manual(second.index, 'taunt'), false)
  second.next = 99
  run(battle, .5)
  assert.equal(boss.tactics['taunt+'].source, first)
  assert.equal(boss.tactics['taunt+'].until - battle.time > 2.8, true)
  assert.equal(battle.manual(second.index, 'taunt'), false)
  second.next = 99
  run(battle, 3.1)
  assert.equal(boss.focusIndex, ally.index)
  second.next = 0
  assert.equal(battle.manual(second.index, 'taunt'), false)
  second.next = 99
  run(battle, 4)
  second.next = 0
  assert.ok(battle.manual(second.index, 'taunt'))
  run(battle, .4)
  assert.equal(boss.tactics['taunt+'].source, second)
})

test('tactical PP can be set from learnsets and roles validate equipped move types', () => {
  const data = activeLearnsets()
  withBattleData({ learnsets: { ...data, moves: { ...data.moves, lifedew: { name: 'Gota Vital', mechanics: { pp: 20 } } } } },
    () => assert.equal(movePp(moves.lifedew), 20))
  assert.equal(movePp(moves.lifedew), 15)
  assert.ok(validBattleBehaviour('ranged', ['ember', 'psychic']))
  assert.ok(validBattleBehaviour('mixed', ['ember', 'tackle']))
  assert.ok(validBattleBehaviour('support', ['lifedew', 'aquaring']))
  assert.ok(validBattleBehaviour('defender', ['reflect']))
  assert.equal(validBattleBehaviour('melee', ['ember', 'tackle']), false)
})

test('Acua Aro heals wounded allies over time and emits healing feedback', () => {
  const battle = createBattle([
    { ...example(134), team:'party', viewerId:'same' },
    { ...example(19), team:'party', viewerId:'same' },
    { ...example(35), team:'party', viewerId:'other' },
    { ...example(9), team:'boss', boss:true }
  ], { auto:false, raid:true, random:() => .5 })
  const [caster, ally, outsider] = battle.actors
  battle.actors.forEach((actor, index) => { actor.x = 650 + index * 80 })
  ally.hp = outsider.hp = 30
  assert.ok(battle.manual(caster.index, 'aquaring'))
  run(battle, .9)
  assert.equal(ally.hp, 30)
  run(battle, .7)
  assert.ok(ally.hp > 30)
  assert.equal(outsider.hp, 30)
  assert.ok(battle.effects.some(effect => effect.kind === 'heal-feedback' && effect.target === ally.index))
})

test('Tóxico has a higher application rate for poison users and can coexist with burn', () => {
  function apply(species) {
    const battle = createBattle([example(species), example(19)], { auto:false, random:() => .65 })
    const [caster, target] = battle.actors
    caster.x = 750
    target.x = 860
    target.status = { kind:'burn', tick: 1, ends: 6, severity: 0 }
    assert.ok(battle.manual(caster.index, 'toxic'))
    run(battle, .7)
    assert.equal(target.status.kind, 'burn')
    return target.damageStatuses?.poison?.severity ?? 0
  }
  assert.equal(apply(25), 0)
  assert.equal(apply(23), 1)
})

test('thawing a frozen target adds fire damage and clears freeze on impact', () => {
  function damage(frozen) {
    const battle = createBattle([example(6), example(19)], { auto:false, random:() => .5 })
    const [caster, target] = battle.actors
    caster.abilities.clear()
    target.abilities.clear()
    caster.x = 750
    target.x = 860
    if (frozen) target.status = { kind:'freeze', ends:5 }
    assert.ok(battle.manual(caster.index, 'ember'))
    run(battle, 1)
    assert.equal(target.status?.kind, frozen ? 'burn' : undefined)
    return target.maxHp - target.hp
  }
  assert.ok(Math.abs(damage(true) - damage(false) * 1.5) <= 1)
})

test('Energy Recycle waits for an exhausted attack and an ally in range', () => {
  const log = []
  const battle = tacticalScenario([
    { x: 710, kit: ['energyrecycle', 'tackle'] },
    { x: 825, kit: ['ember'], wait: 99 },
    { x: 1000, kit: ['tackle'], side: 'b', wait: 99 }
  ], log)
  run(battle, .2)
  assert.equal(battle.actors[0].pp.energyrecycle, 5)
  battle.actors[1].pp.ember = 0
  run(battle, 1.5)
  assert.ok(log.some(event => event.kind === 'tactic' && event.effect === 'restorePp' && event.target === 1))
  assert.equal(battle.actors[1].pp.ember, 2)
})

const passiveBattle = (abilities, options = {}) => {
  const battle = createBattle([example(25, 50), example(143, 50)], { auto: false, random: () => .5, ...options })
  battle.actors.forEach((actor, index) => {
    actor.abilities = new Set(abilities[index] ?? [])
    actor.x = 730 + index * 75
    actor.hp = actor.maxHp = 1000
  })
  return battle
}

test('Regeneration ticks every five seconds and respects healing reduction', () => {
  const battle = passiveBattle([['regeneration']])
  const [actor] = battle.actors
  actor.hp = 500
  actor.tactics = { 'antiHeal+': { amount: .5, until: 11 } }
  run(battle, 4.9)
  assert.equal(actor.hp, 500)
  run(battle, .2)
  assert.equal(actor.hp, 510)
  run(battle, 5)
  assert.equal(actor.hp, 520)
  actor.hp = 0
  run(battle, 5)
  assert.equal(actor.hp, 0)
})

test('Sturdy raises both defenses by 5% at any HP and does not prevent a KO', () => {
  function damage(move, abilities, hp = 700) {
    const battle = passiveBattle([[], abilities])
    const [attacker, target] = battle.actors
    attacker.attack = attacker.specialAttack = 200
    target.defense = target.specialDefense = 100
    target.hp = hp
    assert.ok(battle.manual(0, move))
    run(battle, 1)
    return hp - target.hp
  }
  for (const move of ['punch', 'psychic']) {
    const normal = damage(move, [])
    const sturdy = damage(move, ['sturdy'])
    assert.ok(sturdy < normal)
    const k = 150 * battleLevelFactor(50)
    assert.ok(Math.abs(sturdy - normal * ((100 + k) / (105 + k))) <= 1)
  }
  assert.equal(damage('punch', ['sturdy'], 10), 10)
  const battle = passiveBattle([[], ['sturdy']])
  battle.actors[1].hp = battle.actors[1].maxHp = 10
  assert.ok(battle.manual(0, 'punch'))
  run(battle, 1)
  assert.equal(battle.actors[1].hp, 0)
})

test('Medical Expert boosts single and group support, and Reinforced Barrier boosts capacity only', () => {
  const battle = createBattle([25, 19, 35, 143].map((id, index) =>
    ({ ...example(id), team: index === 3 ? 'enemy' : 'ally' })), { auto: false, random: () => .5 })
  const [healer, ally, other] = battle.actors
  healer.abilities = new Set(['medical-expert', 'reinforced-barrier'])
  battle.actors.forEach((actor, index) => { actor.x = 730 + index * 60; actor.maxHp = 1000; actor.hp = 400 })
  ally.hp = 350
  assert.ok(battle.manual(0, 'healbeam'))
  run(battle, 1)
  assert.equal(ally.hp, 752)
  ally.hp = 350
  assert.ok(battle.manual(0, 'lifedew'))
  run(battle, .55)
  assert.equal(ally.hp, 523)
  assert.equal(other.hp, 573)
  assert.ok(battle.manual(0, 'reflect'))
  run(battle, .45)
  assert.equal(ally.screens.physical.hp, 240)
  assert.ok(ally.screens.physical.until - battle.time > 5.9 && ally.screens.physical.until - battle.time <= 6)
})

test('Iron Fist, Sniper and Executioner apply only to their qualifying damage', () => {
  function damage(id, ability, { random, hp = 1000 } = {}) {
    const battle = passiveBattle([ability ? [ability] : []], random === undefined ? {} : { random: () => random })
    const [, target] = battle.actors
    target.hp = hp
    assert.ok(battle.manual(0, id))
    run(battle, 1)
    return hp - target.hp
  }
  for (const [move, ability, params, scale] of [
    ['punch', 'iron-fist', {}, 1.25], ['tackle', 'iron-fist', {}, 1],
    ['punch', 'sniper', { random: .05 }, 1.25], ['psychic', 'sniper', { random: .05 }, 1.25],
    ['punch', 'sniper', {}, 1], ['psychic', 'executioner', { hp: 249 }, 1.15],
    ['psychic', 'executioner', { hp: 250 }, 1]
  ]) assert.ok(Math.abs(damage(move, ability, params) - damage(move, null, params) * scale) <= 1, ability + ' / ' + move)
})

test('Rough Skin retaliates only against contact and does not chain', () => {
  const battle = passiveBattle([['rough-skin'], ['rough-skin']])
  const [actor, target] = battle.actors
  assert.ok(battle.manual(0, 'ember'))
  run(battle, .9)
  assert.equal(actor.hp, 1000)
  const before = target.hp
  assert.ok(battle.manual(0, 'punch'))
  run(battle, .9)
  assert.equal(actor.hp, 1000 - Math.round((before - target.hp) * .1))
})

test('Inner Focus reduces flinch and hit interruption while Vital Spirit only prevents sleep', () => {
  function durations(ability) {
    const battle = passiveBattle([[], ability ? [ability] : []], { random: () => .08 })
    const [, target] = battle.actors
    assert.ok(battle.manual(0, 'firepunch'))
    run(battle, .3)
    const strike = battle.effects.find(effect => effect.kind === 'hit' && effect.damage)
    return [target.flinchUntil - strike.at, target.hurtUntil - strike.at]
  }
  const normal = durations()
  durations('inner-focus').forEach((duration, i) => assert.ok(Math.abs(duration - normal[i] * .7) < 1e-7))
  const battle = passiveBattle([[], ['vital-spirit']])
  const [, target] = battle.actors
  assert.ok(battle.manual(0, 'hypnosis'))
  run(battle, 1)
  assert.equal(target.status, null)
  assert.ok(battle.manual(0, 'poisonpowder'))
  run(battle, 1)
  assert.equal(target.status?.kind, 'poison')
})

test('Corrosion increases only attributed poison damage and keeps elemental immunities', () => {
  function poison(ability, types) {
    const battle = passiveBattle([ability ? [ability] : []])
    const [, target] = battle.actors
    if (types) target.types = types
    assert.ok(battle.manual(0, 'poisonpowder'))
    run(battle, 1.8)
    return [target.status?.source, 1000 - target.hp]
  }
  assert.deepEqual(poison(), [0, 20])
  assert.deepEqual(poison('corrosion'), [0, 24])
  assert.deepEqual(poison('corrosion', ['steel']), [undefined, 0])
})

test('Earth Absorb heals once from a multi-hit attack and prevents damage from every hit', () => {
  const battle = passiveBattle([[], ['earth-absorb']])
  const [, target] = battle.actors
  target.hp = 500
  assert.ok(battle.manual(0, 'bonemerang'))
  run(battle, 1.2)
  assert.equal(target.hp, 620)
  assert.equal(battle.effects.filter(effect => effect.absorbed).length, 2)
})

test('Shield Breaker spends only the base damage covered by the shield', () => {
  function damage(ability, shield) {
    const battle = passiveBattle([ability ? [ability] : []])
    const [, target] = battle.actors
    if (shield) target.teamShield = { hp: 30, until: 5, kind: 'both' }
    assert.ok(battle.manual(0, 'punch'))
    run(battle, 1)
    return 1000 - target.hp
  }
  const base = damage()
  assert.equal(damage('shield-breaker', false), base)
  assert.equal(damage(null, true), base - 30)
  assert.equal(damage('shield-breaker', true), Math.round(base - 30 / 1.3))
})

test('First Aid picks the most injured eligible teammate once and ignores other raid viewers', () => {
  const log = []
  const battle = createBattle([25, 19, 35, 52, 9].map((id, index) => ({
    ...example(id, 60), team: index === 4 ? 'boss' : 'raid', viewerId: index < 3 ? 'a' : 'b', boss: index === 4
  })), { auto: false, raid: true, random: () => .5, onCombatEvent: event => log.push(event) })
  const [medic, ally, weakest, stranger] = battle.actors
  battle.actors.forEach((actor, index) => {
    actor.abilities = new Set()
    actor.x = [650, 820, 850, 880, 960][index]
    actor.maxHp = actor.hp = 1000
  })
  medic.abilities.add('first-aid')
  for (const target of [ally, weakest, stranger]) { target.types = ['normal']; target.specialDefense = 100 }
  ally.hp = 304; weakest.hp = 301; stranger.hp = 300
  assert.ok(battle.manual(4, 'surf'))
  run(battle, 1.2)
  assert.equal(log.find(event => event.move === 'Primeros Auxilios').target, weakest.index)
  weakest.hp = 301
  assert.ok(battle.manual(4, 'surf'))
  run(battle, 1.2)
  assert.equal(log.filter(event => event.move === 'Primeros Auxilios').length, 1)
})

test('Natural Protector lowers the guard damage without changing the teammate share', () => {
  function damage(protector, shared) {
    const battle = createBattle([25, 19, 35].map((id, index) => ({ ...example(id, 50), team: index ? 'a' : 'b' })),
      { auto: false, random: () => .5 })
    const [attacker, ally, guard] = battle.actors
    battle.actors.forEach((actor, index) => {
      actor.abilities = new Set()
      actor.x = [730, 805, 860][index]
      actor.hp = actor.maxHp = 1000
    })
    guard.abilities.add('friend-guard')
    if (protector) guard.abilities.add('natural-protector')
    if (shared) guard.tactics = { 'redirect+': { amount: .25, until: 6 } }
    assert.ok(battle.manual(attacker.index, 'punch'))
    run(battle, 1)
    return [1000 - ally.hp, 1000 - guard.hp]
  }
  for (const shared of [false, true]) {
    const [ally, guard] = damage(false, shared)
    assert.deepEqual(damage(true, shared), [ally, Math.round(guard * .8)])
  }
})

test('a team’s damaging weather cannot hurt its own side', () => {
  for (const weather of ['hail', 'sandstorm']) {
    const battle = createBattle([{ ...example(6), team: 'a' }, { ...example(19), team: 'a' },
      { ...example(52), team: 'b' }], { auto:false, random: () => .5 })
    assert.ok(battle.manual(0, weather))
    run(battle, 4)
    const [caster, ally, rival] = battle.actors
    assert.equal(caster.hp, caster.maxHp)
    assert.equal(ally.hp, ally.maxHp)
    assert.ok(rival.hp < rival.maxHp)
  }
})

test('allies and raid bosses do not create movement barriers', () => {
  const battle = createBattle([{...example(6),team:'party'},{...example(9),team:'party'},
    {...example(149),team:'boss',boss:true}], {auto:false,raid:true})
  const positions = [521, 534, 548]
  battle.actors.forEach((actor,index)=>{actor.x=positions[index]})
  battle.step(1/30)
  assert.deepEqual(battle.actors.map(actor=>actor.x),positions)
})

test('team support heals allies and area attacks cannot hurt them', () => {
  const battle = createBattle([{ ...example(6), team: 'a', support: 'healpulse' }, { ...example(7), team: 'a' },
    { ...example(19), team: 'b' }], { auto:false, random: () => .5 })
  const [healer, ally, enemy] = battle.actors
  healer.x = 500
  ally.x = 580
  enemy.x = 650
  ally.hp = Math.floor(ally.maxHp / 2)
  const hp = ally.hp
  assert.equal(healer.pp.healpulse, 4)
  assert.ok(battle.manual(0, 'healpulse'))
  run(battle, 1)
  assert.ok(ally.hp > hp)
  const healed = ally.hp
  assert.ok(battle.manual(0, 'quake'))
  run(battle, 1)
  assert.equal(ally.hp, healed)
  assert.ok(enemy.hp < enemy.maxHp)
})

test('boss-specific moves can hit a group and have unlimited ultimate PP', () => {
  const battle = createBattle([{...example(9, 22), boss:true, team:'boss', bossMoves:['raidshellslam'], bossUltimate:'ultimate-water'},
    {...example(19),team:'party'},{...example(20),team:'party'}], {auto:false,raid:true,random:()=>.5})
  const [boss, ...party] = battle.actors
  assert.deepEqual(boss.kit,['raidshellslam','ultimate-water'])
  assert.equal(boss.ultimatePp, Infinity)
  boss.x = 500
  party[0].x = 650
  party[1].x = 740
  assert.ok(battle.manual(0,'raidshellslam'))
  run(battle,1)
  assert.ok(party.every(actor=>actor.hp < actor.maxHp))
})

test('boss health and other stats scale independently from the global battle HP setting', () => {
  const normal = createBattle([example(9)], {auto:false}).actors[0]
  const boss = createBattle([{...example(9), boss:true, hpBoost:5, statBoost:1.2}], {auto:false,hpMultiplier:2}).actors[0]
  assert.equal(boss.maxHp, normal.maxHp * 5)
  for (const key of ['attack','defense','specialAttack','specialDefense','speed']) assert.equal(boss[key], normal[key] * 1.2)
})

test('raid HP multiplier and timeout yield a boss win without sudden death', () => {
  const bossEntry = {...example(9), team: 'boss', boss: true, hpBoost: 8}
  const battle = createBattle([{ ...example(19), team: 'party' }, bossEntry], { raid: true, duration: 1 })
  const [,boss] = battle.actors
  assert.ok(boss.maxHp > 500)
  run(battle, 1.1)
  assert.equal(battle.over, true)
  assert.equal(battle.winner, boss)
  assert.equal(battle.suddenDeath, false)
})

test('Intimidate reduces physical Attack once and Skill Link adds two shots', () => {
  const entries = [example(90), example(23), example(24)]
  const battle = createBattle(entries, { auto:false, random: () => .5 })
  const [shellder] = battle.actors
  const base = createBattle([example(90), example(19)], {auto:false}).actors[0].attack
  assert.equal(shellder.attack, base * .9)
  assert.ok(battle.manual(0, 'spear'))
  const shots = new Set()
  for (let step = 0; step < 160; step++) {
    battle.step(1 / 120)
    for (const projectile of battle.projectiles) shots.add(projectile)
  }
  assert.equal(shots.size, 5)
})

test('Toxic Orb poisons eligible holders and Poison Heal restores HP on its ticks', () => {
  const entries = [285, 19, 81].map(id => ({ ...example(id), heldItem: 'toxic-orb' }))
  const battle = createBattle(entries, { auto: false, random: () => .5 })
  const [shroomish, rattata, magnemite] = battle.actors
  shroomish.hp = Math.floor(shroomish.maxHp / 2)
  const before = shroomish.hp
  run(battle, 3.2)
  assert.equal(shroomish.status.kind, 'poison')
  assert.equal(shroomish.hp - before, Math.round(shroomish.maxHp * .04))
  assert.equal(rattata.status.kind, 'poison')
  assert.ok(rattata.hp < rattata.maxHp)
  assert.equal(magnemite.status, null)
})

test('Damp Rock keeps rain active five extra seconds', () => {
  const battle = createBattle([{ ...example(131), heldItem: 'damp-rock' }, example(19)], { auto: false })
  assert.ok(battle.manual(0, 'rain'))
  run(battle, 10)
  assert.equal(battle.field.kind, 'rain')
  run(battle, 5)
  assert.equal(battle.field, null)
})

test('regional forms have independent types, stats and battle kits', () => {
  const regional = battleSpecies(10091)
  const base = battleSpecies(19)
  assert.deepEqual(regional[2], ['dark', 'normal'])
  assert.notDeepEqual(battleSpecies(10100)[1], battleSpecies(26)[1])
  assert.notDeepEqual(moveOptions(regional[0], regional[2], regional[3], 20), moveOptions(base[0], base[2], base[3], 20))
  assert.deepEqual(battleSpecies(10175)[2], ['dark', 'normal'])
  assert.equal(battleSpecies(862)[4], 10175)
})

test('Ditto copies the strongest eligible rival in place with its own HP and five PP at most', () => {
  const entries = [example(132), example(570), example(52), example(6, 31)]
  const battle = createBattle(entries, { auto: false })
  const [ditto, zorua, , charizard] = battle.actors
  const original = createBattle([example(132), example(132)], { auto: false }).actors[0]
  assert.equal(ditto.id, 132)
  assert.equal(ditto.maxHp, original.maxHp)
  assert.equal(ditto.x, original.x)
  assert.equal(ditto.appearance.id, 6)
  assert.equal(ditto.attack, charizard.attack)
  assert.deepEqual(ditto.types, charizard.types)
  assert.notEqual(ditto.pp, charizard.pp)
  assert.ok(Object.values(ditto.pp).every(pp => pp <= 5))
  assert.equal(zorua.appearance, undefined)
  assert.ok(zorua.abilities.has('ambush'))
})

test('Zorua keeps its appearance while equipment changes the form and signature type', () => {
  const battle = createBattle([example(570), { ...example(649), heldItem: 'burn-drive' },
    { ...example(493), heldItem: 'mystic-water' }, { ...example(888), heldItem: 'rusted-sword' }], { auto: false, random: () => .5 })
  const [zorua, genesect, arceus, zacian] = battle.actors
  assert.equal(zorua.appearance, undefined)
  assert.equal(genesect.form, 'fire')
  assert.deepEqual(arceus.types, ['water'])
  assert.ok(zacian.types.includes('steel'))
  assert.equal(zacian.form, 'crowned')
  zorua.x = 500
  genesect.x = 700
  assert.ok(battle.manual(1, 'technoblast'))
  run(battle, .5)
  assert.equal(battle.projectiles[0].move.type, 'fire')
  run(battle, .5)
  assert.equal(zorua.appearance, undefined)
})

test('money moves reward each damaging impact', () => {
  const entries = [example(1000), example(19), example(20), example(52)]
  const rewards = []
  const battle = createBattle(entries, { auto: false, random: () => .5, onMoveReward: (actor, amount) => rewards.push([actor.id, amount]) })
  assert.ok(battle.actors[0].kit.includes('makeitrain'))
  assert.ok(battle.actors[3].kit.includes('payday'))
  battle.actors.forEach((actor, index) => { actor.x = 500 + index * 75 })
  assert.ok(battle.manual(0, 'makeitrain'))
  run(battle, 1)
  assert.deepEqual(rewards, [[1000, 400], [1000, 400], [1000, 400]])
  run(battle, 1)
  assert.ok(battle.manual(3, 'payday'))
  run(battle, 1)
  assert.deepEqual(rewards, [[1000, 400], [1000, 400], [1000, 400], [52, 100]])
})

test('Dragon Darts emits two separate Dreepy shots', () => {
  const battle = createBattle([example(887), example(19)], { auto: false, random: () => .5 })
  assert.ok(battle.actors[0].kit.includes('dragondarts'))
  assert.ok(battle.manual(0, 'dragondarts'))
  run(battle, .5)
  assert.equal(battle.projectiles.length, 1)
  run(battle, .2)
  assert.equal(battle.projectiles.length, 2)
  assert.ok(battle.projectiles.every(shot => shot.move.visual === 'dreepy'))
})

test('Mimikyu and Eiscue absorb their first five qualifying attacks', () => {
  for (const [id, form] of [[778, 'busted'], [875, 'noice']]) {
    const battle = createBattle([example(130), example(id)], { auto: false, random: () => .5 })
    const [attacker, defender] = battle.actors
    for (let hit = 1; hit <= 6; hit++) {
      attacker.x = 500
      defender.x = 700
      assert.ok(battle.manual(0, 'rocks'))
      run(battle, 1)
      assert.equal(defender.form, hit >= 5 ? form : null)
      if (hit <= 5) assert.equal(defender.hp, defender.maxHp)
      else assert.ok(defender.hp < defender.maxHp)
    }
  }
})

test('Palafin changes at ten seconds and Galarian Darmanitan enters Zen Mode below half HP', () => {
  const battle = createBattle([example(964), example(10177)], { auto: false })
  const [palafin, darmanitan] = battle.actors
  palafin.hp = 1
  darmanitan.hp = 1
  run(battle, 9.9)
  assert.equal(palafin.form, null)
  assert.equal(darmanitan.form, 'zen')
  assert.deepEqual(darmanitan.types, ['ice', 'fire'])
  run(battle, .2)
  assert.equal(palafin.form, 'hero')
})

test('Minior switches in place at half HP and Castform follows changing weather', () => {
  const battle = createBattle([example(774), example(351), example(19)], { auto: false })
  const [minior, castform] = battle.actors
  const { x, maxHp } = minior
  minior.hp = Math.floor(maxHp / 2)
  run(battle, .1)
  assert.equal(minior.form, 'core')
  assert.equal(minior.x, x)
  assert.equal(minior.hp, Math.floor(maxHp / 2))
  assert.equal(battle.actors.length, 3)
  assert.ok(battle.manual(1, 'rain'))
  run(battle, 1)
  assert.equal(castform.form, 'rain')
  assert.deepEqual(castform.types, ['water'])
  run(battle, 10)
  assert.equal(castform.form, null)
  assert.deepEqual(castform.types, ['normal'])
})

test('Leppa Berry adds two regular PP and Leftovers improves Recover', () => {
  const entries = [{ ...example(120), heldItem: 'leftovers' }, { ...example(19), heldItem: 'leppa-berry' }]
  const battle = createBattle(entries, { auto: false })
  const [, basic] = battle.actors
  const unboosted = createBattle([example(120), example(19)], { auto: false })
  for (const key of Object.keys(basic.pp)) assert.equal(basic.pp[key], unboosted.actors[1].pp[key] + 2)
  const [holder] = battle.actors
  holder.hp = Math.floor(holder.maxHp * .1)
  const before = holder.hp
  assert.ok(battle.manual(0, 'recover'))
  run(battle, 1)
  assert.equal(holder.hp - before, Math.round(holder.maxHp * .5))
})

test('hail chips non-Ice Pokémon on three-second ticks and Sun launches Solar Beam immediately', () => {
  const battle = createBattle([example(131), example(1)], { auto: false, random: () => .5 })
  battle.manual(0, 'hail')
  run(battle, 3.6)
  assert.equal(battle.field.kind, 'hail')
  assert.equal(battle.actors[0].hp, battle.actors[0].maxHp)
  assert.ok(battle.actors[1].hp < battle.actors[1].maxHp)
  assert.ok(battle.manual(1, 'sun'))
  run(battle, .6)
  assert.equal(battle.field.kind, 'sun')
  assert.ok(battle.manual(1, 'solar'))
  assert.equal(battle.projectiles.length, 1)
})

test('Dig is untargetable while approaching, then damages the target', () => {
  const battle = createBattle([example(28), example(19)], { auto: false, random: () => .5 })
  const [digger, target] = battle.actors
  digger.x = 620
  target.x = 760
  assert.ok(battle.manual(0, 'dig'))
  assert.ok(battle.manual(1, 'tackle'))
  run(battle, 1.8)
  assert.equal(digger.hp, digger.maxHp)
  assert.ok(target.hp < target.maxHp)
})

test('Recover is limited to low HP, with the configured battle HP multiplier', () => {
  const entries = [example(120), example(19)]
  const base = createBattle(entries).actors[0].maxHp
  const battle = createBattle(entries, { auto: false, hpMultiplier: 2, random: () => .5 })
  const [actor] = battle.actors
  assert.equal(actor.maxHp, base * 2)
  assert.equal(moves.recover.pp, 1)
  assert.equal(moves.guard.pp, 3)
  assert.equal(battle.manual(0, 'recover'), false)
  actor.hp = Math.floor(actor.maxHp * .2)
  const before = actor.hp
  assert.equal(battle.manual(0, 'recover'), true)
  run(battle, 1)
  assert.equal(actor.hp - before, Math.round(actor.maxHp * .4))
})

test('Fisura damages distant grounded enemies and leaves flying enemies unharmed', () => {
  const battle = createBattle([example(28, 31), example(19), example(16)], { auto: false, random: () => .5 })
  const [caster, grounded, flying] = battle.actors
  caster.x = 180
  grounded.x = 1710
  assert.equal(battle.manual(0, 'ultimate-ground'), true)
  run(battle, 1.5)
  assert.ok(grounded.hp > 0 && grounded.hp < grounded.maxHp)
  assert.equal(flying.hp, flying.maxHp)
})

test('walking contact is harmless, but tackle hits once and pushes the opponent', () => {
  const battle = createBattle([example(1), example(25)], { auto: false, random: () => .5 })
  const [actor, opponent] = battle.actors
  actor.x = opponent.x = 1000
  run(battle, .2)
  assert.equal(opponent.hp, opponent.maxHp)
  actor.x = 880
  assert.equal(battle.manual(0, 'tackle'), true)
  run(battle, .4)
  assert.ok(opponent.hp < opponent.maxHp)
  assert.ok(opponent.x > 1000)
  assert.equal(battle.effects.filter(effect => effect.kind === 'hit').length, 1)
})

test('different Pokémon can use ultimates at the same time and normal attacks respect immunity', () => {
  const battle = createBattle([example(3, 31), example(74, 31)], { auto: false, random: () => .5 })
  const [actor, opponent] = battle.actors
  actor.x = 700
  opponent.x = 900
  assert.equal(battle.manual(0, 'ultimate-grass'), true)
  assert.equal(battle.manual(1, 'ultimate-rock'), true)
  assert.deepEqual(battle.ultimates.map(scene => scene.index), [0, 1])
  run(battle, 1)
  assert.equal(battle.manual(0, 'ultimate-grass'), false)
  const immune = createBattle([example(25), example(74)], { auto: false })
  immune.actors[0].x = 700
  immune.actors[1].x = 900
  assert.equal(immune.manual(0, 'pulse'), true)
  run(immune, 1)
  assert.equal(immune.actors[1].hp, immune.actors[1].maxHp)
  assert.deepEqual(movesFor(3, ['grass'], true), ['tackle', 'leaf', 'spores', 'solar', 'ultimate-grass'])
  assert.deepEqual(movesFor(2, ['grass'], false), ['tackle', 'leaf', 'spores', 'solar', 'ultimate-grass'])
})

test('projectiles, damage and other fighters keep moving during an ultimate', () => {
  const battle = createBattle([example(3, 45), example(9, 45), example(6, 45)], { auto: false, random: () => .5 })
  const [caster, shooter, target] = battle.actors
  caster.x = 150
  shooter.x = 850
  target.x = 1350
  assert.ok(battle.manual(1, 'hydro'))
  run(battle, .45)
  assert.equal(battle.projectiles.length, 1)
  const shot = battle.projectiles[0]
  const origin = shot.x
  assert.ok(battle.manual(0, 'ultimate-grass'))
  assert.ok(battle.manual(2, 'ember'))
  run(battle, .25)
  assert.ok(shot.x > origin)
  run(battle, .54)
  assert.ok(battle.ultimate?.charging)
  assert.ok(target.hp < target.maxHp)
  assert.ok(!battle.projectiles.includes(shot))
})

test('raid HP extends survival against percentage damage and bosses ignore knockback', () => {
  const damageAgainst = hpBoost => {
    const battle = createBattle([{ ...example(25, 45), team: 'players' },
      { ...example(9, 45), team: 'boss', boss: true, hpBoost }], { auto: false, raid: true, random: () => .5 })
    const [viewer, boss] = battle.actors
    viewer.x = 900
    boss.x = 975
    assert.ok(battle.manual(0, 'struggle'))
    run(battle, .5)
    assert.equal(boss.x, 975)
    assert.ok(boss.hp < boss.maxHp)
    return { hp: boss.maxHp, damage: boss.maxHp - boss.hp }
  }
  const normal = damageAgainst(1)
  const boosted = damageAgainst(5.3)
  assert.equal(boosted.hp, Math.round(normal.hp * 5.3))
  assert.equal(boosted.damage, normal.damage)
})

test('a raid boss at the arena edge can fire at extended range while under attack', () => {
  const battle = createBattle([{ ...example(6, 45), team: 'players' },
    { ...example(9, 45), team: 'boss', boss: true, margin: 230, hpBoost: 5, bossMoves: ['raidcannons'] }],
  { raid: true, random: () => .5 })
  const [player, boss] = battle.actors
  player.x = boss.x - 850
  player.next = 10
  player.dashReady = 10
  boss.dashReady = 10
  boss.hurtUntil = 10
  run(battle, 1.2)
  assert.equal(boss.lastMove, 'raidcannons')
  assert.ok(battle.projectiles.some(shot => shot.actor === boss))
  run(battle, 1.3)
  assert.ok(player.hp < player.maxHp)
})

test('a cornered Alcremie relocates and raid allies separate without blocking dash movement', () => {
  const battle = createBattle([
    ...[6, 9, 25].map(id => ({ ...example(id, 45), team: 'party' })),
    { ...example(869, 45), team: 'boss', boss: true, margin: 230, hpBoost: 10 }
  ], { raid: true, random: () => .5 })
  const boss = battle.actors.at(-1)
  const corner = boss.x
  boss.blinkReady = 0
  boss.dashReady = 30
  battle.actors.slice(0, -1).forEach(actor => {
    actor.x = corner - 4
    actor.next = 20
    actor.dashReady = 20
  })
  battle.step(1 / 60)
  assert.equal(boss.x, corner - 550)
  assert.ok(battle.effects.some(effect => effect.kind === 'boss-blink'))
  assert.ok(new Set(battle.actors.slice(0, -1).map(actor => actor.x)).size > 1)
})

test('the knockout feed keeps only the last three rival defeats with the responsible fighter', () => {
  const battle = createBattle([{ ...example(9, 45), team: 'attackers' },
    ...Array.from({ length: 4 }, () => ({ ...example(19), team: 'viewers' }))],
  { auto: false, raid: true, random: () => .5 })
  battle.actors[0].x = 700
  battle.actors.slice(1).forEach((actor, index) => {
    actor.x = 760 + index * 35
    actor.hp = 1
  })
  assert.ok(battle.manual(0, 'surf'))
  run(battle, 1)
  assert.deepEqual(battle.knockouts.map(({ killer, target }) => [killer, target]), [[0, 2], [0, 3], [0, 4]])
})

test('boss areas, geysers and multihit ultimates damage at most three distinct opponents per cast', () => {
  for (const [move, positions, duration] of [
    ['raidshellslam', [690, 730, 770, 810, 850], 1],
    ['raidgeysers', [700, 790, 920, 1050, 1180], 3],
    ['ultimate-water', [690, 730, 770, 810, 850], 4]
  ]) {
    const battle = createBattle([{ ...example(9, 45), team: 'boss', boss: true, bossMoves: [move] },
      ...positions.map(() => ({ ...example(19, 100), team: 'party' }))],
    { auto: false, raid: true, random: () => .5 })
    battle.actors[0].x = 600
    positions.forEach((x, i) => { battle.actors[i + 1].x = x })
    assert.ok(battle.manual(0, move), move)
    run(battle, duration)
    assert.equal(battle.actors.slice(1).filter(actor => actor.hp < actor.maxHp).length, 3, move)
  }
})

test('level increases stats, and the HP colors change at the intended thresholds', () => {
  const battle = createBattle([example(1, 10), example(1, 30)], { auto: false })
  assert.ok(battle.actors[1].maxHp > battle.actors[0].maxHp)
  assert.ok(battle.actors[1].attack > battle.actors[0].attack)
  assert.notEqual(hpColor(.51), hpColor(.50))
  assert.notEqual(hpColor(.21), hpColor(.20))
  assert.equal(nationalStats.filter(([, stats]) => stats.length === 6).length, 1025)
})

test('automatic rounds terminate with the sole survivor when there is one', () => {
  const battle = createBattle([example(6), example(10)], { random: () => .5 })
  run(battle, 60.1)
  assert.equal(battle.over, true)
  assert.ok(battle.winner)
  assert.equal(battle.actors.filter(actor => actor.hp > 0).length, 1)
})

test('Slowbro backs away during cooldown and favors water against a fire Pokémon', () => {
  const battle = createBattle([example(80), example(4)], { random: () => .5 })
  const [slowbro, opponent] = battle.actors
  slowbro.x = 800
  opponent.x = 960
  opponent.next = 60
  battle.step(1 / 30)
  assert.ok(slowbro.x < 800)
  slowbro.next = 0
  battle.step(1 / 30)
  assert.equal(slowbro.cast.move.type, 'water')
})

test('Impactrueno rolls its status and freeze prevents actions for five seconds', () => {
  const rolls = [.5, .09]
  const battle = createBattle([example(25), example(19)], { auto: false, random: () => rolls.shift() ?? .5 })
  const [actor, target] = battle.actors
  actor.x = 800
  target.x = 950
  battle.manual(0, 'thunder')
  run(battle, .7)
  assert.equal(target.status.kind, 'paralysis')
  const frozen = createBattle([example(131), example(19)], { auto: false, random: () => .08 })
  frozen.actors[0].x = 800
  frozen.actors[1].x = 950
  frozen.manual(0, 'ice')
  run(frozen, .7)
  assert.equal(frozen.actors[1].status.kind, 'freeze')
  assert.equal(frozen.manual(1, 'tackle'), false)
  run(frozen, 5)
  assert.equal(frozen.actors[1].status, null)
  assert.equal(frozen.manual(1, 'tackle'), true)
})

test('sleep can break on a hit and successive poison applications add a stack', () => {
  const battle = createBattle([example(46), example(19)], { auto: false, random: () => .29 })
  const [actor, target] = battle.actors
  actor.x = 800
  target.x = 950
  battle.manual(0, 'spores')
  run(battle, .7)
  assert.equal(target.status.kind, 'sleep')
  battle.manual(0, 'leaf')
  run(battle, .7)
  assert.equal(target.status, null)
  battle.manual(0, 'poison')
  run(battle, .8)
  const initial = target.hp
  run(battle, 1)
  const lightDamage = initial - target.hp
  battle.manual(0, 'poison')
  run(battle, .8)
  assert.equal(target.status.severity, 2)
  assert.ok(lightDamage > 0)
})

test('rain heals its caster for nine ticks and sunny day replaces it immediately', () => {
  const battle = createBattle([example(131), example(37)], { auto: false, random: () => .5 })
  const [caster, rival] = battle.actors
  caster.hp = caster.maxHp * .5
  rival.hp = rival.maxHp * .5
  assert.equal(battle.manual(0, 'rain'), true)
  run(battle, .5)
  assert.equal(battle.field.kind, 'rain')
  assert.equal(battle.field.ends - battle.field.start, 9)
  run(battle, 10)
  assert.ok(Math.abs(caster.hp / caster.maxHp - .59) < 1e-7)
  assert.equal(rival.hp / rival.maxHp, .5)
  assert.equal(battle.field, null)
  battle.manual(0, 'rain')
  run(battle, .5)
  battle.manual(1, 'sun')
  run(battle, .5)
  assert.equal(battle.field.kind, 'sun')
  const unchanged = caster.hp
  run(battle, 3)
  assert.equal(caster.hp, unchanged)
})

test('fields apply their damage multipliers and Electric Terrain prevents sleep', () => {
  const attack = (move, field) => {
    const battle = createBattle([example(151), example(143)], { auto: false, random: () => .25 })
    const [actor, target] = battle.actors
    actor.x = 800
    target.x = 970
    if (field) {
      battle.manual(0, field)
      run(battle, .5)
    }
    battle.manual(0, move)
    run(battle, 1)
    return { damage: target.maxHp - target.hp, status: target.status?.kind }
  }
  for (const [move, field, multiplier] of [
    ['water', 'rain', 1.5], ['ember', 'rain', .5], ['ember', 'sun', 1.5], ['water', 'sun', .5],
    ['thunder', 'electricField', 1.2], ['leaf', 'grassField', 1.2]
  ]) {
    assert.ok(Math.abs(attack(move, field).damage - attack(move).damage * multiplier) <= 1, move + ' ' + field)
  }
  assert.equal(attack('hypnosis').status, 'sleep')
  assert.equal(attack('hypnosis', 'electricField').status, undefined)
})

test('Grassy Terrain heals only Grass types, even when someone else casts it', () => {
  const battle = createBattle([example(151), example(1), example(143)], { auto: false, random: () => .5 })
  for (const actor of battle.actors) actor.hp = actor.maxHp * .5
  battle.manual(0, 'grassField')
  run(battle, 10.6)
  const ratios = battle.actors.map(actor => actor.hp / actor.maxHp)
  assert.equal(ratios[0], .5)
  assert.ok(Math.abs(ratios[1] - .6) < 1e-7)
  assert.equal(ratios[2], .5)
})

test('every National Pokédex species learns four distinct moves progressively, and ultimates unlock at 31', () => {
  for (const [id, , types, final] of nationalStats) {
    for (const [level, count] of [[1, 1], [5, 2], [10, 3], [20, 4]]) {
      assert.equal(new Set(movesFor(id, types, final, level).filter(key => !moves[key].ultimate)).size, count)
    }
    assert.ok(moveOptions(id, types, final, 20).every(key => moves[key]))
  }
  assert.equal(movesFor(3, ['grass'], true, 30).includes('ultimate-grass'), false)
  assert.equal(movesFor(3, ['grass'], true, 31).includes('ultimate-grass'), true)
})

test('individual Ascuas rolls for burn rather than applying it automatically', () => {
  for (const [roll, expected] of [[.09, 'burn'], [.11, undefined]]) {
    const battle = createBattle([example(4), example(19)], { auto: false, random: () => roll })
    battle.actors[0].x = 800
    battle.actors[1].x = 950
    battle.manual(0, 'ember')
    run(battle, .8)
    assert.equal(battle.actors[1].status?.kind, expected)
  }
})

test('random preview picks stages at 16 and 31 while retaining the family learnset', () => {
  assert.deepEqual([1, 15, 16, 30, 31].map(level => formAtLevel(4, level)), [4, 4, 5, 5, 6])
  assert.deepEqual([1, 16, 31].map(level => formAtLevel(6, level)), [4, 5, 6])
  assert.equal(formAtLevel(133, 31), 133)
  assert.equal(formAtLevel(134, 16), 134)
  assert.deepEqual(movesFor(4, ['fire'], false, 20), movesFor(6, ['fire', 'flying'], true, 20))
  assert.deepEqual(movesFor(123, ['bug', 'flying'], false, 31), ['quick', 'air', 'agility', 'lunge', 'ultimate-bug'])
})

test('a timeout starts one sudden-death rematch between the survivors', () => {
  const battle = createBattle([example(19, 1), example(19, 1)], { duration: 60, random: () => 0 })
  battle.actors.forEach(actor => { actor.next = 100 })
  run(battle, 60.1)
  assert.equal(battle.suddenDeath, true)
  assert.equal(battle.over, false)
  assert.ok(battle.actors.every(actor => actor.hp === Math.ceil(actor.maxHp * .25)))
  run(battle, 25.1)
  assert.equal(battle.over, true)
})

test('timeout awards the round to the healthier Pokémon and actor margins stop movement', () => {
  const battle = createBattle([{ ...example(19, 1), margin: 155 }, example(19, 1)], { duration: 60, random: () => .5 })
  const [leader, rival] = battle.actors
  leader.knockback = -2700
  leader.next = rival.next = 200
  rival.hp -= 5
  run(battle, .1)
  assert.ok(leader.x >= 155 && leader.x < 165)
  run(battle, 60.1)
  assert.equal(battle.winner, leader)
})

test('empty PP forces fixed-damage Struggle past immunities with recoil damage', () => {
  const battle = createBattle([example(19, 1), example(92, 1)], { random: () => .5 })
  const [actor, ghost] = battle.actors
  actor.x = 800
  ghost.x = 910
  ghost.next = 100
  assert.equal(actor.pp.tackle, 20)
  actor.pp.tackle = 0
  for (let frame = 0; frame < 90 && ghost.hp === ghost.maxHp; frame++) battle.step(1 / 30)
  assert.equal(ghost.hp, ghost.maxHp - Math.ceil(ghost.maxHp * .2))
  assert.equal(actor.hp, actor.maxHp - Math.ceil(actor.maxHp * .1))
})

test('all 18 ultimate scenes complete even when used alongside another ultimate', () => {
  const keys = Object.keys(moves).filter(key => moves[key].ultimate && !['ultimate-sanctuary', 'ultimate-spinda'].includes(key))
  assert.equal(keys.length, 18)
  for (const key of keys) {
    const battle = createBattle([example(143, 31), example(3, 31), example(9, 31)], { auto: false, random: () => .5 })
    assert.equal(battle.manual(0, key), true, key)
    assert.equal(battle.manual(1, 'ultimate-grass'), true, key)
    run(battle, 8)
    assert.equal(battle.ultimate, null, key)
    assert.equal(battle.actors[0].ultimatePp, 1, key)
  }
})

test('ultimate recharge starts after the cast and slows by 20% per use up to 80%', () => {
  const battle = createBattle([{ ...example(6, 50), team: 'party' }, { ...example(143, 50), team: 'boss' }],
    { raid: true, stagedRaid: true, random: () => .5, duration: 600 })
  const [caster, target] = battle.actors
  caster.hp = caster.maxHp = target.hp = target.maxHp = 10_000_000
  caster.next = target.next = Infinity
  run(battle, 1)
  const baseCharge = caster.ultimateCharge
  for (const [index, multiplier] of [1.2, 1.4, 1.6, 1.8, 1.8].entries()) {
    caster.next = 0
    caster.ultimateCharge = 100
    assert.ok(battle.manual(0, 'ultimate-fire'))
    caster.next = Infinity
    run(battle, .3)
    assert.equal(caster.ultimateCharge, 0)
    assert.equal(battle.ultimateFor(caster)?.index, 0)
    while (battle.ultimateFor(caster)) battle.step(1 / 30)
    const startCharge = caster.ultimateCharge
    run(battle, 1)
    assert.ok(Math.abs(caster.ultimateCharge - startCharge - baseCharge / multiplier) < 1e-8, `use ${index + 1}`)
  }
})

test('Speed and Support shorten separate cooldowns up to fifteen percent', () => {
  const recast = (key, speed, supportPower) => {
    const battle = createBattle([example(327, 31), example(213, 31)], { auto: false, random: () => .5 })
    const [actor] = battle.actors
    actor.x = 700
    battle.actors[1].x = 820
    actor.speed = speed * battleLevelFactor(actor.level)
    actor.supportPower = supportPower
    assert.ok(battle.manual(0, key))
    return actor.cooldowns[key] - actor.cast.resolve
  }
  const attack = recast('swift', 100, 100)
  const control = recast('hypnosis', 100, 100)
  assert.ok(Math.abs(recast('swift', 200, 125) / attack - .85) < 1e-8)
  assert.ok(Math.abs(recast('swift', 100, 125) / attack - 1) < 1e-8)
  assert.ok(Math.abs(recast('hypnosis', 200, 125) / control - .85) < 1e-8)
  assert.ok(Math.abs(recast('hypnosis', 200, 100) / control - 1) < 1e-8)
})

test('Spinda spins the rest of the field for three seconds without confusing itself', () => {
  const battle = createBattle([example(327, 31), example(9, 31), example(143, 31)], { auto: false })
  const [spinda, first, second] = battle.actors
  assert.equal(battle.manual(0, 'ultimate-spinda'), true)
  run(battle, .8)
  assert.ok(!spinda.confusion)
  for (const rival of [first, second]) {
    assert.ok(rival.confusion)
    assert.ok(rival.danceUntil - battle.time > 2.8)
    assert.equal(rival.confusion.ends, rival.danceUntil + 10)
  }
  assert.equal(battle.manual(1, 'water'), false)
  run(battle, 3)
  assert.equal(battle.ultimate, null)
  assert.ok(first.danceUntil <= battle.time)
})

test('Magnetismo pulls nearby rivals toward the projectile landing point', () => {
  const battle = createBattle([example(81, 20), example(19), example(4)], { auto: false, random: () => .5 })
  const [magnemite, first, second] = battle.actors
  magnemite.x = 640
  first.x = 940
  second.x = 1160
  assert.equal(battle.manual(0, 'magnetism'), true)
  run(battle, 1.9)
  assert.ok(second.x < 1120)
  assert.equal(second.hp, second.maxHp)
})

test('ultimates charge from combat time, hits dealt and hits received before they can fire', () => {
  const battle = createBattle([example(9, 31), example(143, 31)], { random: () => .5 })
  const [actor, rival] = battle.actors
  actor.x = 800
  rival.x = 1000
  actor.next = 0
  rival.next = 99
  rival.dashReady = 99
  assert.equal(actor.ultimateCharge, 0)
  assert.equal(battle.manual(0, 'ultimate-water'), false)
  assert.equal(battle.manual(0, 'water'), true)
  run(battle, .85)
  assert.ok(actor.ultimateCharge > 4.6 * .85 + 5)
  assert.ok(rival.ultimateCharge > 4.6 * .85 + 4)
  actor.next = 0
  actor.ultimateCharge = 100
  assert.equal(battle.manual(0, 'ultimate-water'), true)
  assert.equal(actor.ultimateCharge, 0)
})

test('Triple Oleaje has three damaging waves and respects resistance and weakness', () => {
  const assess = types => {
    const battle = createBattle([example(99, 31), { ...example(143, 31), types }], { auto: false, random: () => .5 })
    const rival = battle.actors[1]
    const stages = new Set()
    const hits = new Set()
    assert.equal(battle.manual(0, 'ultimate-water'), true)
    for (let i = 0; i < 105; i++) {
      battle.step(1 / 30)
      for (const effect of battle.effects) {
        if (effect.kind === 'ultimate') stages.add(effect.pulse)
        if (effect.kind === 'hit') hits.add(effect.at)
      }
    }
    assert.equal(stages.size, 3)
    assert.equal(hits.size, 3)
    assert.equal(battle.actors[0].ultimatePp, 1)
    return (rival.maxHp - rival.hp) / rival.maxHp
  }
  const neutral = assess(['normal'])
  assert.ok(assess(['water']) < neutral)
  assert.ok(neutral > 0)
  assert.ok(assess(['fire']) > neutral)
})

test('Lanzamugre visits every rival once in nearest order and leaves one spike patch per bounce', () => {
  const battle = createBattle([example(89, 31), ...Array.from({ length: 7 }, () => example(143, 31))],
    { auto: false, random: () => .9 })
  const positions = [240, 810, 460, 1250, 630, 1480, 1050, 1700]
  battle.actors.forEach((actor, index) => { actor.x = positions[index] })
  const visited = []
  let fell = false
  battle.manual(0, 'ultimate-poison')
  for (let i = 0; i < 140; i++) {
    battle.step(1 / 30)
    for (const effect of battle.effects) {
      if (effect.kind === 'hazard' && !visited.includes(effect.x)) visited.push(effect.x)
      if (effect.falling) fell = true
    }
  }
  assert.deepEqual(visited, positions.slice(1).sort((a, b) => a - b))
  assert.ok(fell)
  assert.equal(battle.ultimate, null)
  assert.ok(battle.actors.slice(1).every(actor => actor.hp < actor.maxHp && actor.hp > 0))
})

test('Espinas deals four damage once per patch and starts severe poison unless the species is immune', () => {
  for (const species of [19, 23]) {
    const battle = createBattle([example(91), example(species)], { auto: false, random: () => .5 })
    const [caster, rival] = battle.actors
    caster.x = 800
    rival.x = 1070
    assert.equal(battle.manual(0, 'spikes'), true)
    run(battle, .7)
    assert.equal(rival.hp, rival.maxHp)
    const hazard = battle.effects.find(effect => effect.kind === 'hazard')
    rival.x = hazard.x
    battle.step(1 / 30)
    assert.equal(rival.hp, rival.maxHp - 4)
    assert.equal(rival.status?.severe, species === 19 ? true : undefined)
    rival.x = 1070
    battle.step(1 / 30)
    rival.x = hazard.x
    run(battle, .5)
    assert.equal(rival.hp, rival.maxHp - 4)
    if (species === 19) {
      run(battle, .55)
      assert.ok(rival.hp < rival.maxHp - 5)
    }
  }
  assert.ok(moveOptions(91, ['water', 'ice'], true, 10).includes('spikes'))
  assert.ok(!moveOptions(91, ['water', 'ice'], true, 9).includes('spikes'))
})

test('arena stat tuning targets final nonlegendary forms and preserves speed, defenses and source stats', () => {
  for (const [id, original, , final, , legendary] of nationalStats) {
    const tuned = arenaBaseStats(id, original)
    if (!final || legendary) assert.deepEqual(tuned, original)
    for (const index of [2, 4, 5]) assert.equal(tuned[index], original[index])
  }
  const shedinja = example(292, 20)
  assert.equal(shedinja.stats[0], 1)
  assert.equal(arenaBaseStats(shedinja.id, shedinja.stats)[0], 28)
  assert.ok(arenaBaseStats(12, example(12).stats)[3] >= example(12).stats[3])
})

test('both type ultimates unlock together, while only the selected one is equipped in battle', () => {
  const dual = example(6, 31)
  assert.deepEqual(ultimateOptions(dual.types, 30), [])
  assert.deepEqual(ultimateOptions(dual.types, 31), ['ultimate-fire', 'ultimate-flying'])
  const battle = createBattle([{ ...dual, selectedUltimate: 'ultimate-flying' }, example(143)], { random: () => .5 })
  const actor = battle.actors[0]
  actor.next = 0
  actor.ultimateCharge = 100
  assert.deepEqual(actor.kit.filter(key => moves[key].ultimate), ['ultimate-flying'])
  assert.equal(battle.manual(0, 'ultimate-fire'), false)
  assert.equal(battle.manual(0, 'ultimate-flying'), true)
  assert.equal(createBattle([{ ...dual, selectedUltimate: 'ultimate-ice' }, example(143)]).actors[0].equippedUltimate, 'ultimate-fire')
})

test('STAB increases damage and an ultimate can be charged again for a second PP only', () => {
  const damage = types => {
    const battle = createBattle([{ ...example(7), types }, example(143)], { auto: false, random: () => .5 })
    battle.actors[0].x = 800
    const target = battle.actors[1]
    target.x = 980
    battle.manual(0, 'water')
    run(battle, .85)
    return target.maxHp - target.hp
  }
  assert.ok(damage(['water']) > damage(['normal']))
  const battle = createBattle([example(89, 31), example(143, 31)], { random: () => .5 })
  const [actor, rival] = battle.actors
  rival.next = 99
  // Use a durable test target so both casts can complete in the same round.
  for (let i = 0; i < 2; i++) {
    actor.ultimateCharge = 100
    actor.next = 0
    assert.equal(battle.manual(0, 'ultimate-poison'), true)
    assert.equal(actor.ultimateCharge, 0)
    actor.next = 99
    run(battle, 1.65)
    rival.hp = rival.maxHp
  }
  actor.next = 0
  actor.ultimateCharge = 100
  assert.equal(actor.ultimatePp, 0)
  assert.equal(battle.manual(0, 'ultimate-poison'), false)
})

test('bodies separate at rest but a dash can cross another Pokémon', () => {
  const battle = createBattle([example(19, 1), example(143, 1)], { random: () => .5 })
  const [runner, rival] = battle.actors
  runner.x = rival.x = 950
  runner.next = rival.next = 99
  battle.step(1 / 30)
  assert.ok(rival.x - runner.x >= 44)
  runner.dashDirection = 1
  runner.dashUntil = battle.time + .24
  run(battle, .2)
  assert.ok(runner.x > rival.x)
})

test('Triple Oleaje sweeps both rivals toward the same wall while the ultimate is still active', () => {
  const battle = createBattle([example(99, 31), example(143, 31), example(143, 31)], { auto: false, random: () => .5 })
  const [caster, near, far] = battle.actors
  caster.x = 450
  near.x = 1500
  far.x = 1740
  battle.manual(0, 'ultimate-water')
  run(battle, 1.65)
  assert.ok(battle.ultimate)
  assert.ok(near.x > 1500 && far.x > 1740)
  run(battle, 1.7)
  assert.ok(far.x - near.x < 100)
  assert.ok(near.x > 1750 && far.x <= 1845)
})

test('Double Team can dodge at a roll above the three percent baseline', () => {
  const battle = createBattle([example(19), example(26)], { auto: false, random: () => .12 })
  const [actor, target] = battle.actors
  actor.x = 800
  target.x = 950
  battle.manual(1, 'double')
  run(battle, .5)
  battle.manual(0, 'water')
  run(battle, .7)
  assert.equal(target.hp, target.maxHp)
  assert.ok(battle.effects.some(effect => effect.dodged && effect.target === target.index))
})

test('a projectile reports one effective dash dodge and does not damage the dodger', () => {
  const events = []
  const battle = createBattle([example(9), example(19)], { auto: false, random: () => .5,
    onCombatEvent: event => events.push(event) })
  const [attacker, target] = battle.actors
  attacker.x = 700
  target.x = 840
  target.dodgeUntil = 1
  assert.ok(battle.manual(0, 'water'))
  run(battle, .9)
  assert.equal(target.hp, target.maxHp)
  assert.deepEqual(events.filter(event => event.kind === 'dodge').map(({ target, reason }) => [target, reason]), [[1, 'dash']])
  assert.ok(battle.effects.some(effect => effect.dodged && effect.target === 1))
  assert.ok(target.dodgeReady > battle.time + 7)
})

test('a melee dash closes the gap and regenerates two charges one at a time', () => {
  const battle = createBattle([example(19, 1), example(80)], { random: () => .5 })
  const [melee, ranged] = battle.actors
  melee.x = 700
  ranged.x = 975
  ranged.next = 99
  battle.step(1 / 30)
  assert.equal(melee.motion, 'Run')
  const recharge = battle.time + 5
  assert.equal(melee.dashCharges, 1)
  assert.equal(melee.dashRechargeAt, recharge)
  run(battle, .2)
  assert.ok(melee.x > 845)
  run(battle, .35)
  melee.x = 700
  ranged.x = 975
  battle.step(1 / 30)
  assert.equal(melee.dashCharges, 0)
  assert.equal(melee.dashReady, recharge)
  melee.next = 99
  melee.status = { kind: 'sleep', until: 99 }
  run(battle, 4.6)
  assert.equal(melee.dashCharges, 1)
  assert.equal(melee.dashRechargeAt, recharge + 5)
  run(battle, 5)
  assert.equal(melee.dashCharges, 2)
})

test('a targeted strike lands after casting without creating a projectile', () => {
  const battle = createBattle([example(131), example(19)], { auto: false, random: () => .5 })
  const [actor, target] = battle.actors
  actor.x = 700
  target.x = 970
  assert.equal(battle.manual(0, 'frost'), true)
  run(battle, .4)
  assert.equal(target.hp, target.maxHp)
  run(battle, .25)
  assert.ok(target.hp < target.maxHp)
  assert.equal(battle.projectiles.length, 0)
  assert.ok(battle.effects.some(effect => effect.kind === 'target'))
})

test('Hiperrayo pierces multiple enemies, respects Ghost immunity and exhausts the caster', () => {
  const battle = createBattle([example(143, 31), example(19), example(92), example(25), example(16)], { auto: false, random: () => .5 })
  const [caster, near, immune, behind, far] = battle.actors
  caster.x = 600
  near.x = 870
  far.x = 1750
  behind.x = 130
  assert.equal(battle.manual(0, 'ultimate-normal'), true)
  run(battle, .9)
  assert.ok(near.hp < near.maxHp && far.hp < far.maxHp)
  assert.equal(immune.hp, immune.maxHp)
  assert.equal(behind.hp, behind.maxHp)
  assert.equal(battle.projectiles.length, 0)
  assert.ok(battle.ultimate)
  assert.equal(battle.manual(0, 'tackle'), false)
  run(battle, .4)
  assert.ok(caster.exhaustedUntil - battle.time > 2.8)
  run(battle, 3)
  assert.equal(battle.manual(0, 'tackle'), true)
})

test('simultaneous melee lunges clash and push both combatants without damage', () => {
  const battle = createBattle([example(19), example(66)], { auto: false, random: () => .5 })
  const [left, right] = battle.actors
  left.x = 800
  right.x = 930
  battle.manual(0, 'quick')
  battle.manual(1, 'kick')
  run(battle, .25)
  assert.ok(battle.effects.some(effect => effect.kind === 'clash'))
  assert.equal(left.hp, left.maxHp)
  assert.equal(right.hp, right.maxHp)
  assert.ok(left.knockback < 0 && right.knockback > 0)
})

test('water pierces a colliding fire shot while neutral projectiles pass through each other', () => {
  for (const [leftMove, expected] of [['ember', ['water']], ['water', ['water', 'water']]]) {
    const battle = createBattle([example(4), example(7)], { auto: false, random: () => .5 })
    battle.actors[0].x = 720
    battle.actors[1].x = 1200
    battle.manual(0, leftMove)
    battle.manual(1, 'water')
    run(battle, .8)
    assert.deepEqual(battle.projectiles.map(shot => shot.move.type), expected)
  }
})

test('flying and fairy types are immune to ground and dragon damage respectively', () => {
  for (const [defender, attack] of [[16, 'quake'], [35, 'dragon']]) {
    const battle = createBattle([example(149), example(defender)], { auto: false, random: () => .5 })
    battle.actors[0].x = 800
    battle.actors[1].x = 1000
    battle.manual(0, attack)
    run(battle, 1)
    assert.equal(battle.actors[1].hp, battle.actors[1].maxHp)
  }
})

test('a channel continues after taking damage and a saved set is validated against level', () => {
  const battle = createBattle([{ ...example(3, 31), selectedMoves: ['giga', 'hydro'] }, example(19)], {
    auto: false, random: () => .5
  })
  const [caster, opponent] = battle.actors
  caster.x = 800
  opponent.x = 905
  assert.deepEqual(caster.kit, ['giga', 'ultimate-grass'])
  battle.manual(0, 'solar')
  battle.manual(1, 'tackle')
  run(battle, .4)
  assert.ok(caster.hp < caster.maxHp)
  assert.ok(caster.cast)
  assert.equal(caster.x, 800)
  run(battle, 1.4)
  assert.ok(opponent.hp < opponent.maxHp)
})


test('team screens coexist, absorb by class, and recover separately after breaking or expiring', () => {
  const log = []
  const battle = createBattle([{ ...example(122), team: 'a' }, { ...example(19), team: 'a' },
    { ...example(6), team: 'b' }], { auto: false, random: () => .5, onCombatEvent: event => log.push(event) })
  const [caster, ally, rival] = battle.actors
  caster.x = 580
  ally.x = 530
  rival.x = 650
  assert.equal(moves.reflect.pp, 2)
  assert.ok(battle.manual(0, 'reflect'))
  assert.equal(battle.manual(1, 'reflect'), false)
  assert.ok(battle.manual(1, 'lightscreen'))
  run(battle, .5)
  assert.ok(battle.manual(1, 'auroraveil'))
  run(battle, .5)
  assert.equal(caster.screens.physical.hp, Math.ceil(caster.maxHp * .2))
  assert.equal(caster.screens.special.hp, Math.ceil(caster.maxHp * .2))
  assert.ok(caster.screens.status.until > battle.time)
  assert.equal(caster.screens.status.hp, undefined)
  assert.equal(rival.screens, undefined)
  assert.ok(battle.manual(2, 'wisp'))
  run(battle, 1)
  assert.equal(caster.status, null)
  rival.x = caster.x + 70
  assert.ok(battle.manual(2, 'tackle'))
  run(battle, .5)
  assert.ok(log.some(event => event.kind === 'absorbed' && event.target === caster.index))
  assert.equal(caster.screens.special.hp, Math.ceil(caster.maxHp * .2))
  ally.x = 350
  rival.x = caster.x + 70
  assert.ok(battle.manual(2, 'brickbreak'))
  run(battle, .5)
  assert.ok(caster.screens.special.until <= battle.time)
  assert.ok(caster.screens.status.until > battle.time)
  assert.equal(battle.manual(1, 'lightscreen'), false)
  run(battle, 5)
  assert.equal(battle.manual(1, 'auroraveil'), false)
  assert.ok(battle.manual(1, 'lightscreen'))
  run(battle, 3)
  assert.ok(battle.manual(1, 'auroraveil'))
})

test('Elemental Seal spends one of three PP and interrupts a heal without locking other moves', () => {
  const log = []
  const battle = tacticalScenario([
    { x: 700, kit: ['elementalseal'], wait: 99 },
    { x: 850, kit: ['healbeam', 'tackle'], side: 'b' },
    { x: 900, kit: ['tackle'], side: 'b', health: .4, wait: 99 }
  ], log)
  const [source, healer] = battle.actors
  assert.equal(moves.elementalseal.pp, 3)
  source.pp.elementalseal = moves.elementalseal.pp
  battle.step(1 / 30)
  assert.equal(healer.cast?.move.healingCast, true)
  source.next = battle.time
  run(battle, .7)
  assert.equal(source.pp.elementalseal, 2)
  assert.equal(healer.tactics['seal+'].moveId, 'healbeam')
  assert.ok(!log.some(event => event.kind === 'heal'))
  healer.next = battle.time
  assert.equal(battle.manual(1, 'healbeam'), false)
  assert.ok(battle.manual(1, 'tackle'))
})

test('Helping Hand boosts only attackers belonging to the same viewer during raids', () => {
  function damage(withBoost, viewer) {
    const log = []
    const battle = createBattle([{ ...example(242), team: 'party', viewerId: 'a' }, { ...example(19), team: 'party', viewerId: viewer },
      { ...example(9), team: 'boss', boss: true }], { raid: true, auto: false, random: () => .5, onCombatEvent: event => log.push(event) })
    battle.actors.forEach((actor, index) => { actor.x = [280, 630, 690][index] })
    if (withBoost) assert.equal(battle.manual(0, 'helpinghand'), viewer === 'a')
    run(battle, 1)
    assert.ok(battle.manual(1, 'tackle'))
    run(battle, 1)
    return log.find(event => event.kind === 'damage' && event.source === 1).amount
  }
  assert.ok(damage(true, 'a') > damage(false, 'a'))
  assert.equal(damage(true, 'b'), damage(false, 'b'))
})

test('a custom raid boss ignores HP multipliers and deals more damage once enraged', () => {
  function attack(hp) {
    const events = []
    const stats = { maxHp: 100000, attack: 130, defense: 158, specialAttack: 130, specialDefense: 158,
      speed: 145, damageScale: .55, damageReceivedScale: 4.25, chipHp: 1300 }
    const battle = createBattle([{ ...example(9, 50), team: 'boss', boss: true, raidStats: stats, hpBoost: 40 },
      { ...example(19, 80), team: 'party' }], { raid: true, auto: false, hpMultiplier: 2, random: () => .5,
      onCombatEvent: event => events.push(event) })
    const [boss, enemy] = battle.actors
    assert.equal(boss.maxHp, 100000)
    assert.equal(boss.attack, 130)
    Object.assign(boss, { hp, x: 600 })
    enemy.x = 670
    assert.ok(battle.manual(0, 'tackle'))
    run(battle, 1)
    return { damage: events.find(event => event.kind === 'damage').amount, phase: events.some(event => event.kind === 'enrage') }
  }
  const normal = attack(20001)
  const enraged = attack(20000)
  assert.equal(normal.phase, false)
  assert.equal(enraged.phase, true)
  assert.ok(enraged.damage > normal.damage)
})

test('revival returns the last fainted teammate and Heal Beam targets an injured ally', () => {
  const battle = createBattle([{ ...example(122), team: 'a' }, { ...example(19), team: 'a' },
    { ...example(52), team: 'a' }, { ...example(6), team: 'b' }], { auto: false, random: () => .5 })
  const [, first, last] = battle.actors
  Object.assign(first, { x: 190, hp: 0, faintedAt: 0 })
  Object.assign(last, { x: 240, hp: 0, faintedAt: .1 })
  assert.ok(battle.manual(0, 'revivebeam'))
  run(battle, 1)
  assert.equal(first.hp, 0)
  const revivedHp = last.hp
  assert.ok(revivedHp > 0)
  assert.ok(battle.manual(0, 'healbeam'))
  run(battle, 1)
  assert.ok(last.hp > revivedHp)
  assert.equal(moves.revivebeam.pp, 1)
})

test('Sticky Web roots a grounded rival but never roots a raid boss', () => {
  const battle = createBattle([{ ...example(12), team: 'a' }, { ...example(19), team: 'b' },
    { ...example(9), team: 'b', boss: true }], { auto: false, raid: true, random: () => .5 })
  const [caster, victim, boss] = battle.actors
  caster.x = 400
  victim.x = boss.x = 510
  assert.ok(battle.manual(0, 'stickyweb'))
  run(battle, 1)
  assert.ok(victim.rootedUntil > battle.time)
  assert.equal(boss.rootedUntil, undefined)
  assert.equal(battle.manual(1, 'tackle'), false)
})

test('raid bosses keep casting through hits and reject incapacitating status', () => {
  const battle = createBattle([{ ...example(6), team: 'party' }, { ...example(9), team: 'boss', boss: true }],
    { auto: false, raid: true, random: () => .5 })
  const [attacker, boss] = battle.actors
  attacker.x = 500
  boss.x = 570
  assert.ok(battle.manual(0, 'tackle'))
  assert.ok(battle.manual(1, 'raidgeysers'))
  run(battle, .5)
  assert.equal(boss.cast?.moveId, 'raidgeysers')
  run(battle, 1.5)
  assert.ok(attacker.hp < attacker.maxHp)
  assert.ok(battle.manual(0, 'hypnosis'))
  run(battle, 1.5)
  assert.equal(boss.status, null)
  assert.ok(battle.manual(0, 'wisp'))
  run(battle, 1.5)
  assert.equal(boss.status?.kind, 'burn')
})

test('AoE and single-target healing cannot heal another viewer in a raid', () => {
  const battle = createBattle([{ ...example(122), team: 'party', viewerId: 'one' }, { ...example(19), team: 'party', viewerId: 'one' },
    { ...example(52), team: 'party', viewerId: 'two' }, { ...example(9), team: 'boss', boss: true }],
  { raid: true, auto: false, random: () => .5 })
  const [caster, ally, outsider] = battle.actors
  ;[caster, ally, outsider].forEach((actor, index) => { actor.x = 500 + index * 55; actor.hp = Math.round(actor.maxHp * .4) })
  const before = outsider.hp
  const allyHp = ally.hp
  assert.ok(battle.manual(0, 'healcircle'))
  run(battle, 1)
  assert.ok(ally.hp > allyHp)
  assert.ok(caster.hp > caster.maxHp * .5)
  assert.equal(outsider.hp, before)
  assert.ok(battle.manual(0, 'healbeam'))
  run(battle, 1)
  assert.equal(outsider.hp, before)
  assert.ok(ally.hp > ally.maxHp * .8)
  assert.ok(battle.manual(0, 'reflect'))
  run(battle, 1)
  assert.ok(ally.screens.physical)
  assert.equal(outsider.screens, undefined)
})

test('Friend Guard redirects one share without cascading or crossing viewer boundaries', () => {
  const events = []
  const battle = createBattle([{ ...example(9), team: 'boss', boss: true },
    { ...example(19), team: 'party', viewerId: 'a' },
    ...['b', 'a', 'a'].map(viewerId => ({ ...example(35), team: 'party', viewerId, selectedAbility: 'friend-guard' }))],
  { raid: true, auto: false, random: () => .5, onCombatEvent: event => events.push(event) })
  const [boss, target, outsider, guard, second] = battle.actors
  battle.actors.forEach((actor, index) => { actor.x = [500, 560, 1100, 1145, 1220][index] })
  assert.ok(battle.manual(0, 'tackle'))
  run(battle, 1)
  const damage = events.filter(event => event.kind === 'damage')
  assert.equal(damage.length, 2)
  assert.equal(damage[0].target, guard.index)
  assert.equal(damage[0].amount, Math.round((damage[0].amount + damage[1].amount) * .1))
  assert.equal(damage[1].target, target.index)
  assert.equal(outsider.hp, outsider.maxHp)
  assert.equal(second.hp, second.maxHp)
  assert.equal(boss.hp, boss.maxHp)
})

test('Ghost Step dodges the triggering hit, expires and cannot immediately trigger again', () => {
  const events = []
  const battle = createBattle([example(9), { ...example(302), selectedAbility: 'ghost-step' }], { auto: false, random: () => .10,
    onCombatEvent: event => events.push(event) })
  const [attacker, ghost] = battle.actors
  attacker.x = 600
  ghost.x = 720
  for (let i = 0; i < 2; i++) {
    assert.ok(battle.manual(0, 'water'))
    run(battle, 1)
  }
  assert.equal(ghost.hp, ghost.maxHp)
  assert.equal(events.filter(event => event.reason === 'ghost').length, 2)
  run(battle, 2)
  assert.ok(battle.manual(0, 'water'))
  run(battle, 1)
  assert.ok(ghost.hp < ghost.maxHp)
  assert.ok(ghost.ghostReady > battle.time)
})

test('Levitate blocks Ground and adjacent Aroma Fétido auras never stack', () => {
  const battle = createBattle([example(330), { ...example(109), selectedAbility: 'levitate' }],
    { auto: false, random: () => .5 })
  const [attacker, levitating] = battle.actors
  attacker.x = 500
  levitating.x = 570
  assert.ok(battle.manual(0, 'quake'))
  run(battle, 1.2)
  assert.equal(levitating.hp, levitating.maxHp)

  const auras = createBattle([example(330), ...[109, 110].map(id => ({ ...example(id), selectedAbility: 'aroma-fetido' }))],
    { auto: false, random: () => .5 })
  const [target] = auras.actors
  auras.actors.forEach((actor, index) => { actor.x = 500 + index * 60 })
  run(auras, 1.2)
  assert.equal(target.hp, target.maxHp - (Math.round(target.maxHp * .005) || 1))
})

test('Serene Grace, Sharpness, Strong Jaw and Berserker affect the appropriate attacks', () => {
  function manualDamage(ability, move, hpRatio = 1, random = .5) {
    const battle = createBattle([example(19, 45), example(52, 70)], { auto: false, random: () => random })
    const [actor, target] = battle.actors
    actor.x = 500
    target.x = 555
    actor.abilities = new Set(ability ? [ability] : [])
    target.abilities.clear()
    actor.hp = actor.maxHp * hpRatio
    assert.ok(battle.manual(0, move))
    run(battle, 1)
    return { damage: target.maxHp - target.hp, status: target.status?.kind }
  }
  assert.ok(manualDamage('sharpness', 'slash').damage > manualDamage(null, 'slash').damage)
  assert.equal(manualDamage('sharpness', 'bite').damage, manualDamage(null, 'bite').damage)
  assert.ok(manualDamage('strong-jaw', 'bite').damage > manualDamage(null, 'bite').damage)
  assert.ok(manualDamage('berserker', 'tackle', .2).damage > manualDamage(null, 'tackle', .2).damage)
  assert.equal(manualDamage('berserker', 'tackle', .21).damage, manualDamage(null, 'tackle', .21).damage)
  assert.equal(manualDamage('serene-grace', 'ember', 1, .15).status, 'burn')
  assert.equal(manualDamage(null, 'ember', 1, .15).status, undefined)
})

test('individual projectile ranges distinguish short spreads from long cannon shots', () => {
  for (const [move, hit] of [['bubbles', false], ['hydro', true]]) {
    const battle = createBattle([example(9), example(19)], { auto: false, random: () => .5 })
    const [actor, target] = battle.actors
    actor.x = 500
    target.x = 900
    assert.ok(battle.manual(0, move))
    run(battle, 2)
    assert.equal(target.hp < target.maxHp, hit)
  }
})

test('ultimate charge setting scales time, dealt damage and received damage together', () => {
  function charge(percent) {
    const battle = createBattle([example(9, 45), example(143, 45)], { auto: false, random: () => .5, ultimateChargePercent: percent })
    const [actor, target] = battle.actors
    actor.x = 800
    target.x = 1000
    actor.next = 0
    target.next = 50
    assert.ok(battle.manual(0, 'water'))
    actor.next = 50
    run(battle, 1)
    return battle.actors.map(actor => actor.ultimateCharge)
  }
  const normal = charge(100)
  assert.ok(normal.every(value => value > 4.6))
  assert.deepEqual(charge(200), normal.map(value => value * 2))
})

test('stages give capped additive boosts and legacy learnsets keep existing moves', () => {
  const original = activeLearnsets()
  const { dragondance, ...metadata } = original.moves
  const sample = { ...original, moves: metadata, species: { 147: { moves: [['tackle', 5]] } } }
  const upgraded = addNewMovesToLegacyLearnsets(sample)
  assert.deepEqual(upgraded.species[147].moves.slice(0, 2), [['tackle', 5], ['dragondance', 20]])
  assert.deepEqual(upgraded.moves.dragondance, dragondance)
  assert.equal(addNewMovesToLegacyLearnsets(upgraded), upgraded)
  const damage = stages => {
    const battle = createBattle([example(147, 45), example(143, 45)], { auto: false, random: () => .5 })
    const [actor, target] = battle.actors
    for (let index = 0; index < stages; index++) {
      assert.ok(battle.manual(0, 'dragondance', true))
      run(battle, 1)
    }
    if (stages === 5) assert.equal(battle.manual(0, 'dragondance', true), false)
    assert.equal(actor.stages.attack ?? 0, stages)
    assert.equal(actor.stages.speed ?? 0, stages)
    actor.x = 500
    target.x = 548
    assert.ok(battle.manual(0, 'tackle', true))
    run(battle, 1)
    return target.maxHp - target.hp
  }
  assert.ok(Math.abs(damage(5) / damage(0) - 1.50) < .06)
})

test('Vine Grip pulls an enemy before holding it in place', () => {
  const battle = createBattle([example(3, 50), example(143, 50)], { auto: false, random: () => .5 })
  const [caster, target] = battle.actors
  caster.x = 500
  target.x = 850
  assert.ok(battle.manual(0, 'vinegrip'))
  run(battle, 1.2)
  assert.ok(target.x < 670)
  assert.ok(target.rootedUntil > battle.time)
  const landing = target.x
  run(battle, 1.35)
  assert.equal(target.x, landing)
})

test('combined defense stages, tactical defense and mitigation cannot halve a hit twice', () => {
  const damage = boosted => {
    const battle = createBattle([example(19, 45), example(19, 45)], { auto: false, random: () => .5 })
    const [attacker, target] = battle.actors
    attacker.x = 500
    target.x = 550
    if (boosted) {
      target.stages.defense = 5
      target.tactics = {}
      target.tactics['defenses+'] = { amount: .5, until: 20 }
      target.tactics['reduce+'] = { amount: .45, until: 20 }
    }
    assert.equal(battle.manual(0, 'tackle'), true)
    run(battle, 1)
    return target.maxHp - target.hp
  }
  assert.ok(damage(false) > 10)
  assert.ok(damage(true) < damage(false))
  assert.ok(damage(true) >= damage(false) / 4 - 1)
})

test('Moxie and Beast Boost are credited to the KO and Anger Point requires a surviving critical hit', () => {
  for (const [id, ability] of [[130, 'moxie'], [796, 'beast-boost']]) {
    const battle = createBattle([{ ...example(id, 45), selectedAbility: ability }, example(143, 45)], { auto: false, random: () => .5 })
    const [actor, target] = battle.actors
    assert.ok(actor.abilities.has(ability))
    actor.x = 500
    target.x = 548
    target.hp = 1
    assert.ok(battle.manual(0, 'tackle', true))
    run(battle, 1)
    assert.equal(target.hp, 0)
    assert.deepEqual(actor.stages, ability === 'moxie' ? { attack: 1 } : { specialAttack: 1 })
  }
  const battle = createBattle([example(19, 30), { ...example(128, 60), selectedAbility: 'anger-point' }], { auto: false, random: () => .05 })
  const [attacker, target] = battle.actors
  attacker.x = 500
  target.x = 548
  assert.ok(battle.manual(0, 'tackle', true))
  run(battle, 1)
  assert.ok(target.hp < target.maxHp)
  assert.deepEqual(target.stages, { attack: 2 })
})

test('Truant enforces recovery and Last Guard only counts distinct allies of the same viewer', () => {
  const battle = createBattle([example(289, 45), example(143, 70)], { auto: false, random: () => .5 })
  const [slaking, target] = battle.actors
  slaking.x = 500
  target.x = 548
  assert.ok(battle.manual(0, 'tackle', true))
  run(battle, .8)
  assert.equal(battle.manual(0, 'tackle', true), false)
  run(battle, .75)
  assert.ok(battle.manual(0, 'tackle', true))

  const raid = createBattle([{...example(149, 55), team:'party', viewerId:'mine'}, {...example(625), team:'party', viewerId:'mine', selectedAbility:'fallen-allies'},
    {...example(52), team:'party', viewerId:'mine'}, {...example(52), team:'party', viewerId:'other'},
    {...example(289, 80), team:'boss', boss:true}], { auto: false, raid:true, random: () => .5 })
  const [, guard, ally, other, boss] = raid.actors
  assert.ok(guard.abilities.has('fallen-allies'))
  guard.x = 200
  boss.x = 600
  ally.x = 645
  other.x = 920
  ally.hp = other.hp = 1
  assert.ok(raid.manual(4, 'tackle', true))
  run(raid, 1.5)
  assert.deepEqual([...guard.fallenAllies], [ally.index])
  boss.x = 875
  assert.ok(raid.manual(4, 'tackle', true))
  run(raid, 1.5)
  assert.equal(other.hp, 0)
  assert.deepEqual([...guard.fallenAllies], [ally.index])
})

test('all moves have unlimited PP in raids and ordinary battles retain their PP limits', () => {
  for (const id of ['tackle', 'dragondarts', 'ultimate-dragon', 'reflect', 'lightscreen', 'healpulse', 'recover', 'dragondance', 'revivebeam']) {
    assert.equal(battleMovePp(moves[id], true, false), Infinity, id)
    assert.equal(battleMovePp(moves[id], true, true), Infinity, id)
    assert.equal(battleMovePp(moves[id], false, false), movePp(moves[id]), id)
  }
  const [player, boss] = createBattle([{ ...example(9, 45), team: 'party' },
    { ...example(149, 45), team: 'boss', boss: true }], { raid: true }).actors
  assert.equal(player.ultimatePp, Infinity)
  assert.ok(Object.values(player.pp).length && Object.values(player.pp).every(pp => pp === Infinity))
  assert.equal(boss.ultimatePp, Infinity)
})

test('Mega Camerupt keeps using STAB attacks after exceeding its old PP limit', () => {
  const entry = raidBossEntry(raidRoster.bosses.find(boss => boss.id === 'mega-323'))
  const casts = []
  const battle = createBattle([{ ...example(143, 50), team: 'party' }, { ...entry, bossMoves: ['fireblast'] }], {
    raid: true, stagedRaid: true, duration: 60, random: () => .5,
    onCombatEvent: event => { if (event.kind === 'cast' && event.moveId === 'fireblast') casts.push(event.time) }
  })
  const [target, boss] = battle.actors
  target.next = Infinity
  target.hp = target.maxHp = 100_000_000
  run(battle, 150)
  const hpBefore = target.hp
  run(battle, 30)
  assert.ok(casts.length > movePp(moves.fireblast))
  assert.ok(casts.at(-1) > 150)
  assert.ok(target.hp < hpBefore)
  assert.equal(boss.pp.fireblast, Infinity)
})

test('Mega Camerupt keeps dealing damage while raid players chain ultimates', () => {
  const boss = raidBossEntry(raidRoster.bosses.find(entry => entry.id === 'mega-323'))
  const entries = [598, 130, 9, 94, 242, 143, 445, 887].map((id, index) => ({
    ...simEntry(id, 50, 0), team: 'party', viewerId: Math.floor(index / 4) + 1
  }))
  const events = []
  const series = createBatchedBattle(entries, {
    raidStageSeconds: 60, random: () => .5, onCombatEvent: event => events.push(event)
  }, { boss })
  const camerupt = series.battle.actors.find(actor => actor.boss)
  for (const actor of series.battle.actors) actor.hp = actor.maxHp = actor.boss ? 10_000_000 : 20_000
  for (let frame = 0; frame < 190 * 30; frame++) series.step(1 / 30)
  assert.ok(series.battle.raidEnragePercent >= 250)
  assert.ok(events.some(event => event.time > 160 && event.source !== camerupt.index && event.moveId?.startsWith('ultimate-')))
  assert.ok(events.some(event => event.time > 160 && event.source === camerupt.index && event.kind === 'damage'))
})

test('every move can emit a typed animation cue through the shared combat engine', () => {
  for (const [id, move] of Object.entries(moves)) {
    const battle = createBattle([{ ...example(6, 45), team: 'a' }, { ...example(143, 75), team: 'b' },
      { ...example(25, 45), team: 'a' }, { ...example(35, 45), team: 'a' }], { auto: false, random: () => .5 })
    const [caster, target, ally, other] = battle.actors
    caster.x = 780
    target.x = 835
    ally.x = 710
    other.x = 680
    ally.hp = move.reviveAlly ? 0 : Math.round(ally.maxHp * .35)
    if (!ally.hp) ally.faintedAt = 0
    other.hp = Math.round(other.maxHp * .4)
    other.status = { kind: 'burn', ends: 10 }
    if (move.heal || move.tactical?.target === 'self' && move.tactical.effect === 'healOverTime') caster.hp = Math.round(caster.maxHp * .15)
    if (move.needsSleep) target.status = { kind: 'sleep', ends: 10 }
    if (move.tactical) {
      target.kit = ['ember', 'tackle', 'healbeam', 'guard']
      target.pp = { ember: 3, tackle: 3, healbeam: 2, guard: 2 }
      target.teamShield = { hp: 15, until: 10, kind: 'both' }
      target.stages.attack = 1
      target.cast = { move: moves.surf, target: ally, resolve: 10 }
      caster.kit = ['surf', 'healbeam']
      caster.pp = { surf: 3, healbeam: 2 }
      ally.kit = ['tackle', 'ember', 'surf']
      ally.pp = { tackle: 0, ember: 2, surf: 2 }
      ally.status = { kind: 'burn', ends: 10 }
      if (['swap', 'rescue'].includes(move.tactical.effect)) {
        caster.x = 680
        ally.x = other.x = 790
      }
      if (move.tactical.effect === 'grip') target.x = 1000
      if (move.tactical.effect === 'areaReduce') target.x = 805
    }
    if (move.dragonAura) caster.types = ['dragon']
    if (id === 'stonewall') caster.types = ['rock']
    if (id === 'guardianswap') {
      ally.behaviour = 'defender'
      ally.x = 640
      target.cast.target = caster
    }
    assert.ok(battle.manual(0, id), id)
    const cue = battle.effects.find(effect => effect.kind === 'move-cue')
    assert.equal(cue?.style, move.kind, id)
    assert.ok(cue?.animationProfile, id)
    if (move.tactical) assert.equal(cue.animationProfile, 'tactic-' + move.tactical.effect, id)
    assert.equal(cue?.moveId, id)
    assert.equal(cue?.source, 0, id)
    assert.match(cue?.type ?? '', /^[a-z]+$/, id)
  }
})

test('hard control diminishes across attackers and different moves, then resets', () => {
  const battle = createBattle([{ ...example(25), team:'a' }, { ...example(143), team:'b' },
    { ...example(122), team:'c' }], { auto:false, random:() => .5 })
  const [a, target, c] = battle.actors
  a.x = 750; target.x = 840; c.x = 1260
  const castRoot = (actor, expected) => {
    assert.equal(battle.manual(actor.index, 'gravityanchor'), expected)
    if (expected) run(battle, .62)
  }
  castRoot(a, true)
  assert.ok(target.tactics['root+'].until - battle.time > 1.9)
  a.x = 1480; c.x = 950
  castRoot(c, false)
  run(battle, 2.65)
  castRoot(c, true)
  assert.ok(Math.abs(target.tactics['root+'].until - battle.time - 1.2) < .04)
  run(battle, 1.85)
  castRoot(c, true)
  assert.ok(Math.abs(target.tactics['root+'].until - battle.time - .6) < .04)
  run(battle, 1.3)
  castRoot(c, false)
  run(battle, 10)
  castRoot(c, true)
  assert.equal(target.control.count, 1)
})

test('Gota Vital respects raid ownership and unlimited PP need no restoration', () => {
  const entries = [25, 19, 35, 39].map((id, index) => ({ ...example(id), team:'party', viewerId:index === 3 ? 'other' : 'same' }))
  const battle = createBattle([...entries, { ...example(9), boss:true, team:'boss' }], { auto:false, raid:true, random:() => .5 })
  const [healer, ally, member, stranger, boss] = battle.actors
  battle.actors.forEach((actor, i) => { actor.x = 700 + i * 60 })
  for (const actor of [ally, member, stranger]) actor.hp = actor.maxHp / 2
  const previous = stranger.hp
  assert.ok(battle.manual(0, 'lifedew'))
  run(battle, .55)
  assert.ok(ally.hp / ally.maxHp > .63)
  assert.ok(member.hp / member.maxHp > .63)
  assert.equal(stranger.hp, previous)
  ally.kit = ['tackle']; ally.pp = { tackle: Infinity }
  assert.equal(battle.manual(0, 'energyrecycle'), false)
  assert.equal(battle.manual(0, 'gravityanchor'), false)
  assert.equal(boss.control, undefined)
  assert.equal(battleMovePp(moves.lifedew, false, false), 15)
})

test('tactical wall intercepts an enemy projectile on its path', () => {
  const log = []
  const battle = createBattle([{ ...example(76), team:'a' }, { ...example(143), team:'b' }],
    { auto:false, random:() => .5, onCombatEvent:event => log.push(event) })
  const [caster, enemy] = battle.actors
  caster.x = 720; enemy.x = 945
  enemy.kit = ['ember']; enemy.pp = { ember:3 }
  assert.ok(battle.manual(0, 'stonewall'))
  run(battle, .5)
  assert.ok(battle.manual(1, 'ember'))
  run(battle, 1)
  assert.equal(caster.hp, caster.maxHp)
  assert.ok(log.some(event => event.reason === 'barrier'))
})

test('tactical damage redirection takes priority over Friend Guard, and divine protection triggers once', () => {
  const battle = createBattle([25, 143, 35, 122, 6].map((id, index) =>
    ({ ...example(id), team:index === 4 ? 'b' : 'a' })), { auto:false, random:() => .5 })
  const [tank, ally, friend, support, enemy] = battle.actors
  battle.actors.forEach((actor, i) => { actor.x = [680, 770, 700, 705, 900][i] })
  friend.abilities.add('friend-guard')
  ally.hp = 7
  assert.ok(battle.manual(0, 'sharedguard'))
  assert.ok(battle.manual(3, 'divineprotection'))
  run(battle, .5)
  const tankHp = tank.hp
  const friendHp = friend.hp
  assert.ok(battle.manual(4, 'flamethrower') || battle.manual(4, 'ember'))
  run(battle, 1)
  assert.equal(ally.hp, 1)
  assert.ok(tank.hp < tankHp)
  assert.equal(friend.hp, friendHp)
  assert.equal(ally.tactics?.['endure+'], undefined)
  ally.x = 820
  enemy.x = 900
  assert.ok(battle.manual(4, 'ember'))
  run(battle, 1)
  assert.equal(ally.hp, 0)
})

test('tactical buffs expire, cannot be cast twice while active, and reserve PP with no valid target', () => {
  const battle = createBattle([{ ...example(25), team:'a' }, { ...example(19), team:'a' },
    { ...example(143), team:'b' }], { random:() => .5 })
  const [caster, ally, enemy] = battle.actors
  caster.kit = ['helpinghand', 'healbell']
  caster.pp = { helpinghand:3, healbell:2 }
  caster.next = 0
  ally.next = 4
  enemy.next = 99
  caster.x = 740; ally.x = 780; enemy.x = 1000
  assert.equal(battle.manual(0, 'healbell'), false)
  assert.equal(caster.pp.healbell, 2)
  assert.equal(caster.cooldowns.healbell, undefined)
  assert.ok(battle.manual(0, 'helpinghand'))
  assert.equal(caster.pp.helpinghand, 2)
  run(battle, .55)
  assert.equal(battle.hasTeamBoost(ally), true)
  assert.equal(battle.hasTeamBoost(enemy), false)
  assert.equal(battle.manual(0, 'helpinghand'), false)
  caster.next = ally.next = 99
  run(battle, 6)
  assert.equal(battle.hasTeamBoost(ally), false)
  assert.equal(caster.pp.helpinghand, 2)
})

test('lifecurse reduces healing, and Haze clears positive stages without removing debuffs', () => {
  const battle = createBattle([94, 19, 242].map((id, index) =>
    ({ ...example(id), team:index ? 'b' : 'a' })), { auto:false, random:() => .5 })
  const [caster, target, healer] = battle.actors
  caster.x = 740; target.x = 865; healer.x = 925
  healer.abilities.clear()
  healer.kit = ['healbeam']; healer.pp = { healbeam:2 }
  target.hp = target.maxHp * .4
  target.stages = { attack:2, defense:-1 }
  assert.ok(battle.manual(0, 'lifecurse'))
  run(battle, .65)
  const before = target.hp
  assert.ok(battle.manual(2, 'healbeam'))
  run(battle, 1)
  assert.equal(target.hp - before, Math.round(target.maxHp * .35 * healer.supportPower / 100) * .5)
  assert.ok(battle.manual(0, 'haze'))
  run(battle, .65)
  assert.deepEqual(target.stages, { defense:-1 })
  assert.ok(target.tactics['antiHeal+'].until > battle.time)
})

test('Ally Switch trades positions only when the swap offers a safer position', () => {
  const battle = createBattle([122, 35, 143].map((id, index) =>
    ({ ...example(id), team:index === 2 ? 'b' : 'a' })), { auto:false, random:() => .5 })
  const [caster, ally, enemy] = battle.actors
  caster.x = 800; ally.x = 700; enemy.x = 860
  ally.hp = ally.maxHp / 2
  assert.equal(battle.manual(0, 'allyswitch'), false)
  caster.x = 700; ally.x = 800
  assert.ok(battle.manual(0, 'allyswitch'))
  run(battle, .5)
  assert.deepEqual([caster.x, ally.x], [800, 700])
})

test('Alud and Avalancha fall over their target without making the attacker charge', () => {
  for (const [id, profile] of [['avalanche', 'icefall'], ['rockslide', 'rockfall']]) {
    const battle = createBattle([example(9, 40), example(143, 60)], {auto: false, random: () => .5})
    const [caster, target] = battle.actors
    caster.x = 800
    target.x = 925
    assert.ok(battle.manual(0, id))
    run(battle, .4)
    assert.equal(caster.x, 800)
    assert.equal(target.hp, target.maxHp)
    assert.equal(battle.effects.find(effect => effect.stage === 'windup')?.animationProfile, profile)
    run(battle, .4)
    assert.equal(target.hp < target.maxHp, true)
    const hit = battle.effects.find(effect => effect.kind === 'hit' && effect.damage > 0)
    assert.equal(hit?.animationProfile, profile)
    assert.equal(hit?.target, 1)
  }
})

test('sleep can target a paralyzed foe and Teleport preserves ranged space', () => {
  const statuses = createBattle([example(65, 45), example(143, 60), example(35, 55)], {random: () => .5})
  const [caster, afflicted, healthy] = statuses.actors
  caster.x = 600
  afflicted.x = 799
  healthy.x = 865
  caster.kit = ['hypnosis']
  caster.pp = { hypnosis: 5 }
  caster.next = 0
  afflicted.next = healthy.next = 99
  afflicted.status = {kind:'paralysis', ends:10, tick:10}
  statuses.step(1/60)
  assert.equal(caster.cast?.target, afflicted)

  const escape = createBattle([example(65, 45), example(143, 60)], {random: () => .5})
  const [ranged, melee] = escape.actors
  ranged.x = 700
  melee.x = 799
  ranged.kit = ['teleport', 'psychic']
  ranged.pp = { teleport: 5, psychic: 5 }
  ranged.next = 0
  melee.next = 99
  escape.step(1/60)
  assert.equal(ranged.cast?.moveId, 'teleport')
})

test('Blastoise uses physical coverage on an absorber and shields answer an incoming cast', () => {
  const raid = createBattle([{ ...example(134, 55), team:'party' },
    { ...example(9, 50), boss:true, team:'boss', bossMoves:['raidcannons', 'raidshellslam'] }], { raid:true, random:() => .5 })
  const [target, boss] = raid.actors
  target.abilities.add('water-absorb')
  target.x = 700
  target.next = 99
  boss.x = 890
  boss.next = 0
  raid.step(1/60)
  assert.equal(boss.cast?.moveId, 'raidshellslam')
  run(raid, 1)
  assert.ok(target.hp < target.maxHp)

  const screen = createBattle([{ ...example(122, 45), team:'party', viewerId:'same' },
    { ...example(6, 45), team:'party', viewerId:'same' }, { ...example(9, 45), team:'boss' }], {random:() => .5})
  const [support, ally, attacker] = screen.actors
  support.x = 580
  ally.x = 680
  attacker.x = 875
  support.kit = ['reflect','lightscreen','psychic']
  support.pp = {reflect:2, lightscreen:2, psychic:10}
  support.next = attacker.next = 0
  ally.next = 99
  assert.ok(screen.manual(2, 'water'))
  screen.step(1/60)
  assert.equal(support.cast?.moveId, 'lightscreen')
})

test('statusmove overrides support permanent, finite and disabled effects', () => {
  const defaults = activeStatusMoves()
  function burn(rule) {
    applyStatusMoves({ ...defaults, movimientos: { ...defaults.movimientos, wisp: { estado:'burn', ...rule } } })
    const battle = createBattle([example(94, 45), example(143, 75)], {auto:false, random:() => .45})
    const [source, target] = battle.actors
    source.x = 680
    target.x = 820
    assert.ok(battle.manual(0, 'wisp'))
    run(battle, 1)
    return { battle, target }
  }
  try {
    const permanent = burn({probabilidad:1, duracion:-1})
    assert.equal(permanent.target.status?.ends, Infinity)
    run(permanent.battle, 4)
    assert.equal(permanent.target.status?.kind, 'burn')
    const temporary = burn({probabilidad:1, duracion:2})
    assert.ok(Number.isFinite(temporary.target.status?.ends))
    run(temporary.battle, 3)
    assert.equal(temporary.target.status, null)
    assert.equal(burn({probabilidad:0}).target.status, null)
  } finally { applyStatusMoves(defaults) }
})

test('powder moves apply area statuses and retain a bounded PP budget', () => {
  for (const [id, status] of [['stunspore', 'paralysis'], ['poisonpowder', 'poison']]) {
    const battle = createBattle([example(12, 40), example(143, 40), example(52, 40)], {auto: false, random: () => .4})
    const [caster, near, far] = battle.actors
    caster.x = 800
    near.x = 920
    far.x = 1370
    assert.ok(battle.manual(0, id))
    run(battle, 1)
    assert.equal(near.status?.kind, status)
    assert.equal(far.status, null)
    assert.equal(battleMovePp(moves[id], false, false), 4)
  }
})

test('Dragon Darts launches two Dreepy and damaging hits carry effectiveness and critical feedback', () => {
  const battle = createBattle([example(887, 45), example(143, 80)], { auto: false, random: () => .5 })
  const [caster, target] = battle.actors
  caster.x = 700
  target.x = 850
  assert.ok(battle.manual(0, 'dragondarts'))
  const impacts = new Map()
  for (let i = 0; i < 60; i++) {
    battle.step(1 / 60)
    for (const effect of battle.effects) if (effect.visual === 'dreepy' && effect.damage > 0) impacts.set(effect.at, effect)
  }
  assert.equal(impacts.size, 2)
  assert.ok([...impacts.values()].every(hit => hit.target === 1 && hit.source === 0))

  const fire = createBattle([example(4, 45), example(1, 80)], { auto: false, random: () => .05 })
  fire.actors[0].x = 700
  fire.actors[1].x = 752
  assert.ok(fire.manual(0, 'ember'))
  run(fire, .8)
  const critical = fire.effects.find(effect => effect.kind === 'hit' && effect.damage > 0)
  assert.ok(critical?.critical)
  assert.ok(critical?.superEffective)
})

test('dragon auras share their lock while different elements can overlap', () => {
  const dragon = { ...example(149), team: 'a', viewerId: 'a' }
  const battle = createBattle([dragon, dragon, { ...example(143), team: 'b' }], { auto: false, random: () => .5 })
  assert.ok(battle.manual(0, 'dragonfireaura'))
  assert.equal(battle.manual(1, 'dragonfireaura'), false)
  assert.ok(battle.manual(1, 'dragonwateraura'))
  run(battle, 6)
  assert.equal(battle.manual(1, 'dragonfireaura'), false)
  run(battle, 3)
  assert.ok(battle.manual(1, 'dragonfireaura'))
})

test('secret team combinations are owner-scoped and their effects can coexist', () => {
  const dragons = [149, 230, 330, 334].map(id => ({ ...example(id), viewerId: 'a', team: 'party' }))
  const support = { ...example(113), viewerId: 'b', team: 'party' }
  const enemy = { ...example(9), team: 'boss', boss: true }
  const battle = createBattle([...dragons, support, enemy], { auto: false, raid: true })
  assert.deepEqual(battle.activeDragonAuras(battle.actors[0]), ['fire', 'water', 'ground', 'flying'])
  assert.deepEqual(battle.activeDragonAuras(battle.actors[4]), [])
  assert.ok(battle.effects.some(effect => effect.kind === 'synergy'))
  const fairySquad = [35, 39, 175, 985].map(id => ({ ...example(id), team: 'fairy' }))
  const fairyBattle = createBattle([...fairySquad, enemy], { auto: false })
  assert.ok(fairyBattle.synergyIcons(fairyBattle.actors[1]).length >= 2)
})

test('the Ghost trio takes Gengar base stats without changing its fourth teammate', () => {
  const ghost = createBattle([92, 93, 94, 25, 9].map((id, i) => ({
    ...example(id), team: i === 4 ? 'b' : 'a'
  })), { auto: false })
  assert.equal(ghost.actors[0].maxHp, ghost.actors[2].maxHp)
  assert.equal(ghost.actors[1].specialAttack, ghost.actors[2].specialAttack)
  assert.deepEqual(ghost.synergyIcons(ghost.actors[3]), [])
})

test('Flame Orb and Toxic Orb maintain their effects beyond ordinary status duration', () => {
  const battle = createBattle([{ ...example(19), heldItem: 'flame-orb' }, { ...example(25), heldItem: 'toxic-orb' }],
    { auto: false, random: () => .5 })
  run(battle, 18)
  const [burned, poisoned] = battle.actors
  assert.equal(burned.status.kind, 'burn')
  assert.equal(poisoned.status.kind, 'poison')
  assert.equal(burned.status.ends, Infinity)
  assert.equal(poisoned.status.ends, Infinity)
  assert.ok(burned.hp < burned.maxHp)
  assert.ok(poisoned.hp < poisoned.maxHp)
})

test('Pocket Stomach adds half max HP and reduces physical and special direct damage by 80 percent', () => {
  function attack(move, heldItem) {
    const battle = createBattle([{ ...example(25, 50), heldItem }, example(143, 50)],
      { auto: false, random: () => .5 })
    const [source, target] = battle.actors
    source.x = 600
    target.x = 660
    assert.ok(battle.manual(0, move))
    run(battle, 2)
    return { maxHp: source.maxHp, damage: target.maxHp - target.hp }
  }
  for (const move of ['tackle', 'swift']) {
    const baseline = attack(move)
    const equipped = attack(move, 'pocket-stomach')
    assert.equal(equipped.maxHp, Math.round(baseline.maxHp * 1.5))
    assert.ok(baseline.damage > 5)
    assert.equal(equipped.damage, Math.round(baseline.damage * .2))
  }
})

test('Trickster lands dedicated status and sleep coexists with paralysis and burn', () => {
  const battle = createBattle([{ ...example(302, 50), selectedAbility: 'trickster' },
    { ...example(19, 50), heldItem: 'flame-orb' }], { auto: false, random: () => .99 })
  const [caster, target] = battle.actors
  caster.x = 600
  target.x = 680
  run(battle, 2.1)
  assert.ok(battle.manual(0, 'thunderwave'))
  run(battle, 1)
  assert.ok(battle.manual(0, 'hypnosis'))
  run(battle, 1)
  assert.equal(target.status?.kind, 'sleep')
  assert.ok(target.damageStatuses?.paralysis)
  assert.ok(target.damageStatuses?.burn)
})

test('Loaded Dice cannot stack with Skill Link and bounds Population Bomb', () => {
  for (const [id, move, count, ability] of [[91, 'spear', 5, 'skill-link'], [924, 'populationbomb', 9, 'technician']]) {
    const battle = createBattle([{ ...example(id), heldItem: 'loaded-dice', selectedAbility: ability }, example(19)],
      { auto: false, random: () => .5 })
    const [actor, target] = battle.actors
    actor.x = 500
    target.x = 700
    target.hp = target.maxHp = 100000
    actor.kit = [move]
    assert.ok(actor.abilities.has(ability))
    assert.ok(battle.manual(0, move))
    const projectiles = new Set()
    for (let tick = 0; tick < 260; tick++) {
      battle.step(1 / 60)
      for (const shot of battle.projectiles) if (shot.actor === actor) projectiles.add(shot)
    }
    assert.equal(projectiles.size, count)
    if (id === 924) assert.ok([...projectiles].every(shot => shot.move.power === 10))
  }
})

test('Eviolite reduces physical and special damage only for a Pokémon that can still evolve', () => {
  function damage(id, move, heldItem) {
    const battle = createBattle([example(25), { ...example(id), heldItem }], { auto: false, random: () => .5 })
    const [attacker, target] = battle.actors
    attacker.x = 500
    target.x = 590
    attacker.kit = [move]
    const hp = target.hp
    assert.ok(battle.manual(0, move))
    run(battle, 1)
    return hp - target.hp
  }
  for (const move of ['tackle', 'swift']) {
    assert.ok(damage(4, move, 'eviolite') < damage(4, move))
    assert.ok(damage(6, move) > 0)
    assert.equal(damage(6, move, 'eviolite'), damage(6, move))
  }
})

test('Forecast locks weather and leaves nine seconds after defeat',()=>{
  for(const kind of ['sun','rain','hail']){
    const battle=createBattle([{...example(351),forecast:kind},example(25),example(19)],{auto:false})
    for(const a of battle.actors)a.next=100
    assert.equal(battle.actors[0].form,kind)
    run(battle,1)
    assert.equal(battle.field.ends,Infinity)
    battle.actors[0].hp=0
    run(battle,8)
    assert.equal(battle.field.kind,kind)
    run(battle,2)
    assert.equal(battle.field,null)
  }
})

test('stream uses reduced Rotom stats while old gym recordings retain their multiplier',()=>{
 const attack=(count,options={})=>createBattle([
  ...Array.from({length:count},()=>({...example(479),team:'a',viewerId:'a'})),
  {...example(25),team:'b',viewerId:'b'}
 ],{random:()=>.5,...options}).actors[0].attack
 assert.equal(attack(4),attack(1)*1.18)
 assert.equal(attack(4,{legacySynergies:true}),attack(1)*1.5)
})

test('Rocky Helmet reflects physical damage only',()=>{
 for(const move of ['tackle','swift']){
   const b=createBattle([example(25),{...example(4),heldItem:'rocky-helmet'}],{auto:false,random:()=>.5})
   const [a,d]=b.actors
   a.x=500;d.x=590;a.kit=[move]
   assert.ok(b.manual(0,move))
   run(b,1)
   assert.ok(d.hp<d.maxHp)
   assert.equal(a.maxHp-a.hp,move==='swift'?0:Math.round(Math.min(a.maxHp*.05,(d.maxHp-d.hp)*.1)))
 }
})
