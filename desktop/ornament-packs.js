import {mkdir,readFile,writeFile,rename} from 'node:fs/promises'
import {join} from 'node:path'
import {createHash,randomUUID} from 'node:crypto'
import {fetchPack,packBytes,packURL,validatePack,registerPack} from '../ui/ornaments.js'

export function checkSheet(item,bytes){
  const b=Buffer.from(bytes)
  if(b.length<25||b.length>524288||b.toString('ascii',0,4)!=='RIFF'||b.readUInt32LE(4)+8!==b.length||
    b.toString('ascii',8,16)!=='WEBPVP8L'||b[20]!==47||b.readUInt32LE(16)+20+(b.readUInt32LE(16)%2)!==b.length||
    (b.readUInt32LE(21)&0x3fff)!==2559||((b.readUInt32LE(21)>>>14)&0x3fff)!==159||
    createHash('sha256').update(b).digest('hex')!==item.sha256)throw Error('Invalid ornament sheet')
  return b
}

export function collectionStore(profile,request=fetch){
  const folder=join(profile,'ornament-packs'),index=join(folder,'index.json')
  const saved=new Map()
  const file=o=>join(folder,o.id+'-'+o.sha256+'.webp')
  let running,retryAt=0
  async function atomic(file,bytes){
    const tmp=file+'.'+randomUUID()+'.tmp'
    await writeFile(tmp,bytes,{flag:'wx'})
    await rename(tmp,file)
  }
  async function restore(){
    let items
    try{items=validatePack(JSON.parse(await readFile(index,'utf8')))}catch{return}
    for(const o of items){
      try{
        const current=await readFile(file(o)).catch(()=>null)
        const bytes=checkSheet(o,current??await readFile(join(folder,o.id+'.webp')))
        if(!current)await atomic(file(o),bytes)
        saved.set(o.id,o)
      }catch{/* Keep ownership even if the sheet needs a new download. */}
    }
    registerPack({version:1,items:[...saved.values()]})
  }
  async function update(){
    const {items}=await fetchPack(request)
    const fresh=items.filter(o=>saved.get(o.id)?.sha256!==o.sha256)
    if(!fresh.length)return
    if(fresh.filter(o=>!saved.has(o.id)).length+saved.size>64)throw Error('Collection limit')
    await mkdir(folder,{recursive:true})
    const next=new Map(saved)
    for(const o of fresh){
      const b=checkSheet(o,await packBytes(request,packURL(o),524288))
      await atomic(file(o),b)
      next.set(o.id,o)
    }
    const snapshot={version:1,items:[...next.values()]}
    await atomic(index,JSON.stringify(snapshot))
    registerPack(snapshot)
    for(const o of fresh)saved.set(o.id,o)
  }
  function refresh(){
    if(running)return running
    if(Date.now()<retryAt)return Promise.resolve(false)
    retryAt=Date.now()+60000
    running=update().then(()=>true,()=>false).finally(()=>{running=null})
    return running
  }
  async function serve(req,res,path){
    const match=/^\/ornament-packs\/([a-z0-9]{6,12})\.webp$/.exec(path)
    const item=match&&saved.get(match[1])
    if(!item)return res.writeHead(404).end()
    const b=checkSheet(item,await readFile(file(item)))
    res.writeHead(200,{'Content-Type':'image/webp','Cache-Control':'private, no-cache','X-Content-Type-Options':'nosniff'})
    res.end(b)
  }
  return {restore,refresh,serve}
}
