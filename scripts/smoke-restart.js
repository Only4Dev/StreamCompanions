import assert from 'node:assert/strict'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { mkdtemp, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import electron from 'electron'

const folder = await mkdtemp(join(tmpdir(), 'stream-companions-restart-'))
const port = Number(process.argv[2] ?? 43127)
const sourcesOnly = process.argv.includes('--sources-only')
const base = 'http://127.0.0.1:' + port
let child
let socket
let cookie
async function start() {
  assert.equal(await fetch(base).then(() => true, () => false), false, 'Expected a free local port')
  child = spawn(electron, ['.', '--user-data-dir=' + folder, '--remote-debugging-port=0', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--sc-local-port=' + port], { windowsHide: true, stdio: 'ignore' })
  for (let attempt = 0; attempt < 40; attempt++) {
    try {
      const [port] = (await readFile(join(folder, 'DevToolsActivePort'), 'utf8')).split(/\r?\n/)
      const targets = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json()
      const page = targets.find(target => target.url === base + '/')
      if (page) {
        socket = new WebSocket(page.webSocketDebuggerUrl)
        await once(socket, 'open')
        const data = await cdp('Network.getCookies', { urls: [base] })
        cookie = 'sc_local_control=' + data.cookies.find(item => item.name === 'sc_local_control').value
        await cdp('Page.bringToFront')
        return
      }
    } catch { socket?.close() }
    await new Promise(resolve => setTimeout(resolve, 250))
  }
  throw new Error('Electron failed to start')
}
let commandId = 0
function cdp(method, params = {}) {
  const id = ++commandId
  return new Promise((resolve, reject) => {
    const read = ({ data }) => {
      const message = JSON.parse(data)
      if (message.id !== id) return
      socket.removeEventListener('message', read)
      if (message.error) reject(new Error(message.error.message))
      else resolve(message.result)
    }
    socket.addEventListener('message', read)
    socket.send(JSON.stringify({ id, method, params }))
  })
}
async function stop() {
  if (child?.exitCode !== null) return
  const timeout = AbortSignal.timeout(8000)
  const closed = once(child, 'exit', { signal: timeout })
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ id: ++commandId, method: 'Page.close' }))
  else child.kill()
  try { await closed } catch (error) { child.kill(); throw error }
  finally { socket?.close() }
  assert.equal(await fetch(base + '/state?overlay=companions').then(() => true, () => false), false)
}
async function send(action) {
  const response = await fetch(base + '/demo', {
    method: 'POST',
    headers: { Origin: base, Cookie: cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify(action)
  })
  assert.equal(response.status, 204)
}
const state = async () => (await (await fetch(base + '/state', { headers: { Cookie: cookie } })).json())
try {
  await start()
  const evaluate = async expression => {
    for (let attempt = 0; ; attempt++) {
      try { return (await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result.value }
      catch (error) {
        if (attempt >= 3 || !/context|navigation/i.test(error.message)) throw error
        await new Promise(resolve => setTimeout(resolve, 200))
      }
    }
  }
  if (!sourcesOnly) assert.equal(await evaluate(`(async()=>{
    for(let i=0;i<24 && !document.querySelector('.battle-preview');i++) await new Promise(r=>setTimeout(r,100));
    if(document.querySelector('[data-pane=home]').hidden || !document.querySelector('[data-pane=game]').hidden) return 'wrong startup pane';
    document.querySelector('[data-view=about]').click();
    if(document.querySelector('[data-pane=about]').hidden || !/\\d+\\.\\d+\\.\\d+/.test(document.querySelector('#app-version').textContent) || !document.querySelector('#check-updates').textContent) return 'about missing';
    document.querySelector('[data-view=game]').click();
    if(document.querySelectorAll('#settings .help-tip').length < 14) return 'settings help missing';
    document.querySelector('[data-view=shop]').click();
    if(!document.querySelector('#shop-price-fields img')) return 'shop icons missing';
    document.querySelector('[data-view=obs]').click();
    if(!document.querySelector('.battle-preview') || document.querySelector('[data-view=battle]')) return 'battle preview missing';
    const source = document.querySelector('#sources input[value$="?layout=strip"]')
      || [...document.querySelectorAll('#sources input')].find(input => input.value.endsWith('/companions?layout=strip'));
    if(!source) return 'compact overlay link missing';
    const frame = document.createElement('iframe');
    frame.src = source.value;
    document.body.append(frame);
    let canvas;
    for(let i=0;i<24;i++) {
      canvas = frame.contentDocument?.querySelector('#overlay');
      if(canvas?.width === 1920) break;
      await new Promise(r=>setTimeout(r,100));
    }
    if(canvas?.height !== 550) return 'compact overlay height incorrect';
    frame.remove();
    document.querySelector('#preview-encounter').click();
    if(!(await (await fetch('/state?overlay=encounter')).json()).encounter) return 'ok';
    return 'preview leaked to overlay';
  })()`), 'ok')
  assert.equal((await fetch(base + '/state')).status, 403)
  assert.equal((await fetch(base + '/state?overlay=companions')).status, 200)
  assert.equal((await fetch(base + '/demo', { method: 'POST', headers: { Origin: base, 'Content-Type': 'application/json' }, body: '{}' })).status, 403)
  assert.deepEqual((await state()).viewers, {})
  assert.equal((await state()).config.running, false)
  if (sourcesOnly) {
    assert.equal(await evaluate(`(async () => {
      for (let i=0;i<50 && !document.querySelector('#sources button[data-copy=sourceTest]');i++) {
        await new Promise(resolve=>setTimeout(resolve,100));
      }
      const button = document.querySelector('#sources button[data-copy=sourceTest]');
      if (!button) return 'source test button missing';
      document.querySelector('[data-view=obs]').click();
      button.click();
      for (let i=0;i<75;i++) {
        const canvas = document.querySelector('.source-preview canvas');
        if (canvas && !canvas.hidden && canvas.width && canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data.some((value,index)=>index%4===3&&value>0)) return 'ok';
        await new Promise(resolve=>setTimeout(resolve,100));
      }
      const canvas = document.querySelector('.source-preview canvas');
      const state = await fetch('/state?overlay=encounter').then(response=>response.json());
      return JSON.stringify({ status: document.querySelector('#obs-status').textContent,
        canvas: canvas && [canvas.width,canvas.height,canvas.hidden,canvas.clientWidth], encounter: state.encounter?.name });

    })()`), 'ok')
  }
  const overlayState = kind => fetch(base + '/state?overlay=' + kind).then(response => response.json())
  await send({ sourcePreview: 'wild' })
  const sampleWild = (await overlayState('encounter')).encounter
  assert.ok(sampleWild?.id.startsWith('source-preview:'))
  await new Promise(resolve => setTimeout(resolve, 1650))
  const sampleCapture = (await overlayState('encounter')).recentCaptures[0]
  assert.equal(sampleCapture.pokemon, sampleWild.name)
  assert.equal(sampleCapture.encounterId, sampleWild.id)
  await send({ sourcePreview: 'summon' })
  assert.equal(Object.keys((await overlayState('companions')).viewers).length, 3)
  await send({ sourcePreview: 'battle' })
  await new Promise(resolve => setTimeout(resolve, 900))
  const sampleBattle = (await overlayState('companions')).battle
  assert.equal(sampleBattle.actors.length, 8)
  assert.ok(sampleBattle.displayUntil > Date.now())
  assert.ok(sampleBattle.time >= .5, 'Battle preview must advance without overlay polling')
  if (sourcesOnly) {
    assert.equal(await evaluate(`(async () => {
      document.querySelector('#sources button[data-copy=sourceTestBattle]').click();
      for (let i=0;i<75;i++) {
        const frame = document.querySelector('.source-preview iframe');
        const canvas = frame?.contentDocument?.querySelector('#overlay');
        if (frame?.src === location.origin + '/companions?layout=strip' && canvas?.width === 1920 && canvas.height === 550 &&
          canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data.some((value,index)=>index%4===3&&value>0)) return 'ok';
        await new Promise(resolve=>setTimeout(resolve,100));
      }
      return 'battle source did not render in the preview';
    })()`), 'ok')
  }
  assert.deepEqual((await state()).viewers, {})
  if (sourcesOnly) console.log('Wild, capture notice, three companions and battle verified with the game stopped.')
  else {
    await send({ running: true })
    await send({ config: { interval: 45, duration: 3, shiny: 1 } })
    await send({ spawn: 'Rattata' })
    let viewer
    for (let index = 0; index < 10 && !viewer; index++) {
      const name = 'Restart ' + index
      await send({ viewer: name, message: '!poke join' })
      for (let attempt = 0; attempt < 5; attempt++) await send({ viewer: name, message: '!catch' })
      if ((await state()).viewers[name].collection['Rattata ✦'] !== undefined) viewer = name
    }
    assert.ok(viewer)
    await send({ viewer, message: '!summonshiny rattata' })
    await new Promise(resolve => setTimeout(resolve, 200))
    await send({ viewer, message: 'hola' })
    const before = (await state()).viewers[viewer]
    await send({ running: false })
    await stop()
    await start()
    const after = await state()
    assert.equal(after.config.interval, 45)
    assert.equal(after.config.running, false)
    assert.equal(after.encounter, null)
    assert.deepEqual(after.viewers[viewer].balls, before.balls)
    assert.ok(after.viewers[viewer].collection['Rattata ✦'] > 0)
    assert.equal(after.viewers[viewer].active, null)
    assert.equal(after.encounterCount, 0)
    assert.ok(after.statistics.encounters >= 1 && after.statistics.captures >= 1)
    await send({ clearStatistics: true })
    assert.deepEqual((await state()).statistics, { encounters: 0, captures: 0 })
    assert.equal((await state()).viewers[viewer].collection['Rattata ✦'], after.viewers[viewer].collection['Rattata ✦'])
    await send({ running: true })
    await send({ viewer, message: '!poke join' })
    assert.deepEqual((await state()).viewers[viewer].balls, before.balls)
    console.log('Electron window close releases the port. Private panel, public overlay and SQLite restart verified.')
  }
} finally {
  await stop()
}
