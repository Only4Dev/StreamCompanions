import {execFileSync} from 'node:child_process'
import {resolve,join} from 'node:path'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import electron from 'electron'
import {completePalettes} from '../lab/shiny-fallback.mjs'
import {attachForms} from '../lab/local-forms.mjs'
const check=process.env.SC_PACKAGE_CHECK==='1'
const id=process.env.SC_CHECK_ID
if(check&&!/^\d+$/.test(id))throw Error('Invalid run')
const dir=check?'.sc-dev/checks/'+id:'dist'
const assets=process.env.SC_LOSSLESS_ASSETS==='1'?'dist/pmd-lossless':'pmd'
if(!process.versions.electron){
 if(assets==='pmd')execFileSync(process.execPath,['lab/stage-local-forms.mjs','--catalog-only'],{stdio:'inherit'})
 const env={...process.env}
 delete env.ELECTRON_RUN_AS_NODE
 execFileSync(electron,['--user-data-dir='+resolve(dir,'builder-profile'),'--disable-gpu','--disable-background-networking',resolve('scripts/prepare-battle-forms.mjs')],{env,stdio:'inherit',windowsHide:true,timeout:120000})
}else{
 electron.app.whenReady().then(()=>{
 try{
  const catalog=JSON.parse(readFileSync(join(assets,'manifest.json')))
  attachForms(catalog,assets)
  const extras={}
  let count=0
  for(const entry of catalog.species){
   const group=Object.fromEntries(Object.entries(entry.battleForms??{}).filter(([key])=>key.startsWith('alt')))
   count+=Object.keys(group).length
   if(Object.keys(group).length)extras[entry.id]=group
  }
  completePalettes(extras,assets,false)
  if(count<141)throw Error('Incomplete alternate catalog: '+count)
  for(const [key,group] of Object.entries(extras))for(const [name,form] of Object.entries(group))
   for(const side of ['normal','shiny'])for(const motion of ['Walk','Attack'])
    if(!form[side]?.animations?.[motion])throw Error([key,name,side,motion].join(' '))
  mkdirSync(join(dir,'catalog'),{recursive:true})
  writeFileSync(join(dir,'catalog/manifest.json'),JSON.stringify(catalog))
  console.log('Catalog variants',count)
  electron.app.exit(0)
 }catch(error){console.error(error);electron.app.exit(1)}
 })
}
