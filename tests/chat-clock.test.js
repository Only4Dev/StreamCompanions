import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createChatClock} from '../desktop/chat-clock.js'

test('Kick clock uses existing responses and ignores Windows time changes', t=>{
  let elapsed = 0
  const clock = createChatClock(()=>elapsed)
  const server = 1797906295000
  assert.equal(clock.check(server,'!summon'),'stale')
  elapsed = 200
  assert.equal(clock.sample(server,0),true)
  assert.equal(clock.now(),server+100)
  for(const skew of [9000,-3600000,86400000]){
    t.mock.method(Date,'now',()=>server+skew)
    elapsed += 100
    assert.equal(clock.check(server,'!catch normal'),null)
    assert.equal(clock.now(),server+elapsed-100)
    t.mock.restoreAll()
  }
  assert.equal(clock.check(server-4000,'!summon A'),'before-session')
  elapsed += 20000
  assert.equal(clock.check(server,'!summon A'),'stale')
  assert.equal(clock.check(clock.now()+5000,'!catch normal'),'stale')
  assert.equal(clock.sample(server,0),false)
})
test('delayed throws cannot hit the next encounter, even after clock resync',()=>{
  let mono = 0
  const clock = createChatClock(()=>mono)
  mono = 5000
  clock.sample(100000,5000)
  clock.encounter(true)
  mono += 4000
  clock.encounter(true)
  assert.equal(clock.check(100000,'!catch ultra'),'before-encounter')
  assert.equal(clock.check(104000,'!catch normal'),null)
  assert.equal(clock.check(100000,'!balls'),null)
  mono += 100
  clock.sample(110000,mono)
  assert.equal(clock.check(104000,'!catch normal'),'before-encounter')
})
