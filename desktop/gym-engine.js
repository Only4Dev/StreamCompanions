import {equipped as equippedMedals} from '../ui/badge-rules.js'
import {gymRound,packReplay,replayKitsFor} from '../dev/gym-round.js'
import {gymTraining} from './gym-plans.js'
import {battleSpecies,moves} from '../dev/battle.js'
import {priorGymRates} from '../ui/trainer.js'
import {regionTotal,rematchPaid,dailyRematchTP,rematchTP,challengeRules,gymAt,gymCount,gymRemaining,gymDay,dailyGymLimit,rematchWins,stageWins,stage,fairStage} from '../ui/gym-routes.js'
import {level} from '../ui/levels.js'
import {learnedTmMoves} from '../ui/tm.js'
import {trainerState,wallet,milestone} from '../ui/trainer.js'

export async function challengeGym(game,viewer,slots,order,lookup,busy,random=Math.random){
  if(!viewer||!game.trainerEnabled||busy())return 'tpUnavailable'
  const leader=gymAt(order.index)
  const before=gymCount(viewer.trainer)
  if(!leader||order.index>before||wallet(viewer.trainer).revision!==order.revision)return 'tpChanged'
  const day=order.serverDay??gymDay()
  const remaining=gymRemaining(viewer.trainer,day)
  if(!Number.isSafeInteger(day)||day<0||!remaining)return 'tpUnavailable'
  if(order.mode==='rematch'&&order.index>=before)return 'tpChanged'
  const gym=challengeRules(leader,order.mode==='normal'?order.index:before)
  const players=[]
  for(const s of slots.slice(0,4)){
    if(!s.pokemon)continue
    if(!Object.hasOwn(viewer.collection,s.pokemon))return 'tpUnavailable'
    const id=game.secret(s.pokemon)?.source??Number(lookup(s.pokemon.replace(/ ✦$/,'')))
    if(!id)return 'tpUnavailable'
    const row=battleSpecies(id)
    if(!row)return 'tpUnavailable'
    const v=game.variant(viewer,id,s.form)
    const letter=id===201?'ABCDEFGHIJKLMNOPQRSTUVWXYZ!?'.indexOf(s.form??viewer.trainer?.letter??'A'):0
    const alt=game.secret(s.pokemon)?.code??v?.code??(letter>0?letter:0)
    players.push({id,portrait:id+(alt?'-alt'+alt:'')+(s.pokemon.endsWith(' ✦')?'-s':''),team:'player',viewerId:'player',stats:v?.stats??row[1],types:v?.types??row[2],final:row[3],
      level:Math.min(gym.cap,level(viewer.collection[s.pokemon])),training:gymTraining(game.battleTraining(viewer,s.pokemon,id,s.form),gym.trainingCap),
      selectedAbility:viewer.selectedAbilities?.[s.pokemon],selectedMoves:s.loadout?.moves,selectedAt:s.loadout?.selectedAt,
      selectedUltimate:s.loadout?.ultimate,behaviour:s.behaviour,tmMoves:learnedTmMoves(id,viewer.tmMoves,moves),
      heldItem:viewer.heldItems?.includes(s.heldItem)?s.heldItem:undefined,normalOnly:id===555,
      forecast:id===351?s.form??viewer.trainer?.forecast??'auto':undefined})
  }
  if(!players.length)return 'tpUnavailable'
  const medals=equippedMedals(slots[0]?.medals,before)
  if(medals.length)players[0].medals=medals
  const rounds=[]
  const replay={players,seeds:[],checks:[],kits:[]}
  let seed=Math.floor(random()*4294967296)>>>0
  let wins=0,losses=0
  const cancelled=()=>busy()||wallet(viewer.trainer).revision!==order.revision
  for(let r=0;r<3&&wins<2&&losses<2;r++){
    replay.seeds.push(seed)
    const frames=[],actions=[],positions=[]
    let strongest=null
    const round=gymRound(players,gym,r,seed,e=>{
      if(e.kind==='damage'&&Number.isInteger(e.source)&&Number.isInteger(e.target)&&e.amount>(strongest?.amount??0))strongest=e
    })
    const {battle,entries}=round
    replay.kits.push(replayKitsFor(battle))
    function sample(){
      frames.push(battle.actors.map(a=>Math.min(100,Math.max(0,Math.ceil(100*a.hp/a.maxHp)))))
      positions.push(battle.actors.map(a=>Math.round(Math.max(0,Math.min(100,a.x/19.2)))))
      actions.push(strongest?1+strongest.source*8+strongest.target:0)
      strongest=null
    }
    sample()
    let deadline=performance.now()+4
    for(let i=1;i<=2701&&!battle.over;i++){
      round.step()
      if(battle.over||i===2701||i%300===0)sample()
      if(i%90===0||performance.now()>=deadline){
        await new Promise(resolve=>setImmediate(resolve))
        deadline=performance.now()+4
        if(cancelled())return 'tpChanged'
      }
    }
    seed=round.nextSeed
    replay.checks.push(round.check)
    const victory=battle.winner?.team==='player'
    if(victory)wins++;else losses++
    // Keep sparse real checkpoints for clients that cannot verify playback.
    rounds.push({won:victory,ids:entries.map(a=>a.id),faces:entries.map(a=>a.portrait??String(a.id)),frames,actions,positions})
  }
  if(cancelled())return 'tpChanged'
  const t=viewer.trainer??=trainerState({v:1,tiers:10})
  const won=wins>losses
  if(won)t.gymPast=priorGymRates(t)
  const first=won&&before===order.index
  if(first){
    if(!before)t.gymLegacy=0
    t.badges=before+1
    milestone(viewer,'gymBadges',before,t.badges,Date.now())
  }
  const qualified=stageWins(t)
  if(won&&fairStage(gym)&&!qualified.includes(order.index)&&players.every(p=>stage(p.id)<=fairStage(gym))){
    t.stageLeaders=[...qualified,order.index]
    milestone(viewer,'gymStages',qualified.length,qualified.length+1,Date.now())
  }
  const cleared=rematchWins(t)
  const paid=rematchPaid(t,day)
  const bonus=won&&gym.rematch&&paid<dailyRematchTP
  if(won&&gym.rematch){
    if(bonus)t.rematchPay={day,tp:paid+rematchTP}
    else if(cleared.includes(order.index))t.unpaidRematches=(t.unpaidRematches??0)+1
    else (t.unpaidFirst??=[]).push(order.index)
    if(cleared.includes(order.index))t.gymRepeats=(t.gymRepeats??0)+1
    else {
      t.rematches=[...cleared,order.index]
      const region=Math.floor(order.index/8)
      if(regionTotal(t,region)===16)milestone(viewer,'master'+region,15,16,Date.now())
      milestone(viewer,'gymRivals',cleared.length,cleared.length+1,Date.now())
    }
    const wins=t.rematches.length+(t.gymRepeats??0)
    milestone(viewer,'gymWins',wins-1,wins,Date.now())
  }
  if(!won)t.gymPass={day,used:dailyGymLimit-remaining+1}
  t.revision=order.revision+1
  t.spent??=0
  t.gymResult={paid:true,rate:10,index:order.index,won,first,bonus,rematch:gym.rematch,rounds,replay:packReplay(replay)}
  return 'tpEquipped'
}
