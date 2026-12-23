import { battleMovePp, moveBaseReach, moveCooldown, moveDamageClass, moveElement, movePp, moves } from '../dev/battle.js'
import { categories, describeMove, get, languagePair } from './move-description.js'
import { tacticalTags } from '../ui/tactical-move-details.js'
import { attackRangeClass, rangeLabels } from './move-range.js'

import {gymGuide,trainerBasics} from './trainer-page.js'
export function renderMovesWiki(url, language, escape,trainer=false) {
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
    intro: l('Qué es Stream Companions', 'What is Stream Companions'),
    ...(trainer?{gyms:l('Gimnasios','Gyms'),trainer:l('Guía del entrenador','Trainer guide')}:{}),
    companion: l('Compañero invocado', 'Summoned companion'),
    moves: l('Movimientos', 'Moves'), battle: l('Batalla', 'Battle'), raids: l('Incursiones', 'Raids'), synergies: l('Sinergias', 'Synergies')
  }
  const defaultsToMoves = url.pathname === '/wiki/movimientos' ||
    ['q', 'tipo', 'categoria', 'funcion', 'alcance'].some(key => url.searchParams.has(key))
  const defaultTopic = url.searchParams.get('guide') === 'synergies' ? 'synergies' : defaultsToMoves ? 'moves' : 'intro'
  const requestedTopic = url.searchParams.get('topic') ?? defaultTopic
  const topic = Object.hasOwn(topics, requestedTopic) ? requestedTopic : 'intro'
  const nav = '<nav data-local-nav="topic" data-default-panel="intro" class="tabs" aria-label="'+l('Ayuda','Help')+'" >' + Object.entries(topics).map(([id, title]) =>
    '<a data-panel="' + id + '" href="/wiki?' + escape(new URLSearchParams([...filters, ['topic', id]])) + '"' +
      (id === topic ? ' aria-current="page"' : '') + '>' + title + '</a>').join('') + '</nav>'
  const prefix = '<section class="sheet wiki"><h1>'+l('Ayuda','Help')+'</h1>' + nav
  const guide = {
    battle: [
      [l('1. Completa los cuatro puestos', '1. Fill all four slots'), l('Abre Equipo, elige cuatro Pokémon de líneas evolutivas distintas y guarda. Puedes participar con menos, pero un equipo completo te da más opciones. Si lo dejas vacío, entra tu compañero invocado.', 'Open Team, pick four Pokémon from distinct evolution lines and save. You can enter with fewer, but a full team gives you more options. If the team is empty, your summoned companion joins.')],
      [l('2. Combina roles y ataques', '2. Combine roles and moves'), l('Prueba un tanque que aguante delante, un Pokémon de daño, uno de apoyo que cure o proteja y uno de control que aplique estados. Equipa ataques adecuados y elige un comportamiento compatible con su alcance.', 'Try a tank to hold the front line, a damage dealer, a support that heals or protects, and a controller that inflicts status. Equip suitable moves and choose a behaviour that fits their range.')],
      [l('3. Equipa un objeto', '3. Equip a held item'), l('Elige un objeto por Pokémon desde Equipo. Restos ayuda a un defensor a aguantar más, y unas Gafas Especiales favorecen a quien usa ataques especiales. Revisa la descripción y los movimientos equipados antes de decidir.', 'Choose one held item per Pokémon in Team. Leftovers helps a defender stay up longer, and Wise Glasses suit a Pokémon using special attacks. Check the description and equipped moves before deciding.')],
      [l('4. Distribuye las vitaminas', '4. Allocate vitamin points'), l('Abre la ficha del Pokémon, usa Complejos de Vitaminas para desbloquear hasta 75 puntos en su línea evolutiva y guarda el reparto. Cada evolución puede tener su propio reparto, con un máximo de 25 por estadística. Por ejemplo, un tanque puede invertir en PS y defensas y un atacante en la estadística de sus movimientos.', 'On the Pokémon profile, use Vitamin Complexes to unlock up to 75 points for its evolution line and save the allocation. Each evolution can have its own allocation, up to 25 per stat. For example, a tank can invest in HP and defences, while an attacker can train the stat its moves use.')]],
    raids: [
      [l('Requisito para recibir recompensas', 'Reward eligibility'), l('Con la actualización de incursiones instalada en la app del streamer, si el equipo gana en cualquier dificultad, cada participante recibe recompensas sin importar cuánto daño haya hecho. Si la captura del jefe está habilitada, solo los participantes pueden intentarla.', 'With the raid update installed in the streamer app, if the party wins on any difficulty, each participant receives rewards regardless of damage dealt. If boss catching is enabled, only participants can attempt it.')],
      [l('Furia del jefe', 'Boss enrage'), l('Cuando el reloj llega a cero, la incursión sigue. Por cada segundo adicional, el jefe suma un 2% de su daño base a sus ataques.', 'The raid continues when the timer reaches zero. For every extra second, the boss adds 2% of its base damage to its attacks.')],
      [l('Fácil', 'Easy'), l('Una entrada para equipos en formación. Los premios base se reducen a la mitad y cada participante premiado tiene un 5% de probabilidad de obtener una Mega Piedra en bruto.', 'An entry point for developing teams. Base rewards are halved, and each rewarded participant has a 5% chance at a Raw Mega Stone.')],
      ['Normal', l('Reúne al menos cinco viewers con cuatro Pokémon preparados por equipo. El jefe no tiene armadura. Entrega los premios base y un 12% de probabilidad de Mega Piedra en bruto por participante premiado.', 'Bring at least five viewers with four prepared Pokémon each. The boss has no armor. Victory awards base rewards and a 12% Raw Mega Stone chance per rewarded participant.')],
      [l('Difícil', 'Hard'), l('Lleva al menos un defensor y un curador. El defensor aguanta los golpes del jefe y el curador lo mantiene en pie con curaciones. La armadura resiste 48 golpes que hagan daño. Al romperse, el jefe recibe daño normal. Al vencerlo, los premios base se duplican y cada participante premiado tiene un 20% de probabilidad de obtener una Mega Piedra en bruto.', 'Bring at least one defender and one healer. The defender takes the boss’s hits and the healer keeps them alive with heals. The armour breaks after 48 damaging hits, and the boss then takes normal damage. Victory doubles base rewards and gives each rewarded participant a 20% chance at a Raw Mega Stone.')]],
    synergies: [
      [l('Sinergias secretas', 'Secret synergies'), l('Algunas combinaciones desbloquean efectos especiales en combate. Fíjate en el aviso y los símbolos sobre tus Pokémon para descubrir qué equipos funcionan.', 'Some combinations unlock special battle effects. Look for the announcement and symbols above your Pokémon to discover which teams work.')]]
  }
  const panel = (id, body) => '<div data-panel-slot="' + id + '"' + (id === topic ? '' : ' hidden') + '><h2>' + topics[id] + '</h2>' + body + '</div>'
  const movesPanel = '<p class="meta">' +
    l('Los Pokémon aprenden movimientos al subir de nivel o al desbloquearlos con una TM desde su ficha. La potencia base se combina con las estadísticas, los tipos y los efectos del combate.',
      'Pokémon learn moves by levelling up or unlocking them with a TM on their profile. Base power combines with stats, types and active battle effects.') +
    '</p><form class="wiki-filters" method="get" action="/wiki/movimientos">' + context +
    '<label>' + l('Buscar movimiento', 'Search moves') + '<input type="search" name="q" maxlength="80" value="' + escape(query) + '"></label>' +
    '<label>' + l('Alcance', 'Range') + '<select name="alcance">' + options(rangeLabels, reachClass) + '</select></label>' +
    '<button>' + l('Filtrar', 'Filter') + '</button></form><div class="wiki-grid" data-type-selector data-wiki-categories data-portal-page="8">' + cards.join('') + '</div>'
  const introduction = '<p>' + l(
    'Stream Companions es un juego de colección y combate entre viewers. Disfruta tu directo favorito mientras aparecen Pokémon salvajes para capturar. Completa tu Pokédex, entrena a tus favoritos y arma un equipo para combatir con otros viewers o enfrentarte a jefes en incursiones.',
    'Stream Companions is a collection and battle game for stream viewers. Enjoy your favourite stream while wild Pokémon appear for you to catch. Fill your Pokédex, train your favourites, and build a team to battle other viewers or take on raid bosses.') + '</p><p>' + l(
    'Para empezar, escribe <code>!poke join</code> en el chat de un streamer que use la app. Después puedes jugar desde el chat o abrir la sección Jugar en web de su comunidad.',
    'To get started, type <code>!poke join</code> in the chat of a streamer using the app. Then play from chat or open the community’s Play on the web tab.') + '</p>'
  const companion = '<p>' + l(
    'Mientras tu compañero esté invocado, gana experiencia con el tiempo y recibes Pokédólares por cada minuto que permanece activo. También puede encontrar objetos en el suelo. Si encuentra un objeto equipable que ya tienes, recibes dinero extra.',
    'While your companion is summoned, it gains experience over time and you earn Pokédollars for every minute it stays active. It can also find items on the ground. If it finds a held item you already own, you earn extra money.') + '</p><p>' + l(
    'Algunos Pokémon tienen la habilidad <strong>Recogida</strong>. Con esta habilidad activa, tu compañero tiene más probabilidades de encontrar objetos mientras está invocado y, con ello, más oportunidades de conseguir dinero extra. Es una buena forma de acumular objetos y Pokédólares mientras disfrutas del directo.',
    'Some Pokémon have the <strong>Pickup</strong> ability. With this ability active, your summoned companion is more likely to find items, giving you more chances to earn extra money. It’s a good way to collect items and Pokédollars while you enjoy the stream.') + '</p>'
  return prefix + panel('intro', introduction) + (trainer?panel('gyms',gymGuide(language==='en'))+panel('trainer',trainerBasics(language==='en')):'') + panel('companion', companion) + panel('moves', movesPanel) + Object.entries(guide).map(([id, lessons]) =>
    panel(id, '<div class="wiki-grid">' + lessons.map(([title, body]) =>
      '<article class="wiki-move portal-card"><h3>' + title + '</h3><p>' + body + '</p></article>').join('') + '</div>')).join('') + '</section>'
}
