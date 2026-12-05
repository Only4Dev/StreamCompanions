import { megaForms, megaName } from './megas.js'
import { shopIconUrl } from './shop.js'

export const price = 7500
const prizeTable = [
  ['normal', 'Unlucky', 550, null, null],
  ['normal', '5 Poké Balls', 3005, 'poke-ball', null],
  ['normal', '5.000 Pokédólares', 1550, 'amulet-coin', 5000],
  ['normal', '50 Poké Balls', 1280, 'poke-ball', null],
  ['normal', '50 Great Balls', 500, 'great-ball', null],
  ['great', '1 Poké Egg', 1050, 'poke-egg', null, 0, { type: 'normal', count: 1 }],
  ['great', '50 Ultra Balls', 140, 'ultra-ball', null],
  ['great', '5 Poké Eggs', 100, 'poke-egg', null, 0, { type: 'normal', count: 5 }],
  ['great', '+2 tiradas Lucky Ball', 350, 'premier-ball', null, 2],
  ['master', '50.000 Pokédólares', 80, 'amulet-coin', 50000],
  ['master', '10 Cápsulas Habilidad', 40, 'ability-capsule', null],
  ['master', '5 Challenge Tickets', 45, 'challenge-ticket', null],
  ['master', 'Megabrazalete', 24, 'mega-bracelet', null],
  ['master', '75 Complejos de Vitaminas', 20, 'vitamin-complex', null],
  ['master', '10 Poké Eggs', 30, 'poke-egg', null, 0, { type: 'normal', count: 10 }],
  ['master', 'Megapiedra fabricada al azar', 40, 'mega-stone', null],
  ['legendary', 'Legendary Egg', 10, 'poke-egg', null, 0, { type: 'legendary', count: 1 }],
  ['legendary', 'Shiny Dust', 4, 'shiny-dust', null],
  ['legendary', 'Legendary Tracker', 12, 'legendary-tracker', null],
  ['legendary', 'Master Ball', 6, 'master-ball', null],
  ['legendary', '500.000 Pokédólares', 3, 'amulet-coin', 500000],
  ['rainbow', '1.000.000 Pokédólares', 1, 'amulet-coin', 1000000],
  ['great', '+2 tiradas Lucky Ball', 100, 'premier-ball', null, 2],
  ['great', '+2 tiradas Lucky Ball', 100, 'premier-ball', null, 2],
  ['normal', '10 Poké Balls', 600, 'poke-ball', null],
  ['normal', '10 Great Balls', 200, 'great-ball', null],
  ['normal', '10 Ultra Balls', 60, 'ultra-ball', null],
  ['normal', '+1 tirada Lucky Ball', 100, 'premier-ball', null, 1]
].map(([tier, name, weight, icon, money, credits = 0, eggs]) => ({ tier, name, weight, icon, money, credits, eggs, quantity: eggs?.count ?? Number(name.match(/^(\d+) /)?.[1] ?? 1) }))

const wheelOrder = [0, 1, 18, 22, 24, 6, 12, 4, 9, 17, 25, 2, 8, 13, 20, 3, 15, 7, 26, 19, 23, 10, 5, 21, 27, 14, 16, 11]
export const prizes = wheelOrder.map(index => prizeTable[index])

export const iconFor = icon => !icon ? '' : icon === 'mega-stone' ? shopIconUrl('charizardite-x') : shopIconUrl(icon)

export const isMajor = prize => ['master', 'legendary', 'rainbow'].includes(prize.tier)
const baseMasterWeight = prizes.reduce((sum, prize) => sum + (prize.tier === 'master' ? prize.weight : 0), 0)
export const masterBonus = misses => Math.min(120, Math.max(0, misses - 25) * 4)
export const nextMisses = (misses, prize) => isMajor(prize) ? 0 : Math.min(55, misses + 1)

export function roll(random = Math.random, misses = 0) {
  const bonus = masterBonus(misses)
  let ticket = random() * 10000
  const index = prizes.findIndex(({ weight, tier, name }) => {
    if (tier === 'master') weight += bonus * weight / baseMasterWeight
    if (name === '5 Poké Balls') weight -= bonus
    return (ticket -= weight) < 0
  })
  const prize = prizes[index]
  if (prize.icon !== 'mega-stone') return { ...prize, index }
  const stones = Object.entries(megaForms)
  const [stone, form] = stones[Math.floor(random() * stones.length)]
  return { ...prize, index, stone, name: 'Megapiedra · ' + megaName(form), resultIcon: form.icon }
}
