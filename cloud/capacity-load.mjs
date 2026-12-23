import assert from 'node:assert/strict'
import { AsyncLocalStorage } from 'node:async_hooks'
import { readdir, readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { createHash } from 'node:crypto'
import worker, { EncounterEvents } from './worker.js'
import { createGame } from '../desktop/game.js'
import { heldItems } from '../ui/held-items.js'
import { megaRecipes } from '../ui/megas.js'

// Run locally with SC_MINIFLARE_ENTRY pointing to the Miniflare module bundled with Wrangler.
const compareShop=process.env.SC_CAPACITY_COMPARE_SHOP==='1'
const mixed=process.env.SC_CAPACITY_MIXED==='1'
const gymBench=mixed||process.env.SC_GYM_COST==='1'
const entry = process.env.SC_MINIFLARE_ENTRY
const native = process.env.SC_CAPACITY_SQLITE === '1' && process.env.SC_CAPACITY_BURST === '1'
if (!native && !entry) throw new Error('Set SC_MINIFLARE_ENTRY to the local Miniflare module')
const { Miniflare, convertV4MiniflareOptions } = native ? {} : await import(pathToFileURL(entry).href)
const large = process.env.SC_CAPACITY_BURST==='1'
const adapter = native ? await import("../lab/sqlite-burst.mjs") : large ? await import('../lab/miniflare-d1.mjs') : null
const runtime = native ? null : new Miniflare(convertV4MiniflareOptions({ workers: [{
  name: 'capacity', modules: true, script: adapter?.fixture ?? 'export default { fetch() { return new Response("capacity fixture") } }',
  compatibilityDate: '2026-11-21', d1Databases: { DB: 'capacity-fixture' }
}] }))
const playerCount = Number(process.env.SC_CAPACITY_PLAYERS ?? 1000)
const communityCount = Number(process.env.SC_CAPACITY_COMMUNITIES ?? 34)
const compactCatchQueue = process.env.SC_CAPACITY_LEGACY_CATCH !== '1'
assert.ok(Number.isInteger(playerCount) && playerCount >= 1 && playerCount <= (large ? 5000 : 1000))
assert.ok(Number.isInteger(communityCount) && communityCount >= 1 && communityCount <= playerCount)
const costs = {}
const phases = {}
const scope = new AsyncLocalStorage()
const devices = []
const users = []
const base = 'https://capacity.test'
const originalClock = Date.now
let now = Date.now()
let deadline = now + 120_000
let encounterId = '100:1'
let originalInfo = console.info
let originalWarn = console.warn
const measures = () => ({ worker: 0, read: 0, written: 0, sql: 0, d1Calls: 0, do: 0 })

async function mapConcurrent(items, action, concurrency = 32) {
  let next = 0
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (next < items.length) await action(items[next++])
  }))
}

function collect(result) {
  const meta = result?.meta
  const current = scope.getStore()
  if (meta && current) {
    if (native) {
      for (const counter of current) {
        counter.read = counter.written = null
        counter.sql++
      }
      return result
    }
    assert.ok(Number.isFinite(meta.rows_read) && Number.isFinite(meta.rows_written))
    for (const counter of current) {
      counter.read += meta.rows_read
      counter.written += meta.rows_written
      counter.sql++
    }
  }
  return result
}

function countD1Call() {
  for (const counter of scope.getStore() ?? []) counter.d1Calls++
}

try {
  const db = adapter?.bridge(runtime) ?? await runtime.getD1Database('DB')
  const migrations = new URL('./migrations/', import.meta.url)
  for (const file of (await readdir(migrations)).filter(name => name.endsWith('.sql')).sort()) {
    if (file === '0043_shop_single_pending_index.sql' && process.env.SC_CAPACITY_BASELINE_SHOP === '1') continue
    if (file === '0044_compact_web_game_actions.sql' && !compactCatchQueue) continue
    if (file === '0045_compact_shop_orders.sql' && process.env.SC_CAPACITY_LEGACY_SHOP === '1') continue
    const sql = await readFile(new URL(file, migrations), 'utf8')
    const statements = ['0041_identity_link_revision.sql','0047_shop_dispatch.sql'].includes(file) ? sql.split(/\r?\n/) : sql.split(';')
    for (const statement of statements.filter(value => value.trim())) await db.prepare(statement).run()
  }
  const measuredDb = {
    prepare(sql) {
      function wrap(statement) {
        return {
          statement, bind: (...args) => wrap(statement.bind(...args)),
          all: async () => { countD1Call(); return collect(await statement.all()) },
          run: async () => { countD1Call(); return collect(await statement.run()) },
          first: async () => { countD1Call(); return collect(await statement.all()).results[0] ?? null }
        }
      }
      return wrap(db.prepare(sql))
    },
    async batch(statements) {
      countD1Call()
      return (await db.batch(statements.map(({ statement }) => statement))).map(collect)
    }
  }
  // Count outbound DO invocations separately. Real WebSocket behavior is tested with Wrangler.
  const DO = {
    idFromName: name => name,
    get: name => DO.getByName(name),
    getByName() {
      return { async fetch(url, options) {
        const current = scope.getStore()
        for (const counter of current ?? []) counter.do++
        const headers = new Headers(options?.headers)
        if (headers.has('X-Initial-State')) {
          let frame
          const channel = new EncounterEvents({}, { DB: measuredDb, ENCOUNTER_EVENTS: DO, SC_BATCH_DISPATCH: process.env.SC_BATCH_DISPATCH })
          await channel.initialState(headers, {send: data => { frame = JSON.parse(data) }})
          assert.equal(frame.type, 'initial-state')
          return Response.json(frame.state)
        }
        return String(url).endsWith('/presence') ? Response.json({ active: true }) : new Response(null, { status: 204, headers: { 'X-Delivered-Batch': '1' } })
      } }
    }
  }
  function call(kind, path, options, label) {
    const total = costs[kind] ??= measures()
    const endpoints = phases[kind] ??= {}
    const phase = endpoints[label ?? (options?.method ?? 'GET') + ' ' + path.split('?')[0]] ??= measures()
    total.worker++
    phase.worker++
    return scope.run([total, phase], () => worker.fetch(new Request(base + path, options), {
      DB: measuredDb, ENCOUNTER_EVENTS: DO, SC_TRAINER_DEV:gymBench?'1':undefined, SC_BATCH_DISPATCH: process.env.SC_BATCH_DISPATCH, SC_PASSIVE_PROGRESS: large && process.env.SC_CAPACITY_LEGACY_RECEIPTS === '1' ? '0' : '1'
    }))
  }
  function deviceRequest(kind, device, path, options = {}) {
    return call(kind, path, {
      ...options, headers: { Authorization: 'Bearer ' + device.token, ...options.headers }
    })
  }
  function appState(kind, device, encounter, publish) {
    return deviceRequest(kind, device, '/api/shop', { headers: {
      'X-Shop-Presence': '1', 'X-Shop-Prices': '{"poke-ball":100,"poke-egg":200,"lucky-ball":7500,"mega-bracelet":100000}', 'X-Shop-Quantity': '3',
      'X-Lucky-Ball-Skin': 'classic',
      'X-Web-Game': JSON.stringify(encounter ? { id: encounterId, speciesId: 19, catchUntil: deadline } : {}),
      ...(publish ? { 'X-Encounter-Changed': '1', 'X-Shop-Maintenance': '1' } : {})
    } })
  }
  function post(device, kind, path, viewers) {
    return deviceRequest(kind, device, path, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ viewers })
    })
  }
  function postPassive(device, kind, passive) {
    return deviceRequest(kind, device, '/api/sync', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ passive })
    })
  }
  const balls = { normal: 5, great: 0, ultra: 0, master: 0 }
  const initial = { collection: {}, balls, pokeDollars: 30000 }
  const seed = []
  for (let index = 0; index < communityCount; index++) {
    const id = 'stream-' + index
    const token = (index + 1).toString(16).padStart(64, '0')
    const device = { id, token, users: [] }
    devices.push(device)
    seed.push(db.prepare('INSERT INTO devices (key_hash, community_id) VALUES (?, ?)').bind(createHash('sha256').update(token).digest('hex'), id))
  }
  for (let index = 0; index < playerCount; index++) {
    const device = devices[mixed ? Math.floor(index/25) : index % communityCount]
    const viewer = 'twitch:' + (10001 + index), account = 'account-' + index
    const session = (90000 + index).toString(16).padStart(64, '0')
    const user = { device, viewer, account, cookie: 'sc_session=' + session, order: crypto.randomUUID(), action: crypto.randomUUID() }
    users.push(user)
    device.users.push(user)
    seed.push(
      db.prepare('INSERT INTO accounts (id, created_at) VALUES (?, 0)').bind(account),
      db.prepare('INSERT INTO account_identities (viewer_id, account_id, login) VALUES (?, ?, ?)').bind(viewer, account, 'viewer' + index),
      db.prepare('INSERT INTO web_sessions (id, viewer_id, expires_at, login) VALUES (?, ?, ?, ?)').bind(session, viewer, now + 86400000, 'viewer' + index),
      db.prepare('INSERT INTO viewer_progress VALUES (?, ?, ?, ?, ?)').bind(device.id, viewer, 1, JSON.stringify(initial), now)
    )
  }
  for (let i = 0; i < seed.length; i += 60) await db.batch(seed.slice(i, i + 60))
  if(large)console.error('seed',playerCount,communityCount)
  Date.now = () => now
  console.info = () => {}
  console.warn = () => {}
  const started = performance.now()
  const ok = async promise => { const r = await promise; assert.equal(r.status, 200, r.ok ? undefined : await r.text()); return r }
  async function maintenance(device, kind = 'maintenance') {
    const response = await deviceRequest(kind, device, '/api/stream-status', {
      method: 'POST', headers: { 'X-App-Maintenance': '1', 'Content-Type': 'application/json',
        ...(device.revision === undefined ? {} : { 'X-Identity-Version': String(device.revision) }) },
      body: JSON.stringify({ viewers: [{ provider: 'twitch', login: device.id, live: true, thumbnail: '' }] })
    })
    if (response.ok) device.revision = (await response.clone().json()).identityRevision
    return response
  }
  await mapConcurrent(devices, async device => { await ok(maintenance(device, 'startup')); await ok(appState('startup', device, true, true)) })
  now += 30_000
  await mapConcurrent(devices, async device => { await ok(maintenance(device)) })
  const liveQuery = user => '?community=' + user.device.id + '&platform=twitch'
  const cookies = user => ({ Cookie: user.cookie, Origin: base })
  const websocket = user => ({ headers: { ...cookies(user), Upgrade: 'websocket' } })
  async function captureBatch(devices, users=devices.flatMap(d=>d.users)){
    await mapConcurrent(users, async user => {
      const response = await ok(call('catch', '/live/action' + liveQuery(user), {
        method: 'POST', headers: { ...cookies(user), Accept: 'application/json' },
        body: new URLSearchParams({ id: user.action, action: 'catch', encounter: '100:1', ball: 'normal' })
      }))
      assert.equal((await response.json()).id, user.action)
    }, native ? playerCount : 32)
    await mapConcurrent(devices, async device => {
      let remaining = device.users.length
      while (remaining) {
        const { webActions } = await (await ok(appState('catch', device, true, false))).json()
        assert.ok(webActions.length > 0)
        await ok(post(device, 'catch', '/api/web-game', webActions.map(({ id, viewerId }) => ({
          id, result: 'catchSuccess', viewer: { ...initial, id: viewerId, revision: 2, displayName: 'Viewer',
            collection: { Rattata: 0 }, balls: { ...balls, normal: 4 } }
        }))))
        remaining -= webActions.length
      }
    })
    await mapConcurrent(users, async user => {
      const r = await ok(call('catch', '/live/status' + liveQuery(user) + '&game=' + user.action, { headers: cookies(user) }))
      const result = await r.json()
      assert.equal(result.result, 'catchSuccess')
      assert.equal(result.balls.normal, 4)
      assert.equal(result.cooldown, 5000)
    })
  }
  async function purchaseBatch(devices, users=devices.flatMap(d=>d.users), legacy=false){
    const start=performance.now(), cpu=process.cpuUsage()
    const before={...costs.purchase}
    await mapConcurrent(users, async user => {
      const r = await ok(call('purchase', '/shop/buy?' + new URLSearchParams({
        community: user.device.id, item: 'poke-ball', price: '100', order: user.order
      }), { method: 'POST', headers: { ...cookies(user), Accept: 'application/json' } }))
      assert.match((await r.json()).location, new RegExp('purchase=' + user.order))
      const query='?community='+user.device.id+'&purchase='+user.order
      if(legacy)assert.equal((await call('purchase','/shop/events?community='+user.device.id,websocket(user))).status,204)
      const pending=await ok(legacy ? call('purchase','/shop/status'+query,{headers:cookies(user)}) :
        call('purchase','/shop/events'+query+'&initial=1',websocket(user)))
      assert.equal((await pending.json()).pending, true)
    }, native ? playerCount : 32)
    const queued=performance.now()
    await mapConcurrent(devices, async device => {
      let remaining = device.users.length
      while (remaining) {
        const { orders } = await (await ok(appState('purchase', device, true, false))).json()
        assert.ok(orders.length > 0)
        await ok(post(device, 'purchase', '/api/shop', orders.map(({ id, viewerId }) => ({
          id, result: 'purchased', viewer: { ...initial, id: viewerId, revision: 3, displayName: 'Viewer',
            collection: { Rattata: 0 }, pokeDollars: 29900 }
        }))))
        remaining -= orders.length
      }
    })
    const delivered=performance.now()
    await mapConcurrent(users, async user => {
      const r = await ok(call('purchase', '/shop/status?community=' + user.device.id + '&purchase=' + user.order, { headers: cookies(user) }, 'read completed receipt'))
      const result = await r.json()
      if (large) assert.equal(result.balls.normal, 5)
      assert.equal(result.balance, 29900)
      assert.equal(result.pending, false)
    })
    if(compareShop || large){
      const end=performance.now(), used=process.cpuUsage(cpu)
      const total={queue:Math.round(queued-start),delivery:Math.round(delivered-queued),receipt:Math.round(end-delivered),ms:Math.round(end-start),nodeCPU:Math.round((used.user+used.system)/1000)}
      for(const key of ['worker','read','written','d1Calls'])total[key]=costs.purchase[key]-(before[key]??0)
      return total
    }
  }
  if(compareShop){
    const samples={http:[],socket:[]}
    const order=['http','socket','socket','http','socket','http','http','socket']
    assert.equal(devices.length,order.length*5)
    for(const [i,kind] of order.entries()){
      const group=devices.slice(i*5,i*5+5)
      const cohort=users.filter(u=>group.includes(u.device))
      assert.equal(cohort.length,500)
      await captureBatch(group,cohort)
      now+=11000
      samples[kind].push(await purchaseBatch(group,cohort,kind==='http'))
    }
    const summary=await db.prepare("SELECT count(*) AS n FROM viewer_public_progress WHERE revision=3 AND json_extract(payload,'$.pokeDollars')=29900 AND json_extract(payload,'$.balls.normal')=5").first()
    assert.equal(summary.n,playerCount)
    for(const [kind,rows] of Object.entries(samples)){
      const total={}
      for(const key of Object.keys(rows[0]))total[key]=rows.reduce((sum,row)=>sum+row[key],0)
      console.log(JSON.stringify({kind,total,recovery:rows.map(r=>r.ms),rows}))
    }
  }else if(mixed){
    assert.equal(playerCount,25*communityCount)
    const {gymCost}=await import('../lab/gym-cost.mjs')
    const gyms=devices.slice(0,10), catches=devices.slice(10,30), shops=devices.slice(30)
    await Promise.all([
      mapConcurrent(gyms,device=>gymCost({users:device.users.slice(0,2),db,deviceRequest,liveQuery,cookies,websocket,call,ok,post,costs,phases,mixed:true}),4),
      captureBatch(catches), purchaseBatch(shops)
    ])
    console.log(JSON.stringify({kind:'mixed',total:{gyms:gyms.length*2,bosses:gyms.length,captures:catches.length*25,purchases:shops.length*25},recovery:costs.reconnect,costs}))
  }else if(gymBench){
    assert.ok(!native&&users.length===2&&devices.length===1)
    const {gymCost}=await import('../lab/gym-cost.mjs')
    await gymCost({users,db,deviceRequest,liveQuery,cookies,websocket,call,ok,post,costs,phases})
  }else{
  await mapConcurrent(users, async user => {
    await ok(call('openLive', '/?tab=live&community=' + user.device.id + '&platform=twitch', { headers: cookies(user) }))
    const snapshot = await ok(call('openLive', '/live/events' + liveQuery(user) + '&initial=1', websocket(user)))
    const state = await snapshot.json()
    assert.equal(state.balls.normal, 5)
    assert.equal(state.encounter, encounterId)
  })
  if(large)console.error('opened')
  const catchStart = performance.now()
  await captureBatch(devices,users)
  if(large)console.error("caught")
  const catchLocalMs = Math.round(performance.now() - catchStart)
  // Current portal unlocks locally. Keep the historical comparison outside burst mode.
  now += 5_000
  if (!large) await mapConcurrent(users, async user => {
    const status = await (await ok(call('catchCooldownRefresh', '/live/status' + liveQuery(user), { headers: cookies(user) }))).json()
    assert.equal(status.cooldown, 0)
  })
  now += 6_000
  const buyStart = performance.now()
  const purchaseTiming=await purchaseBatch(devices,users)
  const purchaseLocalMs = Math.round(performance.now() - buyStart)
  if(large){
    const summary=await db.prepare("SELECT count(*) AS n,count(distinct community_id) AS c FROM viewer_public_progress WHERE revision=3 AND json_extract(payload,'$.pokeDollars')=29900 AND json_extract(payload,'$.balls.normal')=5").first()
    assert.equal(summary.n,playerCount)
    assert.equal(summary.c,communityCount)
    console.log(JSON.stringify({engine: native ? "sqlite" : "miniflare",playerCount,communityCount,catchLocalMs,purchaseLocalMs,purchaseTiming,costs,phases,summary},null,2))
  }else{
  now += 120_000
  await mapConcurrent(devices, async device => {
    await ok(maintenance(device))
    await ok(appState('encounter', device, false, true))
    deadline = now + 120_000
    await ok(appState('encounter', device, true, true))
  })
  const orderedDevices = devices.map((device, index) => ({
    device, offset: Math.floor(600_000 * index / devices.length)
  }))
  const windowStarted = now
  for (const [round, kind] of ['passive', 'passiveSteady'].entries()) {
    for (const { device, offset } of orderedDevices) {
      now = windowStarted + 600_000 * round + offset
      for (let i = 0; i < device.users.length; i += 100) {
        const batch = device.users.slice(i, i + 100).map(({ viewer }, index) => ({
          id: viewer, generation: 0, revision: 4 + round,
          fields: { pokeDollars: 32900 + round * 2000, ...(index === 0 && round === 0 ? { rareCandies: 1 } : {}) }
        }))
        const result = await (await ok(postPassive(device, kind, batch))).json()
        assert.deepEqual(result.received, batch.map(({ id, revision }) => ({ id, revision })))
        if (round === 1 && i === 0) {
          const retry = await (await ok(postPassive(device, 'passiveRetry', batch))).json()
          assert.deepEqual(retry.received, result.received)
        }
      }
    }
  }
  await mapConcurrent(devices, async ({ users: [user] }) => {
    const r = await ok(call('verifyBalance', '/shop/status?community=' + user.device.id + '&purchase=' + user.order, { headers: cookies(user) }))
    assert.equal((await r.json()).balance, 34900)
  })
  const verified = await db.prepare(`SELECT COUNT(*) AS count FROM viewer_progress p
    JOIN viewer_public_progress v USING (community_id, viewer_id)
    WHERE p.revision IN (1,2,3) AND v.revision = 5 AND json_extract(v.payload, '$.collection.Rattata') = 0 AND json_extract(v.payload, '$.pokeDollars') = 34900`).first()
  assert.equal(verified.count, playerCount)
  // Sample isolated events to put an upper bound on progress outside synchronized reward windows.
  await mapConcurrent(devices, async ({ users: [user] }) => {
    const level = { id: user.viewer, generation: 0, revision: 6, fields: { collection: { Rattata: 120 } } }
    const levelResult = await (await ok(postPassive(user.device, 'levelUp', [level]))).json()
    assert.deepEqual(levelResult.received, [{ id: user.viewer, revision: 6 }])
    await ok(post(user.device, 'heldItem', '/api/sync', [{
      ...initial, id: user.viewer, revision: 7, displayName: 'Viewer', collection: { Rattata: 120 },
      pokeDollars: 34900, heldItems: ['leftovers'],
      megaBracelet: true, materials: { 'raw-mega-stone': 1, 'gem-fairy': 1, 'gem-psychic': 1 }
    }]))
  })
  const shopCases = [
    { kind: 'buyEggPack', item: 'poke-egg', price: 200, quantity: 5 },
    { kind: 'spinLuckyBall', item: 'lucky-ball', price: 7500, quantity: 1 },
    { kind: 'craftMegaStone', item: 'mega-stone-282', price: 0, quantity: 1 },
    { kind: 'declinedOrder', item: 'poke-ball', price: 100, quantity: 1 }
  ]
  for (const { kind, item, price, quantity } of shopCases) {
    await mapConcurrent(devices, async device => {
      const user = device.users[0]
      const order = crypto.randomUUID()
      const buy = () => call(kind, '/shop/buy?' + new URLSearchParams({
        community: device.id, item, price, order
      }), { method: 'POST', headers: { ...cookies(user), Accept: 'application/json' }, body: new URLSearchParams({ quantity }) })
      const status = (activity = kind) => call(activity, '/shop/status?community=' + device.id + '&purchase=' + order,
        { headers: cookies(user) })
      const queued = await (await ok(buy())).json()
      assert.match(queued.location, new RegExp('purchase=' + order))
      assert.equal((await call(kind, '/shop/events?community=' + device.id, websocket(user))).status, 204)
      assert.equal((await (await ok(status())).json()).pending, true)
      const orders = (await (await ok(appState(kind, device, true, false))).json()).orders
      assert.deepEqual(orders.map(order => order.id), [order])
      const current = await db.prepare('SELECT revision, payload FROM viewer_public_progress WHERE community_id = ? AND viewer_id = ?')
        .bind(device.id, user.viewer).first()
      const viewer = { ...JSON.parse(current.payload), id: user.viewer, revision: current.revision + 1 }
      viewer.pokeDollars -= price * quantity
      const receipt = { id: order, result: 'purchased', viewer }
      if (kind === 'buyEggPack') {
        viewer.collection.Caterpie = 0
        receipt.hatch = Array.from({ length: quantity }, (_, index) => ({
          id: 10, name: 'Caterpie', rarity: 'common', duplicate: index !== 0, xp: index ? 120 : 0, rules: 3
        }))
      } else if (kind === 'spinLuckyBall') {
        viewer.luckyBall = { credits: 0, misses: 1, eggs: {} }
        receipt.spins = [{ index: 1 }]
        receipt.credits = 0
      } else if (kind === 'craftMegaStone') {
        viewer.materials = {}
        viewer.heldItems.push(item)
      } else {
        receipt.result = 'funds'
        delete receipt.viewer
      }
      assert.deepEqual((await (await ok(post(device, kind, '/api/shop', [receipt]))).json()).received, [order])
      const completed = await (await ok(status())).json()
      assert.equal(completed.pending, false)
      if (kind === 'buyEggPack') assert.equal(completed.hatch.length, quantity)
      if (kind === 'craftMegaStone') assert.ok(completed.heldItems.includes(item))
      if (kind === 'spinLuckyBall') {
        assert.deepEqual(completed.luckyBall, { spins: receipt.spins, credits: 0 })
        assert.deepEqual((await (await ok(status('readSavedReceipt'))).json()).luckyBall, completed.luckyBall)
        assert.deepEqual((await (await ok(post(device, 'duplicateReceipt', '/api/shop',
          [{ ...receipt, viewer: { ...viewer, revision: viewer.revision + 10 } }]))).json()).received, [order])
        const stored = await db.prepare('SELECT revision FROM viewer_public_progress WHERE community_id = ? AND viewer_id = ?')
          .bind(device.id, user.viewer).first()
        assert.equal(stored.revision, viewer.revision)
      }
    })
  }
  now += 3_600_001
  encounterId = '100:2'
  deadline = now + 120_000
  const recycled = new Map(users.map(user => [user, crypto.randomUUID()]))
  for (const device of devices) await ok(appState('reuseSetup', device, true, true))
  await mapConcurrent(users, async user => {
    const response = await ok(call('reuseEnqueue', '/live/action' + liveQuery(user), {
      method: 'POST', headers: { ...cookies(user), Accept: 'application/json' },
      body: new URLSearchParams({ id: recycled.get(user), action: 'catch', encounter: encounterId, ball: 'normal' })
    }))
    assert.equal((await response.json()).id, recycled.get(user))
  })
  assert.equal((await db.prepare('SELECT COUNT(*) AS count FROM web_game_actions').first()).count, playerCount)
  for (const device of devices) {
    for (let remaining = device.users.length; remaining > 0;) {
      const { webActions } = await (await ok(appState('reuseFinish', device, true, false))).json()
      assert.ok(webActions.length)
      await ok(post(device, 'reuseFinish', '/api/web-game', webActions.map(({ id }) => ({ id, result: 'escaped' }))))
      remaining -= webActions.length
    }
  }
  now += 6_000
  await mapConcurrent(devices, async device => {
    const user = device.users[0]
    const query = '?community=' + device.id
    const options = { headers: cookies(user) }
    await ok(appState('sampleSetup', device, true, true))
    await ok(call('openShop', '/' + query + '&tab=shop', options))
    await ok(call('openDex', '/' + query + '&tab=dex', options))
    const order = await (await ok(call('retryPurchase', '/shop/buy?' + new URLSearchParams({
      community: device.id, item: 'poke-ball', price: '100', order: user.order
    }), { ...options, method: 'POST', headers: { ...options.headers, Accept: 'application/json' } }))).json()
    assert.match(order.location, new RegExp('purchase=' + user.order))
    const summon = crypto.randomUUID()
    const submitted = await (await ok(call('summonWeb', '/live/action' + liveQuery(user), {
      method: 'POST', headers: { ...cookies(user), Accept: 'application/json' },
      body: new URLSearchParams({ id: summon, action: 'summon', pokemon: 'Rattata' })
    }))).json()
    assert.equal(submitted.id, summon)
    const { webActions } = await (await ok(appState('summonWeb', device, true, false))).json()
    assert.deepEqual(webActions.map(action => action.id), [summon])
    await ok(post(device, 'summonWeb', '/api/web-game', [{ id: summon, result: 'summoned' }]))
    const received = await (await ok(call('summonWeb', '/live/status' + liveQuery(user) + '&game=' + summon, options))).json()
    assert.equal(received.result, 'summoned')
    const current = await db.prepare('SELECT revision, payload FROM viewer_public_progress WHERE community_id = ? AND viewer_id = ?')
      .bind(device.id, user.viewer).first()
    const viewer = JSON.parse(current.payload)
    viewer.collection.Weedle = 0
    viewer.balls.normal--
    const revision = current.revision + 1
    const synced = await (await ok(post(device, 'chatCatch', '/api/sync', [{ ...viewer, id: user.viewer, revision }]))).json()
    assert.deepEqual(synced.received, [{ id: user.viewer, revision }])
  })
  for (const kind of ['escaped', 'noBalls', 'expiredBeforeQueue', 'expiredAfterQueue']) {
    now += 6_000
    await mapConcurrent(devices, async device => {
      const user = device.users[0]
      const current = await db.prepare('SELECT revision, payload FROM viewer_public_progress WHERE community_id = ? AND viewer_id = ?')
        .bind(device.id, user.viewer).first()
      const id = crypto.randomUUID()
      const ball = kind === 'noBalls' ? 'ultra' : 'normal'
      const request = (probe = kind) => call(probe, '/live/action' + liveQuery(user), {
        method: 'POST', headers: { ...cookies(user), Accept: 'application/json' },
        body: new URLSearchParams({
          id, action: 'catch', encounter: kind === 'expiredBeforeQueue' ? 'expired:1' : encounterId, ball
        })
      })
      const queued = await (await ok(request())).json()
      if (kind === 'expiredBeforeQueue') {
        assert.equal(queued.id, null)
        assert.equal(queued.result, 'expired')
        return
      }
      assert.equal(queued.id, id)
      if (kind === 'escaped') assert.equal((await (await ok(request('duplicateCatch'))).json()).id, id)
      const { webActions } = await (await ok(appState(kind, device, true, false))).json()
      assert.deepEqual(webActions.map(action => action.id), [id])
      const starting = JSON.parse(current.payload)
      const startingBalls = starting.balls[ball]
      const receipt = { id, result: 'expired', viewer: { ...starting, id: user.viewer, revision: current.revision } }
      if (kind !== 'expiredAfterQueue') {
        const game = createGame({ now: () => now, random: () => .999,
          catalog: [{ id: 19, name: 'Rattata' }], progress: { viewers: { [user.viewer]: starting } } })
        assert.equal(game.forceWildEncounter('Rattata'), 204)
        const result = game.chat(user.viewer, '!catch ' + ball)
        assert.equal(result, kind)
        game.recordAction(user.viewer, { platform: 'twitch', action: '!catch ' + ball, result })
        const { balls, log } = game.progress().viewers[user.viewer]
        assert.equal(balls[ball], startingBalls - Number(kind === 'escaped'))
        receipt.result = result
        receipt.viewer = { ...receipt.viewer, balls, log, revision: current.revision + 1 }
      }
      await ok(post(device, kind, '/api/web-game', [receipt]))
      const result = await (await ok(call(kind, '/live/status' + liveQuery(user) + '&game=' + id,
        { headers: cookies(user) }))).json()
      assert.equal(result.result, receipt.result)
      assert.equal(result.balls[ball], receipt.viewer.balls[ball])
    })
  }
  assert.equal(costs.passive.written, costs.passive.worker)
  assert.equal(costs.passiveSteady.written, costs.passiveSteady.worker)
  assert.equal(costs.passiveRetry.written, 0)
  assert.equal(costs.duplicateReceipt.written, 0)
  assert.equal(costs.readSavedReceipt.written, 0)
  assert.equal(costs.retryPurchase.written, 0)
  assert.equal(costs.expiredBeforeQueue.written, 0)
  assert.equal(costs.duplicateCatch.written, 0)
  assert.equal(costs.catchCooldownRefresh.written, 0)
  if (compactCatchQueue) assert.equal(costs.reuseEnqueue.written, 3 * playerCount)
  for (const device of devices) {
    for (let index = 0; index < device.users.length; index += 100) {
      const viewers = device.users.slice(index, index + 100)
      const batch = await Promise.all(viewers.map(async ({ viewer: id }) => {
        const { revision } = await db.prepare('SELECT revision FROM viewer_public_progress WHERE community_id = ? AND viewer_id = ?')
          .bind(device.id, id).first()
        return { id, generation: 0, revision: revision + 1, fields: { metrics: { wins: 3, losses: 5, summonMinutes: 17 } } }
      }))
      const expected = batch.map(({ id, revision }) => ({ id, revision }))
      assert.deepEqual((await (await ok(postPassive(device, 'summary', batch))).json()).received, expected)
      assert.deepEqual((await (await ok(postPassive(device, 'summaryRetry', batch))).json()).received, expected)
    }
  }
  assert.equal(costs.summary.written, costs.summary.worker)
  assert.equal(costs.summaryRetry.written, 0)
  function project(hours, catchesPerPlayer, purchasesPerPlayer, levelsPerPlayer = 0, itemsPerPlayer = 0, {
    wilds = hours * 6, rewardMinutes = 10, maintenance = true, localCooldown = false
  } = {}) {
    const factors = { startup: 1, maintenance: maintenance ? hours * 60 : 0, encounter: wilds,
      openLive: 1.2, catch: catchesPerPlayer,
      catchCooldownRefresh: localCooldown ? 0 : catchesPerPlayer,
      purchase: purchasesPerPlayer, passiveSteady: hours * 60 / rewardMinutes,
      levelUp: levelsPerPlayer * playerCount / communityCount, heldItem: itemsPerPlayer * playerCount / communityCount }
    return Object.fromEntries(['worker', 'read', 'written', 'do'].map(metric => [metric, Math.ceil(
      Object.entries(factors).reduce((sum, [kind, factor]) => sum + costs[kind][metric] * factor, 0) * 1.15
    )]))
  }
  const expedition = [3, 4.5, 6].map(minutes => {
    // The first wild waits for the configured interval. Later ones also respect
    // the standard three-minute encounter and ten-second catch grace period.
    const wilds = 1 + Math.floor((480 - minutes) / Math.max(minutes, 3 + 10 / 60))
    const settings = { wilds, rewardMinutes: 15 }
    const zero = project(8, 0, 2, 10, 1, settings)
    const maxAttemptsTotal = Object.fromEntries(['worker', 'written', 'do'].map(metric => [metric, Math.max(0,
      Math.floor((100_000 - zero[metric]) /
        (1.15 * (costs.catch[metric] + costs.catchCooldownRefresh[metric]) / playerCount)))]))
    return {
      minutes, wilds, maxAttemptsTotal,
      atFivePercentParticipation: project(8, wilds * .05, 2, 10, 1, settings),
      atTenPercentParticipation: project(8, wilds * .10, 2, 10, 1, settings),
      atTenPercentWithLocalCooldown: project(8, wilds * .10, 2, 10, 1, { ...settings, localCooldown: true }),
      atFullParticipation: project(8, wilds, 2, 10, 1, settings),
      eightAttemptsFourPurchases: project(8, 8, 4, 0, 0, settings),
      eightAttemptsFourPurchasesWithoutMaintenance: project(8, 8, 4, 0, 0, { ...settings, maintenance: false })
    }
  })
  const dropPool = Object.keys(heldItems).filter(item => !Object.hasOwn(megaRecipes, item)).length
  const expectedHeldItems = chance => dropPool * (1 - (1 - chance / dropPool) ** 480)
  assert.equal(costs.maintenance.written, 0, 'Unchanged heartbeats should not write D1 rows')
  console.log(JSON.stringify({
    sparseDispatchWorkerBound: Math.ceil(project(8, 4, 2).worker + 1.15 * (4 * (4 * playerCount - costs.catch.worker) + 2 * (6 * playerCount - costs.purchase.worker))),
    projections: {
      eightHoursFourCatchesTwoPurchases: project(8, 4, 2),
      eightHoursFourCatchesTwoPurchasesTenLevelsOneItem: project(8, 4, 2, 10, 1),
      eightHoursEightCatchesFourPurchases: project(8, 8, 4),
      twentyFourHoursFourCatchesTwoPurchases: project(24, 4, 2)
    },
    expedition, compactCatchQueue, dropPool,
    expectedNewHeldItemsInEightHours: { regular: expectedHeldItems(.002), pickup: expectedHeldItems(.052) },
    players: playerCount, communities: communityCount, elapsedLocalMs: Math.round(performance.now() - started),
    catchLocalMs, purchaseLocalMs, costs, phases
  }, null, 2))
  }
  }
} finally {
  Date.now = originalClock
  console.info = originalInfo
  console.warn = originalWarn
  await runtime?.dispose()
}
