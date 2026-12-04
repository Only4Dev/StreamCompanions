import assert from 'node:assert/strict'
import test from 'node:test'
import { createChatReplyQueue } from '../desktop/chat-replies.js'

test('slow replies do not block intake and expired replies are dropped', async () => {
  let clock = 0
  let release
  const pending = new Promise(resolve => { release = resolve })
  const started = []
  const events = []
  const queue = createChatReplyQueue(async message => {
    started.push(message)
    if (message === 'first') await pending
    return 'bot'
  }, { now: () => clock, report: (...event) => events.push(event) })
  assert.equal(queue('first'), undefined)
  queue('stale')
  assert.deepEqual(started, ['first'])
  clock = 25_000
  queue('fresh')
  release()
  await new Promise(resolve => setImmediate(resolve))
  assert.deepEqual(started, ['first', 'fresh'])
  assert.deepEqual(events, [['sent', 0, 25_000], ['expired', 25_000], ['sent', 0, 0]])
})
