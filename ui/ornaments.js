// Rows correspond to lab/bake-ornaments.py. Shared by the portal and summon renderer.
export const rate=100
export const slots=['aura','spark','trail','pet','scene','growth']
export const decemberItems=new Set(['lights','snowfall','noel','fxs10belen','fxa10gelt','fxs05david','fxs10seviv','fxe20januca'])
export const isFestive=id=>decemberItems.has(id)
export function decemberEvent(now=Date.now()){
  // Same December 5–31 calendar as the portal (America/Lima, UTC-5).
  const date=new Date(Number(now)-5*3600000)
  return date.getUTCMonth()===11&&date.getUTCDate()>=5
}
export const ornaments=[
  ['aurora','aura',5,'Aurora','Aurora','rings',0],
  ['solar','aura',10,'Corona solar','Solar crown','rings',1],
  ['ruby','aura',5,'Rubí','Ruby','rings',2],
  ['azure','aura',5,'Zafiro','Sapphire','rings',3],
  ['violet','aura',5,'Amatista','Amethyst','rings',4],
  ['rose','aura',5,'Rosa neón','Neon rose','rings',5],
  ['rgb','aura',10,'Prisma RGB','RGB prism','rings',6],
  ['gold','aura',10,'Sayayin dorado','Golden power','power',0],
  ['blue','aura',10,'Sayayin azul','Blue power','power',1],
  ['green','aura',10,'Sayayin verde','Green power','power',2],
  ['ultra','aura',10,'Ultra instinto','Ultra instinct','power',3],
  ['void','aura',10,'Materia oscura','Dark matter','power',4],
  ['frost','spark',5,'Cristales','Crystals','world',3],
  ['nova','spark',10,'Polvo estelar','Stardust','world',4],
  ['comet','trail',5,'Cometa arcoíris','Rainbow comet','trails',0],
  ['ember','trail',5,'Estela de brasas','Ember trail','trails',2],
  ['dreepy','pet',10,'Dreepy mini','Mini Dreepy','pets',0],
  ['rattata','pet',5,'Rattata mini','Mini Rattata','pets',2],
  ['pichu','pet',5,'Pichu mini','Mini Pichu','pets',4],
  ['luna','scene',20,'Mar de nubes','Sea of clouds','world',0],
  ['spirits','scene',20,'Festival espectral','Spirit festival','world',1],
  ['dragon','scene',50,'Dragón de jade','Jade dragon','rare',0],
  ['eclipse','scene',50,'Dragón del eclipse','Eclipse dragon','rare',3],
  ['arcade','scene',50,'Arcade 8 bits','8-bit arcade','rare',1],
  ['blood','aura',50,'Sombra de sangre','Blood shadow','rare',2],
  ['lights','aura',0,'Guirnalda de luces','Holiday lights','winter',0],
  ['snowfall','spark',0,'Nieve de Navidad','Christmas snow','winter',1],
  ['noel','scene',0,'Villa de Navidad','Christmas village','winter',2],
  ['mushroom','growth',20,'Hongo estelar','Star mushroom','world',2]
].map(([id,slot,price,es,en,page,row])=>({id,slot,price:isFestive(id)?0:10,es,en,page,row}))
const catalog=new Map(ornaments.map(o=>[o.id,o]))
for(const o of ornaments)if(['rings','power'].includes(o.page))
  catalog.set('front-'+o.id,{page:'veil',row:o.row+(o.page==='power'?7:0)})
const pages=new Map()
export function drawOrnament(ctx,id,x,y,time,scale,phase=0,direction=1,layer=0){
  const item=catalog.get(id)??packPlaceholder(id)
  if(!item || typeof Image==='undefined')return
  const {page,row}=item
  let img=pages.get(page)
  if(!img){
    img=new Image()
    img.onload=()=>window.dispatchEvent(new Event('ornament-ready'))
    img.onerror=()=>{if(item.remote)setTimeout(()=>pages.delete(page),30000)}
    if(!item.remote)img.src=new URL('./fx-'+page+'.webp',import.meta.url).href
    else if(item.sha256&&document.querySelector('[data-orn-root]')){
      img.src=location.protocol==='http:'?'/assets/ornament-packs/'+item.id+'-'+item.sha256+'.webp':packURL(item)
    }else img.src='/ornament-packs/'+id+'.webp'
    pages.set(page,img)
  }
  if(!img.naturalWidth)return
  const pet=page==='pets', side=pet || page==='trails'
  const size=pet?48:160
  const frame=Math.floor(time/(pet?54:(page==='power'||(page==='veil'&&row>=7))?48:85)+phase*3)&15
  const w=size*scale
  const left=x-w*(pet?.5:side?(direction<0?.08:.92):.5)
  // The two orbital sheets cross the plane of the actor at row 101.
  const top=layer===1?101:0, height=layer===-1?101:size-top
  ctx.drawImage(img,frame*size,(row+(side && direction<0?1:0))*size+top,size,height,
    left,y-(pet?30:132)*scale+top*scale,w,height*scale)
}

// Use the standing pose to prevent scale changes between walk frames.
export function effectScale(width,height,pixelScale){
  return Math.max(.72,Math.max(width/92,height/85)*pixelScale)
}

// Frame-rate independent following, without networking or a position history.
const isOrbit=id=>id==='fxs10belen'||id==='fxs05david'||id==='fxs10seviv'
export function drawScene(ctx,id,x,y,time,scale,phase){
  ctx.save()
  ctx.globalAlpha *= .68
  drawOrnament(ctx,id,x,y,time,scale*1.1,phase)
  ctx.restore()
}
export function drawBehind(ctx,data,actor,y,time,scale,phase,elapsed,zoom=1,width=Infinity,includeScene=true){
  const {direction,x}=actor
  if(includeScene&&data.scene){
    drawScene(ctx,data.scene,x,y,time,scale,phase)
  }
  if(data.trail && actor.speed>0)drawOrnament(ctx,data.trail,x,y,time,scale*.82,phase,direction)
  if(isOrbit(data.spark))drawOrnament(ctx,data.spark,x,y,time,scale,phase)
  if(data.spark==='fxs05embers')drawOrnament(ctx,data.spark,x,y,time,scale,phase,1,-1)
  if(data.aura)drawOrnament(ctx,data.aura,x,y,time,scale,phase,1,data.aura==='fxa10tide'?-1:0)
  if(data.pet)drawPets(ctx,data,x,y,time,scale,phase,actor,elapsed,zoom,width)
  if(!data.pet&&actor.followX!==undefined)delete actor.followX
}
export function drawFront(ctx,data,x,y,time,scale,phase,actor,elapsed,zoom=1,width=Infinity){
  if(data.aura==='fxa10tide')drawOrnament(ctx,data.aura,x,y,time,scale,phase,1,1)
  else if(data.aura)drawOrnament(ctx,'front-'+data.aura,x,y,time,scale,phase)
  if(data.growth)drawOrnament(ctx,data.growth,x,y,time,scale,phase)
  if(data.spark&&!isOrbit(data.spark))drawOrnament(ctx,data.spark,x,y,time,scale,phase,1,data.spark==='fxs05embers'?1:0)
}

function drawPets(ctx,data,x,y,time,scale,phase,actor,elapsed,zoom,width){
  if(!actor)return
  // Use the camera zoom, independent of the owner’s height and growth effect.
  const size=Math.min(3*zoom,width/105)
  const offset=42*scale+12*size
  const gap=data.pet==='pichu'?19:24
  const span=(gap+16)*size
  const target=Math.max(span,Math.min(width-span,x-actor.direction*(offset+gap*size)))
  actor.followX??=target
  actor.followX+=(target-actor.followX)*(1-Math.exp(-elapsed*9))
  const side=actor.followX<x?1:-1
  for(let i=0;i<3;i++){
    const px=actor.followX+(1-i)*side*gap*size
    const py=y+size*(i===1?4:1)+size*Math.sin(time*.007+i*2)
    drawOrnament(ctx,data.pet,px,py,time,size,phase+i,side)
  }
}

// Only data and fixed-size sprite sheets are accepted. The ID fixes the slot and TP cost.
export const packBase='https://raw.githubusercontent.com/Only4Dev/StreamCompanions/main/ornament-packs/'
export const packURL=o=>packBase+o.id+'-'+o.sha256+'.webp'
export function packPlaceholder(id){
  const m=typeof id==='string'&&/^fx([ase])(05|10|20|50)[a-z0-9]{1,7}$/.exec(id)
  if(m)return {id,slot:({a:'aura',s:'spark',e:'scene'})[m[1]],price:isFestive(id)?0:10,page:id,row:0,remote:true}
}
export function validatePack(data){
  if(data?.version!==1||!Array.isArray(data.items)||data.items.length>64)throw Error('Invalid ornament catalog')
  const ids=new Set()
  return data.items.map(({id,es,en,sha256})=>{
    const item=packPlaceholder(id)
    if(!item||ids.has(id)||typeof sha256!=='string'||!/^[a-f0-9]{64}$/.test(sha256)||
      [es,en].some(s=>typeof s!=='string'||!/^[-\p{L}\p{N} .!¡¿?♥]{1,38}$/u.test(s)))throw Error('Invalid ornament')
    ids.add(id)
    return {...item,es,en,sha256}
  })
}
export function registerPack(data){
  const items=validatePack(data)
  if(ornaments.filter(o=>o.remote).length+items.filter(o=>!catalog.has(o.id)).length>64)throw Error('Catalog full')
  for(const item of items){
    const prior=catalog.get(item.id)
    if(prior){Object.assign(prior,item);continue}
    ornaments.push(item)
    catalog.set(item.id,item)
  }
}
export async function packBytes(request,url,max,timeout=5000){
  const response=await request(url,{redirect:'error',signal:AbortSignal.timeout(timeout),credentials:'omit'})
  if(!response.ok||!response.body||Number(response.headers.get('Content-Length'))>max)throw Error('Ornament download failed')
  const reader=response.body.getReader(),bytes=new Uint8Array(max)
  let used=0
  while(true){
    const {value,done}=await reader.read()
    if(done)break
    if(used+value.length>max){await reader.cancel();throw Error('Oversize ornament')}
    bytes.set(value,used)
    used+=value.length
  }
  return bytes.slice(0,used)
}
export async function fetchPack(request){
  const data=JSON.parse(new TextDecoder().decode(await packBytes(request,packBase+'index.json',32768,2200)))
  return {version:1,items:validatePack(data)}
}
