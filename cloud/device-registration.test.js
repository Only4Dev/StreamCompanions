import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'
import worker from './worker.js'
import { seal } from './kick.js'
import { createHash } from 'node:crypto'

test('a verified Twitch owner can retry their device registration without replacing another device', async t => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  for (const name of ['0001_sync', '0008_community_owners']) {
    db.exec(await readFile(new URL('./migrations/' + name + '.sql', import.meta.url), 'utf8'))
  }
  const D1 = {
    prepare(sql) {
      return { bind(...params) { return {
        run: () => db.prepare(sql).run(...params), first: () => db.prepare(sql).get(...params)
      } } }
    },
    async batch(statements) { return statements.map(statement => statement.run()) }
  }
  const client_id = 'm2vfvdba9flbjxhbq3nndyqx4tsdar'
  let identity = { client_id, user_id: '1', login: 'host' }
  t.mock.method(globalThis, 'fetch', async () => Response.json(identity))
  const register = key => worker.fetch(new Request('https://example.test/api/devices/register', {
    method: 'POST', headers: { Authorization: 'OAuth ' + 'a'.repeat(30), 'X-Device-Fingerprint': key.repeat(64) }
  }), { DB: D1 })
  assert.deepEqual(await (await register('a')).json(), { community: 'host' })
  identity = { client_id, user_id: '1', login: 'renamed' }
  assert.deepEqual(await (await register('a')).json(), { community: 'host' })
  assert.equal((await register('b')).status, 409)
  identity = { client_id, user_id: '2', login: 'host' }
  assert.equal((await register('c')).status, 409)
  assert.equal(db.prepare('SELECT COUNT(*) AS count FROM devices').get().count, 1)
})

test('Kick can create a community and Twitch can join it with the same device', async t => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  for (const name of ['0001_sync', '0002_portal', '0003_viewer_login', '0004_accounts', '0006_kick', '0008_community_owners', '0011_unlink', '0012_account_erasure', '0014_viewer_generations', '0015_stream_status', '0016_kick_bots', '0017_project_bots', '0034_kick_chat_id', '0035_kick_direct_chat']) {
    db.exec(await readFile(new URL('./migrations/' + name + '.sql', import.meta.url), 'utf8'))
  }
  const env = {
    SC_KICK_DIRECT_CHAT: '1',
    KICK_WEB_CLIENT_ID: 'test-client', KICK_WEB_CLIENT_SECRET: 'test-secret', KICK_TOKEN_KEY: Buffer.alloc(32).toString('base64'),
    DB: {
      prepare(sql) { return { bind(...args) { return {
        run: () => ({ meta: db.prepare(sql).run(...args) }),
        first: () => db.prepare(sql).get(...args), all: () => ({ results: db.prepare(sql).all(...args) })
      } } } },
      async batch(statements) { return statements.map(statement => statement.run()) }
    }
  }
  let kickIdentity = { user_id: 55, name: 'host-kick' }
  const sent = []
  const deletedSubscriptions = []
  let webhookEnabled = true
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url === 'https://api.kick.com/public/v1/chat') {
      sent.push({ token: options.headers.Authorization, body: JSON.parse(options.body) })
      return Response.json({ data: { is_sent: sent.at(-1).body.type === 'user' } })
    }
    if (url === 'https://id.kick.com/oauth/token') return Response.json({ access_token: 'access-' + kickIdentity.user_id, refresh_token: 'refresh', expires_in: 3600 })
    if (url === 'https://api.kick.com/public/v1/users') return Response.json({ data: [kickIdentity] })
    const provider = new URL(url)
    if (provider.pathname === '/public/v1/events/subscriptions') {
      if (options.method === 'DELETE') {
        deletedSubscriptions.push(provider.searchParams.getAll('id'))
        webhookEnabled = false
        return new Response(null, { status: 204 })
      }
      if (options.method === 'POST') {
        webhookEnabled = true
        return Response.json({ data: [{ name: 'chat.message.sent' }] })
      }
      assert.equal(provider.searchParams.get('broadcaster_user_id'), '55')
      return Response.json({ data: [
        ...(webhookEnabled ? [{ id: 'own-chat', broadcaster_user_id: 55, event: 'chat.message.sent', method: 'webhook' }] : []),
        { id: 'other-channel', broadcaster_user_id: 99, event: 'chat.message.sent', method: 'webhook' },
        { id: 'own-follow', broadcaster_user_id: 55, event: 'channel.followed', method: 'webhook' }
      ] })
    }
    if (url === 'https://id.twitch.tv/oauth2/validate') return Response.json({ client_id: 'm2vfvdba9flbjxhbq3nndyqx4tsdar', user_id: '12', login: 'host_twitch' })
    throw new Error('Unexpected provider URL')
  })
  const token = 'a'.repeat(64)
  const hash = createHash('sha256').update(token).digest('hex')
  const request = (path, options) => worker.fetch(new Request('https://example.test' + path, options), env)
  const pairing = async fingerprint => {
    const response = await request('/api/kick/register', { method: 'POST', headers: { 'X-Device-Fingerprint': fingerprint } })
    const state = new URL((await response.json()).url).searchParams.get('state')
    return '/auth/kick/callback?code=code&state=' + state
  }
  const status = () => request('/api/devices/status', { headers: { Authorization: 'Bearer ' + token } })
  assert.equal((await status()).status, 404)
  const callback = await pairing(hash)
  assert.equal((await request(callback)).status, 200)
  assert.equal((await request(callback)).status, 400)
  assert.deepEqual(await (await status()).json(), { community: 'kick-55' })
  assert.equal((await request(await pairing('b'.repeat(64)))).status, 409)
  const delivery = (mode, messageId, deviceToken = token) => request('/api/kick/chat-delivery', {
    method: 'POST', headers: { Authorization: 'Bearer ' + deviceToken },
    body: JSON.stringify({ mode, messageId })
  })
  assert.equal((await delivery('direct', 'proof', 'c'.repeat(64))).status, 401)
  assert.equal((await delivery('direct', 'proof')).status, 409)
  db.prepare('INSERT INTO kick_messages (message_id, community_id, viewer_id, display_name, content, received_at, kick_chat_id) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run('delivery-id', 'kick-55', 'kick:12', 'Viewer', '!balls', Date.now(), 'proof')
  assert.deepEqual(await (await delivery('direct', 'proof')).json(), { direct: true })
  assert.deepEqual(await (await delivery('direct', 'proof')).json(), { direct: true })
  assert.deepEqual(deletedSubscriptions, [['own-chat']])
  assert.equal(webhookEnabled, false)
  assert.deepEqual(await (await delivery('webhook')).json(), { direct: false, subscriptionRestored: true })
  webhookEnabled = false
  assert.deepEqual(await (await delivery('webhook')).json(), { direct: false, subscriptionRestored: true })
  assert.deepEqual(await (await delivery('webhook')).json(), { direct: false, subscriptionRestored: false })
  assert.equal(webhookEnabled, true)
  const relay = (sentAt = Date.now() - 12_500) => request('/api/kick/desktop-chat', {
    method: 'POST', headers: { Authorization: 'Bearer ' + token },
    body: JSON.stringify({ id: 'relay-proof', userId: '12', sentAt, command: '!balls', displayName: 'Viewer' })
  })
  assert.equal((await relay(Date.now() - 60_000)).status, 400)
  assert.equal((await relay(Date.now() + 60_000)).status, 400)
  assert.deepEqual(await (await relay()).json(), { queued: true })
  const feed = await (await request('/api/kick/events?privacy=2&after=0', {
    headers: { Authorization: 'Bearer ' + token }
  })).json()
  assert.ok(Number.isSafeInteger(feed.serverNow))
  assert.deepEqual(feed.events.map(row => row.origin), ['webhook','relay'])
  assert.ok(feed.serverNow - feed.events[1].received_at >= 12500)
  assert.deepEqual(await (await relay()).json(), { queued: false })
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM kick_messages WHERE kick_chat_id = 'relay-proof'").get().n, 1)
  const twitch = device => request('/api/devices/register', { method: 'POST', headers: {
    Authorization: 'OAuth ' + 't'.repeat(30), 'X-Device-Fingerprint': hash, ...(device ? { 'X-Community-Device': device } : {})
  } })
  assert.equal((await twitch()).status, 409)
  assert.equal((await twitch('c'.repeat(64))).status, 401)
  assert.deepEqual(await (await twitch(token)).json(), { community: 'kick-55' })
  assert.equal(db.prepare('SELECT COUNT(*) AS count FROM devices').get().count, 1)
  const startBot = async () => {
    const response = await request('/api/kick/connect-bot', { method: 'POST', headers: { Authorization: 'Bearer ' + token } })
    assert.equal(response.status, 200)
    const url = new URL((await response.json()).url)
    assert.equal(url.searchParams.get('scope'), 'user:read chat:write')
    return '/auth/kick/callback?code=code&state=' + url.searchParams.get('state')
  }
  assert.equal((await request(await startBot())).status, 409)
  const legacyReply = await request('/api/kick/reply', { method: 'POST', headers: { Authorization: 'Bearer ' + token },
    body: JSON.stringify({ message: 'Hello' }) })
  assert.equal(legacyReply.status, 502)
  assert.deepEqual(sent.splice(0).map(item => item.body.type), ['bot'])
  kickIdentity = { user_id: 56, name: 'my-bot' }
  const botCallback = await startBot()
  assert.equal((await request(botCallback)).status, 200)
  assert.equal((await request(botCallback)).status, 400)
  const reply = await request('/api/kick/reply', { method: 'POST', headers: { Authorization: 'Bearer ' + token },
    body: JSON.stringify({ message: 'Hello', botOnly: true }) })
  assert.equal(reply.status, 204)
  assert.equal(reply.headers.get('X-Chat-Identity'), 'bot')
  assert.deepEqual(sent, [{ token: 'Bearer access-56', body: { broadcaster_user_id: 55, content: 'Hello', type: 'user' } }])

  assert.equal((await request('/api/kick/reply', { method: 'POST', headers: { Authorization: 'Bearer ' + token },
    body: JSON.stringify({ message: 'Shared', projectBotOnly: true }) })).status, 503)
  const encrypted = await seal(env, 'project:kick', { access_token: 'shared-access', refresh_token: 'shared-refresh', expires_in: 3600 })
  db.prepare('INSERT INTO project_bots VALUES (?, ?, ?)').run('kick', '99', encrypted)
  const shared = await request('/api/kick/reply', { method: 'POST', headers: { Authorization: 'Bearer ' + token },
    body: JSON.stringify({ message: 'Shared', projectBotOnly: true }) })
  assert.equal(shared.status, 204)
  assert.deepEqual(sent.at(-1), { token: 'Bearer shared-access', body: { broadcaster_user_id: 55, content: 'Shared', type: 'user' } })

})
