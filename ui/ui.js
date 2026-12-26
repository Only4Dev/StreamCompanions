import { botCopy } from './bot-copy.js'
import { liveLocalSettings } from './live-local-settings.js'
import { companionStripHeight, companionWidth, level, showScene } from './sprites.js?v=1.2.7'
import { captureCategories } from '/ui/capture-rates.js'
import { shopIconUrl, shopItems } from '/ui/shop.js'
import { itemEffect } from '/ui/held-items.js'
import { rawMegaStoneInfo } from '/ui/megas.js'
import { aboutCopy } from '/ui/about.js'
import { regionalSpecies } from '/ui/regional-species.js'
import { watchLocalState } from '/ui/local-state.js'

const $ = id => document.getElementById(id)
const panel = location.pathname === '/'
const botActions = Object.keys(botCopy.es).filter(action =>
  !['noEncounter', 'noBalls', 'invalidBall', 'alreadyCaught', 'escaped'].includes(action))
const labels = {
  es: { duplicateMode: 'Capturas repetidas', duplicateXpPercent: 'XP del siguiente nivel (%)', duplicateOff: 'Desactivado', duplicateReward: 'Captura repetida. El compañero subió un nivel.', config: 'Configuración', interval: 'Intervalo (min)', duration: 'Duración (min)', catchGraceSeconds: 'Compensar delay (s)', invalidBall: 'Tipo de bola desconocido', shiny: 'Shiny (1 entre)', nameLimit: 'Ocultar nombres sobre', visibleLimit: 'Máx. en pantalla', spriteScale: 'Tamaño de sprites', testSummon: 'Probar invocación', clearPreview: 'Quitar prueba', save: 'Guardar', preview: 'Vista previa', spawn: 'Aparición manual', viewer: 'Probar como viewer', send: 'Enviar', next: 'Próximo evento', joined: 'Registro listo. Recibiste 5 Poké Balls.', caught: 'Captura exitosa', escaped: 'Se escapó', summoned: 'Compañero invocado', removed: 'Compañero retirado', alreadyJoined: 'Ya estás registrado', alreadyCaught: 'Ya tienes esta captura', joinFirst: 'Escribe !poke join', noBalls: 'Sin bolas de ese tipo', noEncounter: 'Sin encuentro activo', missingCreature: 'No tienes esa variante' },
  en: { duplicateMode: 'Repeat catches', duplicateXpPercent: 'XP toward next level (%)', duplicateOff: 'Off', duplicateReward: 'Repeat catch. The companion gained one level.', config: 'Settings', interval: 'Interval (min)', duration: 'Duration (min)', catchGraceSeconds: 'Stream delay grace (s)', invalidBall: 'Unknown ball type', shiny: 'Shiny (1 in)', nameLimit: 'Hide names above', visibleLimit: 'Max on screen', spriteScale: 'Sprite size', testSummon: 'Test summon', clearPreview: 'Clear preview', save: 'Save', preview: 'Preview', spawn: 'Spawn manually', viewer: 'Test as viewer', send: 'Send', next: 'Next event', joined: 'Joined. You received 5 Poké Balls.', caught: 'Caught', escaped: 'Escaped', summoned: 'Companion summoned', removed: 'Companion removed', alreadyJoined: 'Already joined', alreadyCaught: 'Already caught', joinFirst: 'Type !poke join', noBalls: 'No balls of that type', noEncounter: 'No active encounter', missingCreature: 'You do not own that variant' }
}
Object.assign(labels.es, {
  language: 'Idioma', gameTab: 'Juego', previewTab: 'Pruebas', botTab: 'Bot', connectionsTab: 'Conexiones',
  linkKick: 'Vincular Kick en el portal', connectTwitch: 'Conectar Twitch', twitchReady: 'Chat conectado', twitchDisconnected: 'Chat sin conectar',
  connectKick: 'Conectar Kick', kickStatus: 'Chat sin conectar', kickPairing: 'Termina la autorización que ya tienes abierta.', kickAuthorize: 'Autoriza el canal en Kick y vuelve a la app.',
  mode: 'Modo', demoMode: 'Demo local', clientId: 'Client ID de Twitch', webUrl: 'URL del portal',
  advanced: 'Configuración avanzada', clientHint: 'Identificador público de la aplicación de Twitch. El valor incluido funciona para iniciar sesión con tu cuenta.', resetReply: 'Restaurar',
  botHelp: 'Los mensajes predeterminados siguen el idioma de la app. Tus ediciones se mantienen al cambiarlo. Para enviar ambos idiomas, escribe las dos frases en un mismo campo, separadas por «|». Un campo vacío desactiva el mensaje. Conserva {url} en !web y usa {min} y {unidad} en los avisos.',
  saved: 'Cambios guardados.', invalidSetup: 'Revisa el Client ID o la URL HTTPS.', restarting: 'Reiniciando la conexión.',
  invalidBot: 'Revisa los textos. La respuesta de !web debe incluir {url}.', unavailable: 'No se pudieron guardar los cambios.',
  action: 'Acción', defaults: 'Respuesta predeterminada', edit: 'Respuesta personalizada',
  noticeAction: 'Aviso (10, 5 y 1 minuto)', followAction: 'Falta seguir al canal', joinFirstAction: 'Viewer sin registrar',
  noEncounterAction: 'Sin encuentro', noBallsAction: 'Sin bolas', invalidBallAction: 'Bola inválida',
  alreadyCaughtAction: 'Captura no disponible', escapedAction: 'El Pokémon escapó', webAction: 'Comando !web',
  automaticEvolutionAction: 'Evoluciones automáticas', catchSuccessAction: 'Captura exitosa en chat',
  summonOtherChannelAction: 'Compañero activo en otro chat',
  invalidSettings: 'Revisa los valores de la configuración.', creature: 'Criatura', command: 'Comando o mensaje', encounter: 'Encuentro', companions: 'Compañeros'
})
Object.assign(labels.en, {
  language: 'Language', gameTab: 'Game', previewTab: 'Testing', botTab: 'Bot', connectionsTab: 'Connections',
  linkKick: 'Link Kick in the portal', connectTwitch: 'Connect Twitch', twitchReady: 'Chat connected', twitchDisconnected: 'Chat not connected',
  connectKick: 'Connect Kick', kickStatus: 'Chat not connected', kickPairing: 'Finish the authorization you have already started.', kickAuthorize: 'Authorize your channel in Kick, then return to the app.',
  mode: 'Mode', demoMode: 'Local demo', clientId: 'Twitch Client ID', webUrl: 'Portal URL',
  advanced: 'Advanced settings', clientHint: 'Public identifier for the Twitch application. Use the included value to sign in with your account.', resetReply: 'Reset',
  botHelp: 'Default messages follow the app language. Your edits stay as written. To send both languages, enter both phrases in the same field, separated by “|”. Leave a field empty to disable it. Keep {url} in !web and use {min} and {unidad} in countdowns.',
  saved: 'Changes saved.', invalidSetup: 'Check the Client ID or HTTPS URL.', restarting: 'Reconnecting the app.',
  invalidBot: 'Check the messages. The !web reply must include {url}.', unavailable: 'Could not save the changes.',
  action: 'Action', defaults: 'Default reply', edit: 'Custom reply',
  noticeAction: 'Countdown (10, 5 and 1 minute)', followAction: 'Must follow the channel', joinFirstAction: 'Viewer not registered',
  noEncounterAction: 'No encounter', noBallsAction: 'Out of balls', invalidBallAction: 'Invalid ball',
  alreadyCaughtAction: 'Catch unavailable', escapedAction: 'Pokémon escaped', webAction: '!web command',
  automaticEvolutionAction: 'Automatic evolutions', catchSuccessAction: 'Successful catch in chat',
  summonOtherChannelAction: 'Companion active in another chat',
  invalidSettings: 'Check the settings values.', creature: 'Creature', command: 'Command or message', encounter: 'Encounter', companions: 'Companions'
})

Object.assign(labels.es, { obsTitle: 'Fuentes de navegador para OBS', obsHelp: 'Añade una fuente de navegador por cada enlace. Para compañeros usa 1920 × 550.',
  obsEncounter: 'Encuentros salvajes', obsKnockouts: 'Registro de bajas', obsFateWheel: 'Ruleta del Destino', obsKnockoutScale: 'Tamaño del registro', obsKnockoutPreview: 'Abrir vista previa', obsPreviewTeam: 'Batalla por equipos', obsPreviewRaid: 'Incursión Dynamax', obsKnockoutHelp: 'Copia el enlace y usa al menos estas dimensiones en OBS:', obsCompanions: 'Compañeros invocados', obsCopy: 'Copiar enlace', obsCopied: 'Enlace copiado.', obsCopyError: 'Selecciona el enlace y cópialo manualmente.' })
Object.assign(labels.en, { obsTitle: 'OBS browser sources', obsHelp: 'Add one browser source per link. Set the companions source to 1920 × 550.',
  obsEncounter: 'Wild encounters', obsKnockouts: 'Knockout feed', obsFateWheel: 'Wheel of Fate', obsKnockoutScale: 'Feed size', obsKnockoutPreview: 'Open preview', obsPreviewTeam: 'Team battle', obsPreviewRaid: 'Dynamax raid', obsKnockoutHelp: 'Copy the link and use at least these dimensions in OBS:', obsCompanions: 'Summoned companions', obsCopy: 'Copy link', obsCopied: 'Link copied.', obsCopyError: 'Select the link and copy it manually.' })

Object.assign(labels.es, { obsDimensions: 'Dimensiones en OBS (ancho × alto)', fatePreviewResult: 'Resultado de prueba',
  fateEgg: 'Huevo para todos', fateShiny: 'Próxima aparición shiny', fateLevels: '−20 niveles a todos', fateMoney: '50 000 Pokédólares para todos',
  fatePreviewHelp: 'Reproduce la fuente de OBS con el resultado elegido. La prueba no afecta a la partida.' })
Object.assign(labels.en, { obsDimensions: 'OBS dimensions (width × height)', fatePreviewResult: 'Preview outcome',
  fateEgg: 'Egg for everyone', fateShiny: 'Next encounter is shiny', fateLevels: '−20 levels for everyone', fateMoney: '50,000 Pokédollars for everyone',
  fatePreviewHelp: 'Play the OBS source with the selected outcome. The preview does not affect the game.' })
Object.assign(labels.es, { summonMoneyPerMinute: 'Pokédólares por minuto invocado', summonXpPerSecond: 'XP por segundo invocado', battleXpPercentPerWin: 'XP del siguiente nivel por victoria (%)' })
Object.assign(labels.en, { summonMoneyPerMinute: 'Pokédollars per summon minute', summonXpPerSecond: 'Summon XP per second', battleXpPercentPerWin: 'XP toward the next level per win (%)' })
Object.assign(labels.es, { battleEveryEncounters: 'Salvajes por batalla (0 = manual)', startBattle: 'Iniciar batalla', battleNeedsPlayers: 'Necesitas dos compañeros activos.', battleUnavailable: 'Inicia el juego y espera a que termine la batalla anterior.', battleStarted: 'Batalla programada. Se esperará a que termine cualquier encuentro activo.' })
Object.assign(labels.en, { battleEveryEncounters: 'Wild encounters per battle (0 = manual)', startBattle: 'Start battle', battleNeedsPlayers: 'At least two companions must be active.', battleUnavailable: 'Start the game and wait for the current battle to finish.', battleStarted: 'Battle queued. Any active encounter will finish first.' })
labels.es.raidEveryRoyales = 'Royales por incursión (0 = manual)'
labels.en.raidEveryRoyales = 'Royales per raid (0 = manual)'

Object.assign(labels.es, { battleEnabled: 'Batallas automáticas', battleOff: 'Deshabilitadas', battleOn: 'Habilitadas', battleHpMultiplier: 'Multiplicador de PS', battleMoneyPerWin: 'Pokédólares por victoria', battleUnavailable: 'Habilita las batallas, inicia el juego y espera a que termine la ronda anterior.' })
Object.assign(labels.en, { battleEnabled: 'Automatic battles', battleOff: 'Disabled', battleOn: 'Enabled', battleHpMultiplier: 'HP multiplier', battleMoneyPerWin: 'Pokédollars per win', battleUnavailable: 'Enable battles, start the game, and wait for the previous round to finish.' })
Object.assign(labels.es, { teamBattleFormat: 'Formato de batalla', formatRoyale: 'Royale', formatDuels: 'Duelos 4v4 · el ganador sigue' })
Object.assign(labels.en, { teamBattleFormat: 'Battle format', formatRoyale: 'Royale', formatDuels: '4v4 duels · winner stays' })
labels.es.raidBossOpacity = 'Opacidad del jefe (%)'
labels.en.raidBossOpacity = 'Boss opacity (%)'
Object.assign(labels.es, { raidDamageMultiplier: 'Daño del jefe (×)', raidBossBaseHpMultiplier: 'PS base del jefe (×)', raidHpPerViewer: 'PS por viewer adicional (×)' })
Object.assign(labels.en, { raidDamageMultiplier: 'Boss damage (×)', raidBossBaseHpMultiplier: 'Boss base HP (×)', raidHpPerViewer: 'HP per additional viewer (×)' })
labels.es.ultimateChargePercent = 'Velocidad de carga de la ulti (%)'
labels.en.ultimateChargePercent = 'Ultimate charge rate (%)'

Object.assign(labels.es, { queueLegendary: 'Programar próxima aparición especial', queuedLegendary: 'Próxima aparición especial', demoMaster: 'Dar Master Ball de prueba', candyUsed: 'Caramelo usado. El Pokémon subió un nivel.', noCandy: 'No tienes Caramelos Raros.', candyMaxLevel: 'Ese Pokémon alcanzó el nivel máximo.' })
Object.assign(labels.en, { queueLegendary: 'Queue next special encounter', queuedLegendary: 'Next special encounter', demoMaster: 'Give test Master Ball', candyUsed: 'Candy used. The Pokémon gained a level.', noCandy: 'You have no Rare Candies.', candyMaxLevel: 'That Pokémon is already at the level cap.' })

Object.assign(labels.es, { botAnnounceInChat: 'Mostrar avisos automáticos en el chat', botCaptureInChat: 'Mostrar capturas en el chat', botActionInChat: 'Mostrar respuestas a acciones en el chat', botAnnouncementHelp: 'Los avisos siguen apareciendo en En directo del portal.' })
Object.assign(labels.en, { botAnnounceInChat: 'Show automatic announcements in chat', botCaptureInChat: 'Show catches in chat', botActionInChat: 'Show action replies in chat', botAnnouncementHelp: 'Announcements still appear in the portal’s Live tab.' })
Object.assign(labels.es, { captureTab: 'Captura', captureDifficulty: 'Dificultad', captureGreatBall: 'Super Ball',
  captureHelp: 'Ajusta los porcentajes por lanzamiento para tu comunidad. La Master Ball mantiene el 100 %.',
  captureDefaults: 'Cargar valores iniciales', captureSaved: 'Porcentajes guardados.' })
Object.assign(labels.en, { captureTab: 'Capture', captureDifficulty: 'Difficulty', captureGreatBall: 'Great Ball',
  captureHelp: 'Set the percentage per throw for your community. The Master Ball always catches.',
  captureDefaults: 'Load defaults', captureSaved: 'Capture rates saved.' })
Object.assign(labels.es, { luckyBallSkin: 'Skin de Lucky Ball en la web', luckyBallCyan: 'Dragón celeste', luckyBallClassic: 'Clásica dorada', shopTab: 'Tienda', shopPricesHelp: 'Edita los precios en Pokédólares. Se publican en la siguiente conexión de la tienda con el juego activo.', publishShopPrices: 'Guardar y publicar precios', shopPricesSaved: 'Precios guardados. Se publicarán en la próxima sincronización de la tienda.' })
Object.assign(labels.en, { luckyBallSkin: 'Web Lucky Ball skin', luckyBallCyan: 'Cyan Dragon', luckyBallClassic: 'Golden Classic', shopTab: 'Shop', shopPricesHelp: 'Edit prices in Pokédollars. They go live on the next shop sync while the game is running.', publishShopPrices: 'Save and publish prices', shopPricesSaved: 'Prices saved. They will go live on the next shop sync.' })
labels.es.raidTmChance = 'Fragmento de TM ancestral por jugador (%)'
labels.en.raidTmChance = 'Ancestral TM Fragment per player (%)'

Object.assign(labels.es, { homeTab: 'Inicio', sourcesTab: 'Fuentes', next: 'Próximo evento', wildCount: 'Encuentros de esta sesión', caughtCount: 'Capturas de esta sesión',
  encounterSettings: 'Encuentros salvajes', companionSettings: 'Compañeros en pantalla', battleSettings: 'Batallas por equipos', teamBattleHelp: 'Cada viewer participa con su equipo guardado. Con el equipo vacío entra su Pokémon invocado.', raidHelp: 'Inicia una incursión con uno o más compañeros invocados o lanza una prueba sin premios. Ambas se ven en la fuente Compañeros de OBS o Streamlabs.', startRaidNow: 'Invocar jefe', raidDifficulty: 'Dificultad del jefe', raidDifficultyAny: 'Cualquiera', raidDifficultyEasy: 'Fácil', raidDifficultyHard: 'Difícil', raidNoBoss: 'No hay jefes disponibles en esa dificultad.', duelNeedsTeams: 'Se necesitan dos viewers invocados con cuatro Pokémon guardados en su equipo.', interval: 'Cada cuántos minutos aparece un salvaje', duration: 'Minutos para capturar', catchGraceSeconds: 'Margen por retraso (s)',
  eventsTab: 'Eventos', dataTab: 'Data Config', liveEvents: 'Controles en directo', startBattleNow: 'Iniciar batalla ahora', saveEvents: 'Guardar programación y premios', wildEnabled: 'Apariciones automáticas', raidEnabled: 'Incursiones automáticas', dataHelp: 'Descarga una plantilla, edítala y cárgala para aplicar los cambios en esta app.', balanceLab: 'Pruebas y balance', forceRaid: 'Probar jefe en la fuente', forceTeam: 'Probar equipos en la fuente', simulationRounds: 'Simulaciones', runSimulation: 'Simular y descargar informe', raidSizePercent: 'Tamaño del jefe (%)', raidTitle: 'Jefes Dinamax', raidDuration: 'Furia desde (s)', raidCatch: 'Permitir capturar al jefe vencido', teamBattles: 'Activar equipos de tres en batalla', raidRewards: 'Drops por vencer al jefe', raidDropsHelp: 'Premios base para dificultad Normal. Fácil da la mitad y Difícil el doble. La Mega Piedra en bruto se sortea aparte por viewer: 10%, 20% y 50% según la dificultad.', speciesRules: 'Reglas por Pokémon', importRules: 'Cargar JSON', showPokemonName: 'Mostrar nombre del Pokémon', ornamentsTab: 'Ornamentos', showOrnaments: 'Mostrar ornamentos en las fuentes', showScenes: 'Mostrar escenas de fondo en las fuentes', showViewerName: 'Mostrar nombre del viewer', nameLimit: 'Ocultar nombres a partir de', visibleLimit: 'Compañeros visibles', battleEveryEncounters: 'Encuentros entre batallas', previewEncounter: 'Probar encuentro salvaje', previewLocal: 'Simular en la app', spawn: 'Lanzar en directo',
  obsTitle: 'Fuentes de navegador', obsHelp: 'Copia cada enlace a una fuente de navegador en OBS, Streamlabs o tu programa de directo. Usa 1920 × 550 para compañeros y batallas. Redimensiona la fuente en la escena desde una esquina para mantener la proporción.',
  connectionHelp: 'Conecta Twitch o Kick para crear tu comunidad. Si conectas el otro canal desde esta app, se añade a la misma comunidad.', connected: 'Conectado', disconnected: 'Desconectado', editBotReplies: 'Personalizar respuestas del chat' })
Object.assign(labels.en, { homeTab: 'Home', sourcesTab: 'Sources', next: 'Next event', wildCount: 'Encounters this session', caughtCount: 'Catches this session',
  encounterSettings: 'Wild encounters', companionSettings: 'On-screen companions', battleSettings: 'Battles', teamBattleHelp: 'Each viewer fights with their saved team. An empty team uses their summoned Pokémon.', raidHelp: 'Start a raid with one or more summoned companions or run a test without rewards. Both appear in the Companions source in OBS or Streamlabs.', startRaidNow: 'Summon boss', raidDifficulty: 'Boss difficulty', raidDifficultyAny: 'Any', raidDifficultyEasy: 'Easy', raidDifficultyHard: 'Hard', raidNoBoss: 'No bosses are available at that difficulty.', duelNeedsTeams: 'Two summoned viewers need four Pokémon in their saved teams.', interval: 'Minutes between wild encounters', duration: 'Minutes to catch', catchGraceSeconds: 'Stream delay grace (s)',
  eventsTab: 'Events', dataTab: 'Data Config', liveEvents: 'Live controls', startBattleNow: 'Start battle now', saveEvents: 'Save scheduling and rewards', wildEnabled: 'Automatic wild encounters', raidEnabled: 'Automatic raids', dataHelp: 'Download a template, edit it, and load it to apply the changes in this app.', balanceLab: 'Testing and balance', forceRaid: 'Force a test raid', forceTeam: 'Force a team test', simulationRounds: 'Simulations', runSimulation: 'Simulate and download report', raidSizePercent: 'Boss size (%)', raidTitle: 'Dynamax bosses', raidDuration: 'Enrage starts after (sec)', raidCatch: 'Open a catch after defeating a boss', teamBattles: 'Enable three-slot battle teams', raidRewards: 'Rewards for defeating a boss', raidDropsHelp: 'Base rewards are for Normal. Easy gives half and Hard gives double. Raw Mega Stone rolls separately per viewer at 10%, 20%, and 50% by difficulty.', speciesRules: 'Rules by Pokémon', importRules: 'Load JSON', showPokemonName: 'Show Pokémon name', ornamentsTab: 'Ornaments', showOrnaments: 'Show ornaments in sources', showScenes: 'Show background scenes in sources', showViewerName: 'Show viewer name', nameLimit: 'Hide names above this count', visibleLimit: 'Visible companions', battleEveryEncounters: 'Encounters between battles', previewEncounter: 'Wild encounter preview', previewLocal: 'Simulate in app', spawn: 'Spawn on stream',
  obsTitle: 'Browser sources', obsHelp: 'Copy each link into a browser source in OBS, Streamlabs, or your streaming software. Set the companion and battle source to 1920 × 550. Resize it from a corner in your scene to keep its proportions.',
  connectionHelp: 'Connect Twitch or Kick to create your community. Connecting the other channel from this app adds it to that same community.', connected: 'Connected', disconnected: 'Disconnected', editBotReplies: 'Customize chat replies' })

const tips = {
  encounterSettings: ['Controla cuándo aparecen salvajes y cuánto duran.', 'Controls when wild Pokémon appear and how long they stay.'],
  companionSettings: ['Ajusta la escala, las etiquetas y la XP de las invocaciones.', 'Adjusts summon size, labels, and XP.'],
  battleSettings: ['Las batallas usan la misma fuente que las invocaciones.', 'Battles use the same source as summoned companions.'],
  interval: ['Tiempo entre apariciones automáticas. Mínimo 10 minutos.', 'Time between automatic wild spawns. Minimum 10 minutes.'],
  duration: ['Tiempo visible para intentar capturar un salvaje normal.', 'How long a normal wild encounter is visible for catches.'],
  legendaryChancePercent: ['Probabilidad por aparición automática. 0 desactiva las apariciones ultrarraras aleatorias.', 'Chance per automatic encounter. Set to 0 to disable random ultra-rare encounters.'],
  catchGraceSeconds: ['Segundos extra para capturar después de que desaparece el retrato.', 'Extra seconds to catch after the portrait disappears.'],
  shiny: ['1 entre este número de apariciones, si existe variante shiny.', 'One in this many encounters, when a shiny variant exists.'],
  duplicateMode: ['Premio si el viewer vuelve a capturar una variante que ya tiene.', 'Reward for catching a variant the viewer already owns.'],
  duplicateXpPercent: ['Solo en modo XP. Porcentaje de lo que cuesta subir un nivel.', 'XP mode only. Percentage of the XP needed for one level.'],
  spriteScale: ['Escala general de los compañeros en la fuente.', 'Overall companion size in the browser source.'],
  nameLimit: ['Oculta las etiquetas cuando hay más compañeros que este número.', 'Hides name labels when more companions are on screen than this number.'],
  visibleLimit: ['Máximo a la vez. Tienen prioridad las invocaciones recientes.', 'Maximum at once. Most recent summons appear first.'],
  summonMoneyPerMinute: ["Pokédólares por cada minuto con un compañero invocado.", "Pokédollars per minute with a summoned companion."],
  summonXpPerSecond: ['XP por segundo de invocación activa.', 'XP per second while summoned and active.'],
  battleXpPercentPerWin: ['El ganador recibe este porcentaje del tramo al siguiente nivel. 0 desactiva la XP de victoria.', 'The winner receives this percentage of the XP needed for their next level. Set to 0 to disable.'],
  battleEveryEncounters: ['Intenta iniciar tras este número de encuentros si hay dos compañeros. Usa 0 para inicio manual.', 'Tries to start after this many encounters with two companions. Use 0 for manual only.'],
  battleEnabled: ['Programa batallas según el número de encuentros indicado.', 'Schedules battles based on the configured encounter count.'],
  battleMoneyPerWin: ['Premio para el ganador al cerrar la batalla. 0 desactiva el premio.', 'Paid to the winner when the battle ends. Set to 0 to disable.'],
  battleHpMultiplier: ['Multiplica los PS iniciales en batallas por equipos.', 'Multiplies starting HP in team battles.'],
  ultimateChargePercent: ['100% es la velocidad normal. Ajusta la carga por tiempo, por golpear y por recibir daño en los próximos combates.', '100% is the standard rate. Scales passive, outgoing hit and incoming damage charge in future battles.'],
  gameToggle: ['Inicia o termina la partida. Al detenerla se guarda el progreso.', 'Starts or ends the game. Stopping saves progress.'],
  previewLocal: ['Solo aparece en este panel. No modifica el directo ni el progreso.', 'Only shown in this panel. Does not affect the stream or progress.'],
  obsTitle: ['Encuentros muestra el retrato y el reloj. Compañeros también muestra las batallas.', 'Encounters shows the portrait and timer. Companions also shows battles.'],
  connectionsTab: ['En verde cuando la app tiene acceso al chat del canal vinculado.', 'Green when the app has a live chat connection to the linked channel.'],
  botTab: ['Puedes editar las respuestas sin cambiar los comandos del chat.', 'Edit bot replies without changing chat commands.'],
  shopTab: ['Cada comunidad tiene su propio precio y saldo.', 'Prices and balances are separate for each community.']
}

Object.assign(labels.es, { pauseToEditRules: 'Detén el juego para editar. Los cambios se sincronizan al iniciar.', backupCommunity: 'Respaldar comunidad', exportAnalytics: 'Exportar analíticas', totalEncounters: 'Encuentros históricos', totalCaptures: 'Capturas históricas', clearStatistics: 'Borrar estadísticas',
  confirmStatistics: '¿Poner a cero los contadores de Inicio? Tus Pokémon y el progreso de los viewers se conservan.', statisticsCleared: 'Estadísticas borradas.' })
Object.assign(labels.en, { pauseToEditRules: 'Stop the game to edit. Changes sync when you start.', backupCommunity: 'Back up community', exportAnalytics: 'Export analytics', totalEncounters: 'All-time encounters', totalCaptures: 'All-time catches', clearStatistics: 'Clear statistics',
  confirmStatistics: 'Reset the Home counters? Your Pokémon and viewer progress will be kept.', statisticsCleared: 'Statistics cleared.' })

labels.es.openPortal = 'Abrir portal web'
labels.en.openPortal = 'Open web portal'

Object.assign(labels.es, { legendaryChancePercent: 'Aparición ultrarrara (%)', resetCancel: 'Cancelar', resetCommunity: 'Borrar progreso de la comunidad', resetPrompt: 'Esto borra los registros y el progreso de todos los viewers de esta comunidad. Escribe RESET para confirmar.', resetDone: 'Progreso borrado. Los viewers deben registrarse de nuevo.', resetPending: 'Borrado pendiente. La app volverá a intentarlo.', summonSourcePreview: 'Vista previa de invocaciones (fuente)', battleSourcePreview: 'Vista previa de batalla (fuente)', activityTab: 'Registro', liveChatTab: 'Chat', liveChatHelp: 'Mensajes recientes de los chats conectados.', copyBotMod: 'Copiar comando de moderador', botModCopied: 'Comando copiado. Pégalo en el chat de tu canal de Twitch.', botAccountHelp: 'Twitch: copia el comando, pégalo en el chat de tu canal y pulsa Probar Twitch.' })
Object.assign(labels.en, { legendaryChancePercent: 'Ultra-rare encounter chance (%)', resetCancel: 'Cancel', resetCommunity: 'Reset community progress', resetPrompt: 'This deletes all viewer registrations and progress for this community. Type RESET to confirm.', resetDone: 'Progress deleted. Viewers must join again.', resetPending: 'Reset pending. The app will retry.', summonSourcePreview: 'Summon preview (source)', battleSourcePreview: 'Battle preview (source)', activityTab: 'Log', liveChatTab: 'Chat', liveChatHelp: 'Recent messages from connected chats.', copyBotMod: 'Copy moderator command', botModCopied: 'Command copied. Paste it in your Twitch channel chat.', botAccountHelp: 'Twitch: copy the command, run it in your channel chat, and click Test Twitch.' })

Object.assign(labels.es, { connectTikTok: 'Conectar TikTok', obsTikTok: 'Avisos de TikTok · Beta', tiktokOffline: 'Esperando conexión al LIVE', tiktokUnavailable: 'TikTok Beta aún no está habilitado en el portal.', tiktokAuthorize: 'Autoriza tu cuenta en TikTok y vuelve a la app.' })
Object.assign(labels.en, { connectTikTok: 'Connect TikTok', obsTikTok: 'TikTok notices · Beta', tiktokOffline: 'Waiting for the LIVE connection', tiktokUnavailable: 'TikTok Beta is currently unavailable on the portal.', tiktokAuthorize: 'Authorize your TikTok account, then return to the app.' })
Object.assign(labels.es, { kickBotHelp: 'Conecta tu canal y pulsa Probar Kick. Si el chat restringe quién puede escribir, puedes añadir el bot como moderador.', testTwitchBot: 'Probar Twitch', testKickBot: 'Probar Kick', botTestOffline: 'El canal no está conectado.', botTestFailed: 'El bot no pudo enviar. Revisa su vinculación y permisos.', botTestChannel: 'Mensaje enviado desde la cuenta del canal.', botTestBot: 'Mensaje enviado desde el bot.' })
Object.assign(labels.en, { kickBotHelp: 'Connect your channel and click Test Kick. If your chat restricts who can post, you can add the bot as a moderator.', testTwitchBot: 'Test Twitch', testKickBot: 'Test Kick', botTestOffline: 'The channel is not connected.', botTestFailed: 'The bot could not send. Check its connection and permissions.', botTestChannel: 'Message sent from the channel account.', botTestBot: 'Message sent from the bot.' })
Object.assign(labels.es, { kickPermission: 'Kick rechazó el permiso del bot. Confirma que tu chat permite escribir a @streamcompanionsbot y prueba de nuevo.', kickRateLimited: 'Kick limitó los envíos. Espera un momento y vuelve a probar.', kickRejected: 'Kick rechazó el mensaje. Revisa las restricciones de tu chat y prueba de nuevo.', kickSameAccount: 'Conecta tu canal de streamer. @streamcompanionsbot es el remitente.', kickUnavailable: 'El bot compartido de Kick aún no está disponible.' })
Object.assign(labels.en, { kickPermission: 'Kick denied the bot permission. Check that @streamcompanionsbot can post in your chat and try again.', kickRateLimited: 'Kick rate-limited the message. Wait a moment and try again.', kickRejected: 'Kick rejected the message. Check your chat restrictions and try again.', kickSameAccount: 'Connect your streamer channel. @streamcompanionsbot is the sender.', kickUnavailable: 'The shared Kick bot is currently unavailable.' })
let botTestPlatform
const settingsPanes = new Set(['connections', 'events', 'game', 'ornaments', 'capture', 'shop', 'bot', 'data'])
let configPane = 'connections', configSection = 'wild'
Object.assign(labels.es, { aboutTab: 'Acerca de', wildChoice: 'Pokémon salvaje', wildRandom: 'Aleatorio', forceWild: 'Invocar salvaje', forceRoyale: 'Iniciar royale', forceDuel: 'Iniciar duelos 4v4', cycleSettings: 'Reglas de eventos', cycleHelp: 'Salvajes → batalla → incursión. Usa 0 para desactivar el paso automático.', wheelEnabled: 'Activar ruleta', wheelAdd: '+ Agregar resultado', wheelInvalid: 'Las probabilidades deben sumar 100 %.','openGameData': 'Abrir carpeta DATA', sourceTest: 'Probar', sourceTestBattle: 'Probar batalla', sourceTesting: 'Prueba visible en la fuente.', eventStarted: 'Evento iniciado.', eventUnavailable: 'Inicia el juego o espera a que termine el evento activo.', shopGroupballs: 'Poké Balls', shopGroupheld: 'Equipables', shopGroupeggs: 'Huevos', shopGroupkeys: 'Objetos', shopGroupmaterials: 'Materiales', wheelGive: 'Dar', wheelTake: 'Quitar', wheelMoney: 'Pokédólares', wheelCandy: 'Caramelos', wheelVitamins: 'Vitaminas', wheelTm: 'Disco TM', wheelAmount: 'Cantidad', wheelWeight: 'Probabilidad (%)', wheelRemove: 'Eliminar', wheelItem: 'Objeto', wheelAction: 'Acción' })
Object.assign(labels.en, { aboutTab: 'About', wildChoice: 'Wild Pokémon', wildRandom: 'Random', forceWild: 'Spawn wild Pokémon', forceRoyale: 'Start royale', forceDuel: 'Start 4v4 duels', cycleSettings: 'Event rules', cycleHelp: 'Wild encounters → battle → raid. Use 0 to disable an automatic step.', wheelEnabled: 'Enable wheel', wheelAdd: '+ Add outcome', wheelInvalid: 'Probabilities must add up to 100 %.', openGameData: 'Open DATA folder', sourceTest: 'Test', sourceTestBattle: 'Test battle', sourceTesting: 'Test is visible in the source.', eventStarted: 'Event started.', eventUnavailable: 'Start the game or wait for the active event to finish.', shopGroupballs: 'Poké Balls', shopGroupheld: 'Held items', shopGroupeggs: 'Eggs', shopGroupkeys: 'Items', shopGroupmaterials: 'Materials', wheelGive: 'Give', wheelTake: 'Take', wheelMoney: 'Pokédollars', wheelCandy: 'Rare Candy', wheelVitamins: 'Vitamins', wheelTm: 'TM Disk', wheelAmount: 'Quantity', wheelWeight: 'Probability (%)', wheelRemove: 'Remove', wheelItem: 'Item', wheelAction: 'Action' })

function readWheelRows() {
  return [...$('wheel-outcomes').children].map(row => ({
    action: row.querySelector('[data-wheel-action]').value, item: row.querySelector('[data-wheel-item]').value,
    amount: row.querySelector('[data-wheel-amount]').valueAsNumber, weight: row.querySelector('[data-wheel-weight]').valueAsNumber
  }))
}

function loadWheelRows(rows) {
  const root = $('wheel-outcomes')
  root.replaceChildren()
  const copy = labels[$('language').value]
  const materials = [['raw-mega-stone', rawMegaStoneInfo.names[Number($('language').value === 'en')]],
    ...Object.entries(shopItems).filter(([, item]) => item.material).map(([id, item]) => [id, item.names[Number($('language').value === 'en')]])]
  for (const spec of rows) {
    const row = document.createElement('div')
    row.className = 'wheel-row'
    const action = document.createElement('select')
    action.dataset.wheelAction = ''
    action.append(new Option(copy.wheelGive, 'give'), new Option(copy.wheelTake, 'take'))
    action.value = spec.action
    const item = document.createElement('select')
    item.dataset.wheelItem = ''
    const updateItems = value => {
      const choices = [['money', copy.wheelMoney], ['candy', copy.wheelCandy]]
      if (action.value === 'give') choices.push(['vitamins', copy.wheelVitamins], ['tm', copy.wheelTm], ...materials)
      item.replaceChildren(...choices.map(([id, text]) => new Option(text, id)))
      if (choices.some(([id]) => id === value)) item.value = value
    }
    updateItems(spec.item)
    action.onchange = () => updateItems(item.value)
    const number = (key, value, min, max, step) => {
      const input = document.createElement('input')
      input.setAttribute('data-wheel-' + key, '')
      Object.assign(input, { type: 'number', min, max, step, value: Number.isFinite(value) ? value : '', required: true })
      return input
    }
    for (const [key, field] of [['wheelAction', action], ['wheelItem', item], ['wheelAmount', number('amount', spec.amount, 1, 1000000, 1)], ['wheelWeight', number('weight', spec.weight, .01, 100, .01)]]) {
      const wrapper = document.createElement('label')
      const caption = document.createElement('span')
      caption.textContent = copy[key] + ' '
      caption.append(helpTip(tips[key][Number($('language').value === 'en')]))
      wrapper.append(caption, field)
      row.append(wrapper)
    }
    const remove = document.createElement('button')
    remove.type = 'button'
    remove.textContent = copy.wheelRemove
    remove.onclick = () => { row.remove(); updateWheelTotal() }
    row.append(remove)
    root.append(row)
  }
  root.oninput = updateWheelTotal
  updateWheelTotal()
}

function updateWheelTotal() {
  $('wheel-total').textContent = 'Σ ' + (readWheelRows().reduce((sum, row) => sum + Math.round((row.weight || 0) * 100), 0) / 100) + ' %'
}
Object.assign(labels.es, {
  "adminUser": "Usuario",
  "wildSound": "Sonido de salvajes",
  "shinySoundHelp": "El aviso suena cuando aparece un shiny.",
  "wheelHelp": "Cada fila define un resultado. La suma debe ser 100 % para activar la ruleta.",
  "wheelSoundHelp": "Sonido que se reproduce al iniciar la ruleta.",
  "challengeOfferedAction": "Reto enviado",
  "challengeAcceptedAction": "Reto aceptado",
  "challengeDeclinedAction": "Reto rechazado",
  "challengeExpiredAction": "Reto vencido",
  "challengeMissingAction": "Sin reto pendiente",
  "challengeBusyAction": "Otro evento activo",
  "challengeUsageAction": "Cómo retar",
  "challengeMinimumAction": "Apuesta mínima",
  "challengeTicketAction": "Sin ticket",
  "challengeNoFundsAction": "Saldo insuficiente",
  "challengeRosterAction": "Rival no disponible",
  "challengeInvalidTeamsAction": "Reto cancelado por equipo incompleto"
})
Object.assign(labels.en, {
  "adminUser": "User",
  "wildSound": "Wild encounter sound",
  "shinySoundHelp": "Plays when a shiny appears.",
  "wheelHelp": "Each row defines an outcome. The total must be 100% to enable the wheel.",
  "wheelSoundHelp": "Plays when the wheel starts.",
  "challengeOfferedAction": "Challenge offered",
  "challengeAcceptedAction": "Challenge accepted",
  "challengeDeclinedAction": "Challenge declined",
  "challengeExpiredAction": "Challenge expired",
  "challengeMissingAction": "No pending challenge",
  "challengeBusyAction": "Another event is active",
  "challengeUsageAction": "How to challenge",
  "challengeMinimumAction": "Minimum wager",
  "challengeTicketAction": "No challenge ticket",
  "challengeNoFundsAction": "Insufficient funds",
  "challengeRosterAction": "Opponent unavailable",
  "challengeInvalidTeamsAction": "Challenge canceled because the team is incomplete"
})
Object.assign(tips, {
  "wildEnabled": [
    "Programa encuentros aunque el streamer no los inicie manualmente.",
    "Schedules encounters without manual input."
  ],
  "wildSound": [
    "Ajusta el grito que se reproduce al aparecer un salvaje.",
    "Adjusts the cry played when a wild Pokémon appears."
  ],
  "encounterCryEnabled": [
    "Reproduce el grito del Pokémon salvaje al aparecer.",
    "Plays the wild Pokémon’s cry when it appears."
  ],
  "encounterCryVolume": [
    "Volumen del grito en el PC del streamer.",
    "Cry volume on the streamer’s PC."
  ],
  "shinyCue": [
    "Elige qué audio se reproduce al aparecer un shiny.",
    "Choose the audio played when a shiny appears."
  ],
  "wheelEnabled": [
    "Permite iniciar la ruleta y añade la ruleta al ciclo tras una incursión.",
    "Allows starting the wheel and adds it to the cycle after a raid."
  ],
  "fateSound": [
    "Elige un MP3 que suene al comenzar la ruleta.",
    "Choose an MP3 to play when the wheel starts."
  ],
  "raidDuration": [
    "Duración de cada ronda de la incursión, en segundos.",
    "Length of each raid round in seconds."
  ],
  "raidEnabled": [
    "Añade incursiones al ciclo automático.",
    "Adds raids to the automatic event cycle."
  ],
  "raidCatch": [
    "Abre una captura para los participantes elegibles al derrotar al jefe.",
    "Opens a catch for eligible participants after defeating the boss."
  ],
  "raidTmChance": [
    "Probabilidad del premio TM por participante.",
    "TM reward chance per participant."
  ],
  "raidSizePercent": [
    "Tamaño visual del jefe en la fuente.",
    "Visual boss size in the source."
  ],
  "raidBossOpacity": [
    "Visibilidad del sprite del jefe.",
    "Visibility of the boss sprite."
  ],
  "raidDamageMultiplier": [
    "Modifica el daño que causa el jefe.",
    "Scales the boss’s outgoing damage."
  ],
  "raidBossBaseHpMultiplier": [
    "Modifica los PS base del jefe.",
    "Scales the boss’s base HP."
  ],
  "raidHpPerViewer": [
    "Ajusta cómo aumentan los PS del jefe con más participantes.",
    "Adjusts how boss HP scales with participants."
  ],
  "showViewerName": [
    "Muestra la etiqueta del usuario sobre su compañero.",
    "Shows the user label above their companion."
  ],
  "showPokemonName": [
    "Muestra el nombre de la especie en pantalla.",
    "Shows the Pokémon’s species name on screen."
  ],
  "cycleSettings": [
    "Define cuándo el juego pasa de salvajes a batallas e incursiones.",
    "Controls when wild encounters progress to battles and raids."
  ],
  "adminUser": [
    "Selecciona quién recibe el objeto.",
    "Select who receives the item."
  ],
  "adminGrantType": [
    "Selecciona qué clase de objeto entregar.",
    "Select the type of item to grant."
  ],
  "adminAmount": [
    "Cantidad de objetos a entregar al usuario.",
    "Number of items to grant to the user."
  ],
  "adminItem": [
    "Elige el objeto específico de la categoría.",
    "Choose the specific item from the category."
  ]
})
function showPane(name, section) {
  if (name === 'data' && !state?.battleLab) return
  const isConfig = name === 'config' || settingsPanes.has(name)
  if (settingsPanes.has(name)) configPane = name
  if (section) configSection = section
  const active = isConfig ? configPane : name
  $('config-layout').hidden = !isConfig
  for (const pane of document.querySelectorAll('[data-pane]')) {
    if (settingsPanes.has(pane.dataset.pane) && pane.parentElement !== $('config-content')) $('config-content').append(pane)
    pane.hidden = pane.dataset.pane !== active
  }
  for (const node of document.querySelectorAll('[data-event-section]')) node.hidden = node.dataset.eventSection !== configSection
  for (const button of document.querySelectorAll('#panel-navigation [data-view]')) button.setAttribute('aria-pressed', String(button.dataset.view === (isConfig ? 'config' : name)))
  for (const button of document.querySelectorAll('#config-navigation [data-view]')) button.setAttribute('aria-pressed', String(button.dataset.view === active && (!button.dataset.section || button.dataset.section === configSection)))
  if (active === 'admin' && state) updateAdminViewer()
}

function loadBotEditor(bot) {
  const form = $('bot-form')
  $('announce-in-chat').checked = bot.announceInChat !== false
  $('capture-in-chat').checked = bot.captureInChat !== false
  $('action-in-chat').checked = bot.actionInChat !== false
  for (const action of botActions) {
    const row = document.createElement('div')
    row.className = 'bot-row'
    const name = document.createElement('label')
    name.htmlFor = 'reply-' + action
    name.dataset.copy = action + 'Action'
    const defaultText = document.createElement('small')
    defaultText.dataset.defaultFor = action
    const input = document.createElement('input')
    input.id = name.htmlFor
    input.name = action
    input.maxLength = 300
    input.dataset.custom = String(Object.hasOwn(bot.responses, action))
    input.value = bot.responses[action] ?? botCopy[bot.language][action]
    input.addEventListener('input', () => { input.dataset.custom = 'true' })
    const reset = document.createElement('button')
    reset.type = 'button'
    reset.dataset.copy = 'resetReply'
    reset.addEventListener('click', () => {
      input.dataset.custom = 'false'
      input.value = botCopy[$('language').value][action]
    })
    const controls = document.createElement('div')
    controls.className = 'reply-controls'
    controls.append(input, reset)
    row.append(name, defaultText, controls)
    $('bot-responses').append(row)
  }
}

const remaining = time => {
  const seconds = Math.max(0, Math.ceil((time - Date.now()) / 1000))
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
}

function renderUpdateStatus() {
  if (!state?.updateStatus) return
  const copy = aboutCopy[$('language').value]
  const { status, version } = state.updateStatus
  $('app-version').textContent = state.version
  $('update-status').textContent = (copy[status] ?? '') + (version ? ' · ' + version : '')
  $('check-updates').disabled = status === 'checking'
  const available = ['available', 'installing', 'installFailed'].includes(status)
  const installable = available && state.canInstallUpdate && Boolean(state.updateStatus.archive)
  $('view-releases').hidden = !available
  $('update-banner').hidden = !available
  $('update-banner-status').textContent = $('update-status').textContent
  for (const id of ['update-home', 'update-about']) {
    $(id).hidden = !installable
    $(id).disabled = status === 'installing'
  }
}
let state
Object.assign(labels.es, { fateSound: 'Sonido de aparición', fateChooseSound: 'Elegir MP3', fatePreviewSound: 'Probar sonido', fateRemoveSound: 'Quitar sonido' })
Object.assign(labels.en, { fateSound: 'Appearance sound', fateChooseSound: 'Choose MP3', fatePreviewSound: 'Preview sound', fateRemoveSound: 'Remove sound' })
Object.assign(labels.es, { shinyCue: 'Sonido shiny', chooseShinyCue: 'Elegir MP3 o WAV', resetShinyCue: 'Restablecer' })
Object.assign(labels.en, { shinyCue: 'Shiny sound', chooseShinyCue: 'Choose MP3 or WAV', resetShinyCue: 'Reset' })
Object.assign(labels.es, { encounterCryEnabled: 'Gritos de Pokémon salvajes', encounterCryVolume: 'Volumen de los gritos', previewEncounterCry: 'Probar grito', encounterCryHelp: 'La app reproduce los gritos en el audio del PC.' })
Object.assign(labels.en, { encounterCryEnabled: 'Wild Pokémon cries', encounterCryVolume: 'Cry volume', previewEncounterCry: 'Test cry', encounterCryHelp: 'The app plays cries through your PC audio.' })
Object.assign(labels.es, { reloadGameData: 'Recargar JSON de DATA', restoreGameDefaults: 'Cargar predeterminados',
  dataUpdateNotice: 'Si editaste los JSON, respalda la carpeta DATA antes de actualizar. Después, coloca en DATA los archivos que quieras conservar y pulsa Recargar JSON de DATA. Para adoptar los datos de la versión instalada, pulsa Cargar predeterminados.' })
Object.assign(labels.en, { reloadGameData: 'Reload JSON from DATA', restoreGameDefaults: 'Load defaults',
  dataUpdateNotice: 'If you edited the JSON files, back up DATA before updating. After updating, put the files you want to keep in DATA and select Reload JSON from DATA. To use the installed version’s data, select Load defaults.' })

Object.assign(labels.es, { adminTab: 'Administración', adminGrantType: 'Recompensa', adminCandy: 'Caramelo Raro', adminHeld: 'Objeto equipable', adminItem: 'Objeto o Pokémon', adminAmount: 'Cantidad', adminGrant: 'Entregar', adminGame: 'Controles del juego', adminGranted: 'Recompensa entregada.', adminRejected: 'No se pudo entregar. Revisa el jugador, la cantidad y su inventario.', adminSpawned: 'Encuentro iniciado.' })
Object.assign(labels.en, { adminTab: 'Administration', adminGrantType: 'Reward', adminCandy: 'Rare Candy', adminHeld: 'Held item', adminItem: 'Item or Pokémon', adminAmount: 'Quantity', adminGrant: 'Grant reward', adminGame: 'Game controls', adminGranted: 'Reward granted.', adminRejected: 'Could not grant the reward. Check the viewer, quantity and inventory.', adminSpawned: 'Encounter started.' })
labels.es.adminPokemon = 'Pokémon de regalo'
labels.en.adminPokemon = 'Gift Pokémon'
labels.es.chooseGiftPokemon = 'Elige un Pokémon'
labels.en.chooseGiftPokemon = 'Choose a Pokémon'

labels.es.portalHolidays = 'Navidad en el portal · Del 5 al 31 de diciembre'
labels.en.portalHolidays = 'Christmas on the portal · December 5–31'
labels.es.portalHolidaysPaused = 'Pausa el juego para cambiar esta opción.'
labels.en.portalHolidaysPaused = 'Pause the game to change this setting.'
let updatingPortalHolidays = false
labels.es.obsRewards = 'Recompensas legendarias'
labels.en.obsRewards = 'Legendary rewards'

let lastEncounter
let cryWasEnabled
let cryAudio, cryRequest
const cryGain = volume => .20 * Math.max(0, Math.min(1, volume)) ** 2
function stopEncounterCry() {
  cryRequest?.abort()
  cryAudio?.pause()
  if (cryAudio) URL.revokeObjectURL(cryAudio.src)
  cryAudio = undefined
}
async function playEncounterCry(id, volume) {
  if (volume <= 0 || !Number.isInteger(id) || id < 1) return
  stopEncounterCry()
  const request = cryRequest = new AbortController()
  const base = regionalSpecies.find(form => form.id === id)?.baseId
  const paths = ['latest/' + id, 'legacy/' + id]
  if (base && base !== id) paths.push('latest/' + base)
  for (const path of paths) {
    try {
      const response = await fetch('/sfx/cry/' + path + '.ogg', { signal: request.signal })
      if (!response.ok) continue
      const clip = await response.blob()
      if (request.signal.aborted) return
      const url = URL.createObjectURL(clip)
      const audio = cryAudio = new Audio(url)
      audio.volume = cryGain(volume)
      audio.addEventListener('ended', () => {
        URL.revokeObjectURL(url)
        if (cryAudio === audio) cryAudio = undefined
      }, { once: true })
      try {
        await audio.play()
        return
      } catch (error) {
        URL.revokeObjectURL(url)
        if (cryAudio === audio) cryAudio = undefined
        if (request.signal.aborted) return
        throw error
      }
    } catch (error) {
      if (request.signal.aborted) return
      if (error?.name === 'NotAllowedError') throw error
    }
  }
  throw new Error('Missing or unreadable Pokémon cry ' + id)
}
if (panel) window.streamCompanionsAudio?.onEncounterCry(({ species, volume }) => {
  playEncounterCry(species, volume).catch(error => console.warn('Could not play encounter cry', error))
})
const cryVolumeLabel = () => {
  $('encounter-cry-volume').value = $('event-settings').elements.encounterCryVolume.value + '%'
}
function playShinyCue() {
  const cue = new Audio('/sfx/shiny.wav?play=' + Date.now())
  cue.volume = .55
  return cue.play()
}
let fateCueAudio
function playFateCue() {
  fateCueAudio?.pause()
  fateCueAudio = new Audio('/sfx/fate-cue.mp3')
  fateCueAudio.volume = .55
  return fateCueAudio.play()
}
if (panel) window.streamCompanionsAudio?.onFateStart(() => {
  playFateCue().catch(error => console.warn('Could not play wheel sound', error))
})
let settingsLoaded = false
let setupLoaded = false
const { species: catalog, catalogVersion } = await (await fetch('/catalog', { cache: 'no-store' })).json()
if (panel) {
  const slider = $('event-settings').elements.encounterCryVolume
  slider.addEventListener('input', () => {
    cryVolumeLabel()
    if (cryAudio) cryAudio.volume = cryGain(Number(slider.value) / 100)
  })
  slider.addEventListener('change', async () => {
    try {
      const response = await fetch('/demo', { method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({config:{encounterCryVolume:Number(slider.value)}}) })
      if (!response.ok) throw new Error('Volume update rejected')
    } catch {
      $('encounter-cry-status').textContent = labels[$('language').value].invalidSettings
    }
  })
  $('preview-encounter-cry').addEventListener('click', async () => {
    const id = 25
    const volume = Number($('event-settings').elements.encounterCryVolume.value) / 100
    const status = $('encounter-cry-status')
    const en = $('language').value === 'en'
    status.textContent = ''
    if (!volume) {
      status.textContent = en ? 'Raise the cry volume to test.' : 'Sube el volumen del grito para probarlo.'
      return
    }
    try { await playEncounterCry(id, volume) }
    catch (error) {
      status.textContent = en ? 'Could not play the cry.' : 'No se pudo reproducir el grito.'
      console.warn('Could not play preview cry', error)
    }
  })
}
if (panel) {
  const cueStatus = $('shiny-cue-status')
  const fateStatus = $('fate-cue-status')
  for (const action of ['choose', 'reset']) $(action + '-fate-cue').addEventListener('click', async event => {
    const button = event.currentTarget
    const en = $('language').value === 'en'
    button.disabled = true
    fateStatus.textContent = ''
    try {
      const response = await fetch('/demo', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fateCue: action }) })
      if (!response.ok) throw new Error('Could not update the wheel sound')
      if (action === 'reset') {
        fateCueAudio?.pause()
        fateStatus.textContent = en ? 'Wheel sound removed.' : 'Sonido de la ruleta eliminado.'
      }
    } catch {
      fateStatus.textContent = en ? 'Choose a valid MP3 up to 512 KB.' : 'Elige un MP3 válido de hasta 512 KB.'
    } finally { button.disabled = false }
  })
  $('preview-fate-cue').addEventListener('click', () => {
    fateStatus.textContent = ''
    playFateCue().catch(() => { fateStatus.textContent = $('language').value === 'en' ?
      'Select a playable MP3 first.' : 'Selecciona primero un MP3 que se pueda reproducir.' })
  })
  const reportCueError = () => cueStatus.textContent = $('language').value === 'en' ?
    'Choose a valid MP3 or WAV up to 512 KB.' : 'Elige un MP3 o WAV válido de hasta 512 KB.'
  for (const action of ['choose', 'reset']) $(action + '-shiny-cue').addEventListener('click', async () => {
    cueStatus.textContent = ''
    try {
      const response = await fetch('/demo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ shinyCue: action }) })
      if (!response.ok) reportCueError()
    } catch { reportCueError() }
  })
  $('preview-shiny-cue').addEventListener('click', () => playShinyCue().catch(reportCueError))
  for (const [id, product] of Object.entries(shopItems)) {
    if (id === 'tm-disk') continue
    const label = document.createElement('label')
    const name = document.createElement('span')
    name.dataset.shopItem = id
    const icon = document.createElement('img')
    icon.src = shopIconUrl(id)
    icon.width = 30
    icon.height = 30
    icon.loading = 'lazy'
    icon.alt = ''
    const input = document.createElement('input')
    Object.assign(input, { name: id, type: 'number', min: '1', required: true, value: product.price })
    const heading = document.createElement('span')
    heading.className = 'shop-item-name'
    heading.append(icon, name)
    label.append(heading, input)
    $('shop-price-fields').append(label)
  }
  const shopEntries = [...$('shop-price-fields').children]
  const categories = { balls: [], held: [], eggs: [], keys: [], materials: [] }
  for (const field of shopEntries) {
    const item = shopItems[field.querySelector('input').name]
    categories[item.ball ? 'balls' : item.held ? 'held' : item.section ?? 'keys'].push(field)
  }
  let shopGroup = 'balls', shopPage = 0
  function renderShopPage() {
    const visible = categories[shopGroup]
    const pages = Math.ceil(visible.length / 6)
    for (const field of shopEntries) field.hidden = !visible.slice(shopPage * 6, shopPage * 6 + 6).includes(field)
    for (const tab of $('shop-groups').children) tab.setAttribute('aria-pressed', String(tab.dataset.group === shopGroup))
    $('shop-pages').replaceChildren(...Array.from({ length: pages }, (_, index) => {
      const button = document.createElement('button')
      button.type = 'button'
      button.textContent = index + 1
      button.setAttribute('aria-pressed', String(index === shopPage))
      button.onclick = () => { shopPage = index; renderShopPage() }
      return button
    }))
  }
  for (const group of Object.keys(categories)) {
    const button = document.createElement('button')
    button.type = 'button'
    button.dataset.copy = 'shopGroup' + group
    button.dataset.group = group
    button.onclick = () => { shopGroup = group; shopPage = 0; renderShopPage() }
    $('shop-groups').append(button)
  }
  renderShopPage()
  $('sprite-scale').addEventListener('input', updateScaleLabel)
  $('panel').hidden = false
} else {
  document.getElementById('overlay').hidden = false
  showScene(document.getElementById('overlay'), location.pathname.slice(1), catalog, () => state, remaining, {
    strip: new URLSearchParams(location.search).get('layout') === 'strip'
  })
}
function updateScaleLabel() {
  document.getElementById('sprite-scale-value').value = document.getElementById('sprite-scale').value + '%'
}
function connectionMessage(message) {
  if (!message || $('language').value !== 'en') return message
  return message
    .replace('Twitch: conectado como ', 'Twitch: connected as ')
    .replace('Twitch: esperando autorización', 'Twitch: waiting for authorization')
    .replace('Twitch: reconectando', 'Twitch: reconnecting')
    .replace('Twitch: código ', 'Twitch: code ')
    .replace('Kick · reconectando', 'Kick · reconnecting')
    .replace('Sincronización al día', 'Sync up to date')
    .replace('Hay cambios pendientes', 'Changes pending')
    .replace('Cambios pendientes de sincronizar', 'Changes pending sync')
}

function localStatePath() {
  const source = new URLSearchParams(location.search)
  const params = new URLSearchParams({ overlay: location.pathname.slice(1) })
  for (const key of ['preview', 'move', 'attacker', 'target', 'mega', 'run']) if (source.has(key)) params.set(key, source.get(key))
  return panel ? '/state' : '/state?' + params
}

async function refresh() {
  const response = await fetch(localStatePath())
  if (response.ok) renderState(await response.json())
}

function renderState(snapshot) {
  state = snapshot
  if (!panel && state.catalogVersion && state.catalogVersion !== catalogVersion) {
    location.reload()
    return
  }
  if (panel || location.pathname === '/encounter') {
    const encounter = state.encounter
    const id = encounter?.id ?? encounter?.endsAt ?? null
    if (lastEncounter !== undefined && id !== lastEncounter && encounter?.shiny && encounter.endsAt > Date.now()) {
      playShinyCue().catch(error => console.warn('Could not play shiny cue', error))
    }
    if (panel && cryWasEnabled && (!state.config.encounterCryEnabled || !state.config.encounterCryVolume)) stopEncounterCry()
    cryWasEnabled = Boolean(state.config.encounterCryEnabled && state.config.encounterCryVolume)
    lastEncounter = id
  }
  if (!panel) return
  document.querySelector('[data-view="data"]').hidden = !state.battleLab
  $('connection').textContent = connectionMessage(state.syncStatus) || ''
  if (!setupLoaded && state.setup) {
    setupLoaded = true
    const form = document.getElementById('startup-form')
    for (const [field, value] of Object.entries(state.setup)) {
      const input = form.elements.namedItem(field)
      if (input) input.value = value
    }
    if (state.bot) {
      $('language').value = state.bot.language
      loadBotEditor(state.bot)
    }
    translate()
  }
  const rulesLocked = state.config.running !== false
  for (const fieldset of document.querySelectorAll('[data-offline-settings]')) fieldset.disabled = rulesLocked
  for (const hint of document.querySelectorAll('[data-rules-gate]')) hint.hidden = !rulesLocked
  for (const form of [$('settings'), $('event-settings')]) {
    for (const field of form.querySelectorAll('input[name],select[name]')) {
      field.disabled = rulesLocked && !liveLocalSettings.has(field.name)
    }
    for (const field of form.querySelectorAll('#raid-rewards input,#raid-rewards select,#raid-rewards button,#add-raid-reward,#wheel-outcomes input,#wheel-outcomes select,#wheel-outcomes button,#add-wheel-outcome')) {
      field.disabled = rulesLocked
    }
  }
  const holidays = $('portal-holidays')
  if (!updatingPortalHolidays) {
    holidays.checked = state.config.holidaysEnabled !== false
    holidays.disabled = state.config.running !== false && !state.paused
  }
  if (!settingsLoaded) {
    for (const reward of state.config.raidRewards ?? []) addRaidReward(reward)
    loadCapturePercentages(state.config.capturePercentages)
    $('lucky-ball-skin').value = state.config.luckyBallSkin ?? 'cyan-dragon'
    for (const [id, price] of Object.entries(state.config.shopPrices ?? {})) {
      const input = $('shop-prices').elements.namedItem(id)
      if (input) input.value = price
    }
    for (const [name, value] of Object.entries(state.config)) {
      const field = $('ornament-settings').elements.namedItem(name) ?? $('settings').elements.namedItem(name) ?? $('event-settings').elements.namedItem(name)
      if (field?.type === 'checkbox') field.checked = value
      else if (field) field.value = value
    }
    cryVolumeLabel()
    updateScaleLabel()
    loadWheelRows(state.config.wheelOutcomes ?? [])
    settingsLoaded = true
  }
  const copy = labels[$('language').value]
  if (state.eventCycle) {
    const en = $('language').value === 'en'
    const { wilds, royales, due } = state.eventCycle
    const { battleEnabled, battleEveryEncounters, raidEnabled, raidEveryRoyales } = state.config
    $('event-cycle-progress').textContent = battleEnabled && battleEveryEncounters ?
      (en ? 'Wild encounters ' : 'Salvajes ') + Math.min(wilds, battleEveryEncounters) + '/' + battleEveryEncounters +
      (raidEnabled && raidEveryRoyales ? ' · Royales ' + Math.min(royales, raidEveryRoyales) + '/' + raidEveryRoyales : '') +
      (due === 'raid' ? (en ? ' · Raid due' : ' · Incursión pendiente') :
        due === 'royale' ? (en ? ' · Royale due' : ' · Royale pendiente') : '') :
      (en ? 'Automatic cycle paused' : 'Ciclo automático en pausa')
  }
  $('twitch-card-status').textContent = connectionMessage(state.twitchStatus) || copy.twitchDisconnected
  $('reset-community').hidden = !state.canReset
  $('reset-community').disabled = Boolean(state.resettingCommunity)
  $('test-twitch-bot').disabled = !state.twitchConnected
  $('test-kick-bot').disabled = !state.kickConnected
  const tested = state.botTestStatus?.[botTestPlatform]
  if (tested) {
    const result = { bot: 'botTestBot', channel: 'botTestChannel', offline: 'botTestOffline', failed: 'botTestFailed', kickPermission: 'kickPermission', kickRateLimited: 'kickRateLimited', kickRejected: 'kickRejected', kickSameAccount: 'kickSameAccount', kickUnavailable: 'kickUnavailable' }[tested]
    $('bot-test-result').textContent = copy[result] ?? ''
  }
  $('kick-card-status').textContent = connectionMessage(state.kickStatus) || copy.kickStatus
  $('tiktok-card-status').textContent = state.tiktokStatus || copy.tiktokOffline
  $('status-tiktok').dataset.connected = String(Boolean(state.tiktokConnected))
  for (const [provider, name] of [['twitch', 'Twitch'], ['kick', 'Kick']]) {
    const chip = $('status-' + provider)
    chip.dataset.connected = String(state[provider + 'Connected'])
    chip.setAttribute('aria-label', name + ' · ' + copy[state[provider + 'Connected'] ? 'connected' : 'disconnected'])
    chip.title = chip.getAttribute('aria-label')
  }
  const running = state.config.running !== false
  const english = $('language').value === 'en'
  const toggle = $('game-toggle')
  toggle.dataset.running = String(running)
  const changingGame = toggle.dataset.pending === 'true'
  toggle.textContent = changingGame ? toggle.dataset.transition :
    running ? (english ? 'Stop game' : 'Detener juego') : (english ? 'Start game' : 'Iniciar juego')
  toggle.disabled = changingGame || Boolean(state.mandatoryUpdate)
  $('game-status').textContent = state.mandatoryUpdate
    ? (english ? 'Update required. You can retry from About.' : 'Actualización obligatoria. Puedes reintentar desde Acerca de.')
    : running
    ? (english ? 'Game active.' : 'Juego activo.')
    : state.paused ? (english ? 'Paused. Events and summons resume where they left off.' : 'En pausa. Los eventos e invocaciones continúan al reanudar.')
    : (english ? 'Game stopped. Your connected accounts stay linked.' : 'Juego detenido. Las cuentas siguen vinculadas.')
  const nextEvent = running && state.nextEvent
  const eventNames = { challenge: english ? 'Challenge' : 'Reto', wheel: english ? 'Wheel' : 'Ruleta', wild: english ? 'Wild encounter' : 'Encuentro salvaje', royale: 'Royale', raid: english ? 'Dynamax boss' : 'Jefe Dinamax' }
  const next = nextEvent ? eventNames[nextEvent.kind] + ' · ' + (nextEvent.at ? remaining(nextEvent.at) :
    nextEvent.status === 'active' ? (english ? 'In progress' : 'En curso') : (english ? 'Starting' : 'Iniciando')) : '—'
  $('next').textContent = next
  $('wild-count').textContent = state.encounterCount
  $('caught-count').textContent = state.captureCount
  $('total-encounters').textContent = state.statistics.encounters
  $('total-captures').textContent = state.statistics.captures
  renderUpdateStatus()
  updateAdminViewer()
}
function updateAdminViewer() {
  if (document.querySelector('[data-pane=admin]').hidden) return
  const selector = $('admin-grant').elements.viewerId
  const selected = selector.value
  const en = $('language').value === 'en'
  const people = Object.entries(state.viewers).sort(([, a], [, b]) => (a.displayName ?? '').localeCompare(b.displayName ?? ''))
  const key = JSON.stringify(people.map(([id, data]) => [id, data.displayName]))
  if (selector.dataset.key !== key) {
    selector.dataset.key = key
    selector.replaceChildren(...people.map(([id, data]) => new Option(data.displayName ? data.displayName + ' · ' + id.split(':')[0] : id, id)))
    if (Object.hasOwn(state.viewers, selected)) selector.value = selected
  }
  const entry = state.viewers[selector.value]
  const summary = $('admin-viewer-summary')
  if (!entry) { summary.replaceChildren(); delete summary.dataset.values; return }
  const fields = [
    ['Pokédólares', '$' + (entry.pokeDollars ?? 0)],
    [labels[$('language').value].adminCandy, entry.rareCandies ?? 0],
    [en ? 'Pokémon owned' : 'Pokémon registrados', Object.keys(entry.collection ?? {}).length],
    ...Object.entries(entry.balls ?? {}).map(([id, count]) => [Object.values(shopItems).find(item => item.ball === id)?.names[Number(en)] ?? id, count])
  ]
  const packed = JSON.stringify(fields)
  if (summary.dataset.values === packed) return
  summary.dataset.values = packed
  summary.replaceChildren()
  for (const [name, count] of fields) {
    const cell = document.createElement('div')
    const term = document.createElement('dt')
    const value = document.createElement('dd')
    term.textContent = name
    value.textContent = count
    cell.append(term, value)
    summary.append(cell)
  }

}

if (panel) {
  const adminGrant = $('admin-grant')
  const replaceChoices = () => {
    const kind = adminGrant.elements.kind.value
    const en = $('language').value === 'en'
    const choices = kind === 'balls' ? [['normal', 'Poké Ball'], ['great', en ? 'Great Ball' : 'Super Ball'], ['ultra', 'Ultra Ball'], ['master', 'Master Ball']] :
      kind === 'held' ? Object.entries(shopItems).filter(([, product]) => product.held).map(([id, product]) => [id, product.names[Number(en)]]) :
      kind === 'pokemon' ? catalog.flatMap(({ name, normal, shiny }) =>
        normal && !shiny ? [[name, name]] : [[name, name], [name + ' ✦', name + ' ✦']])
        .sort(([, a], [, b]) => a.localeCompare(b)) : []
    const item = adminGrant.elements.namedItem('item')
    item.replaceChildren(...choices.map(([id, name]) => new Option(name, id)))
    if (kind === 'pokemon') {
      item.prepend(new Option(labels[$('language').value].chooseGiftPokemon, '', true, true))
    }
    item.required = choices.length > 0
    $('admin-item-label').hidden = !choices.length
    const amount = adminGrant.elements.amount
    amount.max = kind === 'money' ? '1000000' : ['held', 'pokemon'].includes(kind) ? '1' : '999'
    amount.readOnly = kind === 'pokemon'
    if (Number(amount.value) > Number(amount.max)) amount.value = amount.max
  }
  adminGrant.elements.kind.addEventListener('change', replaceChoices)
  adminGrant.elements.viewerId.addEventListener('change', updateAdminViewer)
  const adminPost = async (button, action, success, failure) => {
    button.disabled = true
    const copy = labels[$('language').value]
    try {
      const response = await fetch('/demo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(action) })
      $('admin-status').textContent = copy[response.ok ? success : response.status === 422 && action.startCommunityBattle ? 'battleNeedsPlayers' : failure]
      if (response.ok) await refresh()
    } catch {
      $('admin-status').textContent = copy.unavailable
    } finally { button.disabled = false }
  }
  adminGrant.addEventListener('submit', event => {
    event.preventDefault()
    const values = Object.fromEntries(new FormData(adminGrant))
    if (event.submitter.disabled) return
    void adminPost(event.submitter, { adminGrant: { ...values, amount: Number(values.amount) } }, 'adminGranted', 'adminRejected')
  })
  async function changeGameStatus(action) {
    const button = $('game-toggle')
    const english = $('language').value === 'en'
    button.dataset.transition = action.running ? (english ? 'Starting…' : 'Iniciando…') : (english ? 'Stopping…' : 'Deteniendo…')
    button.textContent = button.dataset.transition
    button.dataset.pending = 'true'
    button.disabled = true
    try {
      const response = await fetch('/demo', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(action)
      })
      if (!response.ok) throw new Error('Could not change game status')
      await refresh()
    } catch {
      $('game-status').textContent = $('language').value === 'en' ? 'Could not change game status.' : 'No se pudo cambiar el estado del juego.'
    } finally {
      delete button.dataset.pending
      button.disabled = Boolean(state?.mandatoryUpdate)
      button.textContent = state?.config.running !== false ? (english ? 'Stop game' : 'Detener juego') : (english ? 'Start game' : 'Iniciar juego')
    }
  }
  $('game-toggle').addEventListener('click', event => {
    void changeGameStatus({ running: event.currentTarget.dataset.running !== 'true' })
  })
  $('add-wheel-outcome').onclick = () => {
    const rows = readWheelRows()
    if (rows.length < 24) loadWheelRows([...rows, { action: 'give', item: 'money', amount: 1, weight: rows.length ? NaN : 100 }])
  }
  showPane('home')
  for (const id of ['update-home', 'update-about', 'update-notes']) {
    $(id).addEventListener('click', async () => {
      const action = id === 'update-notes' ? { openUpdateNotes: true } : { installUpdate: true }
      await fetch('/demo', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(action) }).catch(() => {})
    })
  }
  $('portal-holidays').addEventListener('change', async ({ currentTarget: input }) => {
    updatingPortalHolidays = true
    input.disabled = true
    try {
      if (!(await testAction({ holidaysEnabled: input.checked })).ok) input.checked = !input.checked
    } catch {
      input.checked = !input.checked
    } finally {
      updatingPortalHolidays = false
      await refresh()
    }
  })
  $('check-updates').addEventListener('click', async () => {
    try {
      const response = await fetch('/demo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ checkUpdates: true }) })
      if (!response.ok) throw new Error('Could not check updates')
      await refresh()
    } catch { $('update-status').textContent = aboutCopy[$('language').value].unavailable }
  })
  for (const button of document.querySelectorAll('[data-project-link]')) button.addEventListener('click', async () => {
    try {
      const response = await fetch('/demo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ projectLink: button.dataset.projectLink }) })
      if (!response.ok) throw new Error('Could not open link')
    } catch { $('about-link-status').textContent = labels[$('language').value].unavailable }
  })
  $('open-portal').addEventListener('click', async () => {
    try {
      const response = await fetch('/demo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ openPortal: true }) })
      if (!response.ok) throw new Error('Could not open portal')
      $('portal-status').textContent = ''
    } catch { $('portal-status').textContent = labels[$('language').value].unavailable }
  })
  $('backup-community').addEventListener('click', async event => {
    const button = event.currentTarget
    const status = $('backup-status')
    status.textContent = ''
    button.disabled = true
    try {
      const response = await fetch('/demo', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ backupCommunity: true }) })
      if (response.status === 204) return
      if (!response.ok) throw Error('Backup failed')
      const { path } = await response.json()
      status.textContent = (document.documentElement.lang === 'en' ? 'Backup saved to ' : 'Respaldo guardado en ') + path
    } catch {
      status.textContent = document.documentElement.lang === 'en' ? 'Could not save the backup. Choose a folder outside the app profile.' :
        'No se pudo guardar el respaldo. Elige una carpeta fuera del perfil de la app.'
    } finally { button.disabled = false }
  })
  $('export-analytics').addEventListener('click', async event => {
    const button = event.currentTarget
    const status = $('analytics-status')
    const english = $('language').value === 'en'
    button.disabled = true
    status.textContent = ''
    try {
      const response = await fetch('/demo', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ exportAnalytics: true }) })
      if (response.status === 204) return
      if (!response.ok) throw new Error('Export failed')
      const { path } = await response.json()
      status.textContent = (english ? 'Analytics saved to ' : 'Analíticas guardadas en ') + path
    } catch {
      status.textContent = english ? 'Could not export analytics.' : 'No se pudieron exportar las analíticas.'
    } finally { button.disabled = false }
  })
  $('clear-statistics').addEventListener('click', async event => {
    const button = event.currentTarget
    const copy = labels[$('language').value]
    if (!window.confirm(copy.confirmStatistics)) return
    button.disabled = true
    try {
      const response = await fetch('/demo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ clearStatistics: true }) })
      if (!response.ok) throw new Error('Could not clear statistics')
      await refresh()
      $('statistics-status').textContent = copy.statisticsCleared
    } catch { $('statistics-status').textContent = copy.unavailable }
    finally { button.disabled = false }
  })
  for (const provider of ['twitch', 'kick', 'tiktok']) $('status-' + provider).addEventListener('click', () => showPane('connections'))
  for (const button of document.querySelectorAll('[data-view]')) {
    button.addEventListener('click', () => showPane(button.dataset.view, button.dataset.section))
  }
}
function loadCapturePercentages(percentages) {
  for (const { id, defaults } of captureCategories) {
    for (let index = 0; index < defaults.length; index++) {
      $('capture-settings').elements.namedItem(id + '-' + index).value = percentages?.[id]?.[index] ?? defaults[index]
    }
  }
}

Object.assign(tips, {
  wheelAction: ['Elige si el resultado entrega o quita un objeto.', 'Choose whether the outcome gives or takes an item.'],
  wheelItem: ['Objeto o moneda que cambia cuando sale este resultado.', 'Item or currency changed when this outcome is selected.'],
  wheelAmount: ['Unidades que se entregan o se quitan.', 'Number of units given or taken.'],
  wheelWeight: ['Probabilidad de este resultado. Todas las filas deben sumar 100 %.', 'Chance of this outcome. All rows together must total 100%.']
})

function helpTip(text) {
  const hint = document.createElement('span')
  hint.className = 'help-tip'
  hint.tabIndex = 0
  hint.setAttribute('aria-label', text)
  hint.dataset.tip = text
  hint.textContent = 'i'
  return hint
}

function translate() {
  if (panel && $('wheel-outcomes').children.length) loadWheelRows(readWheelRows())
  for (const element of document.querySelectorAll('[data-about]')) element.textContent = aboutCopy[$('language').value][element.dataset.about]
  renderUpdateStatus()
  for (const item of document.querySelectorAll('[data-shop-item]')) {
    item.textContent = shopItems[item.dataset.shopItem].names[Number($('language').value === 'en')]
    if (item.dataset.shopItem === 'challenge-ticket') item.parentElement.title = itemEffect('challenge-ticket', $('language').value === 'en')
  }
  for (const item of document.querySelectorAll('[data-capture-category]')) {
    const category = captureCategories.find(({ id }) => id === item.dataset.captureCategory)
    item.textContent = category.names[Number($('language').value === 'en')]
  }
  document.documentElement.lang = $('language').value
  const copy = labels[$('language').value]
  for (const item of document.querySelectorAll('[data-copy]')) item.textContent =
    copy[item.dataset.copy] ?? item.dataset.copy.replace(/Action$/, '')
  const helpLanguage = Number($('language').value === 'en')
  const targets = [...document.querySelectorAll('main label > [data-copy], h2[data-copy], h3[data-copy], .connection-strip > strong')]
  for (const target of targets) {
    const tip = tips[target.dataset.copy]?.[helpLanguage]
    if (!tip) continue
    target.append(' ', helpTip(tip))
  }
  $('game-toggle').title = tips.gameToggle[helpLanguage]
  for (const item of document.querySelectorAll('[data-aria]')) item.setAttribute('aria-label', copy[item.dataset.aria])
  for (const button of document.querySelectorAll('[data-lang]')) {
    button.setAttribute('aria-pressed', String(button.dataset.lang === $('language').value))
  }
  for (const item of document.querySelectorAll('[data-default-for]')) {
    const key = item.dataset.defaultFor
    const fallback = botCopy[$('language').value][key]
    item.textContent = copy.defaults + ' · ' + fallback
    const input = $('bot-form').elements.namedItem(key)
    if (input.dataset.custom === 'false') input.value = fallback
  }
}

if (panel) {
  for (const { id, defaults } of captureCategories) {
    const row = $('capture-rows').insertRow()
    const heading = document.createElement('th')
    heading.scope = 'row'
    heading.id = 'capture-category-' + id
    heading.dataset.captureCategory = id
    row.append(heading)
    defaults.forEach((rate, index) => {
      const input = document.createElement('input')
      Object.assign(input, { name: id + '-' + index, type: 'number', min: '0', max: '100', step: '0.01', value: rate, required: true })
      input.setAttribute('aria-label', ['Poké Ball %', 'Great Ball / Super Ball %', 'Ultra Ball %'][index])
      input.setAttribute('aria-describedby', heading.id)
      row.insertCell().append(input)
    })
  }
  $('capture-defaults').addEventListener('click', () => {
    loadCapturePercentages()
    $('capture-status').textContent = ''
  })
  for (const button of document.querySelectorAll('[data-species-rules]')) button.addEventListener('click', async () => {
    const status = $('species-rules-status')
    button.disabled = true
    try {
      const response = await fetch('/demo', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ speciesRules: button.dataset.speciesRules, reset: button.hasAttribute('data-reset') }) })
      status.textContent = response.ok ? ($('language').value === 'en' ? 'Rules updated or file selection closed.' : 'Reglas actualizadas o selección cerrada.') : copy.invalidSettings
    } catch {
      status.textContent = copy.invalidSettings
    } finally {
      button.disabled = false
    }
  })
  $('capture-settings').addEventListener('submit', async event => {
    event.preventDefault()
    const copy = labels[$('language').value]
    const form = event.currentTarget
    const capturePercentages = Object.fromEntries(captureCategories.map(({ id, defaults }) => [
      id, defaults.map((_, index) => form.elements.namedItem(id + '-' + index).valueAsNumber)
    ]))
    try {
      const response = await fetch('/demo', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ capturePercentages }) })
      $('capture-status').textContent = response.ok ? copy.captureSaved : copy.invalidSettings
    } catch { $('capture-status').textContent = copy.invalidSettings }
  })
  $('shop-prices').addEventListener('submit', async event => {
    event.preventDefault()
    const copy = labels[$('language').value]
    const prices = Object.fromEntries([...new FormData(event.currentTarget)].map(([id, price]) => [id, Number(price)]))
    if (Object.values(prices).some(price => !Number.isSafeInteger(price) || price < 1)) {
      $('shop-price-status').textContent = copy.invalidSettings
      return
    }
    try {
      const response = await fetch('/demo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ shopPrices: prices, luckyBallSkin: $('lucky-ball-skin').value }) })
      $('shop-price-status').textContent = response.ok ? copy.shopPricesSaved : copy.invalidSettings
    } catch { $('shop-price-status').textContent = copy.invalidSettings }
  })
  const buttons = [...document.querySelectorAll('[data-lang]')]
  for (const button of buttons) {
    button.addEventListener('click', async () => {
      const language = button.dataset.lang
      for (const option of buttons) option.disabled = true
      try {
        const result = await fetch('/demo', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ language })
        })
        if (!result.ok) throw new Error('Language not saved')
        $('language').value = language
        $('language-status').textContent = ''
        translate()
      } catch {
        $('language-status').textContent = labels[$('language').value].unavailable
      } finally {
        for (const option of buttons) option.disabled = false
      }
    })
  }
  translate()
  const sourcePreview = document.createElement('div')
  sourcePreview.className = 'source-preview'
  sourcePreview.hidden = true
  const sourcePreviewHeader = document.createElement('header')
  const sourcePreviewTitle = document.createElement('strong')
  const stopPreview = document.createElement('button')
  stopPreview.type = 'button'
  const sourcePreviewBody = document.createElement('div')
  sourcePreviewHeader.append(sourcePreviewTitle, stopPreview)
  sourcePreview.append(sourcePreviewHeader, sourcePreviewBody)
  $('obs-status').after(sourcePreview)
  let previewCloseTimer
  let sourcePreviewAbort
  function closeSourcePreview() {
    clearTimeout(previewCloseTimer)
    sourcePreviewAbort?.abort()
    sourcePreviewBody.replaceChildren()
    sourcePreview.hidden = true
  }
  stopPreview.addEventListener('click', closeSourcePreview)
  document.addEventListener('click', event => {
    const view = event.target.closest('[data-view]')
    if (view && view.dataset.view !== 'obs') closeSourcePreview()
  })
  const strip = [companionWidth, companionStripHeight]
  for (const [path, name, size] of [['/encounter', 'obsEncounter', [420, 320]], ['/companions?layout=strip', 'obsCompanions', strip],
    ['/legendary-rewards', 'obsRewards', [640, 155]], ['/knockouts', 'obsKnockouts'], ['/tiktok-notices', 'obsTikTok', [1080, 76]],
    ]) {
    const row = document.createElement('section')
    const label = document.createElement('label')
    const title = document.createElement('strong')
    title.dataset.copy = name
    const address = document.createElement('input')
    address.readOnly = true
    address.value = location.origin + path
    const dimensions = document.createElement('span')
    dimensions.className = 'source-dimensions'
    const dimensionLabel = document.createElement('span')
    dimensionLabel.dataset.copy = 'obsDimensions'
    const dimensionValue = document.createElement('strong')
    if (size) dimensionValue.textContent = size.join(' × ') + ' px'
    dimensions.append(dimensionLabel, ' · ', dimensionValue)
    label.append(title, dimensions, address)
    const button = document.createElement('button')
    button.type = 'button'
    button.dataset.copy = 'obsCopy'
    button.addEventListener('click', async () => {
      const copy = labels[$('language').value]
      try {
        await navigator.clipboard.writeText(address.value)
        $('obs-status').textContent = copy.obsCopied
      } catch {
        address.focus()
        address.select()
        $('obs-status').textContent = copy.obsCopyError
      }
    })
    row.append(label, button)
    if (name === 'obsRewards') {
      const en = $('language').value === 'en'
      const direction = document.createElement('select')
      direction.setAttribute('aria-label', en ? 'Slide direction' : 'Lado de entrada')
      direction.add(new Option(en ? 'Left' : 'Izquierda', 'left'))
      direction.add(new Option(en ? 'Right' : 'Derecha', 'right'))
      direction.value = localStorage.getItem('sc-rewards-side') === 'right' ? 'right' : 'left'
      const updateAddress = () => {
        localStorage.setItem('sc-rewards-side', direction.value)
        address.value = location.origin + path + '?' + new URLSearchParams({ side: direction.value, lang: $('language').value })
      }
      direction.addEventListener('change', updateAddress)
      $('language').addEventListener('change', updateAddress)
      updateAddress()
      row.append(direction)
    }
    const tests = { obsEncounter: ['wild'], obsCompanions: ['summon', 'battle'], obsKnockouts: ['knockouts'], obsTikTok: ['tiktok'], obsRewards: ['rewards'] }
    for (const kind of tests[name] ?? []) {
      const test = document.createElement('button')
      test.type = 'button'
      test.dataset.copy = kind === 'battle' ? 'sourceTestBattle' : 'sourceTest'
      test.onclick = async () => {
        const response = await testAction({ sourcePreview: kind })
        const copy = labels[$('language').value]
        $('obs-status').textContent = response.ok ? copy.sourceTesting : copy.eventUnavailable
        if (!response.ok) return
        closeSourcePreview()
        const english = $('language').value === 'en'
        const dimensions = size ?? (name === 'obsKnockouts' ? [930, 261] : [420, 320])
        const kindOfSource = name === 'obsEncounter' ? 'encounter' : kind === 'summon' ? 'companions' : null
        const surface = document.createElement(kindOfSource ? 'canvas' : 'iframe')
        sourcePreviewTitle.textContent = english ? 'Source preview' : 'Vista previa de la fuente'
        stopPreview.textContent = english ? 'Close' : 'Cerrar'
        surface.title = sourcePreviewTitle.textContent + ' · ' + title.textContent
        surface.style.aspectRatio = dimensions.join(' / ')
        surface.style.width = dimensions[0] + 'px'
        sourcePreviewBody.replaceChildren(surface)
        sourcePreview.hidden = false
        if (kindOfSource) {
          const controller = sourcePreviewAbort = new AbortController()
          let previewState
          showScene(surface, kindOfSource, catalog, () => previewState, remaining, { strip: kindOfSource === 'companions', signal: controller.signal })
          const closeState = watchLocalState('/state?overlay=' + kindOfSource, snapshot => { previewState = snapshot })
          controller.signal.addEventListener('abort', closeState, { once: true })
        } else surface.src = address.value + (kind === 'rewards' ? '&preview=1' : '')
        const previewDuration = { battle: 45_500, wild: 30_500, summon: 30_500, rewards: 34_500 }
        previewCloseTimer = setTimeout(closeSourcePreview, previewDuration[kind] ?? 12_800)
      }
      row.append(test)
    }
    if (name === 'obsKnockouts') {
      address.value += '?scale=150'
      dimensionValue.textContent = '930 × 261 px'
    }
    $('sources').append(row)
  }
  translate()
  const resetConfirm = $('reset-community-confirm')
  $('reset-community').addEventListener('click', () => {
    resetConfirm.returnValue = ''
    resetConfirm.querySelector('form').reset()
    resetConfirm.showModal()
  })
  resetConfirm.addEventListener('close', async () => {
    const copy = labels[$('language').value]
    const confirmation = resetConfirm.querySelector('[name=confirmation]').value
    if (resetConfirm.returnValue !== 'confirm' || confirmation !== 'RESET') return
    const result = await fetch('/demo', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ resetCommunity: confirmation }) }).catch(() => null)
    $('reset-community-status').textContent = result?.ok ? copy.resetDone : copy.resetPending
  })
  for (const platform of ['twitch', 'kick']) {
    $('test-' + platform + '-bot').addEventListener('click', async () => {
      botTestPlatform = platform
      const result = await fetch('/demo', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ testBot: platform }) }).catch(() => null)
      if (!result?.ok) $('bot-test-result').textContent = labels[$('language').value].botTestFailed
    })
  }
  for (const button of document.querySelectorAll('[data-copy-mod]')) button.addEventListener('click', async () => {
    const copy = labels[$('language').value]
    const command = '/mod streamcompanionsbot'
    try {
      await navigator.clipboard.writeText(command)
      $('bot-test-result').textContent = copy.botModCopied.replace('Twitch', button.dataset.copyMod === 'kick' ? 'Kick' : 'Twitch')
    } catch { $('bot-test-result').textContent = command }
  })
  $('connect-tiktok').addEventListener('click', async () => {
    const copy = labels[$('language').value]
    try {
      const response = await fetch('/demo', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ connectTikTok: true }) })
      $('setup-status').textContent = response.ok ? copy.tiktokAuthorize :
        response.status === 503 ? copy.tiktokUnavailable : response.status === 409 ? copy.kickPairing : copy.unavailable
    } catch { $('setup-status').textContent = copy.unavailable }
  })
  $('connect-kick').addEventListener('click', async () => {
    const copy = labels[$('language').value]
    try {
      const response = await fetch('/demo', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ connectKick: true })
      })
      if (response.status === 409) { $('setup-status').textContent = copy.kickPairing; return }
      if (!response.ok) throw new Error('Could not open accounts')
      $('setup-status').textContent = copy.kickAuthorize
    } catch {
      $('setup-status').textContent = copy.unavailable
    }
  })
  $('startup-form').addEventListener('submit', async event => {
    event.preventDefault()
    const setup = Object.fromEntries(new FormData(event.target))
    const platform = event.submitter?.value
    if (platform) setup.platform = platform
    for (const key of Object.keys(setup)) setup[key] = setup[key].trim()
    const status = $('setup-status')
    try {
      const result = await fetch('/demo', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ setup, connectTwitch: platform === 'twitch' })
      })
      if (result.status === 409) { status.textContent = labels[$('language').value].kickPairing; return }
      if (result.ok) event.target.elements.platform.value = setup.platform
      status.textContent = result.ok ? labels[document.getElementById('language').value].saved : labels[document.getElementById('language').value].invalidSetup
    } catch {
      status.textContent = labels[document.getElementById('language').value].restarting
    }
  })
  $('bot-form').addEventListener('submit', async event => {
    event.preventDefault()
    const form = event.target
    const bot = { nickname: '', announceInChat: $('announce-in-chat').checked, captureInChat: $('capture-in-chat').checked,
      actionInChat: $('action-in-chat').checked, responses: {} }
    for (const key of botActions) {
      const input = form.elements.namedItem(key)
      if (input.dataset.custom === 'true') bot.responses[key] = input.value
    }
    const copy = labels[$('language').value]
    try {
      const result = await fetch('/demo', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ bot })
      })
      $('bot-status').textContent = result.ok ? copy.saved : copy.invalidBot
    } catch {
      $('bot-status').textContent = copy.unavailable
    }
  })
  function testAction(action) {
    return fetch('/demo', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(action) })
  }
  async function showDataImport(action, button) {
    const status = $('balance-status')
    const en = $('language').value === 'en'
    button.disabled = true
    try {
      const response = await testAction(action)
      if (response.status === 204) return
      if (response.status === 409) {
        status.textContent = en ? 'Stop the game and wait for the current battle to finish.' : 'Detén el juego y espera a que termine la batalla actual.'
        return
      }
      if (!response.ok) throw new Error('Import failed')
      const { loaded, errors, pendingSync, backupPath } = await response.json()
      status.textContent = [
        loaded.length ? (en ? 'Loaded: ' : 'Cargados: ') + loaded.join(', ') : '',
        ...errors,
        backupPath ? (en ? 'Backup: ' : 'Respaldo: ') + backupPath : '',
        pendingSync ? (en ? 'Changes will sync when you start.' : 'Los cambios se sincronizarán al iniciar.') : ''
      ].filter(Boolean).join(' · ')
      if (loaded.length) await refresh()
    } catch {
      status.textContent = en ? 'Could not reload the JSON files.' : 'No se pudieron recargar los JSON.'
    } finally { button.disabled = false }
  }
  $('open-game-data').addEventListener('click', async () => {
    if (!(await testAction({ openGameData: true })).ok) $('balance-status').textContent = labels[$('language').value].unavailable
  })
  $('restore-game-defaults').addEventListener('click', event => showDataImport({ restoreGameDefaults: true, defaultsLanguage: $('language').value }, event.currentTarget))
  $('reload-game-data').addEventListener('click', event => showDataImport({ reloadGameData: true }, event.currentTarget))
  const wildChoice = $('wild-choice')
  const eligibleWilds = catalog.filter(species => species.wildEligible).sort((a, b) => a.name.localeCompare(b.name))
  for (const { name } of eligibleWilds) wildChoice.add(new Option(name, name))
  const eventActions = {
    'force-wild': () => ({ forceWild: true, wildSpecies: wildChoice.value }),
    'start-event-battle': () => ({ startEventBattle: true }),
    'start-event-duel': () => ({ startEventDuel: true }),
    'start-raid-now': () => ({ startRaid: 'random', raidDifficulty: $('raid-difficulty').value })
  }
  for (const [id, makeAction] of Object.entries(eventActions)) {
    $(id).addEventListener('click', async event => {
      const button = event.currentTarget
      const status = $('event-action-status')
      const copy = labels[$('language').value]
      const action = makeAction()
      button.disabled = true
      try {
        const response = await testAction(action)
        if (response.ok) status.textContent = copy.eventStarted
        else if (response.status === 404 && action.startRaid) status.textContent = copy.raidNoBoss
        else if (response.status === 422 && action.startEventDuel) status.textContent = copy.duelNeedsTeams
        else if (response.status === 422 && id !== 'force-wild') status.textContent = copy.battleNeedsPlayers
        else status.textContent = copy.eventUnavailable
      } catch {
        status.textContent = copy.unavailable
      } finally {
        button.disabled = false
      }
    })
  }
  $('add-raid-reward').addEventListener('click', () => addRaidReward({kind: 'money', amount: 2500}))
  for (const id of ['settings', 'event-settings', 'ornament-settings']) {
    $(id).addEventListener('submit', async event => {
      event.preventDefault()
      const fields = [...event.target.elements].filter(field => !field.matches(':disabled') && !field.closest('section[hidden]'))
      if (fields.some(field => !field.checkValidity())) {
        fields.find(field => !field.checkValidity())?.reportValidity()
        return
      }
      const config = Object.fromEntries(fields.filter(field => field.name).map(field => [field.name, field.type === 'checkbox' ? field.checked : field.name === 'teamBattleFormat' ? field.value : Number(field.value)]))
      const action = { config }
      if (id === 'event-settings' && configSection === 'wheel' && state.config.running === false) {
        config.wheelOutcomes = readWheelRows()
        if ((config.wheelEnabled || config.wheelOutcomes.length) &&
            config.wheelOutcomes.reduce((sum, row) => sum + Math.round(row.weight * 100), 0) !== 10_000) {
          $('event-settings-status').textContent = labels[$('language').value].wheelInvalid
          return
        }
      }
      if (id === 'event-settings' && configSection === 'raid' && state.config.running === false) action.raidRewards = Array.from($('raid-rewards').children, row => ({
        kind: row.querySelector('[data-kind]').value, item: row.querySelector('[data-item]').value, amount: row.querySelector('[data-amount]').valueAsNumber, chance: row.querySelector('[data-drop-chance]').valueAsNumber
      }))
      const result = await fetch('/demo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(action) })
      const copy = labels[$('language').value]
      if (result.ok) await refresh()
      $(id === 'ornament-settings' ? 'ornament-status' : id === 'settings' ? 'settings-status' : 'event-settings-status').textContent = result.ok ? copy.saved : copy.invalidSettings
    })
  }
}
function addRaidReward(reward) {
  const list = $('raid-rewards')
  if (list.children.length >= 10) return
  const english = $('language').value === 'en'
  const row = document.createElement('div')
  row.className = 'raid-reward'
  const kind = document.createElement('select')
  kind.dataset.kind = ''
  const item = document.createElement('select')
  item.dataset.item = ''
  const amount = Object.assign(document.createElement('input'), { type: 'number', min: 1, required: true })
  amount.dataset.amount = ''
  const chanceLabel = document.createElement('label')
  chanceLabel.className = 'raid-drop-chance'
  const chance = Object.assign(document.createElement('input'), {
    type: 'number', min: 0, max: 100, step: 'any', required: true, value: reward.chance ?? 100
  })
  chance.dataset.dropChance = ''
  chanceLabel.append(english ? 'Drop %' : 'Probabilidad %', chance)
  const remove = Object.assign(document.createElement('button'), { type: 'button', textContent: '−' })
  kind.setAttribute('aria-label', english ? 'Reward' : 'Premio')
  amount.setAttribute('aria-label', english ? 'Amount' : 'Cantidad')
  item.setAttribute('aria-label', english ? 'Item' : 'Objeto')
  remove.setAttribute('aria-label', english ? 'Remove reward' : 'Quitar premio')
  for (const [id, es, en] of [['money','Pokédólares','Pokédollars'],['candy','Caramelo Raro','Rare Candy'],['tracker','Legendary Tracker','Legendary Tracker'],
    ['dust','Shiny Dust','Shiny Dust'],['balls','Poké Balls','Poké Balls'],['held','Objeto equipable','Held item']]) kind.add(new Option(english ? en : es, id))
  kind.value = reward.kind
  const updateItems = () => {
    const options = kind.value === 'held' ? Object.entries(shopItems).filter(([, product]) => product.held).map(([id, product]) => [id, product.names[Number(english)]]) :
      kind.value === 'balls' ? Object.values(shopItems).filter(product => product.ball).map(product => [product.ball, product.names[Number(english)]]) : []
    item.replaceChildren(...options.map(([id, name]) => new Option(name, id)))
    item.hidden = !options.length
    amount.max = kind.value === 'held' ? 1 : kind.value === 'money' ? 1000000 : 999
    if (amount.valueAsNumber > Number(amount.max)) amount.value = amount.max
  }
  updateItems()
  if (reward.item) item.value = reward.item
  amount.value = reward.amount
  kind.addEventListener('change', updateItems)
  remove.addEventListener('click', () => row.remove())
  row.append(kind, item, amount, chanceLabel, remove)
  list.append(row)
}
watchLocalState(localStatePath(), renderState)
