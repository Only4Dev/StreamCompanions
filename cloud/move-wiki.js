import { activeLearnsets, battleMovePp, moveBaseReach, moveCooldown, moveDamageClass, moveElement, movePp, moveStatusRule, moves } from '../dev/battle.js'
import combatBalance from '../ui/combat-balance.json' with { type: 'json' }
import { describeTactic, tacticalTags } from '../ui/tactical-move-details.js'
import { attackRangeClass, rangeLabels } from './move-range.js'

const languagePair = {
  normal:['Normal','Normal'], fighting:['Lucha','Fighting'], flying:['Volador','Flying'], poison:['Veneno','Poison'],
  ground:['Tierra','Ground'], rock:['Roca','Rock'], bug:['Bicho','Bug'], ghost:['Fantasma','Ghost'], steel:['Acero','Steel'],
  fire:['Fuego','Fire'], water:['Agua','Water'], grass:['Planta','Grass'], electric:['Eléctrico','Electric'], psychic:['Psíquico','Psychic'],
  ice:['Hielo','Ice'], dragon:['Dragón','Dragon'], dark:['Siniestro','Dark'], fairy:['Hada','Fairy']
}
const categories = {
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
const get = (record, key, index) => record[key]?.[index] ?? key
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

export function renderMovesWiki(url, language, escape) {
  const en = language === 'en'
  const index = Number(en)
  const l = (es, english) => en ? english : es
  const number = new Intl.NumberFormat(en ? 'en' : 'es', { maximumFractionDigits: 2 })
  const pct = fraction => number.format(fraction * 100) + '%'
  const seconds = time => number.format(time) + ' s'
  const query = (url.searchParams.get('q') ?? '').trim().slice(0, 80)
  const type = url.searchParams.get('tipo') ?? ''
  const category = url.searchParams.get('categoria') ?? ''
  const role = url.searchParams.get('funcion') ?? ''
  const reachClass = url.searchParams.get('alcance') ?? ''
  const roles = { ...tacticalTags, support: categories.support, utility: ['Utilidad', 'Utility'] }
  const utility = ['reposition', 'ppRestore', 'dispel', 'cleanse', 'revive']
  const matchesRole = (move, key) => key === 'damage' ? move.power > 0 :
    key === 'utility' ? utility.some(tag => move.tags?.includes(tag)) : move.tags?.includes(key)
  const normalize = value => value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
  const options = (items, active) => '<option value="">' + l('Todos', 'All') + '</option>' +
    Object.entries(items).map(([id, labels]) => '<option value="' + id + '"' + (id === active ? ' selected' : '') + '>' + labels[index] + '</option>').join('')
  const source = activeLearnsets().moves
  const cards = Object.entries(moves).filter(([id, move]) =>
    (!Object.hasOwn(rangeLabels, reachClass) || attackRangeClass(move) === reachClass) &&
    (!Object.hasOwn(roles, role) || matchesRole(move, role)) &&
    (!Object.hasOwn(languagePair, type) || moveElement(move) === type) &&
    (!Object.hasOwn(categories, category) || (category === 'support' ? move.tags?.includes('support') :
      category === 'ultimate' ? move.ultimate : moveDamageClass(move) === category)) &&
    (!query || normalize(move.name + ' ' + id).includes(normalize(query))))
    .sort(([, a], [, b]) => b.power * (b.count ?? 1) - a.power * (a.count ?? 1) ||
      moveCooldown(a) - moveCooldown(b) || a.name.localeCompare(b.name, language))
    .map(([id, move]) => {
      const element = moveElement(move)
      const labels = [get(languagePair, element, index), get(categories, moveDamageClass(move), index)]
      const reachLabel = rangeLabels[attackRangeClass(move)]
      if (reachLabel) labels.push(reachLabel[index])
      if (move.tags?.includes('support')) labels.push(get(categories, 'support', index))
      if (move.ultimate) labels.push(get(categories, 'ultimate', index))
      for (const tag of Object.keys(tacticalTags)) if (matchesRole(move, tag)) labels.push(get(tacticalTags, tag, index))
      const stats = []
      const stat = (es, english, value) => stats.push('<div><dt>' + l(es, english) + '</dt><dd>' + escape(String(value)) + '</dd></div>')
      stat('Potencia base (BP)', 'Base power (BP)', move.power + (move.count ? ' × ' + move.count : ''))
      if (!move.struggle) stat('PP', 'PP', movePp(move))
      if (!move.struggle && battleMovePp(move, true, false) !== movePp(move)) {
        stat('PP del jugador en incursión', 'Player raid PP', battleMovePp(move, true, false))
      }
      if (!move.ultimate) stat('Recarga', 'Cooldown', seconds(moveCooldown(move)))
      else stat('Activación', 'Activation', l('Medidor de carga', 'Charge meter'))
      if (moveBaseReach(move) > 0) stat('Alcance', 'Range', number.format(moveBaseReach(move)))
      if (move.channel) stat('Canalización', 'Channel time', seconds(move.channel))
      if (move.duration) stat('Duración', 'Duration', seconds(move.duration))
      if (move.pulses > 1) stat('Pulsos', 'Pulses', move.pulses)
      const effects = move.tactical ? describeTactic(move, en) : []
      if (move.dragonAura) {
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
      if (move.leech) effects.push(l('Drena PS con el tiempo', 'Drains HP over time'))
      if (move.ongoing) effects.push(l('Inflige daño periódico', 'Deals damage over time'))
      if (move.protect) effects.push(l('Bloquea ataques normales brevemente', 'Briefly blocks standard attacks'))
      if (move.slow) effects.push(l('Ralentiza al objetivo', 'Slows the target'))
      if (move.push || move.displace) effects.push(l('Desplaza al objetivo', 'Displaces the target'))
      if (move.hazard) effects.push(move.hazard === 'web' ? l('Coloca redes que inmovilizan', 'Places webs that root targets') : l('Coloca una trampa venenosa', 'Places a poison trap'))
      if (move.field) effects.push(l('Cambia el campo:', 'Changes the field:') + ' ' + move.field)
      if (move.boost) effects.push(l('Aumenta una estadística del usuario:', 'Raises a user stat:') + ' ' + move.boost)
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
      return '<article class="wiki-move portal-card" data-group="' + element + '" data-category="' + (move.ultimate ? 'ultimate' : moveDamageClass(move)) + (move.tags?.includes('support') ? ' support' : '') + '" data-search="' + escape(move.name + ' ' + id) + '" data-range="' + escape(attackRangeClass(move) ?? '') +
        '" data-roles="' + Object.keys(roles).filter(key => matchesRole(move, key)).join(' ') + '" data-move-id="' + escape(id) + '"><h3><img class="type-icon" alt="" width="26" height="26" src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/types/generation-viii/sword-shield/small/' + (Object.keys(languagePair).indexOf(element) + 1) + '.png">' + escape(move.name) + '</h3><p class="meta">' + labels.join(' · ') + '</p>' +
        '<p>' + escape(info) + '</p><dl class="wiki-move-stats">' + stats.join('') + '</dl>' +
        (effects.length ? '<ul>' + effects.map(effect => '<li>' + escape(effect) + '</li>').join('') + '</ul>' : '') +
        (source[id]?.notes ? '<p class="meta">' + escape(source[id].notes) + '</p>' : '') + '</article>'
    })
  const filters = new URLSearchParams()
  for (const key of ['community', 'region', 'theme', 'lang']) {
    if (url.searchParams.has(key)) filters.set(key, url.searchParams.get(key))
  }
  filters.set('lang', language)
  const context = [...filters].map(([key, value]) => '<input type="hidden" name="' + key + '" value="' + escape(value) + '">').join('')
  const topics = {
    moves: l('Movimientos', 'Moves'), battle: l('Batalla', 'Battle'), raids: l('Incursiones', 'Raids')
  }
  const topic = Object.hasOwn(topics, url.searchParams.get('topic')) ? url.searchParams.get('topic') : 'moves'
  const nav = '<nav data-local-nav="topic" data-default-panel="moves" class="tabs" aria-label="Wiki">' + Object.entries(topics).map(([id, title]) =>
    '<a data-panel="' + id + '" href="/wiki?' + escape(new URLSearchParams([...filters, ['topic', id]])) + '"' +
      (id === topic ? ' aria-current="page"' : '') + '>' + title + '</a>').join('') + '</nav>'
  const prefix = '<section class="sheet wiki"><h1>Wiki</h1>' + nav
  const guide = {
    battle: [
      [l('Arma tu equipo', 'Build your team'), l('Elige hasta cuatro Pokémon de líneas distintas en Equipo. Si lo dejas vacío, tu compañero invocado ocupa el primer puesto.', 'Pick up to four Pokémon from different evolution lines in Team. If it is empty, your summoned companion takes the lead.')],
      [l('Ataques y comportamiento', 'Moves and behaviour'), l('Equipa ataques de daño, apoyo o control y elige un comportamiento compatible. Decide si prefieres acercarte, atacar de lejos o apoyar al equipo.', 'Equip damage, support or control moves and choose a compatible behaviour. Decide whether to fight up close, keep your distance or support the team.')],
      [l('Objetos y vitaminas', 'Items and vitamins'), l('Equipa un objeto para reforzar el papel de cada Pokémon. Usa vitaminas en su ficha y asigna los puntos a las estadísticas que más aprovecha.', 'Equip an item that complements each Pokémon’s role. Use vitamins on its profile and spend training points on the stats it uses most.')]],
    raids: [
      [l('Enfrenta al jefe', 'Fight the boss'), l('Las incursiones enfrentan a la comunidad contra un jefe. Prepara tu equipo antes de que comience el evento anunciado por el canal.', 'Raids pit the community against a boss. Prepare your team before the announced event starts.')],
      [l('Coordina tu equipo', 'Coordinate your team'), l('Combina daño, curación y protección. Consulta los PP de incursión de cada movimiento para planear un combate largo.', 'Mix damage, healing and protection. Check each move’s raid PP to plan for a long fight.')]]
  }
  const panel = (id, body) => '<div data-panel-slot="' + id + '"' + (id === topic ? '' : ' hidden') + '><h2>' + topics[id] + '</h2>' + body + '</div>'
  const movesPanel = '<p class="meta">' +
    l('Los Pokémon aprenden movimientos al subir de nivel o al desbloquearlos con una TM desde su ficha. La potencia base se combina con las estadísticas, los tipos y los efectos del combate.',
      'Pokémon learn moves by levelling up or unlocking them with a TM on their profile. Base power combines with stats, types and active battle effects.') +
    '</p><form class="wiki-filters" method="get" action="/wiki/movimientos">' + context +
    '<label>' + l('Buscar movimiento', 'Search moves') + '<input type="search" name="q" maxlength="80" value="' + escape(query) + '"></label>' +
    '<label>' + l('Alcance', 'Range') + '<select name="alcance">' + options(rangeLabels, reachClass) + '</select></label>' +
    '<button>' + l('Filtrar', 'Filter') + '</button></form><div class="wiki-grid" data-type-selector data-wiki-categories data-portal-page="8">' + cards.join('') + '</div>'
  return prefix + panel('moves', movesPanel) + Object.entries(guide).map(([id, lessons]) =>
    panel(id, '<div class="wiki-grid">' + lessons.map(([title, body]) =>
      '<article class="wiki-move portal-card"><h3>' + title + '</h3><p>' + body + '</p></article>').join('') + '</div>')).join('') + '</section>'
}
