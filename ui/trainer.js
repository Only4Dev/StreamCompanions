import {routes,regionTotal,rematchPaid,dailyRematchTP,gymCount,gymPass,dailyGymLimit,badgeTP,rematchTP,rematchWins,stageWins,fairTotal} from './gym-routes.js'
import { decemberItems, ornaments, rate, slots, packPlaceholder, isFestive, decemberEvent } from './ornaments.js'
import {variants,hiddenSpecies,selectedVariant} from './variant-data.js'
import {formFaces} from './form-faces.js'
export function photoChoices(name){
  return [name,...(Object.hasOwn(formFaces,name)?formFaces[name].map(k=>name+' · '+k):[])]
}
export const avatars=['Pikachu','Bulbasaur','Charmander','Squirtle','Eevee','Gengar','Snorlax','Dragonite','Mewtwo','Mew','Lucario','Rayquaza']
export const ranks=['Principiante','Explorador','Veterano','Experto','Maestro','Leyenda','Campeón','Héroe','Élite','Guardián','Sabio','Mito'].map((name,i)=>({
  stars:[0,5,12,22,36,55,80,110,150,200,260,338][i],es:name,en:['Rookie','Explorer','Veteran','Expert','Master','Legend','Champion','Hero','Elite','Guardian','Sage','Myth'][i]
}))
export function avatarName(value){
  return Number.isInteger(value)?avatars[value]:value
}
export const catchesPerTP=10
// Only profiles that already participated in the DEV economy retain old credit.
// A missing historical balance never entitles imported stats to fresh rewards.
function activityCredit(t){
  if(t?.activityTP!==undefined)return count(t.activityTP)
  if(t?.spent===undefined&&t?.revision===undefined&&!(t?.balance===2&&t?.tiers===10))return 0
  return count(t?.captures)+10*Object.keys(t?.dates??{}).length
}
export function rewardActivity(viewer,capture=false){
  if(!viewer)return
  const t=viewer.trainer??=trainerState({v:1,tiers:10})
  t.activityTP=activityCredit(t)
  if(capture){
    t.tpCycle=(count(t.tpCycle)+1)%catchesPerTP
    if(t.tpCycle)return
  }
  t.activityTP=Math.min(Number.MAX_SAFE_INTEGER,t.activityTP+1)
}
export function wallet(t) {
  const earned = gymCredit(t)+activityCredit(t)
  return {earned, balance:Math.max(0,earned-count(t?.spent)), revision:count(t?.revision)}
}

export function parseTrainerOrder(command,restore=false) {
  if (typeof command !== 'string') return null
  const gym=/^!tp1 (0|[1-9]\d{0,14}) gym (\d{1,2})(?: ([ABC])(?: (normal|rematch))?)?$/.exec(command)
  if(gym&&Number(gym[2])<72)return {op:'gym',revision:Number(gym[1]),index:Number(gym[2]),...(gym[3]?{preset:gym[3]}:{}),...(gym[4]?{mode:gym[4]}:{})}
  const variant=/^!tp1 (0|[1-9]\d{0,14}) variant (\d{1,4})-(\d{1,2})$/.exec(command)
  if(variant){
    const [,rev,id,code]=variant
    if(!variants[id]||!(code==='0'||variants[id].forms.some(f=>f.code===Number(code))))return null
    return {revision:Number(rev),op:'variant',id,key:Number(code)}
  }
  const letter=/^!tp1 (0|[1-9]\d{0,14}) letter ([A-Z!?])$/.exec(command)
  if(letter)return {revision:Number(letter[1]),op:'letter',key:letter[2]}
  const weather=/^!tp1 (0|[1-9]\d{0,14}) forecast (sun|rain|hail|auto)$/.exec(command)
  if(weather)return {revision:Number(weather[1]),op:'forecast',key:weather[2]}
  const photo=/^!tp1 (0|[1-9]\d{0,14}) card ([a-zA-Z0-9]{1,14}) p(\S{1,150})$/.exec(command)
  if(photo){
    const order=parseTrainerOrder('!tp1 '+photo[1]+' title '+photo[2])
    try{return order&&{...order,avatar:decodeURIComponent(photo[3])}}catch{return null}
  }
  const card=/^!tp1 (0|[1-9]\d{0,14}) card ([a-zA-Z0-9]{1,14}) (0|[1-9]\d?)$/.exec(command)
  if(card && avatars[Number(card[3])]){
    const order=parseTrainerOrder('!tp1 '+card[1]+' title '+card[2])
    return order && {...order,avatar:Number(card[3])}
  }
  const title=/^!tp1 (0|[1-9]\d{0,14}) title ([a-zA-Z0-9]{1,14}|x)$/.exec(command)
  if(title && (title[2]==='x'||title[2]==='rookie'||tracks.some(t=>t[0]===title[2])))return {revision:Number(title[1]),op:'title',key:title[2]}
  const loadout=/^!tp1 (0|[1-9]\d{0,14}) set ([a-z0-9]{1,12},[a-z0-9]{1,12},[a-z0-9]{1,12})$/.exec(command)
  if(loadout){
    const keys=loadout[2].split(',')
    const items=keys.filter(k=>k!=='x').map(k=>ornaments.find(o=>o.id===k)??(restore?packPlaceholder(k):undefined))
    if(items.some(o=>!o)||new Set(items.map(o=>o.slot)).size!==items.length)return null
    return {revision:Number(loadout[1]),op:'set',items,keys}
  }
  const match=/^!tp1 (0|[1-9]\d{0,14}) (convert|buy|equip|remove) ([a-z0-9]{1,12})$/.exec(command)
  if (!match) return null
  const [,revision,op,key]=match
  if(op==='buy'&&key==='december')return {revision:Number(revision),op,key,item:{price:0}}
  const item=ornaments.find(o=>o.id===key)??(restore&&op!=='convert'?packPlaceholder(key):undefined)
  if (op==='convert' ? !['1','5','10'].includes(key) : !item) return null
  return {revision:Number(revision),op,key,item}
}

export function applyTrainerOrder(viewer,command,at=Date.now()) {
  const order=parseTrainerOrder(command)
  if(!order||!viewer||order.op==='gym')return 'tpUnavailable'
  const t=viewer.trainer??trainerState({v:1,tiers:10})
  const {revision,op,key,item}=order
  const w=wallet(t)
  if (revision!==w.revision) return 'tpChanged'
  if(op==='buy'&&(key==='december'||isFestive(key))&&!decemberEvent(at))return 'tpUnavailable'
  const cost=op==='convert'? Number(key) : op==='buy'? item.price : 0
  if(w.balance<cost) return 'tpFunds'
  if(op==='variant'){
    const name=variants[order.id].name
    if(![name,name+' ✦'].some(n=>Object.hasOwn(viewer.collection??{},n)))return 'tpUnavailable'
    if(key)(t.forms??={})[order.id]=key
    else if(t.forms)delete t.forms[order.id]
  }else if(op==='letter'){
    if(!t.letters?.includes(key)||!Object.keys(viewer.collection??{}).some(n=>/^Unown( ✦)?$/.test(n)))return 'tpUnavailable'
    t.letter=key
  }else if(op==='forecast'){
    if(!Object.keys(viewer.collection??{}).some(n=>/^Castform( ✦)?$/.test(n)))return 'tpUnavailable'
    if(key==='auto')delete t.forecast
    else t.forecast=key
  }else if(op==='title'){
    if(order.avatar!==undefined){
      const name=avatarName(order.avatar)
      if(!name||(!Object.keys(viewer.collection??{}).some(base=>photoChoices(base).includes(name))&&name!==avatarName(t.avatar??0)))return 'tpUnavailable'
    }
    if(key==='x')delete t.title
    else if(key==='rookie'&&trainerSummary(viewer).stars>0)t.title=key
    else if(t.title===key||t.legacyTitles?.includes(key)||trainerSummary(viewer).goals.some(g=>g.key===key&&g.done===g.levels.length))t.title=key
    else return 'tpUnavailable'
    if(order.avatar!==undefined)t.avatar=order.avatar
  }else if(op==='set'){
    if(order.items.some(o=>!t.owned?.includes(o.id)))return 'tpChanged'
    for(const slot of slots)delete t[slot]
    for(const o of order.items)t[o.slot]=o.id
    t.layout=order.keys
  }else if(op==='convert'){
    const money=(viewer.pokeDollars??0)+cost*rate
    if(!Number.isSafeInteger(money)) return 'tpUnavailable'
    viewer.pokeDollars=money
  } else {
    if(op==='buy'&&key==='december'){
      if([...decemberItems].every(id=>t.owned?.includes(id)))return 'tpChanged'
      t.owned=[...new Set([...(t.owned??[]),...decemberItems])]
    }else{
    const owned=t.owned?.includes(key)
    if(op==='buy' ? owned : !owned) return 'tpChanged'
    if(op==='buy') (t.owned??=[]).push(key)
    if(op==='equip' && !t[item.slot] && slots.filter(slot=>t[slot]).length>=3)return 'tpChanged'
    if(op!=='buy')delete t.layout
    if(op==='remove'){
      if(t[item.slot]!==key) return 'tpChanged'
      delete t[item.slot]
    }else if(op==='equip') t[item.slot]=key
    }
  }
  viewer.trainer=t
  t.spent=count(t.spent)+cost
  t.revision=w.revision+1
  return op==='convert'?'tpConverted':op==='buy'?'tpPurchased':(op==='equip'||op==='set'||op==='title'||op==='forecast'||op==='letter'||op==='variant')?'tpEquipped':'tpRemoved'
}
export const regions=['Kanto','Johto','Hoenn','Sinnoh','Unova','Kalos','Alola','Galar','Hisui','Paldea']
export const regionEnds=[151,251,386,493,649,721,809,898,905,1025]
export const secrets={
  alphabet:['Alfabeto Unown','Unown alphabet'],rats:['Rey rata','Rat king'],ghosts:['Pesadilla','Nightmare'],babies:['¿Quién necesita evolucionar?','Who needs evolution?'],
  untouched:['Intocable','Untouchable'],miracle:['Milagro','Miracle'],rainbow:['La suerte del principiante','Beginner’s luck'],
  shield:['Inquebrantable','Unbreakable'],rarity:['Coleccionista de rarezas','Rare collector']
}
const previousGoals={"captures":[1,10,50,100,500,1000,2000,5000,7500,10000],"bestChain":[2,3,5,8,10,20,50,100,250,500],"bestRun":[2,3,5,8,10,15,20,30,40,50],"shiny":[1,3,5,10,25,50,75,100,150,250],"legends":[1,3,5,10,25,50,75,100,150,250],"firstBall":[5,20,50,100,250,500,750,1000,1500,2500],"repeats":[5,15,30,75,150,250,500,1000,2500,5000]}
const more={
  captures:[750,1000,2000,3500,5000],bestChain:[12,15,20,25,30],
  wins:[200,350,500,750,1000],bestRun:[6,7,8,9,10],hours:[200,350,500,750,1000],
  species:[50,150,200,300,350],shiny:[12,16,20,27,35],legends:[12,16,22,30,40],
  firstBall:[350,500,700,950,1200],repeats:[250,500,1000,1750,2500],comeback:[100,250,500,750,1000],
  eggs:[2000,3000,5000,7500,10000],spins:[2000,3000,5000,7500,10000],
  raids:[100,150,250,500,1000],crafts:[20,25,30,36,42],items:[40,50,60,70,80],
  dex:[600,700,800,900,1025],sparkles:[100,200,300,400,500],trained:[100,200,300,400,500],
  healing:[200000,350000,500000,750000,1000000],tanking:[200000,350000,500000,750000,1000000],
  statuses:[1500,2000,3000,4000,5000],synergy:[100,200,300,400,500]
}
export const tracks = [
  ['captures','Capturas naturales','Wild catches',[1,10,50,100,500]],
  ['bestChain','Mejor cadena de captura','Best catch chain',[2,3,5,8,10]],
  ['wins','Victorias','Wins',[1,5,25,50,100]],
  ['bestRun','Racha de victorias','Winning streak',[1,2,3,4,5]],
  ['hours','Horas invocado','Hours summoned',[1,5,10,25,100]],
  ['species','Especies capturadas','Species caught',[1,10,25,100,250]],
  ['shiny','Destellos salvajes','Wild shinies',[1,2,3,5,8]],
  ['legends','Encuentros legendarios','Legendary catches',[1,2,3,5,8]],
  ['firstBall','A la primera','First throw',[5,20,50,100,250]],
  ['repeats','Caras conocidas','Familiar faces',[5,15,30,75,150]],
  ['comeback','Perseverancia','Persistence',[1,5,15,30,50]],
  ['eggs','Huevos abiertos','Eggs hatched',[1,10,50,250,1000]],
  ['spins','Ruleta Lucky Ball','Lucky Ball spins',[1,10,100,500,1000]],
  ['raids','Incursiones ganadas','Raids won',[1,5,10,25,50]],
  ['crafts','Fabricación','Crafting',[1,3,5,10,15]],
  ['items','Objetos equipables','Held items',[1,5,10,20,30]],
  ['dex','Especies en la colección','Collected species',[1,25,100,250,500]],
  ['sparkles','Colección shiny','Shiny collection',[1,5,10,25,50]],
  ['trained','Nivel 50','Level 50',[1,5,10,25,50]],
  ['healing','Curación efectiva','Effective healing',[100,1000,5000,25000,100000]],
  ['tanking','Daño recibido','Damage taken',[100,1000,5000,25000,100000]],
  ['statuses','Estados aplicados','Statuses inflicted',[1,10,50,200,1000]],
  ...routes.map(({name},i)=>['master'+i,'Gimnasios · '+name,'Gyms · '+name,[16]]),
  ['gymBadges','Ruta de medallas','Badge journey',[1,4,8,16,24,32,40,48,64,72]],
  ['gymStages','Gimnasios · Reto justo','Gyms · Fair challenge',[1,2,4,8,12,16,20,24,30,fairTotal]],
  ['gymRivals','Líderes vencidos en revancha','Rematch rivals defeated',[1,4,8,16,24,32,40,48,64,72]],
  ['gymWins','Victorias en revancha','Rematch wins',[1,5,10,25,50,100,200,350,500,1000]],
  ['synergy','Victorias con sinergia','Synergy wins',[1,5,10,25,50]],
  ...regions.map((name,i)=>{
    const size=regionEnds[i]-(regionEnds[i-1]||0)
    const levels=i===8?[1,2,3,4,6,7,10,14,18,23]:
      [1,...[.1,.2,.25,.4,.5,.6,.75,.9,1].map(x=>Math.ceil(size*x))]
    return ['region'+i,'Pokédex · '+name,'Pokédex · '+name,levels]
  }),
  ...Object.entries(secrets).map(([key,[es,en]])=>[key,es,en,[1]])

].map(([key,es,en,levels])=>[key,es,en,[...levels,...(more[key]??[])].sort((a,b)=>a-b)])
export const maxStars=tracks.reduce((n,t)=>n+t[3].length,0)
export const titles={
  ...secrets,...Object.fromEntries(regions.map((name,i)=>['region'+i,['Coleccionista de '+name,name+' collector']])),
  ...Object.fromEntries(routes.map(({name},i)=>['master'+i,['Maestro de '+name,name+' master']])),
  gymStages:['Maestro de etapas','Stage master'],gymBadges:['Coleccionista de medallas','Badge collector'],gymRivals:['Conquistador de ligas','League conqueror'],gymWins:['Maestro de revanchas','Rematch master'],
  rookie:['Primera estrella','First star'],
  eggs:['Maníaco de los huevos','Egg maniac'],spins:['Leyenda de la ruleta','Spin legend'],wheel:['Dueño del destino','Fate master'],
  raids:['Cazajefes','Boss hunter'],crafts:['Artesano','Artisan'],items:['Coleccionista','Collector'],
  dex:['Profesor','Professor'],sparkles:['Constelación','Constellation'],trained:['Mentor','Mentor'],
  healing:['Sanador','Healer'],tanking:['Bastión','Bastion'],statuses:['Alquimista','Alchemist'],synergy:['Estratega','Strategist'],
  captures:['Especialista de campo','Field specialist'],bestChain:['Imparable','Unstoppable'],
  wins:['Veterano de arena','Arena veteran'],bestRun:['En plena racha','On a roll'],hours:['Inseparables','Inseparable'],
  species:['Naturalista','Naturalist'],shiny:['Cazadestellos','Spark hunter'],legends:['De leyenda','Mythic'],
  firstBall:['Puntería perfecta','Perfect aim'],repeats:['Viejo amigo','Old friend'],comeback:['Incansable','Relentless']
}
export function titleName(key,en=false){return titles[key]?.[en?1:0]??''}
export function trackCapture(viewer,species,encounter,owned,misses,at){
  const t=viewer.trainer
  const id=Number(species?.id)
  if(Number.isSafeInteger(id)&&id>0&&id<100000&&!(t.caught??=[]).includes(id)){
    const before=t.caught.length
    t.caught.push(id)
    milestone(viewer,'species',before,before+1,at)
  }
  for(const [key,yes] of [['shiny',encounter.shiny],['legends',encounter.legendary],['firstBall',!misses],['repeats',owned],['comeback',misses>0]]){
    if(!yes)continue
    const before=count(t[key])
    t[key]=before+1
    milestone(viewer,key,before,t[key],at)
  }
}
const count = n => Number.isSafeInteger(n) && n >= 0 ? n : 0
const fields=['chain','run','wheel',...tracks.map(t=>t[0]).filter(k=>!k.startsWith('master')&&!['species','wins','hours','gymStages','gymBadges','gymRivals','gymWins'].includes(k))]
export function advance(viewer,key,amount,at){
  if(!viewer||!Number.isSafeInteger(amount)||amount<1)return
  const state=viewer.trainer??=trainerState({v:1,tiers:10})
  const before=count(state[key])
  const after=Object.hasOwn(secrets,key)?1:Math.min(Number.MAX_SAFE_INTEGER,before+amount)
  state[key]=after
  milestone(viewer,key,before,after,at)
}
export const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ!?'
export function randomLetter(random){return alphabet[Math.floor(random()*alphabet.length)]}
export function collectLetter(viewer,letter,at){
  if(!alphabet.split('').includes(letter))return
  const t=viewer.trainer??=trainerState({v:1,tiers:10})
  if(t.letters?.includes(letter))return
  t.letters=(t.letters??'')+letter
  if(t.letters.length===alphabet.length)advance(viewer,'alphabet',1,at)
}
// Existing DEV saves earned 10/50 once. Freeze that difference before any new win.
function legacyCredit(t){
  return t?.gymLegacy===undefined?8*gymCount(t)+47*rematchWins(t).length:count(t.gymLegacy)
}
// Freeze the difference for wins paid at 2/3 TP before the 3/5 rate.
export function priorGymRates(t){
  const diff=gymCount(t)+2*(rematchWins(t).length+count(t?.gymRepeats))
  return t?.gymPast===undefined?diff:Math.min(diff,count(t.gymPast))
}
function gymCredit(t){
  return legacyCredit(t)-priorGymRates(t)+badgeTP*gymCount(t)+rematchTP*Math.max(0,rematchWins(t).length+count(t?.gymRepeats)-count(t?.unpaidRematches)-(t?.unpaidFirst?.length??0))
}
export function trainerState(raw) {
  if (!raw || raw.v !== 1) return undefined
  const state = {v:1,balance:2,activityTP:activityCredit(raw)}
  if(raw.catalog===2)state.catalog=2
  if(count(raw.legacyCatches))state.legacyCatches=count(raw.legacyCatches)
  if(count(raw.tpCycle)>0&&raw.tpCycle<catchesPerTP)state.tpCycle=raw.tpCycle
  for (const key of fields) if(count(raw[key])||['captures','chain','run','bestRun','bestChain'].includes(key))state[key]=count(raw[key])
  state.bestChain = Math.min(500,state.captures,state.bestChain)
  state.chain = Math.min(state.chain,state.bestChain)
  state.run = Math.min(state.run,state.bestRun)
  if(Array.isArray(raw.caught))state.caught=[...new Set(raw.caught.filter(id=>Number.isSafeInteger(id)&&id>0&&id<100000))]
  if((Number.isInteger(raw.avatar)&&avatars[raw.avatar])||(typeof raw.avatar==='string'&&raw.avatar.length<=64))state.avatar=raw.avatar
  if(Object.hasOwn(titles,raw.title))state.title=raw.title
  if(raw.tiers===10)state.tiers=10
  if(Array.isArray(raw.legacyTitles))state.legacyTitles=[...new Set(raw.legacyTitles.filter(k=>Object.hasOwn(titles,k)))]
  if(typeof raw.letters==='string')state.letters=[...alphabet].filter(l=>raw.letters.includes(l)).join('')
  if(state.letters&&typeof raw.letter==='string'&&raw.letter.length===1&&state.letters.includes(raw.letter))state.letter=raw.letter
  if(['sun','rain','hail'].includes(raw.forecast))state.forecast=raw.forecast
  if(raw.forms)for(const id of Object.keys(variants)){
    const v=selectedVariant(raw,id)
    if(v)(state.forms??={})[id]=v.code
  }
  if(Array.isArray(raw.hidden))state.hidden=hiddenSpecies.filter(s=>raw.hidden.includes(s.id)).map(s=>s.id)
  const pass=gymPass(raw)
  if(pass)state.gymPass=pass
  if(gymCount(raw))state.badges=raw.badges
  if(gymCount(raw)){state.gymLegacy=legacyCredit(raw);state.gymPast=priorGymRates(raw)}
  if(count(raw.gymRepeats))state.gymRepeats=count(raw.gymRepeats)
  if(count(raw.unpaidRematches))state.unpaidRematches=Math.min(count(raw.unpaidRematches),count(raw.gymRepeats))
  if(Array.isArray(raw.unpaidFirst))state.unpaidFirst=rematchWins(raw).filter(i=>raw.unpaidFirst.includes(i))
  const pay=raw.rematchPay
  if(Number.isSafeInteger(pay?.day)&&pay.day>=0&&rematchPaid(raw,pay.day))state.rematchPay={day:pay.day,tp:pay.tp}
  const stages=stageWins(raw)
  if(stages.length)state.stageLeaders=stages
  const cleared=rematchWins(raw)
  if(cleared.length)state.rematches=cleared
  const g=raw.gymResult
  if(g&&Number.isInteger(g.index)&&g.index>=0&&g.index<72){
    const rounds=g.rounds??[g]
    const bounded=(a,min,max)=>Array.isArray(a)&&a.length>=min&&a.length<=max
    const valid=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max
    const clean=[]
    if(bounded(rounds,1,3))for(const r of rounds){
      if(!bounded(r?.ids,3,8)||!r.ids.every(n=>n>0&&valid(n,99999)))break
      const n=r.ids.length
      const rows=a=>bounded(a,1,47)&&a.every(f=>bounded(f,n,n)&&f.every(v=>valid(v,100)))
      if(!rows(r.frames))break
      const replay={won:r.won===true,ids:r.ids,frames:r.frames}
      if(bounded(r.faces,n,n)&&r.faces.every(f=>typeof f==='string'&&/^\d{1,5}(-alt\d{1,2})?(-s)?$/.test(f)))replay.faces=r.faces
      if(rows(r.positions)&&r.positions.length===r.frames.length&&bounded(r.actions,r.frames.length,r.frames.length)&&r.actions.every(x=>valid(x,64))){
        replay.positions=r.positions
        replay.actions=r.actions
      }
      clean.push(replay)
    }
    if(clean.length&&clean.length===rounds.length)state.gymResult={index:g.index,...(g.paid===true?{paid:true}:{}),...(g.rate===10?{rate:10}:{}),won:g.won===true,first:g.first===true,bonus:g.bonus===true&&cleared.includes(g.index),rematch:g.rematch===true,rounds:clean,...(typeof g.replay==='string'&&g.replay.length<=16384?{replay:g.replay}:{})}
  }
  state.dates = {}
  for(const n of [1,5,20,50,100])if(count(raw.dates?.['wheel'+n]))state.dates['wheel'+n]=raw.dates['wheel'+n]
  for (const [key,,,goals] of tracks) for (const goal of goals) {
    const id = key + goal
    // Dates identify the awarded tier, not the new numeric threshold.
    const old=raw.balance!==2 && previousGoals[key]
    const source=old?key+old[goals.indexOf(goal)]:id
    const at = count(raw.dates?.[source])
    if (at && at < 8640000000000000) state.dates[id] = at
  }
  if (raw.spent !== undefined || raw.revision !== undefined) {
    state.spent = Number.isSafeInteger(raw.spent) && raw.spent >= 0 ? raw.spent : Number.MAX_SAFE_INTEGER
    state.revision = count(raw.revision)
    state.owned = ornaments.filter(o=>Array.isArray(raw.owned) && raw.owned.includes(o.id)).map(o=>o.id)
    if(Array.isArray(raw.owned))for(const id of new Set(raw.owned.slice(0,100))){
      const item=packPlaceholder(id)
      if(!item)continue
      if(!state.owned.includes(id))state.owned.push(id)
      if(raw[item.slot]===id)state[item.slot]=id
    }
    for (const o of ornaments) if (raw[o.slot]===o.id && state.owned.includes(o.id)) state[o.slot]=o.id
    if(Array.isArray(raw.layout) && raw.layout.length===3 && raw.layout.every(k=>typeof k==='string' && k.length<=12)){
      const saved=parseTrainerOrder('!tp1 0 set '+raw.layout.join(','),true)
      if(saved && saved.items.length===slots.filter(s=>state[s]).length && saved.items.every(o=>state[o.slot]===o.id))state.layout=saved.keys
    }
  }
  return state
}

export function mergeTrainer(a,b) {
  if (!a || !b) return a ?? b
  if(b.catalog===2)a.catalog=2
  if(b.legacyCatches)a.legacyCatches=Math.max(a.legacyCatches??0,b.legacyCatches)
  a.activityTP=Math.min(Number.MAX_SAFE_INTEGER,activityCredit(a)+activityCredit(b))
  a.tpCycle=Math.max(count(a.tpCycle),count(b.tpCycle))
  if (a.spent !== undefined || b.spent !== undefined) {
    a.spent=Math.min(Number.MAX_SAFE_INTEGER,count(a.spent)+count(b.spent))
    a.revision=Math.max(count(a.revision),count(b.revision))+1
    delete a.layout
    a.owned=[...new Set([...(a.owned??[]),...(b.owned??[])])]
    for(const slot of slots) if (!a[slot] && b[slot]) a[slot]=b[slot]
  }
  const left=gymPass(a),right=gymPass(b)
  if(right&&(!left||right.day>left.day))a.gymPass=right
  else if(left&&right?.day===left.day)a.gymPass={day:left.day,used:Math.min(dailyGymLimit,left.used+right.used)}
  if(gymCount(a)||gymCount(b))a.gymPast=Math.max(priorGymRates(a),priorGymRates(b))
  if(gymCount(a)||gymCount(b))a.gymLegacy=Math.max(legacyCredit(a),legacyCredit(b))
  if(a.gymRepeats||b.gymRepeats)a.gymRepeats=count(a.gymRepeats)+count(b.gymRepeats)
  const x=a.rematchPay,y=b.rematchPay
  if(y&&(!x||x.day<y.day))a.rematchPay=y
  else if(x&&x.day===y?.day)a.rematchPay={day:x.day,tp:Math.min(dailyRematchTP,x.tp+y.tp)}
  const stages=new Set([...stageWins(a),...stageWins(b)])
  if(stages.size)a.stageLeaders=[...stages]
  const cleared=new Set([...rematchWins(a),...rematchWins(b)])
  if(gymCount(b)>gymCount(a))a.badges=b.badges
  if(a.unpaidRematches||b.unpaidRematches){
    a.unpaidRematches=count(a.unpaidRematches)+count(b.unpaidRematches)
  }
  if(a.unpaidFirst||b.unpaidFirst)a.unpaidFirst=[...cleared].filter(i=>
    (!a.rematches?.includes(i)||a.unpaidFirst?.includes(i))&&(!b.rematches?.includes(i)||b.unpaidFirst?.includes(i)))
  if(cleared.size)a.rematches=[...cleared]
  if(b.forms)a.forms={...b.forms,...a.forms}
  if(b.hidden)a.hidden=[...new Set([...(a.hidden??[]),...b.hidden])]
  if(b.letter)a.letter??=b.letter
  if(b.forecast)a.forecast??=b.forecast
  if(b.letters)for(const l of b.letters)collectLetter({trainer:a},l,Date.now())
  if(b.caught)a.caught=[...new Set([...(a.caught??[]),...b.caught])]
  if(!a.title&&b.title)a.title=b.title
  if(b.legacyTitles)a.legacyTitles=[...new Set([...(a.legacyTitles??[]),...b.legacyTitles])]
  if(b.avatar!==undefined)a.avatar??=b.avatar
  for (const key of fields) if(b[key])a[key]=Math.max(count(a[key]),b[key])
  for (const [id,at] of Object.entries(b.dates)) a.dates[id] = Math.min(at,a.dates[id] ?? at)
  return a
}

const thresholds=new Map(tracks.map(([key,,,goals])=>[key,goals]))
export function milestone(viewer,key,before,after,at) {
  const goals = thresholds.get(key)
  for (const goal of goals) if (before < goal && after >= goal) {
    const t = viewer.trainer ??= trainerState({v:1,tiers:10})
    t.dates[key+goal] ??= at
  }
}

export function trainerSummary(viewer,en=false,includeGoals=true) {
  const state = trainerState(viewer.trainer) ?? trainerState({v:1,tiers:10})
  const m = viewer.metrics ?? {}
  const minutes = count(m.summonMinutes ?? Math.floor((m.summonSeconds ?? 0)/60))
  const clearedGyms=rematchWins(state),gymRivals=clearedGyms.length
  const values = {...state,gymStages:stageWins(state).length,gymBadges:gymCount(state),gymRivals,gymWins:gymRivals+count(state.gymRepeats),species:state.caught?.length??0,wins:count(m.wins),hours:Math.floor(minutes/60)}
  routes.forEach((_,i)=>values['master'+i]=regionTotal(state,i,clearedGyms))
  let stars = 0
  if(!includeGoals){
    for(const [key,,,levels] of tracks){
      const value=count(values[key])
      for(const n of levels)if(value>=n)stars++
    }
    return {stars}
  }
  const goals = tracks.map(([key,es,english,levels])=>{
    const value = count(values[key])
    const done = levels.filter(n=>value>=n).length
    stars += done
    return {key,label:en?english:es,value,levels,done,dates:levels.map(n=>state.dates[key+n])}
  })
  const rank=ranks.findLast(r=>stars>=r.stars)[en?'en':'es']
  return {...values,minutes,losses:count(m.losses),stars,rank,goals}
}

export function upgradeTiers(viewer){
  const t=viewer.trainer
  if(!t||t.tiers===10)return
  const oldTitles=trainerSummary(viewer).goals.filter(g=>{
    const oldMax=g.key==='region8'?7:g.key.startsWith('region')?g.levels.at(-1):
      g.key==='species'?250:(previousGoals[g.key]??g.levels)[4]
    return oldMax && g.value>=oldMax
  }).map(g=>g.key)
  if(t.title)oldTitles.push(t.title)
  if(oldTitles.length)t.legacyTitles=[...new Set(oldTitles)]
  t.tiers=10
}
export function trainerCard(viewer,en=false) {
  const t=trainerSummary(viewer,en)
  return [viewer.displayName,titleName(t.title,en),t.rank,'★ '+t.stars+'/'+maxStars,wallet(t).balance+' TP', (en?'Catches ':'Capturas ')+t.captures,
    (en?'Chain ':'Cadena ')+t.chain, (en?'Wins ':'Victorias ')+t.wins,
    (en?'Streak ':'Racha ')+t.run, t.hours+' h '+t.minutes%60+' min'].filter(Boolean).join(' · ')
}
