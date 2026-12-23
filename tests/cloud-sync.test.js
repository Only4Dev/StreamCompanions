import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtempSync, rmdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { setTimeout as wait } from 'node:timers/promises'
import { openProgress } from '../desktop/progress.js'
import { startCloudSync } from '../desktop/cloud-sync.js'

test('a community backup preserves the live profile and unsent revisions', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'stream-backup-'))
  const source = openProgress(join(folder, 'source.sqlite'))
  const file = join(folder, 'community.sqlite')
  const state = { viewers: { 'twitch:1': { collection: { Weedle: 120 }, balls: { normal: 5 }, pokeDollars: 200 } },
    shopReceipts: { 'web:test': 'escaped' }, duelStreak: { id: 'twitch:1', count: 3 } }
  try {
    source.save(state)
    await source.backup(file)
    const restored = openProgress(file)
    try {
      assert.deepEqual(restored.load(), state)
      assert.deepEqual(restored.pending(), source.pending())
    } finally { restored.close() }
  } finally {
    source.close()
    rmSync(file, { force: true })
    rmSync(join(folder, 'source.sqlite'), { force: true })
    rmdirSync(folder)
  }
})

test('pending changes survive restart and retry after a dropped connection', async t => {
  const temp = mkdtempSync(join(tmpdir(), 'stream-sync-'))
  const path = join(temp, 'progress.sqlite')
  let progress = openProgress(path)
  const viewer = { displayName: 'Test', collection: { Weedle: 0 }, balls: { normal: 4, great: 0, ultra: 0, master: 0 } }
  const data = { viewers: { 'twitch:1': viewer } }
  progress.save(data)
  progress.close()
  progress = openProgress(path)
  const old = progress.pending()
  assert.equal(old[0].revision, 1)
  let attempts = 0
  t.mock.method(globalThis, 'fetch', async (_url, options) => {
    const { viewers } = JSON.parse(options.body)
    if (++attempts === 1) throw new Error('offline')
    viewer.collection.Weedle = 120
    progress.save(data)
    return Response.json({ received: viewers.map(({ id, revision }) => ({ id, revision })) })
  })
  let resolve
  const recovered = new Promise(done => { resolve = done })
  const stop = startCloudSync({
    progress, url: 'https://example.test', token: 'a'.repeat(64), interval: 15,
    onStatus(status) { if (attempts === 2 && status === 'Hay cambios pendientes') resolve() }
  })
  try {
    await recovered
    assert.equal(progress.pending()[0].revision, 2)
    assert.equal(progress.pending()[0].collection.Weedle, 120)
    progress.acknowledge(progress.pending())
    assert.deepEqual(progress.pending(), [])
  } finally {
    stop()
    progress.close()
    rmSync(path, { force: true })
    rmdirSync(temp)
  }
})

test('a committed burst for 1000 players drains at most ten per request and leaves no idle checks', { timeout: 60000 }, async t => {
  const progress = openProgress(':memory:')
  const pending = t.mock.method(progress, 'pending')
  const received = new Set()
  let sends = 0
  t.mock.method(globalThis, 'fetch', async (_url, options) => {
    sends++
    const { viewers } = JSON.parse(options.body)
    assert.ok(viewers.length > 0 && viewers.length <= 10)
    for (const { id, pokeDollars } of viewers) {
      assert.equal(pokeDollars, 200)
      assert.ok(!received.has(id))
      received.add(id)
    }
    return Response.json({ received: viewers.map(({ id, revision }) => ({ id, revision })) })
  })
  let done
  const synced = new Promise(resolve => { done = resolve })
  const stop = startCloudSync({ progress, url: 'https://example.test', token: 'a'.repeat(64), interval: 1,
    onStatus(status) { if (status === 'Sincronización al día' && received.size === 1000) done() }
  })
  // Release the sync loop even when the runner cancels a slow SQLite batch.
  t.after(() => { stop(); progress.close() })
  const idleChecks = pending.mock.callCount()
  await wait(15)
  assert.equal(pending.mock.callCount(), idleChecks)
  assert.equal(sends, 0)
  const viewers = Object.fromEntries(Array.from({ length: 1000 }, (_, index) => ['twitch:' + index,
    { collection: {}, balls: { normal: 5 }, pokeDollars: 0 }]))
  progress.save({ viewers })
  for (const viewer of Object.values(viewers)) viewer.pokeDollars = 200
  progress.save({ viewers })
  await synced
  assert.equal(sends, 100)
  const checksAfterBurst = pending.mock.callCount()
  progress.save({ viewers, localOnly: true })
  await wait(15)
  assert.equal(pending.mock.callCount(), checksAfterBurst)
  assert.equal(sends, 100)
  assert.equal(progress.hasPending(), false)
})

test('staggered passive rewards share a window while a capture or level-up queues immediately', { timeout: 3000 }, async () => {
  const store = openProgress(':memory:', { passiveWindowMs: 150 })
  const viewer = () => ({ collection: { Weedle: 0 }, balls: { normal: 4, master: 0 },
    heldItems: [], pokeDollars: 0, metrics: { summonSeconds: 0 } })
  const a = viewer(), b = viewer(), c = viewer()
  const data = { viewers: { 'twitch:1': a, 'twitch:2': b, 'twitch:3': c } }
  try {
    store.save(data)
    store.acknowledge(store.pending())
    const batches = []
    let resolveWindow
    const flushed = new Promise(resolve => { resolveWindow = resolve })
    store.onPending(() => {
      const batch = store.pending()
      batches.push(batch.map(row => row.id))
      if (batch.length === 2) resolveWindow(batch)
      else store.acknowledge(batch)
    })
    Object.assign(a, { pokeDollars: 200, rareCandies: 1, metrics: { summonSeconds: 60 } })
    a.collection.Weedle = 20
    store.save(data)
    assert.deepEqual(store.pending(), [])
    assert.equal(store.load().viewers['twitch:1'].pokeDollars, 200)
    await wait(5)
    Object.assign(b, { pokeDollars: 400, metrics: { summonSeconds: 120 } })
    b.balls.master = 1
    store.save(data)
    assert.deepEqual(store.pending(), [])
    c.collection.Weedle = 120
    store.save(data)
    c.balls.normal--
    c.collection.Caterpie = 0
    store.save(data)
    assert.deepEqual(batches, [['twitch:3'], ['twitch:3']])
    const final = await flushed
    assert.deepEqual(final.map(row => [row.id, row.pokeDollars]), [['twitch:1', 200], ['twitch:2', 400]])
    assert.equal(final[0].rareCandies, 1)
    assert.equal(final[1].balls.master, 1)
    assert.deepEqual(final.map(row => store.passivePatch(row)?.fields), [
      { pokeDollars: 200, rareCandies: 1 }, { pokeDollars: 400, master: 1 }
    ])
  } finally { store.close() }
})

test('XP and game summaries stay local between session starts', () => {
  const store = openProgress(':memory:')
  try {
    const viewer = { displayName: 'Test', collection: { Weedle: 0 }, balls: { normal: 4 } }
    const progress = { viewers: { 'twitch:1': viewer } }
    store.save(progress)
    store.acknowledge(store.pending())
    viewer.collection.Weedle = 119.9
    store.save(progress)
    assert.equal(store.load().viewers['twitch:1'].collection.Weedle, 119.9)
    assert.deepEqual(store.pending(), [])
    viewer.collection.Weedle = 120.1
    store.save(progress)
    assert.equal(store.pending()[0].collection.Weedle, 120)
    assert.deepEqual(store.passivePatch(store.pending()[0]).fields, { collection: { Weedle: 120 } })
    store.acknowledge(store.pending())
    viewer.collection.Weedle = 300
    viewer.metrics = { wins: 0, losses: 0, summonSeconds: 59.9 }
    store.save(progress)
    assert.deepEqual(store.pending(), [])
    viewer.metrics.summonSeconds = 60
    store.save(progress)
    assert.deepEqual(store.pending(), [])
    viewer.metrics.wins = 1
    store.save(progress)
    assert.deepEqual(store.pending(), [])
    assert.equal(store.load().viewers['twitch:1'].metrics.wins, 1)
    store.save(progress, { publishSummary: true })
    assert.deepEqual(store.pending()[0].metrics, { wins: 1, losses: 0, summonMinutes: 1 })
    assert.deepEqual(store.passivePatch(store.pending()[0]).fields, { metrics: { wins: 1, summonMinutes: 1 } })
  } finally {
    store.close()
  }
})

test('a direct award bypasses the farm window without flushing another viewer', () => {
  const store = openProgress(':memory:', { passiveWindowMs: 30_000 })
  try {
    const viewer = () => ({ collection: { Weedle: 0 }, balls: { normal: 4 }, heldItems: [], pokeDollars: 0 })
    const a = viewer(), b = viewer()
    const state = { viewers: { 'twitch:1': a, 'twitch:2': b } }
    store.save(state)
    store.acknowledge(store.pending())
    for (const entry of [a, b]) Object.assign(entry, { pokeDollars: 200, metrics: { summonSeconds: 60 } })
    store.save(state)
    assert.deepEqual(store.pending(), [])
    a.pokeDollars += 500
    let immediate
    store.onPending(value => { immediate = value })
    store.save(state, { urgentViewers: new Set(['twitch:1']) })
    const rows = store.pending()
    assert.equal(immediate, true)
    assert.deepEqual(store.urgentIds(rows), ['twitch:1'])
    assert.deepEqual(rows.map(row => [row.id, row.pokeDollars]), [['twitch:1', 700]])
  } finally { store.close() }
})

test('repeated start and stop actions keep the same published summary until the app reopens', () => {
  const temp = mkdtempSync(join(tmpdir(), 'stream-summary-'))
  const id = 'twitch:1'
  const file = join(temp, 'progress.sqlite')
  const viewer = { displayName: 'Test', collection: { Weedle: 0 }, balls: { normal: 4 }, metrics: { wins: 5, losses: 2, summonSeconds: 120 } }
  const data = { viewers: { [id]: viewer }, config: { running: false } }
  let store = openProgress(file)
  try {
    store.save(data)
    store.acknowledge(store.pending())
    viewer.metrics.wins++
    data.config.running = true
    store.save(data, { publishSummary: true })
    store.acknowledge(store.pending())
    let queued = 0
    store.onPending(() => queued++)
    viewer.metrics.summonSeconds += 60
    viewer.metrics.losses++
    for (let press = 0; press < 20; press++) {
      data.config.running = false
      store.save(data)
      data.config.running = true
      store.save(data, { publishSummary: true })
    }
    assert.equal(queued, 0)
    assert.deepEqual(store.pending(), [])
    viewer.balls.normal--
    store.save(data)
    assert.equal(store.pending()[0].balls.normal, 3)
    assert.deepEqual(store.pending()[0].metrics, { wins: 6, losses: 2, summonMinutes: 2 })
    store.acknowledge(store.pending())
    store.close()
    store = openProgress(file)
    store.save(data)
    assert.deepEqual(store.pending(), [])
    store.save(data, { publishSummary: true })
    assert.deepEqual(store.passivePatch(store.pending()[0]).fields, { metrics: { losses: 3, summonMinutes: 3 } })
  } finally {
    store.close()
    rmSync(file, { force: true })
    rmdirSync(temp)
  }
})

test('an older Worker receives the same summary in a snapshot if it rejects the compact batch', { timeout: 3000 }, async t => {
  const progress = openProgress(':memory:')
  const id = 'twitch:1'
  const viewer = { displayName: 'Test', collection: {}, balls: { normal: 4 }, metrics: { wins: 0, losses: 0 } }
  const data = { viewers: { [id]: viewer } }
  progress.save(data)
  progress.acknowledge(progress.pending())
  viewer.metrics.wins = 2
  progress.save(data, { publishSummary: true })
  const requests = []
  t.mock.method(globalThis, 'fetch', async (_url, options) => {
    const body = JSON.parse(options.body)
    requests.push(body)
    if (body.passive) return new Response(null, { status: 400 })
    return Response.json({ received: body.viewers.map(({ id, revision }) => ({ id, revision })) })
  })
  const { promise, resolve } = Promise.withResolvers()
  const stop = startCloudSync({ progress, url: 'https://example.test', token: 'a'.repeat(64), interval: 1,
    onStatus(status) { if (status === 'Sincronización al día') resolve() } })
  try {
    await promise
    assert.deepEqual(requests.map(body => [body.viewers.length, body.passive?.length ?? 0]), [[0, 1], [1, 0]])
    assert.deepEqual(requests[1].viewers[0].metrics, { wins: 2, losses: 0, summonMinutes: 0 })
    assert.equal(progress.hasPending(), false)
  } finally {
    stop()
    progress.close()
  }
})

test('compact batches keep full snapshots available after a partial acknowledgement', { timeout: 3000 }, async t => {
  const progress = openProgress(':memory:')
  const id = index => 'twitch:' + (100 + index)
  const viewers = Object.fromEntries(Array.from({ length: 23 }, (_, index) => [id(index),
    { collection: { Weedle: 0 }, balls: { normal: 5 }, pokeDollars: 0 }]))
  progress.save({ viewers })
  progress.acknowledge(progress.pending(100))
  viewers[id(0)].pokeDollars = 1
  progress.save({ viewers })
  const requests = []
  const confirm = values => values.map(({ id, revision }) => ({ id, revision }))
  t.mock.method(globalThis, 'fetch', async (_url, options) => {
    const { passive, viewers: snapshots } = JSON.parse(options.body)
    requests.push([snapshots.length, passive?.length ?? 0])
    return Response.json({ received: confirm(passive ? passive.slice(0, 2) : snapshots), passive: true })
  })
  const stop = startCloudSync({ progress, url: 'https://example.test', token: 'a'.repeat(64), interval: 1,
    onStatus(status) { if (status === 'Sincronización al día') onSynced() } })
  let onSynced
  try {
    await new Promise(resolve => { onSynced = resolve })
    const synced = new Promise(resolve => { onSynced = resolve })
    for (const viewer of Object.values(viewers)) viewer.collection.Weedle = 151
    progress.save({ viewers })
    await synced
    assert.deepEqual(requests, [[1, 0], [0, 23], [10, 0], [10, 0], [1, 0]])
    assert.equal(progress.hasPending(), false)
  } finally {
    stop()
    progress.close()
  }
})

test('an old sync acknowledgement cannot consume new progress after erasure', () => {
  const store = openProgress(':memory:')
  try {
    const id = 'kick:1'
    const viewer = { displayName: 'Test', balls: { normal: 5 }, collection: { Weedle: 120 } }
    store.save({ viewers: { [id]: viewer } })
    const old = store.pending()
    store.save({ viewers: {}, erasedViewers: [id], viewerGenerations: { [id]: 1 } })
    assert.deepEqual(store.pending(), [])
    assert.equal(store.load().viewers[id], undefined)
    store.save({ viewers: { [id]: { ...viewer, collection: {} } }, viewerGenerations: { [id]: 2 } })
    store.acknowledge(old)
    assert.equal(store.pending()[0].generation, 2)
    assert.deepEqual(store.pending()[0].collection, {})
  } finally {
    store.close()
  }
})
