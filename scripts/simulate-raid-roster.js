import { typeChart } from '../dev/national-stats.js'
import { createBatchedBattle, moveBaseReach, moveCooldown, moveDamageClass, moveOptions, moves } from '../dev/battle.js'
import { raidBossEntry, simEntry } from '../desktop/balance-sim.js'
import { maxLevel } from '../ui/levels.js'
import roster from '../ui/raid-bosses.json' with { type: 'json' }

const attackers = [
  6, 9, 25, 34, 59, 65, 68, 94, 112, 125, 130, 131, 145, 149, 150, 212, 229, 248, 254, 257, 282,
  306, 310, 330, 350, 354, 362, 376, 384, 445, 448, 461, 462, 464, 471, 473, 475, 530, 609, 635,
  658, 681, 700, 706, 730, 778, 887, 908, 912, 937, 959, 969
]
const options = { raidDamageMultiplier: 4, raidHpPerViewer: 2, raidBossBaseHpMultiplier: 1.5, ultimateChargePercent: 200 }
const rounds = Number(process.argv[2] ?? 4)
const seconds = Number(process.argv[3] ?? 30)
const selected = process.argv.slice(4)
const fixedViewers = Number(process.env.SC_RAID_VIEWERS || 0)
const roll = process.env.SC_RAID_ROLL === undefined ? undefined : Number(process.env.SC_RAID_ROLL)
const points = Number(process.env.SC_RAID_POINTS ?? 18)
const roles = process.env.SC_RAID_ROLES ?? 'full'
const firstSeed = Number(process.env.SC_RAID_SEED ?? 349019)
const hasTypeAdvantage = (type, targets) => targets.reduce((result, target) => result * (typeChart[type + ':' + target] ?? 1), 1)

function counterEntry(id, boss) {
  const entry = simEntry(id, maxLevel, 0)
  const natural = moveOptions(id, entry.types, entry.final, maxLevel)
  const plans = [['attack', 1, 'physical'], ['specialAttack', 3, 'special']].map(([stat, index, damageClass]) => {
    const attacks = natural.filter(key => moves[key].power && !moves[key].ultimate && moveDamageClass(moves[key]) === damageClass)
      .map(key => {
        const move = moves[key]
        const stab = entry.types.includes(move.type) ? 1.25 : 1
        const score = move.power * (move.count ?? 1) * stab * hasTypeAdvantage(move.type, boss.types) *
          (moveBaseReach(move) >= 220 ? 1.14 : 1) / Math.sqrt(Math.max(1, moveCooldown(move)))
        return { key, score }
      }).sort((a, b) => b.score - a.score)
    return { stat, attacks, score: (entry.stats[index] + 200) * (attacks[0]?.score ?? 0) }
  }).sort((a, b) => b.score - a.score)
  const plan = plans[0]
  const incoming = Math.max(...boss.types.map(type => hasTypeAdvantage(type, entry.types)))
  return { ...entry, selectedMoves: plan.attacks.slice(0, 4).map(({ key }) => key),
    training: { hp: points, speed: points, [plan.stat]: points }, score: plan.score / Math.pow(incoming, .17) }
}

function teamFor(boss) {
  const ranked = attackers.map(id => counterEntry(id, boss)).sort((a, b) => b.score - a.score)
  const tankIds = [9, 143, 76, 197]
  const tank = tankIds.map(id => simEntry(id, maxLevel, 0)).filter(entry =>
    moveOptions(entry.id, entry.types, entry.final, maxLevel).includes('taunt'))
    .map(entry => ({ entry, risk: Math.max(...boss.types.map(type => hasTypeAdvantage(type, entry.types))) }))
    .sort((a, b) => a.risk - b.risk)[0].entry
  const tankMoves = moveOptions(tank.id, tank.types, tank.final, maxLevel)
  const tankAttack = counterEntry(tank.id, boss).selectedMoves[0]
  const healer = { ...simEntry(242, maxLevel, 0), selectedAbility: 'medical-expert', behaviour: 'support',
    selectedMoves: ['wish', 'healbeam', 'pollenpuff', 'helpinghand'], tmMoves: ['healbeam'], training: { hp: points, speed: points, supportPower: points } }
  return Array.from({ length: fixedViewers || boss.raidViewerTarget }, (_, viewer) => {
    const fighters = ranked.filter(entry => entry.id !== tank.id).slice(0, 4)
    const defender = { ...tank, behaviour: 'defender',
      selectedMoves: ['taunt', 'followme', 'guard', 'lightscreen'].filter(key => tankMoves.includes(key))
        .slice(0, 3).concat(tankAttack),
      training: { hp: points, defense: points, specialDefense: points } }
    const support = boss.difficulty === 'hard' ? [
      ...(['full', 'no-heals'].includes(roles) ? [defender] : []),
      ...(['full', 'no-tank'].includes(roles) ? [healer] : [])
    ] : []
    return [...support, ...fighters.slice(0, 4 - support.length)]
      .map(entry => ({ ...entry, team: 'party', viewerId: viewer + 1 }))
  }).flat()
}

if (!Number.isInteger(rounds) || rounds < 1 || ![30, 60].includes(seconds)) throw Error('Use a positive round count and a 30 or 60 second timer')
for (const bossConfig of roster.bosses) {
  const id = String(bossConfig.id ?? bossConfig.species)
  if (selected.length && !selected.includes(id)) continue
  const boss = raidBossEntry(bossConfig)
  const entries = teamFor(boss)
  const outcome = { wins: 0, hp: 0, seconds: 0, armorBreaks: 0, armorSeconds: 0, knockouts: 0, bossDamage: 0, bossDamage30: 0, healing: 0 }
  const timings = []
  for (let round = 0; round < rounds; round++) {
    let seed = (firstSeed + 17713 * round) >>> 0
    let firstDraw = true
    const random = () => {
      const number = (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
      if (!firstDraw) return number
      firstDraw = false
      return roll ?? number
    }
    const raid = createBatchedBattle(entries, { ...options, random, raidStageSeconds: seconds, onCombatEvent(event) {
      if (event.kind === 'raid-armor-break') {
        outcome.armorBreaks++
        outcome.armorSeconds += event.time
      }
      if (event.kind === 'damage' && event.source === entries.length) {
        outcome.bossDamage += event.amount
        if (event.time <= 30) outcome.bossDamage30 += event.amount
      }
      if (event.kind === 'heal' && event.target !== entries.length) outcome.healing += event.amount
    } }, { boss })
    const battle = raid.battle
    while (!battle.over) {
      const start = performance.now()
      raid.step(1 / 60)
      timings.push(performance.now() - start)
    }
    const defender = battle.actors.at(-1)
    outcome.wins += Number(defender.hp === 0)
    outcome.hp += defender.hp / defender.maxHp
    outcome.seconds += battle.time
    outcome.knockouts += battle.actors.filter(actor => !actor.boss && !actor.hp).length
  }
  timings.sort((a, b) => a - b)
  console.log(JSON.stringify({ id, name: boss.name, difficulty: boss.difficulty, viewers: entries.length / 4, points, roll, roles, rounds, wins: outcome.wins,
    armorBreaks: outcome.armorBreaks, armorSeconds: outcome.armorBreaks ? +(outcome.armorSeconds / outcome.armorBreaks).toFixed(2) : null,
    bossDamage: Math.round(outcome.bossDamage / rounds), bossDamage30: Math.round(outcome.bossDamage30 / rounds),
    healing: Math.round(outcome.healing / rounds), hpLeft: +(100 * outcome.hp / rounds).toFixed(1),
    stepP99Ms: +timings[Math.floor(timings.length * .99)].toFixed(2),
    seconds: +(outcome.seconds / rounds).toFixed(2), knockouts: +(outcome.knockouts / rounds).toFixed(1) }))
}
