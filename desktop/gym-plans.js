import {validBattleBehaviour,battleSpecies,moveOptions,moves,movesFor} from '../dev/battle.js'
import {abilitiesFor} from '../ui/abilities.js'
import {megaForms} from '../ui/megas.js'
import {roster,rematchMega,signatures} from '../ui/gym-routes.js'

import {moveMatchesAnatomy} from '../ui/tm.js'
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
 const team=roster(g,round).map((id,i)=>{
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
     return m.power*(types.includes(m.type)?1.35:1)*(m.damageClass==='physical'?stats[1]:stats[3])/(1+(m.cooldown||1)*.12)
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
 if(g.plan && (g.index!==0||g.rematch))prepareSquad(team,g,round)
 if(g.version>=10){
   for(const a of team){
     if(a.canMegaEvolve)continue
     const [,atk,def,spa,spd]=a.stats
     const wall=a.training.defense||a.selectedMoves.some(k=>['followme','stonewall','bodypress','fortress'].includes(k))
     if((g.index===0&&a.id===95)||(wall&&def>=90&&def>=spd))a.heldItem='rocky-helmet'
     else if(a.heldItem==='rocky-helmet')a.heldItem='leftovers'
     else if(a.heldItem==='quick-claw'&&a.selectedMoves.some(k=>moves[k].count)&&a.selectedAbility!=='skill-link')a.heldItem='loaded-dice'
     else if(a.heldItem==='wise-glasses'&&atk>spa)a.heldItem='shell-bell'
   }
 }
 if(g.version>=11)for(const a of team){
   const order=a.training.supportPower?['support','defender']:a.training.defense||a.training.specialDefense?['defender','support']:[]
   const choose=()=>[...order,'mixed','melee','ranged','support','defender'].find(k=>validBattleBehaviour(k,a.selectedMoves))
   a.behaviour=choose()
   if(!a.behaviour){
     const last=a.selectedMoves[3]
     for(const k of ['taunt','sharedguard','reflect']){
       if(a.selectedMoves.includes(k)||!moveMatchesAnatomy(a.id,k))continue
       a.selectedMoves[3]=k
       a.behaviour=choose()
       if(a.behaviour&&a.selectedMoves.some(key=>moves[key].power)){
         if(!a.tmMoves.includes(k))a.tmMoves.push(k)
         break
       }
       a.selectedMoves[3]=last
       a.behaviour=null
     }
     a.behaviour??='auto'
   }
 }
 return team
}

// Field, disruption, protection, recovery. Rematches open with their field medal
// when available and use the free move slot for a second setup.
const tacticsByPlan={
 sand:['sandstorm','blindingsand','stonewall','lifedew'],
 quake:['sandstorm','screech','wideguard','helpinghand'],
 rain:['rain','thunderwave','sharedguard','lifedew'],
 tide:['rain','tickle','wideguard','healpulse'],
 storm:['rain','thunderwave','lightscreen','helpinghand'],
 surge:['electricField','magneticpull','reflect','tailwind'],
 garden:['grassField','seed','sharedguard','lifedew'],
 drain:['grassField','seed','fortress','healpulse'],
 venom:['toxicspikes','toxic','fortress','lifedew'],
 mind:['calmmind','hypnosis','reflect','healpulse'],
 sun:['sun','wisp','lightscreen','helpinghand'],
 wind:['tailwind','screech','wideguard','helpinghand'],
 swarm:['stickyweb','spores','reflect','lifedew'],
 sustain:['lifedew','charm','sharedguard','healpulse'],
 curse:['confuseray','wisp','spiritshield','lifedew'],
 brawl:['warcry','taunt','followme','helpinghand'],
 armor:['spikes','taunt','stonewall','lifedew'],
 frost:['hail','tickle','auroraveil','lifedew'],
 blizzard:['hail','faketears','auroraveil','tailwind'],
 dance:['dragondance','screech','wideguard','tailwind'],
 counter:['reflect','charm','followme','lifedew'],
 ambush:['tailwind','taunt','sharedguard','helpinghand']
}
// Physical and special finishing TMs by native type, never by player matchup.
const finishers={
 normal:['doubleedge','hypervoice'],flying:['fly','hurricane'],dragon:['dragonclaw','dragonpulse'],
 rock:['rockslide','powergem'],water:['aquatail','hydro'],ground:['quake','earthpower'],
 fire:['flareblitz','fireblast'],electric:['thunderpunch','thunder'],steel:['ironhead','flashcannon'],
 grass:['seedbomb','energyball'],bug:['megahorn','buzz'],ice:['iciclecrash','blizzard'],
 fighting:['brickbreak','focusblast'],psychic:['zenheadbutt','psychic'],poison:['gunkshot','sludgewave'],
 dark:['nightslash','darkpulse'],fairy:['playrough','moonblast'],ghost:['shadowclaw','shadow']
}
function prepareSquad(team,g,round){
 const [field,disrupt,guard,support]=tacticsByPlan[g.plan]
 const open=g.rematch&&['rain','sandstorm','sun','hail','grassField'].includes(field)
 const remaining=[...team]
 function pick(score){
   remaining.sort((a,b)=>score(b)-score(a))
   return remaining.shift()
 }
 const tank=pick(a=>Number(!a.canMegaEvolve)*500+a.stats[0]+a.stats[2]+a.stats[4]-Math.max(a.stats[1],a.stats[3])*.6)
 const healer=pick(a=>Number(!a.canMegaEvolve)*500+a.stats[0]+a.stats[4]-Math.max(a.stats[1],a.stats[3])+Number(a.selectedMoves.includes(support))*50)
 const healing=['lifedew','healpulse'].includes(support)
 const setup=round===1?'lightscreen':round===2?'tailwind':'lifedew'
 for(const a of team){
   const physical=a.stats[1]>=a.stats[3]
   const role=a===tank?(a.stats[2]>=a.stats[4]?'wall':'guard'):a===healer?(healing?'medic':'field'):physical?'strike':'burst'
   const utility=a===tank?[guard,g.rematch&&disrupt]:a===healer?[support,open?setup:field]:
     a===remaining[0]?[g.rematch?(physical?'warcry':'faketears'):disrupt]:
     [g.rematch&&(physical?'screech':'calmmind')]
   if(g.index===0&&a.canMegaEvolve)utility.splice(0,2,'sandstorm','bodypress')
   if(g.index===4&&a===team[0])utility.splice(0,2,'toxicspikes','taunt')
   const pool=[...new Set([...a.selectedMoves,...moveOptions(a.id,a.types,a.final,a.level),...a.tmMoves])]
   const score=k=>{
     const m=moves[k],stat=m.damageClass==='physical'||(!m.damageClass&&m.kind==='rush')?a.stats[1]:a.stats[3]
     return stat*m.power*(m.count||1)*(a.types.includes(m.type)?1.5:1)*(m.drain?1.5:1)/(1+(m.cooldown||1)*.12)
   }
   const attacks=pool.filter(k=>moves[k]?.power&&!moves[k].ultimate).sort((x,y)=>score(y)-score(x))
   if(g.rematch){
     const native=a.types.map(t=>finishers[t]?.[physical?0:1])
     const counter={fire:'rockslide',grass:'sludgebomb',water:'ice',ground:'rockslide',electric:'flashcannon',dragon:'ironhead',fairy:'psychic',ice:'surf',rock:'quake',psychic:'moonblast',ghost:'darkpulse',bug:'poisonfang',flying:'rockslide',normal:'brickbreak',fighting:'rockslide',dark:'gunkshot',poison:'darkpulse',steel:'quake'}[a.types[0]]
     attacks.unshift(...[...native,counter].filter(k=>moves[k]?.power&&moveMatchesAnatomy(a.id,k)))
   }
   if(g.plan==='drain'||g.plan==='garden')attacks.unshift(physical&&moveMatchesAnatomy(a.id,'drainpunch')?'drainpunch':'giga')
   if(g.plan==='venom'&&!physical)attacks.unshift('venoshock')
   if(['rain','storm'].includes(g.plan)&&a.types.includes('electric'))attacks.unshift('lightning')
   if(['frost','blizzard'].includes(g.plan)&&a.types.includes('ice'))attacks.unshift('blizzard')
   const coverage=attacks.find(k=>moves[k].type!==moves[attacks[0]].type)
   const choices=[...new Set([...utility,attacks[0],coverage,...attacks,...pool])]
   a.selectedMoves=choices.filter(k=>k&&moves[k]&&!moves[k].ultimate&&moveMatchesAnatomy(a.id,k)).slice(0,4)
   a.tmMoves=[...new Set([...a.tmMoves,...a.selectedMoves.filter(k=>!pool.includes(k))])]
   a.training=distribute(role,g.points)
   if(!a.canMegaEvolve)a.heldItem=a===tank&&g.rematch&&round!==1?'rocky-helmet':items[role]
 }
 if(g.version>=11)for(const a of team){
   const order=a.training.supportPower?['support','defender']:a.training.defense||a.training.specialDefense?['defender','support']:[]
   const choose=()=>[...order,'mixed','melee','ranged','support','defender'].find(k=>validBattleBehaviour(k,a.selectedMoves))
   a.behaviour=choose()
   if(!a.behaviour){
     const last=a.selectedMoves[3]
     for(const k of ['taunt','sharedguard','reflect']){
       if(a.selectedMoves.includes(k)||!moveMatchesAnatomy(a.id,k))continue
       a.selectedMoves[3]=k
       a.behaviour=choose()
       if(a.behaviour&&a.selectedMoves.some(key=>moves[key].power)){
         if(!a.tmMoves.includes(k))a.tmMoves.push(k)
         break
       }
       a.selectedMoves[3]=last
       a.behaviour=null
     }
     a.behaviour??='auto'
   }
 }
 return team
}
