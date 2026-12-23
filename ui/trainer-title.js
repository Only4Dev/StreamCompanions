export function waitForReceipt(id,query,recoveryMs=0){
  return new Promise(resolve=>{
    const url=new URL('/live/events?'+query,location.origin)
    url.protocol=location.protocol==='https:'?'wss:':'ws:'
    const socket=new WebSocket(url)
    let recovery,done=false
    const timer=setTimeout(finish,16000)
    function finish(){
      if(done)return
      done=true
      clearTimeout(recovery)
      clearTimeout(timer)
      socket.close()
      resolve()
    }
    async function recover(){
      if(done)return
      try{
        const res=await fetch('/live/status?'+query+'&game='+id,{cache:'no-store'})
        if(res.ok && !(await res.json()).pending)finish()
      }catch{} // The receipt event or the timeout still reconciles the order.
    }
    socket.onopen=()=>{
      if(recoveryMs)recovery=setTimeout(recover,recoveryMs)
      else recover()
    }
    socket.onmessage=event=>{
      const value=JSON.parse(event.data)
      if(value.type==='web-receipt' && value.id===id)finish()
    }
  })
}
const form=document.querySelector('[data-title]')
const road=document.querySelector('[data-road]')
if(road){
  const active=road.querySelector('[aria-current]')
  const center=()=>{road.scrollLeft+=active.getBoundingClientRect().left-road.getBoundingClientRect().left-(road.clientWidth-active.offsetWidth)/2}
  requestAnimationFrame(center)
  for(const b of road.parentElement.querySelectorAll('[data-road-step]')){
    b.onclick=()=>road.scrollBy({left:Number(b.dataset.roadStep)*road.firstElementChild.offsetWidth,behavior:'smooth'})
  }
  let drag
  road.onpointerdown=e=>{
    if(e.pointerType!=='mouse'||e.button!==0)return
    drag={x:e.clientX,start:road.scrollLeft}
    road.setPointerCapture(e.pointerId)
  }
  road.onpointermove=e=>{if(drag)road.scrollLeft=drag.start+drag.x-e.clientX}
  road.onlostpointercapture=()=>{drag=null}
}
if(form)form.addEventListener('change',()=>{
  const face=document.querySelector('[data-face]')
  const option=form.elements.avatar.selectedOptions[0]
  face.alt=option.textContent
  face.style.filter=option.dataset.palette||''
  face.onerror=()=>{face.onerror=null;face.src=option.dataset.portraitFallback}
  face.src=option.dataset.portrait
  document.querySelector('[data-card-title]').textContent=form.elements.order.selectedIndex?form.elements.order.selectedOptions[0].textContent:''
})
if(form){
  form.dispatchEvent(new Event('change'))
  document.querySelector('[data-face]').onclick=()=>form.querySelector('.picker-launch')?.click()
}
if(form)form.addEventListener('submit',async event=>{
  event.preventDefault()
  const button=form.querySelector('[data-save-card]')
  if(button.disabled)return
  const en=document.documentElement.lang.startsWith('en')
  const status=form.querySelector('[role=status]')
  button.disabled=true
  status.textContent=en?'Saving…':'Guardando…'
  const url=new URL(form.getAttribute('action'),location.origin)
  const data=new URLSearchParams(new FormData(form))
  const desired=data.get('order')
  data.set('order',desired.replace(' title ',' card ')+' p'+encodeURIComponent(data.get('avatar')))
  data.delete('avatar')
  for(const select of form.querySelectorAll('select'))select.disabled=true
  try{
    const res=await fetch(url,{method:'POST',headers:{Accept:'application/json'},body:data})
    const result=await res.json()
    if(!result.id)throw Error()
    await waitForReceipt(result.id,url.searchParams)
    const page=await fetch(location.href,{cache:'no-store'})
    const next=new DOMParser().parseFromString(await page.text(),'text/html').querySelector('[data-title]')
    if(!next)throw Error()
    const saved=next.elements.order.value.split(' ').at(-1)===desired.split(' ').at(-1)
      && next.elements.avatar.value===form.elements.avatar.value
      && next.elements.order.value.split(' ')[1]!==desired.split(' ')[1]
    form.elements.order.replaceWith(next.elements.order)
    form.elements.id.value=next.elements.id.value
    form.elements.avatar.value=next.elements.avatar.value
    form.elements.avatar.disabled=false
    form.elements.avatar.dispatchEvent(new Event('change',{bubbles:true}))
    button.disabled=false
    form.dispatchEvent(new Event('change'))
    form.querySelector('[role=status]').textContent=saved?(en?'Card saved':'Tarjeta guardada'):(en?'Not saved':'No se pudo guardar')
  }catch{
    status.textContent=en?'Unconfirmed. Reopen Progress.':'Sin confirmar. Vuelve a abrir Progreso.'
  }
})
const weather=document.querySelector('[data-weather]')
if(weather)weather.onsubmit=async e=>{
  e.preventDefault()
  const button=weather.querySelector('button')
  if(button.disabled)return
  const status=weather.querySelector('[role=status]')
  const en=document.documentElement.lang.startsWith('en')
  const url=new URL(weather.getAttribute('action'),location.origin)
  const body=new URLSearchParams(new FormData(weather))
  button.disabled=weather.elements.order.disabled=true
  status.textContent=en?'Saving…':'Guardando…'
  try{
    const result=await (await fetch(url,{method:'POST',headers:{Accept:'application/json'},body})).json()
    if(!result.id)throw Error()
    await waitForReceipt(result.id,url.searchParams)
    const page=await fetch(location.href,{cache:'no-store'})
    const next=new DOMParser().parseFromString(await page.text(),'text/html').querySelector('[data-weather]')
    const ok=next.elements.order.value!==body.get('order')&&next.elements.order.value.split(' ').at(-1)===body.get('order').split(' ').at(-1)
    if(ok&&body.get('order').includes(' variant ')){location.reload();return}
    weather.replaceChildren(...next.childNodes)
    weather.querySelector('[role=status]').textContent=ok?(en?'Saved':'Guardado'):(en?'Not saved':'Sin guardar')
  }catch{status.textContent=en?'Unconfirmed. Reopen Pokédex.':'Sin confirmar. Vuelve a abrir la Pokédex.'}
}
