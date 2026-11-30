import { battleTeamSize, createRoyalePreview, moves } from '../dev/battle.js'
import { raidBossEntry, simEntry } from '../desktop/balance-sim.js'
import roster from '../ui/raid-bosses.json' with { type: 'json' }

const boss = raidBossEntry(roster.bosses.find(entry => entry.species === 9) ?? roster.bosses[0])
const selection = process.argv[2]
const cases = [
  ['duels', 2, 12], ['duels', 6, 8], ['royale', 10, 8], ['royale', 20, 4], ['raid', 4, 4], ['raid', 100, 1]
]
const level = 45
const results = []
for (const [format, teams, trials] of cases.filter(([format]) => !selection || selection === format)) for (const infinitePp of [false, true]) {
  const totals = { steps: 0, stages: 0, maxOnScreen: 0, heals: 0, selfHeals: 0,
    buffs: 0, debuffs: 0, grips: 0, gripRoots: 0, gripMelee: 0, iceWaves: 0,
    sanctuaries: 0, rewarded: 0, fastReversals: 0 }
  for (let trial = 0; trial < trials; trial++) {
    let battle
    const grips = new Map()
    const preview = createRoyalePreview({ teamCount: teams, level, seed: 260329 + trial * 139,
      species: id => simEntry(id, level, 0), infinitePp, format, boss: format === 'raid' ? boss : undefined,
      layout: trial % 2 ? 'compact' : 'open', onCombatEvent({ kind, effect, moveId, source, target, time }) {
        if (kind === 'heal') { totals.heals++; if (source === target) totals.selfHeals++ }
        if (kind === 'tactic') {
          if (['attack', 'specialAttack', 'defense', 'specialDefense', 'outgoing', 'aura', 'tempo', 'shield'].includes(effect)) totals.buffs++
          if (['antiHeal', 'antiHealZone', 'seal', 'root', 'physicalDebuff'].includes(effect)) totals.debuffs++
          if (effect === 'grip') { totals.grips++; grips.set(source, { target, time }) }
          if (effect === 'root' && grips.get(source)?.target === target && time - grips.get(source).time <= 4) totals.gripRoots++
        }
        if (kind === 'cast' && ['rush', 'maneuver'].includes(moves[moveId]?.kind) &&
            grips.get(source)?.target === target && time - grips.get(source).time <= 4) totals.gripMelee++
        if (kind === 'cast' && moveId === 'icefanfare') totals.iceWaves++
        if (kind === 'sanctuary') totals.sanctuaries++
      }
    })
    let previous = []
    battle = preview.battle ?? preview
    while (!preview.over) {
      preview.step(1 / 30)
      if (preview.battle && battle !== preview.battle) {
        battle = preview.battle
        previous = []
        grips.clear()
      }
      totals.maxOnScreen = Math.max(totals.maxOnScreen, battle.actors.length)
      for (const actor of battle.actors) {
        if (actor.motion !== 'Walk') continue
        const old = previous[actor.index]
        if (old && actor.direction !== old.direction && battle.time - old.changed < .2) totals.fastReversals++
        if (!old || actor.direction !== old.direction) previous[actor.index] = { direction: actor.direction, changed: battle.time }
      }
      if (++totals.steps > trials * 120000) throw Error('Simulation did not finish')
    }
    const limit = format === 'raid' ? 3 * battleTeamSize + 1 : format === 'duels' ? 2 * battleTeamSize : 10 * battleTeamSize
    if (totals.maxOnScreen > limit) throw Error('Stage exceeded its actor limit')
    totals.stages += preview.round ?? 1
    totals.rewarded += preview.rewardedViewers?.length ?? 0
  }
  results.push({ format, teams, infinitePp, trials, ...totals })
}
console.table(results)
