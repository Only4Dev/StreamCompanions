import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'
import { authorizeUrl } from './auth.js'
import { tiktokAccountLink, tiktokDevice } from './tiktok.js'

test('TikTok LIVE linking requires the verified handle, original channel and web confirmation', async () => {
  const sqlite = new DatabaseSync(':memory:')
  try {
    for (const migration of ['0001_sync', '0002_portal', '0003_viewer_login', '0004_accounts', '0011_unlink',
      '0012_account_erasure', '0014_viewer_generations', '0031_tiktok']) {
      sqlite.exec(await readFile(new URL('./migrations/' + migration + '.sql', import.meta.url), 'utf8'))
    }
    sqlite.exec("INSERT INTO accounts VALUES ('account', 1); INSERT INTO account_identities (viewer_id, account_id, login) VALUES ('tiktok:test', 'account', 'my.handle'); INSERT INTO tiktok_channels VALUES ('stream', 'tiktok:host', 'host')")
    const db = {
      prepare(sql) { return { bind(...args) { return {
        async first() { return sqlite.prepare(sql).get(...args) },
        async run() { return { meta: sqlite.prepare(sql).run(...args) } }
      } } } },
      async batch(statements) {
        sqlite.exec('BEGIN')
        try {
          const rows = []
          for (const statement of statements) rows.push(await statement.run())
          sqlite.exec('COMMIT')
          return rows
        } catch (error) { sqlite.exec('ROLLBACK'); throw error }
      }
    }
    const env = { DB: db, TIKTOK_LINK_TRUSTED_COMMUNITIES: 'stream' }
    const url = new URL('https://example.test/auth/tiktok/chat-link')
    const web = fields => tiktokAccountLink(new Request(url, { method: 'POST', headers: { Origin: url.origin },
      body: new URLSearchParams(fields) }), url, env, 'account')
    const { code } = await web({ community: 'stream' })
    const endpoint = new URL('/api/tiktok/chat-link', url)
    const chat = (login, id = 'tiktok-chat:123', community = 'stream') => tiktokDevice(
      new Request(endpoint, { method: 'POST', body: JSON.stringify({ code, login, id }) }),
      endpoint, env, { community_id: community })
    assert.equal((await chat('my.handle', 'tiktok-chat:999', 'other')).status, 403)
    assert.deepEqual(await (await chat('different.handle')).json(), { accepted: false })
    assert.deepEqual(await (await chat('my.handle')).json(), { accepted: true })
    assert.deepEqual(await (await chat('my.handle', 'tiktok-chat:999')).json(), { accepted: false })
    const owner = () => sqlite.prepare("SELECT account_id FROM account_identities WHERE viewer_id = 'tiktok-chat:123'").get()?.account_id
    assert.equal(owner(), undefined)
    assert.equal((await web({ confirm: '1' })).status, 303)
    assert.equal(owner(), 'account')
    assert.deepEqual(await (await chat('my.handle')).json(), { accepted: false })
  } finally { sqlite.close() }
})

test('TikTok OAuth requests the verified username alongside its application-scoped ID', async () => {
  const url = new URL(await authorizeUrl('tiktok', { id: 'client' }, 'https://example.test/auth/tiktok/callback', 'state'))
  assert.equal(url.origin, 'https://www.tiktok.com')
  assert.equal(url.searchParams.get('client_key'), 'client')
  assert.equal(url.searchParams.get('scope'), 'user.info.basic,user.info.profile')
  assert.equal(url.searchParams.get('state'), 'state')
})
