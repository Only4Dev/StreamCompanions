import test from 'node:test'
import assert from 'node:assert/strict'
import {medals,equipped} from '../ui/badge-rules.js'
import {badgeEffects} from '../dev/badge-effects.js'
import {medalPage,medalSlots,explanation} from '../cloud/medals.js'
import {gymRound,packReplay,unpackReplay} from '../dev/gym-round.js'
import {leaderEntries} from '../desktop/gym-plans.js'
import {gymAt,challengeRules} from '../ui/gym-routes.js'
import {readFileSync} from 'node:fs'

test('72 medals, matching regional assets, localized descriptions and three validated slots',()=>{
 assert.equal(medals.length,72)
 assert.equal(new Set(medals.map(m=>m.name)).size,72)
 for(const [i,m] of medals.entries()){
  assert.ok(m.n>0&&m.p<=100&&m.p>0&&m.cd>=12)
  for(const en of [true,false])assert.doesNotMatch(explanation(i,en),/undefined/)
  for(const key of ['b','l'])assert.equal(readFileSync('ui/medals/'+key+i+'.png').toString('ascii',1,4),'PNG')
 }
 for(const ids of [[1,1],[6],[-1],[0,1,2,3],[1.5],['0']])assert.deepEqual(equipped(ids,6),[])
 assert.deepEqual(equipped([0,1,2],3),[0,1,2])
 assert.equal(medalPage({badges:9},false).match(/class="earned"/g).length,9)
 assert.equal(medalSlots({badges:3},[2],false).match(/data-socket=/g).length,3)
 assert.equal(medals[9].p,10)
 const locked=medalPage({badges:9},false)
 assert.doesNotMatch(locked,/Colmena|Beedrill/)
 assert.ok(medalPage({badges:10},false).includes('Beedrill'))
})

test('replay transport retains exact snow effects and battle results',()=>{
 const g=challengeRules(gymAt(14),72)
 const players=leaderEntries(challengeRules(gymAt(4),0)).map(a=>({...a,team:'player',viewerId:'player',level:50}))
 players[0].medals=[14,30,71]
 const simulate=p=>{
  const events=[]
  const r=gymRound(p,g,0,1409,e=>{if(e.kind==='medal'&&e.source<4)events.push(+e.effect)})
  while(!r.done)r.step()
  assert.deepEqual(events.slice(0,3),[14,30,71])
  return r.check
 }
 assert.equal(simulate(players),simulate(unpackReplay(JSON.parse(packReplay({players}))).players))
})

test('colmena uses a single team roll per second and three waves, with no recursive triggers',()=>{
 const actors=[{hp:10,maxHp:10,x:0},{hp:10,maxHp:10,x:1},{hp:10,maxHp:10,x:2}]
 let rolls=0,hits=0,activated=0
 const b=badgeEffects([{medals:[9]},{},{}],actors,{sameSquad:(a,b)=>a===b,rivals:(a,b)=>a!==b,
 random:()=>++rolls===1?.5:.01,chip:(a,x)=>{hits++;b.event(a,'hit',x)},emit:()=>activated++})
 for(let t=0;t<=8;t+=.25){b.event(actors[0],'hit',actors[1]);b.step(t)}
 assert.deepEqual([rolls,hits,activated],[2,6,1])
})
