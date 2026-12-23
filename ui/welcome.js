const en=document.documentElement.lang==='en'
const t=(es,english)=>en?english:es
const read=k=>{try{return localStorage.getItem('sc:tour:2:'+k)}catch{return null}}
function save(k,v){try{localStorage.setItem('sc:tour:2:'+k,v)}catch{}}
const intro=document.querySelector('[data-onboard]')
if(intro){
 const choose=intro.dataset.onboard==='choose'
 const key=choose?'choose':'intro'
 const show=()=>intro.showModal()
 document.querySelector('[data-start]').onclick=show
 intro.querySelector('[data-sc-done]').onclick=()=>intro.close()
 intro.onclose=()=>{
  save(key,'done')
  if(choose){
   save('intro','done')
   document.querySelector('.community-list a')?.focus()
  }
 }
 const button=intro.querySelector('[data-sc-copy]')
 if(button)button.onclick=()=>copyCommand(button,intro.querySelector('[role=status]'))
 if(!read(key)&&!read('visited'))show()
 if(choose)save('intro','done')
}
async function copyCommand(button,status){
 const code=button.querySelector('code')
 try{
  await navigator.clipboard.writeText(code.textContent)
  status.textContent=t('Copiado. Pégalo en el chat.','Copied. Paste in chat.')
 }catch{
  getSelection()?.selectAllChildren(code)
  status.textContent=t('Copia el texto seleccionado.','Copy the selected text.')
 }
}


for(const guide of document.querySelectorAll('.sc-guide')){
 const en=document.documentElement.lang==='en'
 const tabs=[...guide.querySelectorAll('[data-stage]')]
 const pages=[...guide.querySelectorAll('[data-sc-step]')]
 const status=guide.querySelector('[role=status]')
 const next=guide.querySelector('[data-sc-next]')
 const key='sc:guide:1:'+guide.dataset.guideMode
 let current=0
 function select(index){
  current=index
  tabs.forEach((tab,i)=>tab.setAttribute('aria-pressed',String(i===index)))
  pages.forEach((page,i)=>page.hidden=i!==index)
  next.textContent=index===pages.length-1?(en?'Finish':'Terminar'):(en?'Next →':'Siguiente →')
  status.textContent=(index+1)+' / '+pages.length
 }
 try{
  const saved=localStorage.getItem(key)
  if(saved==='done')guide.open=false
  if(saved&&tabs[+saved])current=+saved
 }catch{}
 function save(value){try{localStorage.setItem(key,value)}catch{}}
 select(current)
 next.hidden=false
 tabs.forEach((tab,i)=>tab.onclick=()=>{select(i);save(i)})
 next.onclick=()=>{
  if(current+1<pages.length){select(current+1);save(current);tabs[current].focus({preventScroll:true})}
  else{guide.open=false;guide.querySelector('summary').focus();select(0);save('done')}
 }
 guide.ontoggle=()=>{if(!guide.open)save('done')}
 for(const button of guide.querySelectorAll('[data-sc-copy]'))button.onclick=async()=>{
  const code=button.querySelector('code')
  try{
   await navigator.clipboard.writeText(code.textContent)
   status.textContent=en?'Copied. Paste in chat.':'Copiado. Pégalo en el chat.'
  }catch{
   const selection=getSelection()
   selection.selectAllChildren(code)
   status.textContent=en?'Select and copy manually.':'Selecciona y copia el comando.'
  }
 }
}
