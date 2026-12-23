import test from 'node:test'
import assert from 'node:assert/strict'
import { createGame } from '../desktop/game.js'
import { showScene, sprite } from '../ui/sprites.js'

test('a thousand companions are opt-in and the default remains unchanged', () => {
  const game = createGame({ catalog: [{ id: 1, name: 'Bulbasaur' }] })
  assert.equal(game.config.visibleLimit, 100)
  game.configure({ ...game.config, visibleLimit: 1000 })
  assert.equal(game.config.visibleLimit, 1000)
  assert.throws(() => game.configure({ ...game.config, visibleLimit: 1001 }), /Invalid configuration/)
})

test('roster honors expiration between SSE snapshots, limit changes and replacements', () => {
  const saved = globalThis.requestAnimationFrame
  const oldNow = Date.now
  let draw, now = 0
  const calls = []
  const ctx = new Proxy({ fillText(t) { calls.push(t) } }, { get: (o, key) => o[key] ?? (() => {}) })
  const canvas = { clientWidth: 1920, clientHeight: 550, getContext: () => ctx }
  const player = (key, layer, expires) => ({ active: { key, layer, expires }, collection: { [key]: 0 } })
  const state = { viewers: { A: player('Alpha', 1, 3000), B: player('Beta', 2, 1500) },
    config: { visibleLimit: 1, nameLimit: 0 } }
  try {
    Date.now = () => now
    globalThis.requestAnimationFrame = cb => { draw = cb }
    showScene(canvas, 'companions', [], () => state, null, { strip: true })
    const frame = t => { calls.length = 0; now = t; draw(t); return [...calls] }
    frame(0)
    assert.deepEqual(frame(700), ['B'])
    state.config.visibleLimit = 2
    frame(750)
    assert.deepEqual(frame(1450), ['A', 'B'])
    assert.deepEqual(frame(1500), ['A'])
    state.viewers = { C: player('Charlie', 3, 5000) }
    frame(1700)
    assert.deepEqual(frame(2400), ['C'])
    assert.deepEqual(frame(5000), [])
  } finally {
    Date.now = oldNow
    globalThis.requestAnimationFrame = saved
  }
})

test('trimming transparent sprite borders keeps the original ground anchor and filtered poses', () => {
  const oldImage = globalThis.Image, oldDocument = globalThis.document
  const pixels = new Uint8Array(64)
  for (const i of [5, 6, 9, 10]) pixels[i * 4 + 3] = 255
  const draws = []
  const ctx = { drawImage: (_, ...args) => draws.push(args), imageSmoothingEnabled: false }
  const clip = { url: '/pmd/test/trim.png', width: 4, height: 4, rows: 1, durations: [10] }
  try {
    globalThis.Image = class { complete = true; naturalWidth = 4 }
    globalThis.document = { createElement: () => ({ getContext: () => ({
      drawImage() {}, getImageData: () => ({ data: pixels })
    }) }) }
    for (const filter of ['none', 'brightness(1.5)']) {
      ctx.filter = filter
      sprite(ctx, clip, 20, 30, 1, 0, false, 3, false, true)
    }
    assert.deepEqual(draws, [[1, 1, 2, 2, 17, 24, 6, 6], [0, 0, 4, 4, 14, 21, 12, 12]])
  } finally {
    globalThis.Image = oldImage
    globalThis.document = oldDocument
  }
})

test('prepacked frames keep their page, facing direction and ground anchor', () => {
  const a={}, b={}, calls=[]
  const clip={width:40,height:40,durations:[3],rows:8,
    packed:{2:[[a,10,20,12,15,6,4]],6:[[b,30,40,12,15,6,4]]}}
  const ctx={drawImage(...args){calls.push(args)}}
  for (const direction of [1,-1]) sprite(ctx,clip,100,80,direction,0,false,2,false,true)
  assert.deepEqual(calls,[[a,10,20,12,15,72,50,24,30],[b,30,40,12,15,72,50,24,30]])
})
