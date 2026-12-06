import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'
import worker from './worker.js'


// Run explicitly with node --test cloud/portal-load.mjs. Set SC_LOAD_SKEW=1 to concentrate 1,000 viewers in one community.
// Calls Worker handlers in-process against in-memory SQLite and uses synthetic app receipts.
test('50 communities, 5,000 concurrent shoppers and catchers', async t => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  for (const migration of ['0001_sync', '0002_portal', '0003_viewer_login', '0004_accounts', '0005_movesets', '0006_kick',
    '0007_held_items', '0008_community_owners', '0009_shop', '0010_shop_prices', '0011_unlink', '0012_account_erasure', '0013_dna_boosters', '0014_viewer_generations', '0015_stream_status', '0018_shop_quantity', '0019_web_game', '0020_portal_announcements', '0021_shiny_cue', '0022_shop_hatch', '0023_shop_expiry', '0024_dex_seen', '0025_admin', '0026_web_encounter_portrait', '0027_web_action_cooldown', '0028_battle_teams', '0029_ability_rosters', '0030_game_data', '0032_recent_stream_status', '0033_private_chat_diagnostics', '0036_portal_winter']) {
    db.exec(await readFile(new URL('./migrations/' + migration + '.sql', import.meta.url), 'utf8'))
  }
  const D1 = {
    prepare(sql) {
      return { all: () => ({ results: db.prepare(sql).all() }), bind(...values) {
        const args = values.map(value => value instanceof ArrayBuffer ? new Uint8Array(value) : value)
        return {
        all: () => ({ results: db.prepare(sql).all(...args) }),
        first: () => db.prepare(sql).get(...args),
        run: () => ({ meta: db.prepare(sql).run(...args) }), sql
      } } }
    },
    async batch(items) { return items.map(item => item.sql.startsWith('SELECT') ? item.all() : item.run()) }
  }

  const base = 'https://load.test'
  const time = Date.now()
  const devices = []
  const users = []
  const body = JSON.stringify({ collection: {}, balls: { normal: 5, great: 0, ultra: 0, master: 0 }, pokeDollars: 10000 })
  const call = (path, options) => worker.fetch(new Request(base + path, options), { DB: D1 })
  const write = (sql, ...args) => db.prepare(sql).run(...args)
  function seed(skew) {
    db.exec('BEGIN')
    for (let index = 0, next = 1; index < 50; index++) {
      const count = skew ? index === 0 ? 1000 : index <= 31 ? 82 : 81 : 100
      const community = 'stream' + index
      const token = (index + 1).toString(16).padStart(64, '0')
      write('INSERT INTO devices (key_hash, community_id) VALUES (?, ?)', createHash('sha256').update(token).digest('hex'), community)
      write('INSERT INTO community_stream_status (community_id, seen_at, platforms) VALUES (?, ?, ?)', community, time, JSON.stringify([{provider: 'twitch', login: community, live: true}]))
      devices.push({token, community})
      for (let row = 0; row < count; row++, next++) {
        const viewer = 'twitch:' + next
        const account = 'account' + next
        const session = (20000 + next).toString(16).padStart(64, '0')
        write('INSERT INTO accounts VALUES (?, ?)', account, 0)
        write('INSERT INTO account_identities (viewer_id, account_id, login) VALUES (?, ?, ?)', viewer, account, 'viewer'+next)
        write('INSERT INTO web_sessions (id, viewer_id, expires_at, login) VALUES (?, ?, ?, ?)', session, viewer, time + 600000, 'viewer'+next)
        write('INSERT INTO viewer_progress VALUES (?, ?, ?, ?, ?)', community, viewer, 1, body, time)
        users.push({community, session, order: crypto.randomUUID(), action: crypto.randomUUID()})
      }
    }
    db.exec('COMMIT')
  }
  seed(process.env.SC_LOAD_SKEW === '1')
  assert.equal(users.length, 5000)
  const appRequest = ({token}, path, viewers) => call(path, {
    method: viewers ? 'POST' : 'GET',
    headers: {
      Authorization: 'Bearer ' + token,
      'X-Web-Game': 'v2:' + Buffer.from(JSON.stringify({id: '100:1', speciesId: 19, rarity: 'common', shiny: false, en: 'Easy', es: 'Fácil'})).toString('base64url'),
      'X-Shop-Prices': JSON.stringify({'poke-ball': 100})
    },
    body: viewers ? JSON.stringify({viewers}) : undefined
  })
  for (const device of devices) assert.equal((await appRequest(device, '/api/shop')).status, 200)
  const buy = user => call('/shop/buy?' + new URLSearchParams({community:user.community,item:'poke-ball',price:'100',order:user.order}), {
    method:'POST', headers: {Origin:base,Cookie:'sc_session='+user.session}
  })
  const catchPokemon = user => call('/live/action?community=' + user.community + '&platform=twitch', {
    method:'POST', headers: {Origin:base,Cookie:'sc_session='+user.session, Accept: 'application/json'},
    body:new URLSearchParams({id:user.action,action:'catch',encounter:'100:1',ball:'normal'})
  })
  const start = performance.now()
  // All submissions begin together inside the local process.
  const [buys, catches] = await Promise.all([
    Promise.all(users.map(buy)), Promise.all(users.map(catchPokemon))
  ])
  assert.equal(buys.filter((response, index) => response.headers.get('Location')?.includes('purchase=' + users[index].order)).length, 5000)
  const actionResults = await Promise.all(catches.map(response => response.json()))
  assert.equal(actionResults.filter((result,index) => result.id === users[index].action).length, 5000)
  const enqueueMs = Math.round(performance.now() - start)
  for (const user of users.slice(0, 100)) {
    assert.match((await buy(user)).headers.get('Location'), /purchase=/)
    assert.equal((await (await catchPokemon(user)).json()).id, user.action)
  }
  let pulls = 0, purchaseAcks = 0, captureAcks = 0, maxCycles = 0
  const drainStarted = performance.now()
  await Promise.all(devices.map(async device => {
    let rounds = 0
    for (;;) {
      const queued = await appRequest(device, '/api/shop')
      assert.equal(queued.status, 200)
      pulls++
      const {orders, webActions} = await queued.json()
      if (!orders.length && !webActions.length) break
      rounds++
      if (orders.length) {
        const ack = await appRequest(device, '/api/shop', orders.map(({id})=>({id,result:'purchased'})))
        assert.equal(ack.status, 200)
        purchaseAcks++
      }
      if (webActions.length) {
        const ack = await appRequest(device, '/api/web-game', webActions.map(({id})=>({id,result:'catchSuccess'})))
        assert.equal(ack.status, 200)
        captureAcks++
      }
    }
    maxCycles = Math.max(maxCycles, rounds)
  }))
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM shop_orders WHERE result = 'purchased'").get().count, 5000)
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM web_game_actions WHERE result = 'catchSuccess'").get().count, 5000)
  console.log(JSON.stringify({enqueueMs, drainMs:Math.round(performance.now()-drainStarted), pulls,purchaseAcks,captureAcks,maxCycles}))
})

