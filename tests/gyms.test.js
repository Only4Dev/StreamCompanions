import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame} from '../desktop/game.js'
import {trainerState,wallet,mergeTrainer} from '../ui/trainer.js'
import {gymAt,stage,roster,stageCap} from '../ui/gym-routes.js'
import {gymPage} from '../cloud/gym-page.js'
import {teamBook,activeSlots} from '../cloud/movesets.js'
import {battleSpecies} from '../dev/battle.js'
import {xpAtLevel} from '../ui/levels.js'
const id='twitch:777'
test('72 gym opponents, level caps and optional stages',()=>{
 for(let i=0;i<72;i++){
  const g=gymAt(i)
  assert.equal(g.index,i)
  for(const n of roster(g))assert.ok(battleSpecies(n))
 }
 assert.deepEqual([1,2,3].map(stage),[1,2,3])
 assert.deepEqual([10,15,20,25,30,50].map(stageCap),[1,1,2,2,3,3])
 const html=gymPage('dev',[{pokemon:'Bulbasaur'}],false,String,{trainer:{badges:7},collection:{Bulbasaur:xpAtLevel(40)}},id,'1')
 assert.match(gymPage('dev',[{pokemon:'Bulbasaur'}],false,String,{collection:{Bulbasaur:xpAtLevel(40)}},id,'0'),/Lv. 40 → 10/)
 assert.match(html,/Revancha/)
 assert.match(html,/Nivel máximo 50/)
 assert.match(html,/Brock/)
 assert.doesNotMatch(html,/Falkner/)
 assert.match(gymPage('dev',[],false,String,{trainer:{badges:8}},id,'1'),/Falkner/)
})
test('legacy team remains A and active preset is independent',()=>{
 const legacy=[{pokemon:'Rotom',form:1}]
 const b=teamBook(legacy)
 b.B=[{pokemon:'Rotom',form:2}]
 b.active='B'
 assert.deepEqual(activeSlots(b),b.B)
 assert.deepEqual(b.A,legacy)
 assert.deepEqual(b.C,[])
})
test('gym battles check eligibility, save a badge and reward once',async()=>{
 const collection={Bulbasaur:xpAtLevel(40),Squirtle:xpAtLevel(45),Ivysaur:xpAtLevel(30),Magnemite:xpAtLevel(30),Growlithe:xpAtLevel(30)}
 let seed=17
 const items=['leftovers','sitrus-berry','shell-bell','quick-claw']
 const training=Object.fromEntries([1,7,58,81].map(n=>[n,{points:75,stats:distribute(n===58?'strike':'burst',75)}]))
 const game=createGame({trainerEnabled:true,random:()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296),catalog:[{name:'Bulbasaur',id:1},{name:'Squirtle',id:7},{name:'Ivysaur',id:2},{name:'Magnemite',id:81},{name:'Growlithe',id:58}],
   progress:{viewers:{[id]:{displayName:'Test',collection:{...collection},training:structuredClone(training),heldItems:items}}}})
 const slots=['Squirtle','Bulbasaur','Growlithe','Magnemite'].map((pokemon,i)=>({pokemon,heldItem:items[i]}))
 const order={op:'gym',revision:0,index:0}
 assert.equal(await game.gym(id,slots,{...order,index:1}),'tpChanged')
 assert.equal(await game.gym(id,[{pokemon:'Charizard'}],order),'tpUnavailable')
 const fight=game.gym(id,slots,order)
 await new Promise(resolve=>setImmediate(resolve))
 game.setBattleActive(true)
 // Interleave a stream battle with gym slices, then replay it alone with the same seed.
 const stream=()=>{
  let s=2026
  const entries=leaderEntries(challengeRules(gymAt(0),0)).map((a,i)=>({...a,team:i<2?'a':'b',viewerId:String(i)}))
  return createBattle(entries,{duration:90,random:()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296)})
 }
 const live=stream()
 let concurrentTicks=0,done=false
 const interleave=async()=>{
  while(!done&&!live.over){
   live.step(1/30)
   concurrentTicks++
   await new Promise(resolve=>setImmediate(resolve))
  }
 }
 const ticking=interleave()
 try{assert.equal(await fight,'tpEquipped')}finally{done=true;await ticking}
 assert.ok(concurrentTicks>0)
 const reference=stream()
 for(let n=0;n<concurrentTicks;n++)reference.step(1/30)
 const snapshot=b=>b.actors.map(a=>[a.x,a.hp])
 assert.deepEqual(snapshot(live),snapshot(reference))
 const v=game.progress().viewers[id]
 assert.equal(v.collection.Bulbasaur,collection.Bulbasaur)
 assert.deepEqual(v.training,training)
 assert.equal(v.trainer.badges,1)
 assert.deepEqual(v.trainer.stageLeaders,[0])
 assert.equal(v.trainer.gymResult.rounds.filter(r=>r.won).length,2)
 assert.ok(v.trainer.gymResult.rounds.length<=3)
 assert.equal(wallet(v.trainer).earned,3)
 assert.equal(await game.gym(id,slots,order),'tpChanged')
 assert.equal(await game.gym(id,slots,{...order,revision:1}),'tpEquipped')
 game.setBattleActive(false)
 const t=trainerState(game.progress().viewers[id].trainer)
 assert.ok(t.gymResult.rounds.length>=2&&t.gymResult.rounds.length<=3)
 assert.ok(t.gymResult.rounds.every(r=>r.frames.length===r.positions.length&&r.faces.length===8))
 assert.equal(t.gymResult.first,false)
 assert.equal(t.gymResult.rematch,true)
 assert.equal(wallet(t).earned,t.gymResult.won?8:3)
 assert.equal(mergeTrainer(t,trainerState({v:1,badges:1})).badges,1)
})

import {leaderEntries} from '../desktop/gym-plans.js'
import {challengeRules} from '../ui/gym-routes.js'
import {validTraining} from '../ui/training.js'
import {heldItems} from '../ui/held-items.js'
import {moves} from '../dev/battle.js'
test('Every region uses four fighters, individual training budgets and three distinct rematch teams',()=>{
 for(let i=0;i<72;i++){
  const teams=new Set()
  for(const r of [-1,0,1,2]){
   const g=challengeRules(gymAt(i),r<0?i:i+1)
   const team=leaderEntries(g,Math.max(0,r))
   assert.equal(new Set(team.map(a=>a.id)).size,4)
   if(i===2&&r===-1)assert.ok(team.some(x=>x.id===26&&stage(x.id)>stageCap(g.cap)))
   if(r>=0)teams.add(team.map(a=>a.id).sort().join())
   const points=r<0?g.points:75
   for(const a of team){
    assert.ok(heldItems[a.heldItem])
    assert.equal(a.level,g.cap)
    assert.ok(validTraining({points,stats:a.training}))
    assert.equal(Object.values(a.training).reduce((n,x)=>n+x,0),points)
    assert.ok(a.selectedMoves.some(k=>moves[k].power>0))
   }
  }
  assert.equal(teams.size,3)
 }
})

import {challengeGym} from '../desktop/gym-engine.js'
import {distribute,gymTraining} from '../desktop/gym-plans.js'
import {equippedMoves,createBattle} from '../dev/battle.js'
test('rematch payout survives reload, retry and merge without double credit',async()=>{
 const ids=[260,68,395,445],items=['leftovers','sitrus-berry','shell-bell','quick-claw']
 const slots=ids.map((n,i)=>({pokemon:String(n),heldItem:items[i]}))
 const viewer={heldItems:items,collection:Object.fromEntries(ids.map(n=>[n,xpAtLevel(50)])),trainer:trainerState({v:1,badges:1})}
 const game={trainerEnabled:true,secret:()=>null,variant:()=>null,battleTraining:(_,name,id)=>{
  const stats=battleSpecies(id)[1]
  return distribute(stats[1]>=stats[3]?'strike':'burst',75)
 }}
 for(let revision=0;revision<4;revision++){
  let seed=17
  assert.equal(await challengeGym(game,viewer,slots,{index:0,revision,serverDay:gymDay()+Number(revision===3)},Number,()=>false,()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)),'tpEquipped')
  viewer.trainer=trainerState(JSON.parse(JSON.stringify(viewer.trainer)))
  assert.equal(viewer.trainer.gymResult.won,true)
  assert.equal(gymRemaining(viewer.trainer,gymDay()+Number(revision===3)),dailyGymLimit)
  assert.equal(viewer.trainer.gymResult.bonus,revision!==2)
  assert.equal(wallet(viewer.trainer).earned,[15,20,20,25][revision])
 }
 const merged=mergeTrainer(viewer.trainer,trainerState({v:1,badges:2,rematches:[0,1,1,3,-1]}))
 assert.deepEqual(merged.rematches,[0,1])
 assert.equal(wallet(merged).earned,130)
})
test('real equipped moves and HP stay inside gym rules',()=>{
 for(let i=0;i<72;i++)for(let r=-1;r<3;r++){
  const g=challengeRules(gymAt(i),r<0?i:i+1)
  assert.ok(g.hpBoost>=1&&g.hpBoost<=(r<0?1:1.25))
  for(const a of leaderEntries(g,Math.max(0,r))){
   assert.deepEqual(equippedMoves(a.id,a.types,a.final,a.level,a.selectedMoves,a.selectedAt,a.tmMoves),a.selectedMoves)
  }
 }
 const g=challengeRules(gymAt(4),5)
 const team=leaderEntries(g)
 assert.ok(team[0].selectedMoves.includes('toxicspikes')&&team[0].selectedMoves.includes('taunt'))
 const b=createBattle([...team.map(a=>({...a,team:'player',hpBoost:1})),...team])
 assert.equal(b.actors[4].maxHp,Math.round(b.actors[0].maxHp*g.hpBoost))
})

test('gym vitamin limits preserve allocations, round ties consistently and never grant extra points',()=>{
 const raw=Object.freeze({attack:25,defense:20,specialAttack:20,hp:10})
 assert.deepEqual(gymTraining(raw,8),{attack:3,defense:2,specialAttack:2,hp:1})
 assert.deepEqual(gymTraining({speed:8,hp:8},5),{hp:3,speed:2})
 assert.deepEqual(gymTraining({hp:3},8),{hp:3})
 assert.deepEqual(gymTraining(undefined,8),{})
 for(let i=0;i<72;i++){
  const g=gymAt(i)
  const cap=challengeRules(g,i).trainingCap
  assert.equal(cap,[8,20,30,40,50,60,70,75][i%8])
  assert.equal(challengeRules(g,i+1).trainingCap,75)
  assert.deepEqual(gymTraining(raw,75),raw)
  for(let n=0;n<=75;n++){
   const stats=distribute('medic',n)
   const scaled=gymTraining(stats,cap)
   assert.equal(Object.values(scaled).reduce((a,b)=>a+b,0),Math.min(n,cap))
   for(const [k,v] of Object.entries(scaled)){
    assert.ok(v<=stats[k]&&Math.abs(v-stats[k]*Math.min(1,cap/n))<1)
   }
  }
 }
})

import {gymRemaining,gymDay,dailyGymLimit} from '../ui/gym-routes.js'
test('daily gym pass shares ten series, preserves retries and rolls over on server UTC',async()=>{
 const day=gymDay(Date.UTC(2026,11,31,23,59,59))
 const viewer={trainer:trainerState({v:1,gymPass:{day,used:9}}),collection:{Bulbasaur:xpAtLevel(1)}}
 const slots=[{pokemon:'Bulbasaur'}]
 const game={trainerEnabled:true,secret:()=>null,variant:()=>null,battleTraining:()=>({})}
 const play=(revision,serverDay=day,busy=()=>false)=>challengeGym(game,viewer,slots,{revision,index:0,serverDay},()=>1,busy,()=>.5)
 assert.equal(gymRemaining(undefined,day),dailyGymLimit)
 assert.equal(await play(0,day,()=>true),'tpUnavailable')
 assert.equal(gymRemaining(viewer.trainer,day),1)
 const receipts=await Promise.all([play(0),play(0)])
 assert.deepEqual(receipts.sort(),['tpChanged','tpEquipped'])
 viewer.trainer=trainerState(JSON.parse(JSON.stringify(viewer.trainer)))
 assert.equal(viewer.trainer.gymResult.won,false)
 assert.equal(gymRemaining(viewer.trainer,day),0)
 assert.equal(await play(1),'tpUnavailable')
 assert.equal(await play(1,day+1),'tpEquipped')
 assert.equal(gymRemaining(viewer.trainer,day+1),9)
 assert.equal(await play(2,day),'tpUnavailable')
 const merged=mergeTrainer(viewer.trainer,trainerState({v:1,gymPass:{day:day+1,used:4}}))
 assert.equal(gymRemaining(merged,day+1),5)
 assert.equal(gymRemaining(merged,day+2),10)
})
test('gym page blocks exhausted passes and preserves team comparison',()=>{
 const trainer={badges:1,gymPass:{day:gymDay(),used:10}}
 const html=gymPage('dev',{active:'A',A:[{pokemon:'Bulbasaur'}],B:[{pokemon:'Squirtle'}]},false,String,{trainer,collection:{Bulbasaur:0,Squirtle:0}},id,'0')
 assert.match(html,/Vidas · 0\/10/)
 assert.equal((html.match(/<button type="submit" data-challenge data-blocked disabled>(Revancha|Desafiar)/g)??[]).length,9)
 assert.match(html,/Equipo B/)
 assert.match(html,/Analizar rival/)
})

import {recognizedChatCommand} from '../desktop/commands.js'
import {trainerWiki} from '../cloud/trainer-page.js'
import {helpPage} from '../cloud/help.js'
test('medals chat reads the current profile without changing it',()=>{
 const game=createGame({trainerEnabled:true,progress:{viewers:{[id]:{displayName:'Test',collection:{Bulbasaur:0},trainer:{v:1,badges:17}}}}})
 const before=JSON.stringify(game.progress())
 assert.equal(recognizedChatCommand(' !MEDALLAS '),'!medallas')
 assert.equal(recognizedChatCommand('!badges'),'!medallas')
 assert.equal(recognizedChatCommand('!medallas extra'),null)
 assert.equal(game.medalCard(id),'Test · Medallas 17/72')
 assert.equal(game.medalCard(id,true),'Test · Badges 17/72')
 assert.equal(game.medalCard('twitch:123'),null)
 assert.equal(JSON.stringify(game.progress()),before)
})
test('wiki and help explain attempts, reset time, first wins and medals',()=>{
 for(const en of [true,false]){
  const html=trainerWiki(en)
  for(const value of ['gym-guide','00:00 UTC','!medallas','5 TP','8 · 20 · 30 · 40 · 50 · 60 · 70 · 75'])assert.ok(html.includes(value))
  assert.ok(html.includes(en?'10 lives':'10 vidas'))
  assert.match(helpPage(en?'en':'es','',true),/!medallas/)
  assert.doesNotMatch(helpPage(en?'en':'es',''),/!medallas/)
 }
})

import {gymRound} from '../dev/gym-round.js'
import {battleView} from '../dev/battle-view.js'
test('seeded gym round reproduces every tick and stream snapshot after JSON transport',()=>{
 const g=challengeRules(gymAt(4),5)
 const players=leaderEntries(challengeRules(gymAt(0),8)).map(a=>({...a,team:'player',viewerId:'player'}))
 const left=gymRound(players,g,0,478)
 const right=gymRound(JSON.parse(JSON.stringify(players)),g,0,478)
 let shots=0
 while(!left.done){
  left.step();right.step()
  assert.equal(left.check,right.check)
  if(left.ticks%15===0){
   const a=structuredClone(battleView(left.battle))
   assert.deepEqual(a,battleView(right.battle))
   shots+=a.projectiles.length+a.effects.length
  }
 }
 assert.ok(shots>0)
 assert.equal(left.done,right.done)
 assert.equal(left.battle.winner?.team,right.battle.winner?.team)
})

import {rematchMega} from '../ui/gym-routes.js'
import {megaForms} from '../ui/megas.js'
test('72 rematches use the same compatible Mega once per round without extra HP',()=>{
 for(let i=0;i<72;i++){
  const g=challengeRules(gymAt(i),72)
  const stone=rematchMega(g)
  assert.equal(g.hpBoost,1)
  assert.ok(megaForms[stone])
  assert.equal(rematchMega(challengeRules(gymAt(i),i)),null)
  assert.equal(rematchMega(challengeRules(gymAt(i),72,true)),null)
  for(let r=0;r<3;r++){
   const team=leaderEntries(g,r)
   const aces=team.filter(a=>a.canMegaEvolve)
   assert.equal(aces.length,1)
   assert.equal(aces[0].id,megaForms[stone].id)
   assert.equal(aces[0].heldItem,stone)
   if(i===0){
    assert.equal(aces[0].id,208)
    assert.ok(aces[0].selectedMoves.includes('sandstorm'))
    assert.ok(team.some(a=>a.id===346))
   }
  }
 }
 const html=gymPage('dev',[],false,String,{trainer:{badges:1}},id,'0')
 assert.match(html,/Mega Steelix/)
 assert.doesNotMatch(gymPage('dev',[],false,String,{},id,'0'),/Mega Steelix/)
})
test('Brock rematch activates Steelix with the existing stat rules and keeps base HP',()=>{
 const g=challengeRules(gymAt(0),1)
 const events=[]
 const b=gymRound(leaderEntries(challengeRules(gymAt(1),0)).map(a=>({...a,team:'player',viewerId:'player'})),g,0,532,e=>{if(e.kind==='mega')events.push(e)})
 const steelix=b.battle.actors.find(a=>a.team==='leader'&&a.id===208)
 const {maxHp,attack,defense}=steelix
 for(let tick=0;tick<95;tick++)b.step()
 assert.equal(events.length,1)
 assert.equal(steelix.form,'mega-stone-208')
 assert.equal(steelix.maxHp,maxHp)
 assert.ok(steelix.defense>defense&&steelix.attack>attack)
 assert.ok(steelix.abilities.has('sturdy'))
})

test('one home badge in campaign, one trio in rematches, and original rules for v3',()=>{
 for(let i=0;i<72;i++){
  const team=n=>leaderEntries(challengeRules(gymAt(i),n)).flatMap(a=>a.medals??[])
  assert.deepEqual(team(i),[i])
  assert.equal(new Set(team(72)).size,3)
  assert.ok(leaderEntries(challengeRules(gymAt(i),72,false,3)).every(a=>!a.medals))
 }
})
test('all Dragon rematches use four permanent auras, even in the third round',()=>{
 for(const i of [15,39,63])for(let r=0;r<3;r++){
  const g=challengeRules(gymAt(i),72)
  const {battle}=gymRound(leaderEntries(challengeRules(gymAt(0),0)).map(a=>({...a,team:'player',viewerId:'player'})),g,r,100)
  for(const a of battle.actors.slice(4)){
   assert.ok(a.synergies.has('dragon'))
   assert.equal(battle.activeDragonAuras(a).length,4)
  }
 }
})
test('old gym rewards survive repeated saves without adding a second legacy credit',()=>{
 let t={v:1,badges:3,rematches:[1,2],spent:70,revision:5}
 for(let j=0;j<3;j++){
  t=trainerState(JSON.parse(JSON.stringify(t)))
  assert.equal(wallet(t).balance,60)
 }
 t.gymRepeats=1
 assert.equal(wallet(t).balance,65)
})
test('blocked leech restores zero HP instead of corrupting the attacker',()=>{
 const g=challengeRules(gymAt(55),72)
 g.cover=242
 const players=[254,389,3,149].map(id=>{
  const [,stats,types,final]=battleSpecies(id)
  return {id,team:'player',viewerId:'player',stats,types,final,level:50}
 })
 const {battle}=gymRound(players,g,0,550117)
 const [a]=battle.actors
 a.hp-=10
 const hp=a.hp
 const target=battle.actors[4]
 target.leech={source:a.index,next:0,ends:10}
 target.sanctuaryUntil=10
 battle.step(1/30)
 assert.equal(a.hp,hp)
})
import {fairStage,fairTotal,stageWins} from '../ui/gym-routes.js'
import {parseTrainerOrder,trainerSummary} from '../ui/trainer.js'
test('Fair challenge counts only distinct normal victories at original stage 1 or 2',()=>{
 assert.equal(fairTotal,36)
 const all=Array.from({length:72},(_,i)=>i)
 const eligible=all.filter(i=>i%8<4)
 assert.deepEqual(stageWins({badges:72,stageLeaders:[...all]}),eligible)
 for(const i of all)assert.equal(fairStage(challengeRules(gymAt(i),72)),0)
 const a=trainerState({v:1,badges:8,stageLeaders:[0,0,4,5]})
 const b=trainerState({v:1,badges:8,stageLeaders:[0,1,3]})
 assert.deepEqual(stageWins(mergeTrainer(a,b)),[0,1,3])
 assert.equal(trainerSummary({trainer:{v:1,badges:72}}).gymStages,0)
 assert.equal(parseTrainerOrder('!tp1 3 gym 0 B normal').mode,'normal')
 assert.equal(parseTrainerOrder('!tp1 3 gym 0 C rematch').mode,'rematch')
 assert.equal(parseTrainerOrder('!tp1 3 gym 0 X normal'),null)
})
test('normal retry after a badge earns missing challenge once without TP or rematch credit',async()=>{
 const names=['Squirtle','Bulbasaur','Growlithe','Magnemite','Charizard']
 const catalog=names.map((name,i)=>({name,id:[7,1,58,81,6][i]}))
 const heldItems=['leftovers','sitrus-berry','shell-bell','quick-claw']
 const slots=names.slice(0,4).map((pokemon,i)=>({pokemon,heldItem:heldItems[i]}))
 const training=Object.fromEntries([1,7,58,81,6].map(n=>[n,{points:75,stats:distribute(n===58?'strike':'burst',75)}]))
 const viewer={collection:Object.fromEntries(names.map(n=>[n,xpAtLevel(50)])),training,heldItems,trainer:{v:1,badges:1,revision:1,gymLegacy:0}}
 for(const evolved of [true,false]){
  let seed=17
  const game=createGame({trainerEnabled:true,random:()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296),catalog,progress:{viewers:{[id]:structuredClone(viewer)}}})
  const team=structuredClone(slots)
  if(evolved)team[2].pokemon='Charizard'
  assert.equal(await game.gym(id,team,{index:1,revision:1,mode:'rematch'}),'tpChanged')
  let losses=0
  for(const revision of [1,2]){
   assert.equal(await game.gym(id,team,{index:0,revision,mode:'normal'}),'tpEquipped')
   const t=game.progress().viewers[id].trainer
   assert.equal(t.gymResult.rematch,false)
   if(!evolved&&revision===1)assert.equal(t.gymResult.won,true)
   assert.deepEqual(stageWins(t),evolved?[]:[0])
   assert.equal(t.badges,1)
   if(!t.gymResult.won)losses++
   assert.equal(t.gymPass?.used??0,losses)
   assert.equal(wallet(t).earned,2)
   assert.equal(trainerSummary({trainer:t}).gymWins,0)
  }
 }
})

test('offline gym keeps the map readable and blocks every challenge even with attempts',()=>{
 const html=gymPage('dev',[{pokemon:'Bulbasaur'}],false,String,{collection:{Bulbasaur:0}},id,'0',false)
 assert.match(html,/Brock/)
 assert.match(html,/app del streamer está desconectada/)
 assert.equal((html.match(/data-challenge data-blocked disabled/g)??[]).length,8)
 assert.match(gymPage('dev',[],false,String,{},id,'0',true),/data-challenge  disabled/)
})

test('Brock replay preserves effective kits across installations and verifies legacy Dragapult',async()=>{
 const {activeLearnsets,applyLearnsets,addNewMovesToLegacyLearnsets}=await import('../dev/battle.js')
 const {createSimulation}=await import('../ui/gym-simulation.js')
 const stock=activeLearnsets()
 const settings=move=>({...stock,species:{...stock.species,887:{...stock.species[887],
  progression:['dualchop','fireblast',move,'dragondarts']}}})
 const old=settings('double')
 assert.equal(addNewMovesToLegacyLearnsets(old).species[887].progression[2],'dragondance')
 assert.equal(old.species[887].progression[2],'double')
 const custom=settings('quick')
 assert.equal(addNewMovesToLegacyLearnsets(custom).species[887].progression[2],'quick')
 const game={trainerEnabled:true,secret:()=>null,variant:()=>null,battleTraining:()=>null}
 for(const [data,third] of [[old,'double'],[custom,'quick'],[stock,'dragondance']]){
  const slots=['887','9','6','3'].map(pokemon=>({pokemon}))
  const viewer={trainer:trainerState({v:1}),collection:Object.fromEntries(slots.map(s=>[s.pokemon,xpAtLevel(50)]))}
  try{
   applyLearnsets(data)
   assert.equal(await challengeGym(game,viewer,slots,{index:0,revision:0},Number,()=>false,()=>0),'tpEquipped')
  }finally{applyLearnsets(stock)}
  const result=trainerState(viewer.trainer).gymResult
  const init=JSON.parse(result.replay)
  assert.equal(init.v,12)
  assert.equal(init.kits.length,result.rounds.length)
  assert.equal(init.kits[0][0].moves[2],third)
  assert.equal(init.kits[0].length,8)
  const wins=result.rounds.map(r=>r.won)
  let reply
  const run=createSimulation(msg=>{reply=msg})
  const check=recipe=>{run({data:{init:recipe,index:0,rematch:0,wins}});return reply}
  assert.equal(check(init).verified,true,JSON.stringify(reply))
  const legacy={...init,v:11,kits:undefined}
  if(data===old){
   const {gymRound,unpackReplay}=await import('../dev/gym-round.js')
   const {challengeRules}=await import('../ui/gym-routes.js')
   const baseline=gymRound(unpackReplay(legacy).players,challengeRules(gymAt(0),0,false,11),0,init.seeds[0])
   while(!baseline.done)baseline.step()
   assert.notEqual(baseline.check,init.checks[0])
  }
  if(data!==custom){
   assert.equal(check(legacy).verified,true)
   run({data:{start:0,steps:2701}})
   assert.equal(reply.done,true)
   assert.equal(check({...legacy,checks:['bad',...legacy.checks.slice(1)]}).error,'Error: rules')
  }
  assert.equal(check({...init,kits:[]}).error,'Error: recipe kits')
  assert.equal(check({...init,checks:['bad',...init.checks.slice(1)]}).error,'Error: rules')
 }
})

test('Brock limits level and vitamins for battle only',async()=>{
 const {unpackReplay}=await import('../dev/gym-round.js')
 const collection={'25':xpAtLevel(50),'7':xpAtLevel(5)}
 const viewer={trainer:trainerState({v:1}),collection:{...collection}}
 const game={trainerEnabled:true,secret:()=>null,variant:()=>null,battleTraining:()=>distribute('strike',75)}
 await challengeGym(game,viewer,[{pokemon:'25'},{pokemon:'7'}],{index:0,revision:0},Number,()=>false,()=>.5)
 const {players}=unpackReplay(JSON.parse(viewer.trainer.gymResult.replay))
 assert.deepEqual(players.map(p=>p.level),[10,5])
 for(const p of players)assert.equal(Object.values(p.training).reduce((a,b)=>a+b,0),8)
 assert.deepEqual(viewer.collection,collection)
})

test('Exp Share gives a quarter of earned stream XP once to another family',()=>{
 const game=createGame({catalog:[{name:'Bulbasaur',id:1},{name:'Squirtle',id:7}],progress:{viewers:{
  [id]:{displayName:'Test',collection:{Bulbasaur:0,Squirtle:0},pokeDollars:200000}
 }}})
 const order={id:'exp1',viewerId:id,item:'exp-share',price:100000}
 assert.equal(game.fulfillOrder(order),'purchased')
 assert.equal(game.fulfillOrder({...order,id:'exp2'}),'owned')
 assert.equal(game.progress().viewers[id].pokeDollars,100000)
 assert.equal(game.progress().viewers[id].expShare,true)
 game.recordBattle([id,'other'],null,null,[{viewerId:id,speciesKey:'Bulbasaur',damageFraction:1},{viewerId:id,speciesKey:'Squirtle'}])
 const c=game.progress().viewers[id].collection
 assert.ok(c.Bulbasaur>0)
 assert.equal(c.Squirtle,c.Bulbasaur/4)
})
test('all gym plans have four moves per slot and a smaller campaign budget',()=>{
 for(let i=0;i<72;i++){
  const base=challengeRules(gymAt(i),i),rematch=challengeRules(gymAt(i),72)
  assert.ok(base.points<rematch.points)
  for(const g of [base,rematch])for(let round=0;round<(g.rematch?3:1);round++){
   const team=leaderEntries(g,round)
   assert.ok(team.some(a=>a.selectedMoves.some(k=>!moves[k].power)),String(i))
   for(const a of team){assert.equal(new Set(a.selectedMoves).size,4,i+' '+a.id);assert.ok(a.behaviour&&a.behaviour!=='auto',i+' '+a.id)}
  }
 }
})
test('move notes exist in both languages for every attack',async()=>{
 const {describeMove}=await import('../cloud/move-description.js')
 for(const [k,m] of Object.entries(moves))for(const en of [false,true]){
   const {effects}=describeMove(k,m,en)
   assert.ok(effects.length&&!/undefined|NaN/.test(effects.join()),k)
 }
})

test('regional mastery needs all eight distinct rematches, including Paldea',async()=>{
 const {trainerSummary,titleName}=await import('../ui/trainer.js')
 for(let i=0;i<9;i++){
  const trainer={v:1,badges:(i+1)*8,rematches:[]}
  const goal=()=>trainerSummary({trainer}).goals.find(g=>g.key==='master'+i)
  assert.equal(goal().value,8)
  assert.equal(goal().done,0)
  assert.match(gymPage('dev',[],false,String,{trainer},id,String(i)),/50% · Maestro de/)
  for(let j=0;j<7;j++)trainer.rematches.push(i*8+j)
  trainer.rematches.push(i*8)
  assert.equal(goal().done,0)
  trainer.rematches.push(i*8+7)
  assert.equal(goal().done,1)
  assert.match(titleName(goal().key),/^Maestro de /)
 }
})
