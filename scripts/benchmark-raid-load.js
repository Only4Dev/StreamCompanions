import { createBattle } from '../dev/battle.js'
import { raidBossEntry, simEntry } from '../desktop/balance-sim.js'
import roster from '../ui/raid-bosses.json' with { type: 'json' }

const boss = roster.bosses.find(entry => entry.species === 9) ?? roster.bosses[0]
const samples = 360
const report = []
for (const viewers of [10, 20, 40, 60, 100]) {
  const party = Array.from({ length: viewers * 3 }, (_, i) => ({
    ...simEntry([25, 6, 242, 9, 94, 76][i % 6], 50, 0),
    viewerId: 'viewer-' + Math.floor(i / 3), team: 'party', selectedMoves: i % 3 === 2 ? ['healbeam'] : undefined
  }))
  const battle = createBattle([...party, raidBossEntry(boss)], { raid: true, duration: 60 })
  let seed = 17029
  for (const actor of battle.actors) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    actor.x = actor.boss ? 960 : 85 + seed / 4294967296 * 1750
  }
  for (let i = 0; i < 90; i++) battle.step(1 / 60)
  const times = []
  for (let i = 0; i < samples && !battle.over; i++) {
    const start = performance.now()
    battle.step(1 / 60)
    times.push(performance.now() - start)
  }
  times.sort((a, b) => a - b)
  const ms = value => +value.toFixed(2)
  report.push({ viewers, pokemon: party.length, steps: times.length,
    meanMs: ms(times.reduce((sum, time) => sum + time, 0) / times.length),
    p95Ms: ms(times[Math.ceil(times.length * .95) - 1]), maxMs: ms(times.at(-1)),
    over16ms: times.filter(time => time > 1000 / 60).length })
}
console.table(report)
