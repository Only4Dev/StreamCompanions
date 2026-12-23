import test from 'node:test'
import assert from 'node:assert/strict'
import { createBotSocket } from '../desktop/bot-socket.js'
import { EncounterEvents } from '../cloud/encounter-events.js'

function connection() {
  const frames=[]
  return {protocol:'sc-wake-v3', readyState:1, bufferedAmount:0, frames,send:data=>frames.push(JSON.parse(data))}
}
test('waiting for ready, losing ack and reconnecting never transfers a reply',async()=>{
  const api=createBotSocket(30)
  const a=connection(), b=connection()
  api.open(a)
  const reply=api.send(a,['kick'],'once')
  assert.equal(a.frames.length,0)
  const ready=session=>JSON.stringify({type:'bot-ready',session})
  api.receive(a,ready('a'))
  assert.equal(await reply,null)
  assert.equal(a.frames.length,1)
  api.close(a)
  api.open(b)
  api.receive(b,ready('b'))
  assert.equal(b.frames.length,0)
  const next=api.send(b,['twitch'],'next')
  const ack=session=>JSON.stringify({type:'bot-ack',seq:1,session,results:{twitch:'bot'}})
  assert.equal(api.receive(b,ack('a')),false)
  assert.equal(api.receive(b,ack('b')),true)
  assert.deepEqual(await next,{twitch:'bot'})
  assert.equal(b.frames.length,1)
})
test('spectators, old devices and duplicate destinations cannot dispatch',()=>{
  const events=new EncounterEvents({}, {})
  const frame={type:'bot',session:'s',seq:1,message:'test',platforms:['kick']}
  for (const [owner,platforms] of [[null,['kick']],[{device:true},['kick']],
    [{device:true,key:'k',session:'s',seq:0},['kick','kick']]]){
    let code
    events.webSocketMessage({deserializeAttachment:()=>owner,close:n=>{code=n}},JSON.stringify({...frame,platforms}))
    assert.equal(code,1008)
  }
})
test('claim is recorded before awaiting authorization, including across hibernation',async()=>{
  let owner={device:true,community:'c',key:'k',session:'s',seq:0}
  const socket={deserializeAttachment:()=>owner,serializeAttachment:value=>{owner=value},send(){}}
  const env={DB:{prepare:()=>({bind:()=>({first:async()=>({community_id:'c'})})})}}
  let calls=0
  class Local extends EncounterEvents {
    async deliverBot(){calls++;return new Response(null,{status:204})}
  }
  const frame=JSON.stringify({type:'bot',session:'s',seq:1,message:'once',platforms:['kick','twitch']})
  const first=new Local({},env).webSocketMessage(socket,frame)
  await new Local({},env).webSocketMessage(socket,frame)
  await first
  assert.equal(calls,2)
})
