import { writeFileSync, readFileSync } from 'node:fs'
import { activeLearnsets, battleMovePp, moveBaseReach, moveCooldown, moveDamageClass, moveElement, movePp, moveStatusRule, moves } from '../dev/battle.js'
import { tmLearn } from '../ui/tm.js'
import raidBosses from '../ui/raid-bosses.json' with { type: 'json' }
import { moveAnimation } from '../ui/move-animation.js'
import { describeMove } from '../cloud/move-description.js'
import { attackRangeClass, rangeLabels } from '../cloud/move-range.js'

const learnsets = activeLearnsets()
const species = Object.values(learnsets.species)
const normal = new Set(species.flatMap(entry => entry.moves.map(([id]) => id)))
const signatures = new Set(species.flatMap(entry => entry.signature?.[0] ?? []))
const bosses = [...(learnsets.raidBosses?.bosses ?? []), ...raidBosses.bosses]
const assignedBossMoves = new Set(bosses.flatMap(boss => [...(boss.moves ?? []), boss.ultimate]))
const families = Object.values(tmLearn.families)
const tm = new Set(families.flatMap(family => family.standard))
const ancestral = new Set(families.flatMap(family => family.ancestral))

const categories = { normal: [], firma: [], jefe: [], tm: [], tmAncestral: [], definitivo: [], apoyo: [], mejora: [], sistema: [], sinAsignar: [] }
const attacks = {}
for (const [id, base] of Object.entries(moves).sort(([a], [b]) => a.localeCompare(b, 'en'))) {
  const move = { ...base, ...moveStatusRule(id, base) }
  const { info, effects } = describeMove(id, base)
  const category = []
  if (normal.has(id)) category.push('normal')
  if (signatures.has(id)) category.push('firma')
  if (assignedBossMoves.has(id)) category.push('jefe')
  if (tm.has(id)) category.push('tm')
  if (ancestral.has(id)) category.push('tmAncestral')
  if (move.ultimate) category.push('definitivo')
  if (move.tags?.includes('support')) category.push('apoyo')
  if (move.stages || move.boost || move.dragonAura) category.push('mejora')
  if (move.struggle) category.push('sistema')
  if (!category.some(key => ['normal', 'firma', 'jefe', 'tm', 'tmAncestral', 'definitivo', 'sistema'].includes(key))) category.push('sinAsignar')
  for (const key of category) categories[key].push(id)
  const raidPp = battleMovePp(move, true, false)
  attacks[id] = {
    nombre: move.name, descripcion: [info, ...effects].join(' · '), categorias: category, tipo: moveElement(move),
    clase: moveDamageClass(move), potenciaBase: move.power, pp: move.struggle ? null : movePp(move),
    ppJugadorIncursion: move.struggle ? null : Number.isFinite(raidPp) ? raidPp : 'ilimitado',
    alcance: moveBaseReach(move), claseAlcance: rangeLabels[attackRangeClass(move)]?.[0] ?? null,
    recargaSegundos: move.ultimate ? null : moveCooldown(move),
    estado: move.effect ?? null, probabilidadEstado: move.effect ? move.chance ?? 0 : 0, duracionEstado: move.statusDuration,
    etiquetas: move.tags ?? [], animacion: moveAnimation(id, move), niveles: move.stages, duracionSegundos: move.duration || undefined,
    tactica: move.tactical, canalizacionSegundos: move.channel, fraccionDanoVerdadero: move.trueDamage
  }
}

const output = new URL('../ui/moves.json', import.meta.url)
const catalog = {
  notas: 'Los índices usan IDs de ataques. Una entrada puede pertenecer a varias categorías. Los datos salen del motor y de los JSON incluidos en el repositorio. Regenera con npm run moves:generate.',
  total: Object.keys(attacks).length, categorias: categories, ataques: attacks
}
const json = JSON.stringify(catalog, null, 2) + '\n'
if (process.argv.includes('--check')) {
  if (readFileSync(output, 'utf8').replaceAll('\r\n', '\n') !== json) throw new Error('Ejecuta npm run moves:generate')
} else writeFileSync(output, json)
