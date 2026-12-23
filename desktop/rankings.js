import {trainerSummary} from '../ui/trainer.js'

// Ranking snapshots use stable IDs only. The portal resolves current public names on read.
export function rankingSnapshot(viewers){
  const rows=Object.entries(viewers).map(([id,v])=>{
    const {stars,dex:species=0,wins,bestRun}=trainerSummary(v)
    return {id,stars,species,wins,bestRun}
  })
  return Object.fromEntries(['stars','species','wins','bestRun'].map(key=>{
    rows.sort((a,b)=>b[key]-a[key] || (a.id<b.id?-1:a.id>b.id?1:0))
    let place=0
    const pages=[]
    rows.forEach((r,i)=>{
      if(!i||rows[i-1][key]!==r[key])place=i+1
      if(i%20===0)pages.push([])
      pages.at(-1).push([r.id,r[key],place])
    })
    return [key,pages]
  }))
}

export function publishRankings(game,device,portal){
  const url=new URL('/api/rankings',device.url)
  if(url.origin!==new URL(portal).origin || (url.protocol!=='https:' && url.origin!=='http://127.0.0.1:48780'))throw Error('Invalid ranking endpoint')
  let last='',closing=false
  async function send(){
    const body=JSON.stringify({boards:rankingSnapshot(game.progress().viewers)})
    if(body===last)return
    const res=await fetch(url,{method:'POST',redirect:'error',body,signal:AbortSignal.timeout(3500),
      headers:{Authorization:'Bearer '+device.token,'Content-Type':'application/json'}})
    if(!res.ok)throw Error('Ranking HTTP '+res.status)
    last=body
  }
  const failed=e=>console.warn('Ranking:',e.message)
  const opened=send().catch(failed)
  return (event,app)=>{
    if(closing)return false
    closing=true
    event.preventDefault()
    opened.then(send).catch(failed).finally(()=>app.quit())
    return true
  }
}
