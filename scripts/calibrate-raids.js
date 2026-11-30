import { battleMovePp, battleTeamSize, createBatchedBattle, moves, raidRoundSeconds, raidTrainingBuilds, raidTrainingFormation, raidTrainingPosition } from '../dev/battle.js'
import { raidBossEntry, simEntry } from '../desktop/balance-sim.js'
import roster from '../ui/raid-bosses.json' with { type: 'json' }

const level = 50
const requested = process.argv[2]
const scale = Number(process.argv[3] ?? 1)
const trials = Number(process.argv[4] ?? 10)
const viewers = Number(process.argv[5] ?? 3)
if (![1, 2, 3].includes(viewers)) throw Error('Use one to three viewers per raid stage')
const bosses = requested === 'all' ? roster.bosses : roster.bosses.filter(boss =>
  requested ? [String(boss.species), boss.id, boss.name.toLowerCase()].includes(requested.toLowerCase()) :
    [1, 9, 149, 869].includes(boss.species) || boss.id === 'mega-428')
const results = []
for (const boss of bosses) for (const name of Object.keys(raidTrainingBuilds)) {
  if (requested === 'all' && name !== 'full') continue
  const stats = { wins: 0, seconds: 0, bossHp: 0, firstTankDown: 0, targeted: 0, tankTargets: 0, bossDamage: 0, tankDamage: 0, stageDrops: 0, buffs: 0, paralyses: 0,
    healed: 0, smallHeals: 0, taunts: 0, liveTanks: 0, playerKOs: 0 }
  for (let trial = 0; trial < trials; trial++) {
    let seed = 260330 + trial * 139
    const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
    const entries = raidTrainingFormation(viewers, name, level, id => simEntry(id, level, 0))
    if (name !== 'untrained' && entries.some(({ training }) => Object.values(training).reduce((sum, value) => sum + value) !== 75)) {
      throw Error('Incomplete vitamins')
    }
    const configuredBoss = raidBossEntry(boss)
    configuredBoss.raidStats.maxHp *= scale
    let battle
    const stage = createBatchedBattle(entries, { random, onCombatEvent(event) {
      const fromBoss = battle.actors[event.source]?.boss
      const target = battle.actors[event.target]
      if (event.kind === 'cast' && fromBoss && target && moves[event.moveId]?.power) {
        stats.targeted++
        stats.tankTargets += Number(target.role === 'tank')
      }
      if (event.kind === 'damage' && fromBoss) {
        stats.bossDamage += event.amount
        if (target.role === 'tank') stats.tankDamage += event.amount
      }
      if (event.kind === 'stages' && fromBoss) stats.stageDrops += Object.values(event.stages).filter(value => value < 0).length
      if (event.kind === 'tactic' && ['outgoing', 'specialAttack'].includes(event.effect)) stats.buffs++
      if (event.kind === 'heal') {
        stats.healed += event.amount
        stats.smallHeals += Number(event.move === moves.pollenpuff.name)
      }
      if (event.kind === 'tactic' && event.effect === 'taunt' && target?.boss) stats.taunts++
    } }, { boss: configuredBoss, prepare(current, active) {
      active.forEach((entry, i) => {
        const actor = current.actors[i]
        actor.x = raidTrainingPosition(i)
        actor.behaviour = entry.behaviour
        actor.kit = [...entry.kit, ...actor.kit.filter(key => moves[key].ultimate)]
        actor.pp = Object.fromEntries(entry.kit.map(id => [id, battleMovePp(moves[id], true, false)]))
      })
      current.actors.at(-1).x = 960
    } })
    battle = stage.battle
    if (battle.actors.length !== viewers * battleTeamSize + 1) throw Error('Unexpected stage size')
    let paralyzed = false
    while (!stage.over) {
      stage.step(1 / 60)
      paralyzed ||= battle.actors.at(-1).status?.kind === 'paralysis'
    }
    stats.paralyses += Number(paralyzed)
    if (battle.time > raidRoundSeconds + .02) throw Error('Raid exceeded time limit')
    const defender = battle.actors.at(-1)
    const tanks = battle.actors.filter(actor => actor.role === 'tank')
    stats.wins += Number(stage.rewardedViewers.length === viewers)
    stats.seconds += battle.time
    stats.bossHp += defender.hp / defender.maxHp
    stats.liveTanks += tanks.filter(actor => actor.hp).length
    stats.playerKOs += battle.actors.filter(actor => !actor.boss && !actor.hp).length
  }
  const mean = value => +(value / trials).toFixed(1)
  const percent = (numerator, denominator) => Math.round(100 * numerator / Math.max(1, denominator))
  results.push({ boss: boss.name, build: name, trials, wins: stats.wins, seconds: mean(stats.seconds), drops: mean(stats.stageDrops), buffs: mean(stats.buffs), paralyzed: stats.paralyses,
    hpLeft: percent(stats.bossHp, trials), tankTarget: percent(stats.tankTargets, stats.targeted),
    tankDamage: percent(stats.tankDamage, stats.bossDamage), liveTanks: mean(stats.liveTanks),
    playerKOs: mean(stats.playerKOs), taunts: mean(stats.taunts), smallHeals: mean(stats.smallHeals), healed: mean(stats.healed) })
}
console.table(results)
