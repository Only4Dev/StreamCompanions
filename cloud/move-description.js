import { activeLearnsets, battleMovePp, moveBaseReach, moveCooldown, moveDamageClass, moveElement, movePp, moveStatusRule, moves } from '../dev/battle.js'
import combatBalance from '../ui/combat-balance.json' with { type: 'json' }
import { describeTactic } from '../ui/tactical-move-details.js'
import { attackRangeClass, rangeLabels } from './move-range.js'

export const languagePair = {
  normal:['Normal','Normal'], fighting:['Lucha','Fighting'], flying:['Volador','Flying'], poison:['Veneno','Poison'],
  ground:['Tierra','Ground'], rock:['Roca','Rock'], bug:['Bicho','Bug'], ghost:['Fantasma','Ghost'], steel:['Acero','Steel'],
  fire:['Fuego','Fire'], water:['Agua','Water'], grass:['Planta','Grass'], electric:['Eléctrico','Electric'], psychic:['Psíquico','Psychic'],
  ice:['Hielo','Ice'], dragon:['Dragón','Dragon'], dark:['Siniestro','Dark'], fairy:['Hada','Fairy']
}
export const categories = {
  physical:['Físico','Physical'], special:['Especial','Special'], status:['Estado','Status'], adaptive:['Adaptativo','Adaptive'],
  support:['Apoyo','Support'], ultimate:['Definitivo','Ultimate']
}
const techniques = {
  projectile:['Dispara un proyectil que recorre la distancia indicada.','Fires a projectile that travels up to the listed range.'],
  rush:['Se abalanza sobre el rival para golpear al contacto.','Rushes the opponent and strikes on contact.'],
  area:['Golpea a rivales dentro del área de impacto.','Hits opponents within the impact area.'],
  target:['Apunta a un rival dentro del alcance.','Targets one opponent within range.'],
  pierce:['Barre a los rivales en línea dentro del alcance.','Sweeps opponents in a line within range.'],
  support:['Actúa sobre Pokémon del equipo del mismo viewer.','Affects Pokémon on the same viewer’s team.'],
  guard:['Activa un efecto defensivo, de campo o de apoyo.','Activates a defensive, field or support effect.'],
  maneuver:['Se reposiciona antes de atacar al objetivo.','Repositions before striking its target.']
}
const states = {
  paralysis:['Parálisis','Paralysis'], sleep:['Sueño','Sleep'], burn:['Quemadura','Burn'], freeze:['Congelación','Freeze'], poison:['Veneno','Poison']
}
export const get = (record, key, index) => record[key]?.[index] ?? key
const stageLabels = {
  attack:['Ataque','Attack'], defense:['Defensa','Defense'], specialAttack:['Ataque Especial','Special Attack'],
  specialDefense:['Defensa Especial','Special Defense'], speed:['Velocidad','Speed']
}
const auraDescriptions = {
  fire: ['Aumenta un 10% el daño del equipo.', 'Increases team damage by 10%.'],
  water: ['Recupera un 3% de los PS máximos del equipo cada 3 segundos.', 'Restores 3% of the team’s max HP every 3 seconds.'],
  ground: ['Reduce un 5% el daño que recibe el equipo.', 'Reduces damage taken by the team by 5%.'],
  flying: ['Aumenta un 10% la velocidad de movimiento y reduce un 30% la recarga de los movimientos del equipo.', 'Increases the team’s movement speed by 10% and reduces move cooldowns by 30%.']
}

export function describeMove(id, move, en = false) {
  const index = Number(en)
  const l = (es, english) => en ? english : es
  const number = new Intl.NumberFormat(en ? 'en' : 'es', { maximumFractionDigits: 2 })
  const pct = fraction => number.format(fraction * 100) + '%'
  const seconds = time => number.format(time) + ' s'
  const effects = move.tactical ? describeTactic(move, en) : []
  if (move.visual === 'sanctuary') effects.push(l('Protege al equipo de daño y nuevos estados durante ', 'Protects the team from damage and new statuses for ') + seconds(move.duration))
  if (move.forwardArea) effects.push(l('Golpea a los rivales por delante del usuario.', 'Hits opponents in front of the caster.'))
  if (move.breakScreens) effects.push(l('Rompe los escudos de daño del objetivo al golpear.', 'Breaks the target’s damage shields on hit.'))
  if (move.reward) effects.push(l('Pokédólares por impacto con daño, abonados al final de la batalla: ', 'Pokédollars per damaging hit, credited after battle: ') + move.reward)
  if (move.count && !move.maxCount) effects.push(l('Impactos base por uso: ', 'Base hits per use: ') + move.count)
  if (move.maxCount) effects.push(l('Golpes por uso: ', 'Hits per use: ') + move.count + '–' + move.maxCount + l('. Ojo de Loca fija el número de golpes en diez e ignora la evasión aleatoria.', '. Unerring Eye sets the hit count to ten and bypasses random evasion.'))
  if (move.confuse) effects.push(l('Confusión', 'Confusion') + ' · ' + pct(move.confuseChance ?? 1) + ' · ' + seconds(combatBalance.status.confusionSeconds))
  if (id === 'toxic') effects.push(l('Probabilidad base con un usuario de tipo Veneno: ', 'Base chance for a Poison-type caster: ') + pct(combatBalance.status.toxicPoisonChance))
  if (move.selfConfuse) effects.push(l('El usuario se confunde después de ', 'The caster becomes confused after ') + seconds(move.selfConfuse))
  if (move.projectilePiercing) effects.push(l('El proyectil atraviesa a los rivales y puede golpear a varios.', 'The projectile passes through opponents and can hit several.'))
  if (move.recoil) effects.push(l('El retroceso desplaza al usuario hacia atrás.', 'Recoil pushes the caster backward.'))
  if (move.ghostStep) effects.push(l('Se desplaza junto al rival, golpea y vuelve al punto de partida.', 'Moves next to the opponent, strikes and returns to its starting point.'))
  if (move.boxing === 'push') effects.push(l('Abre una combinación con Puño de Persecución durante 3 s.', 'Opens a combo with Pursuit Punch for 3 s.'))
  if (move.boxing === 'chase') effects.push(l('Se acerca al rival y prepara Puño Cometa durante 3 s.', 'Closes in on the opponent and sets up Comet Punch for 3 s.'))
  if (move.boxing === 'comet') effects.push(l('Conecta varios golpes e interrumpe al rival si admite amedrentamiento.', 'Lands multiple hits and interrupts opponents that can be flinched.'))
  if (move.dragonAura) {
    effects.push(l('Solo los Pokémon de tipo Dragón pueden activar esta aura para su equipo.', 'Only Dragon types can activate this aura for their team.'))
    effects.push(get(auraDescriptions, move.dragonAura, index), l('El equipo puede volver a activar esta aura 3 segundos después de que termine.', 'The team can activate this aura again 3 seconds after it ends.'))
  }
  if (id === 'thief') effects.push(l('Desactiva el objeto equipado del rival y duplica el daño de ese golpe.', 'Disables the target’s held item and doubles the damage of that hit.'))
  if (move.trueDamage) effects.push(pct(move.trueDamage) + ' · ' + l('Daño verdadero contra la defensa', 'True damage against defense'))
  const conditions = id === 'ultimate-electric' ? ['ultimate-electric-first', 'ultimate-electric-pulse'] :
    id === 'spikes' ? ['spikes-trap'] : [id]
  for (const key of conditions) {
    const rule = moveStatusRule(key, move)
    const phase = key === 'ultimate-electric-first' ? l('Primer pulso · ', 'First pulse · ') :
      key === 'ultimate-electric-pulse' ? l('Pulsos siguientes · ', 'Later pulses · ') : ''
    if (rule.effect) effects.push(phase + get(states, rule.effect, index) + ' · ' + pct(rule.chance ?? 0) +
      ' · ' + (rule.statusDuration === -1 ? l('Hasta curación o fin del combate', 'Until cured or battle ends') : seconds(rule.statusDuration)))
  }
  if (move.tags?.includes('crowdControl') || move.flinch || conditions.some(key => ['sleep', 'freeze'].includes(moveStatusRule(key, move).effect))) {
    effects.push(l('El control consecutivo reduce su duración y puede activar resistencia temporal.', 'Repeated control shortens its duration and can grant temporary resistance.'))
  }
  if (move.flinch) effects.push(l('Amedrentar', 'Flinch') + ' · ' + pct(move.flinch))
  if (move.healAlly) effects.push(l('Cura a un aliado herido', 'Heals one injured ally') + ' · ' + pct(move.healAlly))
  if (move.healTeam) effects.push(l('Cura a los aliados heridos en el área', 'Heals injured allies in the area') + ' · ' + pct(move.healTeam))
  if (move.teamBarrier === 'status') effects.push(l('Impide nuevos estados alterados al equipo durante 5 s. Se puede reaplicar 5 s después de que termine.', 'Prevents new status conditions for the team for 5 s. Can be reapplied 5 s after it ends.'))
  else if (move.teamBarrier) effects.push(l('Escudo por aliado: 20% de sus PS máximos', 'Shield per ally: 20% of maximum HP') + ' · ' +
    get(categories, move.teamBarrier, index).replace('both', l('Ambas clases', 'Both classes')))
  if (move.teamBoost) effects.push(l('Daño del equipo', 'Team damage') + ' +' + pct(move.teamBoost))
  if (move.teamCleanse) effects.push(l('Quita estados a los aliados del equipo', 'Clears statuses from teammates'))
  if (move.reviveAlly) effects.push(l('Revive al último compañero caído', 'Revives the last fainted teammate') + ' · ' + pct(move.reviveAlly))
  if (move.heal) effects.push(l('Cura al usuario', 'Heals the user') + ' · ' + pct(move.heal))
  if (move.drain) effects.push(l('Recupera PS según el daño causado', 'Restores HP based on damage dealt') + ' · ' + pct(move.drain))
  if (move.needsSleep) effects.push(l('El objetivo debe estar dormido.', 'The target must be asleep.'))
  if (move.leech) effects.push(l('Drena PS del rival cada segundo y cura al usuario. Los tipo Planta son inmunes.', 'Drains the opponent’s HP each second and heals the caster. Grass types are immune.'))
  if (move.ongoing) effects.push(l('Inflige daño cada segundo durante 4 s. Garra Garfio lo extiende a 6 s.', 'Deals damage each second for 4 s. Grip Claw extends this to 6 s.'))
  if (move.ongoing === 'salt') effects.push(l('El daño periódico se duplica contra rivales de tipo Agua o Acero.', 'Periodic damage doubles against Water or Steel opponents.'))
  if (move.ongoing === 'wrap') effects.push(l('También ralentiza mientras dura el efecto.', 'Also slows the target for the duration.'))
  if (move.protect && !move.dragonAura && !move.field && !move.boost && !move.heal && !move.stages && !move.tactical && !move.blink) effects.push(l('Bloquea golpes durante 0,85 s. Los definitivos, Forcejeo y los golpes que rompen pantallas la atraviesan.', 'Blocks hits for 0.85 s. Ultimates, Struggle and screen-breaking hits bypass it.'))
  if (move.slow) effects.push(l('Ralentiza al objetivo durante 4 s.', 'Slows the target for 4 s.'))
  if (move.push || move.displace) effects.push(l('Desplaza al objetivo', 'Displaces the target'))
  if (move.hazard) effects.push(move.hazard === 'web' ? l('Coloca redes que inmovilizan a rivales en tierra. Los jefes son inmunes a la inmovilización.', 'Places webs that root grounded opponents. Bosses are immune to rooting.') : l('Coloca una trampa venenosa', 'Places a poison trap'))
  const fields = { rain: ['Lluvia', 'Rain'], sun: ['Sol intenso', 'Harsh sunlight'], hail: ['Granizo', 'Hail'], sandstorm: ['Tormenta de arena', 'Sandstorm'], grass: ['Campo de hierba', 'Grassy terrain'], electric: ['Campo eléctrico', 'Electric terrain'] }
  if (move.field) effects.push(get(fields, move.field, index) + ' · ' + seconds(['grass', 'electric'].includes(move.field) ? 10 : 9))
  const boosts = { speed: ['Aumenta la velocidad de movimiento del usuario', 'Increases the caster’s movement speed'], mind: ['Aumenta la Defensa Especial del usuario', 'Increases the caster’s Special Defense'], evasion: ['Aumenta la evasión del usuario', 'Increases the caster’s evasion'] }
  if (move.boost) effects.push(get(boosts, move.boost, index) + ' · ' + seconds(7))
  if (move.stages) {
    effects.push(Object.entries(move.stages).map(([key, value]) => get(stageLabels, key, index) + ' +' + value).join(' · '))
    effects.push(pct(combatBalance.stages.perStage) + l(' por nivel hasta un máximo de ', ' per stage up to ') + combatBalance.stages.max)
  }
  if (move.blink || move.teleportBehind) effects.push(l('Teletransporta al usuario', 'Teleports the user'))
  if (move.chain) effects.push(l('Puede encadenarse a otros rivales:', 'Can chain to additional opponents:') + ' ' + move.chain)
  if (move.tags?.includes('cut')) effects.push(l('Ataque de corte', 'Cutting move'))
  if (move.tags?.includes('bite')) effects.push(l('Ataque de mordida', 'Biting move'))
  if (move.tags?.includes('punch')) effects.push(l('Ataque de puño', 'Punching move'))
  if (move.struggle) effects.push(l('Hace un 20% de los PS de referencia del rival y provoca retroceso al usuario.', 'Deals 20% of the opponent’s reference HP and causes recoil to the user.'))
  if (!move.tactical && move.tags?.includes('support')) effects.push(l('Solo afecta al equipo del mismo viewer.', 'Only affects the same viewer’s team.'))
  const info = move.ultimate ? l('Ataque definitivo. Requiere carga y puede tener varias fases.', 'Ultimate move. Requires charge and may have multiple phases.') :
    id === 'dragondance' ? l('Potencia el ataque y la velocidad del usuario.', 'Raises the user’s attack and speed.') :
    get(techniques, move.kind, index)
  if (id==='ultimate-spinda') effects.push(l('Obliga a aliados y rivales a bailar durante ','Makes allies and enemies dance for ')+seconds(move.duration)+l(' y los deja confusos hasta 10 s más. No afecta al usuario ni a jefes.',' and leaves them confused for up to 10 more seconds. Excludes the user and bosses.'))
  if (move.count) effects.push(move.maxCount
    ? l('Dado Trucado garantiza al menos ','Loaded Dice guarantees at least ')+Math.max(move.count,move.maxCount-2)+l(' impactos. Encadenado garantiza el máximo.',' hits. Skill Link guarantees the maximum.')
    : l('Encadenado añade dos golpes y Dado Trucado uno. Solo se aplica el mayor.','Skill Link adds two hits and Loaded Dice one. Only the higher bonus applies.'))
  if (!effects.length && move.power) {
    const cls=get(categories,moveDamageClass(move),index)
    const type=get(languagePair,move.type,index)
    const details=[cls,type,l('potencia ','power ')+move.power,l('alcance ','range ')+number.format(moveBaseReach(move))]
    if(move.windup) details.push(l('preparación ','windup ')+seconds(move.windup))
    if(move.push) details.push(l('empuje ','push ')+move.push)
    if(move.cooldown) details.push(l('recarga base ','base cooldown ')+seconds(moveCooldown(move)))
    effects.push(info+' '+details.filter(Boolean).join(' · '))
  }
  return { info, effects }
}
