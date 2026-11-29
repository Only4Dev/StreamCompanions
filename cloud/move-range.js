import { moveBaseReach } from '../dev/battle.js'

export const rangeLabels = {
  melee: ['Cuerpo a cuerpo', 'Melee'],
  short: ['A distancia corta', 'Short range'],
  medium: ['A distancia media', 'Medium range'],
  long: ['A distancia larga', 'Long range']
}

export function attackRangeClass(move) {
  if (!move.power || move.ultimate || move.struggle) return null
  if (move.kind === 'rush' || move.kind === 'maneuver') return 'melee'
  if (!['projectile', 'target', 'pierce', 'area'].includes(move.kind)) return null
  const reach = moveBaseReach(move)
  return reach < 250 ? 'short' : reach < 400 ? 'medium' : 'long'
}
