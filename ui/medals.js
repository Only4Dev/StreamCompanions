const all=s=>[...document.querySelectorAll(s)]
const boxes=all('.m-box'),slots=all('[data-socket]'),dlg=document.querySelector('.m-load dialog')
let audio,slot,selection
function chime(i){
 try{
  audio??=new AudioContext()
  if(audio.state==='suspended')audio.resume().catch(()=>{})
  const t=audio.currentTime
  for(const [ratio,level] of [[1,.09],[2.01,.025],[3.96,.012]]){
   const osc=audio.createOscillator(),gain=audio.createGain()
   osc.frequency.value=440*ratio*2**([0,2,4,5,7,9,11,12][i%8]/12)
   gain.gain.setValueAtTime(.0001,t)
   gain.gain.exponentialRampToValueAtTime(level,t+.008)
   gain.gain.exponentialRampToValueAtTime(.0001,t+.85/ratio)
   osc.connect(gain).connect(audio.destination)
   osc.start(t);osc.stop(t+.9)
  }
 }catch{}
}
function show(tile){
 const panel=tile.closest('.m-box,dialog'),info=panel.querySelector('.m-info'),d=tile.dataset
 for(const b of panel.querySelectorAll('[data-medal]'))b.setAttribute('aria-pressed',String(b===tile))
 const pic=info.querySelector('img')
 pic.hidden=false;pic.src=tile.querySelector('img').src.replace(/\/b(\d+)\.png$/,'/l$1.png')
 info.querySelector('strong').textContent=d.leader+' · '+d.title
 info.querySelector('p').textContent=d.info
 if(panel===dlg){selection=tile;dlg.querySelector('[data-equip]').disabled=tile.disabled}
}
for(const b of all('[data-case]'))b.onclick=()=>{
 for(const t of all('[data-case]'))t.setAttribute('aria-pressed',String(t===b))
 boxes.forEach((box,i)=>box.hidden=i!==+b.dataset.case)
 show(boxes[+b.dataset.case].querySelector('[data-medal]'))
}
if(boxes.length)show(boxes[0].querySelector('[data-medal]'))
for(const b of all('[data-medal]'))b.onclick=()=>{
 show(b)
 if(b.classList.contains('earned')){
  chime(+b.dataset.medal)
  if(!matchMedia('(prefers-reduced-motion:reduce)').matches)b.querySelector('img').animate([{transform:'rotate(-9deg) scale(1.15)',filter:'brightness(2)'},{transform:'none'}],360)
 }
}
for(const s of slots)s.onclick=()=>{
 slot=s
 for(const b of dlg.querySelectorAll('[data-medal]'))b.disabled=slots.some(x=>x!==s&&x.previousElementSibling.value===b.dataset.medal)
 selection=[...dlg.querySelectorAll('[data-medal]')].find(b=>b.dataset.medal===s.previousElementSibling.value)||dlg.querySelector('[data-medal]:not(:disabled)')
 dlg.querySelector('[data-equip]').disabled=!selection
 dlg.querySelector('.m-info').hidden=!selection
 if(selection)show(selection)
 dlg.showModal()
}
function set(tile){
 const input=slot.previousElementSibling
 input.value=tile?.dataset.medal??''
 slot.replaceChildren('＋')
 if(tile){
  const label=document.createElement('small')
  label.textContent=tile.dataset.title
  slot.replaceChildren(tile.querySelector('img').cloneNode(),label)
 }
 input.dispatchEvent(new Event('change',{bubbles:true}))
 dlg.close()
}
if(dlg){
 dlg.querySelector('[data-remove]').onclick=()=>set(null)
 dlg.querySelector('[data-equip]').onclick=()=>set(selection)
}
