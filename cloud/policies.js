export function policies(path, en) {
  const privacy = path === '/privacy'
  const title = privacy ? (en ? 'Privacy Policy' : 'Política de privacidad') : (en ? 'Terms of Service' : 'Términos de servicio')
  const sections = privacy ? (en ? [
    ['What we store', 'Stream Companions stores account identifiers and usernames from connected platforms, community membership, game progress, inventory and game activity. The portal also uses cookies for sign-in, account linking, language and theme.'],
    ['TikTok Login Kit', 'We use the application-scoped TikTok identifier to sign you in and the TikTok username to identify a streamer channel or verify a request to link LIVE chat progress. If you link LIVE progress, we also store the chat account identifier.'],
    ['Kick chat', 'During an active game, the desktop app can read the public chat of the linked Kick channel to recover game commands missed by the official webhook. The fallback sends the game command, sender identifier and visible name to the portal for processing.'],
    ['How we use and display data', 'We use this information to operate the game, sync your progress and handle account linking. Your display name and game actions may appear in the community’s chat, stream overlay or game activity. The desktop app keeps a local copy of community progress and the portal is hosted on Cloudflare.'],
    ['Your choices and contact', 'Use Linked accounts to disconnect a sign-in method or choose Delete my data to delete your Stream Companions account and game progress. The desktop app receives the deletion when it reconnects. Unlinking a sign-in method preserves game progress. For privacy questions contact the project maintainer through the GitHub profile below.']
  ] : [
    ['Qué guardamos', 'Stream Companions guarda identificadores y nombres de usuario de las plataformas conectadas, comunidades, progreso, inventario y actividad del juego. El portal usa cookies para iniciar sesión, vincular cuentas y guardar el idioma y el tema.'],
    ['TikTok Login Kit', 'Usamos el identificador de TikTok asignado a la app para iniciar sesión y el nombre de usuario para identificar el canal del streamer o verificar la vinculación del progreso del chat LIVE. Si vinculas tu progreso del LIVE, guardamos también el identificador de tu cuenta en el chat.'],
    ['Chat de Kick', 'Durante una partida activa, la app puede leer el chat público del canal de Kick vinculado para recuperar comandos del juego que no lleguen por el webhook oficial. El respaldo envía el comando, el identificador del remitente y su nombre visible al portal para procesarlos.'],
    ['Cómo usamos y mostramos los datos', 'Usamos estos datos para operar el juego, sincronizar el progreso y vincular cuentas. Tu nombre visible y las acciones del juego pueden aparecer en el chat, el overlay del directo o la actividad de la comunidad. La app de escritorio mantiene una copia local del progreso de la comunidad y el portal está alojado en Cloudflare.'],
    ['Tus opciones y contacto', 'En Cuentas vinculadas puedes desvincular un acceso o elegir Eliminar mis datos para borrar tu cuenta de Stream Companions y tu progreso. La app de escritorio recibe el borrado cuando vuelve a conectarse. Desvincular un acceso conserva el progreso. Para consultas de privacidad, contacta con el responsable del proyecto mediante el perfil de GitHub que aparece abajo.']
  ]) : (en ? [
    ['Using the service', 'Stream Companions is a community game operated alongside participating livestreams. By using it, you agree to follow the rules of the streaming platform and the community where you play.'],
    ['Fair play', 'Use the game controls as provided. Abusive automation, impersonation and interfering with other players’ accounts or progress may result in restricted access.'],
    ['Game progress and availability', 'Game items and currency are virtual and have no cash value. Features, rules and availability can change as the project is maintained. Streamers can reset progress within their own communities.'],
    ['Project and contact', 'Stream Companions is a non-commercial open-source fan project. Third-party names and assets belong to their respective owners. Contact the project maintainer through the GitHub profile below.']
  ] : [
    ['Uso del servicio', 'Stream Companions es un juego de comunidad que acompaña a directos participantes. Al usarlo, aceptas seguir las reglas de la plataforma de streaming y de la comunidad donde juegas.'],
    ['Juego limpio', 'Usa los controles del juego disponibles. La automatización abusiva, la suplantación y la interferencia con cuentas o progreso de otros jugadores pueden dar lugar a restricciones de acceso.'],
    ['Progreso y disponibilidad', 'Los objetos y la moneda del juego son virtuales y carecen de valor monetario. Las funciones, reglas y disponibilidad pueden cambiar durante el mantenimiento del proyecto. Los streamers pueden restablecer el progreso de sus propias comunidades.'],
    ['Proyecto y contacto', 'Stream Companions es un proyecto de fans de código abierto y sin fines comerciales. Los nombres y recursos de terceros pertenecen a sus titulares. Contacta con el responsable del proyecto mediante el perfil de GitHub que aparece abajo.']
  ])
  return '<section class="sheet"><h1>' + title + '</h1>' + sections.map(([heading, copy]) =>
    '<section><h2>' + heading + '</h2><p>' + copy + '</p></section>').join('') +
    '<div class="tabs"><a href="https://github.com/Only4Dev">Only4Dev · GitHub</a></div></section>'
}

export function policyLinks(en) {
  const lang = en ? 'en' : 'es'
  return '<footer class="tabs" style="flex-wrap:wrap" aria-label="' + (en ? 'Site information' : 'Información del sitio') + '">' +
    '<a href="/?tab=about&amp;lang=' + lang + '">' + (en ? 'About' : 'Acerca de') + '</a>' +
    '<a href="/terms?lang=' + lang + '">' + (en ? 'Terms of Service' : 'Términos de servicio') + '</a>' +
    '<a href="/privacy?lang=' + lang + '">' + (en ? 'Privacy Policy' : 'Política de privacidad') + '</a>' +
    '<a href="https://github.com/Only4Dev/StreamCompanions/blob/main/RELEASE_ASSURANCE.md">' + (en ? 'Release evidence' : 'Evidencia de distribución') + '</a>' +
    '<div class="coffee-note" style="display:flex;flex-wrap:wrap;align-items:center;gap:12px 18px;flex-basis:100%;margin-top:12px">' +
    '<a class="button" style="display:inline-flex;align-items:center;justify-content:center;gap:10px;min-height:48px;padding:9px 18px;background:#ffcb78;color:#222840;border-color:#222840;box-shadow:2px 3px 0 #222840" href="https://ko-fi.com/onlydev" target="_blank" rel="noopener noreferrer">' +
    '<img src="/assets/kofi-cup.png" width="32" height="26" alt="Ko-fi">' +
    (en ? 'Buy me a coffee' : 'Regálame un café') + '</a>' +
    '<small>' + (en ? 'A voluntary tip for my work as a developer.' : 'Un aporte voluntario para apoyar mi trabajo como desarrollador.') +
    '</small></div></footer>'
}
