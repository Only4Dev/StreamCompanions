import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { gzipSync } from 'node:zlib'
import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'
import worker, { EncounterEvents } from './worker.js'
import { dexEntries, speciesName } from './movesets.js'
import { signIn } from './auth.js'
import { abilitiesData } from '../ui/abilities.js'
import defaultLearnsets from '../ui/learnsets.json' with { type: 'json' }

test('compacting and restoring shop orders preserves recent and older purchases', async t => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  for (const migration of ['0009_shop', '0010_shop_prices', '0013_dna_boosters', '0018_shop_quantity',
    '0022_shop_hatch', '0023_shop_expiry']) {
    db.exec(await readFile(new URL('./migrations/' + migration + '.sql', import.meta.url), 'utf8'))
  }
  db.exec("INSERT INTO shop_orders VALUES ('old', 'channel', 'twitch:1', 'poke-egg', 1, 'purchased', 500, NULL, 2, '[25,133]', 2)")
  const old = db.prepare('SELECT * FROM shop_orders').get()
  db.exec(await readFile(new URL('./migrations/0045_compact_shop_orders.sql', import.meta.url), 'utf8'))
  assert.deepEqual(db.prepare('SELECT * FROM shop_orders').get(), old)
  db.exec("INSERT INTO shop_orders VALUES ('new', 'channel', 'twitch:1', 'poke-ball', 3, 'purchased', 100, NULL, 1, NULL, 4)")
  const current = db.prepare('SELECT * FROM shop_orders ORDER BY created_at').all()
  db.exec(await readFile(new URL('./rollback-compact-shop.sql', import.meta.url), 'utf8'))
  assert.deepEqual(db.prepare('SELECT * FROM shop_orders ORDER BY created_at').all(), current)
  assert.equal(db.prepare('SELECT count(rowid) AS orders FROM shop_orders').get().orders, 2)
})

test('large ball orders preserve existing rows and dispatch triggers', async t => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  for (const id of ['0009_shop','0010_shop_prices','0013_dna_boosters','0018_shop_quantity','0022_shop_hatch','0023_shop_expiry','0045_compact_shop_orders','0047_shop_dispatch']) {
    db.exec(await readFile(new URL('./migrations/'+id+'.sql',import.meta.url),'utf8'))
  }
  db.exec("INSERT INTO shop_orders VALUES ('old','c','v','poke-ball',1,NULL,100,NULL,99,NULL,NULL)")
  db.exec(await readFile(new URL('./migrations/0049_ball_quantity.sql',import.meta.url),'utf8'))
  assert.equal(db.prepare('SELECT quantity FROM shop_orders').get().quantity,99)
  const add=db.prepare("INSERT INTO shop_orders VALUES (?, 'c','v',?,2,'purchased',100,NULL,?,NULL,NULL)")
  add.run('new','poke-ball',500)
  assert.throws(()=>add.run('egg','poke-egg',500),/CHECK/)
  assert.equal(db.prepare("SELECT count(*) AS n FROM sqlite_master WHERE type='trigger' AND name LIKE 'shop_dispatch_%'").get().n,2)
})

test('a signed-in viewer can submit one shop order while their device is online', async t => {
  // This scenario manipulates timestamps explicitly. Wall time spent rendering
  // the portal must not expire the device or its five-second cooldown.
  const nowForScenario = Date.now()
  t.mock.method(Date, 'now', () => nowForScenario)
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  for (const migration of ['0001_sync', '0002_portal', '0003_viewer_login', '0004_accounts', '0005_movesets', '0006_kick',
    '0007_held_items', '0008_community_owners', '0009_shop', '0010_shop_prices', '0011_unlink', '0012_account_erasure', '0013_dna_boosters', '0014_viewer_generations', '0015_stream_status', '0018_shop_quantity', '0019_web_game', '0020_portal_announcements', '0021_shiny_cue', '0022_shop_hatch', '0023_shop_expiry', '0024_dex_seen', '0025_admin', '0026_web_encounter_portrait', '0027_web_action_cooldown', '0028_battle_teams', '0029_ability_rosters', '0030_game_data', '0032_recent_stream_status', '0033_private_chat_diagnostics', '0036_portal_winter', '0037_web_encounter_deadline', '0038_event_device_presence', '0039_event_stream_status', '0040_partial_pending_queues', '0041_identity_link_revision', '0042_passive_progress', '0043_shop_single_pending_index', '0044_compact_web_game_actions', '0045_compact_shop_orders', '0046_index_web_action_reuse']) {
    db.exec(await readFile(new URL('./migrations/' + migration + '.sql', import.meta.url), 'utf8'))
  }
  const statements = []
  let beforeShopCommit
  const D1 = {
    prepare(sql) {
      statements.push(sql)
      return { all: () => ({ results: db.prepare(sql).all() }), bind(...values) {
        const args = values.map(value => value instanceof ArrayBuffer ? new Uint8Array(value) : value)
        return {
        all: () => ({ results: db.prepare(sql).all(...args) }),
        first: () => db.prepare(sql).get(...args),
        run: () => ({ meta: db.prepare(sql).run(...args) }), sql
      } } }
    },
    async batch(items) {
      if (beforeShopCommit && items.some(item => item.sql.startsWith('UPDATE shop_orders SET result = ?'))) {
        const concurrent = beforeShopCommit
        beforeShopCommit = undefined
        await concurrent()
      }
      return items.map(item => (item.sql.trimStart().startsWith('SELECT') || item.sql.includes(' RETURNING ')) ? item.all() : item.run())
    }
  }
  const session = 'b'.repeat(64)
  const token = 'a'.repeat(64)
  const hash = createHash('sha256').update(token).digest('hex')
  db.exec("INSERT INTO accounts VALUES ('viewer-account', 0); INSERT INTO account_identities (viewer_id, account_id, login) VALUES ('twitch:1', 'viewer-account', 'viewer');")
  db.prepare('INSERT INTO web_sessions (id, viewer_id, expires_at, login) VALUES (?, ?, ?, ?)').run(session, 'twitch:1', Date.now() + 60_000, 'viewer')
  db.prepare('INSERT INTO devices (key_hash, community_id) VALUES (?, ?)').run(hash, 'stream')
  db.prepare('INSERT INTO viewer_progress VALUES (?, ?, ?, ?, ?)').run('stream', 'twitch:1', 1, JSON.stringify({ collection: {}, balls: { normal: 5, great: 0, ultra: 0, master: 0 }, pokeDollars: 500 }), 0)
  const base = 'https://example.test'
  db.prepare("INSERT INTO account_identities (viewer_id, account_id, login, detached_at) VALUES ('kick:700', 'viewer-account', 'former', 1)").run()
  db.prepare('INSERT INTO viewer_progress VALUES (?, ?, ?, ?, ?)').run('former-community', 'kick:700', 1,
    JSON.stringify({ displayName: 'Former private owner', collection: { Rattata: 0 }, balls: { normal: 1 } }), 0)
  const formerHeaders = { Cookie: 'sc_session=' + session, Origin: base }
  const formerlyLinked = await worker.fetch(new Request(base + '/?community=former-community', { headers: formerHeaders }), { DB: D1 })
  assert.doesNotMatch(await formerlyLinked.text(), /Former private owner/)
  const communityList = await worker.fetch(new Request(base + '/', { headers: formerHeaders }), { DB: D1 })
  assert.doesNotMatch(await communityList.text(), /community=former-community/)
  const formerSeen = await worker.fetch(new Request(base + '/dex/seen?community=former-community&species=19&at=' + Date.now(),
    { method: 'POST', headers: formerHeaders }), { DB: D1 })
  assert.equal(formerSeen.status, 404)
  db.prepare("DELETE FROM viewer_progress WHERE viewer_id = 'kick:700'").run()
  db.prepare("DELETE FROM account_identities WHERE viewer_id = 'kick:700'").run()
  const tooLarge = await worker.fetch(new Request(base + '/live/action?community=stream&platform=twitch', {
    method: 'POST', headers: formerHeaders, body: new URLSearchParams({ action: 'catch', note: 'a'.repeat(2050) })
  }), { DB: D1 })
  assert.equal(tooLarge.status, 413)
  const diagnosticUrl = base + '/api/chat-diagnostics'
  const diagnosticAuth = { Authorization: 'Bearer ' + token }
  const postDiagnostics = (events, headers) => worker.fetch(new Request(diagnosticUrl, {
    method: 'POST', headers, body: JSON.stringify({ events })
  }), { DB: D1 })
  const sample = { platform: 'kick', kind: 'reply', result: 'failed', queueMs: 4400, sendMs: 12000, message: 'sensitive text' }
  assert.equal((await postDiagnostics([sample], {})).status, 401)
  assert.equal((await postDiagnostics([{ ...sample, sendMs: -1 }], diagnosticAuth)).status, 400)
  assert.equal((await postDiagnostics([sample], diagnosticAuth)).status, 204)
  assert.equal((await worker.fetch(new Request(diagnosticUrl, { headers: diagnosticAuth }), { DB: D1 })).status, 404)
  const storedDiagnostic = db.prepare('SELECT community_id, events FROM private_chat_diagnostics').get()
  assert.equal(storedDiagnostic.community_id, 'stream')
  assert.deepEqual(JSON.parse(storedDiagnostic.events), [{ platform: 'kick', kind: 'reply', result: 'failed', queueMs: 4400, sendMs: 12000 }])
  const device = (method, body, prices, bulk = false) => worker.fetch(new Request(base + '/api/shop', {
    method, headers: { Authorization: 'Bearer ' + token, ...(prices && { 'X-Shop-Prices': JSON.stringify(prices) }), ...(bulk && { 'X-Shop-Quantity': bulk === 2 ? '2' : '1' }) }, body: body && JSON.stringify(body)
  }), { DB: D1, ENCOUNTER_EVENTS: events })
  const notifications = []
  const events = {
    idFromName: name => name,
    getByName(name) { return this.get(name) },
    get: name => ({ async fetch(url, options) {
      notifications.push({ name, url, options })
      return new Response(null, { status: 204 })
    } })
  }
  const eventRequest = (credential, headers = {}) => worker.fetch(new Request(base + '/api/shop/events', {
    headers: { Upgrade: 'websocket', 'Sec-WebSocket-Protocol': 'sc-wake-v1, auth.' + credential, ...headers }
  }), { DB: D1, ENCOUNTER_EVENTS: events })
  assert.equal((await eventRequest('c'.repeat(64))).status, 401)
  assert.equal((await eventRequest(token)).status, 204)
  assert.deepEqual(notifications.splice(0), [{
    name: 'orders:stream', url: 'https://events.internal/device', options: { headers: { Upgrade: 'websocket' } }
  }])
  const order = (id, price, quantity, item = 'poke-ball') => worker.fetch(new Request(base + '/shop/buy?community=stream&item=' + item + '&order=' + id + (price ? '&price=' + price : ''), {
    method: 'POST', headers: { Origin: base, Cookie: 'sc_session=' + session },
    body: quantity === undefined ? null : new URLSearchParams({ quantity })
  }), { DB: D1, ENCOUNTER_EVENTS: events })

  const publishWinter = until => worker.fetch(new Request(base + '/api/shop', {
    headers: { Authorization: 'Bearer ' + token, 'X-Portal-Winter-Until': String(until), 'X-Shop-Prices': '{"poke-ball":100}' }
  }), { DB: D1 })
  assert.equal((await publishWinter(Date.now() + 86_400_000)).status, 200)
  const readWinter = async tab => (await worker.fetch(new Request(base + '/?community=stream&tab=' + tab, {
    headers: { Cookie: 'sc_session=' + session }
  }), { DB: D1 })).text()
  assert.match(await readWinter('dex'), /data-season="winter"/)
  const seasonalWiki = await readWinter('wiki')
  assert.match(seasonalWiki, /Viewer · viewer.*Tu álbum.*Cuentas vinculadas.*Cambiar streamer.*Cerrar sesión.*Comunidad · stream/s)
  assert.match(seasonalWiki, /data-season="winter"/)
  assert.equal((seasonalWiki.match(/data-local-nav="topic"/g) ?? []).length, 1)
  assert.match(seasonalWiki, /data-panel-slot="intro"><h2>Qué es Stream Companions/)
  assert.match(seasonalWiki, /<\/a><a data-panel="companion"[^>]*>Compañero invocado<\/a><a data-panel="moves"/)
  assert.match(seasonalWiki, /data-panel-slot="companion" hidden><h2>Compañero invocado<\/h2>.*<strong>Recogida<\/strong>/s)
  assert.match(seasonalWiki, /data-panel="synergies"/)
  assert.match(seasonalWiki, /Completa los cuatro puestos/)
  assert.doesNotMatch(seasonalWiki, /Catálogo de jefes|guide=synergies/)
  assert.equal((await publishWinter(0)).status, 200)
  assert.doesNotMatch(await readWinter('dex'), /data-season="winter"/)
  db.prepare('DELETE FROM shop_online WHERE community_id = ?').run('stream')
  const setSeason = (until, auth = token) => worker.fetch(new Request(base + '/api/portal-season', {
    method: 'POST', headers: { Authorization: 'Bearer ' + auth }, body: JSON.stringify({ until })
  }), { DB: D1 })
  assert.equal((await setSeason(-1, 'c'.repeat(64))).status, 401)
  assert.equal((await setSeason(10)).status, 400)
  assert.equal((await setSeason(Date.now() + 86_400_000)).status, 204)
  assert.match(await readWinter('dex'), /data-season="winter"/)
  assert.equal(db.prepare("SELECT seen_at FROM shop_online WHERE community_id = 'stream'").get().seen_at, 0)
  assert.equal((await setSeason(-1)).status, 204)
  assert.doesNotMatch(await readWinter('dex'), /data-season="winter"/)
  const regularWiki = await readWinter('wiki')
  assert.doesNotMatch(regularWiki, /data-season="winter"/)
  const wikiContent = page => page.match(/<section class="sheet wiki">.*?<\/section>/s)?.[0]
  assert.ok(wikiContent(regularWiki))
  assert.equal(wikiContent(regularWiki), wikiContent(seasonalWiki))
  const legacySynergies = await worker.fetch(new Request(base + '/wiki?community=stream&guide=synergies', {
    headers: { Cookie: 'sc_session=' + session }
  }), { DB: D1 })
  assert.match(await legacySynergies.text(), /data-panel-slot="synergies"><h2>Sinergias/)
  db.prepare('DELETE FROM shop_online WHERE community_id = ?').run('stream')
  const first = crypto.randomUUID()
  const second = crypto.randomUUID()
  const offlineShop = await worker.fetch(new Request(base + '/?community=stream&tab=shop', {
    headers: { Cookie: 'sc_session=' + session }
  }), { DB: D1 })
  const offlineHtml = await offlineShop.text()
  assert.match(offlineHtml, /name="quantity"/)
  assert.match(offlineHtml, /<a href="\/">Inicio<\/a>/)
  assert.match(offlineHtml, /data-shop-availability/)
  assert.match((await order(first)).headers.get('Location'), /reason=offline/)
  assert.deepEqual(await (await device('GET')).json(), { orders: [] })
  assert.equal((await order(first)).status, 303)
  assert.match((await order(second)).headers.get('Location'), /retry=1/)
  assert.match((await order(first)).headers.get('Location'), new RegExp('purchase=' + first))
  assert.deepEqual(notifications.splice(0), [{
    name: 'orders:stream', url: 'https://events.internal/wake', options: { method: 'POST', body: 'wake' }
  }])
  const maintenanceStart = statements.length
  const maintenance = await worker.fetch(new Request(base + '/api/shop', { headers: {
    Authorization: 'Bearer ' + token, 'X-Shop-Maintenance': '1', 'X-Web-Game': '{}'
  } }), { DB: D1 })
  assert.deepEqual(await maintenance.json(), { orders: [], webActions: [] })
  const maintenanceSql = statements.slice(maintenanceStart)
  assert.ok(maintenanceSql.some(sql => sql.includes('INSERT INTO web_game_runtime')))
  assert.ok(maintenanceSql.some(sql => sql.includes('INSERT INTO shop_online')))
  assert.ok(maintenanceSql.every(sql => !/\b(?:shop_orders|web_game_actions)\b/.test(sql)))
  assert.equal(db.prepare('SELECT dispatched_at FROM shop_orders WHERE id = ?').get(first).dispatched_at, null)
  assert.deepEqual(await (await device('GET')).json(), { orders: [{ id: first, viewerId: 'twitch:1', item: 'poke-ball' }] })
  assert.equal((await device('POST', { viewers: [{ id: first, result: 'purchased' }] })).status, 200)
  assert.deepEqual(notifications.splice(0), [{ name: 'shop-receipts:stream', url: 'https://events.internal/receipt',
    options: { method: 'POST', headers: { 'X-Receipt-Audience': 'receipt:viewer-account' }, body: JSON.stringify({ type: 'shop-receipt', id: first }) } }])
  assert.deepEqual(await (await device('GET')).json(), { orders: [] })
  await device('GET', null, { 'poke-ball': 600 })
  const insufficient = await order(crypto.randomUUID(), 600)
  assert.match(insufficient.headers.get('Location'), /reason=funds/)
  const shop = await worker.fetch(new Request(base + insufficient.headers.get('Location'), { headers: { Cookie: 'sc_session=' + session } }), { DB: D1 })
  assert.match(await shop.text(), /No tienes suficientes Pokédólares.*Saldo actual: \$500/)
  const master = crypto.randomUUID()
  assert.match((await order(master, 500_000, 1, 'master-ball')).headers.get('Location'), /reason=master/)
  db.prepare("UPDATE viewer_progress SET payload = json_set(payload, '$.pokeDollars', 500000)").run()
  await device('GET', null, { 'master-ball': 500_000 }, true)
  assert.match((await order(master, 500_000, 1, 'master-ball')).headers.get('Location'), new RegExp('purchase=' + master))
  assert.deepEqual(await (await device('GET', null, { 'poke-ball': 100 }, true)).json(), { orders: [] })
  assert.deepEqual(await (await device('GET', null, { 'master-ball': 500_000 }, true)).json(), {
    orders: [{ id: master, viewerId: 'twitch:1', item: 'master-ball', price: 500_000 }]
  })
  await device('POST', { viewers: [{ id: master, result: 'purchased' }] })
  db.prepare("UPDATE viewer_progress SET payload = json_set(payload, '$.pokeDollars', 500)").run()
  const priced = crypto.randomUUID()
  await device('GET', null, { 'poke-ball': 150 })
  assert.match((await order(priced, 100)).headers.get('Location'), /repriced=1/)
  assert.equal((await order(priced, 150)).status, 303)
  assert.deepEqual(await (await device('GET')).json(), { orders: [] })
  assert.deepEqual(await (await device('GET', null, { 'poke-ball': 200 })).json(), {
    orders: [{ id: priced, viewerId: 'twitch:1', item: 'poke-ball', price: 150 }]
  })
  await device('POST', { viewers: [{ id: priced, result: 'repriced' }] })
  const bulk = crypto.randomUUID()
  assert.match((await order(bulk, 200, 2)).headers.get('Location'), /reason=quantity/)
  await device('GET', null, { 'poke-ball': 100 }, true)
  const bulkShop = await worker.fetch(new Request(base + '/?community=stream&tab=shop', {
    headers: { Cookie: 'sc_session=' + session }
  }), { DB: D1 })
  assert.match(await bulkShop.text(), /name="quantity" data-shop-quantity="100" min="1" max="5"/)
  assert.equal((await order(bulk, 100, 0)).status, 400)
  assert.match((await order(bulk, 100, 6)).headers.get('Location'), /reason=funds/)
  assert.match((await order(bulk, 100, 3)).headers.get('Location'), new RegExp('purchase=' + bulk))
  assert.match((await order(bulk, 100, 3)).headers.get('Location'), new RegExp('purchase=' + bulk))
  assert.deepEqual(await (await device('GET', null, { 'poke-ball': 100 })).json(), { orders: [] })
  assert.deepEqual(await (await device('GET', null, { 'poke-ball': 100 }, true)).json(), {
    orders: [{ id: bulk, viewerId: 'twitch:1', item: 'poke-ball', price: 100, quantity: 3 }]
  })
  const status = new URL(base + '/shop/status?community=stream&purchase=' + bulk)
  assert.equal((await worker.fetch(new Request(status), { DB: D1 })).status, 401)
  const readStatus = async () => (await worker.fetch(new Request(status, {
    headers: { Cookie: 'sc_session=' + session }
  }), { DB: D1 })).json()
  const { expiresAt, ...pendingStatus } = await readStatus()
  assert.ok(expiresAt > Date.now())
  assert.deepEqual(pendingStatus, {
    balance: 500, balls: { normal: 5, great: 0, ultra: 0, master: 0 }, heldItems: [], pending: true, online: true, bulk: true, message: ''
  })
  const updatedViewer = { id: 'twitch:1', revision: 2, displayName: 'viewer', collection: {},
    balls: { normal: 8, great: 0, ultra: 0, master: 0 }, pokeDollars: 200 }
  const receipt = { id: bulk, result: 'purchased', viewer: updatedViewer }
  assert.equal((await device('POST', { viewers: [{ ...receipt, viewer: { ...updatedViewer, id: 'twitch:2' } }] })).status, 400)
  assert.equal((await readStatus()).pending, true)
  const acknowledgeWithProgress = viewer => worker.fetch(new Request(base + '/api/shop', { method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'X-Progress-Ack': '1' },
    body: JSON.stringify({ viewers: [{ ...receipt, viewer }] }) }), { DB: D1 })
  assert.deepEqual(await (await acknowledgeWithProgress(updatedViewer)).json(), {
    received: [bulk], synced: [{ id: updatedViewer.id, revision: updatedViewer.revision }]
  })
  assert.deepEqual(await (await acknowledgeWithProgress({ ...updatedViewer, revision: 3 })).json(), {
    received: [bulk], synced: []
  })
  assert.deepEqual(await readStatus(), {
    balance: 200, balls: updatedViewer.balls, heldItems: [], pending: false, online: true, bulk: true, message: 'Compra realizada.'
  })
  const runtimeHeaders = { Authorization: 'Bearer ' + token, 'X-Web-Game': JSON.stringify({ id: '100:1', shiny: true, en: 'Easy', es: 'F?cil' }) }
  db.prepare('INSERT INTO community_stream_status (community_id, seen_at, platforms) VALUES (?, ?, ?)').run('stream', Date.now(), JSON.stringify([
    { provider: 'twitch', login: 'streamer', live: true },
    { provider: 'kick', login: 'streamer', live: true }
  ]))
  const pollWeb = async () => (await (await worker.fetch(new Request(base + '/api/shop', { headers: runtimeHeaders }), { DB: D1 })).json()).webActions
  assert.deepEqual(await pollWeb(), [])
  assert.equal(db.prepare('SELECT difficulty_es FROM web_game_runtime').get().difficulty_es, 'Fácil')
  const catchUntil = Date.now() + 60_000
  runtimeHeaders['X-Web-Game'] = 'v2:' + Buffer.from(JSON.stringify({ id: '100:1', speciesId: 10114, catchUntil, shiny: true, es: 'Pokémon' })).toString('base64url')
  await pollWeb()
  assert.deepEqual({ ...db.prepare('SELECT species_id, catch_until FROM web_game_runtime').get() }, { species_id: 10114, catch_until: catchUntil })
  const liveUrl = base + '/?tab=live&community=stream&platform=twitch'
  const livePage = await worker.fetch(new Request(liveUrl, { headers: { Cookie: 'sc_session=' + session } }), { DB: D1 })
  assert.match(livePage.headers.get('Content-Security-Policy'), /connect-src 'self'/)
  const liveHtml = await livePage.text()
  assert.match(liveHtml, /player\.twitch\.tv\/\?channel=streamer&amp;parent=example\.test/)
  assert.match(liveHtml, /data-capture-form/)
  assert.match(liveHtml, /data-fit-player/)
  assert.match(liveHtml, /Viewer · viewer.*Tu álbum.*Cuentas vinculadas.*Cambiar streamer.*Cerrar sesión.*Comunidad · stream/s)
  const readLive = platform => worker.fetch(new Request(base + '/?tab=live&community=stream&platform=' + platform, {
    headers: { Cookie: 'sc_session=' + session }
  }), { DB: D1 })
  const configuredChannels = db.prepare("SELECT platforms FROM community_stream_status WHERE community_id = 'stream'").get().platforms
  const setPlatforms = platforms => db.prepare("UPDATE community_stream_status SET platforms = ? WHERE community_id = 'stream'").run(platforms)
  setPlatforms(JSON.stringify([{ provider: 'kick', login: 'streamer', live: true }]))
  assert.match((await readLive('twitch')).headers.get('Location'), /platform=kick/)
  const kickOnly = await (await readLive('kick')).text()
  const kickTabs = kickOnly.match(/class="tabs live-platforms".*?<\/nav>/s)?.[0]
  assert.match(kickTabs, />Kick<\/a>/)
  assert.doesNotMatch(kickTabs, /Twitch|TikTok/)
  assert.match(kickOnly, /player\.kick\.com/)
  assert.match(kickOnly, /data-capture-form/)
  setPlatforms(JSON.stringify([{ provider: 'tiktok', login: 'streamer', live: true }]))
  const tikTokOnly = await (await readLive('tiktok')).text()
  const tikTokTabs = tikTokOnly.match(/class="tabs live-platforms".*?<\/nav>/s)?.[0]
  assert.match(tikTokTabs, />TikTok<\/a>/)
  assert.doesNotMatch(tikTokTabs, /Twitch|Kick/)
  assert.match(tikTokOnly, /tiktok\.com\/@streamer\/live/)
  assert.match(tikTokOnly, /chat del LIVE de TikTok.*!catch.*!summon/)
  assert.doesNotMatch(tikTokOnly, /<iframe|data-capture-form/)
  setPlatforms(configuredChannels)
  assert.match(liveHtml, /button[^>]+data-cry-toggle/)
  assert.match(liveHtml, /class="capture-heading"[^]*class="capture-portrait-frame"/)
  assert.match(liveHtml, /data-encounter-portrait[^>]+pokemon-v1\/10114-s\.png/)
  assert.match(liveHtml, /data-encounter-owned[^>]+ hidden>/)
  const stored = db.prepare('SELECT payload FROM viewer_progress WHERE viewer_id = ?').get('twitch:1').payload
  const portraitOwner = JSON.parse(stored)
  portraitOwner.collection['Alolan Exeggutor ✦'] = 0
  const overwrite = db.prepare('UPDATE viewer_progress SET payload = ? WHERE viewer_id = ?')
  overwrite.run(JSON.stringify(portraitOwner), 'twitch:1')
  const ownedLive = await worker.fetch(new Request(liveUrl, { headers: { Cookie: 'sc_session=' + session } }), { DB: D1 })
  assert.doesNotMatch(await ownedLive.text(), /data-encounter-owned[^>]+ hidden>/)
  overwrite.run(stored, 'twitch:1')
  assert.doesNotMatch(liveHtml, /Comunidades de streaming|Ver directo/)
  assert.match(liveHtml, /<a href="\/">Inicio<\/a>/)
  const cookie = { Cookie: 'sc_session=' + session }
  const audioStart = statements.length
  const retiredCue = await worker.fetch(new Request(base + '/live/shiny-cue?community=stream&platform=twitch'), { DB: D1 })
  assert.equal(retiredCue.status, 410)
  const retiredUpload = await worker.fetch(new Request(base + '/api/shiny-cue', { method: 'PUT', body: 'old audio' }), { DB: D1 })
  assert.equal(retiredUpload.status, 204)
  assert.equal(statements.length, audioStart)
  const feed = base + '/live/announcements?community=stream'
  const event = { id: 'c'.repeat(32), message: '¡Aparecerá un Pokémon en 2 minutos!' }
  const announce = (headers = {}) => worker.fetch(new Request(base + '/api/announcements', {
    method: 'POST', headers, body: JSON.stringify({ viewers: [event] })
  }), { DB: D1 })
  assert.equal((await announce()).status, 401)
  assert.equal((await announce({ Authorization: 'Bearer ' + token })).status, 200)
  assert.equal((await announce({ Authorization: 'Bearer ' + token })).status, 200)
  assert.deepEqual(await (await worker.fetch(new Request(feed), { DB: D1 })).json(), { events: [] })
  assert.doesNotMatch(liveHtml, /data-announcements="stream"|tab=log/)
  assert.doesNotMatch(liveHtml, /src="\/assets\/announcements\.js"/)
  const combined = await worker.fetch(new Request(base + '/live/status?community=stream&platform=twitch&announcements=1', { headers: cookie }), { DB: D1 })
  assert.equal((await combined.json()).events, undefined)
  const trainingRequest = await worker.fetch(new Request(base + '/live/action?community=stream&platform=twitch', {
    method:'POST',headers:{ ...cookie, Origin:base },body:new URLSearchParams({id:crypto.randomUUID(),action:'train',pokemon:'not-owned',operation:'apply'})
  }),{DB:D1})
  assert.equal(trainingRequest.status,400)
  const actionId = crypto.randomUUID()
  const webAction = (encounter, origin = base, json = false) => worker.fetch(new Request(base + '/live/action?community=stream&platform=twitch', {
    method: 'POST', headers: { Origin: origin, Cookie: 'sc_session=' + session, ...(json && { Accept: 'application/json' }) },
    body: new URLSearchParams({ id: actionId, action: 'catch', encounter, ball: 'normal' })
  }), { DB: D1 })
  assert.equal((await webAction('100:1', 'https://other.test')).status, 403)
  assert.match((await webAction('100:0')).headers.get('Location'), /game=expired/)
  db.prepare("UPDATE web_game_runtime SET catch_until = ?, event_presence = 1 WHERE community_id = 'stream'").run(Date.now() - 1)
  const expireEncounter = await worker.fetch(new Request(base + '/api/shop', { headers: {
    ...runtimeHeaders, 'X-Web-Game': '{}', 'X-Shop-Maintenance': '1', 'X-Shop-Presence': '1'
  } }), { DB: D1 })
  assert.equal(expireEncounter.status, 200)
  assert.equal(db.prepare('SELECT encounter_id FROM web_game_runtime').get().encounter_id, '100:1')
  db.prepare("UPDATE web_game_runtime SET event_presence = 0 WHERE community_id = 'stream'").run()
  assert.match((await webAction('100:1')).headers.get('Location'), /game=expired/)
  await pollWeb()
  const expiredId = crypto.randomUUID()
  const currentWildId = crypto.randomUUID()
  const recentId = crypto.randomUUID()
  const otherCommunityId = crypto.randomUUID()
  const otherPlayerId = crypto.randomUUID()
  const seedReceipt = db.prepare("INSERT INTO web_game_actions VALUES (?, ?, ?, 'twitch', '!catch normal', ?, ?, 'escaped', ?)")
  const old = Date.now() - 3_600_500
  seedReceipt.run(currentWildId, 'stream', 'twitch:1', '100:1', old - 1, old - 1)
  seedReceipt.run(expiredId, 'stream', 'twitch:1', '99:1', old, old)
  seedReceipt.run(recentId, 'stream', 'twitch:1', '99:1', old + 60_000, old + 60_000)
  seedReceipt.run(otherCommunityId, 'elsewhere', 'twitch:1', '99:1', old - 1, old - 1)
  seedReceipt.run(otherPlayerId, 'stream', 'twitch:789', '99:1', old - 1, old - 1)
  assert.match((await webAction('100:1')).headers.get('Location'), new RegExp('game=' + actionId))
  const queueRow = db.prepare('SELECT result, finished_at FROM web_game_actions WHERE id = ?')
  assert.equal(queueRow.get(expiredId), undefined)
  assert.equal(queueRow.get(actionId).finished_at, null)
  for (const id of [currentWildId, recentId, otherCommunityId, otherPlayerId]) assert.equal(queueRow.get(id).result, 'escaped')
  const staleAcknowledgement = await worker.fetch(new Request(base + '/api/web-game', {
    method: 'POST', headers: { Authorization: 'Bearer ' + token },
    body: JSON.stringify({ viewers: [{ id: expiredId, result: 'escaped' }] })
  }), { DB: D1 })
  assert.equal(staleAcknowledgement.status, 200)
  assert.equal(queueRow.get(actionId).result, null)
  const retried = await Promise.all([webAction('100:1', base, true), webAction('100:1', base, true)])
  for (const response of retried) assert.equal((await response.json()).id, actionId)
  const parallel = await worker.fetch(new Request(base + '/live/action?community=stream&platform=kick', {
    method: 'POST', headers: { Origin: base, Cookie: 'sc_session=' + session },
    body: new URLSearchParams({ id: crypto.randomUUID(), action: 'withdraw' })
  }), { DB: D1 })
  assert.match(parallel.headers.get('Location'), /game=pending/)
  assert.match(liveHtml, /<div class="live-layout">[\s\S]*<iframe[\s\S]*id="play-web"/)
  assert.match(liveHtml, /Jugar en web/)
  assert.match(liveHtml, /name="ball" value="master"/)
  assert.match(liveHtml, /data-panel="catch"[^>]*aria-current="page"/)
  assert.match(liveHtml, /data-panel-slot="catch"><header/)
  assert.match(liveHtml, /data-panel-slot="summon" hidden>[^]*?value="withdraw"/)
  const itemsPanel = liveHtml.match(/data-panel-slot="items" hidden>([^]*?)<[/]section>/)?.[1] ?? ''
  for (const action of ['candy', 'tracker', 'shiny']) assert.ok(itemsPanel.includes('name="action" value="' + action + '"'))
  assert.match(liveHtml, /<details class="live-activity"><summary>/)
  const itemsResponse = await worker.fetch(new Request(base + '/?tab=live&community=stream&platform=twitch&controls=items', { headers: cookie }), { DB: D1 })
  const itemsHtml = await itemsResponse.text()
  assert.match(itemsHtml, /data-panel="items"[^>]*aria-current="page"/)
  assert.match(itemsHtml, /data-panel-slot="catch" hidden>/)
  assert.match(itemsHtml, /data-panel-slot="items"><h3>/)
  const [queued] = await pollWeb()
  assert.deepEqual(await pollWeb(), [queued])
  assert.equal(queued.command, '!catch normal')
  assert.equal(queued.twitchId, 'twitch:1')
  assert.equal(queued.kickId, null)
  assert.equal(queued.encounterId, '100:1')
  const actionStatus = new URL(base + '/live/status?community=stream&platform=twitch&game=' + actionId)
  assert.equal((await worker.fetch(new Request(actionStatus), { DB: D1 })).status, 401)
  const socketMessages = new Map()
  const socketFor = viewer => ({ send(message) { socketMessages.set(viewer, JSON.parse(message)) } })
  const subscribers = new Map([
    ['receipt:viewer-account', [socketFor('owner')]],
    ['receipt:other-account', [socketFor('other')]]
  ])
  const encounterEvents = new EncounterEvents({
    getWebSockets: audience => audience ? subscribers.get(audience) ?? [] : Array.from(subscribers.values()).flat()
  })
  const finish = () => worker.fetch(new Request(base + '/api/web-game', {
    method: 'POST', headers: { Authorization: 'Bearer ' + token },
    body: JSON.stringify({ viewers: [{ id: actionId, result: 'catchSuccess' }] })
  }), { DB: D1, ENCOUNTER_EVENTS: { getByName(community) {
    assert.equal(community, 'stream')
    return { fetch: (url, options) => encounterEvents.fetch(new Request(url, options)) }
  } } })
  assert.deepEqual(await (await finish()).json(), { received: [actionId] })
  assert.deepEqual([...socketMessages], [['owner', { type: 'web-receipt', id: actionId }]])
  socketMessages.clear()
  assert.deepEqual(await (await finish()).json(), { received: [actionId] })
  assert.equal(socketMessages.size, 0)
  assert.deepEqual(await pollWeb(), [])
  const kickStatus = await worker.fetch(new Request(base + '/live/status?community=stream&platform=kick', {
    headers: { Cookie: 'sc_session=' + session }
  }), { DB: D1 })
  assert.equal(kickStatus.status, 200)
  assert.equal((await kickStatus.json()).balls.normal, 8)
  const complete = await worker.fetch(new Request(actionStatus, { headers: { Cookie: 'sc_session=' + session } }), { DB: D1 })
  const captureFeedback = await complete.json()
  assert.equal(captureFeedback.result, 'catchSuccess')
  assert.equal(captureFeedback.catchUntil, catchUntil)
  assert.match(captureFeedback.message, /Capturaste/)
  assert.match(liveHtml, /data-live-reaction/)
  const syncCapture = capture => worker.fetch(new Request(base + '/api/sync', {
    method: 'POST', headers: { Authorization: 'Bearer ' + token },
    body: JSON.stringify({ viewers: [{ id: 'twitch:1', revision: 3, displayName: 'viewer',
      balls: { normal: 5, great: 0, ultra: 0, master: 0 }, collection: {},
      log: [{ at: 1, platform: 'twitch', action: '!catch great', result: 'escaped', capture }] }] })
  }), { DB: D1 })
  assert.equal((await syncCapture({ ball: 'great', remaining: -1 })).status, 400)
  assert.equal((await syncCapture({ ball: 'great', remaining: 0 })).status, 200)
  db.prepare("UPDATE viewer_progress SET payload = json_set(payload, '$.pokeDollars', 200, '$.balls.normal', 8) WHERE community_id = ? AND viewer_id = ?").run('stream', 'twitch:1')
  const updated = await readStatus()
  assert.equal(updated.balance, 200)
  assert.equal(updated.balls.normal, 8)
  const logPage = await worker.fetch(new Request(base + '/?community=stream&tab=log', {
    headers: { Cookie: 'sc_session=' + session }
  }), { DB: D1 })
  assert.doesNotMatch(await logPage.text(), /Registro de actividad/)
  const capsuleRoster = { ...abilitiesData.species, 35: { abilities: ['steadfast', 'friend-guard', 'first-aid'] } }
  const rosterRequest = (roster, authorization = 'Bearer ' + token) => worker.fetch(new Request(base + '/api/ability-roster', {
    method: 'PUT', headers: { Authorization: authorization }, body: JSON.stringify({ roster })
  }), { DB: D1 })
  assert.equal((await rosterRequest(capsuleRoster, '')).status, 401)
  assert.equal((await rosterRequest({ 35: capsuleRoster[35] })).status, 400)
  assert.equal((await rosterRequest(capsuleRoster)).status, 204)
  const beforeAbility = db.prepare('SELECT payload FROM viewer_progress WHERE viewer_id = ?').get('twitch:1').payload
  const capsuleViewer = { ...JSON.parse(beforeAbility), id: 'twitch:1', revision: 4,
    abilityCapsules: 1, pokeDollars: 20_000, collection: { Clefairy: 0 } }
  overwrite.run(JSON.stringify(capsuleViewer), 'twitch:1')
  await device('GET', undefined, { 'ability-capsule': 10_000 })
  const capsuleShop = await worker.fetch(new Request(base + '/?community=stream&tab=shop&section=keys', { headers: cookie }), { DB: D1 })
  assert.match(await capsuleShop.text(), /data-shop-product="ability-capsule"/)
  const card = () => worker.fetch(new Request(base + '/?community=stream&pokemon=Clefairy', { headers: cookie }), { DB: D1 })
  const sets = { ...defaultLearnsets, species: { ...defaultLearnsets.species, 35: {
    ...defaultLearnsets.species[35], moves: [...defaultLearnsets.species[35].moves, ['gravityanchor', 1]]
  } } }
  const custom = { learnsets: sets, tmlearn: { families: { 173: { standard: ['lifeoffering'], ancestral: [] } } } }
  const uploadConfig = (data, authorization = 'Bearer ' + token) => worker.fetch(new Request(base + '/api/game-data', {
    method: 'PUT', headers: { Authorization: authorization },
    body: JSON.stringify({ packed: gzipSync(JSON.stringify(data)).toString('base64') })
  }), { DB: D1 })
  assert.equal((await uploadConfig(custom, '')).status, 401)
  assert.equal((await uploadConfig({ learnsets: { species: {} } })).status, 400)
  assert.equal((await uploadConfig(custom)).status, 204)
  const liveSets = await worker.fetch(new Request(base + '/data/learnsets.json?community=stream'), { DB: D1 })
  assert.ok((await liveSets.json()).species[35].moves.some(([id]) => id === 'gravityanchor'))
  const otherSets = await worker.fetch(new Request(base + '/data/learnsets.json?community=other'), { DB: D1 })
  assert.deepEqual((await otherSets.json()).species[35], defaultLearnsets.species[35])
  const cardHtml = await (await card()).text()
  assert.match(cardHtml, /Habilidad activa[^]*<option value="first-aid">/)
  assert.match(cardHtml, /Ancla Gravitacional/)
  assert.match(cardHtml, /name="move" value="lifeoffering"/)
  const change = crypto.randomUUID()
  const changeAbility = ability => worker.fetch(new Request(base + '/live/action?community=stream&platform=twitch', {
    method: 'POST', headers: { ...cookie, Origin: base },
    body: new URLSearchParams({ id: change, action: 'changeAbility', pokemon: 'Clefairy', ability })
  }), { DB: D1 })
  assert.match((await changeAbility('sniper')).headers.get('Location'), /ability=abilityUnavailable/)
  assert.match((await changeAbility('first-aid')).headers.get('Location'), new RegExp('ability=' + change))
  assert.ok((await pollWeb()).some(action => action.command === '!ability first-aid Clefairy'))
  const abilityReceipt = await worker.fetch(new Request(base + '/api/web-game', {
    method: 'POST', headers: { Authorization: 'Bearer ' + token },
    body: JSON.stringify({ viewers: [{ id: change, result: 'abilityChanged',
      viewer: { ...capsuleViewer, abilityCapsules: 0, selectedAbilities: { Clefairy: 'first-aid' } } }] })
  }), { DB: D1 })
  assert.equal(abilityReceipt.status, 200)
  assert.match(await (await card()).text(), /Habilidad activa<\/strong> · Primeros Auxilios/)
  assert.match((await changeAbility('steadfast')).headers.get('Location'), /ability=abilityNoCapsule/)
  overwrite.run(beforeAbility, 'twitch:1')
  db.prepare("UPDATE viewer_progress SET revision = 3 WHERE viewer_id = 'twitch:1'").run()
  db.prepare('DELETE FROM web_game_actions WHERE id = ?').run(change)
  db.prepare('DELETE FROM community_game_data WHERE community_id = ?').run('stream')
  db.prepare("UPDATE viewer_progress SET payload = json_set(payload, '$.pokeDollars', 120000, '$.rareCandies', 3) WHERE viewer_id = ?").run('twitch:1')
  await device('GET', undefined, { 'poke-egg': 5000, 'legendary-tracker': 100000 })
  const channels = db.prepare('SELECT platforms FROM community_stream_status WHERE community_id = ?').get('stream').platforms
  db.prepare('UPDATE community_stream_status SET platforms = ? WHERE community_id = ?').run(JSON.stringify([{ provider: 'twitch', login: 'streamer', live: false }]), 'stream')
  const eggPage = await worker.fetch(new Request(base + '/?community=stream&tab=shop&section=eggs', { headers: cookie }), { DB: D1 })
  const eggHtml = await eggPage.text()
  assert.match(eggHtml, /assets\/items\/egg\.png[^]*data-shop-product="poke-egg"/)
  assert.match(eggHtml, /data-egg-cry><button[^>]+data-cry-toggle/)
  assert.doesNotMatch(eggHtml, /data-hatch-cry/)
  assert.equal((await readStatus()).online, true)
  const egg = crypto.randomUUID()
  const ticket = crypto.randomUUID()
  assert.match((await order(egg, 5000, 1, 'poke-egg')).headers.get('Location'), new RegExp('section=eggs&purchase=' + egg))
  const orderViewer = { id: 'twitch:1', revision: 4, displayName: 'viewer', pokeDollars: 115000, rareCandies: 3,
    collection: { Rattata: 0 }, balls: { normal: 8, great: 0, ultra: 0, master: 0 } }
  const hatch = { id: 19, name: 'Rattata', rarity: 'common', duplicate: true, xp: 15.75 }
  assert.equal((await device('POST', { viewers: [{ id: egg, result: 'purchased', viewer: orderViewer,
    hatch: { ...hatch, id: 150, name: 'Mewtwo', rarity: 'epic' } }] })).status, 400)
  const newReceipt = await device('POST', { viewers: [{ id: egg, result: 'purchased', viewer: orderViewer, hatch }] })
  assert.equal(newReceipt.status, 200, await newReceipt.text())
  status.searchParams.set('purchase', egg)
  assert.deepEqual((await readStatus()).hatch, { ...hatch, xp: 15 })
  const readCompletedShop = async (section, orderId) => (await worker.fetch(new Request(
    base + '/?community=stream&tab=shop&section=' + section + '&purchase=' + orderId, { headers: cookie }), { DB: D1 })).text()
  const completedReceipt = html => JSON.parse(html.match(/data-shop-completed="([^"]*)"/)[1].replaceAll('&quot;', '"'))
  for (let reload = 0; reload < 2; reload++) {
    assert.deepEqual(completedReceipt(await readCompletedShop('eggs', egg)), { ...hatch, xp: 15 })
  }
  assert.match((await order(crypto.randomUUID(), 5000, 1, 'poke-egg')).headers.get('Location'), /retry=1/)
  const acquired = Date.now()
  db.prepare("UPDATE viewer_progress SET payload = json_set(payload, '$.dexAcquired.Rattata', ?) WHERE viewer_id = 'twitch:1'").run(acquired)
  const dexUrl = base + '/?community=stream&tab=dex'
  const readDex = async () => (await worker.fetch(new Request(dexUrl, { headers: cookie }), { DB: D1 })).text()
  assert.match(await readDex(), /data-dex-new="19"/)
  const markSeen = await worker.fetch(new Request(base + '/dex/seen?community=stream&species=19&at=' + acquired, { method: 'POST', headers: { ...cookie, Origin: base } }), { DB: D1 })
  assert.equal(markSeen.status, 204)
  assert.doesNotMatch(await readDex(), /data-dex-new="19"/)
  assert.match((await order(ticket, 100000, 1, 'legendary-tracker')).headers.get('Location'), new RegExp('section=keys&purchase=' + ticket))
  assert.equal((await device('POST', { viewers: [{ id: ticket, result: 'purchased', viewer: { ...orderViewer, revision: 5, pokeDollars: 15000, legendaryTrackers: 1 } }] })).status, 200)
  const legendaryEgg = crypto.randomUUID()
  db.prepare("INSERT INTO shop_orders (id, community_id, viewer_id, item, created_at) VALUES (?, 'stream', 'twitch:1', 'poke-egg', ?)").run(legendaryEgg, Date.now())
  const hatchedLegend = { id: 150, name: 'Mewtwo', rarity: 'legendary', duplicate: false, xp: 0, rules: 5 }
  const legendaryViewer = { ...orderViewer, revision: 6, pokeDollars: 10000, legendaryTrackers: 1,
    collection: { Rattata: 0, Mewtwo: 0, Raticate: 0 }, eggPity: { rare: 0, epic: 0, legendary: 0 } }
  const finishEgg = hatch => device('POST', { viewers: [{ id: legendaryEgg, result: 'purchased', viewer: legendaryViewer, hatch }] })
  assert.equal((await finishEgg({ id: 20, name: 'Raticate', rarity: 'uncommon', duplicate: false, xp: 0, rules: 2 })).status, 400)
  assert.equal((await finishEgg(hatchedLegend)).status, 200)
  assert.deepEqual(JSON.parse(db.prepare("SELECT payload FROM viewer_progress WHERE viewer_id = 'twitch:1'").get().payload).eggPity, legendaryViewer.eggPity)
  const selectTeam = (pokemon1) => worker.fetch(new Request(base + '/battle-team?community=stream', {
    method: 'POST', headers: { ...cookie, Origin: base },
    body: new URLSearchParams({ pokemon0: 'Rattata', support0: 'pollenpuff', pokemon1 })
  }), { DB: D1 })
  assert.match((await selectTeam('Raticate')).headers.get('Location'), /team=saved/)
  assert.match((await selectTeam('Mewtwo')).headers.get('Location'), /team=saved/)
  const saveTeamMoves = await worker.fetch(new Request(base + '/moveset?community=stream&pokemon=Rattata&from=team', {
    method: 'POST', headers: { ...cookie, Origin: base, Accept: 'application/json' },
    body: new URLSearchParams({ move: 'tackle' })
  }), { DB: D1 })
  assert.equal(saveTeamMoves.status, 204)
  assert.deepEqual(JSON.parse(db.prepare('SELECT moves FROM viewer_movesets WHERE community_id = ? AND viewer_id = ? AND species_key = ?')
    .get('stream', 'twitch:1', 'Rattata').moves), { moves: ['tackle'], selectedAt: 1 })
  const loadTeams = await worker.fetch(new Request(base + '/api/movesets', {method:'POST',
    headers: { Authorization: 'Bearer ' + token }, body: JSON.stringify({ teams: ['twitch:1'] })
  }), { DB: D1 })
  const authTeamPage = () => worker.fetch(new Request(base + '/?community=stream&tab=team', { headers: cookie }), { DB: D1 })
  const teamHtml = await (await authTeamPage()).text()
  assert.match(teamHtml, /src="\/assets\/portal-static-v4\/battle-team\.js"/)
  assert.match(teamHtml, /class="team-portrait"[^>]*><img[^>]*pokemon-v1\/19\.png/)
  assert.doesNotMatch(teamHtml, /name="support[0-9]/)
  assert.deepEqual(await loadTeams.json(), { 'twitch:1': [{pokemon:'Rattata'}, {pokemon:'Mewtwo'}] })
  const saveSlots = fields => worker.fetch(new Request(base + '/battle-team?community=stream', {
    method: 'POST', headers: { ...cookie, Origin: base }, body: new URLSearchParams(fields)
  }), { DB: D1 })
  assert.match(teamHtml, /<select data-team-behaviour disabled/)
  const rolesFor = pokemon => worker.fetch(new Request(base + '/?' + new URLSearchParams({
    community: 'stream', pokemon, roles: '1'
  }), { headers: cookie }), { DB: D1 })
  const mewtwoRoles = await (await rolesFor('Mewtwo')).json()
  assert.ok(mewtwoRoles.roles.includes('auto'))
  assert.ok(!mewtwoRoles.roles.includes('support'))
  assert.equal((await rolesFor('Alolan Marowak')).status, 404)
  const alolaDex = await worker.fetch(new Request(base + '/?community=stream&tab=dex&region=alola', { headers: cookie }), { DB: D1 })
  assert.match(await alolaDex.text(), /pokemon-v1\/10115\.png[^>]*><strong>Alolan Marowak/)
  assert.match((await saveSlots({ pokemon0: 'Mewtwo', behaviour0: 'support' })).headers.get('Location'), /team=behaviour/)
  const fetchSlots = () => worker.fetch(new Request(base + '/api/movesets', {
    method: 'POST', headers: { Authorization: 'Bearer ' + token }, body: JSON.stringify({ teams: ['twitch:1'] })
  }), { DB: D1 }).then(response => response.json())
  const startTeamSave = statements.length
  const repeatedTeam = { pokemon0: 'Rattata', pokemon1: 'Rattata', movesEdited0: '1', move0: 'tackle', movesEdited1: '1', move1: 'tackle' }
  assert.match((await saveSlots(repeatedTeam)).headers.get('Location'), /team=saved/)
  assert.equal(statements.slice(startTeamSave).filter(sql => /^(INSERT|UPDATE|DELETE)\b/.test(sql)).length, 1)
  const afterFirstSave = db.prepare('SELECT total_changes() AS changes').get().changes
  assert.match((await saveSlots(repeatedTeam)).headers.get('Location'), /team=saved/)
  assert.equal(db.prepare('SELECT total_changes() AS changes').get().changes, afterFirstSave)
  assert.deepEqual((await fetchSlots())['twitch:1'], [
    { pokemon: 'Rattata', loadout: { moves: ['tackle'], selectedAt: 1 } },
    { pokemon: 'Rattata', loadout: { moves: ['tackle'], selectedAt: 1 } }
  ])
  assert.match((await saveSlots({ pokemon0: 'Rattata', movesEdited0: '1' })).headers.get('Location'), /team=moves/)
  assert.match((await saveSlots({ pokemon0: 'Rattata', pokemon1: 'Mewtwo', movesEdited0: '1', move0: 'hydro' })).headers.get('Location'), /team=moves/)
  assert.equal((await fetchSlots())['twitch:1'][1].pokemon, 'Rattata')
  assert.match((await saveSlots({ pokemon0: 'Mewtwo', pokemon1: 'Rattata' })).headers.get('Location'), /team=saved/)
  assert.deepEqual((await fetchSlots())['twitch:1'], [{ pokemon: 'Mewtwo' }, { pokemon: 'Rattata' }])
  assert.match((await selectTeam('Mewtwo')).headers.get('Location'), /team=saved/)
  assert.match((await saveSlots({ pokemon0: 'Rattata', item0: 'leftovers' })).headers.get('Location'), /team=item/)
  db.prepare("UPDATE viewer_progress SET payload = json_set(payload, '$.heldItems', json('[\"leftovers\"]')) WHERE viewer_id = 'twitch:1'").run()
  db.prepare('INSERT INTO viewer_held_items VALUES (?, ?, ?, ?)').run('stream', 'twitch:1', 'Rattata', 'leftovers')
  assert.deepEqual((await fetchSlots())['twitch:1'][0], { pokemon: 'Rattata', heldItem: 'leftovers' })
  const team = await (await authTeamPage()).text()
  assert.equal((team.match(/data-team-slot /g) ?? []).length, 4)
  assert.match(team, /name="item0"[^]*?<option value="leftovers" data-icon="[^"]+" data-group="battle" selected>/)
  assert.match((await saveSlots({ pokemon0: 'Mewtwo', item0: 'leftovers', pokemon2: 'Rattata', item2: '' })).headers.get('Location'), /team=saved/)
  assert.deepEqual((await fetchSlots())['twitch:1'], [
    { pokemon: 'Mewtwo', heldItem: 'leftovers' }, { pokemon: '' }, { pokemon: 'Rattata', heldItem: '' }
  ])
  const savedPayload = db.prepare("SELECT payload FROM viewer_progress WHERE viewer_id = 'twitch:1'").get().payload
  const largeAlbum = JSON.parse(savedPayload)
  Object.assign(largeAlbum.collection, Object.fromEntries(dexEntries.map(([id]) => [speciesName(id), 0])))
  largeAlbum.collection['Galarian Ponyta'] = 120 * 17 ** 2
  db.prepare("UPDATE viewer_progress SET payload = ? WHERE viewer_id = 'twitch:1'").run(JSON.stringify(largeAlbum))
  const rangedDex = await worker.fetch(new Request(base + '/?community=stream&region=all&minLevel=18&maxLevel=18', { headers: cookie }), { DB: D1 })
  const rangedHtml = await rangedDex.text()
  assert.match(rangedHtml, /data-dex-id="10162"[^>]*data-dex-levels="18"(?![^>]*data-dex-hidden)/)
  assert.match(rangedHtml, /data-dex-id="19"[^>]*data-dex-hidden/)
  const teamViews = await Promise.all(Array.from({ length: 12 }, authTeamPage))
  for (const response of teamViews) {
    assert.equal(response.status, 200)
    const html = await response.text()
    assert.equal((html.match(/id="team-pokemon-catalog"/g) ?? []).length, 1)
    assert.equal((html.match(/<option value="Galarian Ponyta"/g) ?? []).length, 1)
    assert.match(html, /<option value="Galarian Ponyta"[^>]*data-level="18"/)
  }
  assert.match((await saveSlots({ pokemon0: 'Galarian Ponyta' })).headers.get('Location'), /team=saved/)
  assert.match(await (await authTeamPage()).text(), /value="Galarian Ponyta"[^>]* selected>/)
  assert.match((await saveSlots({ pokemon0: 'Mewtwo', item0: 'leftovers', pokemon2: 'Rattata', item2: '' })).headers.get('Location'), /team=saved/)
  db.prepare("UPDATE viewer_progress SET payload = ? WHERE viewer_id = 'twitch:1'").run(savedPayload)
  const livePlan = db.prepare('EXPLAIN QUERY PLAN SELECT community_id, seen_at, platforms FROM community_stream_status ORDER BY seen_at DESC LIMIT 100').all()
  assert.ok(livePlan.some(row => row.detail.includes('USING INDEX community_stream_status_recent')))
  const creature = await worker.fetch(new Request(base + '/?community=stream&pokemon=Mewtwo', { headers: cookie }), { DB: D1 })
  const creatureHtml = await creature.text()
  assert.doesNotMatch(creatureHtml, /choose-held|\/held-item\?/)
  assert.match(creatureHtml, /Ver estadísticas Mega[^]*Mega Mewtwo Y/)
  assert.equal(JSON.parse(db.prepare('SELECT hatch FROM shop_orders WHERE id = ?').get(legendaryEgg).hatch).rarity, 'legendary')
  assert.match((await order(egg, 5000, 1, 'poke-egg')).headers.get('Location'), new RegExp('purchase=' + egg))
  const consumables = async () => (await worker.fetch(new Request(base + '/?community=stream&tab=inventory&pocket=key', {
    headers: cookie
  }), { DB: D1 })).text()
  const bag = await consumables()
  assert.match(bag, /rare-candy\.png[^]*Caramelo Raro[^]*×3/)
  assert.match(bag, /dowsing-machine\.png[^]*Legendary Tracker[^]*×1/)
  assert.match(bag, /key-stone\.png[^]*?<span>Megapiedra en bruto<\/span><strong>×0<\/strong>/)
  const beforeMaterial = db.prepare("SELECT payload FROM viewer_progress WHERE viewer_id = 'twitch:1'").get().payload
  db.prepare("UPDATE viewer_progress SET payload = json_patch(payload, ?) WHERE viewer_id = 'twitch:1'")
    .run(JSON.stringify({ materials: { 'raw-mega-stone': 3 } }))
  assert.match(await consumables(), /<span>Megapiedra en bruto<\/span><strong>×3<\/strong>/)
  db.prepare("UPDATE viewer_progress SET payload = ? WHERE viewer_id = 'twitch:1'").run(beforeMaterial)
  const eggPrices = { 'poke-egg': 5000, 'legendary-tracker': 100000 }
  await device('GET', undefined, eggPrices, true)
  assert.match((await order(crypto.randomUUID(), 5000, 5, 'poke-egg')).headers.get('Location'), /reason=quantity/)
  await device('GET', undefined, eggPrices, 2)
  db.prepare("UPDATE viewer_progress SET payload = json_set(payload, '$.pokeDollars', 55000) WHERE viewer_id = 'twitch:1'").run()
  const batchId = crypto.randomUUID()
  assert.equal((await order(crypto.randomUUID(), 5000, 2, 'poke-egg')).status, 400)
  assert.match((await order(batchId, 5000, 5, 'poke-egg')).headers.get('Location'), new RegExp('purchase=' + batchId))
  assert.ok(!(await (await device('GET', undefined, eggPrices, true)).json()).orders.some(entry => entry.id === batchId))
  assert.equal((await (await device('GET', undefined, eggPrices, 2)).json()).orders.find(entry => entry.id === batchId).quantity, 5)
  const batch = Array.from({ length: 5 }, (_, index) => index === 1
    ? { ...hatchedLegend, shiny: true } : { ...hatchedLegend, duplicate: true })
  const batchViewer = { ...legendaryViewer, revision: 7, pokeDollars: 30000,
    collection: { ...legendaryViewer.collection, 'Mewtwo ✦': 0 }, shinyCaptures: { 19: 7 } }
  const finishBatch = hatch => device('POST', { viewers: [{ id: batchId, result: 'purchased', viewer: batchViewer, hatch }] })
  assert.equal((await finishBatch(batch.slice(1))).status, 400)
  assert.equal((await finishBatch(batch)).status, 200)
  status.searchParams.set('purchase', batchId)
  assert.deepEqual((await readStatus()).hatch, batch.map(({ rules, ...entry }) => entry))
  assert.match(await readDex(), /Capturado 7\/20/)
  const mewtwoDex = await worker.fetch(new Request(dexUrl + '&q=mewtwo', { headers: cookie }), { DB: D1 })
  const visibleMewtwo = [...(await mewtwoDex.text()).matchAll(/<li class="slot [^]*?<\/li>/g)]
    .map(([card]) => card).find(card => !card.slice(0, card.indexOf('>')).includes(' data-dex-hidden'))
  assert.ok(visibleMewtwo)
  assert.doesNotMatch(visibleMewtwo, /class="dex-capture-progress"/)
  db.prepare('UPDATE community_stream_status SET platforms = ? WHERE community_id = ?').run(channels, 'stream')
  const requestTracker = () => worker.fetch(new Request(base + '/live/action?community=stream&platform=twitch', {
    method: 'POST', headers: { ...cookie, Origin: base },
    body: new URLSearchParams({ id: crypto.randomUUID(), action: 'tracker' })
  }), { DB: D1 })
  assert.match((await requestTracker()).headers.get('Location'), /game=cooldown/)
  db.prepare('UPDATE web_game_actions SET finished_at = ? WHERE finished_at IS NOT NULL').run(Date.now() - 6000)
  const trackerAction = await requestTracker()
  assert.equal(trackerAction.status, 303)
  assert.ok((await pollWeb()).some(action => action.command === '!legendaryticket'))
  db.prepare('UPDATE shop_orders SET created_at = 1 WHERE result IS NOT NULL').run()
  const megaPrices = { ...eggPrices, 'mega-bracelet': 100_000, 'gem-fairy': 71_000_000 }
  assert.equal((await device('GET', undefined, megaPrices, 2)).status, 200)
  assert.equal((await order(crypto.randomUUID(), 50_000, 1, 'raw-mega-stone')).status, 400)
  const rawMaterials = { 'raw-mega-stone': 1, 'gem-fairy': 1, 'gem-psychic': 1 }
  db.prepare("UPDATE viewer_progress SET payload = json_set(payload, '$.materials', json(?)) WHERE viewer_id = 'twitch:1'").run(JSON.stringify(rawMaterials))
  const craftPage = await worker.fetch(new Request(base + '/?community=stream&tab=craft&section=keystones', { headers: cookie }), { DB: D1 })
  assert.match(await craftPage.text(), /Gardevoirita[^]*?Megapiedra en bruto<\/span><strong>1\/1/)
  const craftId = crypto.randomUUID()
  const craft = await worker.fetch(new Request(base + '/shop/buy?' + new URLSearchParams({
    community: 'stream', item: 'mega-stone-282', price: 0, order: craftId
  }), { method: 'POST', headers: { ...cookie, Origin: base } }), { DB: D1 })
  assert.match(craft.headers.get('Location'), /tab=craft&section=keystones&purchase=/)
  assert.ok((await (await device('GET', undefined, megaPrices, 2)).json()).orders.some(row => row.id === craftId && row.price === 0))
  const craftedViewer = { ...batchViewer, revision: 8, materials: {}, heldItems: ['mega-stone-282'], megaBracelet: true }
  assert.equal((await device('POST', { viewers: [{ id: craftId, result: 'purchased', viewer: craftedViewer }] })).status, 200)
  assert.ok(JSON.parse(db.prepare("SELECT payload FROM viewer_progress WHERE viewer_id = 'twitch:1'").get().payload).heldItems.includes('mega-stone-282'))
  db.prepare('UPDATE shop_orders SET created_at = 1 WHERE id = ?').run(craftId)
  const oldPending = crypto.randomUUID()
  const oldDispatched = crypto.randomUUID()
  const insertOld = db.prepare('INSERT INTO shop_orders (id, community_id, viewer_id, item, created_at, dispatched_at) VALUES (?, ?, ?, ?, ?, ?)')
  insertOld.run(oldPending, 'stream', 'twitch:1', 'poke-ball', Date.now() - 121000, null)
  insertOld.run(oldDispatched, 'stream', 'kick:999', 'poke-ball', Date.now() - 700000, Date.now() - 610000)
  const recoveredOrder = crypto.randomUUID()
  assert.match((await order(recoveredOrder, 100, 1)).headers.get('Location'), new RegExp('purchase=' + recoveredOrder))
  assert.equal(db.prepare('SELECT result FROM shop_orders WHERE id = ?').get(oldPending).result, 'expired')
  assert.equal(db.prepare('SELECT result FROM shop_orders WHERE id = ?').get(oldDispatched).result, null)
  await device('GET', undefined, { 'poke-ball': 100 })
  assert.equal(db.prepare('SELECT result FROM shop_orders WHERE id = ?').get(oldDispatched).result, 'review')
  assert.ok(db.prepare('SELECT dispatched_at FROM shop_orders WHERE id = ?').get(recoveredOrder).dispatched_at)
  const mixed = await device('POST', { viewers: [
    { id: recoveredOrder, result: 'purchased', viewer: { ...orderViewer, id: 'twitch:9' } },
    { id: oldDispatched, result: 'funds' }
  ] })
  assert.deepEqual(await mixed.json(), { received: [oldDispatched] })
  assert.equal(db.prepare('SELECT result FROM shop_orders WHERE id = ?').get(recoveredOrder).result, null)
  assert.equal(db.prepare('SELECT result FROM shop_orders WHERE id = ?').get(oldDispatched).result, 'funds')
  db.prepare('DELETE FROM shop_orders WHERE id = ?').run(oldDispatched)
  await device('POST', { viewers: [{ id: recoveredOrder, result: 'funds' }] })
  const burst = db.prepare("INSERT INTO shop_orders (id, community_id, viewer_id, item, created_at, result) VALUES (?, 'stream', 'twitch:1', 'poke-ball', ?, 'funds')")
  for (let index = 0; index < 8; index++) burst.run(crypto.randomUUID(), Date.now())
  assert.match((await order(crypto.randomUUID(), 100, 1)).headers.get('Location'), /retry=1/)
  const adminUrl = base + '/admin?community=stream'
  const authAdmin = (url, headers = cookie) => worker.fetch(new Request(url, { headers }), { DB: D1 })
  assert.equal((await authAdmin(adminUrl, {})).status, 401)
  assert.equal((await authAdmin(adminUrl)).status, 403)
  db.prepare('INSERT INTO community_owners VALUES (?, ?, ?)').run('1', 'stream', hash)
  assert.equal((await authAdmin(base + '/admin?community=another')).status, 403)
  assert.equal((await authAdmin(adminUrl)).status, 200)
  const pollAdmin = async () => (await (await worker.fetch(new Request(base + '/api/shop', {
    headers: { Authorization: 'Bearer ' + token, 'X-Admin-Actions': '1' }
  }), { DB: D1 })).json()).adminActions
  assert.deepEqual(await pollAdmin(), [])
  const adminId = crypto.randomUUID()
  const adminPost = origin => worker.fetch(new Request(adminUrl, { method: 'POST',
    headers: { ...cookie, Origin: origin }, body: new URLSearchParams({ id: adminId, type: 'grant', viewer: 'twitch:1', kind: 'money', amount: '5000' })
  }), { DB: D1 })
  assert.equal((await adminPost('https://other.test')).status, 403)
  assert.match((await adminPost(base)).headers.get('Location'), /status=queued/)
  assert.deepEqual(await pollAdmin(), [{ id: adminId, type: 'grant', viewerId: 'twitch:1', kind: 'money', item: '', amount: 5000 }])
  const ackAdmin = await worker.fetch(new Request(base + '/api/admin-actions', { method: 'POST',
    headers: { Authorization: 'Bearer ' + token }, body: JSON.stringify({ viewers: [{ id: adminId, result: 'done' }] })
  }), { DB: D1 })
  assert.deepEqual(await ackAdmin.json(), { received: [adminId] })
  assert.deepEqual(await pollAdmin(), [])
  const ruleForm = new FormData()
  const rulesId = crypto.randomUUID()
  for (const [key, value] of Object.entries({ id: rulesId, type: 'speciesRules', kind: 'catch' })) ruleForm.set(key, value)
  ruleForm.set('rules', new Blob([JSON.stringify({ species: { 19: { rate: 120, percentages: [40, 60, 90] } } })]), 'catch-rates.json')
  const rulesRequest = headers => worker.fetch(new Request(adminUrl, { method: 'POST', headers, body: ruleForm }), { DB: D1 })
  assert.equal((await rulesRequest({ Origin: base })).status, 401)
  assert.equal((await rulesRequest({ ...cookie, Origin: 'https://other.test' })).status, 403)
  assert.match((await rulesRequest({ ...cookie, Origin: base })).headers.get('Location'), /status=queued/)
  assert.deepEqual(await pollAdmin(), [{ id: rulesId, type: 'speciesRules', kind: 'catch', rules: { species: { 19: { rate: 120, percentages: [40, 60, 90] } } } }])
  db.prepare('DELETE FROM community_owners WHERE community_id = ?').run('stream')
  const luckyHeaders = { Authorization: 'Bearer ' + token, 'X-Shop-Prices': JSON.stringify({ 'lucky-ball': 7500 }),
    'X-Shop-Quantity': '3', 'X-Lucky-Ball-Skin': 'classic' }
  const luckyDevice = () => worker.fetch(new Request(base + '/api/shop', { headers: luckyHeaders }), { DB: D1 })
  db.prepare("DELETE FROM shop_orders WHERE community_id = 'stream'").run()
  const luckyViewer = { ...JSON.parse(db.prepare("SELECT payload FROM viewer_progress WHERE viewer_id = 'twitch:1'").get().payload), pokeDollars: 50_000 }
  db.prepare("UPDATE viewer_progress SET payload = ? WHERE viewer_id = 'twitch:1'").run(JSON.stringify(luckyViewer))
  await luckyDevice()
  const luckyId = crypto.randomUUID()
  assert.match((await order(luckyId, 7500, 1, 'lucky-ball')).headers.get('Location'), new RegExp(luckyId))
  assert.match((await order(luckyId, 7500, 1, 'lucky-ball')).headers.get('Location'), new RegExp(luckyId))
  const luckyOrders = (await (await luckyDevice()).json()).orders
  assert.equal(luckyOrders.length, 1)
  assert.equal(luckyOrders[0].id, luckyId)
  const luckyReceipt = { id: luckyId, result: 'purchased', spins: [{ index: 1 }], credits: 0,
    viewer: { ...luckyViewer, id: 'twitch:1', revision: 1000, pokeDollars: 42_500,
      balls: { ...luckyViewer.balls, normal: luckyViewer.balls.normal + 5 }, luckyBall: { credits: 0, misses: 1, eggs: {} } } }
  beforeShopCommit = async () => {
    assert.equal((await device('POST', { viewers: [luckyReceipt] })).status, 200)
  }
  const delayedLuckyReceipt = await worker.fetch(new Request(base + '/api/shop', {
    method: 'POST', headers: { ...luckyHeaders, 'X-Progress-Ack': '1' },
    body: JSON.stringify({ viewers: [{ ...luckyReceipt, viewer: { ...luckyReceipt.viewer, revision: 1001, pokeDollars: 35_000 } }] })
  }), { DB: D1 })
  assert.deepEqual(await delayedLuckyReceipt.json(), { received: [luckyId], synced: [] })
  assert.equal((await device('POST', { viewers: [luckyReceipt] })).status, 200)
  const luckyStatus = await worker.fetch(new Request(base + '/shop/status?community=stream&purchase=' + luckyId,
    { headers: { Cookie: 'sc_session=' + session } }), { DB: D1 })
  const lucky = await luckyStatus.json()
  assert.equal(lucky.balance, 42_500)
  assert.deepEqual(lucky.luckyBall, { spins: [{ index: 1 }], credits: 0 })
  for (let reload = 0; reload < 2; reload++) {
    assert.deepEqual(completedReceipt(await readCompletedShop('lucky', luckyId)), lucky.luckyBall)
  }
  const luckyPage = await worker.fetch(new Request(base + '/?community=stream&tab=shop&section=lucky',
    { headers: { Cookie: 'sc_session=' + session } }), { DB: D1 })
  const luckyHtml = await luckyPage.text()
  assert.match(luckyHtml, /class="lucky-wheel" aria-hidden="true" data-skin="classic"/)
  assert.match(luckyHtml, /lucky-ball-v2\.css/)
  assert.match(luckyHtml, /class="lucky-sector" style="left:50%;top:10%"/)
  assert.equal((luckyHtml.match(/--phase:/g) ?? []).length, 32)

  const syncProgress = (body, enabled = '1') => worker.fetch(new Request(base + '/api/sync', {
    method: 'POST', headers: diagnosticAuth, body: JSON.stringify(body)
  }), { DB: D1, SC_PASSIVE_PROGRESS: enabled })
  const currentViewer = db.prepare("SELECT revision, payload FROM viewer_progress WHERE community_id = 'stream' AND viewer_id = 'twitch:1'")
  const effectiveViewer = db.prepare("SELECT revision, payload FROM viewer_public_progress WHERE community_id = 'stream' AND viewer_id = 'twitch:1'")
  const initialProgress = currentViewer.get()
  const lookupPlan = db.prepare(`EXPLAIN QUERY PLAN
    SELECT p.payload FROM account_identities i CROSS JOIN viewer_public_progress p ON p.viewer_id = i.viewer_id
    WHERE p.community_id = ? AND i.account_id = ? AND i.detached_at IS NULL`)
    .all('stream', 'viewer-account').map(row => row.detail).join('\n')
  assert.match(lookupPlan, /SEARCH i USING INDEX account_identities_by_account/)
  assert.match(lookupPlan, /SEARCH p USING INDEX .*community_id=\? AND viewer_id=\?/)
  assert.match(lookupPlan, /SEARCH c USING PRIMARY KEY/)
  const snapshot = { ...JSON.parse(initialProgress.payload), id: 'twitch:1', revision: initialProgress.revision + 1 }
  const patch = { id: snapshot.id, generation: 0, revision: snapshot.revision, fields: { pokeDollars: 32100 } }
  const applyPatch = async change => {
    const response = await syncProgress({ passive: [change] })
    const body = await response.json()
    assert.equal(response.status, 200, JSON.stringify({ body, change }))
    return body.received
  }
  assert.equal((await syncProgress({ passive: [patch] }, '0')).status, 400)
  assert.equal((await syncProgress({ passive: [{ ...patch, fields: { collection: {} } }] })).status, 400)
  assert.equal((await syncProgress({ passive: [{ ...patch, fields: { metrics: { wins: -1 } } }] })).status, 400)
  assert.equal((await syncProgress({ passive: [{ ...patch, fields: { metrics: { unrelated: 1 } } }] })).status, 400)
  assert.deepEqual(await applyPatch({ ...patch, revision: patch.revision + 1 }), [])
  assert.deepEqual(await applyPatch({ ...patch, fields: { collection: { 'unowned test species': 120 } } }), [])
  assert.deepEqual(await applyPatch(patch), [{ id: patch.id, revision: patch.revision }])
  assert.deepEqual(currentViewer.get(), initialProgress)
  assert.equal(JSON.parse(effectiveViewer.get().payload).pokeDollars, 32100)
  assert.equal((await syncProgress({ viewers: [snapshot] })).status, 200)
  assert.deepEqual(currentViewer.get(), initialProgress)
  const nextSnapshot = { ...snapshot, revision: patch.revision + 1, pokeDollars: 31900 }
  assert.equal((await syncProgress({ viewers: [nextSnapshot] })).status, 200)
  assert.deepEqual(await applyPatch(patch), [{ id: patch.id, revision: patch.revision }])
  assert.equal(JSON.parse(effectiveViewer.get().payload).pokeDollars, 31900)
  await applyPatch({ ...patch, revision: nextSnapshot.revision + 1, fields: { master: 2, metrics: { wins: 7, losses: 2 } } })
  await applyPatch({ ...patch, revision: nextSnapshot.revision + 2, fields: { metrics: { summonMinutes: 120 } } })
  assert.equal(JSON.parse(effectiveViewer.get().payload).balls.master, 2)
  assert.equal(JSON.parse(effectiveViewer.get().payload).pokeDollars, 31900)
  const summary = await worker.fetch(new Request(base + '/?community=stream&tab=overview', { headers: cookie }), { DB: D1 })
  assert.match(await summary.text(), /Victorias<\/dt><dd>7<\/dd>[^]*Derrotas<\/dt><dd>2<\/dd>[^]*Tiempo invocado<\/dt><dd>2 h 0 min/)
  const rollback = (await readFile(new URL('./rollback-passive-progress.sql', import.meta.url), 'utf8'))
    .split(';').map(sql => sql.trim()).filter(Boolean)
  const foldProgress = async () => (await D1.batch(rollback.map(sql => D1.prepare(sql).bind('stream'))))
    .map(result => result.meta.changes)
  assert.deepEqual(await foldProgress(), [1, 1])
  assert.deepEqual(await foldProgress(), [0, 0])
  assert.deepEqual(currentViewer.get(), effectiveViewer.get())
  await applyPatch({ ...patch, revision: currentViewer.get().revision + 1 })

  const confirmPage = await worker.fetch(new Request(base + '/auth/delete', { headers: { Cookie: 'sc_session=' + session } }), { DB: D1 })
  const confirmationCookie = confirmPage.headers.getSetCookie().find(item => item.startsWith('sc_delete=')).split(';')[0]
  const nonce = confirmationCookie.slice('sc_delete='.length).split('.')[0]
  const deleteWith = body => worker.fetch(new Request(base + '/auth/delete', {
    method: 'POST', headers: { Origin: base, Cookie: 'sc_session=' + session + '; ' + confirmationCookie }, body: new URLSearchParams(body)
  }), { DB: D1 })
  assert.match((await deleteWith({ nonce, confirm: 'incorrect' })).headers.get('Location'), /auth\/delete/)
  assert.match((await deleteWith({ nonce, confirm: 'ELIMINAR' })).headers.get('Location'), /deleted=1/)
  assert.equal(db.prepare('SELECT payload FROM community_passive_progress').get().payload, '{}')
  const upload = (generation, revision = 30) => worker.fetch(new Request(base + '/api/sync', { method: 'POST', headers: { Authorization: 'Bearer ' + token },
    body: JSON.stringify({ viewers: [{ id: 'twitch:1', revision, generation, displayName: 'viewer', balls: { normal: 5, great: 0, ultra: 0, master: 0 }, collection: {} }] })
  }), { DB: D1 })
  assert.equal((await upload()).status, 200)
  assert.equal(db.prepare('SELECT COUNT(*) AS count FROM viewer_progress').get().count, 0)
  assert.equal(db.prepare('SELECT COUNT(*) AS count FROM shop_orders').get().count, 0)
  const privacy = await worker.fetch(new Request(base + '/api/privacy', { headers: { Authorization: 'Bearer ' + token } }), { DB: D1 })
  assert.deepEqual(await privacy.json(), { viewers: ['twitch:1'], erasures: [{ viewer_id: 'twitch:1', generation: 1, active: 0 }] })
  const linkVersion = () => db.prepare('SELECT revision FROM identity_link_revision WHERE id = 1').get().revision
  const beforeUnlinkedSignIn = linkVersion()
  await signIn(D1, { viewerId: 'kick:2', login: 'viewer' })
  assert.equal(linkVersion(), beforeUnlinkedSignIn)
  const account = db.prepare("SELECT account_id FROM account_identities WHERE viewer_id = 'kick:2'").get().account_id
  assert.ok(await signIn(D1, { viewerId: 'twitch:1', login: 'viewer' }, account))
  const linkedVersion = linkVersion()
  assert.ok(linkedVersion > beforeUnlinkedSignIn)
  const refreshLinks = async revision => (await worker.fetch(new Request(base + '/api/stream-status', {
    method: 'POST', headers: { ...diagnosticAuth, 'X-App-Maintenance': '1', 'X-Identity-Version': String(revision) },
    body: JSON.stringify({ viewers: [] })
  }), { DB: D1 })).json()
  assert.equal((await refreshLinks(linkedVersion)).links, undefined)
  assert.deepEqual((await refreshLinks(beforeUnlinkedSignIn)).links, [])
  assert.equal(db.prepare("SELECT generation FROM erased_viewers WHERE viewer_id = 'twitch:1'").get().generation, 2)
  assert.equal(db.prepare("SELECT account_id FROM account_identities WHERE viewer_id = 'twitch:1'").get().account_id, account)
  assert.equal((await upload()).status, 200)
  assert.equal((await upload(1)).status, 200)
  assert.equal(db.prepare('SELECT COUNT(*) AS count FROM viewer_progress').get().count, 0)
  assert.equal((await upload(2, 1)).status, 200)
  const refreshedLinks = await refreshLinks(linkedVersion)
  assert.ok(refreshedLinks.identityRevision > linkedVersion)
  assert.deepEqual(refreshedLinks.links.map(({ kickId, twitchId }) => ({ kickId, twitchId })), [{ kickId: 'kick:2', twitchId: 'twitch:1' }])
  assert.equal((await upload(undefined, 99)).status, 200)
  assert.equal(db.prepare('SELECT revision FROM viewer_progress').get().revision, 1)
  const newToken = 'c'.repeat(64)
  const newHash = createHash('sha256').update(newToken).digest('hex')
  const reset = await worker.fetch(new Request(base + '/api/devices/reset', { method: 'POST', headers: {
    Authorization: 'Bearer ' + token, 'X-Device-Fingerprint': newHash
  } }), { DB: D1 })
  assert.equal(reset.status, 204)
  assert.equal(db.prepare('SELECT COUNT(*) AS count FROM viewer_progress').get().count, 0)
  assert.equal((await upload(2, 99)).status, 401)
  assert.equal(db.prepare('SELECT COUNT(*) AS count FROM community_passive_progress').get().count, 0)
  const recovery = await worker.fetch(new Request(base + '/api/devices/status', {
    headers: { Authorization: 'Bearer ' + newToken }
  }), { DB: D1 })
  assert.deepEqual(await recovery.json(), { community: 'stream' })
})

test('Web item icons resolve to bundled PNGs, including Lucky Ball and mega stones', async () => {
  const { itemImage } = await import('./item-icons.js')
  const { shopItems } = await import('../ui/shop.js')
  const { heldItems } = await import('../ui/held-items.js')
  const { megaForms } = await import('../ui/megas.js')
  const { prizes } = await import('../ui/lucky-ball.js')
  const ids = [...Object.keys(shopItems), ...Object.keys(heldItems), ...Object.keys(megaForms),
    ...prizes.map(p => p.icon).filter(Boolean), 'rare-candy', 'dowsing-machine', 'stardust', 'protein', 'tm-normal', 'key-stone']
  for (const path of new Set(ids.map(itemImage))) {
    assert.match(path, /^\/assets\/(items\/)?[a-z0-9-]+\.png$/)
    const bytes = await readFile(new URL('./public' + path, import.meta.url))
    assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', path)
  }
})
