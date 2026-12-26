import { readFile, readdir, mkdir, writeFile, copyFile, cp } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { packBase, validatePack } from '../ui/ornaments.js'
import worker from '../cloud/worker.js'
import { staticPortalDirectory, staticPortalPaths, staticPortalUrls } from '../cloud/static-portal.js'

import { ensureSprites } from './portal-sprites.mjs'
const sprites=await ensureSprites(true)

const directory = new URL('../cloud/public' + staticPortalDirectory, import.meta.url)
await mkdir(directory, { recursive: true })
// Only publish the sheets referenced by the validated catalog.
const packs = new URL('../ornament-packs/', import.meta.url)
const output = new URL('ornament-packs/', directory)
await mkdir(output, { recursive: true })
const manifestBytes = await readFile(new URL('index.json', packs))
for (const { id, sha256 } of validatePack(JSON.parse(manifestBytes))) {
  const file = id + '-' + sha256 + '.webp'
  const sheet = await readFile(new URL(file, packs))
  if (createHash('sha256').update(sheet).digest('hex') !== sha256) throw Error('Invalid sheet ' + id)
  await writeFile(new URL(file, output), sheet)
}
await writeFile(new URL('index.json', output), manifestBytes)
// PokeAPI/sprites: sprites/types/generation-viii/sword-shield/small
await cp(new URL('../ui/dex-types/',import.meta.url),new URL('dex-types/',directory),{recursive:true})
await cp(new URL('../ui/medals/',import.meta.url),new URL('medals/',directory),{recursive:true})
const assets = [...staticPortalPaths.map(name => [name, name]), ...['es', 'en'].map(lang =>
  ['dex-' + lang + '.html', 'dex-catalog-v3.html?lang=' + lang])]
for (const [name, route] of assets) {
  const response = await worker.fetch(new Request('https://build.invalid/assets/' + route), {})
  if (!response.ok) throw new Error('Could not build portal asset ' + route)
  await writeFile(new URL(name, directory), staticPortalUrls(await response.text()))
}
const poses=(await readdir(new URL('../ui/',import.meta.url))).filter(f=>/^pose-\d+\.webp$/.test(f)||f==='poses.json')
for(const file of [...poses,'welcome.js','welcome.css','medals.js','medals.css','gym.js','gym.css','gym-kanto.webp',...Array.from({length:8},(_,i)=>'gym-'+(i+1)+'.webp'),'trainer-faces.webp','trainer-title.js','ornament-preview.js',...['power','rings','world','pets','trails','veil','winter','rare','models'].map(p=>'fx-'+p+'.webp')]) await copyFile(new URL('../ui/'+file, import.meta.url),new URL(file,directory))
// Desktop continues to download independent releases from the repository.
const renderer = await readFile(new URL('../ui/ornaments.js', import.meta.url), 'utf8')
if (!renderer.includes(packBase)) throw Error('Missing ornament catalog URL')
await writeFile(new URL('ornaments.js', directory), renderer.replace(packBase, staticPortalDirectory + 'ornament-packs/'))
// Reuse the bundled portraits without loading third-party images in the picker.
const faces=new URL('faces/',directory)
await mkdir(faces,{recursive:true})
const existing=new Set(await readdir(faces))
const manifest=JSON.parse(await readFile(new URL('../pmd/manifest.json',import.meta.url)))
for(const entry of manifest.species){
  for(const variant of ['normal','shiny']){
    const clips=entry[variant]?.animations
    const clip=clips?.Idle??clips?.Walk
    if(!clip)continue
    const file=Number(entry.id)+(variant==='shiny'?'-s':'')+'.png'
    const portrait=variant==='normal'?entry.portrait:entry.shinyPortrait
    if(portrait){
      try{await copyFile(new URL('..'+portrait,import.meta.url),new URL(file,faces));continue}
      catch(error){if(error.code!=='ENOENT')throw error}
    }
    if(existing.has(file))continue
    const source=new URL('Portrait.png',new URL('..'+clip.url,import.meta.url))
    try{await copyFile(source,new URL(file,faces))}catch(error){if(error.code!=='ENOENT')throw error}
  }
}
// Where PMD lacks a portrait, use the matching sprite instead of a missing asset.
const portraits=new Set(await readdir(faces))
for(const file of sprites)if(!portraits.has(file)){
  await copyFile(new URL('pokemon-v1/'+file,directory),new URL(file,faces))
}
console.log('Generated ' + (assets.length+12+poses.length) + ' versioned portal assets')
