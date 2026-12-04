import { abilitiesFor } from '../ui/abilities.js'
import { maxLevel } from '../ui/levels.js'
import { tmOptions } from '../ui/tm.js'
import { createBatchedBattle, moveOptions, moves } from '../dev/battle.js'
import { raidBossEntry, simEntry } from '../desktop/balance-sim.js'
import roster from '../ui/raid-bosses.json' with { type: 'json' }

const scenarios = {
  'raid-easy': {
    points: 10,
    team: [
      [6, 'blaze', 'specialAttack', ['fireblast', 'ember', 'heat', 'flamethrower']],
      [59, 'flash-fire', 'attack', ['flamecharge', 'firefang', 'flareblitz', 'bite']],
      [229, 'berserker', 'specialAttack', ['fireblast', 'ember', 'heat', 'flamethrower']],
      [257, 'blaze', 'attack', ['flamecharge', 'firepunch', 'firefang', 'flamewheel']]
    ]
  },
  'raid-normal': {
    points: 15,
    team: [
      [445, 'sand-veil', 'attack', ['quake', 'bulldoze', 'dig', 'dragonclaw']],
      [530, 'sand-rush', 'attack', ['quake', 'bulldoze', 'drillrun', 'highhorsepower']],
      [473, 'snow-cloak', 'attack', ['quake', 'bulldoze', 'iciclecrash', 'highhorsepower']],
      [464, 'natural-protector', 'attack', ['quake', 'bulldoze', 'drillrun', 'highhorsepower']]
    ]
  },
  'raid-hard': {
    points: 25,
    team: [
      [9, 'torrent', null, ['taunt', 'lightscreen', 'aquatail'], 'defender'],
      [242, 'medical-expert', null, ['wish', 'pollenpuff', 'helpinghand'], 'support'],
      [145, 'pressure', 'specialAttack', ['thunder', 'lightning', 'electricField', 'thunderpunch']],
      [604, 'opening-strike', 'specialAttack', ['thunder', 'lightning', 'discharge', 'spark']]
    ]
  }
}

const reserve = [
  [25, 'sniper', 'specialAttack', ['thunder', 'lightning', 'discharge', 'thunderpunch']],
  [462, 'sturdy', 'specialAttack', ['thunder', 'lightning', 'discharge']]
]
const weakHealer = [242, 'medical-expert', null, ['pollenpuff', 'helpinghand', 'headbutt'], 'support']
const configurations = ['full', 'one-tank', 'one-tank-one-healer', 'no-tank', 'no-healer', 'offense', 'weak-heals']
const combatOptions = {
  raidDamageMultiplier: 4,
  raidHpPerViewer: 2,
  raidBossBaseHpMultiplier: 1.5,
  ultimateChargePercent: 200,
  raidStageSeconds: 30
}
const trials = Number(process.argv[2] ?? 24)
const firstSeed = Number(process.argv[3] ?? 881329)
if (!Number.isInteger(trials) || trials < 1 || trials > 100 || !Number.isInteger(firstSeed)) {
  throw new Error('Expected 1–100 rounds and an integer seed')
}

function makeTeam({ team, points }, mode, viewers) {
  return Array.from({ length: viewers }, (_, viewer) => team.map((slot, index) => {
    const replaceTank = ['no-tank', 'offense'].includes(mode) ||
      viewer > 0 && ['one-tank', 'one-tank-one-healer'].includes(mode)
    const replaceHealer = ['no-healer', 'offense'].includes(mode) ||
      viewer > 0 && mode === 'one-tank-one-healer'
    const [id, ability, offense, wanted, behaviour] = index === 0 && replaceTank ? reserve[0] :
      index === 1 && replaceHealer ? reserve[1] : index === 1 && mode === 'weak-heals' ? weakHealer : slot
    const entry = simEntry(id, maxLevel, 0)
    const tm = tmOptions(id)
    const natural = moveOptions(id, entry.types, entry.final, maxLevel)
    const tmMoves = wanted.filter(key => moves[key] && [...tm.standard, ...tm.ancestral].includes(key))
    const selectedMoves = wanted.filter(key => natural.includes(key) || tmMoves.includes(key))
    const training = behaviour === 'defender' ? { hp: 25, defense: 25, specialDefense: 25 } :
      behaviour === 'support' ? { hp: 25, supportPower: mode === 'weak-heals' ? 0 : 25, speed: 25 } :
        { hp: points, speed: points, [offense]: points }
    const availableAbilities = abilitiesFor(id)
    return { ...entry, viewerId: viewer + 1, team: 'party', selectedMoves, tmMoves, behaviour, training,
      selectedAbility: availableAbilities.includes(ability) ? ability : availableAbilities[0] }
  })).flat()
}

for (const [id, species] of Object.entries({ 'raid-easy': 1, 'raid-normal': 25, 'raid-hard': 9 })) {
  const boss = raidBossEntry(roster.bosses.find(entry => !entry.id && entry.species === species))
  for (const mode of id === 'raid-hard' ? configurations : ['full']) {
    const team = makeTeam(scenarios[id], mode, boss.raidViewerTarget)
    const total = { wins: 0, armorBreaks: 0, hpPercent: 0, time: 0, knockouts: 0, healing: 0, damage: 0, tankDamage: 0 }
    for (let trial = 0; trial < trials; trial++) {
      let seed = (firstSeed + trial * 17713) >>> 0
      const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
      const raid = createBatchedBattle(team, { ...combatOptions, random, onCombatEvent(event) {
        if (event.kind === 'raid-armor-break') total.armorBreaks++
        if (event.kind === 'heal' && event.source !== team.length) total.healing += event.amount
        if (event.kind === 'damage' && event.source === team.length) {
          total.damage += event.amount
          if (team[event.target]?.behaviour === 'defender') total.tankDamage += event.amount
        }
      } }, { boss })
      const battle = raid.battle
      while (!battle.over) raid.step(1 / 60)
      const enemy = battle.actors.at(-1)
      total.wins += Number(enemy.hp === 0)
      total.hpPercent += 100 * enemy.hp / enemy.maxHp
      total.time += battle.time
      total.knockouts += battle.actors.filter(actor => !actor.boss && actor.hp === 0).length
    }
    console.log(JSON.stringify({
      id, boss: boss.name, mode, trials, wins: total.wins, armorBreaks: total.armorBreaks,
      remainingHp: +(total.hpPercent / trials).toFixed(1), seconds: +(total.time / trials).toFixed(2),
      knockouts: +(total.knockouts / trials).toFixed(1), healing: Math.round(total.healing / trials),
      tankDamageShare: Math.round(100 * total.tankDamage / Math.max(total.damage, 1))
    }))
  }
}
