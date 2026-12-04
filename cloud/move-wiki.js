import raidRoster from '../ui/raid-bosses.json' with { type: 'json' }
import { megaForms } from '../ui/megas.js'
import { typeChart } from '../dev/national-stats.js'
import { battleMovePp, battleSpecies, moveBaseReach, moveCooldown, moveDamageClass, moveElement, movePp, moves } from '../dev/battle.js'
import { categories, describeMove, get, languagePair } from './move-description.js'
import { tacticalTags } from '../ui/tactical-move-details.js'
import { attackRangeClass, rangeLabels } from './move-range.js'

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
      const { info, effects } = describeMove(id, move, en)
      return '<article class="wiki-move portal-card" data-group="' + element + '" data-category="' + (move.ultimate ? 'ultimate' : moveDamageClass(move)) + (move.tags?.includes('support') ? ' support' : '') + '" data-search="' + escape(move.name + ' ' + id) + '" data-range="' + escape(attackRangeClass(move) ?? '') +
        '" data-roles="' + Object.keys(roles).filter(key => matchesRole(move, key)).join(' ') + '" data-move-id="' + escape(id) + '"><h3><img class="type-icon" alt="" width="26" height="26" src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/types/generation-viii/sword-shield/small/' + (Object.keys(languagePair).indexOf(element) + 1) + '.png">' + escape(move.name) + '</h3><p class="meta">' + labels.join(' · ') + '</p>' +
        '<p>' + escape(info) + '</p><dl class="wiki-move-stats">' + stats.join('') + '</dl>' +
        (effects.length ? '<ul>' + effects.map(effect => '<li>' + escape(effect) + '</li>').join('') + '</ul>' : '') + '</article>'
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
      [l('Coordina tu equipo', 'Coordinate your team'), l('En Difícil, la armadura del jefe cede cuando los aliados usan curaciones fuertes para recuperar suficiente daño del jefe recibido por los defensores de su equipo.', 'On Hard, the boss’s armor breaks when allies use strong heals to restore enough boss damage taken by their team’s defenders.')],
      [l('Dificultades y recompensas', 'Difficulties and rewards'), l('La rotación elige al azar entre todos los jefes disponibles. Los premios configurados se entregan a la mitad, al valor base o al doble, respectivamente. La Mega Piedra en bruto se sortea aparte por ganador con un 10%, 20% o 50%.', 'The rotation randomly picks from all available bosses. Configured rewards pay half, the base amount or double, respectively. Raw Mega Stone rolls separately for each winner at 10%, 20% or 50%.')]]
  }
  const panel = (id, body) => '<div data-panel-slot="' + id + '"' + (id === topic ? '' : ' hidden') + '><h2>' + topics[id] + '</h2>' + body + '</div>'
  const movesPanel = '<p class="meta">' +
    l('Los Pokémon aprenden movimientos al subir de nivel o al desbloquearlos con una TM desde su ficha. La potencia base se combina con las estadísticas, los tipos y los efectos del combate.',
      'Pokémon learn moves by levelling up or unlocking them with a TM on their profile. Base power combines with stats, types and active battle effects.') +
    '</p><form class="wiki-filters" method="get" action="/wiki/movimientos">' + context +
    '<label>' + l('Buscar movimiento', 'Search moves') + '<input type="search" name="q" maxlength="80" value="' + escape(query) + '"></label>' +
    '<label>' + l('Alcance', 'Range') + '<select name="alcance">' + options(rangeLabels, reachClass) + '</select></label>' +
    '<button>' + l('Filtrar', 'Filter') + '</button></form><div class="wiki-grid" data-type-selector data-wiki-categories data-portal-page="8">' + cards.join('') + '</div>'
  const tierLabels = { easy: l('Fácil', 'Easy'), medium: 'Normal', hard: l('Difícil', 'Hard') }
  const typesLabel = types => types.map(type => get(languagePair, type, index)).join(' · ')
  const rows = raidRoster.bosses.map(boss => {
    const types = megaForms[boss.megaForm]?.types ?? battleSpecies(boss.species)[2]
    const multiplier = attack => types.reduce((total, type) => total * (typeChart[attack + ':' + type] ?? 1), 1)
    const strengths = Object.keys(languagePair).filter(type => multiplier(type) < 1)
    const weaknesses = Object.keys(languagePair).filter(type => multiplier(type) > 1)
    const offense = boss.stats.attack >= boss.stats.specialAttack ? l('Físico', 'Physical') : l('Especial', 'Special')
    const statLine = [boss.stats.attack, boss.stats.specialAttack, boss.stats.defense, boss.stats.specialDefense, boss.stats.speed].join(' / ')
    const attacks = boss.moves.map(key => moves[key]?.name).filter(Boolean).join(' · ')
    return '<tr>' + [boss.name, tierLabels[boss.difficulty], String(boss.viewerTarget), typesLabel(types), offense, statLine,
      typesLabel(strengths), typesLabel(weaknesses), attacks].map(value => '<td>' + escape(value) + '</td>').join('') + '</tr>'
  })
  const rosterTable = '<h3>' + l('Catálogo de jefes', 'Boss roster') + '</h3><div class="table-wrap"><table><thead><tr>' +
    [l('Jefe', 'Boss'), l('Dificultad', 'Difficulty'), l('Viewers recomendados', 'Recommended viewers'), l('Tipos', 'Types'), l('Ataque más alto', 'Highest attack'),
      l('Atq / Atq Esp / Def / Def Esp / Vel', 'Atk / SpA / Def / SpD / Spe'), l('Resiste o es inmune', 'Resists or is immune to'),
      l('Débil a', 'Weak to'), l('Movimientos', 'Moves')].map(value => '<th scope="col">' + value + '</th>').join('') +
    '</tr></thead><tbody>' + rows.join('') + '</tbody></table></div>'
  return prefix + panel('moves', movesPanel) + Object.entries(guide).map(([id, lessons]) =>
    panel(id, '<div class="wiki-grid">' + lessons.map(([title, body]) =>
      '<article class="wiki-move portal-card"><h3>' + title + '</h3><p>' + body + '</p></article>').join('') + '</div>' + (id === 'raids' ? rosterTable : ''))).join('') + '</section>'
}
