import { megaForms } from '../ui/megas.js'
import { shopItems } from '../ui/shop.js'

// Static copies of PokeAPI/sprites and Pokémon Showdown's Aurora Ticket.
// Keep the two existing URLs so browsers can reuse their cached files.
const aliases = { 'challenge-ticket': 'auroraticket', 'poke-egg': 'egg', 'mega-stone': 'charizardite-x' }
export function itemImage(item) {
  const icon = aliases[item] ?? megaForms[item]?.icon ?? shopItems[item]?.icon ?? item
  const folder = icon === 'poke-ball' || icon === 'leftovers' ? '/assets/' : '/assets/items/'
  return folder + icon + '.png'
}
