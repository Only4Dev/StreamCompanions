import {evolutionParent} from './evolution.js'
export const caps=[10,15,20,25,30,35,40,50]
export function stage(id){
  return !evolutionParent(id)?1:evolutionParent(evolutionParent(id))?3:2
}
export const stageCap=n=>n<20?1:n<30?2:3
export const routes=[
 ['Kanto','Brock|Misty|Lt. Surge|Erika|Koga|Sabrina|Blaine|Giovanni','Plateada|Celeste|Carmín|Azulona|Fucsia|Azafrán|Canela|Verde','rock water electric grass poison psychic fire ground'],
 ['Johto','Falkner|Bugsy|Whitney|Morty|Chuck|Jasmine|Pryce|Clair','Malva|Azalea|Trigal|Iris|Orquídea|Olivo|Caoba|Endrino','flying bug normal ghost fighting steel ice dragon'],
 ['Hoenn','Roxanne|Brawly|Wattson|Flannery|Norman|Winona|Tate y Liza|Wallace','Férrica|Azuliza|Malvalona|Lavacalda|Petalia|Arborada|Algaria|Arrecípolis','rock fighting electric fire normal flying psychic water'],
 ['Sinnoh','Roark|Gardenia|Fantina|Maylene|Crasher Wake|Byron|Candice|Volkner','Pirita|Vetusta|Corazón|Rocavelo|Pradera|Canal|Puntaneva|Marina','rock grass ghost fighting water steel ice electric'],
 ['Unova','Cilan|Lenora|Burgh|Elesa|Clay|Skyla|Brycen|Iris','Gres|Esmalte|Porcelana|Mayólica|Fayenza|Loza|Teja|Caolín','grass normal bug electric ground flying ice dragon'],
 ['Kalos','Viola|Grant|Korrina|Ramos|Clemont|Valerie|Olympia|Wulfric','Novarte|Relieve|Yantra|Tempera|Luminalia|Romantis|Fluxus|Fractal','bug rock fighting grass electric fairy psychic ice'],
 ['Alola','Ilima|Lana|Kiawe|Mallow|Sophocles|Acerola|Mina|Hapu','Melemele|Colina Saltagua|Volcán Wela|Jungla Umbría|Hokulani|Supermercado|Aldea Marina|Poni','normal water fire grass electric ghost fairy ground'],
 ['Galar','Milo|Nessa|Kabu|Bea|Opal|Gordie|Piers|Raihan','Hoyuelo|Amura|Pistón|Ladera|Plié|Auriga|Crampón|Artejo','grass water fire fighting fairy rock dark dragon'],
 ['Paldea','Katy|Brassius|Iono|Kofu|Larry|Ryme|Tulip|Grusha','Pirotín|Altamía|Leudal|Cántara|Mestura|Hozkailu|Alforno|Sierra Napada','bug grass electric water normal ghost psychic ice']
].map(([name,names,cities,types],r)=>({name,leaders:names.split('|').map((leader,i)=>({
 name:leader,city:cities.split('|')[i],type:types.split(' ')[i],cap:caps[i],index:8*r+i
}))}))
// Regional campaign four,evolved rematch four,two rotation picks,opening and support moves.
const regional=[
 // Johto
 [16,21,163,17,18,85,164,227,171,242,'tailwind','reflect'],
 [14,46,12,123,205,214,212,469,350,169,'stickyweb','spores'],
 [35,39,190,241,242,217,424,241,94,468,'charm','lifedew'],
 [92,93,200,94,477,429,609,94,197,212,'confuseray','wisp'],
 [57,106,67,62,237,68,214,62,376,248,'warcry','taunt'],
 [81,82,227,208,462,212,227,208,279,260,'spikes','sharedguard'],
 [86,91,87,221,91,365,131,473,171,80,'hail','auroraveil'],
 [148,130,230,149,373,130,230,149,212,462,'rain','dragondance'],
 // Hoenn
 [74,299,138,345,476,346,369,348,407,242,'stonewall','seed'],
 [66,307,296,297,68,308,237,297,82,169,'helpinghand','reflect'],
 [100,82,311,310,101,462,181,310,279,272,'electricField','thunderwave'],
 [218,322,219,324,219,323,257,324,275,470,'sun','wisp'],
 [288,264,327,289,288,242,335,289,302,468,'tickle','lifedew'],
 [279,227,357,334,279,227,357,334,260,462,'rain','tailwind'],
 [337,338,344,282,337,338,344,282,376,635,'gravityanchor','cosmicpower'],
 [370,340,364,350,272,340,365,350,212,445,'aquaring','rain'],
 // Sinnoh
 [74,95,246,408,248,208,411,409,171,346,'sandstorm','spikes'],
 [420,387,407,388,421,389,407,465,609,350,'grassField','seed'],
 [355,426,93,429,477,426,94,429,452,212,'wisp','lifecurse'],
 [307,67,214,448,308,68,214,448,94,462,'calmmind','warcry'],
 [130,195,400,419,130,195,395,419,407,445,'taunt','rain'],
 [436,208,227,411,437,208,227,411,279,468,'reflect','spikes'],
 [460,215,478,473,460,461,478,473,350,445,'hail','taunt'],
 [135,26,405,466,135,26,405,466,479,470,'thunderwave','overcharge'],
 // Unova
 [511,546,540,495,512,547,542,497,260,169,'growth','stunspore'],
 [506,531,507,505,508,531,628,505,609,282,'preymark','healpulse'],
 [544,557,589,542,545,558,589,542,479,350,'toxicspikes','stonewall'],
 [587,596,180,523,587,596,181,523,272,468,'tailwind','stickyweb'],
 [552,536,623,530,553,537,623,530,598,479,'taunt','rain'],
 [528,521,227,581,528,521,227,581,260,462,'mentalresonance','tailwind'],
 [584,615,131,614,584,615,131,614,80,609,'hail','reflect'],
 [621,635,334,612,621,635,334,612,376,184,'screech','nastyplot'],
 // Kalos
 [283,665,165,666,284,212,166,666,260,171,'stickyweb','guard'],
 [696,698,95,299,697,699,208,476,272,242,'warcry','hail'],
 [619,67,701,448,620,68,701,448,462,94,'taunt','helpinghand'],
 [189,70,673,71,189,71,673,465,350,479,'spores','growth'],
 [587,82,405,695,587,462,405,695,389,279,'agility','electricField'],
 [303,122,700,683,303,122,700,683,445,609,'sharedguard','lightscreen'],
 [678,199,561,282,678,199,561,282,452,212,'reflect','healpulse'],
 [460,615,473,713,460,615,473,713,479,260,'hail','haze'],
 // Alola
 [734,235,19,133,735,235,20,143,94,468,'followme','spikes'],
 [746,751,90,752,746,184,91,752,445,3,'rain','lifedew'],
 [58,126,105,758,59,467,105,758,272,445,'sun','firefang'],
 [753,70,762,754,756,71,763,754,350,462,'synthesis','seed'],
 [777,82,26,738,777,462,26,738,279,470,'magneticpull','thunderwave'],
 [426,302,781,778,426,302,781,778,635,212,'tailwind','wisp'],
 [707,743,210,700,707,743,210,700,260,609,'lightscreen','inspiringdance'],
 [750,330,423,623,750,330,423,623,462,3,'fortress','sandstorm'],
 // Galar
 [829,831,43,830,830,547,189,812,260,479,'grassField','helpinghand'],
 [118,846,170,834,119,847,171,834,598,445,'rain','preymark'],
 [37,58,838,851,38,59,839,851,272,479,'sun','wisp'],
 [ 237,675,701,68,237,675,701,68,94,376,'wideguard','taunt'],
 [ 110,303,468,869,110,303,468,869,260,609,'toxic','sharedguard'],
 [689,213,874,839,689,213,874,839,242,407,'sandstorm','stickyweb'],
 [560,687,435,862,560,687,435,862,169,376,'taunt','confuseray'],
 [526,330,844,884,526,330,844,884,212,184,'sandstorm','tailwind'],
 // Paldea
 [919,917,401,216,920,918,402,217,260,462,'screech','stickyweb'],
 [ 928,548,185,930,930,549,185,911,350,479,'seed','synthesis'],
 [940,939,404,429,941,939,405,429,389,479,'tailwind','electricField'],
 [976,961,977,740,976,961,977,740,3,445,'rain','elementalseal'],
 [775,982,397,398,775,982,628,398,94,468,'tickle','warcry'],
 [354,778,972,849,354,778,972,849,452,212,'shadowgrip','wisp'],
 [ 981,282,956,671,981,282,956,671,376,635,'mentalresonance','reflect'],
 [873,614,975,334,873,614,975,334,260,462,'hail','auroraveil']
]
export function signatures(g){return regional[g.index-8]?.slice(10)}
const kanto=[[41,95,345,81],[120,54,79,170],[81,25,100,26],[70,114,44,102],[110,452,3,407],[196,122,103,65],[324,257,467,479],[445,260,389,462]]
const elite=[
 [[248,242,346,272],[142,242,346,389],[369,462,346,272]],
 [[121,55,80,171],[186,131,134,171],[121,230,91,184]],
 [[479,26,272,462],[462,466,254,26],[171,26,389,466]],
 [[3,260,407,479],[389,350,3,462],[407,260,3,248]],
 [[545,452,3,462],[205,452,407,272],[110,452,3,389]],
 [[196,122,103,65],[282,376,103,65],[121,475,103,635]],
 [[324,257,467,479],[38,257,467,479],[324,59,467,479]],
 [[445,260,389,462],[450,530,389,272],[464,445,389,462]]
]
// Fixed campaign partners, visible before the challenge. Never selected from the player's party.
const partners=[
 [0,0,131,171,0,212,0,0],
 [75,170,93,0,452,260,80,282],
 [345,0,0,0,169,0,197,169],
 [272,171,0,0,169,279,171,131],
 [171,0,171,0,0,260,171,282],
 [0,0,212,121,389,260,197,171],
 [92,0,272,171,272,197,0,462],
 [170,41,272,0,260,272,0,282],
 [170,0,0,169,94,197,0,260]
]
const guards={"12":442,"16":102,"25":195,"33":302,"41":345,"46":442,"50":346,"51":130,"58":346,"60":212,"66":130}
// One fixed ace per leader. Index order follows the regional map.
const aces=[
 [208,80,310,254,691,65,229,530],
 [701,227,115,94,308,208,362,334],
 [142,308,310,323,115,334,358,319],
 [248,254,354,448,319,208,362,604],
 [254,115,142,310,530,701,362,780],
 [319,142,448,254,604,303,65,362],
 [115,978,'6-x',254,604,302,670,530],
 [254,319,323,701,282,248,560,334],
 [303,254,310,978,428,354,282,362]
]
export function rematchMega(g){
 return g.rematch&&!g.legacy?'mega-stone-'+aces[Math.floor(g.index/8)][g.index%8]:null
}
// Keep the old tactical picks for saved v1–v6 replays. Rotate specialists
// with secondary types for coverage instead of borrowing unrelated counters.
const reserves={
 rock:[141,142,248,346,369,464],water:[121,131,230,260,272,184],
 electric:[171,462,479,181,310,466],poison:[169,452,3,407,94,110],
 psychic:[80,121,376,282,475,103],fire:[229,323,257,6,38,59],
 ground:[445,260,389,473,530,464],flying:[227,169,130,279,334,468],
 bug:[212,214,205,123,469,596],normal:[242,217,241,289,115,398],
 ghost:[94,302,609,477,429,478],fighting:[448,214,308,475,257,68],
 steel:[227,208,462,212,376,448],ice:[131,91,473,478,460,365],
 grass:[3,407,389,272,254,465],fairy:[282,468,184,303,700,778],
 dark:[248,229,302,319,635,452]
}
const offType={
 rock:[242,272,389,462,407,208,171],water:[445,212,407,3,598,740],
 electric:[460,478,471,91,279,272,470,350,468,389,429],poison:[205,389],
 psychic:[635,452,212,671],fire:[479,254,272,275,470,445],ground:[462,272,598,479,3],
 flying:[260,171,242,462],bug:[260,350,169,479,171,217,462],normal:[282,94,468,302,609],
 ghost:[197,212,452,635,849],fighting:[376,248,462,82,169,94],steel:[279,260,468],
 ice:[171,80,260,350,445,609,479,334,462],grass:[248,609,350,260,169,479,462],
 fairy:[445,609,260,110],dark:[169,376]
}
export function roster(g,round=0){
 // Distinct second rounds where a specialist would repeat the opening four.
 const second={10:[242,289,115,217],13:[462,448,227,208],18:[101,462,479,310],
   19:[219,257,323,229],29:[437,376,208,411],58:[38,257,323,851]}
 if(g.version>=7&&g.rematch&&round===1&&second[g.index])return second[g.index]
 const team=tacticalRoster(g,round).slice()
 if(!(g.version>=7&&g.rematch)||!reserves[g.type])return team
 const ace=parseInt(rematchMega(g)?.slice(11),10)
 const pool=reserves[g.type]
 const offset=(g.index+round)%pool.length
 const choices=pool.slice(offset).concat(pool.slice(0,offset))
 for(let i=0;i<team.length;i++){
   if(team[i]===ace||!offType[g.type]?.includes(team[i]))continue
   team[i]=choices.find(n=>!team.includes(n))
 }
 return team
}
function tacticalRoster(g,round=0){
 const team=lineup(g,round)
 const stone=rematchMega(g)
 if(!stone)return team
 const id=parseInt(stone.slice(11),10)
 // Keep four Dragon types in every round. The normal battle engine grants the auras.
 if(g.tactical&&g.index===2&&g.version>=5)return [[479,460,310,478],[171,471,310,460],[479,91,310,471]][round%3]
 if(g.tactical&&g.type==='dragon')return dragonTeams[g.index][round%3].slice()
 const next=team.slice()
 if(!team.includes(id))next[g.index===0?0:2]=id
 const cover=g.version>=6&&round===(g.index===6?1:2)?({4:389,6:254,7:473}[g.index]??g.cover):g.cover
 if(cover&&!next.includes(cover))next[next[3]===id?0:3]=cover
 return next
}
// v7 restores regional lineups. Older replay checks require the original substitutions.
const campaignKanto=[
 [74,95,345,138],[120,54,79,121],[81,25,100,26],[70,114,44,102],
 [110,42,89,49],[64,122,97,65],[78,59,126,38],[111,31,34,112]
]
const erikaRematch=[[3,114,407,254],[389,465,3,254],[407,45,3,254]]
function lineup(g,round){
 if(g.version>=7&&g.rematch&&g.index===3)return erikaRematch[round%3].slice()
 if(g.rematch&&elite[g.index])return elite[g.index][round%3]
 const a=regional[g.index-8]
 if(!g.rematch){
   const team=g.index<8?kanto[g.index].slice():a.slice(0,4)
   if(g.version>=7)return g.index<8?campaignKanto[g.index].slice():team
   const partner=partners[Math.floor(g.index/8)][g.index%8]
   if(partner&&!team.includes(partner))team[2]=partner
   const guard=guards[g.index]
   if(guard&&!team.includes(guard))team[1]=guard
   return team
 }
 return [[4,5,6,7],[4,8,6,7],[9,5,8,7]][round%3].map(k=>a[k])
}
export function gymAt(index){return routes[Math.floor(index/8)]?.leaders[index%8]}
export function gymCount(t){return Number.isInteger(t?.badges)&&t.badges>=0&&t.badges<=72?t.badges:0}
export const dailyGymLimit=10
export const gymDay=(ms=Date.now())=>Math.floor(ms/86400000)
export function gymPass(t){
 const p=t?.gymPass
 if(Number.isSafeInteger(p?.day)&&p.day>=0&&Number.isInteger(p.used)&&p.used>0&&p.used<=dailyGymLimit)
   return {day:p.day,used:p.used}
}
export function gymRemaining(t,day=gymDay()){
 const pass=gymPass(t)
 if(!pass||pass.day<day)return dailyGymLimit
 return pass.day===day?dailyGymLimit-pass.used:0
}
export const badgeTP=3,rematchTP=5,dailyRematchTP=10
export function rematchPaid(t,day=gymDay()){
 const p=t?.rematchPay
 if(!Number.isSafeInteger(p?.day)||p.day<day)return 0
 return p.day>day?dailyRematchTP:[5,10].includes(p.tp)?p.tp:0
}
export function regionTotal(t,index,cleared=rematchWins(t)){
 const start=index*8
 return Math.max(0,Math.min(8,gymCount(t)-start))+cleared.filter(n=>n>=start&&n<start+8).length
}
// Only normal mode can count, including subsequent victories. Level 30+ and rematches are excluded.
export function fairStage(gym){
 if(!gym||gym.rematch)return 0
 const limit=stageCap(gym.cap)
 return limit<3?limit:0
}
export const fairTotal=routes.flatMap(r=>r.leaders).filter(fairStage).length
export function stageWins(t){
 const limit=gymCount(t)
 return Array.isArray(t?.stageLeaders)?[...new Set(t.stageLeaders.slice(0,72).filter(i=>Number.isInteger(i)&&i>=0&&i<limit&&fairStage(gymAt(i))))]:[]
}
export function rematchWins(t){
 const limit=gymCount(t)
 return Array.isArray(t?.rematches)?[...new Set(t.rematches.slice(0,72).filter(i=>Number.isInteger(i)&&i>=0&&i<limit))]:[]
}
// No bonus after a sweep against both reference teams or all three boosted matchups.
const unboosted=new Set([14,15,18,19,23,28,31,33,35,36,38,39,44,45,50,54,55,60,62,64,65,66,69,71])
const kantoHp=[1.15,1.15,1.1,1.25,1.15,1.1,1,1.1]
const dragonTeams={
 15:[[373,230,334,149],[373,445,334,149],[330,230,334,149]],
 39:[[621,635,780,612],[621,706,780,612],[691,635,780,612]],
 63:[[373,330,334,884],[445,691,334,884],[635,330,334,884]]
}
const presets={
 rock:[55,13,24],water:[23,57,18],electric:[49,18,52],grass:[56,25,64],poison:[4,9,3],psychic:[5,70,46],
 fire:[58,42,6],ground:[55,36,13],flying:[8,23,57],bug:[9,3,4],normal:[48,10,33],ghost:[53,69,11],
 fighting:[59,12,27],steel:[55,13,29],ice:[14,30,71],dragon:[63,14,38],fairy:[70,45,3],dark:[9,12,61]
}

const counters={rock:272,water:445,electric:350,grass:248,poison:635,psychic:635,fire:272,ground:462,flying:260,bug:260,normal:282,ghost:282,fighting:462,steel:350,ice:260,dragon:212,fairy:445,dark:376}
// Fixed by leader. No inspection of the challenger's team.
const specialists=new Set([1,5,8,9,10,17,19,22,23,25,27,28,30,32,35,37,40,43,44,47,49,50,54,56,57,59,65,67,71])
// One plan per badge in persistent route order. The opponent is never inspected.
const plans=[
  'sand rain storm garden venom mind sun quake',
  'wind swarm sustain curse brawl armor frost dance',
  'armor brawl storm sun counter wind mind tide',
  'quake drain curse brawl tide armor frost storm',
  'garden counter swarm surge sand wind blizzard dance',
  'swarm sand brawl drain surge sustain mind blizzard',
  'sustain tide sun garden surge curse sustain quake',
  'drain rain sun brawl sustain sand ambush sand',
  'swarm garden storm tide counter ambush mind frost'
].flatMap(row=>row.split(' '))
const combos={
 sand:[55,13,24],quake:[55,36,13],rain:[23,57,18],tide:[23,28,67],storm:[23,18,44],surge:[8,2,35],
 garden:[56,25,64],drain:[56,65,27],venom:[4,46,31],mind:[70,31,46],sun:[58,50,52],
 wind:[8,35,48],swarm:[9,34,17],sustain:[48,45,54],curse:[53,46,11],brawl:[59,12,27],
 armor:[70,29,12],frost:[14,30,71],blizzard:[14,38,71],dance:[8,35,17],counter:[59,12,42],ambush:[8,26,66]
}
export function challengeRules(g,progress,legacy=false,version=11){
 const rematch=progress>g.index
 const tactical=rematch&&!legacy&&version>=4
 // v5 keeps the same rules except for three outlier matchups in Kanto.
 let cover=tactical&&specialists.has(g.index)?counters[g.type]:null
 let leaderMedals=rematch?presets[g.type]:[g.index]
 if(tactical&&version>=5){
   if(g.index===2)leaderMedals=[14,38,18]
   if(g.index===4)cover=3
   if(g.index===5)cover=null
 }
 const plan=version>=9?plans[g.index]:null
 if(plan&&rematch)leaderMedals=combos[plan]
 return {...g,plan,rematch,legacy,tactical,version,
   leaderMedals:legacy||version<4?null:leaderMedals,cover,
   trainingCap:rematch?75:[8,20,30,40,50,60,70,75][g.index%8],hpBoost:legacy&&rematch&&!unboosted.has(g.index)?(kantoHp[g.index]??1.25):1,cap:rematch?50:g.cap,points:rematch?75:plan?[12,28,38,48,55,60,65,68][g.index%8]:version>=8&&![1,17,18,19,35,41,59,65].includes(g.index)
     ?[12,32,43,54,64,72,75,75][g.index%8]:[10,30,40,50,60,70,75,75][g.index%8]}
}
