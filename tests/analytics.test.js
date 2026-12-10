import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { openAnalytics } from '../desktop/analytics.js'
import { createGame } from '../desktop/game.js'

test('analytics export flushes pending events and retains the two latest files in order', () => {
  const dir = mkdtempSync(join(tmpdir(), 'sc-analytics-'))
  try {
    const log = openAnalytics(join(dir, 'analytics.jsonl'), { maxBytes: 100 })
    for (const number of [1, 2, 3]) log.record('test', { number })
    const events = log.export().trim().split('\n').map(line => JSON.parse(line))
    assert.deepEqual(events.map(event => event.number), [2, 3])
    assert.ok(events.every(event => Number.isFinite(Date.parse(event.at))))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('catch analytics reports the effective adjusted probability for each spent ball', () => {
  const events = []
  const game = createGame({
    now: () => 0, random: () => .9999,
    catalog: [{ id: 19, name: 'Rattata' }],
    onAnalytics: (event, fields) => events.push({ event, ...fields })
  })
  game.chat('A', '!poke join')
  game.setSpeciesRules('catch', { species: { 19: { rate: 10, percentages: [10, 20, 30] } } })
  game.spawn('Rattata')
  assert.equal(game.chat('A', '!catch'), 'escaped')
  assert.equal(game.chat('A', '!catch'), 'escaped')
  const attempts = events.filter(event => event.event === 'capture')
  assert.deepEqual(attempts.map(attempt => attempt.attempt), [1, 2])
  assert.ok(attempts.every(attempt => attempt.spent && attempt.result === 'escaped' && attempt.species === 19))
  assert.ok(attempts[1].chance > attempts[0].chance)
})
