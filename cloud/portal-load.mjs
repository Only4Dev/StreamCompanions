import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'
import worker from './worker.js'
import { catchChance, createGame } from '../desktop/game.js'
import { openProgress } from '../desktop/progress.js'


// Run explicitly with node --test cloud/portal-load.mjs. Set SC_LOAD_SKEW=1 to concentrate 1,000 viewers in one community.
// Calls Worker handlers in-process against in-memory SQLite and uses synthetic app receipts.
async function openTestDatabase(t, onWrite = () => {}) {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  const migrations = new URL('./migrations/', import.meta.url)
  for (const file of (await readdir(migrations)).filter(name => name.endsWith('.sql')).sort()) {
    db.exec(await readFile(new URL(file, migrations), 'utf8'))
  }
  const D1 = {
    prepare(sql) {
      return { all: () => ({ results: db.prepare(sql).all() }), bind(...values) {
        const args = values.map(value => value instanceof ArrayBuffer ? new Uint8Array(value) : value)
        return {
          all() {
            const results = db.prepare(sql).all(...args)
            if (sql.includes(' RETURNING ')) onWrite(sql, results.length)
            return { results }
          },
          first() {
            const result = db.prepare(sql).get(...args)
            if (result && sql.includes(' RETURNING ')) onWrite(sql, 1)
            return result
          },
          run() {
            const meta = db.prepare(sql).run(...args)
            if (meta.changes) onWrite(sql, meta.changes)
            return { meta }
          }, sql
      } } }
    },
    async batch(items) {
      db.exec('BEGIN IMMEDIATE')
      try {
        const results = items.map(item => (item.sql.trimStart().startsWith('SELECT') || item.sql.includes(' RETURNING ')) ? item.all() : item.run())
        db.exec('COMMIT')
        return results
      } catch (error) {
        db.exec('ROLLBACK')
        throw error
      }
    }
  }
  return { db, D1 }
}

test('50 communities, 5,000 concurrent shoppers and catchers', async t => {
  const { db, D1 } = await openTestDatabase(t)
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

test('1,000 player summaries stay local during play and publish once in batches', async t => {
  let writes = 0
  let requests = 0
  const { db, D1 } = await openTestDatabase(t, (_sql, changed) => { writes += changed })
  const seedViewer = db.prepare('INSERT INTO viewer_progress VALUES (?, ?, ?, ?, ?)')
  const seedDevice = db.prepare('INSERT INTO devices (key_hash, community_id) VALUES (?, ?)')
  const communities = Array.from({ length: 34 }, (_, index) => ({
    id: 'summary-' + index, token: (index + 1).toString(16).padStart(64, '0'), viewers: {}, progress: openProgress(':memory:')
  }))
  t.after(() => communities.forEach(({ progress }) => progress.close()))
  for (let index = 0; index < 1_000; index++) {
    communities[index % communities.length].viewers['twitch:' + (index + 1)] = {
      collection: { Weedle: 0 }, balls: { normal: 5, great: 0, ultra: 0, master: 0 }, metrics: { wins: 0, losses: 0, summonSeconds: 0 }
    }
  }
  for (const { id, token, viewers, progress } of communities) {
    seedDevice.run(createHash('sha256').update(token).digest('hex'), id)
    progress.save({ viewers })
    const snapshots = progress.pending(100)
    for (const { id: viewer, revision, ...payload } of snapshots) seedViewer.run(id, viewer, revision, JSON.stringify(payload), Date.now())
    progress.acknowledge(snapshots)
  }
  for (let round = 0; round < 8; round++) {
    for (const { viewers, progress } of communities) {
      for (const viewer of Object.values(viewers)) {
        viewer.metrics[round % 2 ? 'wins' : 'losses']++
        viewer.metrics.summonSeconds += 270
      }
      progress.save({ viewers })
      assert.equal(progress.hasPending(), false)
    }
  }
  const writesDuringPlay = writes
  async function publish({ token, viewers, progress }) {
    progress.save({ viewers, config: { running: true } }, { publishSummary: true })
    const pending = progress.pending(100)
    if (!pending.length) return
    const passive = pending.map(viewer => progress.passivePatch(viewer))
    assert.ok(passive.every(patch => patch?.fields.metrics))
    requests++
    const response = await worker.fetch(new Request('https://summary.test/api/sync', {
      method: 'POST', headers: { Authorization: 'Bearer ' + token }, body: JSON.stringify({ viewers: [], passive })
    }), { DB: D1, SC_PASSIVE_PROGRESS: '1' })
    assert.ok(response.ok)
    assert.equal((await response.json()).received.length, pending.length)
    progress.acknowledge(pending)
  }
  for (const community of communities) await publish(community)
  const atStart = { writes, requests }
  for (const community of communities) {
    for (const viewer of Object.values(community.viewers)) viewer.metrics.wins++
    for (let press = 0; press < 20; press++) {
      community.progress.save({ viewers: community.viewers, config: { running: false } })
      await publish(community)
    }
  }
  assert.equal(writesDuringPlay, 0)
  assert.deepEqual(atStart, { writes: 34, requests: 34 })
  assert.deepEqual({ writes, requests }, atStart)
  assert.equal(db.prepare("SELECT count(*) AS total FROM viewer_public_progress WHERE json_extract(payload, '$.metrics.wins') = 4 AND json_extract(payload, '$.metrics.summonMinutes') = 36").get().total, 1000)
  console.log(JSON.stringify({ players: 1000, communities: 34, writesDuringPlay, atStart, extraWritesAfterToggles: writes - atStart.writes }))
})

test('eight-hour event-driven stream with catches, shop orders and roulette', async t => {
  const playerCount = Number(process.env.SC_SESSION_PLAYERS ?? 600)
  const participation = Number(process.env.SC_SESSION_ONE_IN ?? 7)
  const maxThrows = Number(process.env.SC_SESSION_ATTEMPTS ?? 2)
  assert.ok(Number.isSafeInteger(playerCount) && playerCount >= 34 && playerCount <= 1000)
  assert.ok(Number.isSafeInteger(participation) && participation >= 1 && participation <= 48)
  assert.ok(Number.isSafeInteger(maxThrows) && maxThrows >= 1 && maxThrows <= 30)
  const totals = { worker: 0, do: 0, writes: 0, indexedWrites: 0, reusedActionRows: 0, streamStatus: 0,
    webThrows: 0, chatThrows: 0, captures: 0, buys: 0, spins: 0, wilds: 0 }
  const { db, D1 } = await openTestDatabase(t, (sql, changes) => {
    totals.writes += changes
    // Calibrated against D1 metadata from capacity-load.mjs with the same schema.
    const reuse = /^UPDATE OR IGNORE web_game_actions\b/.test(sql)
    const extra = /^INSERT OR IGNORE INTO shop_orders\b/.test(sql) ? 2 :
      (reuse || /^INSERT OR IGNORE INTO web_game_actions\b/.test(sql)) ? 2 :
      /^INSERT OR IGNORE INTO erasure_devices\b/.test(sql) ? 2 : 0
    totals.indexedWrites += changes * extra
    if (reuse) totals.reusedActionRows += changes
  })
  const origin = 'https://shift.test'
  const startsAt = Date.UTC(2026, 11, 9, 16)
  let now = startsAt
  t.mock.method(Date, 'now', () => now)
  t.mock.method(console, 'info', () => {})
  const channel = { login: 'stream', live: true, thumbnail: '', provider: 'twitch' }
  const catalog = [{ id: 19, name: 'Rattata' }, { id: 374, name: 'Beldum' }, { id: 150, name: 'Mewtwo', legendary: true }]
  const pricing = { 'poke-ball': 100, 'lucky-ball': 7500 }
  let requestSequence = 0
  const nextId = () => '00000000-0000-4000-8000-' + (++requestSequence).toString(16).padStart(12, '0')
  let rng = 20261209
  const random = () => {
    rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0
    return rng / 2 ** 32
  }
  const events = {
    idFromName: name => name,
    getByName() { return { async fetch(url) {
      totals.do++
      return String(url).endsWith('/presence') ? Response.json({ active: true }) : new Response(null, { status: 204 })
    } } },
    get(name) { return this.getByName(name) }
  }
  async function call(path, options) {
    totals.worker++
    if (path === '/api/stream-status') totals.streamStatus++
    const response = await worker.fetch(new Request(origin + path, options), { DB: D1, ENCOUNTER_EVENTS: events, SC_PASSIVE_PROGRESS: '1' })
    assert.ok(response.ok, path + ' ' + response.status)
    return response
  }
  const communities = Array.from({ length: 34 }, (_, index) => ({
    name: 'stream-' + index, token: (index + 1).toString(16).padStart(64, '0'),
    initial: {}, players: [], progress: openProgress(':memory:', { passiveWindowMs: 10 * 60_000 })
  }))
  t.after(() => communities.forEach(({ progress }) => progress.close()))
  const auth = player => ({ Cookie: 'sc_session=' + player.session, Origin: origin })
  const requestApp = (community, path, options = {}) => call(path, {
    ...options, headers: { Authorization: 'Bearer ' + community.token, ...options.headers }
  })
  function post(community, path, body) {
    return requestApp(community, path, { method: 'POST', headers: { 'X-Progress-Ack': '1' }, body: JSON.stringify(body) })
  }
  function state(community, drain = false, changed = false) {
    const encounter = community.game.currentEncounter()
    return requestApp(community, '/api/shop', { headers: {
      'X-Shop-Presence': '1', 'X-Shop-Prices': JSON.stringify(pricing), 'X-Shop-Quantity': '3',
      'X-Lucky-Ball-Skin': 'classic', 'X-Web-Game': JSON.stringify(encounter ? {
        id: encounter.id, speciesId: community.game.encounterSpecies(encounter.name),
        rarity: encounter.rarity, catchUntil: encounter.catchUntil
      } : {}),
      ...(!drain ? { 'X-Shop-Maintenance': '1' } : {}),
      ...(changed ? { 'X-Encounter-Changed': '1' } : {})
    } })
  }
  const seeded = db.prepare('INSERT INTO viewer_progress SELECT ?, ?, ?, ?, ?')
  db.exec('BEGIN')
  for (const community of communities) {
    db.prepare('INSERT INTO devices (key_hash, community_id) VALUES (?, ?)')
      .run(createHash('sha256').update(community.token).digest('hex'), community.name)
  }
  for (let index = 0; index < playerCount; index++) {
    const id = 'twitch:' + (index + 1)
    const session = (index + 5000).toString(16).padStart(64, '0')
    const community = communities[index % communities.length]
    community.initial[id] = { displayName: id, collection: { Rattata: 120 * 34 ** 2 },
      balls: { normal: 25, great: 0, ultra: 0, master: 0 }, pokeDollars: 40_000 }
    community.players.push({ id, session, index })
    db.prepare('INSERT INTO accounts VALUES (?, 0)').run(id)
    db.prepare('INSERT INTO account_identities (viewer_id, account_id, login) VALUES (?, ?, ?)').run(id, id, id)
    db.prepare('INSERT INTO web_sessions (id, viewer_id, expires_at, login) VALUES (?, ?, ?, ?)').run(session, id, now + 86_400_000, id)
  }
  for (const community of communities) {
    community.game = createGame({ random, now: () => now, catalog, progress: {
      viewers: community.initial, config: { interval: 10, wildEnabled: false, battleEnabled: 0, shopPrices: pricing }
    } })
    for (const player of community.players) {
      if (player.index % 3 === 0) assert.equal(community.game.chat(player.id, '!summon Rattata'), 'summoned')
    }
    community.progress.save(community.game.progress())
    const snapshots = community.progress.pending(100)
    for (const viewer of snapshots) {
      const { id, revision, ...payload } = viewer
      seeded.run(community.name, id, revision, JSON.stringify(payload), now)
    }
    community.progress.acknowledge(snapshots)
  }
  db.exec('COMMIT')
  for (const community of communities) {
    await requestApp(community, '/api/stream-status', {
      method: 'POST', headers: { 'X-App-Maintenance': '1' }, body: JSON.stringify({ viewers: [channel] })
    })
    await state(community)
  }
  async function syncProgress(community) {
    for (;;) {
      let pending = community.progress.pending(100)
      if (!pending.length) break
      let passive = pending.map(viewer => community.progress.passivePatch(viewer)).filter(Boolean)
      if (pending.length > 10 && passive.length !== pending.length) {
        pending = pending.slice(0, 10)
        passive = passive.filter(patch => pending.some(viewer => viewer.id === patch.id))
      }
      const snapshots = pending.filter(viewer => !passive.some(patch => patch.id === viewer.id))
      const result = await (await post(community, '/api/sync', { viewers: snapshots, passive })).json()
      assert.equal(result.received.length, pending.length)
      community.progress.acknowledge(pending)
    }
  }
  const live = (community, player, requestId) => call('/live/status?community=' + community.name + '&platform=twitch' +
    (requestId ? '&game=' + requestId : ''), { headers: auth(player) })
  for (const community of communities) for (const player of community.players) {
    await call('/?community=' + community.name + '&platform=twitch&tab=live', { headers: auth(player) })
    const handshake = await worker.fetch(new Request(origin + '/live/events?community=' + community.name + '&platform=twitch', {
      headers: { ...auth(player), Upgrade: 'websocket' }
    }), { DB: D1, ENCOUNTER_EVENTS: events })
    totals.worker++
    assert.equal(handshake.status, 204)
    await live(community, player)
  }
  for (let wild = 1; wild <= 48; wild++) {
    const encounterStart = startsAt + (wild - 1) * 10 * 60_000
    now = encounterStart
    for (const community of communities) {
      assert.equal(community.game.forceWildEncounter(wild % 12 === 0 ? 'Mewtwo' : wild % 3 === 0 ? 'Beldum' : 'Rattata'), 204)
      totals.wilds++
      await state(community, false, true)
    }
    const remaining = new Map()
    for (const community of communities) for (const player of community.players) {
      if ((player.index + wild) % participation === 0) remaining.set(player.id, { player, community })
    }
    for (let round = 0; round < maxThrows && remaining.size; round++) {
      now = encounterStart + round * 6000
      const submitted = new Map()
      for (const { player, community } of remaining.values()) {
        remaining.delete(player.id)
        if (player.index % 5 === 0) {
          const result = community.game.chat(player.id, '!catch normal')
          totals.chatThrows++
          if (result === 'caught' || result === 'duplicateReward') totals.captures++
          else if (result === 'escaped') submitted.set(player.id, { player, community, failed: true })
          continue
        }
        const id = nextId()
        const response = await call('/live/action?community=' + community.name + '&platform=twitch', {
          method: 'POST', headers: { ...auth(player), Accept: 'application/json' },
          body: new URLSearchParams({ id, action: 'catch', encounter: community.game.encounterId(), ball: 'normal' })
        })
        assert.equal((await response.json()).id, id)
        submitted.set(player.id, { player, community, id })
        totals.webThrows++
      }
      for (const community of communities) {
        let pending = [...submitted.values()].filter(entry => entry.community === community && entry.id).length
        while (pending > 0) {
          const { webActions } = await (await state(community, true)).json()
          assert.ok(webActions.length)
          const receipts = webActions.map(({ id, viewerId, command }) => {
            const result = community.game.chat(viewerId, command)
            const caught = result === 'caught' || result === 'duplicateReward'
            if (caught) totals.captures++
            else if (result === 'escaped') submitted.get(viewerId).failed = true
            return { id, viewerId, result: caught ? 'catchSuccess' : result }
          })
          community.progress.save(community.game.progress())
          const result = await (await post(community, '/api/web-game', { viewers: receipts.map(({ id, viewerId, result }) => ({
            id, result, viewer: community.progress.viewer(viewerId)
          })) })).json()
          assert.equal(result.received.length, receipts.length)
          community.progress.acknowledge(result.synced)
          pending -= receipts.length
        }
      }
      for (const entry of submitted.values()) {
        if (entry.id) assert.equal((await (await live(entry.community, entry.player, entry.id)).json()).pending, false)
        if (entry.failed) remaining.set(entry.player.id, entry)
      }
    }
    now = encounterStart + maxThrows * 6000 + 6000
    for (const community of communities) {
      const waiting = new Map()
      for (const player of community.players) {
        const offset = player.index % 48
        const buying = [offset, (offset + 16) % 48].includes(wild % 48)
        const spinning = (offset + 32) % 48 === wild % 48
        if (!buying && !spinning) continue
        const item = buying ? 'poke-ball' : 'lucky-ball'
        const id = nextId()
        const query = new URLSearchParams({ community: community.name, item, price: pricing[item], order: id })
        const submission = await (await call('/shop/buy?' + query, { method: 'POST',
          headers: { ...auth(player), Accept: 'application/json' } })).json()
        assert.match(submission.location, new RegExp('purchase=' + id))
        waiting.set(id, { player, item })
        const handshake = await worker.fetch(new Request(origin + '/shop/events?community=' + community.name, {
          headers: { ...auth(player), Upgrade: 'websocket' }
        }), { DB: D1, ENCOUNTER_EVENTS: events })
        totals.worker++
        assert.equal(handshake.status, 204)
        await call('/shop/status?community=' + community.name + '&purchase=' + id, { headers: auth(player) })
      }
      let outstanding = waiting.size
      while (outstanding) {
        const { orders } = await (await state(community, true)).json()
        assert.ok(orders.length)
        const receipts = orders.map(order => ({
          order, receipt: order.item === 'lucky-ball'
            ? community.game.fulfillLuckyBall(order) : { result: community.game.fulfillOrder(order) }
        }))
        community.progress.save(community.game.progress())
        const result = await (await post(community, '/api/shop', { viewers: receipts.map(({ order, receipt }) => ({
          id: order.id, ...receipt, viewer: community.progress.viewer(order.viewerId)
        })) })).json()
        assert.equal(result.received.length, orders.length)
        community.progress.acknowledge(result.synced)
        for (const { order, receipt } of receipts) {
          assert.equal(receipt.result, 'purchased')
          if (order.item === 'lucky-ball') totals.spins++
          else totals.buys++
        }
        outstanding -= orders.length
      }
      for (const [id, { player }] of waiting) {
        const receipt = await (await call('/shop/status?community=' + community.name + '&purchase=' + id, { headers: auth(player) })).json()
        assert.equal(receipt.pending, false)
      }
    }
    now = encounterStart + 5 * 60_000 + 11_000
    for (const community of communities) {
      await state(community, false, true)
      community.progress.save(community.game.progress(), { publishPassive: true })
      await syncProgress(community)
    }
  }
  assert.equal(totals.wilds, 34 * 48)
  assert.equal(totals.streamStatus, 34)
  assert.equal(totals.buys, 2 * playerCount)
  assert.equal(totals.spins, playerCount)
  console.log(JSON.stringify({ playerCount, participation, maxThrows, ...totals, estimatedD1Writes: totals.writes + totals.indexedWrites,
    with15PercentMargin: {
      worker: Math.ceil(totals.worker * 1.15), do: Math.ceil(totals.do * 1.15),
      estimatedD1Writes: Math.ceil((totals.writes + totals.indexedWrites) * 1.15)
    }
  }))
})

test('1,000 simultaneous viewers retry difficult and legendary catches', async t => {
  const { db, D1 } = await openTestDatabase(t)
  const origin = 'https://catch-load.test'
  const community = 'catch-load'
  const token = '1'.repeat(64)
  let now = Date.now()
  t.mock.method(Date, 'now', () => now)
  t.mock.method(console, 'info', () => {})
  const viewers = Array.from({ length: 1000 }, (_, index) => ({
    id: 'twitch:' + (index + 1), session: (index + 2000).toString(16).padStart(64, '0')
  }))
  const startBalls = { normal: 30, great: 0, ultra: 0, master: 0 }
  const starting = () => Object.fromEntries(viewers.map(({ id }) => [id, {
    displayName: id, collection: {}, balls: { ...startBalls }
  }]))
  const insertAccount = db.prepare('INSERT INTO accounts VALUES (?, 0)')
  const insertIdentity = db.prepare('INSERT INTO account_identities (viewer_id, account_id, login) VALUES (?, ?, ?)')
  const insertSession = db.prepare('INSERT INTO web_sessions (id, viewer_id, expires_at, login) VALUES (?, ?, ?, ?)')
  const setProgress = db.prepare('INSERT OR REPLACE INTO viewer_progress VALUES (?, ?, 1, ?, ?)')
  db.prepare('INSERT INTO devices (key_hash, community_id) VALUES (?, ?)')
    .run(createHash('sha256').update(token).digest('hex'), community)
  db.prepare('INSERT INTO community_stream_status (community_id, seen_at, platforms) VALUES (?, ?, ?)')
    .run(community, now, JSON.stringify([{ provider: 'twitch', login: community, live: true }]))
  db.exec('BEGIN')
  for (const { id, session } of viewers) {
    insertAccount.run(id)
    insertIdentity.run(id, id, id)
    insertSession.run(session, id, now + 600_000, id)
  }
  db.exec('COMMIT')

  const resultCounts = []
  const cases = [
    { name: 'Legacy without escalating odds', species: 'Beldum', speciesId: 374, rarity: 'rare', rounds: 30, guaranteed: false },
    { name: 'Ultra hard', species: 'Beldum', speciesId: 374, rarity: 'rare', rounds: 5, guaranteed: true },
    { name: 'Legendary', species: 'Mewtwo', speciesId: 150, rarity: 'legendary', rounds: 10, guaranteed: true }
  ]
  for (const { name, species, speciesId, rarity, rounds, guaranteed } of cases) {
    db.exec('DELETE FROM web_game_actions')
    now += 6_000
    const initial = starting()
    for (const { id } of viewers) setProgress.run(community, id, JSON.stringify(initial[id]), now)
    const game = guaranteed ? createGame({ now: () => now, random: () => .9999,
      catalog: [{ id: speciesId, name: species, legendary: rarity === 'legendary' }],
      progress: { viewers: initial } }) : null
    if (game) assert.equal(game.forceWildEncounter(species), 204)
    const encounter = game?.currentEncounter() ?? { id: now + ':1', catchUntil: now + 190_000 }
    const query = '?community=' + community + '&platform=twitch'
    const fetch = (path, options) => worker.fetch(new Request(origin + path, options), { DB: D1 })
    const requestApp = (receipts) => fetch(receipts ? '/api/web-game' : '/api/shop', {
      method: receipts ? 'POST' : 'GET',
      headers: { Authorization: 'Bearer ' + token, 'X-Web-Game': JSON.stringify({
        id: encounter.id, speciesId, rarity, catchUntil: encounter.catchUntil
      }) },
      ...(receipts ? { body: JSON.stringify({ viewers: receipts }) } : {})
    })
    assert.equal((await requestApp()).status, 200)
    if (!game) assert.ok(catchChance('normal', speciesId) < .9999)
    let enqueued = 0, caught = 0, legacyAt25
    const started = performance.now()
    for (let round = 1; round <= rounds; round++) {
      now += 5_001
      db.prepare('UPDATE community_stream_status SET seen_at = ? WHERE community_id = ?').run(now, community)
      const commands = viewers.map(({ id, session }) => ({ id, session, command: crypto.randomUUID() }))
      const submit = ({ command, session }) => fetch('/live/action' + query, {
        method: 'POST', headers: { Cookie: 'sc_session=' + session, Origin: origin, Accept: 'application/json' },
        body: new URLSearchParams({ id: command, action: 'catch', ball: 'normal', encounter: encounter.id })
      })
      const accepted = await Promise.all(commands.map(async command => {
        const response = await submit(command)
        assert.equal(response.status, 200)
        const body = await response.json()
        assert.equal(body.id, command.command, body.result)
        return body.id
      }))
      enqueued += accepted.length
      assert.equal((await (await submit(commands[0])).json()).id, commands[0].command)
      for (let remaining = viewers.length; remaining > 0;) {
        const response = await requestApp()
        assert.equal(response.status, 200)
        const { webActions } = await response.json()
        assert.ok(webActions.length > 0)
        const receipts = webActions.map(({ id, viewerId, command }) => {
          const actionResult = game ? game.chat(viewerId, command) : 'escaped'
          assert.equal(actionResult, guaranteed && round === rounds ? 'caught' : 'escaped')
          if (actionResult === 'caught') caught++
          return { id, result: actionResult === 'caught' ? 'catchSuccess' : 'escaped', viewer: {
            ...initial[viewerId], id: viewerId, revision: round + 1,
            balls: game ? game.ballInventory(viewerId) : { ...startBalls, normal: startBalls.normal - round }
          } }
        })
        const acknowledgement = await requestApp(receipts)
        assert.equal(acknowledgement.status, 200)
        assert.deepEqual((await acknowledgement.json()).received, receipts.map(receipt => receipt.id))
        remaining -= receipts.length
      }
      if (round === 25) legacyAt25 = enqueued
      const receipt = await fetch('/live/status' + query + '&game=' + commands[0].command,
        { headers: { Cookie: 'sc_session=' + commands[0].session } })
      const result = await receipt.json()
      assert.equal(result.result, guaranteed && round === rounds ? 'catchSuccess' : 'escaped')
      assert.equal(result.balls.normal, startBalls.normal - round)
      if (guaranteed && round === rounds) {
        now += 5_001
        const extra = await (await submit({ ...commands[0], command: crypto.randomUUID() })).json()
        assert.deepEqual([extra.id, extra.result], [null, 'alreadyCaught'])
        assert.equal((await (await submit(commands[0])).json()).id, commands[0].command)
      }
    }
    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM web_game_actions WHERE result IS NOT NULL').get().count, enqueued)
    assert.equal(caught, guaranteed ? viewers.length : 0)
    const inventory = db.prepare("SELECT COUNT(*) AS count FROM viewer_public_progress WHERE json_extract(payload, '$.balls.normal') = ?")
      .get(startBalls.normal - rounds)
    assert.equal(inventory.count, viewers.length)
    const dex = db.prepare('SELECT COUNT(*) AS count FROM viewer_public_progress WHERE json_type(payload, ?) IS NOT NULL')
      .get('$.collection.' + species)
    assert.equal(dex.count, caught)
    resultCounts.push({ name, enqueued, legacyAt25, caught, elapsedLocalMs: Math.round(performance.now() - started) })
  }
  console.log(JSON.stringify(resultCounts))
})
