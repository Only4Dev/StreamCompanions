// Offline DEV input, populated only with user-supplied files.
import {readFileSync,writeFileSync,existsSync, mkdirSync, copyFileSync, constants, lstatSync, readdirSync} from 'node:fs'
import {join} from 'node:path'
import {hiddenSpecies,variants} from '../ui/variant-data.js'
import {readClips,attachForms} from './local-forms.mjs'
const source=join(process.env.SC_SPRITECOLLAB_SOURCE||(process.env.GITHUB_ACTIONS==='true'?'.build/spritecollab':'.sc-dev/SpriteCollab'),'sprite')
mkdirSync(source,{recursive:true})
const wanted=new Map(Object.entries(variants).map(([id,v])=>[+id,v.forms.map(f=>f.code)]))
wanted.set(201,Array.from({length:27},(_,i)=>i+1))
for(const f of hiddenSpecies)wanted.set(f.source,[f.code])
let imported=0,existing=0,missing=0
for(const [id,codes] of wanted)for(const n of codes){
  const base=String(id).padStart(4,'0'),code=String(n).padStart(4,'0')
  for(const shiny of [false,true]){
    const dir=join(source,base,code,shiny?'0001':'')
    const folder=base+'-'+code+(shiny?'-shiny':'')
    const out=join('pmd',folder)
    if(existsSync(out)){existing++;continue}
    if(!existsSync(join(dir,'AnimData.xml'))){missing++;continue}
    if([source,join(source,base),join(source,base,code),dir].some(p=>lstatSync(p).isSymbolicLink()))throw Error('Unexpected link')
    const files=readdirSync(dir,{withFileTypes:true}).filter(f=>f.isFile()&&/^(AnimData\.xml|credits\.txt|[a-zA-Z0-9_-]+-Anim\.png)$/.test(f.name))
    const clips=readClips('pmd',folder,dir)
    if(!clips){console.warn('Invalid local clips',folder);continue}
    mkdirSync(out)
    for(const f of files)copyFileSync(join(dir,f.name),join(out,f.name),constants.COPYFILE_EXCL)
    imported++
  }
}
console.log({imported,existing,missing})
if(process.argv.includes('--catalog-only'))process.exit(0)
const cache='.sc-dev/extra-forms.json'
if(imported||!existsSync(cache)||process.argv.includes('--refresh')){
  const m=JSON.parse(readFileSync('pmd/manifest.json'))
  attachForms(m,'pmd')
  const catalog={}
  for(const s of m.species){
    const forms=Object.fromEntries(Object.entries(s.battleForms??{}).filter(([key])=>key.startsWith('alt')))
    if(Object.keys(forms).length)catalog[s.id]=forms
  }
  writeFileSync(cache,JSON.stringify(catalog))
}

// Serve only the matching local portraits, retaining original attribution in the source folder.
const faces='cloud/public/assets/portal-static-v4/faces'
mkdirSync(faces,{recursive:true})
for(const [id,codes] of wanted)for(const n of codes){
  const dir=join('.sc-dev/SpriteCollab/portrait',String(id).padStart(4,'0'),String(n).padStart(4,'0'))
  for(const shiny of [false,true]){
    const file=join(dir,shiny?'0001':'','Normal.png')
    const fallback=join(dir,'Normal.png')
    const target=join(faces,id+'-alt'+n+(shiny?'-s':'')+'.png')
    const shared=id===774?1:n%7
    const common=join('.sc-dev/SpriteCollab/portrait',String(id).padStart(4,'0'),String(shared).padStart(4,'0'),'0001','Normal.png')
    const base=join(faces,id+'-s.png')
    const source=existsSync(file)?file:shiny&&[774,869].includes(id)&&existsSync(shared?common:base)?(shared?common:base):fallback
    if(existsSync(source)&&(!existsSync(target)||!readFileSync(target).equals(readFileSync(source))))copyFileSync(source,target)
  }
}
