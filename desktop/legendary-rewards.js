import { prizes } from '../ui/lucky-ball.js'

export function legendaryRewardAlerts(receipt, viewerName) {
  if (receipt?.result !== 'purchased') return []
  const name = String(viewerName || 'Viewer').slice(0, 70)
  const hatches = Array.isArray(receipt.hatch) ? receipt.hatch : receipt.hatch ? [receipt.hatch] : []
  const alerts = hatches.filter(hatch => hatch.rarity === 'legendary' && typeof hatch.name === 'string')
    .map(hatch => ({ kind: 'egg', name, reward: hatch.name }))
  for (const spin of receipt.spins ?? []) {
    const prize = prizes[spin.index]
    if (prize?.tier === 'legendary' || prize?.tier === 'rainbow') alerts.push({ kind: 'wheel', name, reward: prize.name })
  }
  return alerts
}
