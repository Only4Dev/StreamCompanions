import {gymAt,gymCount,routes} from '../ui/gym-routes.js'
import {medals,equipped} from '../ui/badge-rules.js'
const root='/assets/portal-static-v4/'
const assets=`<link rel="stylesheet" href="${root}medals.css"><script type="module" src="${root}medals.js"></script>`
const palettes=['#ffb466','#edd374','#63ddc8','#95c9ff','#c9cde1','#e8a2ef','#ffbf72','#fe779c','#bbabff']
const icons=['◆','✧','≈','❆','⬡','⚜','☀','♛','✦']
const trigger={open:'Al empezar',low:'Con un aliado al 35 % de PS o menos',last:'Al quedar un único superviviente',hit:'Al infligir daño',hurt:'Al recibir daño',ko:'Al derrotar a un rival',loss:'Al perder un aliado',status:'Con un aliado alterado',burn:'Con un rival quemado',heal:'Al curar',climate:'Con un campo activo',snow:'Con granizo',sand:'Con tormenta de arena',grass:'Con campo de hierba',sun:'Con sol',rain:'Con lluvia',storm:'Con lluvia o campo eléctrico'}
const triggersEn={open:'On entry',low:'Ally at 35% HP or less',last:'Last survivor',hit:'Deal damage',hurt:'Take damage',ko:'Knockout',loss:'Lose an ally',status:'Afflicted ally',burn:'Burning foe',heal:'Heal',climate:'Active field',snow:'Hail',sand:'Sandstorm',grass:'Grassy terrain',sun:'Sunlight',rain:'Rain',storm:'Rain or electric terrain'}
export function explanation(i,en){
 const {n,when,what,cd,p}=medals[i]
 const action={
 guard:['Protege al más herido','Protect weakest ally'],wall:['Protege al equipo','Protect team'],veil:['Cura 2 % y protege al más herido','Heal 2% and protect weakest ally'],
 tree:['Invoca un árbol durante 6 s. Cura a cada aliado tres veces','Summon a tree for 6s. Heal allies three times'],
 bees:['Dos Beedrill atacan durante 6 s. Tres oleadas contra hasta dos rivales','Two Beedrill attack for 6s. Three waves against up to two foes'],
 haste:['Adelanta la próxima acción del equipo','Advance next team action'],heal:['Cura al aliado más herido','Heal weakest ally'],
 cleanse:['Elimina estados de aliados','Cleanse allies'],poison:['Envenena hasta dos rivales','Poison up to two foes'],
 reflect:['Purifica un aliado si puede y causa daño psíquico','Cleanse one ally if possible and deal psychic damage'],
 counter:['Contraataca al agresor','Counter the attacker'],drain:['Drena y recupera la mitad del porcentaje','Drain and recover half the percentage'],
 chain:['Rayo entre dos rivales','Arc between two foes'],blast:['Llamas contra dos rivales','Flames on two foes'],shards:['Hielo contra tres rivales','Ice on three foes'],quake:['Terremoto contra cuatro rivales','Quake on four foes'],
 grass:['Campo de hierba','Grassy terrain'],sun:['Sol','Sun'],hail:['Granizo','Hail'],rain:['Lluvia','Rain'],sandstorm:['Tormenta de arena','Sandstorm']
 }[what][+!!en]
 const amount=['wall','guard','veil','haste'].includes(what)?n/10+' s':what==='cleanse'?'×'+n:n+(['sun','rain','grass','hail','sandstorm','poison'].includes(what)?' s':' %')
 return [(en?triggersEn:trigger)[when],p+' %',action+' · '+amount,when==='open'?(en?'Once':'Una vez'):(en?'Cooldown ':'Recarga ')+cd+' s'].join(' · ')
}
const image=(i,leader=false)=>`<img loading="lazy" src="${root}medals/${leader?'l':'b'}${i}.png" alt="">`
function tile(i,owned,en){
 const g=gymAt(i)
 const title=owned?medals[i].name:(en?'Locked':'Bloqueada')
 const info=owned?explanation(i,en):(en?'Win this challenge to discover its effect.':'Gana este desafío para descubrir su efecto.')
 return `<button type="button" data-medal="${i}" class="${owned?'earned':'hollow'}" aria-label="${g.name} · ${title}" data-info="${info}" data-title="${title}" data-leader="${g.name}">${image(i)}<small>${g.name}</small></button>`
}
const detail='<div class="m-info" aria-live="polite"><img alt="" hidden><div><strong></strong><p></p></div></div>'
export function medalPage(t,en){
 const count=gymCount(t)
 return assets+`<section class="sheet m-book"><h2>${en?'Badges':'Medallas'} · ${count}/72</h2>
 <nav class="m-tabs">${routes.map((r,i)=>`<button type="button" data-case="${i}" aria-pressed="${i===0}">${r.name}</button>`).join('')}</nav>
 ${routes.map((r,i)=>`<section class="m-box zone${i}" style="--metal:${palettes[i]}" ${i?'hidden':''}>
 <header><b>${icons[i]} &nbsp; ${r.name}</b><span>${Math.max(0,Math.min(8,count-i*8))} / 8</span></header>
 <div class="m-tray">${r.leaders.map(g=>tile(g.index,g.index<count,en)).join('')}</div>
 ${detail}</section>`).join('')}</section>`
}
export function medalSlots(t,ids,en){
 const count=gymCount(t),chosen=equipped(ids,count)
 return assets+`<section class="m-load"><h3>${en?'Equipped badges':'Medallas equipadas'} · ${count}/72</h3>
 <div class="m-sockets">${[0,1,2].map(k=>`<input type="hidden" form="save-battle-team" name="medals" value="${chosen[k]??''}"><button type="button" data-socket="${k}" aria-label="${en?'Badge':'Medalla'} ${k+1}">${chosen[k]!=null?image(chosen[k])+'<small>'+medals[chosen[k]].name+'</small>':'＋'}</button>`).join('')}</div>
 <p class="meta">${en?'Save the team to apply changes. Protection badges share a 6 s cooldown. Only one opening weather applies, in slot order.':'Guarda el equipo para aplicar los cambios. Las protecciones comparten 6 s de recarga. Solo entra un clima inicial, en orden de espacio.'}</p>
 <dialog><form method="dialog"><button aria-label="${en?'Close':'Cerrar'}">×</button></form><h3>${en?'Choose badge':'Elegir medalla'}</h3>
 ${count?'':en?'Win a gym battle first.':'Vence a un líder para desbloquear tu primera medalla.'}
 ${detail}<button type="button" data-remove>${en?'Remove':'Quitar'}</button> <button type="button" data-equip disabled>${en?'Equip':'Equipar'}</button>
 <div class="m-list">${medals.slice(0,count).map((_,i)=>tile(i,true,en)).join('')}</div></dialog></section>`
}
