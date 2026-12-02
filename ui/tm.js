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
const punchMoves = new Set(['thunderpunch', 'punch', 'meteor', 'focus', 'drainpunch', 'firepunch', 'icepunch', 'machpunch', 'bulletpunch', 'dizzypunch', 'knockoutpunch', 'chasepunch', 'cometpunch'])
const familiesWithoutFists = new Set([21, 23, 37, 50, 58, 81, 84, 95, 100, 118, 120, 128, 129, 132, 133, 161, 179, 193, 203, 206, 209, 213,
  225, 227, 228, 231, 243, 244, 245, 263, 300, 309, 320, 336, 339, 359, 403, 410, 418, 431, 449, 455, 522, 585, 599, 602, 676, 684, 686, 712, 744, 749, 778, 835, 852, 871, 906, 926, 942, 944, 953, 960, 965])
export const moveMatchesAnatomy = (id, move) => !punchMoves.has(move) || id === 908 || !familiesWithoutFists.has(familyRoot(id))
export function tmOptions(id, catalog = current) {
  const family = upgradeTmCatalog(catalog).families[familyRoot(id)] ?? { standard: [], ancestral: [] }
  const eligible = key => key !== 'tackle' && moveMatchesAnatomy(id, key)
  return { standard: family.standard.filter(eligible), ancestral: family.ancestral.filter(eligible) }
}
export const tmCost = (id, move, catalog) => tmOptions(id, catalog).standard.includes(move) ? 'standard' :
  tmOptions(id, catalog).ancestral.includes(move) ? 'ancestral' : null
export const learnedTmMoves = (id, learned, availableMoves) => (learned?.[familyRoot(id)] ?? [])
  .filter(move => moveMatchesAnatomy(id, move) && (availableMoves ? Object.hasOwn(availableMoves, move) && !availableMoves[move].ultimate && !availableMoves[move].struggle : tmCost(id, move)))
export const parseTmCommand = command => typeof command === 'string' && /^!learntm ([a-zA-Z0-9-]{1,40}) (.{1,64})$/.exec(command)
export function validTmMoves(learned, availableMoves) {
  return learned !== null && typeof learned === 'object' && !Array.isArray(learned) &&
    Object.entries(learned).every(([family, keys]) => /^\d{1,5}$/.test(family) && familyRoot(Number(family)) === Number(family) &&
      Array.isArray(keys) && keys.length === new Set(keys).size && keys.every(key => typeof key === 'string' &&
        (availableMoves ? Object.hasOwn(availableMoves, key) && !availableMoves[key].ultimate && !availableMoves[key].struggle : tmCost(Number(family), key))))
}
