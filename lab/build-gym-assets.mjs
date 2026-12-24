// DEV only. Pack original animation sheets once per species, not per request.
import {readFileSync as read,writeFileSync as write,existsSync,mkdirSync,statSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {completePalettes} from './shiny-fallback.mjs'
import {createRequire} from 'node:module'
import {join} from 'node:path'
const require=createRequire(import.meta.url)
const {build}=require(require.resolve('esbuild',{paths:[process.cwd(),join(process.env.APPDATA||'.','npm/node_modules/wrangler')]}))
const root='cloud/public/assets/portal-static-v4/gym/'
mkdirSync(root,{recursive:true})
const json=p=>JSON.parse(read(p,'utf8'))
const digest=data=>createHash('sha256').update(data).digest('hex').slice(0,20)
const save=(data,ext)=>{
 const file=digest(data)+ext
 if(!existsSync(root+file))write(root+file,data)
 return file
}
const scriptsOnly=process.argv.includes('--scripts-only')
const {packs,parts}=scriptsOnly?json(root+'index.json'):{packs:{},parts:{}}
if(!scriptsOnly){
const cacheFile='.sc-dev/gym-pack-cache.json'
const cache=existsSync(cacheFile)?json(cacheFile):{}
const extras=json('.sc-dev/extra-forms.json')
completePalettes(extras,'pmd')
for(const s of json('pmd/manifest.json').species){
 const id=Number(s.id)
 const forms={...s.battleForms,...extras[s.id]}
 for(const [part,base] of Object.entries({base:s,...forms})){
 const cacheKey=part==='base'?id:id+'-'+part
 const files=new Map()
 const entry={id,name:s.name,forms:{}}
 {
  const form=part
  const variants={}
  for(const kind of ['normal','shiny']){
   const clips={}
   for(const [key,clip] of Object.entries(base[kind]?.animations??{})){
    if(!/^\/pmd\/[\w-]+\/[\w-]+\.(png|webp)$/i.test(clip.url))continue
    const path='.'+clip.url
    if(!files.has(path))files.set(path,files.size)
    clips[key]={...clip,url:files.get(path)}
   }
   if(Object.keys(clips).length)variants[kind]={animations:clips}
  }
  if(Object.keys(variants).length)entry.forms[form]=variants
 }
 const paths=[...files.keys()]
 if(!paths.length)continue
 const sizes=paths.map(p=>statSync(p))
 entry.sizes=sizes.map(s=>s.size)
 const header=Buffer.from(JSON.stringify(entry)+'\n')
 const key=digest(Buffer.concat([header,Buffer.from(JSON.stringify(sizes.map(s=>s.mtimeMs)))]))
 if(cache[cacheKey]?.key!==key||!existsSync(root+cache[cacheKey].file)){
  const bytes=Buffer.concat([header,...paths.map(p=>read(p))])
  if(bytes.length>24*1024*1024)throw Error('Pack too large '+id)
  cache[cacheKey]={key,file:save(bytes,'.bin')}
 }
 if(part==='base')packs[id]=cache[cacheKey].file
 else (parts[id]??={})[part]=cache[cacheKey].file
 }
}
write(cacheFile,JSON.stringify(cache))
}
console.log('Gym packs',Object.keys(packs).length,'species,',Object.values(parts).reduce((s,x)=>s+Object.keys(x).length,0),'forms')
const assets={}
for(const name of ['battle-hud','battle-signatures','battle-elements','battle-vfx-atlas'])assets['/'+name+'.webp']='/assets/portal-static-v4/gym/'+save(read('ui/'+name+'.webp'),'.webp')
const bundle=async file=>{
 const result=await build({entryPoints:[file],bundle:true,write:false,format:'esm',platform:'browser',target:'es2022',minify:true,plugins:[{name:'gym-paths',setup(b){
  b.onLoad({filter:/battle-fx(-gpu)?\.js$/},({path})=>{
   let contents=read(path,'utf8')
   for(const [src,url] of Object.entries(assets))contents=contents.replaceAll("'"+src+"'","'"+url+"'")
   return {contents,loader:'js'}
  })
 }}]})
 return save(result.outputFiles[0].contents,'.js')
}
const simulation=await bundle('ui/gym-simulation.js')
const player=await bundle('ui/gym-player.js')
write(root+'index.json',JSON.stringify({packs,parts,simulation,player,assets:Object.values(assets)}))
