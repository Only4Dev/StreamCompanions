import { maxDnaBoosters } from './evolution.js'
import { heldItems } from './held-items.js'
import { elementalGems, gemId, megaBracelet, megaForms } from './megas.js'

export const shopIconUrl = item => item === 'challenge-ticket' ?
  'https://play.pokemonshowdown.com/sprites/itemicons/auroraticket.png' :
  'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/' +
  (item === 'poke-egg' ? 'pokemon/egg.png' : 'items/' + (shopItems[item]?.icon ?? item) + '.png')

export const featuredShopItems = ['exp-share', 'lucky-ball', 'poke-egg', 'legendary-tracker', 'shiny-dust', 'vitamin-complex', 'tm-disk',
  'ability-capsule', 'challenge-ticket', megaBracelet, ...Object.keys(elementalGems).map(gemId)]
export const eggShopQuantities = [1, 5, 10]
export { legendaryEggChance } from './egg-rules.js'

export const stackableKeyItems = ['tm-disk', 'ability-capsule', 'challenge-ticket']

export const shopItems = {
  'challenge-ticket': { bulk: true, price: 10_000, names: ['Challenge Ticket', 'Challenge Ticket'], section: 'keys' },
  'exp-share': {price:100_000,names:['Repartir Experiencia','Exp. Share'],section:'keys',unique:true},
  [megaBracelet]: { price: 100_000, names: ['Megabrazalete', 'Mega Bracelet'], section: 'keys', icon: 'mega-bracelet', unique: true },
  ...Object.fromEntries(Object.entries(elementalGems).map(([type, label]) => [gemId(type),
    { price: 50_000, names: ['Gema de tipo ' + label, type[0].toUpperCase() + type.slice(1) + ' Gem'], section: 'materials', icon: type + '-gem', material: true, bulk: true }])),
  'tm-disk': { bulk: true, price: 20_000, names: ['Disco TM', 'TM Disk'], section: 'keys', icon: 'tm-normal' },
  'lucky-ball': { price: 7500, names: ['Lucky Ball', 'Lucky Ball'], section: 'eggs', icon: 'premier-ball', priceOnly: true, quantities: [1, 5, 10] },
  'move-unlock': { price: 2000, names: ['Desbloquear ataque', 'Move unlock'], icon: 'tm-normal', priceOnly: true },
  'ability-capsule': { bulk: true, price: 10_000, names: ['Cápsula Habilidad', 'Ability Capsule'], section: 'keys' },
  'vitamin-complex': {price:2500,names:['Complejo de Vitaminas','Vitamin Complex'],section:'keys',icon:'protein',bulk:true},
  'shiny-dust': { price: 1_000_000, names: ['Shiny Dust', 'Shiny Dust'], section: 'keys', icon: 'stardust' },
  'poke-egg': { price: 5_000, names: ['Poké Egg', 'Poké Egg'], section: 'eggs', quantities: eggShopQuantities },
  'legendary-tracker': { price: 100_000, names: ['Legendary Tracker', 'Legendary Tracker'], section: 'keys', icon: 'dowsing-machine' },
  'poke-ball': { price: 100, names: ['Poké Ball', 'Poké Ball'], ball: 'normal' },
  'great-ball': { price: 250, names: ['Super Ball', 'Great Ball'], ball: 'great' },
  'ultra-ball': { price: 500, names: ['Ultra Ball', 'Ultra Ball'], ball: 'ultra' },
  'master-ball': { price: 500_000, names: ['Master Ball', 'Master Ball'], ball: 'master' },
  'dna-booster': { price: 10000, names: ['DNA Booster', 'DNA Booster'], dna: true, icon: 'protein' },
  ...Object.fromEntries(Object.entries(heldItems).filter(([id]) => !Object.hasOwn(megaForms, id)).map(([id, names]) =>
    [id, { price: id === 'sitrus-berry' ? 2500 : 5000, names: names.slice(0, 2), held: true, ...(id === 'pocket-stomach' && { icon: 'leftovers' }) }]))
}

export const validShopPrice = value => Number.isSafeInteger(value) && value >= 1

export const maxShopQuantity = 99

export const validShopQuantity = (product, quantity) => Number.isSafeInteger(quantity) &&
  (product.quantities ? product.quantities.includes(quantity) :
    quantity >= 1 && quantity <= (product.ball ? Number.MAX_SAFE_INTEGER : product.bulk ? maxShopQuantity : product.dna ? maxDnaBoosters : 1))

export function normalizeShopPrices(values) {
  if (!values || typeof values !== 'object' || Array.isArray(values) || Object.entries(values).some(([id, value]) =>
    id !== 'raw-mega-stone' && (!Object.hasOwn(shopItems, id) || !validShopPrice(value)))) return null
  return Object.fromEntries(Object.entries(shopItems).map(([id, item]) => [id, values[id] ?? item.price]))
}
