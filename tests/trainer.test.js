import test from 'node:test'
import assert from 'node:assert/strict'
import { createGame } from '../desktop/game.js'
import { recognizedChatCommand } from '../desktop/commands.js'
import { openProgress } from '../desktop/progress.js'
import { trainerSummary, trainerState, wallet, milestone } from '../ui/trainer.js'
import { trainerPage } from '../cloud/trainer-page.js'
const id='twitch:42', other='kick:43'
const player=()=>({displayName:'Luna',collection:{},balls:{normal:10,great:0,ultra:0,master:30}})
function fixture(progress={viewers:{[id]:player(),[other]:player()}}){
  let time=1700000000000
  const rolls=[]
  const game=createGame({trainerEnabled:true,progress,now:()=>time, random:()=>.99999,
    onAnalytics:(kind,event)=>{if(kind==='capture')rolls.push(event.chance)},
    catalog:[{name:'Rattata',id:19}]})
  return {game,rolls,step:ms=>{time+=ms;game.snapshot()},state:()=>game.progress().viewers[id].trainer}
}
test('natural chain bonus caps, failed throw keeps it, manual encounters excluded, skipping breaks it',()=>{
  const {game:g,state,rolls,step}=fixture()
  for(let i=0;i<11;i++){
    g.spawn('Rattata')
    assert.equal(g.chat(id,'!catch master'),i?'duplicateReward':'caught')
    assert.equal(g.chat(id,'!catch master'),'alreadyCaught')
  }
  assert.equal(state().chain,11)
  g.spawn('Rattata')
  assert.equal(g.chat(id,'!catch'),'escaped')
  assert.equal(state().chain,11)
  const boosted=rolls.at(-1)
  g.chat(id,'!catch master')
  g.forceWildEncounter('Rattata')
  g.chat(id,'!catch')
  assert.ok(Math.abs(boosted-rolls.at(-1)-.1)<.00001)
  assert.equal(state().captures,12)
  g.spawn('Rattata')
  step(600001)
  assert.equal(state().chain,0)
  assert.equal(state().bestChain,12)
})
test('summon XP bonus leaves currency unchanged and persists across SQLite restart',t=>{
  const {game:g,step}=fixture()
  g.spawn('Rattata')
  g.chat(id,'!catch master')
  g.chat(id,'!summon Rattata')
  step(100000)
  const data=g.progress()
  assert.equal(data.viewers[id].collection.Rattata,808)
  assert.equal(data.viewers[id].pokeDollars,200)
  const db=openProgress(':memory:')
  t.after(()=>db.close())
  db.save(data)
  const restored=fixture(db.load())
  assert.equal(restored.state().chain,1)
  assert.equal(restored.state().dates.captures1,1700000000000)
  assert.deepEqual(db.viewer(id).trainer,restored.state())
  assert.equal(g.trainerCard(id),restored.game.trainerCard(id))
})
test('legacy facts have no invented dates, victories merge and erasure clears the card',()=>{
  const {game:g}=fixture()
  assert.equal(recognizedChatCommand('!trainercard'),'!trainercard')
  assert.equal(recognizedChatCommand('!trainercard someone'),null)
  const old=trainerSummary({metrics:{wins:5,summonMinutes:61}})
  assert.equal(old.stars,3)
  assert.equal(old.goals[2].dates[0],undefined)
  assert.equal(trainerState({v:1,chain:99,captures:-5}).chain,0)
  for(let i=0;i<3;i++)g.recordBattle([id,other],other)
  g.recordBattle([id,other],id)
  g.linkKickViewer(other,id)
  assert.equal(g.progress().viewers[id].trainer.bestRun,3)
  assert.equal(g.trainerCard(other),null)
  assert.ok(trainerPage(g.progress().viewers[id],true,String).includes('Winning streak'))
  g.applyErasure({viewer_id:id,generation:1,active:false})
  assert.equal(g.trainerCard(id),null)
})

test('the first hour publishes with its achievement without sending each elapsed minute',t=>{
  const {game:g,step}=fixture()
  g.spawn('Rattata')
  g.chat(id,'!catch master')
  g.chat(id,'!summon Rattata')
  const db=openProgress(':memory:')
  t.after(()=>db.close())
  db.save(g.progress())
  step(59*60000)
  db.save(g.progress())
  assert.equal(db.viewer(id).metrics.summonMinutes,0)
  step(60000)
  db.save(g.progress())
  assert.equal(db.viewer(id).metrics.summonMinutes,60)
  assert.equal(trainerSummary(db.viewer(id)).hours,1)
  assert.ok(db.viewer(id).trainer.dates.hours1)
})

test('trainer titles require a completed milestone and do not spend TP',()=>{
  const {game:g}=fixture()
  assert.equal(g.trainerOrder(id,'!tp1 0 title rookie'),'tpUnavailable')
  g.spawn('Rattata')
  g.chat(id,'!catch master')
  assert.equal(g.trainerOrder(id,'!tp1 0 title eggs'),'tpUnavailable')
  const before=trainerSummary(g.progress().viewers[id])
  assert.equal(g.trainerOrder(id,'!tp1 0 title rookie'),'tpEquipped')
  assert.equal(g.trainerOrder(id,'!tp1 0 title x'),'tpChanged')
  const after=trainerSummary(g.progress().viewers[id])
  assert.equal(after.stars,before.stars)
  assert.equal(after.spent,0)
  assert.match(g.trainerCard(id),/Primera estrella/)
  const restored=fixture(g.progress())
  assert.equal(restored.state().title,'rookie')
  assert.equal(restored.game.trainerOrder(id,'!tp1 1 title x'),'tpEquipped')
  assert.doesNotMatch(restored.game.trainerCard(id),/Primera estrella/)
})

test('legacy species, shinies and items credit prestige without inventing captures or reward dates',()=>{
  const v=player()
  v.collection={Rattata:300000,'Rattata ✦':0}
  v.heldItems=['eviolite']
  const {game:g}=fixture({viewers:{[id]:v}})
  const t=trainerSummary(g.progress().viewers[id])
  assert.deepEqual([t.dex,t.region0,t.trained,t.sparkles,t.items,t.species],[1,1,1,1,1,0])
  assert.deepEqual(t.dates,{})
  assert.equal(t.eggs,undefined)
  g.recordSupport([{viewerId:id,healing:120,tanking:1200,statuses:3}])
  const updated=trainerSummary(g.progress().viewers[id])
  assert.equal(updated.shield,1)
  assert.ok(updated.dates.healing100)
  assert.ok(updated.dates.statuses1)
})

test('separate achievement page explains time remaining and keeps secrets locked',()=>{
  const v={...player(),metrics:{summonMinutes:38}}
  const goals=trainerPage(v,false,String,'lab',true)
  assert.match(goals,/22 min/)
  assert.match(goals,/1 h/)
  assert.match(goals,/1000/)
  assert.match(goals,/Logro secreto/)
  assert.doesNotMatch(goals,/Rey rata|data-trainer-seen|data-title/)
  assert.doesNotMatch(trainerPage(v,false,String),/data-track=|data-trainer-seen/)
})

test('distinct natural catches count once and do not use evolutions as catches',()=>{
  const {game:g}=fixture()
  for(let i=0;i<2;i++){g.spawn('Rattata');g.chat(id,'!catch master')}
  const t=trainerSummary(g.progress().viewers[id])
  assert.equal(t.captures,2)
  assert.equal(t.species,1)
  assert.equal(t.repeats,1)
  assert.equal(t.firstBall,2)
})

test('avatar and title save atomically and reject stale or invalid choices',()=>{
  const {game:g}=fixture()
  assert.equal(g.trainerOrder(id,'!tp1 0 card eggs 3'),'tpUnavailable')
  assert.equal(g.trainerOrder(id,'!tp1 0 card x 12'),'tpUnavailable')
  assert.equal(g.trainerOrder(id,'!tp1 0 card x 5'),'tpUnavailable')
  g.spawn('Rattata');g.chat(id,'!catch master')
  assert.equal(g.trainerOrder(id,'!tp1 0 card x pRattata'),'tpEquipped')
  assert.equal(g.trainerOrder(id,'!tp1 0 card x 2'),'tpChanged')
  const restored=fixture(g.progress())
  assert.equal(restored.state().avatar,'Rattata')
  assert.equal(restored.state().spent,0)
  assert.equal(restored.state().revision,1)
})

test('gym route renders saved slots without loading the live stream',async()=>{
  const {gymPage}=await import('../cloud/gym-page.js')
  const html=gymPage('dev',[{pokemon:'Pikachu'}],false,String)
  assert.match(html,/Pikachu/)
  assert.match(html,/Brock/)
  assert.doesNotMatch(html,/iframe|player.twitch|web-game.js/)
})

test('ten achievement levels and single-star secrets match the final prestige rank',async()=>{
  const {tracks,maxStars,secrets,ranks}=await import('../ui/trainer.js')
  const {megaRecipes}=await import('../ui/megas.js')
  assert.equal(maxStars,388)
  assert.equal(ranks.at(-1).stars,338) // Bonus secrets never move the existing rank.
  for(const [key,,,tiers] of tracks){
    assert.equal(tiers.length,Object.hasOwn(secrets,key)||key.startsWith('master')?1:10)
    assert.ok(tiers.every((n,i)=>n>0&&(!i||tiers[i-1]<n)),key)
  }
  assert.equal(tracks.find(t=>t[0]==='crafts')[3].at(-1),Object.keys(megaRecipes).length)
  assert.equal(tracks.some(t=>t[0]==='wheel'),false)
  const summary=trainerSummary({trainer:{v:1,captures:10,shield:1}})
  assert.equal(summary.stars,3)
})
test('legacy titles survive the tier expansion and collection determines Pokédex ranks',async()=>{
  const {rankingSnapshot}=await import('../desktop/rankings.js')
  const v={...player(),trainer:{v:1,captures:500,caught:[1,2]},collection:{Rattata:0,'Rattata ✦':0}}
  const {game:g}=fixture({viewers:{[id]:v}})
  assert.equal(g.trainerOrder(id,'!tp1 0 title captures'),'tpEquipped')
  assert.equal(rankingSnapshot(g.progress().viewers).species[0][0][1],1)
})
test('a 500 capture chain remains capped across restarts',()=>{
  const v={...player(),trainer:{v:1,captures:499,chain:499,bestChain:499}}
  const {game:g}=fixture({viewers:{[id]:v}})
  for(let i=0;i<2;i++){g.spawn('Rattata');g.chat(id,'!catch master')}
  const state=fixture(g.progress()).state()
  assert.equal(state.bestChain,500)
  assert.equal(state.chain,500)
  assert.equal(state.dates.bestChain30,undefined) // historical record, no new reward
})

test('prestige v2 changes require an explicit migration',async()=>{
  const {tracks,ranks}=await import('../ui/trainer.js')
  const {default:v1}=await import('./prestige-v2.json',{with:{type:'json'}})
  assert.deepEqual(ranks.map(r=>r.stars),v1.ranks)
  for(const [k,goals] of Object.entries(v1.goals))assert.deepEqual(tracks.find(t=>t[0]===k)?.[3],goals,k)
})
test('Unown letters merge once and stay separate from captures',async()=>{
  const {alphabet,collectLetter,mergeTrainer}=await import('../ui/trainer.js')
  const a={},b={}
  for(const l of alphabet.slice(0,20))collectLetter(a,l,100)
  for(const l of alphabet.slice(10))collectLetter(b,l,101)
  const t=trainerState(mergeTrainer(a.trainer,b.trainer))
  assert.equal(t.letters,alphabet)
  assert.equal(t.alphabet,1)
  assert.equal(t.captures,0)
  assert.ok(t.dates.alphabet1)
})
test('weather and shiny form photos require ownership and current revision',async()=>{
  const {applyTrainerOrder}=await import('../ui/trainer.js')
  const v=player()
  assert.equal(applyTrainerOrder(v,'!tp1 0 forecast sun'),'tpUnavailable')
  v.collection.Castform=0
  const order='!tp1 0 card x p'+encodeURIComponent('Castform ✦ · sun')
  assert.equal(applyTrainerOrder(v,order),'tpUnavailable')
  v.collection['Castform ✦']=0
  assert.equal(applyTrainerOrder(v,order),'tpEquipped')
  assert.equal(applyTrainerOrder(v,'!tp1 0 forecast sun'),'tpChanged')
  assert.equal(applyTrainerOrder(v,'!tp1 1 forecast sun'),'tpEquipped')
  assert.equal(trainerState(v.trainer).forecast,'sun')
})

test('Unown wild encounter shares one letter, eggs collect without capture credit',()=>{
  let roll=.5
  const g=createGame({trainerEnabled:true,random:()=>roll,catalog:[{id:201,name:'Unown'}],
    progress:{viewers:{[id]:{...player(),luckyBall:{eggs:{normal:1}}},[other]:player()}}})
  g.spawn('Unown')
  roll=.2
  g.chat(id,'!catch master')
  roll=.7
  g.chat(other,'!catch master')
  const state=()=>g.progress().viewers
  assert.equal(state()[id].trainer.letters,'O')
  assert.equal(state()[other].trainer.letters,'O')
  g.openLuckyBallEggs({id:'egg',viewerId:id,type:'normal'})
  const t=state()[id].trainer
  assert.equal(t.letters.length,2)
  assert.equal(t.eggs,1)
  assert.equal(t.captures,1)
  assert.equal(t.firstBall,1)
  assert.deepEqual(t.caught,[201])
  assert.equal(g.trainerOrder(id,'!tp1 0 letter A'),'tpUnavailable')
  assert.equal(g.trainerOrder(id,'!tp1 0 letter O'),'tpEquipped')
})

test('activity TP is never inferred from imported wins, dates or achievements',()=>{
 const viewer={trainer:trainerState({v:1,captures:5000,dates:{captures1:12345}}),metrics:{wins:1000}}
 assert.ok(trainerSummary(viewer).stars>0)
 milestone(viewer,'wins',0,1000,1700000000000)
 assert.equal(wallet(viewer.trainer).earned,0)
 const old={v:1,balance:2,tiers:10,captures:27,dates:{captures1:12345},spent:5}
 const saved=trainerState(old)
 assert.equal(wallet(saved).balance,32)
 saved.dates.wins1=1700000000000
 assert.equal(wallet(trainerState(JSON.parse(JSON.stringify(saved)))).balance,32)
})
test('one TP per winning viewer or successful raid participant, no reward for spectators, draws or duplicate slots',()=>{
 const {game:g}=fixture()
 const earned=key=>wallet(g.progress().viewers[key].trainer).earned
 g.recordBattle([id,id,other],undefined)
 g.recordBattle([id,id],id)
 assert.equal(earned(id),0)
 g.recordBattle([id,id,other],id)
 assert.equal(earned(id),1)
 assert.equal(earned(other),0)
 g.grantRaidRewards([other,other],[],true,'medium')
 assert.equal(earned(id),1)
 assert.equal(earned(other),1)
 g.grantRaidRewards([id,other],[],true,'medium')
 assert.deepEqual([earned(id),earned(other)],[2,2])
})
test('natural capture credit survives save and excludes manual encounters',()=>{
 const {game:g,state}=fixture()
 for(let i=0;i<9;i++){g.spawn('Rattata');g.chat(id,'!catch master')}
 assert.equal(wallet(state()).balance,0)
 const saved=fixture(JSON.parse(JSON.stringify(g.progress())))
 saved.game.forceWildEncounter('Rattata')
 saved.game.chat(id,'!catch master')
 assert.equal(wallet(saved.state()).balance,0)
 saved.game.spawn('Rattata')
 saved.game.chat(id,'!catch master')
 assert.equal(wallet(saved.state()).balance,1)
 assert.equal(saved.state().tpCycle,0)
})
test('gym achievements distinguish badge count, unique opponents and repeat wins',()=>{
 const t=trainerState({v:1,badges:8,gymLegacy:0,rematches:[1,2,3,4],gymRepeats:6})
 const goals=trainerSummary({trainer:t}).goals.filter(g=>g.key.startsWith('gym'))
 assert.deepEqual(goals.map(g=>[g.value,g.done]),[[8,3],[0,0],[4,2],[10,3]])
 assert.equal(wallet(t).earned,46)
})

test('a settled challenge pays once and cancelling never pays TP',()=>{
 for(const cancelled of [true,false]){
  const viewers=Object.fromEntries([id,other].map(k=>[k,{...player(),collection:{Rattata:0},challengeTickets:1,pokeDollars:20000}]))
  const {game:g}=fixture({viewers,config:{shopPrices:{'challenge-ticket':5000}}})
  for(const key of [id,other])g.chat(key,'!summon Rattata')
  assert.equal(g.beginChallenge(id,other,5000),true)
  g.settleChallenge(cancelled?undefined:other,cancelled)
  g.settleChallenge(other)
  assert.equal(wallet(g.progress().viewers[other].trainer).earned,cancelled?0:1)
  assert.equal(wallet(g.progress().viewers[id].trainer).earned,0)
 }
})
