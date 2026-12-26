import {createBattle,moves} from './battle.js'
import {leaderEntries} from '../desktop/gym-plans.js'

// Versioned tuple avoids repeating keys and constant team fields in every save.
const fields=['id','stats','types','final','level','training','portrait','selectedAbility','selectedMoves',
 'selectedAt','selectedUltimate','behaviour','tmMoves','heldItem','normalOnly','forecast','hpBoost','medals']
export function packReplay(recipe){
 const players=recipe.players.map(p=>{
  const values=fields.map(k=>p[k])
  while(values.length&&values.at(-1)==null)values.pop()
  return values
 })
 return JSON.stringify({v:recipe.kits?12:11,players,seeds:recipe.seeds,checks:recipe.checks,kits:recipe.kits})
}
export function unpackReplay(recipe){
 if(![2,3,4,5,6,7,8,9,10,11,12].includes(recipe.v))return recipe
 const players=recipe.players.map(row=>{
  const p={team:'player',viewerId:'player'}
  fields.forEach((key,i)=>{if(row[i]!=null)p[key]=row[i]})
  return p
 })
 if(recipe.v===12&&(!Array.isArray(recipe.kits)||recipe.kits.length!==recipe.seeds.length))throw Error('recipe kits')
 return {...recipe,v:1,players,kits:recipe.v===12?recipe.kits:undefined}
}

// Capture both sides before the first tick. Leader plans may vary per round.
export function replayKitsFor(battle){
 return battle.actors.map(a=>({id:a.id,behaviour:a.behaviour,
  moves:a.kit.filter(key=>!moves[key].ultimate),ultimate:a.equippedUltimate}))
}

// The first draw belongs to this round. Keep the PRNG independent of other battles.
export function gymRound(players,gym,index,seed,onEvent,replay){
 let state=seed,hash=2166136261,ticks=0
 const mix=n=>{hash=Math.imul(hash^(n|0),16777619)}
 function random(){
  const value=state/4294967296
  state=(Math.imul(state,1664525)+1013904223)>>>0
  return value
 }
 const entries=[...players,...leaderEntries(gym,index)]
 const replayKits=replay?.kits?.[index]
 if(replay?.kits&&(!Array.isArray(replayKits)||replayKits.length!==entries.length||replayKits.some((k,i)=>
   k?.id!==entries[i].id||!Array.isArray(k.moves)||!k.moves.length||k.moves.length>4||
   k.moves.some(key=>!Object.hasOwn(moves,key)||moves[key].ultimate)||
   (k.ultimate!=null&&!moves[k.ultimate]?.ultimate)||typeof k.behaviour!=='string')))throw Error('recipe kit')
 const battle=createBattle(entries,{replayKits,legacyDragapult:replay?.legacyDragapult,legacySynergies:gym.version<8,legacyHits:gym.version<9,pre10:gym.version<10,weatherDuos:gym.version>=4&&!gym.legacy,random,duration:90,onCombatEvent:e=>{
  const label=e.kind+':'+(e.moveId??'')+':'+(e.effect??'')
  for(let i=0;i<label.length;i++)mix(label.charCodeAt(i))
  mix(ticks);mix(e.source??-1);mix(e.target??-1);mix(Math.round((e.amount??0)*10000))
  onEvent?.(e)
 }})
 return {entries,battle,get ticks(){return ticks},get nextSeed(){return state},get done(){return battle.over||ticks>=2701},
  get check(){return [ticks,hash>>>0,state,battle.winner?.team==='player'?1:0].join('-')},
  step(){
   if(this.done)return
   ticks++
   battle.step(1/30)
   for(const a of battle.actors){
    mix(a.id);mix(Math.round(a.hp*10000));mix(Math.round(a.x*1000));mix(a.intentIndex??-1)
   }
  }}
}
