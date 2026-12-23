import {staticPortalDirectory as base} from './static-portal.js'

const paths={
 chat:'M4 4h24v17H14l-7 6v-6H4z M10 10h12M10 15h7',
 person:'M22 10a6 6 0 1 1-12 0 6 6 0 1 1 12 0M5 28v-3c0-9 22-9 22 0v3z',
 ball:'M29 16a13 13 0 1 1-26 0 13 13 0 1 1 26 0M3 16h8m10 0h8M21 16a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
 team:'M4 4h9v9H4zM19 4h9v9h-9zM4 19h9v9H4zM19 19h9v9h-9z',
 gym:'M16 2 28 9v14l-12 7-12-7V9z M10 16l4 4 8-9',
 screen:'M3 5h26v17H3zM16 22v5M10 27h12M12 10l8 4-8 4z'
}
const icon=key=>`<svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[key]}"/></svg>`

const files=`<link rel="stylesheet" href="${base}welcome.css"><script type="module" src="${base}welcome.js"></script>`
export function welcome(mode,en){
 const tr=(es,english)=>en?english:es
 const copy=cmd=>`<button type="button" data-sc-copy><code>${cmd}</code><span>${tr('Copiar','Copy')}</span></button>`
 if(mode!=='host'){
  const choose=mode==='choose'
  const title=tr('Tu primera aventura','Your first adventure')
  return files+`<button type="button" class="sc-start" data-start>${tr('Cómo empezar','Get started')}</button>
    <dialog class="sc-window" data-onboard="${mode}" aria-labelledby="sc-start-title">
    <h2 id="sc-start-title">${title}</h2>
    ${choose?`<p>${tr('Ya estás registrado. Elige al streamer con quien quieres jugar. Cada comunidad tiene su propio álbum y progreso.','You have joined. Choose the streamer you want to play with. Each community has its own album and progress.')}</p>`:
    `<h3>${icon('chat')} 1 · ${tr('Regístrate en el chat','Join in chat')}</h3>
    <p>${tr('En el directo, envía el comando en el chat del streamer. En Twitch, sigue primero al canal.','Send this command in the streamer’s live chat. On Twitch, follow the channel first.')}</p>
    ${copy('!poke join')}<span role="status"></span>
    <h3>${icon('person')} 2 · ${tr('Elige tu comunidad','Choose your community')}</h3>
    <p>${tr('Entra con la misma cuenta del chat y selecciona al streamer para abrir tu álbum.','Sign in with the same chat account and choose the streamer to open your album.')}</p>`}
    <button type="button" data-sc-done>${choose?tr('Elegir comunidad','Choose community'):tr('Entendido','Got it')}</button>
    </dialog>`
 }
 const title=tr('Prepara tu directo','Set up your stream')
 const steps=[
  ['screen',tr('Instala','Install'),tr('Extrae el ZIP de Windows x64 en su propia carpeta. Abre Stream Companions.exe desde esa carpeta y conserva los archivos que lo acompañan.','Extract the Windows x64 ZIP to its own folder. Run Stream Companions.exe from there and keep its companion files in place.')],
  ['person',tr('Conecta','Connect'),tr('Abre Stream Companions en el PC del directo. Usa Conectar Twitch o Vincular Kick en el portal. Comprueba que el chat esté conectado.','Open Stream Companions on your streaming PC. Use Connect Twitch or Link Kick on the portal. Check that chat is connected.')],
  ['screen',tr('Añade la fuente','Add the source'),tr('Pulsa Iniciar juego. En Fuentes, copia el enlace de compañeros invocados. En OBS o Streamlabs añade una fuente de navegador, pega la URL y usa 1920 × 550.','Select Start game. In Sources, copy the summoned companions link. Add a browser source in OBS or Streamlabs, paste the URL and set 1920 × 550.')],
  ['chat',tr('Verifica','Verify'),tr('Añade Encuentros salvajes por separado. Previsualiza ambas fuentes y mantén la app abierta. Pide a un espectador que se registre e invoque un compañero.','Add Wild encounters separately. Preview both sources and keep the app open. Have a viewer join and summon a companion.')]
 ]
 return `<link rel="stylesheet" href="${base}welcome.css"><script type="module" src="${base}welcome.js"></script>
 <details class="sc-guide" data-guide-mode="host">
 <summary>${icon('screen')} ${title}</summary>
 <div class="sc-route">${steps.map(([key,label],i)=>`<button type="button" data-stage="${i}" aria-pressed="${!i}">${icon(key)}<span>${i+1} · ${label}</span></button>`).join('')}</div>
 ${steps.map(([,label,text,action],i)=>`<section data-sc-step><strong>${label}</strong><p>${text}</p>${action??''}</section>`).join('')}
 <footer><span role="status"></span><button type="button" data-sc-next hidden>${tr('Siguiente','Next')} →</button></footer></details>`
}
