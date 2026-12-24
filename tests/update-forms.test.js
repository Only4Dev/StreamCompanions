import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame} from '../desktop/game.js'
import {trainerState,trainerSummary,wallet,tracks} from '../ui/trainer.js'
import {variants,selectedVariant} from '../ui/variant-data.js'
import {parseTrainingCommand} from '../ui/training.js'
import {openProgress} from '../desktop/progress.js'
import {creatureMoves} from '../cloud/movesets.js'
import v1 from './prestige-v1.json' with {type:'json'}

test('all historical milestones migrate by ordinal exactly once',()=>{
 const dates={}
 let time=100
 for(const [k,levels] of Object.entries(v1.goals))for(const n of levels)dates[k+n]=++time
 const old={v:1,tiers:10,title:'legends',spent:50,revision:5,dates,captures:10000}
 const t=trainerState(old)
 assert.deepEqual(wallet(t),wallet(old))
 assert.equal(t.title,old.title)
 assert.deepEqual(trainerState(t),t)
 for(const key of Object.keys(v1.goals))assert.ok(tracks.some(([k])=>k===key),key)
 for(const [k,,,levels] of tracks)levels.forEach((n,i)=>{
   if(k.startsWith('master')||['gymStages','gymBadges','gymRivals','gymWins'].includes(k)){
     assert.equal(t.dates[k+n],undefined)
     return
   }
   assert.ok(n<=v1.goals[k][i])
   assert.equal(t.dates[k+n],dates[k+v1.goals[k][i]])
 })
})
test('automatic special guaranteed at 60, manual and tracker preserve the counter across SQLite',()=>{
 let time=1800000000000
 const opts={trainerEnabled:true,random:()=>.8,now:()=>time,allowFateWheel:false,catalog:[{id:19,name:'Rattata'},{id:150,name:'Mewtwo'}]}
 let g=createGame(opts)
 for(let i=1;i<=59;i++){
   time+=610000
   assert.equal(g.progress().wildPity,i)
 }
 const db=openProgress(':memory:')
 const data=g.progress()
 db.save(data)
 const saved=db.load()
 assert.equal(saved.wildPity,59)
 g=createGame({...opts,progress:{...saved,nextLegendary:'Mewtwo'}})
 time+=610000
 assert.equal(g.progress().wildPity,59)
 g.spawn('Rattata',undefined,{manual:true})
 assert.equal(g.progress().wildPity,59)
 time+=610000
 assert.equal(g.progress().wildPity,0)
 assert.equal(g.currentEncounter().name,'Mewtwo')
 db.close()
})
const owner='twitch:42'
const setup=(progress)=>createGame({trainerEnabled:true,catalog:[{name:'Rotom',id:479},{name:'Alcremie',id:869}],progress:progress??{viewers:{[owner]:{displayName:'DEV',collection:{Rotom:0,Alcremie:0},vitamins:4}}}})
test('forms separate vitamins while skins share the pool, reject stale forms and unauthorized selections',()=>{
 let g=setup()
 const v=()=>g.progress().viewers[owner]
 assert.equal(g.trainerOrder(owner,'!tp1 0 variant 386-1'),'tpUnavailable')
 assert.equal(g.train(owner,'Rotom','apply',1),'trainingUpdated')
 assert.equal(g.trainerOrder(owner,'!tp1 0 variant 479-2'),'tpEquipped')
 assert.equal(g.train(owner,'Rotom','apply',1,0),'trainingUnavailable')
 assert.equal(g.train(owner,'Rotom','apply',1,2),'trainingUpdated')
 assert.equal(g.train(owner,'Rotom','plus','attack',2),'trainingUpdated')
 assert.equal(g.battleTraining(v(),'Rotom',479).attack,1)
 g=setup(g.progress())
 const f=selectedVariant(v().trainer,479)
 assert.deepEqual(creatureMoves('Rotom',0,0,{},undefined,f).types,['electric','water'])
 assert.equal(g.trainerOrder(owner,'!tp1 1 variant 479-0'),'tpEquipped')
 assert.equal(g.battleTraining(v(),'Rotom',479).attack??0,0)
 assert.equal(v().training[479].points,1)
 assert.equal(g.trainerOrder(owner,'!tp1 2 variant 869-62'),'tpEquipped')
 assert.equal(g.train(owner,'Alcremie','apply',1,62),'trainingUpdated')
 assert.equal(v().training[868].points,1)
 assert.equal(v().vitamins,1)
 assert.equal(parseTrainingCommand('!training apply 1 @62:Alcremie').expectedForm,62)
 const keys=Object.values(variants).flatMap(x=>x.forms.map(f=>f.training).filter(Boolean))
 assert.equal(keys.length,new Set(keys).size)
})
test('two shadow unlocks stay hidden until granted and do not inflate national progress',()=>{
 const g=setup()
 const v=()=>g.progress().viewers[owner]
 const before=trainerSummary(v()).dex
 assert.equal(g.chat(owner,'!summon Shadow Lugia'),'missingCreature')
 assert.equal(v().trainer?.hidden,undefined)
 for(const item of ['Shadow Lugia','Shadow Mewtwo']){
   const grant={viewerId:owner,kind:'pokemon',item,amount:1}
   assert.ok(g.grantAdmin(grant))
   assert.ok(!g.grantAdmin(grant))
 }
 assert.deepEqual(setup(g.progress()).progress().viewers[owner].trainer.hidden,[99001,99002])
 assert.equal(trainerSummary(v()).dex,before)
 assert.ok(g.grantAdmin({viewerId:owner,kind:'pokemon',item:'Shadow Lugia ✦',amount:1}))
 assert.equal(g.chat(owner,'!summonshiny Shadow Lugia'),'summoned')
 assert.equal(g.overlay('companions').viewers[owner].sourceId,249)
 assert.equal(g.chat(owner,'!summon Shadow Lugia'),'summoned')
 assert.equal(g.overlay('companions').viewers[owner].sourceId,249)
 assert.equal(g.train(owner,'Shadow Lugia','apply',1),'trainingUpdated')
 assert.equal(v().training[99001].points,1)
 assert.equal(v().training[249],undefined)
 assert.equal(creatureMoves('Shadow Mewtwo',0).id,150)
})

test('two pinned Rotom retain their own kit inputs across a global form change',async()=>{
 const {slotOptions,slotVariant}=await import('../ui/variant-data.js')
 const {createBattle,battleSpecies}=await import('../dev/battle.js')
 const g=setup()
 assert.equal(g.trainerOrder(owner,'!tp1 0 variant 479-2'),'tpEquipped')
 assert.equal(g.train(owner,'Rotom','apply',1,2),'trainingUpdated')
 assert.equal(g.train(owner,'Rotom','plus','attack',2),'trainingUpdated')
 assert.equal(g.trainerOrder(owner,'!tp1 1 variant 479-3'),'tpEquipped')
 const v=g.progress().viewers[owner]
 const entries=[1,2].map(code=>{
   const f=g.variant(v,479,code)
   return {id:479,level:10,team:'a',final:true,stats:f.stats,types:f.types,training:g.battleTraining(v,'Rotom',479,code)}
 })
 assert.equal(entries[0].training.attack??0,0)
 assert.equal(entries[1].training.attack,1)
 const [,stats,types,final]=battleSpecies(25)
 const battle=createBattle([...entries,{id:25,team:'b',stats,types,final,level:10}],{auto:false})
 battle.step(1/30)
 assert.deepEqual(battle.actors.slice(0,2).map(a=>a.types),[['electric','fire'],['electric','water']])
 assert.equal(g.variant(v,479).code,3)
 assert.equal(g.variant(v,479,0),undefined)
 assert.equal(slotVariant(v.trainer,479,99),undefined)
 assert.deepEqual(slotOptions({letters:'AD?'},201).map(s=>s.value),['A','D','?'])
})
