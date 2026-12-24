import { megaForms } from './megas.js'

export const arenaShopItems = ['rocky-helmet','eviolite', 'loaded-dice', 'toxic-orb', 'flame-orb', 'pocket-stomach', 'quick-claw', 'damp-rock', 'heat-rock', 'grip-claw', 'wise-glasses', 'shell-bell', 'leppa-berry', 'leftovers', 'rusted-sword', 'rusted-shield', 'douse-drive', 'shock-drive', 'burn-drive', 'chill-drive']

const effects = {
  eviolite: ['Duplica Defensa y Defensa Especial si el Pokémon puede evolucionar normalmente.', 'Doubles Defense and Special Defense if the holder can still evolve normally.'],
  'rocky-helmet':['Devuelve el 10% del daño físico recibido, hasta el 5% de los PS máximos del atacante, una vez por segundo.','Returns 10% of physical damage up to 5% of attacker max HP, once per second.'],
  'exp-share':['Permanente. Reparte un 25% extra de la EXP ganada en combate del stream entre las demás familias participantes de tu equipo. No requiere equiparlo.','Permanently shares an extra 25% of stream battle XP among your other participating families. No equipment needed.'],
  'loaded-dice': ['+1 golpe fijo o garantiza al menos el máximo menos dos. No se acumula con Encadenado.', '+1 fixed hit or at least the maximum minus two. Does not stack with Skill Link.'],
  'ability-capsule': ['Cambia la habilidad activa desde la ficha de un Pokémon.', 'Changes the active ability from a Pokémon’s card.'],
  'vitamin-complex': ['Otorga un punto de entrenamiento para asignar en la ficha de un Pokémon.', 'Grants one training point to allocate from a Pokémon card.'],
  'shiny-dust': ['Convierte tu compañero invocado en shiny con !shiny.', 'Makes your summoned companion shiny with !shiny.'],
  'poke-ball': ['Poké Ball con probabilidad de captura básica.', 'Poké Ball with a basic catch chance.'],
  'great-ball': ['Mejora la probabilidad de captura de una Poké Ball.', 'Has a higher catch chance than a Poké Ball.'],
  'ultra-ball': ['Mejora la probabilidad de captura de una Super Ball.', 'Has a higher catch chance than a Great Ball.'],
  'master-ball': ['Garantiza la captura si el encuentro sigue activo.', 'Guarantees a catch while the encounter is active.'],
  'sitrus-berry': ['Recupera PS al bajar al 20%.', 'Restores HP at 20% HP or below.'],
  'toxic-orb': ['Envenena al portador mientras lo lleve equipado.', 'Poisons the holder while equipped.'],
  'flame-orb': ['Quema al portador mientras lo lleve equipado.', 'Burns the holder while equipped.'],
  'pocket-stomach': ['Aumenta los PS máximos un 50% y reduce el daño directo un 80%.', 'Increases max HP by 50% and reduces direct damage by 80%.'],
  'quick-claw': ['18% de probabilidad de reducir la espera tras atacar.', '18% chance to shorten the delay after an attack.'],
  'damp-rock': ['La lluvia dura 5 segundos más.', 'Rain lasts 5 seconds longer.'],
  'heat-rock': ['El sol dura 5 segundos más.', 'Sun lasts 5 seconds longer.'],
  'grip-claw': ['Extiende el efecto de los ataques que atrapan rivales.', 'Extends trapping effects.'],
  'wise-glasses': ['Aumenta un 10% el daño especial.', 'Increases special damage by 10%.'],
  'shell-bell': ['Cura un 12% del daño infligido.', 'Heals for 12% of damage dealt.'],
  'leppa-berry': ['Añade 2 PP a los movimientos normales.', 'Adds 2 PP to non-ultimate moves.'],
  leftovers: ['Recupera PS durante la batalla y refuerza los movimientos de curación.', 'Restores HP during battle and improves recovery moves.'],
  'rusted-sword': ['Activa la forma Espada Suprema de Zacian.', 'Activates Zacian’s Crowned Sword form.'],
  'rusted-shield': ['Activa la forma Escudo Supremo de Zamazenta.', 'Activates Zamazenta’s Crowned Shield form.'],
  'legendary-tracker': ['Hace que el próximo encuentro sea legendario. Se usa fuera de combate.', 'Makes the next wild encounter legendary. Use it outside battle.'],
  'rare-candy': ['Da experiencia al Pokémon invocado.', 'Gives experience to the summoned Pokémon.'],
  'challenge-ticket': [
    'Invoca un Pokémon y prepara un equipo de cuatro. Usa !challenge usuario apuesta. El mínimo es el precio del ticket. Tu rival tiene 60 s para usar !challenge accept o !challenge cancel. Al aceptar se consume el ticket y el combate empieza en 30 s. El ganador se lleva el bote.',
    'Summon a Pokémon and prepare a team of four. Use !challenge user wager. The minimum is the ticket price. Your opponent has 60 seconds to use !challenge accept or !challenge cancel. Acceptance consumes the ticket and starts a 30-second countdown. The winner takes the pot.'
  ],
  'poke-egg': ['Eclosiona al comprarlo y revela un Pokémon en su primera etapa.', 'Hatches on purchase and reveals a first-stage Pokémon.']
}

export function itemEffect(item, english) {
  if (Object.hasOwn(megaForms, item)) return english ? 'Mega Evolves its matching Pokémon in battle if you own a Mega Bracelet.' :
    'Megaevoluciona al Pokémon correspondiente en combate si tienes Megabrazalete.'
  if (effects[item]) return effects[item][Number(english)]
  if (item.endsWith('-drive')) return english ? 'Changes Genesect’s form and Techno Blast’s type.' : 'Cambia la forma de Genesect y el tipo de Tecno Shock.'
  if (heldItems[item]?.[2]) return english ? 'Boosts damage from moves of the matching type by 10%.' : 'Aumenta un 10% el daño de los movimientos del tipo correspondiente.'
  return ''
}

export const heldItems = {
  'sitrus-berry': ['Baya Zidra', 'Sitrus Berry'],
  'toxic-orb': ['Toxisfera', 'Toxic Orb'],
  'flame-orb': ['Llamasfera', 'Flame Orb'],
  'pocket-stomach': ['Estómago de bolsillo', 'Pocket Stomach'],
  'quick-claw': ['Garra Rápida', 'Quick Claw'],
  'damp-rock': ['Roca Lluvia', 'Damp Rock'],
  'heat-rock': ['Roca Calor', 'Heat Rock'],
  'grip-claw': ['Garra Garfio', 'Grip Claw'],
  'wise-glasses': ['Gafas Especiales', 'Wise Glasses'],
  'shell-bell': ['Cascabel Concha', 'Shell Bell'],
  'leppa-berry': ['Baya Zanama', 'Leppa Berry'],
  leftovers: ['Restos', 'Leftovers'],
  'rusted-sword': ['Espada Oxidada', 'Rusted Sword'],
  'rusted-shield': ['Escudo Oxidado', 'Rusted Shield'],
  'douse-drive': ['HidroROM', 'Douse Drive', 'water'],
  'shock-drive': ['FulgoROM', 'Shock Drive', 'electric'],
  'burn-drive': ['PiroROM', 'Burn Drive', 'fire'],
  'chill-drive': ['CrioROM', 'Chill Drive', 'ice'],
  'silk-scarf': ['Pañuelo Seda', 'Silk Scarf', 'normal'],
  'black-belt': ['Cinturón Negro', 'Black Belt', 'fighting'],
  'sharp-beak': ['Pico Afilado', 'Sharp Beak', 'flying'],
  'poison-barb': ['Flecha Venenosa', 'Poison Barb', 'poison'],
  'soft-sand': ['Arena Fina', 'Soft Sand', 'ground'],
  'hard-stone': ['Piedra Dura', 'Hard Stone', 'rock'],
  'silver-powder': ['Polvo Plata', 'Silver Powder', 'bug'],
  'spell-tag': ['Hechizo', 'Spell Tag', 'ghost'],
  'metal-coat': ['Revestimiento Metálico', 'Metal Coat', 'steel'],
  charcoal: ['Carbón', 'Charcoal', 'fire'],
  'mystic-water': ['Agua Mística', 'Mystic Water', 'water'],
  'miracle-seed': ['Semilla Milagro', 'Miracle Seed', 'grass'],
  magnet: ['Imán', 'Magnet', 'electric'],
  'twisted-spoon': ['Cuchara Torcida', 'Twisted Spoon', 'psychic'],
  'never-melt-ice': ['Antiderretir', 'Never-Melt Ice', 'ice'],
  'dragon-fang': ['Colmillo Dragón', 'Dragon Fang', 'dragon'],
  'black-glasses': ['Gafas de Sol', 'Black Glasses', 'dark'],
  'pixie-plate': ['Tabla Duende', 'Pixie Plate', 'fairy'],
  eviolite: ['Mineral Evolutivo', 'Eviolite'],
  'rocky-helmet': ['Casco Dentado','Rocky Helmet'],

  'loaded-dice': ['Dado Trucado', 'Loaded Dice'],
  ...Object.fromEntries(Object.entries(megaForms).map(([stone, form]) => [stone, form.stoneNames]))
}
