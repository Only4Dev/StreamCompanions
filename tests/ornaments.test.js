import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createGame} from '../desktop/game.js'
import {wallet,trainerSummary,parseTrainerOrder,trainerState} from '../ui/trainer.js'
import {recognizedChatCommand} from '../desktop/commands.js'
const id='twitch:99'
const make=progress=>createGame({trainerEnabled:true,progress:progress??{viewers:{[id]:{
  collection:{Rattata:0},balls:{normal:5},trainer:{v:1,captures:3,activityTP:13,dates:{captures1:123456}}
}}},catalog:[{name:'Rattata',id:19}]})

test('TP cannot be minted from chat, old statistics, negative values or stale forms',()=>{
  const game=make()
  const action='!tp1 0 convert 5'
  assert.equal(recognizedChatCommand(action),null)
  for(const command of ['!tp1 0 convert -1','!tp1 0 buy missing','!tp2 0 convert 1','!tp1 0 convert 50'])
    assert.equal(parseTrainerOrder(command),null)
  assert.equal(wallet({wins:99}).balance,0)
  assert.equal(wallet(trainerState({v:1,captures:5,spent:-1})).balance,0)
  assert.equal(game.trainerOrder(id,action),'tpConverted')
  const saved=JSON.parse(JSON.stringify(game.progress()))
  assert.equal(saved.viewers[id].pokeDollars,500)
  assert.equal(wallet(saved.viewers[id].trainer).balance,8)
  assert.equal(make(saved).trainerOrder(id,action),'tpChanged')
  assert.equal(game.trainerOrder(id,'!tp1 1 buy nova'),'tpFunds')
  assert.equal(game.trainerOrder(id,'!tp1 1 equip nova'),'tpChanged')
  assert.equal(game.trainerOrder('kick:77',action),'tpUnavailable')
})

test('ornaments persist per owner, stay outside combat and preserve prestige',()=>{
  const profile=make().progress()
  profile.viewers[id].trainer.activityTP=23
  const game=make(profile)
  const before=trainerSummary(game.progress().viewers[id]).stars
  assert.equal(game.trainerOrder(id,'!tp1 0 buy aurora'),'tpPurchased')
  assert.equal(game.trainerOrder(id,'!tp1 0 buy aurora'),'tpChanged')
  assert.equal(game.trainerOrder(id,'!tp1 1 buy frost'),'tpPurchased')
  assert.equal(game.progress().viewers[id].trainer.aura,undefined)
  assert.equal(game.trainerOrder(id,'!tp1 2 set aurora,frost,x'),'tpEquipped')
  const saved=JSON.parse(JSON.stringify(game.progress()))
  const restored=make(saved)
  restored.chat(id,'!summon Rattata')
  const view=restored.overlay('companions').viewers[id]
  assert.equal(view.aura,'aurora')
  assert.equal(view.spark,'frost')
  assert.equal(view.trainer,undefined)
  assert.equal(restored.trainerOrder(id,'!tp1 3 remove frost'),'tpRemoved')
  assert.equal(restored.overlay('companions').viewers[id].spark,undefined)
  assert.equal(restored.trainerOrder(id,'!tp1 4 equip frost'),'tpEquipped')
  const player=restored.progress().viewers[id]
  assert.equal(wallet(player.trainer).balance,3)
  assert.equal(trainerSummary(player).stars,before)
})

test('all DEV ornament slots persist together and replace only their own category',async()=>{
  const {ornaments,slots}=await import('../ui/ornaments.js')
  const {applyTrainerOrder}=await import('../ui/trainer.js')
  const viewer={trainer:{v:1,captures:1000,activityTP:1000,dates:{}}}
  const expected={}
  assert.equal(new Set(ornaments.map(o=>o.id)).size,ornaments.length)
  for(const [i,item] of ornaments.entries()){
    assert.equal(applyTrainerOrder(viewer,'!tp1 '+i+' buy '+item.id,Date.UTC(2026,11,10)),'tpPurchased')
    assert.equal(viewer.trainer[item.slot],undefined)
  }
  const rev=ornaments.length
  const save=(n,keys)=>applyTrainerOrder(viewer,'!tp1 '+n+' set '+keys)
  assert.equal(save(rev,'blue,gold,x'),'tpUnavailable')
  assert.equal(save(rev,'aurora,x,x,x'),'tpUnavailable')
  assert.equal(save(rev,'eclipse,dreepy,blue'),'tpEquipped')
  assert.equal(save(rev,'x,x,x'),'tpChanged')
  Object.assign(expected,{scene:'eclipse',pet:'dreepy',aura:'blue'})
  viewer.trainer=trainerState(JSON.parse(JSON.stringify(viewer.trainer)))
  assert.deepEqual(viewer.trainer.layout,['eclipse','dreepy','blue'])
  assert.equal(save(rev+1,'x,x,x'),'tpEquipped')
  assert.ok(slots.every(slot=>!viewer.trainer[slot]))
  assert.equal(save(rev+2,'eclipse,dreepy,blue'),'tpEquipped')
  const game=make({viewers:{[id]:{collection:{Rattata:0},trainer:viewer.trainer}}})
  game.chat(id,'!summon Rattata')
  const actor=game.overlay('companions').viewers[id]
  for(const slot of slots)assert.equal(actor[slot],expected[slot])
  assert.equal(actor.owned,undefined)
})

test('ornaments follow visible pose dimensions and growth, including wide sprites',async()=>{
  const {effectScale}=await import('../ui/ornaments.js')
  const small=effectScale(28,18,3),large=effectScale(51,68,3)
  assert.ok(large>small*2)
  assert.ok(effectScale(100,20,3)>large)
  assert.ok(Math.abs(effectScale(51,68,4.35)/large-1.45)<.001)
})

test('community leaderboard paginates by prestige and exposes no viewer IDs',async()=>{
  const {DatabaseSync}=await import('node:sqlite')
  const {leaderboard}=await import('../cloud/trainer-page.js')
  const db=new DatabaseSync(':memory:')
  try{
    db.exec('CREATE TABLE viewer_progress(community_id,viewer_id,payload,PRIMARY KEY(community_id,viewer_id)); CREATE TABLE community_rankings(community_id,metric,pages)')
    const insert=db.prepare('INSERT INTO viewer_progress VALUES (?,?,?)')
    for(let n=0;n<23;n++)insert.run('local','secret:'+n,JSON.stringify({displayName:'Name'+n,metrics:{wins:n},trainer:{v:1,captures:n,spent:n}}))
    insert.run('other','hidden',JSON.stringify({displayName:'Private',metrics:{wins:999}}))
    const {rankingSnapshot}=await import('../desktop/rankings.js')
    const snapshot=rankingSnapshot(Object.fromEntries(db.prepare("SELECT * FROM viewer_progress WHERE community_id='local'").all().map(v=>[v.viewer_id,JSON.parse(v.payload)])))
    for(const [metric,pages] of Object.entries(snapshot))db.prepare('INSERT INTO community_rankings VALUES(?,?,?)').run('local',metric,JSON.stringify(pages))
    const adapter={prepare:sql=>({bind:(...args)=>({all:()=>({results:db.prepare(sql).all(...args)})})})}
    const page=n=>leaderboard(adapter,'local','secret:22',n,false,String)
    const first=await page(1),second=await page(2)
    assert.equal(first.match(/class="rank-line"/g).length,20)
    assert.equal(second.match(/class="rank-line"/g).length,3)
    assert.match(first,/Name22 · Tú/)
    assert.match(first,/★ 4/)
    assert.doesNotMatch(first+second,/Private|secret:/)
  }finally{db.close()}
})

test('shop sells only, inventory has three slots and saving rejects unowned effects',async()=>{
  const {ornamentPage}=await import('../cloud/ornament-page.js')
  const {applyTrainerOrder}=await import('../ui/trainer.js')
  const viewer={trainer:{v:1,captures:20,owned:['aurora'],aura:'aurora',spent:5}}
  const page=wardrobe=>ornamentPage(viewer,'local',false,String,null,wardrobe)
  assert.doesNotMatch(page(false),/data-fitting|Comprar y equipar|data-try|solo en invocaciones/i)
  assert.equal(page(true).match(/data-slot="/g).length,3)
  assert.doesNotMatch(page(true),/data-buy/)
  assert.equal(applyTrainerOrder(viewer,'!tp1 0 set x,dragon,x'),'tpChanged')
  assert.equal(viewer.trainer.aura,'aurora')
  assert.equal(viewer.trainer.spent,5)
})

test('legacy credit uses the higher estimate once, new players get no migration',()=>{
  for(const [n,total] of [[2,2],[19,19],[37,20]]){
    const profile=make({viewers:{[id]:{collection:{Rattata:0},shinyCaptures:{19:n},balls:{}}}}).progress()
    const t=profile.viewers[id].trainer
    assert.equal(t.captures,total)
    assert.equal(wallet(t).balance,Math.floor(total/10))
    assert.equal(t.tpCycle??0,total%10)
    const restored=make(JSON.parse(JSON.stringify(profile))).progress().viewers[id].trainer
    assert.equal(restored.captures,total)
    assert.equal(wallet(restored).balance,wallet(t).balance)
  }
  const fresh=make({viewers:{}})
  fresh.chat(id,'!poke join')
  assert.equal(make(fresh.progress()).progress().viewers[id].trainer.captures,0)
})
test('one December claim, permanent ten TP price and preserved ownership',async()=>{
  const {applyTrainerOrder}=await import('../ui/trainer.js')
  const {isFestive,ornaments}=await import('../ui/ornaments.js')
  const v={trainer:{v:1,tiers:10,owned:['lights']}}
  const submit=(rev,m=11)=>applyTrainerOrder(v,'!tp1 '+rev+' buy december',Date.UTC(2026,m,10))
  assert.equal(submit(0,9),'tpUnavailable')
  assert.equal(submit(0),'tpPurchased')
  assert.equal(submit(1),'tpChanged')
  const saved=trainerState(v.trainer)
  assert.equal(saved.owned.filter(isFestive).length,8)
  assert.equal(wallet(saved).balance,0)
  for(const o of ornaments)assert.equal(o.price,isFestive(o.id)?0:10)
})
