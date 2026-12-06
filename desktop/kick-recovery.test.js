import test from 'node:test'
import assert from 'node:assert/strict'
import { planKickRecovery } from './kick-recovery.js'

const message = (id, content, at) => ({
  id, content, created_at: new Date(at).toISOString(), sender: { id: 123 }
})

test('heals the disconnect gap without repeating messages or replaying older chat', () => {
  const window = { disconnectedAt: 1000, restoredAt: 5000 }
  const history = [
    message('late', '!SUMMON Bulbasaur', 3000),
    message('missed', '!BOLAS', 2000),
    message('missed', '!BOLAS', 2000),
    message('already', '!balls', 2500),
    message('old', '!summon bulbasaur', 999),
    message('future', '!balls', 5500),
    message('ignored', '!release-all', 2300)
  ]
  assert.deepEqual(planKickRecovery(history, ['already'], window).map(({id, command}) => [id, command]),
    [['missed', '!balls'], ['late', '!summon bulbasaur']])
  assert.deepEqual(planKickRecovery(history, [], { ...window, restoredAt: 65_000 }), [])
})

test('recovered captures require the same still-active encounter', () => {
  const history = [message('old-catch', '!catch', 1500), message('catch', '!catch ultra', 2500)]
  const window = { disconnectedAt: 1000, restoredAt: 5000 }
  const encounter = { id: 'active', openedAt: 2000, catchUntil: 8000 }
  assert.deepEqual(planKickRecovery(history, [], window), [])
  assert.deepEqual(planKickRecovery(history, [], { ...window, encounter: { ...encounter, catchUntil: 5000 } }), [])
  assert.deepEqual(planKickRecovery(history, [], { ...window, encounter }).map(({id, encounterId}) => [id, encounterId]),
    [['catch', 'active']])
})
