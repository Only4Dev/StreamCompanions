import {showScene} from './sprites.js'

async function decode(blob){
 if(typeof createImageBitmap==='function'){
  try{
   const bitmap=await createImageBitmap(blob)
   Object.defineProperty(bitmap,'naturalWidth',{value:bitmap.width})
   return bitmap
  }catch{} // Older browsers can still decode the very same sheet via Image.
 }
 const img=new Image(),url=URL.createObjectURL(blob)
 try{
  await new Promise((ok,fail)=>{
   img.onload=ok
   img.onerror=()=>fail(Error('sprite decode'))
   img.src=url
  })
  return img
 }finally{URL.revokeObjectURL(url)}
}

async function artwork(url,signal,reload=false){
 if(signal.aborted)throw Error('disposed')
 const timeout=new AbortController()
 const stop=()=>timeout.abort()
 signal.addEventListener('abort',stop,{once:true})
 const timer=setTimeout(stop,12000)
 let bytes
 try{
  const response=await fetch(url,{cache:reload?'reload':'force-cache',signal:timeout.signal})
  if(!response.ok)throw Error('artwork '+response.status)
  bytes=new Uint8Array(await response.arrayBuffer())
 }finally{
  clearTimeout(timer)
  signal.removeEventListener('abort',stop)
 }
 return bytes
}

// The manifest names each public pack by the first 20 hex digits of SHA-256.
// Only compressed, verified artwork persists. Decoded frames belong to one match.
async function packBytes(url,signal,reload){
 const key=/\/([a-f0-9]{20})\.bin$/.exec(url)?.[1]
 let cache
 if(key&&globalThis.crypto?.subtle){
  try{cache=await caches.open('sc-gym-sprites-v1')}catch{}
 }
 async function valid(bytes){
  const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
  return Array.from(hash.subarray(0,10),b=>b.toString(16).padStart(2,'0')).join('')===key
 }
 if(cache&&!reload){
  try{
   const hit=await cache.match(url)
   if(hit){
    const bytes=new Uint8Array(await hit.arrayBuffer())
    if(await valid(bytes))return bytes
    reload=true
   }
  }catch{}
 }
 const bytes=await artwork(url,signal,reload)
 if(cache){
  if(!await valid(bytes))throw Error('invalid gym artwork')
  try{await cache.put(url,new Response(bytes))}catch{} // Quota or private mode.
 }
 return bytes
}

async function pack(url,faces,signal,images,reload=false){
 const bytes=await packBytes(url,signal,reload)
 let pos=bytes.indexOf(10)+1
 const {id,name,sizes,forms}=JSON.parse(new TextDecoder().decode(bytes.subarray(0,pos-1)))
 const offsets=sizes.map(n=>{const offset=pos;pos+=n;return offset})
 if(pos!==bytes.length)throw Error('truncated pack')
 const decoded=new Map()
 const wanted=faces.filter(f=>parseInt(f,10)===id)
 const entry={id,name,battleForms:{}}
 for(const [key,form] of Object.entries(forms)){
  if(key.startsWith('alt')&&!wanted.some(f=>f.split('-s')[0]===id+'-'+key))continue
  const dest=key==='base'?entry:entry.battleForms[key]={}
  for(const [kind,variant] of Object.entries(form)){
   if(kind==='shiny'&&!wanted.some(f=>f.endsWith('-s')))continue
   dest[kind]=variant
   for(const clip of Object.values(variant.animations)){
    const n=clip.url
    if(!decoded.has(n)){
     const block=bytes.subarray(offsets[n],offsets[n]+sizes[n])
     decoded.set(n,decode(new Blob([block])).then(bitmap=>{
      if(signal.aborted){bitmap.close?.();throw Error('disposed')}
      images.add(bitmap)
      return bitmap
     }))
    }
    clip.url=url+'#'+n
    decoded.get(n).then(image=>{clip.bitmap=image},()=>{})
   }
  }
 }
 await Promise.all(decoded.values())
 return entry
}

async function loadPack(file,faces,signal,images){
 for(let attempt=0;attempt<2&&!signal.aborted;attempt++){
  try{return await pack(file,faces,signal,images,attempt>0)}
  catch(error){
   if(signal.aborted)return
   if(attempt)console.warn('Gym artwork unavailable',file,error)
   else await new Promise(resolve=>setTimeout(resolve,250))
  }
 }
}

export async function mount(result,rounds,manifest,root,en,between,fallback,progress){
 const find=q=>result.querySelector(q)
 const arena=find('.g-arena'),label=find('[data-round-label]')
 const tx=(es,english)=>en?english:es
 const recipe=JSON.parse(result.dataset.recipe)
 const heading=find('h3'),outcome=heading.textContent

 let worker
 const life=new AbortController()
 const images=new Set()
 let finished=false,waiting=false,serial=0,idx=0,rate=1,clock=0,last=0,acc=0
 let state,frame
 const canvas=document.createElement('canvas'),hud=document.createElement('div')
 canvas.className='gym-screen'
 canvas.dataset.replaySurface='true'
 hud.className='gym-feed'
 const details=document.createElement('details')
 details.className='gym-ledger'
 const summary=document.createElement('summary'),table=document.createElement('table')
 summary.textContent=tx('Estadísticas de la ronda','Round stats')
 const head=table.createTHead().insertRow()
 for(const text of (en?['Fighter','HP','Target','Dealt','Taken','Heals']:['Pokémon','PS','Objetivo','Daño','Recibido','Curación'])){
  const th=document.createElement('th')
  th.textContent=text
  head.append(th)
 }
 const body=table.createTBody()
 details.append(summary,table)
 let lastTable=-1,lastStats
 details.ontoggle=()=>{
  if(details.open&&state&&lastStats)updateTable(state.battle,lastStats)
 }
 function updateTable(b,stats){
  body.replaceChildren()
  for(const [i,a] of b.actors.entries()){
   const row=body.insertRow()
   row.className=a.teamIndex===1?'ally':'rival'
   const target=b.actors[a.target]
   for(const text of [a.name,Math.ceil(a.hp)+'/'+a.maxHp,a.hp>0&&target?.hp>0?target.name:'—',...Object.values(stats[i]).map(Math.round)]){
    row.insertCell().textContent=text
   }
  }
 }
 const cleanup=()=>{
  if(life.signal.aborted)return
  worker?.terminate()
  life.abort()
  for(const image of images)image.close?.()
  images.clear()
  cancelAnimationFrame(frame)
  hud.remove()
  details.remove()
  heading.textContent=outcome
  arena.classList.remove('gym-stage')
 }
 result.addEventListener('gym-dispose',cleanup,{once:true})
 window.addEventListener('pagehide',e=>{if(!e.persisted)cleanup()},{once:true,signal:life.signal})
 const init={init:recipe,index:+result.dataset.index,rematch:+result.dataset.rematch,wins:rounds.map(r=>r.won)}
 const verify=()=>new Promise((ok,fail)=>{
  const timeout=setTimeout(()=>fail(Error('Verification timeout')),30000)
  life.signal.addEventListener('abort',()=>{clearTimeout(timeout);fail(Error('Playback closed'))},{once:true})
  worker.onerror=()=>{clearTimeout(timeout);fail(Error('worker'))}
  worker.onmessage=({data})=>{clearTimeout(timeout);data.verified?ok(data):fail(Object.assign(Error(data.error),{detail:data.detail}))}
  worker.postMessage(init)
 })
 async function verifyPlayback(){
  const url=root+manifest.simulation
  try{
   worker=new Worker(url,{type:'module'})
   return await verify()
  }catch(error){
   if(life.signal.aborted||worker&&error.message!=='worker')throw error
   worker?.terminate()
   // If the browser blocks module workers, run the same engine and checks locally.
   const {createSimulation}=await import(url)
   if(life.signal.aborted)throw Error('Playback closed')
   let stopped=false
   const run=createSimulation(data=>{
    const snapshot=structuredClone(data)
    queueMicrotask(()=>{if(!stopped)worker.onmessage({data:snapshot})})
   })
   worker={
    terminate(){stopped=true},
    postMessage(data){setTimeout(()=>{if(!stopped)run({data})},0)}
   }
   return verify()
  }
 }
 const faces=rounds.flatMap(r=>r.faces||r.ids.map(String))
 let catalog
 try{
  const {ids,forms}=await verifyPlayback()
  let loaded=0
  progress?.(0,ids.length)
  catalog=await Promise.all(ids.map(async id=>{
   const files=[manifest.packs[id],...new Set(Array.from(forms[id]??[],key=>manifest.parts?.[id]?.[key]).filter(Boolean))]
   const [main,...variants]=await Promise.all(files.map(file=>file&&loadPack(root+file,faces,life.signal,images)))
   const base=main||{id,name:'#'+id,battleForms:{}}
   for(const part of variants)if(part)Object.assign(base.battleForms,part.battleForms)
   if(!main&&!life.signal.aborted){
    // Artwork can degrade independently of the verified simulation.
    const url=root+'../faces/'+id+'.png'
    try{
     const bitmap=await decode(new Blob([await artwork(url,life.signal)]))
     if(life.signal.aborted){bitmap.close?.();return base}
     images.add(bitmap)
     base.normal={animations:{Idle:{url,bitmap,width:bitmap.width,height:bitmap.height,durations:[1],rows:1}}}
    }catch{}
    result.dataset.artwork='partial'
   }
   if(!life.signal.aborted)progress?.(++loaded,ids.length)
   return base
  }))
 }catch(e){cleanup();throw e}
 if(life.signal.aborted)return
 const names=new Map(catalog.map(s=>[s.id,s.name]))
 result.dataset.verified='true'
 arena.classList.add('gym-stage')
 arena.replaceChildren(canvas)
 arena.after(hud)
 find('.g-controls').after(details)
 const skip=document.createElement('button')
 skip.type='button'
 skip.dataset.skipRound=''
 skip.textContent=tx('Saltar ronda','Skip round')
 find('.g-controls').append(skip)
 life.signal.addEventListener('abort',()=>skip.remove(),{once:true})
 let skipping=false
 const post=(steps,start)=>{
  waiting=true
  worker.postMessage({steps,start,serial})
 }
 function start(n=0){
  skipping=skip.disabled=false
  serial++;idx=n;finished=false;acc=last=0;lastTable=-1
  details.open=false
  label.textContent=tx('Ronda ','Round ')+(idx+1)+' / 3'
  post(0,idx)
  schedule()
 }
 skip.onclick=()=>{
  if(finished||skipping||life.signal.aborted)return
  skipping=skip.disabled=true
  cancelAnimationFrame(frame)
  // Finish locally through the normal final frame so stats and rewards stay identical.
  if(!waiting)post(2701)
 }
 function fail(stage='simulation',error){
  if(life.signal.aborted)return
  cleanup()
  fallback(stage,error)
 }
 worker.onerror=()=>fail('worker')
 worker.onmessage=({data})=>{
  if(data.error)return fail('simulation',Object.assign(Error(data.error),{detail:data.detail}))
  if(data.serial!==serial)return
  waiting=false
  if(skipping&&!data.done){post(2701);return}
  const b=data.view
  for(const a of b.actors){
   a.name=(names.get(a.id)||'#'+a.id)+(a.variantLabel?' · '+a.variantLabel:'')+(a.shiny?' ✦':'')
   a.variantLabel=undefined
  }
  lastStats=data.stats
  if((details.open||data.done)&&(data.done||lastTable!==Math.floor(b.time*3))){
   lastTable=Math.floor(b.time*3)
   updateTable(b,data.stats)
  }
  b.duelTotal=1
  b.winner=undefined
  state={battle:b,config:{spriteScale:140,floatingText:true},bot:{language:en?'en':'es'}}
  clock=1000+idx*100000+b.time*1000
  try{draw(clock)}catch(error){console.warn('Gym renderer',error);return fail('renderer',error)}
  if(!b.time)hud.replaceChildren()
  for(const [src,target,move,kind,amount,effect] of data.events){
   const a=b.actors[src],t=b.actors[target]
   if(!a||!t)continue
   const line=document.createElement('div')
   line.className=a.teamIndex===1?'ally':'rival'
   const action=effect==='taunt'?tx('Provocación','Taunt'):kind==='dodge'?tx('Esquiva','Dodge'):move||effect||''
   line.textContent=a.name+' → '+t.name+' · '+action+(amount?' '+(kind==='heal'?'+':'−')+Math.round(amount):'')
   hud.prepend(line)
   if(hud.children.length>3)hud.lastChild.remove()
  }
  if(data.done){
   finished=true
   cancelAnimationFrame(frame)
   between(idx,start)
  }
 }
 function schedule(){
  cancelAnimationFrame(frame)
  if(!life.signal.aborted&&!finished)frame=requestAnimationFrame(tick)
 }
 function tick(time){
  schedule()
  const delta=last?Math.min(120,time-last)*rate:0
  last=time
  if(finished||document.hidden)return
  acc=Math.min(24,acc+delta*.03)
  if(!waiting&&acc>=1){
   const steps=Math.floor(acc)
   acc-=steps
   post(steps)
  }
 }
 let draw
 try{draw=showScene(canvas,'companions',catalog,()=>state,()=>'',{strip:true,signal:life.signal,manual:true})}
 catch(error){cleanup();throw error}
 for(const button of result.querySelectorAll('[data-speed]'))button.onclick=()=>{
  rate=+button.dataset.speed
  for(const b of result.querySelectorAll('[data-speed]'))b.setAttribute('aria-pressed',String(button===b))
 }
 start()
}
