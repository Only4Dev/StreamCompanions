// Compare DEV Electron logic with the exact static simulator shipped to browsers.
import assert from 'node:assert/strict'
import {readFileSync as read,writeFileSync} from 'node:fs'
import {gymRound,packReplay,replayKitsFor} from '../dev/gym-round.js'
import {leaderEntries} from '../desktop/gym-plans.js'
import {gymAt,challengeRules} from '../ui/gym-routes.js'
const root=new URL('../cloud/public/assets/portal-static-v4/gym/',import.meta.url)
const manifest=JSON.parse(read(new URL('index.json',root)))
let last
globalThis.self={}
globalThis.postMessage=value=>{last=structuredClone(value)}
await import(new URL(manifest.simulation,root))
const send=data=>{last=null;self.onmessage({data:structuredClone(data)});return last}
import {ultimateLevel} from '../ui/levels.js'
let webUlts=0,ultimates=0,locked=0
let total=0,steps=0,bytes=0,old=0
const count=+(process.argv[2]||8)
for(let i=0;i<count;i++){
 const index=i%72, rematch=process.argv[3]==='mega'?1:i%2
 const version=process.argv[4]?Number(process.argv[4]):12
 const g=challengeRules(gymAt(index),index+rematch,version<3,version)
 const players=leaderEntries(challengeRules(gymAt((index+8)%72),rematch?72:0))
  .map(a=>({...a,medals:undefined,canMegaEvolve:false,heldItem:a.canMegaEvolve?'leftovers':a.heldItem,team:'player',viewerId:'player',hpBoost:1,portrait:String(a.id)}))
 if(process.argv[3]==='medals')players[0].medals=i%2?[14,30,71]:[3,9,4]
 const recipe={v:1,players,seeds:[],checks:[],kits:version>=12?[]:undefined},wins=[]
 let seed=91417+i
 for(let r=0;r<3;r++){
  recipe.seeds.push(seed)
  const round=gymRound(players,g,r,seed)
  recipe.kits?.push(replayKitsFor(round.battle))
  const frames=[],positions=[]
  do{
   if(round.ticks%60===0||round.done){
    frames.push(round.battle.actors.map(a=>Math.ceil(100*a.hp/a.maxHp)))
    positions.push(round.battle.actors.map(a=>Math.round(a.x/19.2)))
   }
   if(round.done)break
   round.step()
  }while(true)
  for(const actor of round.battle.actors){
   if(actor.level<ultimateLevel){
    assert.equal(actor.ultimatePp,0)
    assert.equal(actor.ultimateUses,0)
    locked++
   }else ultimates+=actor.ultimateUses
  }
  old+=JSON.stringify({frames,positions,actions:frames.map(()=>0)}).length
  total++;steps+=round.ticks
  seed=round.nextSeed
  recipe.checks.push(round.check)
  wins.push(round.battle.winner?.team==='player')
  if(wins.filter(w=>w===wins.at(-1)).length===2)break
 }
 const encoded=JSON.stringify({...JSON.parse(packReplay(recipe)),v:version})
 bytes+=encoded.length
 const data={init:JSON.parse(encoded),index,rematch,wins}
 const reply=send(data)
 assert.equal(reply.verified,true,JSON.stringify({index,reply}))
 for(const id of reply.ids)assert.ok(manifest.packs[id],String(id))
 for(const [start,won] of wins.entries()){
  let end=send({start,steps:0})
  for(let frame=0;!end.done&&frame<451;frame++){
   for(const a of end.view.actors){
    if(a.level<ultimateLevel)assert.ok(!a.ulting&&a.ultimateCharge===undefined)
    if(a.ulting)webUlts++
   }
   end=send({steps:6})
  }
  assert.equal(end.done,true)
  assert.equal(end.view.actors.length,8)
 }
 if(i===0&&process.argv[3]==='mega'){
  const ids=[...players,...leaderEntries(g)].map(a=>a.id)
  writeFileSync('.sc-dev/mega-fixture.json',JSON.stringify({recipe:encoded,rounds:wins.map(won=>({won,ids}))}))
 }
 data.init.checks[0]='invalid'
 assert.equal(send(data).error,'Error: rules')
}
if(ultimates)assert.ok(webUlts>0)
console.log({series:count,total,steps,ultimates,locked,webUlts,averageRecipe:Math.round(bytes/count),averageOldSamples:Math.round(old/count)})
