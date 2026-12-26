import {waitForReceipt} from './trainer-title.js'
import {drawBehind,drawFront,effectScale,ornaments,registerPack,fetchPack,isFestive} from './ornaments.js?v=5'
const $=s=>document.querySelector(s)
const root=$('[data-orn-root]'),room=$('[data-room]'),modal=$('[data-modal]'),body=$('[data-body]')

const en=root.dataset.en==='true'
const tx=(es,english)=>en?english:es
const find=id=>ornaments.find(o=>o.id===id)
const label=o=>en?o.en:o.es
// Fetch public artwork directly from the official repository. No session, no Worker hop.
const packKey='sc-ornaments-v1'
try{
  const index=await fetchPack((url,options)=>location.protocol==='http:'?fetch('/assets/ornament-packs/index.json',{...options,credentials:'same-origin'}):fetch(url,options))
  registerPack(index)
  try{localStorage.setItem(packKey,JSON.stringify(index))}catch{}
}catch{
  try{registerPack(JSON.parse(localStorage.getItem(packKey)))}catch{}
}
function orderId(){
  if(crypto.randomUUID)return crypto.randomUUID()
  const bytes=crypto.getRandomValues(new Uint8Array(16))
  bytes[6]=64|(bytes[6]&15)
  bytes[8]=128|(bytes[8]&63)
  return [...bytes].map((b,i)=>([4,6,8,10].includes(i)?'-':'')+b.toString(16).padStart(2,'0')).join('')
}
function addRemoteCards(container){
  const list=container.querySelector('[data-catalog]')
  if(!list)return
  const owned=new Set(container.dataset.remote.split(','))
  for(const o of ornaments.filter(o=>o.remote)){
    const event=isFestive(o.id)
    const target=event?container.querySelector('[data-festive]'):list
    if(!target)continue
    if(event){
      const tile=target.querySelector('[data-preview]').cloneNode(true)
      tile.dataset.preview=o.id
      tile.querySelector('canvas').dataset.ornament=o.id
      tile.querySelector('span').textContent=label(o)
      target.append(tile)
      continue
    }
    const card=list.querySelector('[data-kind="'+o.slot+'"]').cloneNode(true)
    card.querySelector('h3').textContent=label(o)
    card.querySelector('canvas').dataset.ornament=o.id
    card.querySelector('[data-preview]').dataset.preview=o.id
    const buy=card.querySelector('[data-buy]')
    const form=container.querySelector('[data-remote-buy]').content.firstElementChild.cloneNode(true)
    const button=form.querySelector('button')
    if(owned.has(o.id)){
      button.disabled=true
      button.textContent=tx('En inventario','Owned')
      buy.replaceChildren(button)
    }else{
      form.elements.namedItem('id').value=orderId()
      form.elements.namedItem('order').value='!tp1 '+container.dataset.revision+' buy '+o.id
      button.disabled=button.disabled||o.price>Number(container.dataset.balance)
      button.textContent=event?tx('Desbloquear','Unlock'):tx('Comprar','Buy')+' · '+o.price+' TP'
      buy.replaceChildren(form)
    }
    target.append(card)
  }
}
addRemoteCards(root)
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const parse=value=>[0,1,2].map(i=>value.split(',')[i]||'x')
let saved=parse(room?.dataset.layout||''),draft=[...saved],model='Pikachu'
let live=$('[data-fitting]'),actor={},combo={},queued=false,last=-100
const visible=new Set(),images=new Map()
const models=new Image()
models.onload=invalidate
models.src=new URL('./fx-models.webp',import.meta.url).href
let poses={}
const ready=room&&fetch(new URL('./poses.json',import.meta.url)).then(r=>r.json()).then(value=>{poses=value;invalidate()}).catch(()=>{})
function pose(name){
  const entry=poses[name]||poses[name.replace(/ ✦$/,'')]
  if(!entry)return null
  const [page,n,w,h]=entry
  if(!images.has(page)){
    const image=new Image()
    image.onload=invalidate
    image.src=new URL('./pose-'+page+'.webp',import.meta.url).href
    images.set(page,image)
  }
  return [images.get(page),n%16*96,Math.floor(n/16)*96,w,h]
}
function paint(canvas,time,dt){
  const ctx=canvas.getContext('2d')
  const big=canvas===live
  const o=find(canvas.dataset.ornament)
  const data=big?combo:o?{[o.slot]:o.id}:{}
  const a=big?actor:{}
  const name=canvas.dataset.species||(big?model:'Pikachu')
  const idx=['Pikachu','Rattata','Rayquaza'].indexOf(name)
  const img=idx<0?pose(name):null
  const [w,h]=img?img.slice(3):[[22,24],[28,18],[51,68]][Math.max(idx,0)]
  const pixels=Math.max(3,Math.min(5,Math.ceil(48/h)))*(data.growth?1.45:1)
  const fx=effectScale(w,h,pixels)
  const zoom=Math.min(big?1.25:.92,(canvas.height-6)/(fx*(data.scene?211:160)),canvas.width/(fx*(data.scene?215:190)),data.pet?canvas.width/(fx*112+230):Infinity)
  const scale=fx*zoom
  const angle=time*.0014
  a.direction=data.pet?1:Math.cos(angle)>=0?1:-1
  a.x=canvas.width/2+(data.pet?Math.min(canvas.width*.29,canvas.width/2-(data.scene?98:61)*scale)+Math.sin(angle)*5:Math.sin(angle)*Math.min(big?36:6,Math.max(0,canvas.width/2-102*scale)))
  a.speed=1
  const y=canvas.height/2+(data.scene?64:52)*scale
  ctx.clearRect(0,0,canvas.width,canvas.height)
  ctx.imageSmoothingEnabled=false
  if(!big&&!o&&!canvas.dataset.species)return
  drawBehind(ctx,data,a,y,time,scale,0,dt,zoom,canvas.width)
  const k=pixels*zoom
  if(img?.[0].naturalWidth){
    ctx.save()
    ctx.translate(a.x,y-Math.abs(Math.sin(time*.009))*3*scale)
    ctx.scale(a.direction,1)
    ctx.drawImage(...img,-w*k/2,-h*k,w*k,h*k)
    ctx.restore()
  }else if(!img&&models.naturalWidth){
    const size=96*k
    ctx.drawImage(models,96*(Math.floor(time/65)%16),(Math.max(0,idx)*2+Number(a.direction<0))*96,96,96,a.x-size/2,y-size,size,size)
  }
  drawFront(ctx,data,a.x,y,time,scale,0,a,dt,zoom,canvas.width)
}
let animated=null,animTime=0
let dirty=true
function invalidate(){dirty=true;schedule()}
function schedule(){
  if(queued||document.hidden||!visible.size)return
  queued=true
  requestAnimationFrame(render)
}
function render(now){
  queued=false
  if(document.hidden)return
  if(dirty)for(const c of visible)if(c!==live)paint(c,420,.04)
  if(animated&&visible.has(animated)&&!modal.open&&!reduced.matches){
    if(now-animTime>=80){paint(animated,now,.085);animTime=now}
    schedule()
  }
  if(live&&visible.has(live)&&(!modal.open||body.contains(live))){
    if(dirty||now-last>=40){
      paint(live,reduced.matches?420:now,Math.min(.1,(now-last)/1000))
      last=now
    }
    if(!reduced.matches)schedule()
  }
  dirty=false
}
const observer=new IntersectionObserver(entries=>{
  for(const e of entries){
    if(e.isIntersecting && e.target.isConnected)visible.add(e.target)
    else visible.delete(e.target)
  }
  invalidate()
})
root.querySelectorAll('canvas').forEach(c=>observer.observe(c))
window.addEventListener('ornament-ready',invalidate)
document.addEventListener('visibilitychange',invalidate)
reduced.addEventListener('change',invalidate)
function open(title){
  modal.querySelector('h3').textContent=title
  modal.showModal()
}
$('[data-close]').onclick=()=>modal.close()
modal.onclose=()=>{
  body.querySelectorAll('canvas').forEach(c=>{visible.delete(c);observer.unobserve(c)})
  if(!room)live=null
  body.replaceChildren()
  invalidate()
}
function choose(title,options,select,index){
  const types=JSON.parse(room.dataset.types)
  const tabs=document.createElement('div')
  tabs.className='orn-types'
  tabs.setAttribute('role','group')
  tabs.setAttribute('aria-label',tx('Tipo de ornamento','Ornament type'))
  const rule=room.querySelector('[data-orn-rule]').cloneNode(true)
  rule.removeAttribute('data-orn-rule')
  const hint=document.createElement('small')
  hint.setAttribute('role','status')
  const clear=document.createElement('button')
  clear.type='button'
  clear.textContent=tx('Dejar vacío','Clear slot')
  clear.onclick=()=>{select({});modal.close()}
  const grid=document.createElement('div')
  grid.className='orn-picker'
  const show=value=>{
    grid.querySelectorAll('canvas').forEach(c=>{observer.unobserve(c);visible.delete(c)})
    grid.replaceChildren()
    const matches=options.filter(o=>o.slot===value)
    for(const tab of tabs.children)tab.setAttribute('aria-pressed',String(tab.dataset.type===value))
    hint.textContent=matches.length?'':tx('No tienes ornamentos disponibles de otro tipo.','You have no available ornaments of another type.')
    let end=0
    const more=document.createElement('button')
    more.type='button'
    more.textContent=tx('Ver más','More')
    function append(){
      more.remove()
      for(const option of matches.slice(end,end+24)){
        const b=document.createElement('button')
        b.type='button'
        if(option.id){
          const c=document.createElement('canvas')
          c.width=128;c.height=82
          c.dataset.ornament=option.id
          b.append(c)
          observer.observe(c)
        }
        b.append(option.name)
        b.onclick=()=>{select(option);modal.close()}
        grid.append(b)
      }
      end+=24
      if(matches.length>end)grid.append(more)
    }
    more.onclick=append
    append()
  }
  const current=find(draft[index])?.slot
  let first
  for(const [type,name] of Object.entries(types)){
    const b=document.createElement('button')
    b.type='button'
    b.dataset.type=type
    const other=draft.findIndex((id,i)=>i!==index&&find(id)?.slot===type)
    const count=options.filter(o=>o.slot===type).length
    b.textContent=name
    const status=document.createElement('small')
    status.textContent=other>=0?tx('En espacio ','In slot ')+(other+1):count?String(count):tx('Sin adquirir','Not owned')
    b.append(status)
    b.disabled=other>=0||!count
    if(!b.disabled)first??=type
    b.onclick=()=>show(type)
    tabs.append(b)
  }
  body.append(rule,tabs,hint,clear,grid)
  show(current??first)
  open(title)
}
function update(){
  combo={}
  const changed=draft.join()!==saved.join() || room.dataset.layout.split(',').length>3
  room.querySelectorAll('[data-slot]').forEach((b,i)=>{
    const o=find(draft[i])
    if(o)combo[o.slot]=o.id
    b.querySelector('canvas').dataset.ornament=o?.id||''
    b.querySelector('span').textContent=o?JSON.parse(room.dataset.types)[o.slot]+' · '+label(o):'+ '+tx('Espacio ','Slot ')+(i+1)
  })
  const form=room.querySelector('form')
  const field=form.elements.namedItem('order')
  field.value=field.value.split(' set ')[0]+' set '+draft.join(',')
  form.querySelector('button').disabled=root.dataset.inactive==='true'||!changed||!!$('[data-tp-wait]')
  $('[data-draft]').textContent=changed?tx('Cambios sin guardar','Unsaved changes'):tx('Elige un espacio para cambiar su ornamento.','Select a slot to change its ornament.')
  actor={}
  invalidate()
}
if(room){
  room.style.cssText='max-width:510px;margin:12px auto;text-align:center'
  room.querySelector('.orn-actions').style.justifyContent='center'
  const owned=[...new Set([...room.dataset.owned.split(','),...root.dataset.remote.split(',')])].map(find).filter(Boolean)
  const selector=$('[data-model]')
  selector.onchange=()=>{
    model=selector.value
    actor={}
    invalidate()
  }
  ready.then(()=>{
    for(const o of selector.options){
      o.disabled=!['Pikachu','Rattata','Rayquaza'].includes(o.value)&&!poses[o.value]&&!poses[o.value.replace(/ ✦$/,'')]
    }
    if(selector.selectedOptions[0]?.disabled)selector.value='Pikachu'
    selector.dispatchEvent(new Event('change'))
  })
  room.querySelectorAll('[data-slot]').forEach((button,i)=>{
    button.onclick=()=>choose(tx('Elegir ornamento','Choose ornament'),[
      ...owned.map(o=>({name:label(o),id:o.id,slot:o.slot}))
    ],o=>{
      const item=find(o.id)
      if(item&&draft.some((id,j)=>j!==i&&find(id)?.slot===item.slot))return
      draft[i]=o.id||'x'
      update()
    },i)
  })
  $('[data-reset]').onclick=()=>{draft=['x','x','x'];update()}
  update()
}else{
  $('[data-filter]').onchange=event=>{
    for(const card of root.querySelectorAll('[data-kind]'))card.style.display=(!event.target.value||card.dataset.kind===event.target.value)?'':'none'
  }
  const strip=$('[data-festive]')
  let drag=null,moved=false
  if(strip){
    strip.onpointerdown=e=>{
      moved=false
      if(e.pointerType==='mouse'&&e.button===0)drag=[e.clientX,strip.scrollLeft]
    }
    strip.onpointermove=e=>{
      if(!drag||!e.buttons)return
      if(Math.abs(drag[0]-e.clientX)>5){
        moved=true
        strip.setPointerCapture(e.pointerId)
        strip.scrollLeft=drag[1]+drag[0]-e.clientX
      }
    }
    strip.onpointerup=strip.onpointercancel=()=>{drag=null}
  }
  for(const b of root.querySelectorAll('[data-preview]'))b.onclick=e=>{
    if(b.closest('[data-festive]')){
      if(moved&&e.detail)return
      const c=b.querySelector('canvas')
      animated=animated===c?null:c
      for(const tile of strip.querySelectorAll('button'))tile.setAttribute('aria-pressed',String(tile===b&&animated!==null))
      invalidate()
      return
    }
    const o=find(b.dataset.preview)
    combo={[o.slot]:o.id}
    actor={}
    live=document.createElement('canvas')
    live.className='orn-art'
    live.width=360;live.height=220
    body.append(live)
    observer.observe(live)
    open(label(o))
  }
}
// One submitted order at a time. Reconcile once on connect to cover a fast receipt.
const feedback=$('[data-feedback]')
let sending=false
async function sync(form,existing){
  if(sending)return
  sending=true
  const url=new URL(form.getAttribute('action'),location.origin)
  const buttons=[...document.querySelectorAll('[data-tp-order] button:not(:disabled)')]
  for(const b of buttons)b.disabled=true
  feedback.textContent=en?'Awaiting confirmation…':'Esperando confirmación…'
  try{
    let id=existing
    if(!id){
      const response=await fetch(url,{method:'POST',headers:{Accept:'application/json'},body:new URLSearchParams(new FormData(form))})
      if(!response.ok)throw Error()
      const result=await response.json()
      id=result.id||result.result
      if(!id)throw Error()
      if(result.id)await waitForReceipt(id,url.searchParams)
    }else await waitForReceipt(id,url.searchParams)
    const page=new URL(location.href)
    page.searchParams.set('receipt',id)
    const res=await fetch(page,{headers:{'X-Ornament-Fragment':'1'},cache:'no-store'})
    if(!res.ok)throw Error()
    const next=new DOMParser().parseFromString(await res.text(),'text/html')
    const root=next.querySelector('[data-orn-root]')
    if(!root||root.dataset.mode!==$('[data-orn-root]').dataset.mode)throw Error()
    $('[data-wallet] strong').textContent=root.querySelector('[data-wallet] strong').textContent
    feedback.textContent=root.querySelector('[data-feedback]').textContent
    if(root.querySelector('[data-tp-wait]'))throw Error()
    if(room){
      const fresh=root.querySelector('[data-room]')
      room.dataset.layout=fresh.dataset.layout
      saved=parse(fresh.dataset.layout)
      room.querySelector('form').replaceWith(fresh.querySelector('form'))
      update()
    }else{
      addRemoteCards(root)
      const replacements=root.querySelectorAll('[data-buy]')
      document.querySelectorAll('[data-buy]').forEach((el,i)=>el.replaceWith(replacements[i]))
    }
    const conversion=$('[data-convert]')
    if(conversion)conversion.replaceWith(root.querySelector('[data-convert]'))
  }catch{
    feedback.textContent=en?'Confirmation unavailable. Check your balance.':'Sin confirmación. Comprueba tu saldo.'
    for(const b of buttons)b.disabled=false
  }finally{sending=false}
}
document.addEventListener('submit',event=>{
  if(!event.target.matches('[data-tp-order]'))return
  if(root.dataset.inactive==='true'){event.preventDefault();return}
  event.preventDefault()
  void sync(event.target)
})
const pending=$('[data-tp-wait]')
if(pending)void sync($('[data-tp-order]'),pending.dataset.tpWait)
