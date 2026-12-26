import {medals} from '../ui/badge-rules.js'
import {megaForms,megaName} from '../ui/megas.js'
import {battleSpecies,moves} from '../dev/battle.js'
import {typeChart} from '../dev/national-stats.js'
import {leaderEntries} from '../desktop/gym-plans.js'
import {regionTotal,rematchPaid,dailyRematchTP,fairStage,stageWins,rematchWins,rematchMega,dailyGymLimit,gymRemaining,challengeRules,gymCount,routes,roster,stage,badgeTP,rematchTP,gymAt} from '../ui/gym-routes.js'
import {teamBook,pokemonId,speciesName} from './movesets.js'
import {level} from '../ui/levels.js'
import {wallet} from '../ui/trainer.js'
import {slotVariant,hiddenSpecies} from '../ui/variant-data.js'

const themes={rock:['Roca','#c19762'],water:['Agua','#458ad6'],electric:['Eléctrico','#e8ae27'],grass:['Planta','#54ac6b'],poison:['Veneno','#9864ca'],psychic:['Psíquico','#e25e96'],fire:['Fuego','#d45441'],ground:['Tierra','#bb7b45'],flying:['Volador','#6aa6cb'],bug:['Bicho','#8bad3d'],normal:['Normal','#a08683'],ghost:['Fantasma','#6954be'],fighting:['Lucha','#b24b57'],steel:['Acero','#60929c'],ice:['Hielo','#4fbac1'],dragon:['Dragón','#5945d0'],fairy:['Hada','#d564b9'],dark:['Siniestro','#704e76']}
const assets='/assets/portal-static-v4/'
const face=id=>assets+'faces/'+id+'.png'
const paths=[
 [[22,27],[56,19],[78,49],[31,42],[47,71],[56,41],[20,85],[14,58]],
 [[28,18],[52,20],[84,36],[64,47],[82,74],[45,84],[17,79],[21,58]],
 [[16,15],[42,27],[77,35],[58,49],[83,63],[56,86],[43,70],[18,76]],
 [[17,18],[42,34],[76,19],[86,47],[60,58],[86,75],[51,88],[20,76]],
 [[31,15],[72,16],[86,34],[53,43],[82,59],[74,81],[24,80],[13,54]],
 [[20,18],[49,13],[82,21],[86,48],[77,72],[51,85],[24,71],[15,47]],
 [[20,24],[43,30],[83,14],[71,28],[83,73],[50,55],[26,70],[17,84]],
 [[22,19],[50,32],[83,19],[81,50],[65,77],[34,88],[15,78],[17,44]],
 [[16,20],[38,14],[68,14],[87,34],[85,63],[63,80],[27,76],[14,43]]
]

const badge=(g,earned)=>`<img width="36" height="36" style="object-fit:contain;opacity:${earned?1:.52}" src="${assets}medals/b${g.index}.png" alt="">`

export function gymPage(community,raw,en,escape,viewer={},viewerId='',requested,online=true){
 const t=viewer.trainer,progress=gymCount(t),unlocked=Math.min(8,Math.floor(progress/8))
 const region=/^[0-8]$/.test(requested)&&Number(requested)<=unlocked?Number(requested):unlocked
 const points=paths[region]
 const route=routes[region],done=Math.max(0,Math.min(8,progress-region*8))
 const tx=(es,english)=>en?english:es
 const book=teamBook(raw),cleared=new Set(rematchWins(t)),qualified=new Set(stageWins(t))
 const href=(tab,extra={})=>'/?'+escape(new URLSearchParams({community,tab,...extra}))
 const lineups=['A','B','C'].map(key=>[key,book[key].filter(s=>s?.pokemon).slice(0,4).map(s=>{
   const id=pokemonId(s.pokemon),xp=viewer.collection?.[s.pokemon]
   const v=hiddenSpecies.find(a=>a.name===s.pokemon.replace(/ ✦$/,''))??slotVariant(t,id,s.form)
   return {name:s.pokemon+(v?.label?' · '+v.label:''),id,types:v?.types??battleSpecies(id)?.[2]??[],stage:stage(id),rank:level(xp??0),owned:xp!==undefined,
     src:assets+'faces/'+id+(v?'-alt'+v.code:'')+(s.pokemon.endsWith(' ✦')?'-s':'')+'.png'}
 })])
 const platform=viewerId.startsWith('kick:')?'kick':viewerId.startsWith('tiktok-chat:')?'tiktok':'twitch'
 const remaining=gymRemaining(t)
 const total=regionTotal(t,region),paid=rematchPaid(t)
 const percent=(total*100/16).toLocaleString(en?'en':'es',{maximumFractionDigits:2})
 const briefing=g=>{
   const opening=leaderEntries(g)
   const types=[...new Set(opening.flatMap(a=>a.selectedMoves.map(k=>moves[k]).filter(m=>m.power>0).map(m=>m.type)))]
   const names=arr=>arr.map(k=>en?k:themes[k]?.[0]??k).join(', ')
   return `<details class="g-intel"><summary>${tx('Analizar rival y equipos','Scout opponent and teams')}</summary>
   <p>${tx('Ataques de la formación inicial','Opening attack types')} · ${names(types)}</p>
   ${opening.map(a=>`<p><b>${escape(speciesName(a.id))}</b> · ${a.selectedMoves.map(k=>escape(en?moves[k].nameEn??k:moves[k].name??k)).join(' · ')}</p>`).join('')}
   ${lineups.filter(([,slots])=>slots.length).map(([key,slots])=>{
     const risk=types.filter(type=>slots.filter(s=>s.types.reduce((m,d)=>m*(typeChart[type+':'+d]??1),1)>1).length>=2)
     const invalid=slots.some(s=>!s.owned)
     return `<p><b>${tx('Equipo','Team')} ${key}</b> · ${invalid?tx('No disponible','Unavailable'):risk.length?tx('Debilidad compartida','Shared weakness')+' · '+names(risk):tx('Sin debilidades compartidas','No shared weaknesses')}</p>`
   }).join('')}
   <small>${tx('Compara tipos base contra ataques normales. Las habilidades, el clima y los objetos pueden cambiar el resultado.','Base types against regular moves. Abilities, weather and items can change the outcome.')}</small></details>`
 }
 const last=t?.gymResult
 const summary=last?gymAt(last.index):null
 const rounds=last?.rounds??(last?[last]:[])

 const teamsFor=g=>{
   const limit=fairStage(g)
   const states=lineups.map(([key,slots])=>{
     const missing=slots.filter(m=>!m.owned)
     const over=slots.filter(m=>m.stage>limit)
     const names=list=>list.map(m=>escape(m.name)).join(', ')
     const reasons=[]
     if(!slots.length)reasons.push(tx('Equipo vacío. Guarda Pokémon en Equipo.','Empty team. Save Pokémon in Team.'))
     if(missing.length)reasons.push(tx('Fuera de tu colección','Missing from your collection')+' · '+names(missing))
     const hint=!limit||qualified.has(g.index)?'':over.length?
       tx('Puedes combatir. Para completar el reto, cambia estos Pokémon','You can battle. For the challenge, replace')+' · '+names(over):
       tx('✓ Este equipo cumple el Reto justo','✓ This team qualifies for the Fair challenge')
     return {key,slots,reason:reasons.join(' '),hint}
   })
   const selected=states.find(x=>x.key===book.active&&!x.reason)??states.find(x=>!x.reason)??states.find(x=>x.slots.length)??states[0]
   return `<h3>${tx('Tu equipo','Your team')}</h3>
   <div class="g-presets" role="group" aria-label="${tx('Equipo para esta serie','Team for this series')}">
   ${states.map(x=>`<button type="button" data-preset="${x.key}" aria-pressed="${x===selected}" class="${x.reason?'g-invalid':''}">${tx('Equipo','Team')} ${x.key}<small>${!x.slots.length?tx('Vacío','Empty'):x.reason?tx('No apto','Ineligible'):tx('Apto','Eligible')}</small></button>`).join('')}</div>
   <div aria-live="polite">${states.map(x=>`<div data-lineup="${x.key}" ${x===selected?'':'hidden'}>
   ${x.reason?`<p class="g-reason">${x.reason}</p>`:x.hint?`<p class="g-hint">${x.hint}</p>`: ''}
   <div class="g-grid">${x.slots.map(m=>`<div class="g-member ${!m.owned?'g-over':''}"><img width="40" height="40" src="${m.src}" alt=""><span>${escape(m.name)}<small>Lv. ${m.rank}${m.rank>g.cap?' → '+g.cap:''} · ${tx('Etapa','Stage')} ${m.stage}</small></span></div>`).join('')}</div></div>`).join('')}</div>`
 }
 return `<link rel="stylesheet" href="${assets}gym.css?v=6">
 <div data-gym-panel data-revision="${wallet(t).revision}">
 <nav class="g-regions">${routes.map((r,i)=>i<=unlocked?`<a href="${href('gyms',{league:i})}" ${i===region?'aria-current="page"':''}>${r.name}</a>`:`<button disabled title="${tx('Completa','Complete')} ${routes[i-1].name}">◇ ${r.name}</button>`).join('')}</nav>
 <section class="gym-view">
 <article class="sheet"><div class="g-heading"><h2>${route.name}</h2><b>${percent}% · ${tx('Maestro de '+route.name,route.name+' master')}</b></div>
 <progress max="16" value="${total}" aria-label="${route.name}" style="display:block;width:100%;height:16px;accent-color:#43c9ac"></progress>
 <small>${tx('Medallas','Badges')} ${done}/8 · ${tx('Revanchas ganadas','Rematches won')} ${total-done}/8</small>
 <div class="g-pass"><a class="g-guide" href="${href('wiki',{topic:'gyms'})}">${tx('Guía de gimnasios','Gym guide')}</a><br><b>${tx('Vidas','Lives')} · ${remaining}/${dailyGymLimit} · ${tx('TP de revancha hoy','Rematch TP today')} ${paid}/${dailyRematchTP}</b>
 <small>${tx('Cada serie perdida cuesta una vida. Reinicio a las 00:00 UTC.','Each lost series costs one life. Resets at 00:00 UTC.')}</small>
 ${remaining?'':`<a href="${href('gyms',{league:region})}">${tx('Actualizar tras el reinicio','Refresh after reset')}</a>`}</div>
 ${!progress&&!last?`<p>${tx('Para empezar, guarda tu equipo y selecciona a Brock en el mapa. Puedes revisar sus ataques antes de desafiarlo.','Save a team and select Brock on the map. You can review his moves before challenging him.')}</p>`:''}
 <div class="g-map" style="aspect-ratio:${region?'1':'3/2'};background-image:url(${assets}gym-${region===0?'kanto':region}.webp)">
 <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="${points.map(p=>p.join(',')).join(' ')}" fill="none" stroke="#fff9d7" stroke-width=".6" stroke-dasharray="1 1" /></svg>
 ${route.leaders.map((g,i)=>{
   const checks=cleared.has(g.index)?'✓✓':i<done?'✓':''
   const state=i>done?tx('Bloqueado','Locked'):checks==='✓✓'?tx('Revancha ganada','Rematch won'):checks?tx('Medalla ganada','Badge earned'):tx('Disponible','Available')
   return `<button class="g-pin ${i>done?'g-locked':''}" data-gym="${i}" aria-label="${g.name} · ${g.city} · ${state}" title="${g.name} · ${g.city}" style="left:${points[i][0]}%;top:${points[i][1]}%;--gem:${themes[g.type][1]}" ${done===i?'aria-current="step"':''}>${badge(g,i<=done)}${checks?'<b>'+checks+'</b>':''}</button>`
 }).join('')}</div>
 <button type="button" data-start-gym hidden>${tx('Consultar resultado','Check result')}</button>
 <p role="status" data-gym-feedback></p>
 ${summary?`<section hidden data-gym-result data-medal="${escape(medals[last.index].name)}" data-index="${last.index}" data-rematch="${last.rematch?1:0}" data-recipe="${escape(last.replay??'')}" data-rounds="${escape(JSON.stringify(rounds))}" data-earned="${last.first?1:0}" data-reward="${last.first||last.bonus?' · +'+(last.rate===10?(last.bonus?rematchTP:badgeTP):last.paid?(last.bonus?3:2):(last.bonus?50:10))+' TP':''}">
 <strong>${tx('Al mejor de 3 · Gana 2 rondas','Best of 3 · Win 2 rounds')}</strong>
 <div class="g-round-heading"><h3>${summary.name}</h3><span data-round-label></span><div data-score></div></div>
 <div data-celebrate role="status" hidden></div>
 <div data-round-actions hidden><button type="button" data-next>${tx('Siguiente ronda','Next round')}</button></div>
 <div class="g-arena" style="background-image:linear-gradient(#141d39cc,#12172cd9),url(${assets}gym-${summary.index<8?'kanto':Math.floor(summary.index/8)}.webp)"></div>
 <div class="g-controls">${[1,2,4].map(n=>`<button data-speed="${n}" aria-pressed="${n===1}">×${n}</button>`).join('')}</div></section>`:''}
 </article>
 <aside class="sheet"><h3>${tx('Ruta de medallas','Badge journey')} · ${progress}/72</h3>
 ${route.leaders.map((g,i)=>`<button class="g-row" data-gym="${i}" ${done===i?'aria-current="step"':''}>${badge(g,i<done)}<span>${g.name}<small>${g.city}</small></span><b>Lv. ${done>i?50:g.cap}</b></button>`).join('')}
 </aside></section>
 ${route.leaders.map((leader,i)=>{
 const locked=i>done
 const g=leader
 return `<dialog class="g-modal" style="--gem:${themes[g.type][1]}" id="gym-${i}">
 <button class="g-close" aria-label="${tx('Cerrar','Close')}">×</button>
 <header><span class="g-leader" title="${g.name}"><img style="width:100%;height:100%;object-fit:contain" src="${assets}medals/l${g.index}.png" alt=""></span><div><small>${g.city} · ${en?g.type:themes[g.type][0]}</small><h2>${g.name}</h2></div>${badge(g,i<=done)}</header>
 ${i<done?`<div class="g-modes" role="group" aria-label="${tx('Modo','Mode')}"><button type="button" data-mode="normal" aria-pressed="false">Normal</button><button type="button" data-mode="rematch" aria-pressed="true">${tx('Revancha','Rematch')}</button></div>`:''}
 ${(i<done?['rematch','normal']:['normal']).map((mode,n)=>{
 const g=challengeRules(leader,mode==='normal'?leader.index:progress)
 const stone=rematchMega(g),ace=megaForms[stone]
 const limit=fairStage(g)
 return `<div data-rules="${mode}" ${n?'hidden':''}>
 <div style="display:flex;align-items:center;gap:8px;font-size:.85em">${tx('Medallas del líder','Leader badges')}
 ${g.leaderMedals.map(id=>id<progress?`<img width="28" height="28" style="object-fit:contain" src="${assets}medals/b${id}.png" title="${gymAt(id).name}" alt="${gymAt(id).name}">`:'<span aria-label="'+tx('Bloqueada','Locked')+'">◇</span>').join('')}</div>
 <p><strong>${tx('Nivel máximo','Level cap')} ${g.cap}</strong> · ${tx('Se ajusta solo durante la batalla. Puedes usar cualquier evolución.','Only higher levels are lowered for this battle. All evolutions can enter.')}</p>
 <p>${tx('Vitaminas por Pokémon','Vitamins per Pokémon')} · ${g.trainingCap} ${tx('máx. · El exceso se ajusta proporcionalmente solo durante el combate.','max · Excess points scale proportionally for this battle only.')}</p>
 <p>${tx('Líder','Leader')} · ${g.points} ${tx('vitaminas por Pokémon','vitamins per Pokémon')} · ${g.rematch?tx('3 medallas activas','3 active badges'):tx('1 medalla activa','1 active badge')}</p>
 <small>${g.rematch?tx('Al mejor de tres · Primera formación','Best of three · Opening lineup'):tx('Al mejor de tres','Best of three')}</small>
 ${ace?`<p class="g-mega" data-stone="${stone}" data-ace="${ace.id}"><strong>✦ ${escape(megaName(ace))}</strong> · ${ace.types.map(t=>en?t:themes[t]?.[0]??t).join(' / ')}<br><small>${tx('Megaevoluciona al inicio de cada ronda. Sus compañeros rotan.','Mega Evolves at the start of each round. The other fighters rotate.')}</small></p>`:''}
 <div class="g-grid" data-opening="${roster(g).join(',')}">${roster(g).map(id=>`<div class="g-member"><img width="44" height="44" alt="" src="${face(id)}"><span>${ace?.id===id?'✦ ':''}${escape(speciesName(id))}<small>Lv. ${g.cap}</small></span></div>`).join('')}</div>
 ${locked?'':briefing(g)}
 ${limit&&!qualified.has(g.index)?`<section class="g-limit"><strong>${tx('Reto justo · Opcional','Fair challenge · Optional')}</strong>
 <p>${limit===1?tx('Gana en modo Normal solo con Pokémon de etapa 1.','Win in Normal mode with stage 1 Pokémon only.'):tx('Gana en modo Normal solo con Pokémon de etapa 1 o 2.','Win in Normal mode with stage 1 or 2 Pokémon only.')}</p>
 <small>1 · Charmander → 2 · Charmeleon → 3 · Charizard</small>
 <p>${tx('Puedes repetir el modo Normal incluso con la medalla. Las revanchas no cuentan.','You can retry Normal mode after earning the badge. Rematches do not count.')}</p></section>`:qualified.has(g.index)?tx('✓ Reto justo completado','✓ Fair challenge complete'):g.rematch&&fairStage(leader)?tx('Elige Normal para completar el Reto justo.','Choose Normal for the Fair challenge.'):''}
 ${teamsFor(g)}
 <p>${locked?tx('Vence al líder anterior.','Defeat the previous leader.'):g.rematch?paid>=dailyRematchTP?tx('Límite diario de TP alcanzado · La victoria cuenta para el progreso','Daily TP cap reached · Wins still count towards progress'):tx('Por revancha ganada','Per rematch win')+' · +'+rematchTP+' TP':i<done?tx('Medalla obtenida · Sin TP adicionales','Badge earned · No additional TP'):tx('Primera victoria · Medalla y ','First win · Badge and ')+badgeTP+' TP'}</p>
 <form method="post" data-leader="${leader.name}" data-gym-order action="/live/action?${escape(new URLSearchParams({community,platform}))}">
 <input type="hidden" name="action" value="trainer"><input type="hidden" name="id" value="${crypto.randomUUID()}"><input type="hidden" name="order" value="!tp1 ${wallet(t).revision} gym ${g.index}">
 <small>${remaining?tx('Vidas','Lives')+' '+remaining+'/'+dailyGymLimit:tx('Sin vidas · Vuelve a las 00:00 UTC','No lives left · Return at 00:00 UTC')}</small>
 ${online?'':'<p role="status">'+tx('La app del streamer está desconectada. Puedes consultar los equipos.','The streamer app is offline. You can still inspect teams.')+'</p>'}
 <button type="submit" data-challenge ${!online||!remaining||locked?'data-blocked':''} disabled>${g.rematch?tx('Revancha','Rematch'):tx('Desafiar','Challenge')}</button></form></div>`
 }).join('')}</dialog>`
 }).join('')}</div><script type="module" src="${assets}gym.js?v=11"></script>`
}
