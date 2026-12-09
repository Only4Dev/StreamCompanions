import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import test from 'node:test'
import { sendLocalState } from '../desktop/local-state.js'

test('a local state stream sends changes over the same request', async t => {
  let count = 0
  let state = { balls: 3 }
  const server = createServer((request, response) => {
    count++
    sendLocalState(response, new URL(request.url, 'http://localhost').searchParams, () => state, () => 5)
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  t.after(() => {
    server.close()
    server.closeAllConnections()
  })
  const response = await fetch('http://127.0.0.1:' + server.address().port + '/state?stream=1', {
    signal: AbortSignal.timeout(1500)
  })
  assert.match(response.headers.get('Content-Type'), /^text\/event-stream/)
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  assert.equal(decoder.decode((await reader.read()).value), 'data: {"balls":3}\n\n')
  state = { balls: 2 }
  assert.equal(decoder.decode((await reader.read()).value), 'data: {"balls":2}\n\n')
  assert.equal(count, 1)
  await reader.cancel()
})
