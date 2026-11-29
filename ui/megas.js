import megaForms from './mega-forms.json' with { type: 'json' }

export { megaForms }
export const megaBracelet = 'mega-bracelet'
export const rawMegaStone = 'raw-mega-stone'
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
