import {battleSpecies,moveOptions,moves,movesFor} from '../dev/battle.js'
import {abilitiesFor} from '../ui/abilities.js'
import {megaForms} from '../ui/megas.js'
import {roster,rematchMega,signatures} from '../ui/gym-routes.js'

import {trainingRules} from '../ui/training.js'

// Largest remainders preserve the total and break ties in canonical stat order.
export function gymTraining(stats,cap){
 const keys=trainingRules.stats.filter(k=>Number.isSafeInteger(stats?.[k])&&stats[k]>0)
 const total=keys.reduce((n,k)=>n+stats[k],0)
 if(total<=cap)return {...stats}
 const scaled=Object.fromEntries(keys.map(k=>[k,Math.floor(stats[k]*cap/total)]))
 const remainder=k=>stats[k]*cap%total
 const left=cap-Object.values(scaled).reduce((a,b)=>a+b,0)
 for(const k of keys.sort((a,b)=>remainder(b)-remainder(a)).slice(0,left))scaled[k]++
 return scaled
}
const roles={
 wall:['defense','hp','specialDefense'],guard:['specialDefense','hp','defense'],
 medic:['supportPower','hp','specialDefense'],strike:['attack','speed','hp'],
 burst:['specialAttack','speed','hp'],anchor:['hp','attack','specialDefense'],
 field:['speed','specialDefense','hp'],drain:['specialAttack','hp','defense']
}
export function distribute(role,budget){
 const keys=roles[role],out={}
 for(let i=0;i<budget;i++){
   const pref=i<5?0:[0,1,0,2,1][i%5]
   const k=(out[keys[pref]]??0)<25?keys[pref]:keys.find(k=>!(out[k]>=25))
   out[k]=(out[k]??0)+1
 }
 return out
}
// Preferred moves are intersected with the current ruleset. Leaders may teach their signature TM.
const tactics=[
 ['strike:wing,poison,bite,air,bulldoze','guard:sandstorm,bodypress,spikes,rockblast','drain:giga,seed,acid,powergem','burst:discharge,flashcannon,lightning,thunder'],
 ['field:rain,water,pulse,recover','burst:confusion,water,hydro,ice','guard:amnesia,confusion,recover,water','medic:lifedew,lightning,bubbles,water'],
 ['guard:electricField,discharge,thunder,sharedguard','strike:thunderpunch,quick,lightning,agility','field:discharge,thunder,agility,swift','burst:thunder,lightning,discharge,quick'],
 ['medic:grassField,seed,giga,sharedguard','wall:seed,synthesis,giga,guard','drain:acid,giga,seed,synthesis','burst:confusion,psychic,seed,giga'],
 ['wall:toxicspikes,taunt,sludge,poison','strike:gunkshot,crosspoison,venoshock,jab','strike:leechlife,fly,quick,wing','burst:venoshock,psychic,shadow,acid'],
 ['burst:psychic,pulse,confusion,recover','medic:healpulse,reflect,moonblast,guardianswap','burst:lightscreen,psychic,hypnosis,dream','burst:astralstrike,psychic,recover,pulse'],
 ['field:sun,wisp,flamecharge,guard','strike:flamecharge,brickbreak,jab,wisp','burst:solar,fireblast,flame,confusion','anchor:fireblast,followme,flamecharge,leaf'],
 ['strike:quake,dragonclaw,rockblast,dig','strike:drillrun,quake,dig,agility','strike:woodhammer,seedbomb,bulldoze,quake','burst:giga,energyball,thunder,discharge']
]
const items={wall:'leftovers',guard:'sitrus-berry',medic:'leftovers',anchor:'shell-bell',burst:'wise-glasses',strike:'quick-claw',field:'sitrus-berry',drain:'shell-bell'}
const abilities=['weathercraft','sand-veil','swift-swim','chlorophyll','intimidate','natural-protector','sturdy','filter','technician','sniper','last-stand']
const cover={75:'quake',169:'aircutter',197:'darkpulse',212:'lunge',171:'surf',272:'giga',130:'surf',121:'surf',131:'blizzard',282:'fairy',170:'surf'}
// Fixed coverage for campaign leaders whose default lineup shared a weakness.
const coverage={
  3:'rain',7:'sun',8:'quake',9:'rain',10:'psychic',12:'darkpulse',13:'surf',14:'surf',
  16:'sun',19:'sun',20:'psychic',22:'darkpulse',25:'rain',28:'aircutter',29:'surf',30:'surf',
  32:'rain',34:'rain',38:'surf',40:'rain',41:'sun',43:'rain',44:'giga',45:'quake',47:'surf',
  48:'psychic',50:'sun',51:'rain',52:'giga',55:'sun',56:'rain',58:'sun',61:'sun',62:'psychic',
  64:'rain',67:'aircutter',68:'psychic',71:'surf'
}
export function leaderEntries(g,round=0){
 const stone=rematchMega(g)
 return roster(g,round).map((id,i)=>{
   const mega=megaForms[stone]?.id===id
   const [,stats,types,final]=battleSpecies(id)
   const signature=!g.rematch&&i===2&&g.index!==0?(coverage[g.index]??cover[id]):signatures(g)?.[i]
   const offense=stats[1]>=stats[3]?'strike':'burst'
   const roleForMove=['lifedew','healpulse','helpinghand'].includes(signature)?'medic':
     ['sharedguard','fortress','stonewall','wideguard'].includes(signature)?'wall':
     ['rain','hail','sun','sandstorm','stickyweb','tailwind','electricField','grassField'].includes(signature)?'field':offense
   const steelix=mega&&g.index===0
   const polar=g.index===2&&g.rematch&&g.version>=5&&types.includes('ice')
   const custom=polar?'burst:blizzard,ice,freezedry':steelix?'wall:sandstorm,bodypress,quake,sharedguard':!g.rematch&&signature&&i===2?offense+':'+signature:g.rematch&&g.index===7&&id===272?'burst:giga,energyball,water':g.rematch?({
     3:'drain:giga,seed,energyball,sludge',407:'burst:energyball,giga,sludge,toxic',462:'burst:thunder,discharge,lightning',
     242:'medic:lifedew,healpulse,lightscreen,swift',
     272:'drain:giga,energyball,rain,water',254:'burst:energyball,giga,leaf',389:'strike:woodhammer,quake,seedbomb',
     635:'burst:nastyplot,shadow,dragon',260:'strike:quake,water,ice',350:'medic:lifedew,recover,water,ice'
   })[id]:null
   const [role,plan]=(custom??tactics[g.index]?.[i]??[roleForMove,signature??''].join(':')).split(':')
   const tmMoves=polar?['blizzard','ice']:signature?[signature]:id===242?['lifedew','healpulse']:g.index===4&&i===0?['toxicspikes','taunt']:g.index===6&&i===2?['solar']:i===2&&g.index===0?['giga']:i===1&&g.index===0?['sandstorm']:i===3&&g.index===1?['lifedew']:[]
   const pool=[...moveOptions(id,types,final,g.cap),...tmMoves].filter(k=>moves[k]&&!moves[k].ultimate)
   const preferred=plan.split(',').filter(k=>pool.includes(k))
   const offensive=pool.filter(k=>moves[k].power>0).sort((a,b)=>score(b)-score(a))
   function score(key){
     const m=moves[key]
     return m.power*(types.includes(m.type)?1.35:1)*(m.damageClass==='physical'?stats[1]:stats[3])/(m.cooldown||1)
   }
   if(!steelix&&(g.index>=8||g.rematch&&g.index!==6&&g.index!==7))preferred.splice(role==='medic'||g.index===4&&i===0?2:1,0,...offensive.slice(0,2))
   const selectedMoves=[...new Set([...preferred,...movesFor(id,types,final,g.cap).filter(k=>pool.includes(k)),...pool])].slice(0,4)
   if(!selectedMoves.some(k=>moves[k].power)) {
     const attack=pool.find(k=>moves[k].power)
     if(attack)selectedMoves[0]=attack
   }
   return {...(i===0&&g.leaderMedals?{medals:g.leaderMedals}:{}),id,stats,types,final,hpBoost:g.hpBoost,team:'leader',viewerId:'leader',level:g.cap,
     selectedMoves,tmMoves,selectedAt:g.cap,selectedAbility:abilities.find(k=>abilitiesFor(id).includes(k)),
     canMegaEvolve:mega,heldItem:mega?stone:g.index===0&&i===2?'miracle-seed':items[role],training:distribute(!steelix&&g.rematch&&g.index<6&&!(g.index===4&&i===0)&&role!=='medic'?(stats[1]>stats[3]?'strike':'burst'):role,g.points)}
 })
}
