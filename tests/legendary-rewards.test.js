import assert from 'node:assert/strict'
import test from 'node:test'
import { legendaryRewardAlerts, raidMegaStoneAlert } from '../desktop/legendary-rewards.js'
import { prizes } from '../ui/lucky-ball.js'

test('announces confirmed legendary hatches and wheel prizes in receipt order', () => {
  const spin = name => ({ index: prizes.findIndex(prize => prize.name === name) })
  const receipt = { result: 'purchased', hatch: [
    { name: 'Rayquaza', rarity: 'legendary' },
    { name: 'Eevee', rarity: 'rare' }
  ], spins: [spin('Shiny Dust'), spin('5 Poké Balls'), spin('1.000.000 Pokédólares')] }
  assert.deepEqual(legendaryRewardAlerts(receipt, 'Only4G'), [
    { kind: 'egg', name: 'Only4G', reward: 'Rayquaza' },
    { kind: 'wheel', name: 'Only4G', reward: 'Shiny Dust' },
    { kind: 'wheel', name: 'Only4G', reward: '1.000.000 Pokédólares' }
  ])
  assert.deepEqual(legendaryRewardAlerts({ ...receipt, result: 'funds' }, 'Only4G'), [])
})

test('raid Mega Stone notices use the recipient name and a distinct event kind', () => {
  assert.deepEqual(raidMegaStoneAlert('Tempo'), { kind: 'raid-stone', name: 'Tempo' })
  assert.equal(raidMegaStoneAlert().name, 'Viewer')
})
