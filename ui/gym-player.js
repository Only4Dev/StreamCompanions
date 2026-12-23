import {showScene} from './sprites.js'

async function pack(url,faces){
 const response=await fetch(url,{cache:'force-cache'})
 if(!response.ok)throw Error('pack')
 const bytes=new Uint8Array(await response.arrayBuffer())
 let pos=bytes.indexOf(10)+1
 const {id,name,sizes,forms}=JSON.parse(new TextDecoder().decode(bytes.subarray(0,pos-1)))
 const offsets=sizes.map(n=>{const offset=pos;pos+=n;return offset})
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
     decoded.set(n,createImageBitmap(new Blob([block])).then(bitmap=>{
      Object.defineProperty(bitmap,'naturalWidth',{value:bitmap.width})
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

export async function mount(result,rounds,manifest,root,en,between,fallback){
 const find=q=>result.querySelector(q)
 const arena=find('.g-arena'),label=find('[data-round-label]')
 const tx=(es,english)=>en?english:es
 const recipe=JSON.parse(result.dataset.recipe)
 const heading=find('h3'),outcome=heading.textContent

 const worker=new Worker(root+manifest.simulation,{type:'module'})
 const life=new AbortController()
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
  worker.terminate()
  life.abort()
  cancelAnimationFrame(frame)
  hud.remove()
  details.remove()
  heading.textContent=outcome
  arena.classList.remove('gym-stage')
 }
 result.addEventListener('gym-dispose',cleanup,{once:true})
 window.addEventListener('pagehide',e=>{if(!e.persisted)cleanup()},{once:true,signal:life.signal})
 const verified=new Promise((ok,fail)=>{
  const timeout=setTimeout(()=>fail(Error('Verification timeout')),30000)
  life.signal.addEventListener('abort',()=>{clearTimeout(timeout);fail(Error('Playback closed'))},{once:true})
  worker.onerror=()=>fail(Error('worker'))
  worker.onmessage=({data})=>{clearTimeout(timeout);data.verified?ok(data):fail(Error(data.error))}
 })
 worker.postMessage({init:recipe,index:+result.dataset.index,rematch:+result.dataset.rematch,wins:rounds.map(r=>r.won)})
 const faces=rounds.flatMap(r=>r.faces||r.ids.map(String))
 let catalog
 try{
  const {ids,forms}=await verified
  catalog=await Promise.all(ids.map(async id=>{
   if(!manifest.packs[id])throw Error('Missing species '+id)
   const files=[manifest.packs[id],...[...(forms[id]||[])].map(key=>manifest.parts?.[id]?.[key]).filter(Boolean)]
   const [base,...variants]=await Promise.all(files.map(file=>pack(root+file,faces)))
   for(const part of variants)Object.assign(base.battleForms,part.battleForms)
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
 const post=(steps,start)=>{
  waiting=true
  worker.postMessage({steps,start,serial})
 }
 function start(n=0){
  serial++;idx=n;finished=false;acc=last=0;lastTable=-1
  details.open=false
  label.textContent=tx('Ronda ','Round ')+(idx+1)+' / 3'
  post(0,idx)
  schedule()
 }
 function fail(){
  if(life.signal.aborted)return
  cleanup()
  fallback()
 }
 worker.onerror=fail
 worker.onmessage=({data})=>{
  if(data.error)return fail()
  if(data.serial!==serial)return
  waiting=false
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
  try{draw(clock)}catch(error){console.warn('Gym renderer',error);return fail()}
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
 const draw=showScene(canvas,'companions',catalog,()=>state,()=>'',{strip:true,signal:life.signal,manual:true})
 for(const button of result.querySelectorAll('[data-speed]'))button.onclick=()=>{
  rate=+button.dataset.speed
  for(const b of result.querySelectorAll('[data-speed]'))b.setAttribute('aria-pressed',String(button===b))
 }
 start()
}
