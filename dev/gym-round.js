import {createBattle} from './battle.js'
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
 return JSON.stringify({v:11,players,seeds:recipe.seeds,checks:recipe.checks})
}
export function unpackReplay(recipe){
 if(![2,3,4,5,6,7,8,9,10,11].includes(recipe.v))return recipe
 const players=recipe.players.map(row=>{
  const p={team:'player',viewerId:'player'}
  fields.forEach((key,i)=>{if(row[i]!=null)p[key]=row[i]})
  return p
 })
 return {...recipe,v:1,players}
}

// The first draw belongs to this round. Keep the PRNG independent of other battles.
export function gymRound(players,gym,index,seed,onEvent){
 let state=seed,hash=2166136261,ticks=0
 const mix=n=>{hash=Math.imul(hash^(n|0),16777619)}
 function random(){
  const value=state/4294967296
  state=(Math.imul(state,1664525)+1013904223)>>>0
  return value
 }
 const entries=[...players,...leaderEntries(gym,index)]
 const battle=createBattle(entries,{legacySynergies:gym.version<8,legacyHits:gym.version<9,pre10:gym.version<10,weatherDuos:gym.version>=4&&!gym.legacy,random,duration:90,onCombatEvent:e=>{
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
