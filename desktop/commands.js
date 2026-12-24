const aliases = new Map([
  ['!captura', '!catch'], ['!capturar', '!catch'],
  ['!invocar', '!summon'], ['!invocarshiny', '!summonshiny'],
  ['!retirar', '!summon out'], ['!registrar', '!poke join'],
  ['!challengue', '!challenge'], ['!reto', '!challenge'],
  ['!badges', '!medallas'], ['!caramelo', '!candy'], ['!bolas', '!balls'], ['!inventory', '!balls'], ['!inventario', '!balls'],
  ['!evolución', '!evolve'], ['!evolucion', '!evolve'], ['!evolucionar', '!evolve']
])
const ballAliases = { ball: 'normal', normal: 'normal', super: 'great', 'súper': 'great', ultra: 'ultra', maestra: 'master' }

export function normalizeCommand(raw) {
  const text = raw.replace(/^[\s\u200B-\u200F\u2060\u2066-\u2069]+/u, '').trim()
  if (!text.startsWith('!')) return text
  const [command, ...args] = text.toLowerCase().split(/\s+/)
  let name = aliases.get(command) ?? command
  let argument = args.join(' ')
  if (name === '!challenge' && ['accept', 'cancel'].includes(argument)) { name = argument === 'accept' ? '!accept' : '!decline'; argument = '' }
  if (name === '!poke' && argument === 'bag') { name = '!balls'; argument = '' }
  if (name === '!poke' && argument === 'unir') argument = 'join'
  if (name === '!summon' && argument === 'fuera') argument = 'out'
  if (name === '!summon' && (argument.startsWith('shiny ') || argument.endsWith(' shiny'))) {
    name = '!summonshiny'
    argument = argument.startsWith('shiny ') ? argument.slice(6) : argument.slice(0, -6)
  }
  if (name === '!catch' && Object.hasOwn(ballAliases, argument)) argument = ballAliases[argument]
  return argument ? name + ' ' + argument : name
}

const gameCommands = new Set(['!catch', '!summon', '!summonshiny', '!evolve', '!candy', '!balls',
  '!legendaryticket', '!shiny', '!challenge', '!accept', '!decline', '!web'])

export function recognizedChatCommand(raw) {
  if (typeof raw !== 'string') return null
  const text = normalizeCommand(raw)
  const [command, ...args] = text.split(' ')
  if (text === '!top' || text === '!trainercard' || text === '!medallas' || gameCommands.has(command)) return text
  if (command === '!poke' && ['join', 'web', 'help'].includes(args.join(' '))) return text
  return null
}
