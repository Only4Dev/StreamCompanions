import * as battleRules from './battle.js'
export function battleView(battle, series, raidDifficulties={}, bot={}) {
  const teams = [...new Set(battle.actors.map(actor => actor.team).filter(Boolean))]
  const winner = battle.over && series ? series.winner : battle.winner
  return { over: battle.over, winner: winner?.ownerName || winner?.name,
    challengeTitle: battle.challengeTitle,
    raidDifficulty: raidDifficulties[battle.actors.find(actor => actor.boss)?.difficulty]?.[Number(bot.language === 'en')],
    raidArmorHitsLeft: battle.actors.find(actor => actor.raidArmorActive)?.raidArmorHitsLeft,
    ...(series && { duelRound: series.round, duelTotal: series.total, stagePhase: series.phase }),
    time: battle.time, raid: battle.raid, remaining: battle.remaining, raidEnragePercent: battle.raidEnragePercent,
    megaIntro: battle.megaIntro, field: battle.field, effects: battle.effects,
    projectiles: battle.projectiles.map(({ x, origin, at, end, move, direction, actor, groundPulse }) => ({
      x, origin, at, end, groundPulse, move: { type: move.type, effect: move.effect, visual: move.visual, animationProfile: move.animationProfile },
      direction, actor: { types: actor.types }
    })),
    actors: battle.actors.map(actor => {
      const ultimate = battle.ultimateFor(actor)
      const { name, ownerName, shiny, hp, maxHp, x, direction, motion, level, types, status, ongoing, boosts, flinchUntil } = actor
      const physicalScreen = actor.screens?.physical?.until > battle.time ? actor.screens.physical.hp : 0
      const specialScreen = actor.screens?.special?.until > battle.time ? actor.screens.special.hp : 0
      const genericShield = actor.teamShield?.until > battle.time ? actor.teamShield.hp : 0
      return { id: actor.id, name, ownerName, shiny, variantCode:actor.variantCode, artKey:actor.artKey, ulting: ultimate?.index === actor.index, teamIndex: actor.boss ? 0 : teams.indexOf(actor.team) + 1, bossHop: actor.boss && actor.dashUntil > battle.time ? Math.sin(Math.PI * Math.min(1, (actor.dashUntil - battle.time) / .46)) * 62 : 0, bossLift: battleRules.bossAttackLift(actor, battle.time, ultimate), boss: Boolean(actor.boss), bossScale: actor.bossScale, form: actor.bossForm ?? actor.form, appearance: actor.appearance, hp, maxHp, x, direction, motion, level, flying: types.includes('flying') || actor.abilities.has('levitate'), status: status?.kind,
        dragonAuras: battle.activeDragonAuras(actor),
        synergyIcons: battle.synergyIcons(actor),
        dragonChannel: ultimate?.index === actor.index && ultimate.type === 'dragon',
        bossOpacity: actor.bossOpacity,
        ultimateCharge: actor.hasUltimate && actor.ultimatePp > 0 ? actor.ultimateCharge : undefined,
        motionSince: actor.motionSince, stages: actor.stages, warpAt: actor.warpAt,
        buffed: battle.hasTeamBoost(actor) || Object.values(boosts).some(until => until > battle.time),
        debuffed: battle.hasTacticalDebuff(actor),
        slowed: actor.slowUntil > battle.time, intimidated: actor.intimidated,
        temporaryStats: [
          boosts.speed > battle.time ? 'speed' : '',
          boosts.mind > battle.time ? 'specialDefense' : '',
          boosts.evasion > battle.time ? 'evasion' : ''
        ].filter(Boolean),
        ongoing: ongoing?.kind, maneuver: battleRules.battleManeuver(actor, battle.time),
        physicalBarrier: physicalScreen > 0 || genericShield > 0 && actor.teamShield.kind !== 'special',
        barrierHp: physicalScreen + specialScreen + genericShield,
        statusBarrier: actor.screens?.status?.until > battle.time,
        healingCast: Boolean(actor.cast?.move.healingCast),
        sanctuary: actor.sanctuaryUntil > battle.time,
        secondaryStatuses: Object.keys(actor.damageStatuses ?? {}),
        healingAura: battle.hasHealingAura(actor),
        specialBarrier: specialScreen > 0 || genericShield > 0 && actor.teamShield.kind !== 'physical',
        enraged: Boolean(actor.enteredEnrage), ghost: actor.ghostUntil > battle.time, aromaRange: battle.aromaRange(actor), rooted: actor.rootedUntil > battle.time, vineRoot: actor.vineRootUntil > battle.time,
        evasion: boosts.evasion > battle.time, flinched: flinchUntil > battle.time }
    }) }
}
