// DEV palette compiler. Electron's bitmap layout on Windows is premultiplied BGRA.
import electron from 'electron'
const {nativeImage}=electron
import {existsSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'

function bake(input,folder,angle){
  const bytes=readFileSync(input)
  const name='hue-'+createHash('sha256').update('v1-'+angle).update(bytes).digest('hex').slice(0,20)+'.png'
  const file=join(folder,name)
  if(existsSync(file))return name
  if(!nativeImage)return null
  const image=nativeImage.createFromBuffer(bytes)
  if(image.isEmpty())throw Error('Invalid local sheet '+input)
  const pixels=image.toBitmap(),size=image.getSize()
  for(let i=0;i<pixels.length;i+=4){
    const a=pixels[i+3]
    if(!a)continue
    const r=pixels[i+2],g=pixels[i+1],b=pixels[i]
    const max=Math.max(r,g,b),min=Math.min(r,g,b),span=max-min
    // Minior cores share a dark shiny body. Preserve highlights and the alpha channel.
    if(!angle){
      if(span>a*.12){
        const value=(max+min)*.5
        pixels[i]=Math.round(value*.43)
        pixels[i+1]=Math.round(value*.27)
        pixels[i+2]=Math.round(value*.32)
      }
      continue
    }
    if(!span)continue
    const h=((max===r?(g-b)/span:max===g?2+(b-r)/span:4+(r-g)/span)+angle/60+6)%6
    const x=span*(1-Math.abs(h%2-1))
    pixels[i+2]=Math.round(min+(h<1||h>=5?span:h<2||h>=4?x:0))
    pixels[i+1]=Math.round(min+(h>=1&&h<3?span:h<1||h<4?x:0))
    pixels[i]=Math.round(min+(h>=3&&h<5?span:h>=2?x:0))
  }
  writeFileSync(file,nativeImage.createFromBitmap(pixels,size).toPNG())
  return name
}
export function completePalettes(forms,root,renderFaces=true){
  const cache=join(root,'dev-hues')
  mkdirSync(cache,{recursive:true})
  for(const [id,group] of Object.entries(forms))for(const form of Object.values(group)){
    if(!form.normal||form.shiny?.animations.Walk&&form.shiny?.animations.Attack)continue
    const animations={},angle=Number(id)===774?0:Number(id)===249?155:Number(id)===150?102:210
    const memo=new Map()
    for(const [motion,clip] of Object.entries(form.normal.animations)){
      if(!memo.has(clip.url))memo.set(clip.url,bake(join(root,clip.url.slice(5)),cache,angle))
      if(!memo.get(clip.url))continue
      animations[motion]={...clip,url:'/pmd/dev-hues/'+memo.get(clip.url)}
    }
    if(!nativeImage&&!Object.keys(animations).length)continue
    form.shiny={animations,generatedHue:angle,credits:form.normal.credits}
    if(!nativeImage||!renderFaces)continue
    const faces=join(root,'../cloud/public/assets/portal-static-v4/faces')
    const face=Number(id)+'-alt'+Number(form.code)
    const input=join(faces,face+'.png')
    if(angle&&existsSync(input))writeFileSync(join(faces,face+'-s.png'),readFileSync(join(cache,bake(input,cache,angle))))
  }
}
