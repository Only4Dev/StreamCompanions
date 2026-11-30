import data from './tmlearn.json' with { type: 'json' }
import { familyRoot } from './evolution.js'

function mergeFamilies(input) {
  const families = {}
  for (const [id, family] of Object.entries(input.families)) {
    const entry = families[familyRoot(Number(id))] ??= { standard: [], ancestral: [] }
    for (const kind of ['standard', 'ancestral']) entry[kind] = [...new Set([...entry[kind], ...family[kind]])]
  }
  for (const family of Object.values(families)) family.ancestral = family.ancestral.filter(key => !family.standard.includes(key))
  return { ...input, families }
}
export const tmLearn = mergeFamilies(data)
export const ancestralFragmentCost = 5
let current = tmLearn
export const activeTmLearn = () => current
const upgradedCatalogs = new WeakMap()
function upgradeTmCatalog(input) {
  if (input === tmLearn || input === current || input.notes !== data.notes || Object.keys(input.families).length !== 30) return input
  if (!upgradedCatalogs.has(input)) {
    const families = { ...tmLearn.families }
    for (const [id, family] of Object.entries(input.families)) {
      const stock = tmLearn.families[id] ?? { standard: [], ancestral: [] }
      const ancestral = [...new Set([...family.ancestral, ...stock.ancestral])].filter(key => !family.standard.includes(key))
      const standard = [...new Set([...family.standard, ...stock.standard])].filter(key => !ancestral.includes(key))
      families[id] = { standard, ancestral }
    }
    upgradedCatalogs.set(input, mergeFamilies({ ...input, families }))
  }
  return upgradedCatalogs.get(input)
}
export function validateTmLearn(input, availableMoves) {
  if (!input?.families || Array.isArray(input.families) || typeof input.families !== 'object' ||
      Object.entries(input.families).some(([id, family]) => {
        if (!/^[1-9]\d{0,4}$/.test(id) ||
            !Array.isArray(family?.standard) || !Array.isArray(family.ancestral)) return true
        const ids = [...family.standard, ...family.ancestral]
        return ids.length !== new Set(ids).size || ids.some(key =>
          typeof key !== 'string' || !Object.hasOwn(availableMoves, key) || availableMoves[key].ultimate || availableMoves[key].struggle)
      })) throw new Error('Invalid TM assignments')
  return mergeFamilies(input)
}
export function applyTmLearn(input, moves) { current = upgradeTmCatalog(validateTmLearn(input, moves)) }
export const tmOptions = (id, catalog = current) => upgradeTmCatalog(catalog).families[familyRoot(id)] ?? { standard: [], ancestral: [] }
export const tmCost = (id, move, catalog) => tmOptions(id, catalog).standard.includes(move) ? 'standard' :
  tmOptions(id, catalog).ancestral.includes(move) ? 'ancestral' : null
export const learnedTmMoves = (id, learned, availableMoves) => (learned?.[familyRoot(id)] ?? [])
  .filter(move => availableMoves ? Object.hasOwn(availableMoves, move) && !availableMoves[move].ultimate && !availableMoves[move].struggle : tmCost(id, move))
export const parseTmCommand = command => typeof command === 'string' && /^!learntm ([a-zA-Z0-9-]{1,40}) (.{1,64})$/.exec(command)
export function validTmMoves(learned, availableMoves) {
  return learned !== null && typeof learned === 'object' && !Array.isArray(learned) &&
    Object.entries(learned).every(([family, keys]) => /^\d{1,5}$/.test(family) && familyRoot(Number(family)) === Number(family) &&
      Array.isArray(keys) && keys.length === new Set(keys).size && keys.every(key => typeof key === 'string' &&
        (availableMoves ? Object.hasOwn(availableMoves, key) && !availableMoves[key].ultimate && !availableMoves[key].struggle : tmCost(Number(family), key))))
}
