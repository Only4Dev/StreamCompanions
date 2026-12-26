const en=document.documentElement.lang.startsWith('en')
function roundFlow(result,rounds,fresh){
 const find=q=>result.querySelector(q)
 const score=find('[data-score]'),stage=find('[data-celebrate]'),actions=find('[data-round-actions]')
 const next=find('[data-next]')
 const tx=(es,english)=>en?english:es
 function mark(count){
  score.replaceChildren()
  for(let i=0;i<3;i++){
   const dot=document.createElement('span')
   const win=i<count?rounds[i].won:null
   dot.textContent=win==null?'–':win?'○':'×'
   dot.className=win==null?'':win?'won':'lost'
   dot.setAttribute('aria-label',win==null?tx('Pendiente','Pending'):win?tx('Victoria','Victory'):tx('Derrota','Defeat'))
   score.append(dot)
  }
 }
 mark(0)
 return (i,start)=>{
  const r=rounds[i],final=i===rounds.length-1
  mark(i+1)
  result.classList.add('round-over')
  stage.hidden=false
  stage.replaceChildren()
  const title=document.createElement('strong')
  title.textContent=r.won?tx('Victoria','Victory'):tx('Derrota','Defeat')
  const winner=document.createElement('b')
  winner.className='g-winner'
  winner.textContent=tx('Ganador: ','Winner: ')+(r.won?tx('Tu equipo','Your team'):find('h3').textContent)+'!'
  stage.append(title,winner)
  const party=document.createElement('div')
  party.className='g-party'
  r.ids.forEach((id,k)=>{
   if((k<r.ids.length-4)!==!!r.won)return
   const img=new Image()
   img.src='/assets/portal-static-v4/faces/'+(r.faces?.[k]??id)+'.png'
   img.alt=''
   img.style.animationDelay=(-k*.17)+'s'
   party.append(img)
  })
  stage.append(party)
  if(final&&r.won){
   const medal=new Image()
   medal.src='/assets/portal-static-v4/medals/b'+result.dataset.index+'.png'
   medal.alt=fresh&&result.dataset.earned==='1'?tx('Medalla obtenida','Badge earned'):tx('Medalla','Badge')
   medal.className='g-prize'
   stage.insertBefore(medal,party)
   if(fresh){
    title.textContent=result.dataset.earned==='1'?tx('¡Ganaste la medalla!','Badge earned!'):result.dataset.rematch==='1'?tx('¡Revancha ganada!','Rematch won!'):tx('¡Victoria en modo Normal!','Normal mode victory!')
    if(result.dataset.earned==='1'){
     const name=document.createElement('span')
     name.className='g-medal-name'
     name.textContent=result.dataset.medal
     title.append(name)
    }
    winner.textContent=find('h3').textContent+result.dataset.reward
    const dialog=document.createElement('dialog')
    dialog.className='g-modal g-award-modal'
    dialog.setAttribute('aria-label',title.textContent)
    next.textContent=tx('Continuar','Continue')
    result.append(dialog)
    dialog.append(stage,actions)
    dialog.oncancel=e=>{e.preventDefault();next.click()}
    actions.hidden=false
    dialog.showModal()
   }
   for(let j=0;j<32;j++){
    const bit=document.createElement('i')
    bit.style.cssText='left:'+((j*37)%100)+'%;background:hsl('+j*77+' 88% 69%);animation-delay:'+j*.045+'s'
    stage.append(bit)
   }
  }
  const exit=()=>result.dispatchEvent(new Event('gym-finish'))
  function resume(n){
   actions.hidden=stage.hidden=true
   stage.replaceChildren()
   result.classList.remove('round-over')
   mark(n)
   start(n)
  }
  actions.hidden=false
  if(final){
   next.textContent=tx('Continuar','Continue')
   next.onclick=exit
  }else next.onclick=()=>resume(i+1)
 }
}

function summary(result,between){
 const rounds=JSON.parse(result.dataset.rounds)
 const arena=result.querySelector('.g-arena')
 const label=result.querySelector('[data-round-label]')
 let round,index,speed=1,timer,actors=[],finished=false
 const skip=document.createElement('button')
 skip.type='button'
 skip.dataset.skipRound=''
 skip.textContent=en?'Skip round':'Saltar ronda'
 result.querySelector('.g-controls').append(skip)
 result.addEventListener('gym-dispose',()=>skip.remove(),{once:true})
 skip.onclick=()=>{
   if(finished)return
   index=rounds[round].frames.length-1
   show()
   schedule()
 }
 result.addEventListener('gym-dispose',()=>clearTimeout(timer),{once:true})
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 function setup(r){
   arena.replaceChildren()
   const split=r.ids.length-4
   actors=r.ids.map((id,i)=>{
     const el=document.createElement('div'),hp=document.createElement('progress'),img=new Image()
     el.className='g-fighter'+(i>=split?' rival':'')
     img.src='/assets/portal-static-v4/faces/'+(r.faces?.[i]??id)+'.png'
     img.alt='#'+id
     hp.max=100
     el.append(img,hp)
     el.style.top=(i>=split?20+19*(i-split):12+19*i)+'%'
     arena.append(el)
     return el
   })
 }
 function show(){
   const r=rounds[round],frame=r.frames[index]
   if(!index||!actors.length)setup(r)
   const split=r.ids.length-4
   label.textContent=(en?'Round ':'Ronda ')+(round+1)+' / 3'
   actors.forEach((el,i)=>{
     const p=el.lastChild,enemy=i>=split
     const x=r.positions?.[index]?.[i]??(enemy?85:15)
     el.style.left=((enemy?54:6)+x*.4)+'%'
     el.style.transitionDuration=(reduced?0:390/speed)+'ms'
     el.style.opacity=frame[i]?1:.22
     if(!reduced&&index&&p.value!==frame[i])el.firstChild.animate([{filter:frame[i]<p.value?'brightness(2.8)':'drop-shadow(0 0 9px #66ffa0)'},{filter:'none'}],350/speed)
     p.value=frame[i]
   })
   const hit=(r.actions?.[index]??0)-1
   if(!reduced&&hit>=0){
     const a=actors[hit>>3],b=actors[hit%8]
     if(a&&b&&a!==b){
       const fx=document.createElement('i')
       arena.append(fx)
       const flight=fx.animate([a,b].map(el=>({left:el.style.left,top:el.style.top})),{duration:270/speed,easing:'ease-in'})
       flight.onfinish=()=>fx.remove()
     }
   }
 }
 function schedule(){
   clearTimeout(timer)
   if(index===rounds[round].frames.length-1){finished=true;between(round,start);return}
   timer=setTimeout(()=>{index++;show();schedule()},440/speed)
 }
 function start(n=0){
   clearTimeout(timer)
   finished=false;round=n;index=0
   actors=[];show();schedule()
 }
 for(const b of result.querySelectorAll('[data-speed]'))b.onclick=()=>{
   speed=Number(b.dataset.speed)
   for(const other of result.querySelectorAll('[data-speed]'))other.setAttribute('aria-pressed',String(other===b))
   if(!finished)schedule()
 }
 start()
}

const root='/assets/portal-static-v4/gym/'
let manifest
async function index(){
 if(manifest)return manifest
 for(let n=0;n<2;n++){
  const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),10000)
  try{
   const response=await fetch(root+'index.json?v=11',{cache:n?'reload':'no-cache',signal:ctl.signal})
   if(!response.ok)throw Error('gym index '+response.status)
   const data=await response.json()
   if(!data.player||!data.simulation||!data.packs)throw Error('invalid gym index')
   return manifest=data
  }catch(e){if(n)throw e}
  finally{clearTimeout(timer)}
 }
}
// Export only replay inputs and bounded technical details, never the viewer or the page.
function diagnosticButton(result,saved=false){
 const button=document.createElement('button')
 button.type='button'
 button.dataset.gymDiagnostic=saved?'saved':'error'
 button.textContent=saved?(en?'Download last battle diagnostic':'Descargar diagnóstico de la última pelea'):
  (en?'Download diagnostic':'Descargar diagnóstico')
 button.onclick=()=>{
  const {recipe,index,rematch,rounds}=result.dataset
  let init=null
  try{init=JSON.parse(recipe)}catch{}
  const report={
   format:'sc-gym-1',index:Number(index),rematch:Number(rematch),
   wins:JSON.parse(rounds).map(r=>r.won),init,
   failure:result.gymFailure??null,
   browser:navigator.userAgent.match(/(?:Firefox|Edg|Chrome|Version)\/\d+/g)??[],
   worker:typeof Worker==='function',bitmap:typeof createImageBitmap==='function'
  }
  const json=JSON.stringify(report,(key,value)=>['viewerId','displayName','login','token','email'].includes(key)?undefined:value,2)
  const url=URL.createObjectURL(new Blob([json],{type:'application/json'}))
  const link=document.createElement('a')
  link.href=url
  link.download='StreamCompanions-gym-'+(Number(index)+1)+'.json'
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
 }
 return button
}
function playback(result,fresh){
 const rounds=JSON.parse(result.dataset.rounds)
 const between=roundFlow(result,rounds,fresh)
 const fallback=(stage='replay',error)=>{
  result.dataset.verified='false'
  if(!result.isConnected)return
  result.gymFailure={stage,detail:error?.detail??null,
   error:String(error?.message??'').match(/^(?:Error: )?(?:rules|recipe(?: kits?)?|worker|Verification timeout|gym index \d+|invalid gym index|TypeError|RangeError|ReferenceError|DataCloneError|SecurityError)/i)?.[0]??error?.name??null,
   player:manifest?.player,simulation:manifest?.simulation,artwork:result.dataset.artwork}
  result.querySelector('[data-round-label]').textContent=en?'Playback interrupted':'Reproducción interrumpida'
  const heading=result.querySelector('h3')
  const message=document.createElement('p')
  const retry=document.createElement('button')
  retry.type='button'
  retry.textContent=en?'Retry playback':'Reintentar reproducción'
  message.textContent=en?'Full playback unavailable. The result is saved. ':'Reproducción no disponible. El resultado está guardado. '
  message.append(' ['+stage+'] ')
  if(result.dataset.recipe){
   retry.onclick=()=>{message.remove();manifest=null;playback(result,fresh)}
   message.append(retry)
  }
  const show=document.createElement('button')
  show.type='button'
  show.textContent=en?'View HP summary':'Ver resumen de PS'
  show.onclick=()=>{message.remove();heading.style.visibility='';summary(result,between)}
  message.append(' ',show,' ',diagnosticButton(result))
  result.prepend(message)

 }
 if(!result.dataset.recipe)fallback('no-recipe')
 else{
  const play=async ()=>{
   delete result.dataset.artwork
   const label=result.querySelector('[data-round-label]')
   label.textContent=en?'Preparing battle…':'Preparando combate…'
   const heading=result.querySelector('h3')
   const loader=document.createElement('div')
   loader.className='g-loading'
   loader.setAttribute('role','status')
   const caption=document.createElement('strong'),bar=document.createElement('progress')
   caption.textContent=(en?'Preparing battle against ':'Preparando combate contra ')+heading.textContent+'…'
   bar.setAttribute('aria-label',en?'Loading fighters':'Cargando combatientes')
   loader.append(caption,bar)
   result.querySelector('.g-arena').replaceChildren(loader)
   const progress=(done,total)=>{
    bar.max=total
    bar.value=done
    caption.textContent=(en?'Loading fighters':'Cargando combatientes')+' · '+done+' / '+total+' · '+Math.round(done*100/total)+' %'
   }
   heading.style.visibility='hidden'
   let stage='index'
   try{
    const m=await index()
    stage='player'
    const module=await import(root+m.player).catch(()=>import(root+m.player+'?retry=1'))
    if(!result.isConnected)return
    stage='simulation'
    await module.mount(result,rounds,m,root,en,between,fallback,progress)
   }catch(error){console.warn('Gym replay',error);fallback(/rules|recipe|worker|timeout/i.exec(error.message)?.[0]||stage,error)}
   finally{loader.remove();heading.style.visibility=''}
  }
  play()
 }
}

// Subscribe before posting so even a very short battle cannot beat the listener.
function gymChannel(id,query){
 const url=new URL('/live/events?'+query,location.origin)
 url.protocol=location.protocol==='https:'?'wss:':'ws:'
 let socket
 try{socket=new WebSocket(url)}catch{
  return {opened:Promise.resolve(false),close(){}}
 }
 let ready,finish,timer
 const opened=new Promise(resolve=>{ready=resolve})
 const received=new Promise(resolve=>{finish=resolve})
 function close(ok=false){
  clearTimeout(timer)
  ready(false)
  finish(ok)
  socket.close()
 }
 timer=setTimeout(()=>close(),1800)
 socket.onopen=()=>{
  clearTimeout(timer)
  ready(true)
  timer=setTimeout(()=>close(),16000)
 }
 socket.onmessage=e=>{
  const data=JSON.parse(e.data)
  if(data.type==='web-receipt'&&data.id===id)close(true)
 }
 socket.onclose=()=>close()
 return {opened,received,close}
}

function bind(panel,autoplay=false){
 const find=s=>panel.querySelector(s)
 const map=find('.g-map'),start=find('[data-start-gym]'),msg=find('[data-gym-feedback]')
 const template=find('[data-gym-result]')
 const diagnostic=template&&diagnosticButton(template,true)
 if(diagnostic)find('.g-pass').after(diagnostic)
 let selected,busy=false,active,receipt
 const tx=(es,english)=>en?english:es
 function display(){
  if(!template||busy||active)return
  active=template
  diagnostic.hidden=true
  template.hidden=false
  map.hidden=true
  template.addEventListener('gym-finish',()=>{
   template.dispatchEvent(new Event('gym-dispose'))
   template.querySelector('dialog[open]')?.close()
   template.hidden=true
   active=null
   diagnostic.hidden=false
   map.hidden=false
   map.scrollIntoView({block:'center'})
  },{once:true})
  template.scrollIntoView({block:'center'})
  playback(template,true)
 }
 for(const b of panel.querySelectorAll('[data-gym]'))b.onclick=()=>{
  if(busy||active)return
  if(receipt){start.focus();return}
  const d=find('#gym-'+b.dataset.gym)
  d.showModal()
  d.scrollTop=0
 }
 for(const b of panel.querySelectorAll('.g-close'))b.onclick=()=>b.closest('dialog').close()
 for(const mode of panel.querySelectorAll('[data-mode]'))mode.onclick=()=>{
  const dialog=mode.closest('dialog')
  const preset=dialog.querySelector('[data-rules]:not([hidden]) form').dataset.chosen
  for(const b of dialog.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b===mode))
  for(const rules of dialog.querySelectorAll('[data-rules]')){
   rules.hidden=rules.dataset.rules!==mode.dataset.mode
   if(!rules.hidden)rules.querySelector('[data-preset="'+preset+'"]').click()
  }
 }
 for(const f of panel.querySelectorAll('[data-gym-order]')){
  const d=f.closest('[data-rules]'),button=f.querySelector('[data-challenge]')
  const tabs=d.querySelectorAll('[data-preset]')
  function choose(tab){
   f.dataset.chosen=tab.dataset.preset
   for(const other of tabs)other.setAttribute('aria-pressed',String(other===tab))
   for(const group of d.querySelectorAll('[data-lineup]'))group.hidden=group.dataset.lineup!==tab.dataset.preset
   button.disabled=button.hasAttribute('data-blocked')||tab.classList.contains('g-invalid')
  }
  for(const tab of tabs)tab.onclick=()=>choose(tab)
  choose(d.querySelector('[aria-pressed="true"][data-preset]'))
  f.onsubmit=e=>{
   e.preventDefault()
   if(busy||active||receipt||button.disabled)return
   selected=f
   d.closest('dialog').close()
   start.click()
  }
 }
 async function refresh(retry=true){
  const response=await fetch(location.href,{cache:'no-store',headers:{'X-Gym-Panel':'1'}})
  if(!response.ok)throw Error('Panel')
  const html=(await response.json()).gym
  const fragment=document.createElement('template')
  fragment.innerHTML=html
  const fresh=fragment.content.querySelector('[data-gym-panel]')
  if(fresh&&fresh.dataset.revision===panel.dataset.revision&&retry){
   await new Promise(resolve=>setTimeout(resolve,1500))
   return refresh(false)
  }
  if(!fresh||fresh.dataset.revision===panel.dataset.revision)throw Error('Pending')
  const result=fresh.querySelector('[data-gym-result]')
  const confirmed=result?.dataset.index===receipt.index&&Number(fresh.dataset.revision)===Number(panel.dataset.revision)+1&&result.dataset.recipe!==template?.dataset.recipe
  panel.replaceWith(fresh)
  bind(fresh,confirmed)
  if(!confirmed)fresh.querySelector('[data-gym-feedback]').textContent=tx('El perfil cambió. Revisa el progreso del gimnasio.','Profile changed. Check your gym progress.')
 }
 start.onclick=async()=>{
  if(busy||!selected)return
  busy=start.disabled=true
  msg.textContent=tx('Preparando la batalla…','Preparing battle…')
  let channel
  try{
   const url=new URL(selected.getAttribute('action'),location.origin)
   let confirmed=false
   if(!receipt){
    const body=new URLSearchParams(new FormData(selected))
    const id=body.get('id')
    channel=gymChannel(id,url.searchParams)
    const connected=await channel.opened
    receipt={id,index:body.get('order').split(' ').at(-1)}
    body.set('order',body.get('order')+' '+selected.dataset.chosen+' '+selected.closest('[data-rules]').dataset.rules)
    const res=await fetch(url,{method:'POST',headers:{Accept:'application/json'},body,signal:AbortSignal.timeout(12000)})
    const r=await res.json()
    if(!r.id){
     receipt=null
     msg.textContent=r.message||tx('No se pudo iniciar. Comprueba tu equipo y la conexión.','Unable to start. Check team and connection.')
     return
    }
    msg.textContent=tx('Resolviendo la serie en la app…','Resolving the series in the app…')
    if(connected)confirmed=await channel.received
    else await new Promise(resolve=>setTimeout(resolve,1200))
   }
   for(let attempt=0;!confirmed;attempt++){
    const status=await fetch('/live/status?'+url.searchParams+'&receiptOnly=1&game='+receipt.id,
      {cache:'no-store',signal:AbortSignal.timeout(8000)})
    if(!status.ok)throw Error('Receipt')
    const state=await status.json()
    if(state.pending){
     if(attempt>=2)throw Error('Pending')
     await new Promise(resolve=>setTimeout(resolve,attempt===0?2500:5000))
     continue
    }
    if(!state.found||state.result!=='tpEquipped'){
     if(state.found)selected.elements.id.value=crypto.randomUUID()
     receipt=null
     msg.textContent=tx('No se confirmó la serie. Revisa el equipo antes de reintentar.','Series not confirmed. Check your team before retrying.')
     return
    }
    break
   }
   await refresh()
  }catch(error){
   msg.textContent=error.message==='Pending'?tx('La app aún está procesando el combate. Consulta el resultado sin volver a desafiar.','The app is still processing the battle. Check the result without challenging again.'):tx('Sin confirmación. Comprueba el resultado antes de volver a luchar.','Not confirmed. Check the result before fighting again.')
   if(receipt)start.textContent=tx('Consultar resultado','Check result')
  }finally{
   channel?.close()
   start.disabled=busy=false
   start.hidden=!receipt
  }
 }
 if(autoplay)display()
}
bind(document.querySelector('[data-gym-panel]'))
