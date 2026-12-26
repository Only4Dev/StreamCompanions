import { sharesRegionalBase } from '../ui/evolution.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { runInNewContext } from 'node:vm'
import { sessionKey } from './auth.js'
import { regionalSpecies } from '../ui/regional-species.js'
import { portal } from './portal.js'
import { moveBaseReach, moves } from '../dev/battle.js'

test('egg previews share the player and serve a cacheable Three.js browser bundle', async () => {
  for (const [path, marker] of [['/assets/hatch-player.js', 'revealHatches'], ['/assets/hatch-space.js', 'playHatchSpace']]) {
    const url = new URL('https://example.test' + path)
    const response = await portal(new Request(url), url, {})
    const source = await response.text()
    assert.equal(response.status, 200)
    assert.match(response.headers.get('Content-Type'), /javascript/)
    const module = await import('data:text/javascript,' + encodeURIComponent(source))
    assert.equal(typeof module[marker], 'function')
  }
  const url = new URL('https://example.test/assets/three-hatch-r187.js')
  const response = await portal(new Request(url), url, {})
  assert.match(response.headers.get('Cache-Control'), /immutable/)
  assert.match(await response.text(), /WebGLRenderer/)
})

const wikiDb = { prepare: () => ({ bind: () => ({
  first: async () => ({ account_id: 'fixture' }), all: async () => ({ results: [] })
}) }) }
const wikiRequest = url => new Request(url, { headers: { Cookie: 'sc_session=' + 'a'.repeat(64) } })

test('the community move wiki filters by type and category and reports actual engine range', async () => {
  const url = new URL('https://example.test/wiki/movimientos?community=tempo&tipo=dark&categoria=special&q=darkpulse')
  const response = await portal(wikiRequest(url), url, { DB: wikiDb })
  assert.equal(response.status, 200)
  const html = await response.text()
  assert.match(html, /Pulso Umbrío/)
  assert.doesNotMatch(html, /Triturar/)
  assert.match(html, new RegExp('Alcance</dt><dd>' + moveBaseReach(moves.darkpulse) + '</dd>'))
  const support = new URL('https://example.test/wiki?community=tempo&categoria=support&q=healcircle')
  const supportHtml = await (await portal(wikiRequest(support), support, { DB: wikiDb })).text()
  assert.match(supportHtml, /Círculo Curativo/)
  assert.match(supportHtml, /Solo afecta al equipo del mismo viewer/)
  const veil = new URL('https://example.test/wiki/movimientos?community=tempo&q=auroraveil')
  const veilHtml = await (await portal(wikiRequest(veil), veil, { DB: wikiDb })).text()
  assert.match(veilHtml, /Impide nuevos estados alterados al equipo durante 5 s/)
  assert.doesNotMatch(veilHtml, /Escudo por aliado/)
})

test('the wiki and catalog distinguish dragon auras from Protection', async () => {
  const url = new URL('https://example.test/wiki/movimientos?community=tempo&q=dragonfireaura')
  const html = await (await portal(wikiRequest(url), url, { DB: wikiDb })).text()
  assert.match(html, /Aumenta un 10% el daño del equipo/)
  assert.doesNotMatch(html, /Bloquea golpes/)
  const catalog = new URL('https://example.test/data/moves.json')
  const { ataques } = await (await portal(new Request(catalog), catalog, {})).json()
  assert.match(ataques.dragonfireaura.descripcion, /Aumenta un 10% el daño del equipo/)
  assert.doesNotMatch(ataques.dragonfireaura.descripcion, /Bloquea golpes/)
  assert.match(ataques.guard.descripcion, /Bloquea golpes durante 0,85 s/)
})

test('the wiki keeps community tabs and exposes the categorized move catalog', async () => {
  const wiki = new URL('https://example.test/wiki/movimientos?community=tempo&region=alola&q=calmmind')
  const html = await (await portal(wikiRequest(wiki), wiki, { DB: wikiDb })).text()
  assert.match(html, /community=tempo&amp;tab=dex&amp;region=alola/)
  assert.match(html, /name="community" value="tempo"/)
  assert.match(html, /name="region" value="alola"/)
  assert.match(html, /Paz Mental/)
  assert.match(html, /10% por nivel/)
  const url = new URL('https://example.test/data/moves.json')
  const data = await (await portal(new Request(url), url, {})).json()
  assert.equal(data.total, Object.keys(moves).length)
  assert.deepEqual(data.ataques.calmmind.niveles, { specialAttack: 1, specialDefense: 1 })
  assert.ok(data.categorias.jefe.includes('raidcannons'))
  assert.ok(data.categorias.tmAncestral.includes('ancestralmeteor'))
  assert.ok(data.categorias.apoyo.includes('healpulse'))
  assert.doesNotMatch(html, /download="moves.json"|name="origen"/)
  assert.equal((await portal(new Request(wiki), wiki, {})).headers.get('Location'), '/')
  const all = new URL('https://example.test/wiki/movimientos?community=tempo')
  const full = await (await portal(wikiRequest(all), all, { DB: wikiDb })).text()
  const shown = [...full.matchAll(/data-move-id="([^"]+)"/g)].map(match => match[1]).sort()
  assert.deepEqual(shown, Object.keys(moves).sort())
  assert.match(full, /Primer pulso · Parálisis/)
  assert.match(full, /Interrumpe la preparación de movimientos de apoyo/)
})

test('two Twitch sign-in attempts each retain their own flow cookie', async () => {
  const env = { TWITCH_WEB_CLIENT_ID: 'fixture-client', TWITCH_WEB_CLIENT_SECRET: 'fixture-value' }
  const start = new URL('https://example.test/auth/twitch')
  const results = await Promise.all([portal(new Request(start), start, env), portal(new Request(start), start, env)])
  const states = results.map(result => new URL(result.headers.get('Location')).searchParams.get('state'))
  assert.notEqual(states[0], states[1])
  for (const [index, result] of results.entries()) {
    assert.ok(result.headers.getSetCookie()[0].startsWith('sc_flow_twitch_' + states[index] + '='))
  }
})

test('a signed-in viewer can save unlocked moves for an owned variant only', async () => {
  let saved
  const env = { DB: { prepare(sql) {
    return { bind(...args) {
      if (sql.startsWith('SELECT s.viewer_id')) return { first: async () => ({ viewer_id: 'twitch:123', account_id: 'owner' }) }
      if (sql.includes('community_game_data')) return { all: async () => ({ results: [] }) }
      if (sql.startsWith('SELECT seen_at, prices') || sql.includes('community_ability_rosters')) return { first: async () => null }
      if (sql.startsWith('SELECT p.community_id, p.viewer_id, p.payload')) return { first: async () => ({
        community_id: 'channel', viewer_id: 'twitch:123',
        payload: JSON.stringify({ collection: { Rattata: 0, Charmander: 30 ** 2 * 120, Charizard: 30 ** 2 * 120,
          Dreepy: 15 ** 2 * 120, Drakloak: 15 ** 2 * 120 }, tmFragments: 1, tmMoves: { 4: ['flareblitz'] } })
      }) }
      if (sql.startsWith('SELECT moves')) return { first: async () => saved ? { moves: saved[3] } : null }
      return { run: async () => { saved = args; return { meta: { changes: 1 } } } }
    } }
  } } }
  const session = 'a'.repeat(64)
  const headers = { Cookie: 'sc_session=' + session, Origin: 'https://example.test' }
  const save = (pokemon, move, ultimates = []) => {
    const url = new URL('https://example.test/moveset?community=channel&pokemon=' + encodeURIComponent(pokemon))
    const fields = new URLSearchParams({ move })
    for (const key of ultimates) fields.append('ultimate', key)
    return portal(new Request(url, { method: 'POST', headers, body: fields.toString() }), url, env)
  }
  assert.equal((await save('Rattata ✦', 'tackle')).status, 404)
  assert.equal((await save('Rattata', 'hydro')).status, 400)
  const empty = new URL('https://example.test/moveset?community=channel&pokemon=Rattata')
  assert.equal((await portal(new Request(empty, { method: 'POST', headers, body: '' }), empty, env)).status, 400)
  const response = await save('Rattata', 'tackle')
  assert.equal(response.status, 303)
  assert.deepEqual(saved, ['channel', 'twitch:123', 'Rattata', '{"moves":["tackle"],"selectedAt":1}', 'twitch:123', 'owner', session, await sessionKey(session), saved.at(-1)])
  const url = new URL(response.headers.get('Location'), 'https://example.test')
  const summary = await portal(new Request(url, { headers }), url, env)
  const summaryHtml = await summary.text()
  assert.match(summaryHtml, /Rattata.*Ataques.*data-active-moves="tackle".*Placaje.*Ataques guardados/)
  assert.match(summaryHtml, /CD 1,1 s · PP 20/)
  assert.match(summaryHtml, /Físico · BP/)
  assert.match(summaryHtml, /Saldo actual: <strong data-shop-wallet="0">\$0<\/strong>/)
  assert.match(summaryHtml, /Puedes comprar cuando la app del streamer esté conectada y el juego activo/)
  assert.equal((await save('Charizard', 'ember', ['ultimate-fire', 'ultimate-flying'])).status, 400)
  assert.equal((await save('Charmander', 'ember', ['ultimate-flying'])).status, 400)
  assert.equal((await save('Charizard', 'ember', ['ultimate-ice'])).status, 400)
  const dual = await save('Charizard', 'ember', ['ultimate-flying'])
  assert.equal(dual.status, 303)
  assert.deepEqual(JSON.parse(saved[3]), { moves: ['ember'], ultimate: 'ultimate-flying', selectedAt: 31 })
  const dualUrl = new URL(dual.headers.get('Location'), url)
  const duelSummary = await portal(new Request(dualUrl, { headers }), dualUrl, env)
  const html = await duelSummary.text()
  assert.match(html, /value="ultimate-fire">/)
  assert.match(html, /value="ultimate-flying" selected/)
  assert.match(html, /data-move-filter="melee"/)
  assert.match(html, /data-move-filter="support"/)
  assert.match(html, /class="tm-unlock" form="learn-[^"]+" disabled/)
  assert.match(html, /ancestral-icon[^]*?Desbloquear · 5 fragmentos ancestrales/)
  assert.match(html, /Discos TM · 0 \| Fragmentos ancestrales · 1/)
  assert.match(html, /No tienes discos TM\./)
  assert.match(html, /Fragmentos que faltan · 4/)
  assert.match(html, /name="move" value="flareblitz"/)
  assert.equal((await save('Charmander', 'flareblitz')).status, 303)
  assert.equal((await save('Charizard', 'ancestraltempest')).status, 400)
  const familyUrl = new URL('https://example.test/?community=channel&region=galar&pokemon=Dreepy')
  const family = await portal(new Request(familyUrl, { headers }), familyUrl, env)
  const familyHtml = await family.text()
  assert.match(familyHtml, /aria-current="page">Dreepy.*pokemon=Drakloak.*family-form locked[^>]*>Dragapult/)
  assert.match(familyHtml, /Nivel compartido de la línea · Nv. 16/)
  assert.match(familyHtml, /name="move"/)
  assert.match(familyHtml, /Se aprende al Nv\. 31/)
})

test('a training receipt is fetched on connection and on its own event', async () => {
  const url = new URL('https://example.test/assets/training.js')
  const script = await (await portal(new Request(url), url, {})).text()
  const timers = new Map()
  let socket
  let fetched = 0
  let reloads = 0
  let finished = false
  const receipt = { dataset: { trainingReceipt: '/live/status?community=test&platform=twitch&game=expected' } }
  runInNewContext(script, {
    URL, AbortSignal,
    document: { querySelector: selector => selector === '[data-training-receipt]' ? receipt : null },
    location: { href: url.href, reload: () => { reloads++ } },
    WebSocket: class extends EventTarget {
      constructor(endpoint) {
        super()
        socket = this
        assert.equal(endpoint.href, 'wss://example.test/live/events?community=test&platform=twitch')
      }
      close() { this.dispatchEvent(new Event('close')) }
    },
    fetch: async () => { fetched++; return Response.json({ pending: !finished }) },
    setTimeout(callback, delay) { timers.set(callback, delay); return callback },
    clearTimeout(callback) { timers.delete(callback) }
  })
  assert.equal(fetched, 0)
  socket.dispatchEvent(new Event('open'))
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(fetched, 1)
  assert.deepEqual([...timers.values()], [16000])
  finished = true
  socket.dispatchEvent(new MessageEvent('message', { data: '{"type":"web-receipt","id":"unrelated"}' }))
  assert.equal(fetched, 1)
  socket.dispatchEvent(new MessageEvent('message', { data: '{"type":"web-receipt","id":"expected"}' }))
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(fetched, 2)
  assert.equal(reloads, 1)
  assert.equal(timers.size, 0)
})

test('moveset selection toggles only Save and leaves an unavailable TM disabled', async () => {
  const url = new URL('https://example.test/assets/moveset.js')
  const response = await portal(new Request(url), url, {})
  const choice = { checked: true }
  const button = { disabled: false }
  const lockedTm = { disabled: true }
  const output = { textContent: '' }
  let change
  const form = {
    querySelectorAll: () => [choice],
    querySelector: selector => selector === 'output' ? output : selector === '[data-save-moves]' ? button : lockedTm,
    addEventListener: (_, listener) => { change = listener }
  }
  runInNewContext(await response.text(), { document: { documentElement: { lang: "es" }, querySelector: () => form, addEventListener() {} } })
  assert.equal(button.disabled, false)
  assert.equal(lockedTm.disabled, true)
  choice.checked = false
  change()
  assert.equal(button.disabled, true)
  assert.equal(output.textContent, '0 / 4')
  choice.checked = true
  change()
  assert.equal(button.disabled, false)
  assert.equal(lockedTm.disabled, true)
  const teamUrl = new URL('https://example.test/assets/battle-team.js')
  const team = await portal(new Request(teamUrl), teamUrl, {})
  assert.match(await team.text(), /teamForm\.addEventListener\('formdata'/)
})

const visibleDexCards = html => [...html.matchAll(/<li class="slot [^]*?<\/li>/g)]
  .map(([card]) => card).filter(card => !card.slice(0, card.indexOf('>')).includes(' data-dex-hidden')).join('')

test('the portal uses the authenticated viewer and escapes synced display names', async () => {
  const url = new URL('https://example.test/?community=only4gx&viewer_id=twitch:999')
  const db = {
    prepare(sql) {
      return {
        bind(id, community) {
          if (sql.includes('community_ability_rosters')) return { first: async () => null }
          if (sql.includes('community_game_data')) return { all: async () => ({ results: [] }) }
          if (sql.includes('web_sessions')) {
            assert.equal(id, 'a'.repeat(64))
            return { first: async () => ({ viewer_id: 'twitch:123', account_id: 'sc-account' }) }
          }
          assert.equal(id, 'sc-account')
          if (sql.startsWith('SELECT DISTINCT p.community_id')) {
            assert.doesNotMatch(sql, /payload/)
            return { all: async () => ({ results: [{ community_id: 'only4gx' }] }) }
          }
          return { first: async () => community === 'only4gx' ? ({ community_id: 'only4gx', updated_at: 0,
            payload: JSON.stringify({ displayName: '<Viewer>', balls: { normal: 4, great: 0, ultra: 0, master: 0 },
              collection: { Weedle: 120, "Weedle ✦": 0, Exeggutor: 108000, "Alolan Exeggutor": 108000 }, metrics: { wins: 4, losses: 2, summonMinutes: 93 } })
          }) : null }
        }
      }
    }
  }
  const result = await portal(new Request(url, { headers: { Cookie: 'sc_session=' + 'a'.repeat(64) } }), url, { DB: db })
  const html = await result.text()
  assert.match(html, /&lt;Viewer&gt;/)
  assert.match(html, /Weedle.*Nv\. 2/)
  assert.equal((visibleDexCards(html).match(/class="slot /g) ?? []).length, 151)
  assert.match(html, /Buscar en todas las regiones/)
  assert.match(html, /aria-label="Rol de combate"/)
  assert.match(html, /data-dex-region="johto"[^>]+data-dex-search="[^"]*chikorita/)
  assert.match(html, /data-dex-region="hisui"[^>]+data-dex-search="[^"]*wyrdeer/)
  assert.match(html, /data-dex-region="paldea"[^>]+data-dex-search="[^"]*gholdengo/)
  assert.match(html, /data-dex-roles="[^"]*bulky[^"]*" data-dex-search="[^"]*snorlax/)
  assert.match(html, /class="dex-ownership"[^]*?src="\/assets\/poke-ball\.png"/)
  assert.doesNotMatch(html, /sprites\/items\/poke-ball\.png/)
  const compactRequest = new Request(url, { headers: {
    Cookie: 'sc_session=' + 'a'.repeat(64) + '; sc_dex_catalog=1'
  } })
  const compact = await portal(compactRequest, url, { DB: db })
  const compactHtml = await compact.text()
  assert.equal(compact.headers.get('Cache-Control'), 'no-store')
  assert.match(compactHtml, /<template data-dex-patches/)
  assert.match(compactHtml, /class="slot owned" data-dex-id="13"/)
  assert.doesNotMatch(compactHtml, /data-dex-id="152"/)
  assert.ok(compactHtml.length < html.length / 10)
  const catalogue = new URL('/assets/dex-catalog-v2.html?lang=es', url)
  const publicCards = await portal(new Request(catalogue), catalogue, {})
  assert.match(publicCards.headers.get('Cache-Control'), /public.*immutable/)
  const baseline = await publicCards.text()
  assert.match(baseline, /class="slot locked" data-dex-id="13"/)
  assert.match(baseline, /data-dex-id="152"/)
  assert.doesNotMatch(baseline, /class="slot owned"|only4gx/)

  const roleUrl = new URL(url)
  roleUrl.searchParams.set('role', 'bulky')
  const bulky = await (await portal(new Request(roleUrl, { headers: { Cookie: 'sc_session=' + 'a'.repeat(64) } }), roleUrl, { DB: db })).text()
  assert.match(bulky, /aria-current="page">Bulky/)
  assert.match(bulky, /class="dex-number">#143</)
  assert.doesNotMatch(visibleDexCards(bulky), /class="dex-number">#013</)
  for (const [query, match] of [['greav', 'Greavard'], ['alolan exegg', 'Exeggutor'], ['#1000', 'Gholdengo']]) {
    const searchUrl = new URL(url)
    searchUrl.searchParams.set('q', query)
    const filtered = await (await portal(new Request(searchUrl, { headers: { Cookie: 'sc_session=' + 'a'.repeat(64) } }), searchUrl, { DB: db })).text()
    assert.match(visibleDexCards(filtered), new RegExp('<strong>' + match + '</strong>'))
    assert.equal((visibleDexCards(filtered).match(/class="slot /g) ?? []).length, 1)
  }
  assert.ok(html.indexOf('class="dex-number">#001') < html.indexOf('class="dex-number">#151'))
  assert.match(html, /class="slot locked"/)
  assert.match(html, /class="slot owned"/)
  assert.doesNotMatch(html, /twitch:999|<Viewer>/)
  assert.match(html, /class="shiny-marker"[^>]+>★/)
  assert.match(html, /<strong>Exeggutor<\/strong>[^]*?<div class="variants">[^]*?Alolan Exeggutor · Lv\. 31<\/a><\/div><\/li>/)
  const inventoryUrl = new URL('https://example.test/?tab=inventory&community=only4gx')
  const inventory = await portal(new Request(inventoryUrl, {
    headers: { Cookie: 'sc_session=' + 'a'.repeat(64) }
  }), inventoryUrl, { DB: db })
  const inventoryHtml = await inventory.text()
  assert.match(inventoryHtml, /assets\/poke-ball\.png.*Poké Ball.*<strong>×4/)
  assert.doesNotMatch(inventoryHtml, /class="slot |Images\/Items\/(greatball|ultraball|masterball)/)
  const overviewUrl = new URL('https://example.test/?tab=overview&community=only4gx')
  const overview = await portal(new Request(overviewUrl, {
    headers: { Cookie: 'sc_session=' + 'a'.repeat(64) }
  }), overviewUrl, { DB: db })
  assert.match(await overview.text(), /Victorias<\/dt><dd>4.*Derrotas<\/dt><dd>2.*1 h 33 min/)
  for (const [region, first, last] of [
    ['johto', '152', '251'], ['hoenn', '252', '386'], ['sinnoh', '387', '493'],
    ['unova', '494', '649'], ['kalos', '650', '721'], ['alola', '722', '809'],
    ['galar', '810', '898'], ['hisui', '899', '905'], ['paldea', '906', '1025']
  ]) {
    const regionUrl = new URL('https://example.test/?community=only4gx&region=' + region)
    const regionPage = await portal(new Request(regionUrl, {
      headers: { Cookie: 'sc_session=' + 'a'.repeat(64) }
    }), regionUrl, { DB: db })
    const html = await regionPage.text()
    const count = Number(last) - Number(first) + 1
    const numbers = [...visibleDexCards(html).matchAll(/class="dex-number">#(\d+)/g)].map(match => match[1])
    assert.equal(numbers[0], first)
    assert.equal(numbers[count - 1], last)
    assert.equal(numbers.length, count + regionalSpecies.filter(form => form.region === region && !sharesRegionalBase(form.id)).length +
      Number(['alola', 'hisui'].includes(region)))
    if (region === 'alola') {
      assert.match(html, /Alolan Rattata/)
      assert.match(html, /Alolan Marowak/)
      assert.doesNotMatch(visibleDexCards(html), /Alolan Exeggutor/)
    }
    if (region === 'hisui') assert.match(html, /pokemon-v1\/10233\.png[^>]*><strong>Hisuian Typhlosion/)
  }
  const chooserUrl = new URL('https://example.test/?community=another')
  const chooser = await portal(new Request(chooserUrl, {
    headers: { Cookie: 'sc_session=' + 'a'.repeat(64) }
  }), chooserUrl, { DB: db })
  const chooserHtml = await chooser.text()
  assert.match(chooserHtml, /Elige un streamer/)
  assert.match(chooserHtml, /community=only4gx/)
  assert.doesNotMatch(chooserHtml, /class="slot /)
})

test('the sign-in chooser displays Twitch and a pending Kick option', async () => {
  const url = new URL('https://example.test/')
  const html = await (await portal(new Request(url), url, {
    TWITCH_WEB_CLIENT_ID: 'twitch-test', TWITCH_WEB_CLIENT_SECRET: 'test'
  })).text()
  assert.match(html, /href="\/auth\/twitch"/)
  assert.match(html, /Kick <small>Próximamente/)
  assert.match(html, /Continuar con Twitch/)
  assert.match(html, /Primero escribe.*!poke join.*misma cuenta/)
  assert.match(html, /vincula tu otra cuenta para jugar en ambos chats con el mismo progreso/)
})

test('the portal displays English and persists the language choice', async () => {
  const url = new URL('https://example.test/?lang=en')
  const response = await portal(new Request(url), url, {})
  assert.match(await response.text(), /<html(?: data-season="winter")? lang="en" data-theme="dark">.*Your companion album/s)
  assert.match(response.headers.get('Set-Cookie'), /sc_lang=en/)
  const home = new URL('https://example.test/')
  const saved = await portal(new Request(home, { headers: { Cookie: 'sc_lang=en; sc_theme=light' } }), home, {})
  assert.match(await saved.text(), /<html(?: data-season="winter")? lang="en" data-theme="light">.*Your companion album/s)
})

test('help is public, localized, and opens without a community', async () => {
  const url = new URL('https://example.test/?tab=help&community=only4gx&lang=en')
  const result = await portal(new Request(url), url, {})
  const html = await result.text()
  assert.match(html, /How to play/)
  assert.match(html, /Twitch or Kick chat/)
  assert.match(html, /!invocarshiny weedle/)
  assert.match(html, /!poke help/)
  assert.doesNotMatch(html, /<header class="mast"/)
  const spanish = new URL('https://example.test/?tab=help')
  const spanishHtml = await (await portal(new Request(spanish), spanish, {})).text()
  assert.match(spanishHtml, /Cómo jugar/)
  assert.match(spanishHtml, /Comandos de chat/)
})

test('signed-in navigation links to help before About and keeps navigation on the guide', async () => {
  for (const [lang, label] of [['es', 'Cómo jugar'], ['en', 'How to play']]) {
    const wiki = new URL('/wiki/movimientos?community=tempo&lang=' + lang, 'https://example.test')
    const html = await (await portal(wikiRequest(wiki), wiki, { DB: wikiDb })).text()
    assert.ok(html.includes('<a href="/?tab=help">' + label + '</a><a href="/?tab=about">'))
    const help = new URL('/?tab=help&lang=' + lang, wiki)
    const guide = await (await portal(wikiRequest(help), help, { DB: wikiDb })).text()
    assert.ok(guide.includes('<a href="/?tab=help" aria-current="page">' + label + '</a>'))
    assert.match(guide, /!poke help/)
  }
})
