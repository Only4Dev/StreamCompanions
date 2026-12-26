import { catchesPerTP, photoChoices, trainerSummary, maxStars, wallet, titleName, secrets, regions, avatarName, ranks } from '../ui/trainer.js'

const tips={
  eggs:['Abre huevos de la tienda o de Lucky Ball. Cada huevo cuenta, incluso en un lote.','Hatch shop or Lucky Ball eggs. Each egg in a batch counts.'],
  spins:['Gira Lucky Ball. Las tiradas extra también cuentan.','Spin Lucky Ball, including bonus spins.'],
  wheel:['Participa en la ruleta del destino hasta que se reparta el resultado.','Participate in a Fate Wheel until it resolves.'],
  raids:['Derrota al jefe y entra en el reparto de recompensas de la incursión.','Beat the boss and qualify for raid rewards.'],
  crafts:['Fabrica objetos con materiales desde Fabricar.','Craft items from materials.'],
  items:['Consigue objetos equipables diferentes.','Collect different held items.'],
  dex:['Obtén especies distintas en la colección, incluidas evoluciones.','Collect different species, including evolutions.'],
  sparkles:['Consigue variantes shiny diferentes.','Collect different shiny variants.'],
  trained:['Lleva distintas entradas de tu colección al nivel 50.','Reach level 50 with different collection entries.'],
  healing:['Recupera PS de aliados en combate. Solo cuenta la curación efectiva de otros.','Restore allies’ HP. Only effective healing of others counts.'],
  tanking:['Recibe daño de rivales en combate. Se suman PS, no golpes.','Take damage from opponents. Counts HP, not hits.'],
  statuses:['Aplica estados alterados con éxito a tus rivales.','Successfully inflict status conditions on opponents.'],
  gymBadges:['Gana por primera vez a líderes distintos para reunir sus medallas.','Defeat different leaders for the first time to collect their badges.'],
  gymStages:['Vence a líderes distintos en modo Normal sin superar la etapa indicada con ningún Pokémon. Solo cuentan los gimnasios de etapa 1 o 2. Puedes volver a intentarlo aunque ya tengas la medalla.','Beat different leaders in Normal mode with every Pokémon at or below the indicated stage. Only stage 1 and 2 gyms count. You can retry after earning the badge.'],
  gymRivals:['Gana una revancha contra cada líder. Cada rival cuenta una vez.','Win rematches against different leaders. Each rival counts once.'],
  gymWins:['Gana series de revancha al mejor de tres. Puedes repetir líder.','Win best-of-three rematch series. Repeat wins count.'],
  synergy:['Gana combates con una sinergia activa en tu equipo.','Win with an active team synergy.'],
  ...Object.fromEntries(regions.map((name,i)=>['region'+i,['Reúne especies de '+name+' en tu Pokédex. Normal y shiny cuentan una vez.','Collect species from '+name+'. Normal and shiny count once.']])),
  captures:['Captura con una Ball en encuentros naturales. Los huevos, encuentros manuales y premios de jefe no cuentan.','Catch wild Pokémon in natural stream encounters. Manual spawns and boss rewards do not count.'],
  bestChain:['Captura en encuentros naturales seguidos. Si pierdes un encuentro vuelves a cero. El récord llega a 500 y la bonificación se limita a 10.','Catch in consecutive natural encounters. Missing an encounter resets the chain. The record caps at 500 and the bonus at 10.'],
  wins:['Gana combates que sumen victorias a tu ficha. No tienen que ser consecutivos.','Win battles that count toward your record. They need not be consecutive.'],
  bestRun:['Gana combates consecutivos. Una derrota reinicia la racha actual, pero conserva el récord.','Win consecutive battles. Losing resets the streak but keeps the record.'],
  hours:['Usa !summon y mantén a tu compañero invocado. Los minutos se acumulan entre sesiones. La web muestra el último tiempo sincronizado.','Use !summon and keep your companion summoned. Minutes add up across sessions. The web shows the last synced time.'],
  species:['Captura especies distintas en encuentros naturales. Una variante shiny de la misma especie no suma otra vez.','Catch different species in natural encounters. Shiny variants count as the same species.'],
  shiny:['Captura Pokémon shiny que aparezcan en encuentros naturales.','Catch shiny Pokémon that appear in natural encounters.'],
  legends:['Captura Pokémon especiales en encuentros naturales. También cuentan los del Tracker Legendario.','Catch Pokémon in legendary natural encounters.'],
  firstBall:['Captura al primer lanzamiento en encuentros naturales. No hace falta que sean consecutivos.','Catch on your first throw in natural encounters. No streak required.'],
  repeats:['Vuelve a capturar en encuentros naturales una variante que ya tengas.','Catch a variant you already own in a natural encounter.'],
  comeback:['Tras fallar un lanzamiento, captura antes de que termine ese mismo encuentro natural.','Catch after missing a throw in the same natural encounter.']
}
import {dailyGymLimit,badgeTP,rematchTP,challengeRules,gymAt} from '../ui/gym-routes.js'

export function gymGuide(en){
  const limits=Array.from({length:8},(_,i)=>challengeRules(gymAt(i),0).trainingCap).join(' · ')
  return en?`<section class="sheet" id="gym-guide">
    <h2>Gyms and badges</h2>
    <p>Save a team in Team, then open Play on the web → Gyms. Select a leader to inspect their moves and compare your teams before challenging them.</p>
    <h3>${dailyGymLimit} lives per community each day</h3>
    <p>Campaign and rematches share the same pool. Only losing a series costs one life. Wins cost none. The first side to win two rounds wins the series.</p>
    <p>Lives reset at 00:00 UTC, even if the stream stays online. Restarting the app does not refill them. Refresh the page after reset to see your new count.</p>
    <h3>Prepare your team</h3>
    <p>Your level is temporarily capped. Lower levels stay unchanged. All evolution stages can enter. For the Fair challenge, win in Normal mode with every Pokémon at or below the indicated stage. You can retry after earning the badge. Only stage 1 and 2 gyms qualify. Rematches never count. Vitamins per Pokémon from the first to the eighth gym of each region follow these caps.</p>
    <p><strong>${limits}</strong></p>
    <p>Extra points scale down proportionally for this fight only. Rematches allow 75. The first challenge uses only the leader’s own badge. Rematches use a three-badge combination. Each leader Mega Evolves one partner at the start of each rematch round. Check its new types before choosing your team. Try mixing types and adding healing or protection when two teammates share a weakness.</p>
    <h3>Rewards</h3><p>Earn a badge and ${badgeTP} TP on your first win against each leader. Beat all eight to unlock the next region. The first two rematch wins each day earn ${rematchTP} TP each (10 TP per community). Further wins count towards mastery. First badge rewards are separate. Use <code>!badges</code> or <code>!medallas</code> in chat to see your total.</p></section>`:
    `<section class="sheet" id="gym-guide">
    <h2>Gimnasios y medallas</h2>
    <p>Guarda tu formación en Equipo y entra en Jugar en web → Gimnasios. Elige un líder y abre «Analizar rival y equipos» para ver sus movimientos y comparar tus equipos antes de desafiarlo.</p>
    <h3>${dailyGymLimit} vidas al día por comunidad</h3>
    <p>La campaña y las revanchas comparten las vidas. Solo una derrota en la serie consume una vida. Gana quien consiga dos victorias. Si ganas 2–0 o 2–1, conservas tus vidas.</p>
    <p>Las vidas se renuevan a las 00:00 UTC aunque el directo siga activo. Reiniciar la app no las repone. Si dejaste la página abierta, actualízala después del reinicio para ver el nuevo saldo.</p>
    <h3>Prepara tu equipo</h3>
    <p>Si superas el nivel del gimnasio, bajas temporalmente a ese nivel. Si estás por debajo, mantienes tu nivel. Puedes participar con cualquier evolución. Puedes repetir el modo Normal para el Reto justo incluso después de ganar la medalla. Usa solo Pokémon de la etapa indicada o de una anterior. Solo cuentan los gimnasios de etapa 1 o 2. Las revanchas no cuentan. Estos son los límites de vitaminas por Pokémon del primer al octavo gimnasio de cada región.</p>
    <p><strong>${limits}</strong></p>
    <p>Si superas el límite, los puntos se reducen proporcionalmente solo para ese combate. Las revanchas permiten 75. En el primer desafío el líder usa solo su medalla. En revancha combina tres medallas. Cada líder megaevoluciona un Pokémon al comenzar cada ronda de revancha. Revisa sus tipos después de megaevolucionar antes de elegir tu equipo. Si dos compañeros comparten una debilidad, prueba un tipo mixto y añade curación o protección.</p>
    <h3>Premios</h3><p>La primera victoria frente a cada líder otorga una medalla y ${badgeTP} Trainer Points (TP). Consigue las ocho medallas para abrir la siguiente región. Las dos primeras revanchas ganadas al día dan ${rematchTP} TP cada una (10 TP por comunidad). Las demás cuentan para los logros. Las medallas se premian aparte. Escribe <code>!medallas</code> o <code>!badges</code> en el chat para consultar tu total.</p></section>`
}

export function trainerWiki(en){
  return gymGuide(en)+trainerBasics(en)
}
export function trainerBasics(en){
  return en?`<section class="sheet"><h2>Trainer guide</h2>
    <h3>Trainer Points (TP)</h3><p>Earn 1 TP per stream battle win, per defeated boss you helped beat and per ${catchesPerTP} natural catches. Achievements grant prestige only. Spend them in Shop → Ornaments. Equip up to three in Inventory → Ornaments. Converting TP to Poké Dollars is irreversible.</p>
    <h3>Prestige and progress</h3><p>Each milestone earns one permanent prestige star. Follow the rank journey to Myth at 338 stars. Secret achievements also award a star. Progress shows your trainer card. Achievements lists the next target and remaining steps. Your first star unlocks First star. Complete a track to unlock its title.</p>
    <h3>Rankings</h3><p>Compare prestige, Pokédex completion, wins and best winning streak. Standings refresh when the streamer opens or closes the app. New capture counters start when tracking begins.</p></section>`:
    `<section class="sheet"><h2>Guía del entrenador</h2>
    <h3>Puntos de entrenador (TP)</h3><p>Ganas 1 TP por victoria en el stream, 1 TP por jefe derrotado si participaste en el grupo ganador y 1 TP cada ${catchesPerTP} capturas naturales. Los logros solo dan prestigio. Compra ornamentos en Tienda y equipa hasta tres desde Inventario → Ornamentos. Convertir TP en Pokédólares es irreversible.</p>
    <h3>Prestigio y progreso</h3><p>Cada hito te da una estrella permanente de prestigio. El recorrido marca las estrellas para cada rango hasta Mito con 338. Cada logro secreto también aporta una estrella. En Progreso encuentras tu tarjeta y en Logros ves cuánto te falta para cada meta. La primera estrella desbloquea el título Primera estrella. Completa una categoría para ganar su título.</p>
    <h3>Clasificación</h3><p>Compara prestigio, especies distintas de tu Pokédex, victorias y mejor racha. Los puestos se actualizan cuando el streamer abre o cierra la app. Las capturas nuevas se cuentan desde que se activó su registro.</p></section>`
}

export function trainerPage(viewer,en,escape,community='',goalsOnly=false,viewerId='',dev=true,pokemonOption){
  const t=trainerSummary(viewer,en)
  const tx=(a,b)=>en?b:a
  if(goalsOnly){
    const date=new Intl.DateTimeFormat(en?'en-US':'es-PE',{dateStyle:'medium',timeZone:'America/Lima'})
    const cards=t.goals.map(({key,label,value,levels,done,dates})=>{
      if(Object.hasOwn(secrets,key)){
        const hint=key==='alphabet'?tx('Colección','Collection'):['rats','ghosts','synergy','babies','untouched','miracle','shield'].includes(key)?tx('Combate','Battle'):key==='rainbow'?'Lucky Ball':tx('Captura','Capture')
        return `<article class="sheet trainer-goal secret-row"><header><h3>${done?label:tx('Logro secreto','Secret achievement')}</h3><b>${done?'★':'?'}</b></header>
          <p>${done?(dates[0]?date.format(dates[0]):tx('Completado','Completed')):tx('Pista · ','Hint · ')+hint}</p></article>`
      }
      const hours=key==='hours'
      const actual=hours?t.minutes:value
      const unit=hours?60:1
      const next=levels[done]??levels.at(-1)
      const remaining=n=>hours?(n<60?n+' min':Math.floor(n/60)+' h'+(n%60?' '+n%60+' min':'')):String(n)
      const hint=key==='crafts'?tx('Reúne las 42 megapiedras fabricables. Cada piedra diferente cuenta una vez.','Collect all 42 craftable Mega Stones. Each different stone counts once.'):
        key.startsWith('master')?tx('Consigue las ocho medallas y vence a cada líder en revancha.','Earn all eight badges and beat each leader in a rematch.'):
        key==='region8'?tx('Reúne las 7 especies de Hisui y sus 16 formas regionales.','Collect the 7 Hisui species and 16 regional forms.'):
        tips[key][Number(en)]
      const finished=done===levels.length
      const left=next*unit-actual
      return `<article class="sheet achievement" data-track="${key}">
        <div><header><h3>${label}${key==='gymStages'?' · '+value+'/'+levels.at(-1):''}</h3><b>${done} / ${levels.length} ★</b></header><p>${hint}</p>
        <small>${t.legacyTitles?.includes(key)||finished?tx('Título obtenido','Title earned'):tx('Título final','Final title')} · ${titleName(key,en)}</small></div>
        <div class="goal-meter"><div class="goal-steps">${levels.map((n,i)=>`<span class="${i<done?'earned':i===done?'next':''}" title="${n}${hours?' h':''}"><b>${i<done?'★':'☆'}</b>${n>=1000000?n/1000000+'M':n===1025?(en?'1,025':'1.025'):!hours&&n>=1000?n/1000+'k':n}${hours?'h':''}</span>`).join('')}</div>
        <progress aria-label="${label}" max="${next*unit}" value="${Math.min(actual,next*unit)}"></progress>
        <header><strong>${finished?tx('Completado','Complete'):remaining(actual)+' / '+next+(hours?' h':'')}</strong>
        <span>${finished?'':tx(left===1?'Falta ':'Faltan ','Remaining · ')+remaining(left)+' · +1 ★'}</span></header>
        <details><summary>${tx('Metas y fechas','Milestones and dates')}</summary><ol>${levels.map((n,i)=>`<li><b>${i<done?'★':'☆'} ${n}${hours?' h':''}</b> · ${i<done?(dates[i]?date.format(dates[i]):tx('Conseguido','Earned')):tx('Restante · ','Remaining · ')+remaining(n*unit-actual)}</li>`).join('')}</ol></details></div></article>`
    }).join('')
    return `<section class="sheet trainer-head"><header><h2>${tx('Logros','Achievements')}</h2><strong>${t.stars} / ${maxStars}</strong></header>
    <p>${tx('Cada nivel de logro suma una estrella de prestigio para la clasificación.','Each achievement tier earns a prestige star for the ranking.')}</p></section><div class="achievement-list">${cards}</div>`
  }
  const platform=viewerId.startsWith('kick:')?'kick':viewerId.startsWith('tiktok-chat:')?'tiktok':'twitch'
  const unlocked=[...new Set([...(t.stars?['rookie']:[]),...(t.legacyTitles??[]),...t.goals.filter(g=>g.done===g.levels.length).map(g=>g.key),...(t.title?[t.title]:[])])]
  const w=wallet(t)
  const next=ranks.findIndex(r=>r.stars>t.stars)
  const index=next<0?ranks.length-1:next-1
  const selected=avatarName(t.avatar)
  const choices=Object.keys(viewer.collection??{}).flatMap(photoChoices)
  const avatar=selected??choices[0]??'Pikachu'
  if(!choices.includes(avatar))choices.unshift(avatar)
  const lang=en?'en':'es'
  return `<section class="sheet trainer-head"><div class="card-id">
    <img class="trainer-face" data-face width="76" height="76" alt="${escape(avatar)}">
    <div><small>${tx('Tarjeta de entrenador','Trainer card')}</small><h2>${escape(viewer.displayName||tx('Entrenador','Trainer'))}</h2>
    <b>${t.rank}</b><span data-card-title>${titleName(t.title,en)}</span></div></div>
    <div class="rank-track"><header><b>${tx('Prestigio','Prestige')} · ${t.stars} ★</b><span>${next<0?tx('Rango máximo','Top rank'):tx(ranks[next].stars-t.stars===1?'Falta ':'Faltan ','Remaining · ')+(ranks[next].stars-t.stars)+' ★ → '+ranks[next][lang]}</span></header>
    <div class="road-controls"><button type="button" data-road-step="-1" aria-label="${tx('Rango anterior','Previous rank')}">‹</button><div class="rank-road" data-road tabindex="0" aria-label="${tx('Recorrido de rangos','Rank journey')}">${ranks.map((r,i)=>{
      const fill=i===ranks.length-1?0:Math.max(0,Math.min(100,100*(t.stars-r.stars)/(ranks[i+1].stars-r.stars)))
      return `<div class="station" style="--progress:${fill}%" ${i===index?'aria-current="step"':''} ${i<=index?'data-earned':''}><b>${r.stars} ★</b><i>${i===index?'◆':i<index?'✓':'◇'}</i><span>${r[lang]}</span></div>`
    }).join('')}</div>
    <button type="button" data-road-step="1" aria-label="${tx('Rango siguiente','Next rank')}">›</button></div></div>
  ${dev?`<form data-title method="post" action="/live/action?${escape(new URLSearchParams({community,platform}))}" class="toolbar">
    <input type="hidden" name="action" value="trainer"><input type="hidden" name="id" value="${crypto.randomUUID()}">
    <label>Avatar <select name="avatar" data-picker="pokemon">${choices.map(name=>pokemonOption?.(name,undefined,name===avatar,viewer.collection?.[name.split(' · ')[0]]??0,true)??`<option>${escape(name)}</option>`).join('')}</select></label>
    <label>${tx('Título','Title')} <select name="order">${['x',...unlocked].map(k=>`<option value="!tp1 ${w.revision} title ${k}" ${k===t.title?'selected':''}>${titleName(k,en)||tx('Sin título','No title')}</option>`).join('')}</select></label>
    <button data-save-card>${tx('Guardar tarjeta','Save card')}</button><span role="status"></span></form>
    <script type="module" src="/assets/portal-static-v4/trainer-title.js"></script>
    <p>${tx('Saldo','Balance')} · ${w.balance} TP · <a href="/?${escape(new URLSearchParams({community,tab:'goals'}))}">${tx('Ver logros','View achievements')}</a></p>`:''}
  ${t.legacyCatches?'<p class="meta">'+tx('Capturas reconocidas al migrar','Catches credited on migration')+' · '+t.legacyCatches+'</p>':''}
  <dl class="overview-stats">${[[tx('Capturas','Catches'),t.captures],[tx('Cadena de captura actual','Current catch chain'),t.chain],[tx('Victorias','Wins'),t.wins],[tx('Derrotas','Losses'),t.losses],[tx('Mejor racha de victorias','Winning streak record'),t.bestRun],[tx('Especies capturadas','Species caught'),t.species],[tx('Tiempo invocado','Time summoned'),t.hours+' h '+t.minutes%60+' min']].map(([label,n])=>`<div><dt>${label}</dt><dd>${n}</dd></div>`).join('')}</dl>
  <p>${tx('Bonificación de cadena','Chain bonus')} · +${Math.min(10,t.chain)} ${tx('puntos de captura','catch percentage points')} · +${Math.min(10,t.chain)}% EXP</p>
  <p class="meta">${tx('Consulta tu tarjeta en el chat con','Show your card in chat with')} <code>!trainercard</code></p></section>`
}

export const trainerStyles=`
.rank-track{padding:18px;border-radius:16px;background:linear-gradient(125deg,#172748,#413365);color:#fff;margin:16px 0}
.achievement-list{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;margin-top:16px}
.achievement-list .sheet{min-width:0;margin:0}
.achievement{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.35fr);gap:24px;align-items:center}
.achievement h3,.achievement-list p{margin:0}
.achievement p{margin:8px 0;line-height:1.45}
.achievement header,.secret-row{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.achievement header b,.goal-steps .earned{background:#ffdc84;color:#322845;border-radius:9px;padding:4px 7px}
.goal-steps{display:grid;grid-template-columns:repeat(10,minmax(0,1fr));gap:4px}
.goal-steps span,.goal-steps .earned{display:grid;text-align:center;background:#8585ad24;border-radius:8px;padding:5px 0;font-size:12px;font-weight:700;align-content:center}
.goal-steps .earned{background:#ffdc84}
.goal-steps b{font-size:19px}
.goal-steps .next{box-shadow:inset 0 0 0 2px #45c39d}
.goal-meter progress{width:100%;height:13px;accent-color:#249877;margin:10px 0}
.goal-meter details{margin-top:8px;font-size:14px}
.goal-meter summary{cursor:pointer}
.goal-meter ol{list-style:none;padding:0;line-height:1.8}
.trainer-face{cursor:pointer}
@media(max-width:840px){.achievement{grid-template-columns:minmax(0,1fr);gap:14px}}
@media(max-width:510px){.goal-steps{grid-template-columns:repeat(5,minmax(0,1fr))}.goal-meter header{font-size:14px}}
.gym-view{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(280px,1fr);gap:16px;align-items:start;overflow-wrap:anywhere}
.gym-view .sheet{min-width:0;margin:0}
@media(max-width:760px){.gym-view{grid-template-columns:minmax(0,1fr)}}
.card-id{display:flex;gap:16px;align-items:center;overflow-wrap:anywhere}
.card-id>div:last-child{min-width:0}
[data-card-title]:not(:empty)::before{content:" · "}.card-id small{text-transform:uppercase;letter-spacing:.08em}
.trainer-face{flex:none;width:76px;aspect-ratio:1;border-radius:20px;background:#89e4cd;image-rendering:pixelated;box-shadow:0 0 0 3px #78d5c3}
.rank-road{display:flex;overflow-x:auto;cursor:grab;user-select:none;overscroll-behavior-x:contain;scrollbar-width:none;touch-action:pan-x pan-y;padding:16px 0 10px;margin-bottom:10px}
.road-controls{display:grid;grid-template-columns:40px minmax(0,1fr) 40px;align-items:center;gap:4px}.road-controls button{font-size:26px;min-height:44px;padding:0}.rank-road::-webkit-scrollbar{display:none}
.rank-road:active{cursor:grabbing}
.station{flex:0 0 108px;display:grid;justify-items:center;gap:7px;position:relative;color:#cecee7;font-size:13px}
.station i{display:grid;place-items:center;border:2px solid #8784ad;border-radius:50%;width:30px;height:30px;background:#272541;font-style:normal;font-weight:bold;z-index:1}
.station:not(:last-child) i:after{content:"";position:absolute;left:calc(50% + 17px);height:5px;width:74px;background:linear-gradient(90deg,#ffcf69 var(--progress),#726e94 var(--progress))}
.station[data-earned] i{background:#8bead0;color:#172748;border-color:#8bead0}
.station[aria-current] i{background:#ffdc83;border-color:#ffeab1;box-shadow:0 0 14px #ffc96188}
.station[aria-current]{color:#ffdb80;font-weight:bold}
.trainer-tabs{margin:12px 0}
[data-title] select{max-width:100%}
[data-title] label{max-width:100%;display:grid;gap:6px}
.trainer-head.trainer-head header strong,.trainer-grid .trainer-goal header b{color:#16273c;background:#88e6cb}
.trainer-head .overview-stats{grid-template-columns:repeat(auto-fit,minmax(min(120px,100%),1fr))}
.trainer-head .overview-stats>div:last-child:nth-child(odd){grid-column:1/-1;display:flex;gap:16px;align-items:center;flex-wrap:wrap}
.trainer-head .overview-stats>div:last-child dd{white-space:nowrap;margin:0;font-size:1.3rem}
[data-buy]{margin-top:12px}
@media(max-width:520px){.trainer-head .overview-stats>div:last-child:nth-child(odd){grid-column:1/-1}}
.rank-line{display:grid;grid-template-columns:3em minmax(0,1fr) auto;align-items:center;gap:10px;padding:14px 4px;border-bottom:1px solid #8997af55;overflow-wrap:anywhere}
.rank-line[data-self]{border-left:5px solid #52ceaa;padding-left:10px}
.rank-line strong{border-radius:10px;background:#293552;color:#ffda82;padding:6px 10px}
.orn-dialog{width:min(500px,94vw);box-sizing:border-box;max-height:86dvh;overflow:auto;border:2px solid #6174a1;border-radius:20px;background:#202442;color:#fff;padding:16px}
.orn-dialog::backdrop{background:#070f24b8}
.orn-dialog header,.orn-actions{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.orn-dialog h3{margin:0;color:white}
.orn-art{display:block;width:100%;max-width:360px;margin:10px auto;border-radius:14px;background:radial-gradient(#324875,#10162e)}
.orn-slots{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:16px auto;max-width:380px}
.orn-slots button{display:grid;place-items:center;aspect-ratio:1;width:100%;min-width:0;padding:4px;white-space:normal;overflow-wrap:anywhere;font-size:.83rem}
.orn-slots canvas{display:block;width:100%;max-width:90px}
.orn-types{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin:12px 0}
.orn-types button{min-width:0;padding:6px 2px;min-height:48px;font-size:.85rem;white-space:normal;overflow-wrap:anywhere}
.orn-types small{display:block;font-size:.74rem;margin-top:2px}
.orn-types button[aria-pressed=true]{background:#204e48;border-color:#80efcf;color:white}
.orn-types button:disabled{opacity:1;color:#c0c2d3;background:#292e47;box-shadow:none}
.orn-types+small:not(:empty){display:block;margin:8px 0}
.orn-picker{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:12px 0}
.orn-picker button{min-width:0;padding:6px;overflow-wrap:anywhere;white-space:normal}
.orn-picker canvas{max-width:100%;display:block;margin:auto}
@media(max-width:460px){.orn-picker,.orn-types{grid-template-columns:repeat(2,minmax(0,1fr))}}
[data-orn-root] form{margin:0}
[data-orn-root] button{min-height:44px}
[data-orn-root] [data-feedback]:not(:empty){position:sticky;top:6px;z-index:3;background:#22395a;color:white;padding:10px;border-radius:12px}
[data-catalog] button{width:100%;margin-top:6px}
.holiday-shop{margin-top:22px;border-color:#e8c16e;background:linear-gradient(135deg,#103e40,#18203e);color:#fff6e2}
.holiday-shop>h2{color:#ffe4a4;margin:0}
.holiday-shop>p{margin:8px 0}
.holiday-shop [data-buy] button:not(:disabled){background:#ffe19c;color:#322339;border-color:#896231}
.holiday-shop{min-width:0;max-width:100%;box-sizing:border-box}
.festive-strip{display:flex;gap:12px;overflow-x:auto;overscroll-behavior-x:contain;padding:6px 4px 14px;cursor:grab;user-select:none}
.festive-strip .festive-tile{display:block;flex:0 0 172px;padding:6px 8px 12px;cursor:inherit;white-space:normal;font-size:14px}
.festive-strip .festive-tile[aria-pressed=true]{border-color:#ffe090;box-shadow:0 0 0 2px #ffe090}
.festive-strip canvas{margin:0 0 6px;pointer-events:none}
.festive-strip:active{cursor:grabbing}
:is([data-catalog],[data-festive]) .trainer-goal{display:flex;flex-direction:column}
[data-catalog] h3{font-size:1.05rem}

.trainer-head header,.trainer-goal header,.trainer-goal li{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.trainer-head h2,.trainer-goal h3{margin:0;overflow-wrap:anywhere}
.trainer-head header strong,.trainer-goal header b{background:var(--mint);color:#222840;padding:5px 10px;border:2px solid var(--line);border-radius:12px}
.trainer-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr));gap:16px;margin:18px 0}
.trainer-grid .trainer-goal{margin:0;min-width:0}
.trainer-goal progress{width:100%;accent-color:#24875a;height:16px;margin-top:12px}
.trainer-goal ol{padding:0;margin:0}
.trainer-goal li{padding:8px 0;border-top:1px solid #9298a766;color:var(--muted);font-size:.9rem}
.trainer-goal .earned{color:inherit;font-weight:700}
.trainer-goal .trainer-new{background:var(--mint);color:#222840;border-radius:6px;padding:2px 6px;font-size:.75rem}
.trainer-head [hidden]{display:none}
.trainer-head summary{cursor:pointer;font-weight:700}
`


export async function leaderboard(db,community,self,param,en,escape,metric){
  const labels=en?{stars:'Prestige',species:'Pokédex',wins:'Wins',bestRun:'Winning streak'}:
    {stars:'Prestigio',species:'Pokédex',wins:'Victorias',bestRun:'Mejor racha'}
  if(!Object.hasOwn(labels,metric))metric='stars'
  const page=Math.min(10000,Math.max(1,Math.trunc(Number(param))||1))
  const {results}=await db.prepare(`SELECT json_extract(v.payload,'$.displayName') AS name,
    v.viewer_id=? AS mine, json_extract(e.value,'$[1]') AS score,json_extract(e.value,'$[2]') AS place,
    json_array_length(r.pages) AS total
    FROM community_rankings r CROSS JOIN json_each(json_extract(r.pages,?)) e
    JOIN viewer_progress v ON v.community_id=r.community_id AND v.viewer_id=json_extract(e.value,'$[0]')
    WHERE r.community_id=? AND r.metric=? ORDER BY e.key`).bind(self,'$['+(page-1)+']',community,metric).all()
  const link=(n,label,k=metric,current=false)=>`<a ${current?'aria-current="page"':''} class="button" href="/?${escape(new URLSearchParams({community,tab:'ranking',metric:k,p:n}))}">${label}</a>`
  return `<section class="sheet"><div class="rank-track"><b>${en?'Community ranking':'Clasificación de la comunidad'}</b>
    <p>${en?'Updated when the streamer opens or closes the app.':'Se actualiza cuando el streamer abre o cierra la app.'}</p></div>
    <nav class="tabs">${Object.entries(labels).map(([k,label])=>link(1,label,k,k===metric)).join('')}</nav>
    <p>${labels[metric]}${metric==='species'?(en?' · Unique species in your collection, including evolutions. Duplicates and shiny copies count once.':' · Especies distintas de tu colección, incluidas evoluciones. Repetidos y copias shiny cuentan una sola vez.'):''}</p>
    ${results.map(r=>`<div class="rank-line" ${r.mine?'data-self':''}><b>${['','🥇','🥈','🥉'][r.place]||'#'+r.place}</b><span>${escape(r.name||'—')}${r.mine?(en?' · You':' · Tú'):''}</span><strong>${metric==='stars'?'★ ':''}${r.score}</strong></div>`).join('')||(en?'No entries':'Sin resultados')}
    <div class="toolbar">${page>1?link(page-1,en?'Previous':'Anterior'):''}${results[0]?.total>page?link(page+1,en?'Next':'Siguiente'):''}</div></section>`
}
