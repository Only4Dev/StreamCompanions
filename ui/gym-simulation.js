import {slotVariant,hiddenSpecies} from './variant-data.js'
import {moves} from '../dev/battle.js'
import {gymRound,unpackReplay} from '../dev/gym-round.js'
import {battleView} from '../dev/battle-view.js'
import {gymAt,challengeRules} from './gym-routes.js'
export function createSimulation(postMessage){
let gym,recipe,round,index,events=[],stats
function start(n){
 index=n
 events=[]
 stats=Array.from({length:recipe.players.length+4},()=>({damage:0,taken:0,heal:0}))
 round=gymRound(recipe.players,gym,n,recipe.seeds[n],e=>{
  if(e.kind==='damage'){
   if(stats[e.source])stats[e.source].damage+=e.amount
   if(stats[e.target])stats[e.target].taken+=e.amount
  }
  if(e.kind==='heal'&&stats[e.source])stats[e.source].heal+=e.amount
  if(['damage','heal','tactic','dodge','screen'].includes(e.kind)||e.effect==='taunt')
   events.push([e.source,e.target??e.source,e.move||moves[e.moveId]?.name||e.moveId,e.kind,e.amount,e.effect])
 },recipe)
}
function verify(data){
 const ids=new Set(),forms={}
 const collect=(id,key)=>{if(key)(forms[id]??=new Set()).add(key)}
 for(let n=0;n<recipe.seeds.length;n++){
  start(n)
  for(const e of round.entries)ids.add(e.id)
  for(const e of round.entries)collect(e.id,/-(alt\d+)/.exec(e.portrait)?.[1])
  do{
   for(const a of round.battle.actors){
    collect(a.id,a.form)
    if(a.appearance?.id){ids.add(a.appearance.id);collect(a.appearance.id,a.appearance.form)}
   }
   if(round.done)break
   round.step()
  }while(true)
  if(round.check!==recipe.checks[n]||(round.battle.winner?.team==='player')!==data.wins[n])throw Error('rules')
 }
 return {verified:true,ids:[...ids],forms}
}
return ({data})=>{
 try{
  if(data.init){
   recipe=unpackReplay(data.init)
   if(recipe.v!==1||recipe.players.length<1||recipe.players.length>4||recipe.seeds.length!==data.wins.length||data.wins.length>3)throw Error('recipe')
   gym=challengeRules(gymAt(data.index),data.index+Number(data.rematch),data.init.v<3,data.init.v)
   recipe.legacyDragapult=false
   let result
   try{result=verify(data)}catch(error){
    // Only retry the known pre-migration defaults. Verify the entire series again.
    if(data.init.v!==11||error.message!=='rules'||!recipe.players.some(p=>p.id===887))throw error
    recipe.legacyDragapult=true
    result=verify(data)
   }
   postMessage(result)
   return
  }
  if(data.start!=null)start(data.start)
  const end=Math.min(2701,round.ticks+data.steps)
  while(!round.done&&round.ticks<end)round.step()
  const view=battleView(round.battle)
  view.duelRound=index+1
  view.duelTotal=recipe.seeds.length
  view.actors.forEach((a,i)=>{
   const e=round.entries[i]
   a.shiny=e.portrait?.endsWith('-s')
   a.variantCode=Number(/-alt(\d+)/.exec(e.portrait)?.[1])||undefined
   if(a.variantCode)a.variantLabel=slotVariant(null,a.id,a.variantCode)?.label??hiddenSpecies.find(h=>h.source===a.id&&h.code===a.variantCode)?.name
   a.target=round.battle.actors[i].intentIndex
  })
  postMessage({view,index,stats,events:events.splice(-5),done:round.done,serial:data.serial})
  events=[]
 }catch(err){
  postMessage({error:String(err),detail:{phase:data.init?'verify':'play',round:index+1,
   ticks:round?.ticks,actual:round?.check,legacyDragapult:recipe?.legacyDragapult}})
 }
}
}
if(typeof self!=='undefined'&&typeof document==='undefined')self.onmessage=createSimulation(value=>globalThis.postMessage(value))
