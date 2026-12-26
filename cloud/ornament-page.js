import { wallet } from '../ui/trainer.js'
import { decemberItems, ornaments, rate, slots, packPlaceholder, isFestive, decemberEvent } from '../ui/ornaments.js'

export function ornamentPage(profile,community,en,escape,receipt,wardrobe=false,at=Date.now()) {
  const tx=(es,english)=>en?english:es
  const t=profile.trainer ?? {}
  const w=wallet(t)
  const offline=profile.deviceReady===false
  const outdated=profile.deviceReady===true&&t.catalog!==2
  const names={aura:'Aura',spark:tx('Partículas','Particles'),trail:tx('Estela','Trail'),pet:tx('Mascota','Pet'),scene:tx('Escena','Scene'),growth:tx('Tamaño','Size')}
  const platform=profile.platform
  const query=escape(new URLSearchParams({community,platform}))
  const pending=receipt && !receipt.result && Date.now()-receipt.created_at<15000
  const messages={
    tpConverted:tx('TP convertidos en Pokédólares.','TP converted to Poké Dollars.'),
    tpPurchased:tx('Ornamento desbloqueado.','Ornament unlocked.'),
    tpUnavailable:tx('Ornamento no disponible.','Ornament unavailable.'),
    tpEquipped:tx('Ornamentos guardados.','Ornaments saved.'),
    tpRemoved:tx('Ornamento retirado.','Ornament removed.'),
    tpFunds:tx('TP insuficientes.','Insufficient TP.'),
    tpChanged:tx('Tu saldo o equipo cambió. Revisa el estado actual.','Your balance or equipment changed. Check the current state.'),
    offline:tx('La aplicación está desconectada.','The app is offline.'),
    pending:tx('Hay otra acción pendiente.','Another action is pending.')
  }
  const order=(op,key,label,cost=0)=>`<form method="post" action="/live/action?${query}" data-tp-order>
    <input type="hidden" name="action" value="trainer">
    <input type="hidden" name="id" value="${crypto.randomUUID()}">
    <input type="hidden" name="order" value="!tp1 ${w.revision} ${op} ${key}">
    <button${pending||offline||outdated||cost>w.balance?' disabled':''}>${label}</button></form>`
  const layout=t.layout??slots.map(s=>t[s]).filter(Boolean)
  const available=ornaments.filter(o=>t.owned?.includes(o.id))
  const dialog=`<dialog class="orn-dialog" data-modal><header><h3></h3><button type="button" data-close aria-label="${tx('Cerrar','Close')}">✕</button></header><div data-body></div></dialog>`
  const art=id=>`<canvas class="orn-art" width="260" height="150" data-ornament="${id}"></canvas>`
  const packIds=(t.owned??[]).filter(k=>packPlaceholder(k)).join(',')
  const card=o=>{
      if(isFestive(o.id))return `<button type="button" class="festive-tile" data-preview="${o.id}" aria-pressed="false">${art(o.id)}<span>${en?o.en:o.es}</span></button>`
      const owned=t.owned?.includes(o.id)
      return `<article class="sheet trainer-goal" data-kind="${o.slot}"><header><h3>${en?o.en:o.es}</h3><b>${names[o.slot]}</b></header>
        ${art(o.id)}<button type="button" data-preview="${o.id}">${tx('Previsualizar','Preview')}</button>
        <div data-buy>${owned?`<button disabled>${tx('En inventario','Owned')}</button>`:order('buy',o.id,isFestive(o.id)?tx('Desbloquear','Unlock'):tx('Comprar','Buy')+' · '+o.price+' TP',o.price)}</div></article>`
  }
  const event=!wardrobe&&decemberEvent(at)
  const shop=wardrobe?'':(event?`<section class="sheet holiday-shop">
    <h2>${tx('Evento Activo: Fiestas Decembrinas','Active event: December Holidays')}</h2>
    <p>${tx('Del 5 al 31 de diciembre · Hora de Lima','December 5–31 · Lima time')}</p>
    <p>${tx('8 efectos gratis · Toca uno para animarlo. Consérvalos todo el año.','8 free effects · Tap one to animate it. Keep them all year.')}</p>
    <div class="festive-strip" data-festive>${ornaments.filter(o=>isFestive(o.id)).map(card).join('')}</div>
    <div data-buy>${[...decemberItems].every(id=>t.owned?.includes(id))?'<button disabled>'+tx('En inventario','Owned')+'</button>':order('buy','december',tx('Desbloquear los 8 gratis','Unlock all 8 for free'))}</div></section>`:'')+
    `<h2>${tx('Colección permanente','Permanent collection')}</h2><div class="trainer-grid" data-catalog>${ornaments.filter(o=>!isFestive(o.id)).map(card).join('')}</div>`
  return `<div data-orn-root data-inactive="${offline||outdated}" data-remote="${packIds}" data-balance="${w.balance}" data-revision="${w.revision}" data-en="${en}" data-mode="${wardrobe?'wardrobe':'shop'}"><section class="sheet trainer-head" data-wallet>
     ${offline||outdated?'<p role="status">'+(offline?tx('App desconectada. Puedes explorar la colección.','App offline. You can browse the collection.'):tx('El streamer debe sincronizar la app actualizada para usar la tienda.','The streamer must sync the updated app to use the shop.'))+'</p>':''}
    <header><h2>${tx('Ornamentos','Ornaments')}</h2><strong>${w.balance} TP</strong></header>
    <div data-feedback aria-live="polite">${receipt?`<p role="status" ${pending?'data-tp-wait="'+escape(receipt.id)+'"':''}>${pending?tx('Esperando confirmación…','Awaiting confirmation…'):messages[receipt.result]??tx('Sin confirmar. Comprueba tu saldo antes de repetir.','Unconfirmed. Check your balance before retrying.')}</p>`:''}</div>
    ${wardrobe?`<div data-room data-types='${JSON.stringify(names)}' data-layout="${escape(layout.join(','))}" data-owned="${available.map(o=>o.id).join(',')}">
    <select data-model data-picker="pokemon" aria-label="${tx('Elegir Pokémon','Choose Pokémon')}">
    ${[...new Set(['Pikachu','Rattata','Rayquaza',...Object.keys(profile.collection??{})])].map(name=>
      profile.pokemonOption?.(name,undefined,name==='Pikachu',profile.collection?.[name])??`<option>${escape(name)}</option>`).join('')}
    </select>
    <canvas class="orn-art" data-fitting width="360" height="220"></canvas>
    <p class="meta" data-orn-rule>${tx('Combina hasta 3 tipos de ornamento, uno de cada tipo.','Combine up to 3 ornament types, one of each.')}</p>
    <div class="orn-slots">${[0,1,2].map(i=>`<button type="button" data-slot="${i}"><canvas width="128" height="82"></canvas><span></span></button>`).join('')}</div>
    ${layout.length>3?`<p>${tx('Antes tenías más de tres efectos. Al guardar se conservarán solo los tres seleccionados.','Saving replaces your previous effects with the three shown.')}</p>`:''}<p class="meta" data-draft></p>
    <div class="orn-actions"><button type="button" data-reset>${tx('Desequipar todos','Unequip all')}</button>
    ${order('set','x,x,x',tx('Guardar ornamentos','Save ornaments'))}</div>
    <p><a href="/?${escape(new URLSearchParams({community,tab:'ornaments'}))}">${tx('Ir a la tienda','Visit shop')}</a></p>
    </div>
    <details data-convert><summary>${tx('Convertir TP en Pokédólares','Convert TP to Poké Dollars')}</summary>
    <p>${tx('Conversión irreversible.','One-way conversion.')}</p><div class="toolbar">${[1,5,10].map(n=>order('convert',n,n+' TP → $'+n*rate,n)).join('')}</div></details>`:`<label>${tx('Categoría','Category')} <select data-filter><option value="">${tx('Todas','All')}</option>${slots.map(s=>`<option value="${s}">${names[s]}</option>`).join('')}</select></label>`}
    </section>
    ${wardrobe?'':shop}
    ${wardrobe?'':'<template data-remote-buy>'+order('buy','x','')+'</template>'}
    ${dialog}</div><script type="module" src="/assets/portal-static-v4/ornament-preview.js?v=6"></script>`
}
