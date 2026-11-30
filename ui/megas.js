import megaForms from './mega-forms.json' with { type: 'json' }
import megaBalance from './mega-balance.json' with { type: 'json' }
import { abilitiesData } from './abilities.js'

export { megaForms }
export const megaBracelet = 'mega-bracelet'
export const rawMegaStone = 'raw-mega-stone'
export const rawMegaStoneInfo = { names: ['Megapiedra en bruto', 'Raw Mega Stone'], icon: 'key-stone' }
export const megaStatKeys = ['attack', 'defense', 'specialAttack', 'specialDefense', 'speed']
let activeBalance = megaBalance
export const activeMegaBalance = () => activeBalance
export function validateMegaBalance(data) {
  if (data && !Object.hasOwn(data, 'mega-stone-358')) {
    data = { ...data, 'mega-stone-358': megaBalance['mega-stone-358'] }
  }
  if (!data || Object.keys(data).length !== Object.keys(megaForms).length ||
      Object.keys(megaForms).some(id => {
        const row = data[id]
        return !row || !Object.hasOwn(abilitiesData.definitions, row.ability) || !row.stats ||
          !Object.keys(row.stats).length || Object.entries(row.stats).some(([stat, factor]) =>
            !megaStatKeys.includes(stat) || !Number.isFinite(factor) || factor < .75 || factor > 1.35)
      })) throw Error('Invalid Mega balance')
  const normalized = Object.fromEntries(Object.entries(data).map(([id, row]) => [
    id, { ...row, baseBoosts: row.baseBoosts ?? megaBalance[id].baseBoosts }
  ]))
  if (Object.values(normalized).some(({ baseBoosts }) => !baseBoosts || !Object.keys(baseBoosts).length ||
      Object.entries(baseBoosts).some(([stat, points]) =>
        !megaStatKeys.includes(stat) || !Number.isInteger(points) || points < -100 || points > 140))) {
    throw Error('Invalid Mega base boosts')
  }
  return normalized
}
export const applyMegaBalance = data => { activeBalance = validateMegaBalance(data) }
export function battleLevelFactor(level) {
  const delta = level - 1
  return 1 + delta * .02 + delta ** 2 * .000025
}
export function megaStats(stats, balance, level) {
  const factor = battleLevelFactor(level)
  return Object.fromEntries(megaStatKeys.map(key => [key,
    Math.max(1, stats[key] + (balance.baseBoosts[key] ?? 0) * factor)
  ]))
}
export const elementalGems = {
  normal: 'Normal', fire: 'Fuego', water: 'Agua', electric: 'Eléctrico', grass: 'Planta', ice: 'Hielo',
  fighting: 'Lucha', poison: 'Veneno', ground: 'Tierra', flying: 'Volador', psychic: 'Psíquico',
  bug: 'Bicho', rock: 'Roca', ghost: 'Fantasma', dragon: 'Dragón', dark: 'Siniestro', steel: 'Acero', fairy: 'Hada'
}
export const gemId = type => 'gem-' + type
export const materialIds = new Set([rawMegaStone, ...Object.keys(elementalGems).map(gemId)])
export const megaName = form => 'Mega ' + form.name + (form.variant ? ' ' + form.variant : '')
export const megaRecipes = Object.fromEntries(Object.entries(megaForms).map(([stone, form]) => {
  const recipe = { [rawMegaStone]: 1 }
  for (const type of [form.types[0], form.types[1] ?? form.types[0]]) recipe[gemId(type)] = (recipe[gemId(type)] ?? 0) + 1
  return [stone, recipe]
}))
export const canCraftMega = (stone, materials, held) => Object.hasOwn(megaRecipes, stone) &&
  !held?.includes(stone) && Object.entries(megaRecipes[stone]).every(([id, count]) => (materials?.[id] ?? 0) >= count)
