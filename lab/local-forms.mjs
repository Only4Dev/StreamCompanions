// Offline only. Read PMD sheets supplied in pmd/NNNN-FFFF[-shiny].
import {readFileSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {variants,hiddenSpecies} from '../ui/variant-data.js'

const tag=(xml,key)=>xml.match(new RegExp('<'+key+'>([^<]+)</'+key+'>'))?.[1].trim()
export function readClips(root,folder,dir=join(root,folder)){
  if(!/^\d{4}-\d{4}(-shiny)?$/.test(folder))throw Error('Invalid PMD folder')
  const xml=join(dir,'AnimData.xml')
  if(!existsSync(xml))return
  const entries=new Map([...readFileSync(xml,'utf8').matchAll(/<Anim>([\s\S]*?)<\/Anim>/g)].map(([,s])=>[tag(s,'Name'),s]))
  const animations={}
  for(const key of entries.keys()){
    if(!/^[A-Za-z0-9_-]+$/.test(key))continue
    let source=key
    const seen=new Set()
    while(entries.has(source)&&!seen.has(source)){
      seen.add(source)
      const alias=tag(entries.get(source),'CopyOf')
      if(!alias)break
      source=alias
    }
    const block=entries.get(source)
    if(!block||tag(block,'CopyOf')||!/^[A-Za-z0-9_-]+$/.test(source))continue
    const file=source+'-Anim.png'
    if(!existsSync(join(dir,file)))continue
    const width=Number(tag(block,'FrameWidth')),height=Number(tag(block,'FrameHeight'))
    const durations=[...block.matchAll(/<Duration>(\d+)<\/Duration>/g)].map(m=>Number(m[1]))
    const png=readFileSync(join(dir,file))
    if(png.length<24||png.toString('hex',0,8)!=='89504e470d0a1a0a')continue
    const rows=png.readUInt32BE(20)/height
    if(!Number.isInteger(width)||!Number.isInteger(height)||width<=0||height<=0||![1,8].includes(rows)||
      !durations.length||!durations.every(n=>n>0)||width*durations.length>png.readUInt32BE(16))continue
    animations[key]={url:'/pmd/'+folder+'/'+file,width,height,durations,rows}
  }
  if(!animations.Idle&&!animations.Walk)return
  const credits=join(dir,'credits.txt')
  return {animations,credits:existsSync(credits)?readFileSync(credits,'utf8'):''}
}

export function attachForms(manifest,root){
  let count=0
  for(const entry of manifest.species){
    const id=Number(entry.id)
    const codes=id===201?Array.from({length:27},(_,i)=>i+1):
      [...(variants[id]?.forms??[]),...hiddenSpecies.filter(s=>s.source===id)].map(f=>f.code)
    for(const code of codes){
      const key='alt'+code,sub=String(code).padStart(4,'0')
      const existing=Object.values(entry.battleForms??{}).find(f=>f.code===sub&&f.normal?.animations)
      if(existing){entry.battleForms[key]=existing;continue}
      const folder=String(id).padStart(4,'0')+'-'+sub
      const normal=readClips(root,folder)
      if(!normal)continue
      ;(entry.battleForms??={})[key]={code:sub,normal,shiny:readClips(root,folder+'-shiny')}
      count++
    }
  }
  // Reuse the actual shiny art shared by Minior cores and Alcremie sweets.
  for(const entry of manifest.species){
    const id=Number(entry.id),forms=entry.battleForms
    if(![774,869].includes(id)||!forms)continue
    for(const [key,f] of Object.entries(forms)){
      if(!key.startsWith('alt')||f.shiny)continue
      const shared=id===774?1:Number(f.code)%7
      f.shiny=shared?forms['alt'+shared]?.shiny:entry.shiny
    }
  }
  return count
}
