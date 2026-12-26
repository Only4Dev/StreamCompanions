import { regionalSpecies } from '../ui/regional-species.js'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { staticPortalDirectory } from '../cloud/static-portal.js'
const root=new URL('../cloud/public'+staticPortalDirectory+'pokemon-v1/',import.meta.url)
const ids=[...Array.from({length:1025},(_,i)=>i+1),...regionalSpecies.map(r=>r.id)]
const files=ids.flatMap(id=>[id+'.png',id+'-s.png'])
const valid=b=>b.length>90&&b.readUInt32BE(0)===0x89504e47&&b.toString('ascii',b.length-8,b.length-4)==='IEND'
export async function ensureSprites(download=false){
 await mkdir(root,{recursive:true})
 const queue=[...files],missing=[]
 async function next(){
  while(queue.length){
   const file=queue.pop(),dest=new URL(file,root)
   if(await readFile(dest).then(valid,()=>false))continue
   if(download){
    const url='https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/'+(file.includes('-s')?'shiny/':'')+file.replace('-s','')
    try{
     const r=await fetch(url,{signal:AbortSignal.timeout(12000)})
     const b=Buffer.from(await r.arrayBuffer())
     if(r.ok&&valid(b)){await writeFile(dest,b);continue}
    }catch{}
   }
   missing.push(file)
  }
 }
 await Promise.all(Array.from({length:12},next))
 if(missing.length)throw Error('Missing sprites: '+missing.length+' '+missing.slice(0,20).join(','))
 console.log(files.length+' Pokemon sprites ready')
 return files
}
