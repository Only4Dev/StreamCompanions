import {medals,equipped} from '../ui/badge-rules.js'

// Per trainer, not per creature. No timer or visual state for unequipped battles.
export function badgeEffects(entries,actors,{sameSquad,rivals,random,heal,chip,status,clear,weather,emit}){
 const groups=[],owners=new Map()
 for(const [i,e] of entries.entries()){
  if(!e.medals?.length||owners.has(actors[i]))continue
  const ids=equipped(e.medals,72)
  if(!ids.length)continue
  groups.push({members:actors.filter(a=>sameSquad(actors[i],a)),flags:new Set(),pending:[],ready:0,protection:0,
   slots:ids.map(id=>({...medals[id],id,next:0,roll:0}))})
  for(const member of groups.at(-1).members)owners.set(member,groups.at(-1))
 }
 if(!groups.length)return
 let busy=false,next=0
 return {
  event(a,key,b){
   if(busy)return
   const g=owners.get(a)
   if(g){
    g.flags.add(key)
    if(key==='hurt')g.enemy=b
    if(key==='hit'&&!b.hp)g.flags.add('ko')
    if(key==='hurt'&&!a.hp)g.flags.add('loss')
   }
  },
  step(t,field){
   if(t<next)return
   next=t+.25
   busy=true
   for(const g of groups){
    const allies=g.members.filter(a=>a.hp>0).sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp)
    const a=allies[0]
    if(!a)continue
    if(!g.pending.length&&(t<g.ready||g.slots.every(s=>s.next>t||s.roll>t)))continue
    const enemies=actors.filter(b=>b.hp>0&&rivals(a,b)).sort((b,c)=>Math.abs(b.x-a.x)-Math.abs(c.x-a.x))
    if(!enemies.length)continue
    for(const pulse of g.pending)if(t>=pulse.at){
     pulse.at=t+2;pulse.left--
     if(pulse.tree)for(const ally of allies)heal(a,ally,pulse.n,'Árbol de vida')
     else for(const b of enemies.slice(0,2))chip(a,b,pulse.n,'bug')
    }
    g.pending=g.pending.filter(p=>p.left)
    const afflicted=allies.filter(b=>b.status||Object.keys(b.damageStatuses??{}).length)
    const active=new Set(g.flags)
    if(t<2)active.add('open')
    if(a.hp<=a.maxHp*.35)active.add('low')
    if(allies.length===1&&g.members.length>1)active.add('last')
    if(afflicted.length)active.add('status')
    if(enemies.some(b=>b.status?.kind==='burn'||b.damageStatuses?.burn))active.add('burn')
    if(field){
     active.add('climate');active.add(field.kind==='hail'?'snow':field.kind==='sandstorm'?'sand':field.kind)
     if(field.kind==='rain'||field.kind==='electric')active.add('storm')
    }
    if(t<g.ready)continue
    g.flags.clear()
    for(const s of g.slots){
     const {what,n,when,id,p}=s
     if(t<s.next||t<s.roll||!active.has(when))continue
     if(['rain','sun','grass','hail','sandstorm'].includes(what)&&when==='open'&&field)continue
     const protect=['guard','veil','wall'].includes(what)
     if(protect&&t<g.protection)continue
     if(what==='cleanse'&&!afflicted.length)continue
     if(['heal','tree'].includes(what)&&a.hp===a.maxHp)continue
     if(p<100){s.roll=t+1;if(random()>=p/100)continue}
     const b=enemies.find(x=>x===g.enemy)??enemies[0]
     switch(what){
      case 'tree':case 'bees':
       g.pending.push({tree:what==='tree',at:t+1,left:3,n});break
      case 'guard':case 'veil':case 'wall':
       for(const x of what==='wall'?allies:[a])x.shield=Math.max(x.shield||0,t+n/10)
       if(what==='veil')heal(a,a,2,s.name)
       break
      case 'haste':for(const x of allies)x.next=Math.max(t,x.next-n/10);break
      case 'heal':heal(a,a,n,s.name);break
      case 'cleanse':for(const x of afflicted.slice(0,n))for(const k of new Set([x.status?.kind,...Object.keys(x.damageStatuses??{})]))if(k)clear(x,k)
       break
      case 'poison':for(const x of enemies.slice(0,2))status(a,x,'poison',n);break
      case 'reflect':if(afflicted.length){const x=afflicted[0],k=x.status?.kind||Object.keys(x.damageStatuses)[0];clear(x,k)}
       chip(a,b,n,'psychic');break
      case 'counter':chip(a,b,n,'fighting');break
      case 'drain':chip(a,b,n,'ghost');heal(a,a,n/2,s.name);break
      case 'chain':case 'shards':case 'blast':case 'quake':
       for(const x of enemies.slice(0,{chain:2,shards:3,blast:2,quake:4}[what]))chip(a,x,n,{chain:'electric',shards:'ice',blast:'fire',quake:'ground'}[what])
       break
      default:if(!weather(a,what,n))continue
     }
     emit(a,id,what,s.name)
     if(protect)g.protection=t+6
     s.next=t+s.cd
     g.ready=t+.55
     break
    }
   }
   busy=false
  }
 }
}
