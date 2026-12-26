import { moveMatchesAnatomy } from '../ui/tm.js'
import { trainingRules } from '../ui/training.js'
import baseStatsData from '../ui/base-stats.json' with { type: 'json' }
import bundledLearnsets from '../ui/learnsets.json' with { type: 'json' }
import legacyLearnsetFingerprints from '../ui/legacy-learnset-fingerprints.json' with { type: 'json' }
import extraMoves from '../ui/battle-moves.json' with { type: 'json' }
import tacticalMoves from '../ui/tactical-moves.json' with { type: 'json' }
import combatBalance from '../ui/combat-balance.json' with { type: 'json' }
import bundledStatusMoves from '../ui/statusmoves.json' with { type: 'json' }
import damageTags from '../ui/move-tags.json' with { type: 'json' }
import { nationalStats, typeChart } from './national-stats.js'
import { ultimateLevel } from '../ui/levels.js'
import { regionalSpecies } from '../ui/regional-species.js'
import { evolutionChildren, evolutionParent, nextEvolutionLevel } from '../ui/evolution.js'

import { activeAbility, battleFormAssets } from '../ui/abilities.js'
import { activeMegaBalance, battleLevelFactor, megaForms, megaStats } from '../ui/megas.js'
import { heldItems } from '../ui/held-items.js'
import { moveAnimation } from '../ui/move-animation.js'

export const arena = { width: 1920, height: 550, floor: 380 }
const ultimateSpecs = {
  normal: ['Hiperrayo', 'beam', 86],
  fire: ['Vórtice de Fuego', 'vortex', 22, 4],
  water: ['Triple Oleaje', 'waves', 29, 3],
  electric: ['Tormenta Bifurcada', 'thunder', 57, 2],
  ice: ['Rayo Glacial', 'ice', 57],
  grass: ['Rayo Solar Supremo', 'beam', 91],
  fighting: ['Combate Cercano', 'combo', 10, 10],
  poison: ['Lanzamugre', 'trash', 108],
  ground: ['Fisura', 'fissure', 75],
  flying: ['Tornado Ascendente', 'tornado', 15, 4],
  psychic: ['Caída Telequinética', 'telekinesis', 66, 2],
  bug: ['Red de Polen', 'web', 55, 2],
  rock: ['Lluvia de Meteoritos', 'meteors', 23, 4],
  ghost: ['Pesadilla Colectiva', 'nightmare', 0, 2],
  dragon: ['Cometa Draco', 'comets', 27, 4],
  dark: ['Pulso Nocturno', 'orbs', 19, 5],
  steel: ['Viga Colosal', 'girder', 32, 3],
  fairy: ['Bruma Explosiva', 'mist', 17, 5]
}
const ultimates = Object.fromEntries(Object.entries(ultimateSpecs).map(([type, [name, visual, power, pulses = 1]]) =>
  ['ultimate-' + type, { name, visual, power, pulses, type, kind: 'ultimate', ultimate: type, reach: arena.width }]))
let learnsets = bundledLearnsets
let statusMoves = bundledStatusMoves
const moves = {
  raidlopunnykick: { name: 'Patada Meteórica de Lopunny', type: 'fighting', kind: 'rush',
    damageClass: 'physical', power: 88, reach: 215, cooldown: 5, pp: 8 },
  'ultimate-spinda': { name: 'Danza Caótica', type: 'normal', kind: 'ultimate', ultimate: 'normal',
    visual: 'chaotic-dance', power: 0, duration: 3, reach: arena.width, pp: 1 },
  quickdash: { name: 'Embestida Veloz', type: 'normal', kind: 'rush', damageClass: 'physical', power: 24,
    reach: 208, windup: .19, cooldown: 4, pp: 12, push: 155 },
  magnetism: { name: 'Magnetismo', type: 'electric', kind: 'projectile', damageClass: 'status', power: 0, reach: 540,
    visual: 'electric', duration: 3, cooldown: 16, pp: 3, tags: ['status', 'reposition', 'crowdControl'] },
  windpush: { name: 'Ráfaga Repulsora', type: 'flying', kind: 'area', damageClass: 'special', power: 28,
    reach: 265, push: 560, cooldown: 8, pp: 8, tags: ['reposition', 'crowdControl'] },
  dizzypunch: { name: 'Puño Mareo', type: 'normal', kind: 'rush', visual: 'punch', damageClass: 'physical',
    power: 42, reach: 132, cooldown: 3.2, pp: 12, confuse: true, confuseChance: .25, tags: ['punch', 'crowdControl'] },
  sing: { name: 'Canto', type: 'normal', kind: 'target', power: 0, reach: 340, effect: 'sleep', chance: .65, cooldown: 8, pp: 8 },
  hypervoice: { name: 'Vozarrón', type: 'normal', kind: 'area', damageClass: 'special', power: 48, reach: 245, cooldown: 4, pp: 12 },
  thunderwave: { name: 'Onda Trueno', type: 'electric', kind: 'target', power: 0, reach: 355, effect: 'paralysis', chance: .8, cooldown: 7, pp: 10 },
  spindastagger: { name: 'Paso Tambaleante', type: 'normal', kind: 'target', power: 0, reach: 335, pp: 6, cooldown: 8, duration: 3,
    tags: ['status', 'debuff', 'crowdControl'], tactical: { target: 'enemy', effect: 'statDrop', stages: { speed: -1, specialAttack: -1 } } },
  'ultimate-sanctuary': { name: 'Santuario Dorado', type: 'fairy', kind: 'ultimate', ultimate: 'fairy',
    visual: 'sanctuary', power: 0, duration: 3, reach: arena.width, pp: 1 },
  raidcannons: { name: 'Hidrobomba de Cañones', type: 'water', kind: 'projectile', visual: 'hydro', power: 78, reach: 720, pp: 16, count: 2, cooldown: 5.5, push: 510 },
  raidgeysers: { name: 'Cadena de Géiseres', type: 'water', kind: 'area', visual: 'raid-geysers', power: 61, reach: 540, pp: 15, cooldown: 7 },
  raidvinewave: { name: 'Ola de Enredaderas', type: 'grass', kind: 'area', power: 54, reach: 300, pp: 12, cooldown: 5, visual: 'storm' },
  raidtorrent: { name: 'Marea Dinamax', type: 'water', kind: 'area', power: 57, reach: 330, pp: 12, cooldown: 5.3, visual: 'storm' },
  raidthunder: { name: 'Trueno de la Cumbre', type: 'electric', kind: 'area', power: 64, reach: 340, pp: 10, cooldown: 6.5, visual: 'electric' },
  raidshellslam: { name: 'Impacto de Caparazón', type: 'normal', kind: 'area', damageClass: 'physical', power: 69, reach: 320, pp: 12, cooldown: 6, visual: 'storm' },
  raidwildfire: { name: 'Llamarada Gigamax', type: 'fire', kind: 'area', power: 72, reach: 370, pp: 12, cooldown: 7, effect: 'burn', chance: .18, visual: 'storm' },
  raiddragonstorm: { name: 'Tempestad Dragón', type: 'dragon', kind: 'area', power: 67, reach: 370, pp: 12, cooldown: 6.5, visual: 'storm' },
  raidmeteorcrash: { name: 'Colisión Meteórica', type: 'steel', kind: 'area', damageClass: 'physical', power: 74, reach: 345, pp: 11, cooldown: 6.4, visual: 'storm' },
  raidcreamwave: { name: 'Cascada de Crema Gigamax', type: 'fairy', kind: 'area', power: 67, reach: 355, pp: 11, cooldown: 6, visual: 'storm' },
  dragonclaw: { name: 'Garra Dragón', type: 'dragon', kind: 'rush', power: 52, reach: 145, pp: 10, cooldown: 2.8, animation: 'Scratch' },
  outrage: { name: 'Enfado', type: 'dragon', kind: 'rush', power: 76, reach: 165, pp: 5, cooldown: 7, selfConfuse: 2.4 },
  dragonpulse: { name: 'Pulso Dragón', type: 'dragon', kind: 'projectile', power: 54, reach: 550, pp: 10, cooldown: 3 },
  dracometeor: { name: 'Cometa Draco', type: 'dragon', kind: 'target', power: 75, reach: 490, pp: 5, cooldown: 7, visual: 'meteors' },
  dualchop: { name: 'Golpe Bis', type: 'dragon', kind: 'projectile', damageClass: 'physical', power: 21, count: 2, reach: 345, pp: 8, cooldown: 3.4 },
  rockblast: { name: 'Pedrada', type: 'rock', kind: 'projectile', damageClass: 'physical', power: 15, count: 3, reach: 430, pp: 8, cooldown: 3.5 },
  watershuriken: { name: 'Shuriken de Agua', type: 'water', kind: 'projectile', power: 15, count: 3, reach: 475, pp: 8, cooldown: 3.4 },
  bonemerang: { name: 'Huesomerang', type: 'ground', kind: 'projectile', damageClass: 'physical', power: 24, count: 2, reach: 420, pp: 8, cooldown: 3.4 },
  aquatail: { name: 'Acua Cola', type: 'water', kind: 'rush', power: 55, reach: 135, pp: 10, cooldown: 3 },
  flamecharge: { name: 'Nitrocarga', type: 'fire', kind: 'rush', power: 46, reach: 155, pp: 10, cooldown: 2.7 },
  thunderpunch: { name: 'Puño Trueno', type: 'electric', kind: 'rush', power: 48, reach: 145, pp: 10, cooldown: 2.8, effect: 'paralysis', chance: .12 },
  powergem: { name: 'Joya de Luz', type: 'rock', kind: 'projectile', power: 54, reach: 475, pp: 10, cooldown: 3.2 },
  earthpower: { name: 'Tierra Viva', type: 'ground', kind: 'target', power: 57, reach: 405, pp: 10, cooldown: 3.6 },
  pollenpuff: { name: 'Bola de Polen', type: 'bug', kind: 'support', healAlly: .12, power: 0, reach: 500, pp: 15, cooldown: 2 },
  healpulse: { name: 'Pulso Cura', type: 'psychic', kind: 'support', healAlly: .32, power: 0, reach: 500, pp: 2, cooldown: 11 },
  ...ultimates,
  struggle: { name: 'Forcejeo', type: 'normal', kind: 'rush', power: 1, reach: 160, cooldown: 1.15, struggle: true },
  judgment: { name: 'Sentencia', type: 'normal', kind: 'target', power: 56, reach: 430 },
  multiattack: { name: 'Multiataque', type: 'normal', kind: 'rush', power: 53, reach: 140 },
  technoblast: { name: 'Tecno Shock', type: 'normal', kind: 'projectile', power: 56, reach: 520 },
  relicsong: { name: 'Canto Arcaico', type: 'normal', kind: 'area', power: 36, reach: 350 },
  payday: { name: 'Día de Pago', type: 'normal', kind: 'projectile', power: 32, reach: 480, pp: 60, cooldown: 1, reward: 100 },
  makeitrain: { name: 'Fiebre Dorada', type: 'steel', kind: 'area', power: 45, reach: 375, cooldown: 2, reward: 400 },
  dragondarts: { name: 'Dracoflechas', type: 'dragon', kind: 'projectile', damageClass: 'physical', power: 26, reach: 510, count: 2, visual: 'dreepy' },
  tackle: { name: 'Placaje', type: 'normal', kind: 'rush', power: 34, reach: 110 },
  ember: { name: 'Ascuas', type: 'fire', kind: 'projectile', power: 28, reach: 510, effect: 'burn', chance: .1 },
  water: { name: 'Pistola Agua', type: 'water', kind: 'projectile', power: 28, reach: 510 },
  leaf: { name: 'Hoja Afilada', type: 'grass', kind: 'projectile', damageClass: 'physical', power: 28, reach: 510 },
  pulse: { name: 'Pulso', type: null, kind: 'projectile', power: 24, reach: 510 },
  guard: { name: 'Protección', type: 'normal', kind: 'guard', power: 0, reach: 0, protect: true, pp: 5, cooldown: 7 },
  recover: { name: 'Recuperación', type: 'normal', kind: 'guard', power: 0, reach: 0, heal: .4, pp: 1, cooldown: 10 },
  synthesis: { name: 'Síntesis', type: 'grass', kind: 'guard', power: 0, reach: 0, heal: .4, pp: 1, cooldown: 10 },
  saltcure: { name: 'Salazón', type: 'rock', kind: 'target', visual: 'salt', power: 28, reach: 350, ongoing: 'salt', cooldown: 7 },
  wrap: { name: 'Constricción', type: 'normal', kind: 'target', visual: 'wrap', power: 18, reach: 145, ongoing: 'wrap', cooldown: 6 },
  infestation: { name: 'Acoso', type: 'bug', kind: 'target', visual: 'infestation', power: 23, reach: 280, ongoing: 'infestation', cooldown: 7 },
  dig: { name: 'Excavar', type: 'ground', kind: 'maneuver', visual: 'dig', damageClass: 'physical', power: 66, reach: 430, cooldown: 10 },
  fly: { name: 'Vuelo', type: 'flying', kind: 'maneuver', visual: 'fly', damageClass: 'physical', power: 69, reach: 460, cooldown: 11 },
  pin: { name: 'Pin Misil', type: 'bug', kind: 'projectile', visual: 'bullet', damageClass: 'physical', power: 16, count: 3, reach: 390 },
  thunder: { name: 'Impactrueno', type: 'electric', kind: 'projectile', power: 27, reach: 510, effect: 'paralysis', chance: .1 },
  ice: { name: 'Rayo Hielo', type: 'ice', kind: 'projectile', power: 29, reach: 510, effect: 'freeze', chance: .1 },
  frost: { name: 'Vaho Gélido', type: 'ice', kind: 'target', visual: 'frost', power: 43, reach: 430, effect: 'freeze', chance: .15, cooldown: 3.2 },
  lightning: { name: 'Trueno', type: 'electric', kind: 'target', visual: 'lightning', power: 56, reach: 500, effect: 'paralysis', chance: .2, cooldown: 4.8 },
  hydro: { name: 'Hidrobomba', type: 'water', kind: 'projectile', visual: 'hydro', power: 62, reach: 590, recoil: 960, push: 900, cooldown: 4.5 },
  bubbles: { name: 'Rayo Burbuja', type: 'water', kind: 'projectile', visual: 'bubbles', power: 38, reach: 475, cooldown: 2.2 },
  fireblast: { name: 'Llamarada', type: 'fire', kind: 'projectile', visual: 'fireblast', power: 68, reach: 560,
    push: 620, effect: 'burn', chance: .1, cooldown: 5 },
  aura: { name: 'Esfera Aural', type: 'fighting', kind: 'projectile', visual: 'aura', power: 55, reach: 510, recoil: 300, cooldown: 3.6 },
  rain: { name: 'Danza Lluvia', kind: 'guard', field: 'rain', cooldown: 15 },
  toxic: { name: 'Tóxico', type: 'poison', kind: 'target', power: 0, reach: 350, pp: 15, cooldown: 7, effect: 'poison', chance: .5 },
  confuseray: { name: 'Rayo Confuso', type: 'ghost', kind: 'target', visual: 'telekinesis', power: 0, reach: 340, pp: 12, cooldown: 8, confuse: true },
  populationbomb: { name: 'Proliferación', type: 'normal', kind: 'projectile', visual: 'swift', damageClass: 'physical', power: 10, reach: 300, pp: 10, cooldown: 5.5, count: 5, maxCount: 10, push: 14 },
  sun: { name: 'Día Soleado', kind: 'guard', field: 'sun', cooldown: 15 },
  hail: { name: 'Granizo', type: 'ice', kind: 'guard', field: 'hail', cooldown: 15 },
  sandstorm: { name: 'Tormenta de Arena', type: 'rock', kind: 'guard', field: 'sandstorm', cooldown: 15 },
  electricField: { name: 'Campo Eléctrico', kind: 'guard', field: 'electric', cooldown: 15 },
  grassField: { name: 'Campo de Hierba', kind: 'guard', field: 'grass', cooldown: 15 },
  confusion: { name: 'Confusión', type: 'psychic', kind: 'projectile', power: 30, reach: 450, push: 455 },
  poison: { name: 'Residuos', type: 'poison', kind: 'projectile', power: 25, reach: 420, effect: 'poison', chance: .3 },
  toxicspikes: { name: 'Púas Tóxicas', type: 'poison', kind: 'target', power: 0, reach: 360, hazard: 'toxic',
    duration: 12, cooldown: 13, pp: 4, tags: ['status', 'debuff', 'crowdControl'] },
  spikes: { name: 'Espinas', type: 'poison', kind: 'target', power: 0, reach: 330, hazard: true, cooldown: 8 },
  spores: { name: 'Somnífero', type: 'grass', kind: 'projectile', power: 0, reach: 330, effect: 'sleep', chance: .55 },
  agility: { name: 'Agilidad', kind: 'guard', boost: 'speed' },
  double: { name: 'Doble Equipo', kind: 'guard', boost: 'evasion' },
  amnesia: { name: 'Amnesia', kind: 'guard', boost: 'mind' },
  quick: { name: 'Ataque Rápido', type: 'normal', kind: 'rush', power: 41, reach: 145, animation: 'Charge' },
  bite: { name: 'Mordisco', type: 'dark', kind: 'rush', power: 47, reach: 110, animation: 'Bite', flinch: .1 },
  wing: { name: 'Ataque Ala', type: 'flying', kind: 'rush', power: 45, reach: 145 },
  claw: { name: 'Garra Dragón', type: 'dragon', kind: 'rush', power: 57, reach: 140, animation: 'Scratch' },
  kick: { name: 'Patada Baja', type: 'fighting', kind: 'rush', power: 49, reach: 130, animation: 'Kick' },
  punch: { name: 'Puño Dinámico', type: 'fighting', kind: 'rush', visual: 'punch', power: 61, reach: 128, animation: 'Strike', cooldown: 3.4 },
  roll: { name: 'Desenrollar', type: 'rock', kind: 'rush', power: 50, reach: 160, animation: 'Roll' },
  jab: { name: 'Puya Nociva', type: 'poison', kind: 'rush', power: 50, reach: 120, effect: 'poison', chance: .25 },
  lunge: { name: 'Tijera X', type: 'bug', kind: 'rush', power: 55, reach: 140 },
  meteor: { name: 'Puño Meteoro', type: 'steel', kind: 'rush', power: 55, reach: 130 },
  quake: { name: 'Terremoto', type: 'ground', kind: 'area', damageClass: 'physical', visual: 'quake', power: 62, reach: 380 },
  bulldoze: { name: 'Terratemblor', type: 'ground', kind: 'area', damageClass: 'physical', visual: 'quake', power: 37, reach: 170 },
  blizzard: { name: 'Ventisca', type: 'ice', kind: 'area', visual: 'storm', power: 62, reach: 355, effect: 'freeze', chance: .1 },
  discharge: { name: 'Chispazo', type: 'electric', kind: 'area', visual: 'electric', power: 53, reach: 290, effect: 'paralysis', chance: .2 },
  heat: { name: 'Onda Ígnea', type: 'fire', kind: 'area', visual: 'storm', power: 61, reach: 315, effect: 'burn', chance: .1 },
  surf: { name: 'Surf', type: 'water', kind: 'area', visual: 'storm', power: 59, reach: 330 },
  solar: { name: 'Rayo Solar', type: 'grass', kind: 'projectile', visual: 'beam', power: 60, reach: 610, channel: 1, cooldown: 5 },
  focus: { name: 'Puño Certero', type: 'fighting', kind: 'rush', visual: 'punch', power: 76, reach: 160, channel: .8, cooldown: 6 },
  swarm: { name: 'Enjambre de abejas', type: 'bug', kind: 'projectile', visual: 'swarm', power: 48, reach: 435, cooldown: 3.1 },
  seed: { name: 'Drenadoras', type: 'grass', kind: 'target', visual: 'seed', power: 0, reach: 375, cooldown: 9, leech: true },
  giga: { name: 'Gigadrenado', type: 'grass', kind: 'target', visual: 'drain', power: 44, reach: 410, drain: .5, cooldown: 4.1 },
  kiss: { name: 'Beso Drenaje', type: 'fairy', kind: 'target', visual: 'drain', power: 39, reach: 320, drain: .65, cooldown: 4.4 },
  drainpunch: { name: 'Puño Drenaje', type: 'fighting', kind: 'rush', visual: 'drain', power: 53, reach: 134, drain: .5, cooldown: 3.5 },
  wisp: { name: 'Fuego Fatuo', type: 'fire', kind: 'target', visual: 'wisp', power: 0, reach: 360, effect: 'burn', chance: .8, cooldown: 7 },
  teleport: { name: 'Teletransporte', type: 'psychic', kind: 'guard', blink: true, cooldown: 7 },
  dream: { name: 'Come Sueños', type: 'psychic', kind: 'target', visual: 'drain', power: 67, reach: 470, drain: .5, needsSleep: true, cooldown: 4.8 },
  hypnosis: { name: 'Hipnosis', type: 'psychic', kind: 'target', visual: 'psychic', power: 0, reach: 370, effect: 'sleep', chance: .6, cooldown: 7 },
  bullet: { name: 'Semilladora', type: 'grass', kind: 'projectile', damageClass: 'physical', visual: 'bullet', power: 15, reach: 435, count: 3, cooldown: 3.2 },
  spear: { name: 'Carámbano', type: 'ice', kind: 'projectile', damageClass: 'physical', power: 16, reach: 455, count: 3, cooldown: 3.4 },
  horn: { name: 'Cornada', type: 'normal', kind: 'rush', power: 46, reach: 126, cooldown: 1.8, flinch: .1 },
  peck: { name: 'Picotazo', type: 'flying', kind: 'rush', power: 34, reach: 115, animation: 'Strike' },
  sting: { name: 'Picotazo Veneno', type: 'poison', kind: 'projectile', damageClass: 'physical', visual: 'sting', power: 32,
    reach: 335, effect: 'poison', chance: .22, cooldown: 1.4 },
  slash: { name: 'Cuchillada', type: 'normal', kind: 'rush', power: 48, reach: 135, animation: 'Scratch', cooldown: 1.65 },
  swift: { name: 'Rapidez', type: 'normal', kind: 'projectile', visual: 'swift', power: 36, reach: 450 },
  acid: { name: 'Ácido', type: 'poison', kind: 'projectile', power: 29, reach: 395 },
  mud: { name: 'Disparo Lodo', type: 'ground', kind: 'projectile', power: 34, reach: 390 },
  rocks: { name: 'Lanzarrocas', type: 'rock', kind: 'projectile', damageClass: 'physical', power: 36, reach: 370 },
  string: { name: 'Disparo Demora', type: 'bug', kind: 'target', visual: 'string', power: 0, reach: 340, slow: true, cooldown: 5 },
  headbutt: { name: 'Golpe Cabeza', type: 'normal', kind: 'rush', power: 52, reach: 130, flinch: .1 },
  psychic: { name: 'Psíquico', type: 'psychic', kind: 'target', visual: 'psychic', power: 59, reach: 510, cooldown: 3.8 },
  shadow: { name: 'Bola Sombra', type: 'ghost', kind: 'projectile', power: 53, reach: 460, recoil: 630, push: 660, cooldown: 2.8 },
  buzz: { name: 'Zumbido', type: 'bug', kind: 'area', visual: 'storm', power: 51, reach: 230 },
  gust: { name: 'Tornado', type: 'flying', kind: 'projectile', power: 40, reach: 430, projectilePiercing: true, push: 600, recoil: 280 },
  air: { name: 'Tajo Aéreo', type: 'flying', kind: 'projectile', power: 43, reach: 465, push: 480, animation: 'Strike', flinch: .1 },
  dragon: { name: 'Dragoaliento', type: 'dragon', kind: 'projectile', power: 44, reach: 490, effect: 'paralysis', chance: .15 },
  fairy: { name: 'Voz Cautivadora', type: 'fairy', kind: 'area', power: 46, reach: 240 },
}
Object.assign(moves, extraMoves, tacticalMoves)
for (const [id, move] of Object.entries(moves)) {
  const tags = [...(move.tags ?? []), ...Object.entries(damageTags).filter(([, ids]) => ids.includes(id)).map(([tag]) => tag)]
  if (move.kind === 'support' || move.teamBarrier || move.teamBoost) tags.push('support')
  if (move.heal || move.healAlly || move.healTeam) tags.push('heal')
  if (move.protect || move.teamBarrier && move.teamBarrier !== 'status') tags.push('shield')
  if (move.stages || move.boost || move.teamBoost || move.dragonAura) tags.push('buff')
  if (move.reviveAlly) tags.push('revive')
  if (move.teamCleanse) tags.push('cleanse')
  if (tags.length) move.tags = [...new Set(tags)]
}
const progressionCache = new Map()
const originalMoves = Object.fromEntries(Object.entries(moves).map(([key, move]) => [key, {...move}]))
const upgradedStockLearnsets = new WeakMap()

// Stock progression shipped in f661b23. Never replace unrelated custom slots.
const oldDragapult = ['dualchop','fireblast','double','dragondarts']
function upgradeStockLearnsets(data) {
  if (data === bundledLearnsets) return data
  if (upgradedStockLearnsets.has(data)) return upgradedStockLearnsets.get(data)
  let species
  for (const [id, entry] of Object.entries(data.species)) {
    if (!Array.isArray(entry?.moves) || !legacyLearnsetFingerprints[id] || !bundledLearnsets.species[id]) continue
    const stock = bundledLearnsets.species[id]
    const oldDefault = id === '887' && JSON.stringify(entry.progression) === JSON.stringify(oldDragapult) &&
      ['signature','roles','name'].every(key => JSON.stringify(entry[key]) === JSON.stringify(stock[key]))
    let fingerprint = 2166136261
    for (const char of entry.moves.map(record => Array.isArray(record) ? record.join(':') : '').sort().join(',')) {
      fingerprint = Math.imul(fingerprint ^ char.charCodeAt(0), 16777619)
    }
    const legacyMoves = (fingerprint >>> 0).toString(36) === legacyLearnsetFingerprints[id]
    if (!legacyMoves && !(oldDefault && JSON.stringify(entry.moves) === JSON.stringify(stock.moves))) continue
    species ??= { ...data.species }
    species[id] = { ...entry, moves: stock.moves, ...(oldDefault ? {progression:stock.progression} : {}) }
  }
  const result = species ? { ...data, species } : data
  upgradedStockLearnsets.set(data, result)
  return result
}

function withoutDragonRally(data) {
  if (!data?.species || !data.moves) return data
  const { dragonaura, ...metadata } = data.moves
  const retired = 'dragonaura'
  let changed = Object.hasOwn(data.moves, retired)
  const species = { ...data.species }
  for (const [id, entry] of Object.entries(species)) {
    if (!entry?.moves?.some?.(record => record?.[0] === retired) &&
        entry?.signature?.[0] !== retired && !entry?.progression?.includes?.(retired)) continue
    changed = true
    const updated = { ...entry, moves: entry.moves.filter(record => record?.[0] !== retired) }
    if (updated.signature?.[0] === retired) delete updated.signature
    if (updated.progression?.includes(retired)) delete updated.progression
    species[id] = updated
  }
  return changed ? { ...data, species, moves: metadata } : data
}

export function addNewMovesToLegacyLearnsets(data) {
  if (!data?.moves || !data.species) return data
  data = withoutDragonRally(upgradeStockLearnsets(data))
  const missing = new Set(Object.keys(originalMoves).filter(id => (originalMoves[id].stages || originalMoves[id].tactical ||
    ['toxic', 'populationbomb', 'confuseray', 'icefanfare', 'dracojavelin', 'spectraldart', 'furyswipes'].includes(id) ||
    originalMoves[id].visual === 'pollen') && !Object.hasOwn(data.moves, id)))
  if (!missing.size) return data
  const species = { ...data.species }
  for (const [id, entry] of Object.entries(species)) {
    const additions = (bundledLearnsets.species[id]?.moves ?? []).filter(([move]) =>
      missing.has(move) && !entry.moves.some(([existing]) => existing === move))
    if (additions.length) species[id] = { ...entry, moves: [...entry.moves, ...additions] }
  }
  const metadata = Object.fromEntries([...missing].map(id => [id, bundledLearnsets.moves[id] ?? { name: originalMoves[id].name }]))
  const mergedMoves = { ...data.moves, ...metadata }
  if (missing.has('aquaring')) {
    for (const [id, oldPp] of Object.entries({ healpulse: 2, lifedew: 2, regenerationfield: 2, lunarblessing: 2 })) {
      const entry = mergedMoves[id]
      if (entry?.mechanics?.pp === oldPp) {
        mergedMoves[id] = { ...entry, mechanics: { ...entry.mechanics, pp: bundledLearnsets.moves[id]?.mechanics?.pp ?? originalMoves[id].pp } }
      }
    }
  }
  return { ...data, species, moves: mergedMoves }
}

export function applyLearnsets(data) {
  data = withoutDragonRally(data)
  validateLearnsets(data)
  const adjusted = {}
  for (const [key, move] of Object.entries(originalMoves)) {
    const configured = data.moves[key]?.mechanics
    const formerPollenPuff = key === 'pollenpuff' && configured?.pp === 2 && configured.cooldown === 9
    const settings = move.tactical ? { pp: configured?.pp } : configured
    adjusted[key] = {...move}
    if (settings?.damageClass !== undefined) {
      if (!['physical', 'special', 'status', 'adaptive'].includes(settings.damageClass)) throw new Error('Invalid damage class: ' + key)
      adjusted[key].damageClass = settings.damageClass
    }
    if (settings && Object.hasOwn(settings, 'effect')) {
      if (settings.effect !== null && !['paralysis', 'freeze', 'sleep', 'burn', 'poison'].includes(settings.effect)) throw new Error('Invalid status: ' + key)
      adjusted[key].effect = settings.effect ?? undefined
    }
    for (const [field, min, max] of [['power', 0, 200], ['pp', 1, 99], ['cooldown', .1, 60], ['reach', 0, 4000], ['chance', 0, 1], ['flinch', 0, 1], ['duration', .1, 30], ['trueDamage', 0, 1]]) {
      const value = field === 'trueDamage' ? settings?.[field] ?? bundledLearnsets.moves[key]?.mechanics?.[field] :
        formerPollenPuff && (field === 'pp' || field === 'cooldown') ? move[field] : settings?.[field]
      const oldEconomyDefault = (key === 'payday' && (field === 'pp' && value === 20 || field === 'cooldown' && value === 1.1)) ||
        (key === 'makeitrain' && field === 'cooldown' && value === 3.4)
      if (value === undefined || oldEconomyDefault) continue
      if (!Number.isFinite(value) || value < min || value > max || field === 'pp' && !Number.isInteger(value)) throw new Error('Invalid move setting: ' + key + '.' + field)
      adjusted[key][field] = value
    }
    const ppChange = combatBalance.support.existingPp[key]
    if (ppChange && (adjusted[key].pp === undefined || adjusted[key].pp === ppChange[0])) adjusted[key].pp = ppChange[1]
    const attack = adjusted[key]
    if (attack.power > 0 && !attack.ultimate && !attack.struggle && !key.startsWith('raid') && !key.startsWith('ancestral') && key !== 'populationbomb') {
      const rules = combatBalance.power
      const strength = moveCooldown(attack) <= rules.quickSeconds ? rules.quickCap :
        moveCooldown(attack) >= rules.heavySeconds ? rules.heavyCap : rules.standardCap
      const utility = attack.effect || attack.flinch || attack.drain ? rules.utilityCost : 0
      attack.power = Math.min(attack.power, Math.max(1, Math.floor((strength - utility) / (attack.maxCount ?? attack.count ?? 1))))
    }
  }
  for (const [key, move] of Object.entries(moves)) {
    for (const field of ['power', 'pp', 'cooldown', 'reach', 'damageClass', 'effect', 'chance', 'flinch', 'duration', 'trueDamage']) {
      if (!Object.hasOwn(adjusted[key], field)) delete move[field]
    }
    Object.assign(move, adjusted[key])
  }
  learnsets = data
  progressionCache.clear()
}

export { moves }
export const activeLearnsets = () => learnsets
export const activeStatusMoves = () => statusMoves

const specialStatusKeys = new Set(['spikes-trap', 'toxic-orb', 'ultimate-electric-first', 'ultimate-electric-pulse'])
const validStatusDuration = value => value === -1 || Number.isFinite(value) && value > 0
export function applyStatusMoves(data) {
  if (!data?.estados || !data.movimientos || Array.isArray(data.estados) || Array.isArray(data.movimientos) ||
      typeof data.estados !== 'object' || typeof data.movimientos !== 'object' ||
      Object.keys(bundledStatusMoves.estados).some(kind => !validStatusDuration(data.estados[kind])) ||
      Object.entries(data.movimientos).some(([id, rule]) => !(Object.hasOwn(moves, id) || specialStatusKeys.has(id)) ||
        !rule || !Object.hasOwn(bundledStatusMoves.estados, rule.estado) ||
        !Number.isFinite(rule.probabilidad) || rule.probabilidad < 0 || rule.probabilidad > 1 ||
        (rule.duracion !== undefined && !validStatusDuration(rule.duracion)))) throw new Error('Invalid status move rules')
  if (Object.hasOwn(data.movimientos, 'toxic')) {
    statusMoves = data
  } else {
    const estados = { ...data.estados }
    for (const kind of ['burn', 'poison', 'paralysis']) {
      if (estados[kind] === -1) estados[kind] = bundledStatusMoves.estados[kind]
    }
    statusMoves = { ...data, estados, movimientos: { ...data.movimientos, toxic: bundledStatusMoves.movimientos.toxic } }
  }
}

export function moveStatusRule(id, move) {
  const rule = statusMoves.movimientos[id]
  if (rule) return { effect: rule.estado, chance: rule.probabilidad, statusDuration: rule.duracion ?? statusMoves.estados[rule.estado] }
  return move?.effect ? { effect: move.effect, chance: move.chance, statusDuration: statusMoves.estados[move.effect] } : {}
}

function statusEnd(time, kind, duration = statusMoves.estados[kind]) {
  return duration === -1 ? Infinity : time + duration
}
const loadouts = {
  1: ['tackle', 'leaf', 'spores', 'solar'],
  4: ['tackle', 'ember', 'claw', 'fireblast'],
  7: ['tackle', 'water', 'ice', 'hydro'],
  10: ['tackle', 'string', 'confusion', 'buzz'],
  13: ['sting', 'string', 'lunge', 'swarm'],
  16: ['tackle', 'gust', 'quick', 'air'],
  19: ['tackle', 'quick', 'bite', 'headbutt'],
  21: ['peck', 'quick', 'agility', 'wing'],
  23: ['bite', 'acid', 'poison', 'jab'],
  25: ['quick', 'thunder', 'agility', 'lightning'],
  27: ['tackle', 'roll', 'bulldoze', 'spikes'],
  29: ['tackle', 'acid', 'bite', 'jab'],
  32: ['peck', 'acid', 'horn', 'jab'],
  35: ['tackle', 'swift', 'kiss', 'fairy'],
  37: ['ember', 'wisp', 'sun', 'heat'],
  39: ['pulse', 'hypnosis', 'fairy', 'guard'],
  41: ['bite', 'wing', 'poison', 'air'],
  43: ['acid', 'spores', 'giga', 'solar'],
  46: ['tackle', 'leaf', 'spores', 'lunge'],
  48: ['tackle', 'confusion', 'spores', 'buzz'],
  50: ['tackle', 'mud', 'bulldoze', 'quake'],
  52: ['quick', 'bite', 'slash', 'swift'],
  54: ['water', 'confusion', 'bubbles', 'hydro'],
  56: ['kick', 'quick', 'bite', 'punch'],
  58: ['bite', 'ember', 'agility', 'heat'],
  60: ['water', 'hypnosis', 'drainpunch', 'surf'],
  63: ['confusion', 'teleport', 'amnesia', 'psychic'],
  66: ['tackle', 'kick', 'drainpunch', 'focus'],
  69: ['leaf', 'acid', 'seed', 'giga'],
  72: ['acid', 'water', 'poison', 'hydro'],
  74: ['tackle', 'roll', 'bulldoze', 'quake'],
  77: ['ember', 'kick', 'agility', 'fireblast'],
  79: ['water', 'confusion', 'amnesia', 'surf'],
  81: ['thunder', 'electricField', 'discharge', 'meteor'],
  83: ['peck', 'leaf', 'wing', 'lunge'],
  84: ['peck', 'quick', 'agility', 'headbutt'],
  86: ['tackle', 'water', 'ice', 'blizzard'],
  88: ['acid', 'poison', 'amnesia', 'jab'],
  90: ['tackle', 'water', 'guard', 'blizzard'],
  92: ['shadow', 'hypnosis', 'poison', 'dream'],
  95: ['rocks', 'bulldoze', 'spikes', 'quake'],
  96: ['confusion', 'hypnosis', 'dream', 'psychic'],
  98: ['tackle', 'bubbles', 'roll', 'surf'],
  100: ['thunder', 'roll', 'swift', 'discharge'],
  102: ['confusion', 'seed', 'bullet', 'psychic'],
  104: ['tackle', 'rocks', 'bulldoze', 'headbutt'],
  106: ['kick', 'agility', 'headbutt', 'focus'],
  107: ['tackle', 'drainpunch', 'agility', 'punch'],
  108: ['tackle', 'guard', 'roll', 'headbutt'],
  109: ['acid', 'poison', 'wisp', 'shadow'],
  111: ['tackle', 'rocks', 'horn', 'quake'],
  113: ['pulse', 'guard', 'kiss', 'swift'],
  114: ['leaf', 'seed', 'grassField', 'giga'],
  115: ['tackle', 'bite', 'drainpunch', 'punch'],
  116: ['water', 'bubbles', 'rain', 'hydro'],
  118: ['horn', 'bubbles', 'agility', 'hydro'],
  120: ['water', 'confusion', 'double', 'psychic'],
  122: ['confusion', 'guard', 'fairy', 'psychic'],
  123: ['quick', 'air', 'agility', 'lunge'],
  124: ['frost', 'kiss', 'hypnosis', 'blizzard'],
  125: ['thunder', 'kick', 'discharge', 'lightning'],
  126: ['ember', 'wisp', 'punch', 'fireblast'],
  127: ['tackle', 'lunge', 'horn', 'focus'],
  128: ['tackle', 'horn', 'agility', 'headbutt'],
  129: ['tackle', 'water', 'bite', 'surf'],
  131: ['water', 'frost', 'rain', 'blizzard'],
  132: ['tackle', 'double', 'swift', 'headbutt'],
  133: ['tackle', 'quick', 'bite', 'swift'],
  137: ['pulse', 'swift', 'agility', 'psychic'],
  138: ['rocks', 'bubbles', 'guard', 'hydro'],
  140: ['tackle', 'rocks', 'drainpunch', 'surf'],
  142: ['bite', 'rocks', 'wing', 'air'],
  143: ['tackle', 'guard', 'bulldoze', 'headbutt'],
  144: ['gust', 'ice', 'air', 'blizzard'],
  145: ['peck', 'thunder', 'air', 'lightning'],
  146: ['gust', 'ember', 'air', 'fireblast'],
  147: ['tackle', 'dragon', 'agility', 'claw'],
  150: ['confusion', 'shadow', 'aura', 'psychic'],
  151: ['confusion', 'swift', 'teleport', 'psychic'],
  201: ['pulse', 'confusion', 'amnesia', 'psychic'],
  235: ['tackle', 'swift', 'spikes', 'shadow']
}
const typeKits = {
  normal: ['tackle', 'quick'], grass: ['leaf', 'solar'], fire: ['ember', 'fireblast'], water: ['water', 'surf'],
  electric: ['thunder', 'discharge'], ice: ['ice', 'blizzard'], psychic: ['confusion', 'psychic'],
  poison: ['poison', 'jab'], rock: ['roll', 'bulldoze'], ground: ['bulldoze', 'quake'],
  fighting: ['kick', 'agility'], flying: ['gust', 'wing'], ghost: ['shadow', 'double'],
  bug: ['lunge', 'buzz'], dragon: ['dragon', 'claw'], steel: ['roll', 'meteor'],
  fairy: ['quick', 'fairy'], dark: ['bite', 'double']
}
export const battleRoster = [...nationalStats.map(([id, stats, types, final, , legendary]) => [id, stats, types, final, evolutionParent(id) || null, legendary]),
  ...regionalSpecies.map(form => [form.id, form.stats, form.types, !evolutionChildren(form.id).length, form.parent ?? null, form.legendary])]
const byId = new Map(battleRoster.map(row => [row[0], row]))
export const battleSpecies = id => byId.get(id)
function validateLearnsets(data) {
  if (!data?.species || !data?.moves) throw new Error('Invalid learnset file')
  const valid = record => Array.isArray(record) && record.length === 2 && Object.hasOwn(moves, record[0]) &&
    Number.isInteger(record[1]) && record[1] >= 0 && record[1] <= 100
  for (const [id] of battleRoster) {
    const entry = data.species[id]
    if (!Array.isArray(entry?.moves) || !entry.moves.every(valid) || (entry.signature && !valid(entry.signature)) ||
        (entry.progression !== undefined && (!Array.isArray(entry.progression) || entry.progression.length !== 4 ||
          new Set(entry.progression).size !== 4 || entry.progression.some(key => !Object.hasOwn(moves, key) || moves[key].ultimate || moves[key].struggle))) ||
        (entry.roles !== undefined && (!Array.isArray(entry.roles) || entry.roles.length < 1 || entry.roles.length > 2 ||
          new Set(entry.roles).size !== entry.roles.length || entry.roles.some(role => !['support', 'dps', 'bulky', 'control'].includes(role))))) {
      throw new Error('Invalid learnset for species ' + id)
    }
  }
}
applyLearnsets(bundledLearnsets)
const children = new Map()
for (const [id, , , , parent] of battleRoster) {
  if (!children.has(parent)) children.set(parent, [])
  children.get(parent).push(id)
}

function lineage(id) {
  const path = [id]
  while (byId.has(byId.get(path[0])?.[4])) path.unshift(byId.get(path[0])[4])
  return path
}

const legacyFamily = new Map()
for (const id of Object.keys(loadouts).map(Number)) {
  const root = lineage(id)[0]
  if (!legacyFamily.has(root)) legacyFamily.set(root, id)
}
const familyMembers = new Map()
for (const [id] of battleRoster) {
  const root = lineage(id)[0]
  if (!familyMembers.has(root)) familyMembers.set(root, [])
  familyMembers.get(root).push(id)
}

export function formAtLevel(id, level) {
  const path = lineage(id)
  let depth = 0
  while (level >= nextEvolutionLevel(path[depth])) {
    const options = children.get(path[depth])
    if (depth >= path.length - 1 && options.length !== 1) break
    if (depth >= path.length - 1) path.push(options[0])
    depth++
  }
  return path[depth]
}

const ultimateType = types => types.includes('steel') ? 'steel' :
  types[0] === 'normal' && types.includes('flying') ? 'flying' : types[0]

export function ultimateOptions(types, level, species) {
  if (level < ultimateLevel) return []
  const attacks = [...new Set([ultimateType(types), ...types])].map(type => 'ultimate-' + type).filter(key => moves[key])
  if (species === 327) return ['ultimate-spinda', ...attacks]
  return supportSpecies.has(species) ? ['ultimate-sanctuary', ...attacks] : attacks
}

function learnedFor(id) {
  const entries = new Map()
  const path = lineage(id)
  for (const member of path) {
    for (const [key, level] of learnsets.species[member]?.moves ?? []) {
      if (!entries.has(key) || entries.get(key) > level) entries.set(key, level)
    }
  }
  if (id === 242 && !entries.has('pollenpuff')) entries.set('pollenpuff', 20)
  if (entries.size < 4) {
    for (const member of familyMembers.get(path[0]) ?? []) {
      for (const [key, level] of learnsets.species[member]?.moves ?? []) {
        if (!entries.has(key)) entries.set(key, Math.max(10, level))
      }
    }
  }
  for (const key of entries.keys()) if (!moveMatchesAnatomy(id, key)) entries.delete(key)
  return entries
}

function authoredProgression(id, types, family) {
  if (loadouts[family]) return loadouts[family]
  if (progressionCache.has(id)) return progressionCache.get(id)
  const row = byId.get(id)
  const stats = row?.[1] ?? [50, 50, 50, 50]
  const records = [...learnedFor(id)]
  const power = key => moves[key].power * (moves[key].count ?? 1)
  const score = ([key, at]) => {
    const move = moves[key]
    const physical = moveDamageClass(move) === 'physical'
    return power(key) + (types.includes(move.type) ? 15 : 0) +
      (physical ? stats[1] - stats[3] : stats[3] - stats[1]) * .12 - at * .35
  }
  const attacks = records.filter(([key]) => power(key) > 0 && !moves[key].needsSleep && !Object.hasOwn(extraMoves, key)).sort((a, b) => score(b) - score(a))
  const opener = (attacks.find(([key, at]) => at <= 7 && power(key) <= 47) ??
    attacks.find(([key]) => power(key) <= 47) ?? attacks[0])?.[0]
  const finisher = attacks.find(([key]) => key !== opener)?.[0]
  const coverage = attacks.find(([key]) => key !== opener && key !== finisher && moves[key].type !== moves[opener]?.type)?.[0]
  const utility = records.find(([key, at]) => at <= 15 && (moves[key].boost || moves[key].hazard ||
    moves[key].slow || moves[key].leech || !moves[key].power && moves[key].effect))?.[0]
  const [basic, strong] = typeKits[types[0]] ?? typeKits.normal
  const progression = [...new Set([opener ?? basic, coverage, utility, ...attacks.map(([key]) => key)
    .filter(key => key !== finisher), basic, strong, 'tackle', 'quick'].filter(key => key && key !== finisher))].slice(0, 3)
  progression.push(finisher ?? [...new Set([strong, 'tackle', 'quick', 'bite'])].find(key => !progression.includes(key)))
  progressionCache.set(id, progression)
  return progression
}


export function movesFor(id, types, final, level = 100, priorProgression) {
  const [signature] = ultimateOptions(types, level, id)
  const root = lineage(id)[0]
  const authored = priorProgression ?? learnsets.species[id]?.progression
  const progression = [...(authored ?? authoredProgression(id, types, legacyFamily.get(root)))]
  const personal = learnsets.species[id]?.signature
  if (personal && level >= personal[1]) {
    const slot = personal[1] <= 1 ? 0 : personal[1] < 5 ? 0 : personal[1] < 10 ? 1 : personal[1] < 20 ? 2 : 3
    const existing = progression.indexOf(personal[0])
    if (existing >= 0) progression[existing] = progression[slot]
    progression[slot] = personal[0]
  }
  const legal = progression.filter(key => moveMatchesAnatomy(id, key))
  if (legal.length < progression.length) {
    for (const key of ['tackle', 'quick', 'swift', 'headbutt', 'guard']) {
      if (!legal.includes(key)) legal.push(key)
      if (legal.length >= progression.length) break
    }
  }
  return [...legal.slice(0, level >= 20 ? 4 : level >= 10 ? 3 : level >= 5 ? 2 : 1),
    ...(signature ? [signature] : [])]
}

export function equippedMoves(id, types, final, level, selected, selectedAt, learned = [], priorProgression) {
  const defaults = movesFor(id, types, final, level, priorProgression).filter(key => !moves[key].ultimate)
  if (!Array.isArray(selected)) return defaults
  const unlocked = [...moveOptions(id, types, final, level), ...learned.filter(key => moveMatchesAnatomy(id, key))]
  const legal = [...new Set(selected)].filter(key => unlocked.includes(key) && !moves[key].ultimate)
  if (!legal.length) return defaults
  const known = Number.isInteger(selectedAt) ? [...moveOptions(id, types, final, selectedAt), ...learned] : unlocked
  return [...legal, ...defaults.filter(key => !known.includes(key) && !legal.includes(key))].slice(0, 4)
}

const extrasByType = {
  grass: [[5, 'bullet'], [10, 'seed'], [15, 'giga'], [15, 'grassField'], [20, 'synthesis']], bug: [[5, 'swift'], [10, 'swarm'], [12, 'pin'], [16, 'agility'], [20, 'lunge'], [22, 'infestation']],
  fighting: [[10, 'drainpunch'], [20, 'focus']], fairy: [[10, 'kiss']],
  ghost: [[5, 'wisp'], [10, 'hypnosis'], [15, 'dream']], fire: [[10, 'wisp'], [15, 'sun']],
  electric: [[15, 'electricField']], water: [[15, 'rain']],
  psychic: [[5, 'teleport'], [10, 'hypnosis'], [15, 'dream']], ice: [[10, 'spear'], [16, 'hail']],
  flying: [[18, 'fly']], ground: [[16, 'dig'], [20, 'sandstorm']], rock: [[16, 'sandstorm']]
}
const hornFamilies = new Set([29, 32, 111, 118, 127])
const soundFamilies = new Set([39, 60, 163, 174, 293, 333, 358, 401, 441, 479, 527, 556, 648, 714, 728, 831, 848, 909, 985, 531, 810, 796])
const dogFamilies = new Set([58, 209, 228, 235, 261, 309, 506, 676, 744, 835, 926, 942, 10158])
const starterFamilies = new Set([1, 4, 7, 152, 155, 158, 252, 255, 258, 387, 390, 393, 495, 498, 501, 650, 653, 656, 722, 725, 728, 810, 813, 816, 906, 909, 912])
const synergyIcons = {
  polar:'❅', tempest:'☈', garden: '✿', couples: '♥', music: '♫', dragon: '🐉', dogs: '🐾', fairy: '✦', ghosts: '👻', rotom: '⚙',
  legendary: '♛', starters: '◉', bugs: '🦋', rats: '♛', flying: '➶', poison: '☠', ice: '❄', electric: 'ϟ',
  water: '💧', fighting: '✊', nurses: '✚', tauros: '★', dark: '☾', fire: '☀'
}
const synergyTypes = { fairy:'fairy', bugs:'bug', flying:'flying', poison:'poison', ice:'ice', electric:'electric',
  water:'water', fighting:'fighting', dark:'dark', fire:'fire', tauros:'normal' }

const dragonAuras = ['dragonfireaura', 'dragonwateraura', 'dragonearthaura', 'dragonwindaura']
const wallSpecies = (id, types) => id === 213 || types.includes('rock') || types.includes('ground')
const spikeFamilies = new Set([27, 29, 32, 90, 95])
function formMoveOptions(id, types, final, level) {
  const root = lineage(id)[0]
  const family = legacyFamily.get(root) ?? root
  const familyTypes = byId.get(root)?.[2] ?? types
  const options = familyTypes.flatMap(type => extrasByType[type] ?? [])
  if ([23, 69, 72, 95, 108, 147, 336].includes(root)) options.push([12, 'wrap'])
  if (root === 932) options.push([12, 'saltcure'])
  if ([63, 79, 120, 137, 151, 251].includes(root)) options.push([15, 'recover'])
  if (family === 133) {
    if (types.includes('water')) options.push([10, 'bubbles'], [20, 'hydro'])
    if (types.includes('electric')) options.push([10, 'thunder'], [20, 'lightning'])
    if (types.includes('fire')) options.push([10, 'ember'], [20, 'fireblast'])
  }
  if (hornFamilies.has(family)) options.push([5, 'horn'])
  if (spikeFamilies.has(family)) options.push([10, 'spikes'])
  if (learnsets.species[id]?.roles?.includes('bulky') || bulkyBody(id)) options.push([10, 'taunt'], [16, 'sharedguard'])
  for (const [key, at] of learnedFor(id)) {
    if (!['shadowgrip', 'magneticpull', 'vinegrip'].includes(key)) options.push([Math.max(key === 'spikes' ? 10 : 5, at), key])
  }
  return [...new Set([...movesFor(id, types, final, level), ...options.filter(([at]) => level >= at).map(([, key]) => key),
    ...ultimateOptions(types, level, id)])].filter(key => moveMatchesAnatomy(id, key))
}

const familyMoveOptions = new WeakMap()

export function moveOptions(id, types, final, level) {
  let catalog = familyMoveOptions.get(learnsets)
  if (!catalog) familyMoveOptions.set(learnsets, catalog = new Map())
  const root = lineage(id)[0]
  const cacheKey = root + ':' + level
  let shared = catalog.get(cacheKey)
  if (!shared) {
    const members = familyMembers.get(root)
    if (!members) return formMoveOptions(id, types, final, level)
    shared = [...new Set(members.flatMap(member => {
      const [, , memberTypes, memberFinal] = byId.get(member)
      return formMoveOptions(member, memberTypes, memberFinal, level).filter(key => !moves[key].ultimate)
    }))]
    catalog.set(cacheKey, shared)
  }
  const available = shared.filter(key => moveMatchesAnatomy(id, key) && (key !== 'stonewall' || wallSpecies(id, types)))
  if (types.includes('dragon') && level >= 16) available.push(...dragonAuras)
  if (wallSpecies(id, types) && level >= 15) available.push('stonewall')
  return [...new Set([...available, ...ultimateOptions(types, level, id)])]
}

const clamp = (value, min, max) => Math.max(min, Math.min(max, value))
const bound = (x, actor) => {
  const margin = actor?.margin ?? 75
  return clamp(x, margin, arena.width - margin)
}
const bodyGap = 44
const extraReach = actor => actor.boss ? 42 : 0
const { range: rangeRules, support: supportRules, abilities: abilityRules, ultimate: chargeRules, stages: stageRules, control: controlRules } = combatBalance
const stageStats = ['attack', 'defense', 'specialAttack', 'specialDefense', 'speed']
const stageMultiplier = (actor, key) => 1 + (actor.stages[key] ?? 0) * stageRules.perStage
const stagedStat = (actor, key) => actor[key] * stageMultiplier(actor, key)
export function moveBaseReach(move) {
  if (move.ultimate) return move.reach
  const base = Math.min(move.reach ?? 0, ({ projectile: rangeRules.projectileMax, target: rangeRules.targetMax, pierce: rangeRules.pierceMax })[move.kind] ?? arena.width)
  if (base && (move.healAlly || move.healTeam ||
      (['ally', 'team'].includes(move.tactical?.target) && move.tags?.includes('support')))) {
    return Math.max(base, supportRules.backlineSupportReach)
  }
  return base
}
const moveReach = (actor, move) => {
  const base = moveBaseReach(move) * (actor.synergies?.has('music') ? (actor.musicReach ?? 2) : 1)
  if (!actor.boss || move.ultimate || move.struggle) return base
  if (isRanged(move)) return Math.round(base * rangeRules.bossRangedBonus)
  return move.kind === 'rush' ? Math.round(base * 1.25) : base
}
const damageHealth = actor => actor.raidBaseHp ?? actor.maxHp
const isHurt = (actor, time) => !actor.boss && actor.hurtUntil > time
const bodySpacing = (a, b) => bodyGap + extraReach(a) + extraReach(b)
const isRanged = move => ['projectile', 'target', 'pierce'].includes(move.kind)
const isMelee = move => move.power > 0 && (move.kind === 'rush' || move.kind === 'maneuver')
const roleRanged = move => move.power > 0 && isRanged(move) && move.reach >= 220
const roleSupport = move => move.tags?.includes('support') || move.heal || move.protect
export const battleBehaviours = {
  auto: ['Automático', 'Automatic'],
  ranged: ['Distancia · 2 ataques a distancia', 'Ranged · 2 ranged moves'],
  melee: ['Cuerpo a cuerpo · 2 ataques de contacto', 'Melee · 2 contact moves'],
  defender: ['Defensor · 1 protección o provocación', 'Defender · 1 guard or taunt'],
  support: ['Apoyo · 2 movimientos de apoyo', 'Support · 2 support moves'],
  mixed: ['Mixto · 1 ataque a distancia y 1 de contacto', 'Hybrid · 1 ranged and 1 contact move']
}
export function validBattleBehaviour(behaviour, ids) {
  const kit = ids.map(id => moves[id]).filter(move => move && !move.ultimate && !move.struggle)
  switch (behaviour) {
    case 'auto': return true
    case 'ranged': return kit.filter(roleRanged).length >= 2
    case 'melee': return kit.filter(isMelee).length >= 2
    case 'support': return kit.filter(roleSupport).length >= 2
    case 'mixed': return kit.some(roleRanged) && kit.some(isMelee)
    case 'defender': return kit.some(move => move.teamBarrier || move.protect ||
      ['taunt', 'redirect', 'shield', 'areaReduce'].includes(move.tactical?.effect))
    default: return false
  }
}

function bulkyBody(id) {
  const row = battleSpecies(id)
  if (!row) return false
  const [hp, , defense, , specialDefense] = row[1]
  return id === 213 || hp + (defense + specialDefense) / 2 >= 180
}
function formDexBattleRoles(id, tm) {
  const row = battleSpecies(id)
  if (!row) return []
  const [, [, attack, , specialAttack], types, final] = row
  const authoredRoles = learnsets.species[id]?.roles
  if (Array.isArray(authoredRoles)) return authoredRoles
  const natural = moveOptions(id, types, final, 100).map(key => moves[key]).filter(move => move && !move.ultimate)
  const kit = [...new Set([...natural, ...[...tm.standard, ...tm.ancestral].map(key => moves[key]).filter(Boolean)])]
  const roles = []
  if ((supportSpecies.has(id) || natural.some(move => move.healAlly || move.healTeam || move.tactical?.target?.startsWith('ally') &&
      ['heal', 'hot', 'healZone'].includes(move.tactical.effect))) && kit.filter(roleSupport).length >= 2) roles.push('support')
  if (Math.max(attack, specialAttack) >= 85 && kit.filter(move => !move.ultimate && move.power >= 35).length >= 2) roles.push('dps')
  if (bulkyBody(id)) roles.push('bulky')
  if (id === 327 || natural.some(move => ['grip', 'taunt', 'mute', 'seal', 'root'].includes(move.tactical?.effect)) ||
      natural.filter(move => move.tags?.includes('crowdControl') || move.tags?.includes('debuff')).length >= 2) roles.push('control')
  return roles
}
export function dexBattleRoles(id, tm = { standard: [], ancestral: [] }) {
  const members = familyMembers.get(lineage(id)[0]) ?? [id]
  const finals = members.filter(member => !children.get(member)?.length)
  return [...new Set([...finals, ...members].flatMap(member => formDexBattleRoles(member, tm)))]
}

export function recommendedBattleRole(id, tm) {
  const role = dexBattleRoles(id, tm)[0]
  if (role !== 'dps') return role
  const row = battleSpecies(id)
  if (!row) return
  const kit = moveOptions(id, row[2], row[3], 50).map(key => moves[key])
    .filter(move => move.power && !move.ultimate)
  return kit.filter(roleRanged).length >= kit.filter(isMelee).length ? 'ranged' : 'melee'
}

const effectiveness = (actor, defender, move) => {
  const attackType = move.type ?? actor.types[0]
  if (attackType === 'ground' && defender.abilities.has('levitate')) return 0
  return defender.types.reduce((factor, type) => factor * (typeChart[attackType + ':' + type] ?? 1), 1)
}
const secondaryChance = (actor, probability) => Math.min(1, (probability ?? 0) * (actor.abilities.has('serene-grace') ? abilityRules.sereneGrace : 1))
const immune = { paralysis: ['electric'], freeze: ['ice'], sleep: ['grass'], poison: ['poison', 'steel'], burn: ['fire'] }
const bossMovementControl = new Set(['sleep', 'freeze', 'flinch', 'root', 'pull'])
const fieldDamage = {
  rain: { water: 1.5, fire: .5 }, sun: { fire: 1.5, water: .5 },
  electric: { electric: 1.2 }, grass: { grass: 1.2 }
}
export { baseStatsData }
let customBaseStats = baseStatsData.species
export const activeBaseStats = () => ({ ...baseStatsData, species: customBaseStats })

// A worker may serve different communities in the same isolate. This scope must stay synchronous.
export function withBattleData(data, read) {
  if (!data) return read()
  const previousLearnsets = learnsets
  const previousStats = customBaseStats
  const previousStatuses = statusMoves
  try {
    if (data.learnsets) applyLearnsets(addNewMovesToLegacyLearnsets(data.learnsets))
    if (data['base-stats']) applyBaseStats(data['base-stats'])
    if (data.statusmoves) applyStatusMoves(data.statusmoves)
    return read()
  } finally {
    if (learnsets !== previousLearnsets) applyLearnsets(previousLearnsets)
    customBaseStats = previousStats
    statusMoves = previousStatuses
  }
}

export function applyBaseStats(data) {
  if (!data?.species || Object.keys(data.species).length !== battleRoster.length) throw new Error('Invalid base stats file')
  for (const [id] of battleRoster) {
    const stats = data.species[id]?.stats
    if (!Array.isArray(stats) || stats.length !== 6 || stats.some(stat => !Number.isInteger(stat) || stat < 1 || stat > 500)) {
      throw new Error('Invalid base stats for species ' + id)
    }
  }
  customBaseStats = data.species
}

export function arenaBaseStats(id, original) {
  original = customBaseStats[id]?.stats ?? original
  const [, , , final, , legendary] = byId.get(id) ?? []
  if (!final || legendary) return original
  const [hp, attack, defense, specialAttack, specialDefense, speed] = original
  const healthBonus = hp < 45 ? Math.min(id === 292 ? 27 : 14, Math.round((45 - hp) * .64)) : 0
  const dominant = Math.max(attack, specialAttack)
  const offenseBonus = dominant < 76 ? Math.min(13, Math.round((76 - dominant) * .52)) : 0
  const limitOffense = base => base > 140 ? 140 + (base - 140) * .75 : base
  return [hp + healthBonus, limitOffense(attack + (attack >= specialAttack ? offenseBonus : 0)), defense,
    limitOffense(specialAttack + (specialAttack > attack ? offenseBonus : 0)), specialDefense, speed]
}

export function moveCooldown(move) {
  return move.cooldown ?? (move.kind === 'area' ? 3.4 : move.kind === 'guard' ? 4.5 : 1.1)
}
export const movePp = move => move.pp ?? (move.ultimate ? 2 : move.kind === 'support' ? 5 : 20)
export const battleMovePp = (move, raid, boss) => raid || boss ? Infinity : movePp(move)
export const moveDamageClass = move => move.damageClass ?? (move.ultimate ? 'adaptive' : !move.power ? 'status' : move.kind === 'rush' ? 'physical' : 'special')
export const moveElement = move => move.type ??
  ({ rain: 'water', sun: 'fire', hail: 'ice', sandstorm: 'rock', grass: 'grass', electric: 'electric' })[move.field] ??
  ({ speed: 'psychic', evasion: 'normal', mind: 'psychic' })[move.boost] ?? (typeof move.ultimate === 'string' ? move.ultimate : 'normal')

export function battleStatsAtLevel(id, stats, level, dna = 0, training) {
  const [hp, attack, defense, specialAttack, specialDefense, speed] = arenaBaseStats(id, stats).map((stat, index) => stat + (training ? (training[trainingRules.stats[index]] ?? 0) * trainingRules.statPerPoint : dna * 10))
  const factor = battleLevelFactor(level)
  const baseSupport = pureSupportSpecies.has(id) ? 120 : 100
  return { maxHp: Math.round((55 + hp) * factor), attack: attack * factor, defense: defense * factor,
    specialAttack: specialAttack * factor, specialDefense: specialDefense * factor, speed: speed * factor,
    supportPower: baseSupport + (training?.supportPower ?? 0) * trainingRules.supportPerPoint }
}

export function battleManeuver(actor, time) {
  const cast = actor.cast
  if (cast?.move.kind !== 'maneuver') return null
  return { kind: cast.move.visual, phase: clamp((time - cast.start) / (cast.resolve - cast.start), 0, 1) }
}

export function bossAttackLift(actor, time, ultimate) {
  if (!actor.boss || !actor.hp) return 0
  if (ultimate?.index === actor.index) return 42 * Math.min(1, Math.max(0, time - ultimate.started) / .45)
  const cast = actor.cast
  if (!cast?.move.power || cast.move.kind === 'maneuver') return 0
  const phase = clamp((time - cast.start) / (cast.resolve - cast.start), 0, 1)
  return (cast.move.kind === 'area' ? 46 : 30) * Math.sin(Math.PI * phase)
}

const typedSignatures = { judgment: 493, multiattack: 773, technoblast: 649 }

function heldForm(id, item) {
  const type = heldItems[item]?.[2]
  if (id === 493 || id === 773) return battleFormAssets[id][type] ? type : null
  if (id === 649 && item?.endsWith('-drive')) return type
  if (id === 888 && item === 'rusted-sword' || id === 889 && item === 'rusted-shield') return 'crowned'
  return null
}

export const battleTeamSize = 4
export const raidRoundSeconds = 30
const pureSupportSpecies = new Set([39, 40, 174, 177, 178, 242, 531])
const supportSpecies = new Set([35, 36, 39, 40, 113, 174, 176, 177, 178, 242, 531, 669, 670, 671, 683, 700, 764, 869, 876])
const recastBonus = (stat, range) => .15 * clamp((stat - 100) / range, 0, 1)
function recastMultiplier(actor, move, speed) {
  if (move.ultimate || move.struggle) return 1
  const utility = !move.power || move.kind === 'support' || move.tactical || move.tags?.includes('crowdControl')
  return 1 - (utility ? recastBonus(actor.supportPower ?? 100, trainingRules.maxPerStat * trainingRules.supportPerPoint) :
    recastBonus(speed / battleLevelFactor(actor.level), 100))
}
const supportFactor = source => 1 + ((source.supportPower ?? 100) - 100) / 100
const royalePreviewRoles = [
  [[76, 'defender', ['stonewall', 'followme', 'taunt', 'rockslide']],
    [9, 'defender', ['stonewall', 'followme', 'taunt', 'water']],
    [143, 'defender', ['followme', 'reflect', 'guard', 'headbutt']]],
  [[242, 'support', ['healbeam', 'wish', 'aquaring', 'psychic']],
    [36, 'support', ['healpulse', 'lifedew', 'gravityanchor', 'psychic']],
    [700, 'support', ['healpulse', 'helpinghand', 'renewal', 'moonblast']]],
  [[94, 'ranged', ['shadow', 'psychic', 'elementalseal', 'wisp']],
    [68, 'melee', ['brickbreak', 'tackle', 'barrierbreak', 'gravityanchor']],
    [131, 'ranged', ['icefanfare', 'water', 'ice', 'auroraveil']]],
  [[94, 'mixed', ['shadowgrip', 'shadow', 'gravityanchor', 'shadowclaw']],
    [122, 'support', ['elementalseal', 'lifecurse', 'reflect', 'psychic']],
    [448, 'mixed', ['brickbreak', 'shadow', 'barrierbreak', 'tackle']],
    [25, 'ranged', ['thunder', 'quick', 'helpinghand', 'gravityanchor']]]
]

export function createBatchedBattle(entries, options, { boss, intermission = 2.4, prepare } = {}) {
  const byViewer = new Map()
  for (const entry of entries) {
    const key = entry.viewerId ?? entry.team
    if (!byViewer.has(key)) byViewer.set(key, [])
    if (byViewer.get(key).length < battleTeamSize) byViewer.get(key).push(entry)
  }
  const viewers = [...byViewer.keys()]
  if (!viewers.length || !boss && viewers.length < 2) return
  const batches = []
  const size = 10
  const count = Math.ceil(viewers.length / size)
  if (boss) {
    batches.push(viewers)
  } else {
    // Balance pool sizes so the final group never receives an automatic bye.
    const small = Math.floor(viewers.length / count)
    for (let index = 0, offset = 0; index < count; index++) {
      const length = small + Number(index < viewers.length % count)
      batches.push(viewers.slice(offset, offset + length))
      offset += length
    }
  }
  const poolCount = batches.length
  const total = boss ? poolCount : poolCount * 2 - 1
  const rewards = new Set()
  const advanced = []
  const performances = new Map()
  let round = 0
  let pause = 0
  let battle
  let winner
  let eligible
  let finished = false
  function begin(group, active) {
    eligible = group
    round++
    const target = boss?.raidViewerTarget
    const slots = active.length / (Math.max(3, group.length) * battleTeamSize)
    const hard = ['hard', 'expert'].includes(boss?.difficulty)
    const normal = boss?.difficulty === 'medium'
    const hpBudget = hard ? 2.4 : normal ? 1.5 : 1
    const partyFactor = target ? .75 + .25 * slots : Math.max(.25, slots)
    const stagedBoss = boss?.raidStats ? { ...boss, raidStats: { ...boss.raidStats,
      defense: Math.round(boss.raidStats.defense * .85),
      specialDefense: Math.round(boss.raidStats.specialDefense * .85),
      damageReceivedScale: boss.raidStats.damageReceivedScale * .70,
      maxHp: Math.max(1, Math.round(boss.raidStats.maxHp * .15 * .675 * hpBudget * (boss.stageHpFactor ?? 1) * partyFactor)) } } : boss
    const roundOptions = boss ? { raidDamageMultiplier: 3, raidHpPerViewer: 1.25, ...options,
      duration: options.raidStageSeconds ?? raidRoundSeconds, raid: true, stagedRaid: true } : options
    battle = createBattle(stagedBoss ? [...active, stagedBoss] : active, roundOptions)
    prepare?.(battle, active)
  }
  function next() {
    if (batches.length) {
      const group = batches.shift()
      begin(group, group.flatMap(id => byViewer.get(id)))
    } else {
      const challenger = advanced.shift()
      const champion = winner?.viewerId ?? winner?.team
      begin([champion, challenger], [champion, challenger].flatMap(id => byViewer.get(id)))
    }
  }
  next()
  return {
    get battle() { return battle },
    get round() { return round },
    total,
    get phase() { return boss ? 'raid' : round <= poolCount ? 'pool' : 'final' },
    get winner() { return winner },
    get over() { return finished },
    get rewardedViewers() { return [...rewards] },
    get performances() { return [...performances.values()] },
    step(dt) {
      if (finished) return
      if (battle.over) {
        if ((pause -= dt) <= 0) next()
        return
      }
      battle.step(dt)
      if (!battle.over) return
      winner = battle.winner ?? (!boss ? battle.actors.find(actor => (actor.viewerId ?? actor.team) === eligible[0]) : undefined)
      if (boss) {
        if (winner && !winner.boss) {
          for (const id of eligible) rewards.add(id)
        }
      } else {
        for (const actor of battle.actors) recordSeriesPerformance(performances, actor)
        if (round < poolCount) advanced.push(winner.viewerId ?? winner.team)
      }
      if (round === total) finished = true
      else pause = intermission
    }
  }
}

function recordSeriesPerformance(performances, actor) {
  const key = JSON.stringify([actor.viewerId ?? actor.team, actor.speciesKey ?? actor.id])
  const prior = performances.get(key)
  performances.set(key, { viewerId: actor.viewerId, heldItem: actor.heldItem, speciesKey: actor.speciesKey,
    id:actor.id,hp:actor.hp,maxHp:actor.maxHp,fainted:prior?.fainted||actor.hp<=0,
    synergies:new Set([...(prior?.synergies??[]),...(actor.synergies??[])]),
    healing:(prior?.healing??0)+(actor.healing??0),tanking:(prior?.tanking??0)+(actor.tanking??0),
    statuses:(prior?.statuses??0)+(actor.statuses??0),
    damageFraction: (prior?.damageFraction ?? 0) + (actor.damageFraction ?? 0),
    knockouts: (prior?.knockouts ?? 0) + (actor.knockouts ?? 0) })
}

export function createTeamDuelSeries(entries, options, { intermission = 2.4, previewKits = false } = {}) {
  const teams = new Map()
  for (const entry of entries) {
    if (!teams.has(entry.team)) teams.set(entry.team, [])
    if (teams.get(entry.team).length < battleTeamSize) teams.get(entry.team).push(entry)
  }
  const queue = [...teams.keys()]
  if (queue.length < 2) return
  const total = queue.length - 1
  const performances = new Map()
  let champion = queue.shift()
  let round = 0
  let pause = 0
  let battle
  function nextRound() {
    const challenger = queue.shift()
    round++
    const entries = [...teams.get(champion), ...teams.get(challenger)]
    battle = createBattle(entries, { ...options, duelBurnAfter: 120 })
    if (previewKits) battle.actors.forEach((actor, index) => {
      const { kit, behaviour } = entries[index]
      actor.behaviour = behaviour
      actor.kit = [...kit, ...(actor.equippedUltimate ? [actor.equippedUltimate] : [])]
      actor.pp = Object.fromEntries(kit.map(id => [id, options.infinitePp ? Infinity : movePp(moves[id])]))
    })
  }
  nextRound()
  return {
    get battle() { return battle },
    get round() { return round },
    total,
    get over() { return battle.over && !queue.length && pause === 0 },
    get winner() { return battle.winner ?? battle.actors.find(actor => actor.team === champion) },
    get performances() { return [...performances.values()] },
    step(dt) {
      if (battle.over) {
        if (queue.length && (pause -= dt) <= 0) { pause = 0; nextRound() }
        return
      }
      battle.step(dt)
      if (!battle.over) return
      champion = battle.winner?.team ?? champion
      for (const actor of battle.actors) recordSeriesPerformance(performances, actor)
      pause = queue.length ? intermission : 0
    }
  }
}

const raidTrainingRoles = {
  tank: { id: 9, behaviour: 'defender', kit: ['followme', 'taunt', 'reflect', 'water'],
    training: { hp: 25, defense: 25, specialDefense: 25 } },
  healer: { id: 242, behaviour: 'support', kit: ['pollenpuff', 'healpulse', 'healbeam', 'aquaring'],
    training: { hp: 25, specialDefense: 25, speed: 25 } },
  physical: { id: 448, behaviour: 'melee', kit: ['brickbreak', 'shadowclaw', 'drainpunch', 'punch'],
    training: { hp: 25, attack: 25, speed: 25 } },
  special: { id: 94, behaviour: 'ranged', kit: ['shadow', 'psychic', 'thunder', 'sludgebomb'],
    training: { hp: 25, specialAttack: 25, speed: 25 } },
  debuffer: { id: 122, behaviour: 'support', kit: ['elementalseal', 'lifecurse', 'psychic', 'pollenpuff'],
    training: { hp: 25, specialAttack: 25, speed: 25 } }
}
export const raidTrainingBuilds = {
  full: ['tank', 'healer', 'physical', 'special'],
  untrained: ['tank', 'healer', 'physical', 'special'],
  offense: ['physical', 'special', 'physical', 'special'],
  control: ['tank', 'healer', 'debuffer', 'special'],
  synergy: ['tank', 'healer', 'debuffer', 'special']
}
export function raidTrainingFormation(teamCount, build, level, species) {
  const roles = raidTrainingBuilds[build]
  if (!roles || roles.some(role => !species(raidTrainingRoles[role].id))) return null
  return Array.from({ length: teamCount }, (_, team) => roles.map(role => {
    const { id, behaviour, kit, training } = raidTrainingRoles[role]
    const selected = build === 'synergy' ? {
      healer: ['pollenpuff', 'healbeam', 'helpinghand', 'mentalresonance'],
      debuffer: ['guarderosion', 'stunspore', 'psychic', 'elementalseal']
    }[role] ?? kit : kit
    return { ...species(id), level, team: 'party', viewerId: team + 1, role, behaviour, kit: selected,
      training: build === 'untrained' ? {} : training }
  })).flat()
}
export function raidTrainingPosition(index) {
  const team = Math.floor(index / battleTeamSize)
  const distance = [165, 345, 220, 320][index % battleTeamSize] + Math.floor(team / 2) * 80
  return arena.width / 2 + (team % 2 ? 1 : -1) * distance
}

export function createRoyalePreview({ teamCount, level, seed, infinitePp, species, layout = 'open', format = 'royale', boss, raidBuild, raidOptions, onCombatEvent }) {
  let state = seed >>> 0
  const random = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296)
  const available = royalePreviewRoles.map(variants => variants.filter(([id]) => species(id)))
  const trained = boss && raidBuild && raidTrainingFormation(teamCount, raidBuild, level, species)
  if (!trained && available.some(variants => !variants.length)) return
  const entries = trained || Array.from({ length: teamCount }, (_, team) => {
    const used = new Set()
    return available.map(variants => {
      const unused = variants.filter(([id]) => !used.has(id))
      const choices = unused.length ? unused : variants
      const [id, behaviour, kit] = choices[Math.floor(random() * choices.length)]
      used.add(id)
      return { ...species(id), level, behaviour, kit, viewerId: team + 1, team: boss ? 'party' : team + 1 }
    })
  }).flat()
  const options = { random, infinitePp, bodyCollision: format === 'duels', hpMultiplier: 1.5, onCombatEvent, ...raidOptions, raid: Boolean(boss) }
  if (format === 'duels') return createTeamDuelSeries(entries, options, { previewKits: true })
  const prepare = (battle, active) => {
    const margin = layout === 'compact' ? 345 : 165
    const activeTeams = Math.ceil(active.length / battleTeamSize)
    active.forEach(({ behaviour, kit }, i) => {
      const actor = battle.actors[i]
      const team = Math.floor(i / battleTeamSize)
      const center = margin + (arena.width - 2 * margin) * team / Math.max(1, activeTeams - 1)
      const facing = team % 2 ? -1 : 1
      const x = trained ? raidTrainingPosition(i) : center + facing * [64, -63, 18, -19][i % battleTeamSize]
      actor.x = clamp(x, actor.margin, arena.width - actor.margin)
      actor.behaviour = behaviour
      actor.kit = [...kit, ...(actor.equippedUltimate ? [actor.equippedUltimate] : [])]
      actor.pp = Object.fromEntries(kit.map(id => [id, infinitePp ? Infinity : battleMovePp(moves[id], Boolean(boss), false)]))
    })
    if (boss) battle.actors.at(-1).x = arena.width / 2
  }
  if (boss || teamCount > 10) return createBatchedBattle(entries, options, { boss, prepare })
  const battle = createBattle(entries, options)
  prepare(battle, entries)
  return battle
}

import {badgeEffects} from './badge-effects.js'
export function createBattle(entries, { auto = true, random = Math.random, hpMultiplier = 1, raid = false, duration = raid ? 60 : Infinity,
  replayKits, legacyDragapult = false, legacySynergies = false, legacyHits = legacySynergies, pre10 = legacyHits, moveBook = moves, weatherDuos = true, stagedRaid = false, bodyCollision = !raid, raidDamageMultiplier = 1, raidBossBaseHpMultiplier = 1, raidHpPerViewer = 1, spreadFocus = false, infinitePp = false, ultimateChargePercent = 100, duelBurnAfter = Infinity, onMoveReward = () => {}, onCombatEvent } = {}) {
  let time = 0
  let winner = null
  let over = false
  let suddenDeath = false
  let roundEnd = duration
  const moves = legacyHits ? {...moveBook,populationbomb:{...moveBook.populationbomb,power:20,count:10,maxCount:undefined}} : moveBook
  function multiHits(actor,move) {
    const link=actor.abilities.has('skill-link'), dice=actor.heldItem==='loaded-dice'
    if (!move.maxCount) return move.count + (link ? 2 : dice ? 1 : 0)
    if (link || actor.abilities.has('ojo-de-loca')) return move.maxCount
    const min=dice ? Math.max(move.count,move.maxCount-2) : move.count
    return min+Math.floor(random()*(move.maxCount-min+1))
  }
  let nextDuelBurn = duelBurnAfter
  let field = null
  const activeUltimates = new Map()
  const ultimateView = scene => scene ? { index: scene.actor.index, type: scene.move.type, visual: scene.move.visual,
    name: scene.move.name, charging: scene.pulse === 0, started: scene.start } : null
  const projectiles = []
  const queuedShots = []
  const queuedMelee = []
  const geysers = []
  const effects = []
  const hazards = []
  const dragonFields = new Map()
  const aura = (actor, type) => dragonFields.get(viewerTeamOf(actor))?.get(type)
  const auraCasting = (actor, type) => actors.some(ally => ally !== actor && sameSquad(actor, ally) && ally.cast?.move.dragonAura === type)
  const auraActive = (actor, type) => actor.synergies?.has('dragon') || (aura(actor, type)?.until ?? 0) > time
  function activateDragonAura(actor, move) {
    const key = viewerTeamOf(actor)
    const fields = dragonFields.get(key) ?? new Map()
    const entry = { until: time + move.duration, ready: time + move.duration + 3, next: time + 3 }
    fields.set(move.dragonAura, entry)
    dragonFields.set(key, fields)
    for (const ally of actors) if (ally.hp && sameSquad(actor, ally)) {
      effects.push({ kind: 'move-cue', visual: 'aura', type: move.dragonAura, source: actor.index,
        target: ally.index, x: ally.x, at: time, expires: time + .75, stage: 'release' })
    }
  }
  const knockouts = []
  const raidPressure = raid ? Math.max(1, entries.filter(entry => !entry.boss).length / 3) : 1
  const additionalViewers = raid ? Math.max(0, new Set(entries.filter(entry => !entry.boss && entry.viewerId != null)
    .map(entry => entry.viewerId)).size - 1) : 0
  const raidOvertime = stagedRaid && entries.some(entry => entry.boss)
  const raidEnrageSeconds = () => raidOvertime && time + 1e-9 >= duration
    ? Math.max(0, Math.floor(time - duration + 1e-9)) : null
  const raidEnragePercent = () => {
    const seconds = raidEnrageSeconds()
    return seconds === null ? null : seconds * 2
  }
  const raidEnrageDamage = () => 1 + (raidEnragePercent() ?? 0) / 100
  const raidDamageScale = source => raid && source?.boss ? raidDamageMultiplier * raidEnrageDamage() : 1
  const activatedMegas = new Set()
  const megaQueue = []
  let introElapsed = 0
  let introIndex = 0
  const actors = entries.map((entry, index) => {
    const profile = entry.boss && entry.raidStats
    const stats = profile ? { ...profile } : battleStatsAtLevel(entry.id, entry.stats, entry.level, entry.dna, entry.training)
    const pocketStomach = entry.heldItem === 'pocket-stomach'
    const raidBaseHp = entry.boss ? profile?.chipHp ?? stats.maxHp : undefined
    if (!profile) stats.maxHp = Math.round(stats.maxHp * (entry.boss ? entry.hpBoost ?? 1 : hpMultiplier * (entry.hpBoost ?? 1)))
    if (raid && entry.boss) {
      const target = stagedRaid ? entry.raidViewerTarget : undefined
      const scaledViewers = target ? target - 1 + Math.sqrt(Math.max(0, additionalViewers + 1 - target)) : additionalViewers
      const viewerScale = stagedRaid ? 1 + (raidHpPerViewer - 1) * scaledViewers : raidHpPerViewer ** additionalViewers
      const spawnBonus = stagedRaid ? 1.05 + random() * .15 : 1
      stats.maxHp = clamp(Math.round(stats.maxHp * raidBossBaseHpMultiplier * viewerScale * spawnBonus), 1, Number.MAX_SAFE_INTEGER)
    }
    if (!profile && entry.boss && entry.statBoost !== undefined) {
      for (const key of ['attack', 'defense', 'specialAttack', 'specialDefense', 'speed']) stats[key] *= entry.statBoost
    }
    const hpWithoutPocket = stats.maxHp
    if (pocketStomach) stats.maxHp = Math.round(stats.maxHp * 1.5)
    const mega = megaForms[entry.heldItem]
    const megaOwner = entry.viewerId ?? index
    const megaForm = !entry.boss && entry.canMegaEvolve && mega?.id === entry.id && !activatedMegas.has(megaOwner) ? entry.heldItem : null
    if (megaForm) {
      activatedMegas.add(megaOwner)
      megaQueue.push({ index, form: megaForm, balance: activeMegaBalance()[megaForm] })
    }
    const equipmentForm = heldForm(entry.id, entry.heldItem)
    const types = equipmentForm === 'crowned' ? [...new Set([...entry.types, 'steel'])] :
      equipmentForm && [493, 773].includes(entry.id) ? [equipmentForm] : entry.types
    const unlockedUltimates = ultimateOptions(types, entry.level, entry.id)
    const saved = replayKits?.[index]
    const equippedUltimate = saved ? saved.ultimate ?? undefined : entry.boss && moves[entry.bossUltimate]?.ultimate ? entry.bossUltimate :
      unlockedUltimates.includes(entry.selectedUltimate) ? entry.selectedUltimate : unlockedUltimates[0]
    const chosen = saved ? saved.moves : entry.boss && entry.bossMoves?.length ? entry.bossMoves : equippedMoves(entry.id, entry.types, entry.final, entry.level, entry.selectedMoves, entry.selectedAt, entry.tmMoves,
      legacyDragapult && entry.id === 887 ? oldDragapult : undefined)
    const support = entry.team != null && ['pollenpuff', 'healpulse'].includes(entry.support) ? entry.support : null
    const kit = [...chosen, ...(support ? [support] : []), ...(equippedUltimate ? [equippedUltimate] : [])]
    const margin = clamp(entry.margin ?? 75, 75, arena.width / 2)
    return {
      ...entry, ...stats, raidBaseHp, hpWithoutPocket, types, equipmentForm,
      index, hp: stats.maxHp,
      behaviour: saved?.behaviour ?? (validBattleBehaviour(entry.behaviour, chosen) ? entry.behaviour : 'auto'),
      abilities: new Set(profile ? [] : [entry.id===351 && entry.forecast ? 'forecast' : activeAbility(entry.id, entry.selectedAbility)]),
      bestBaseStat: stageStats.reduce((best, key) => stats[key] > stats[best] ? key : best),
      margin, x: clamp(150 + index * (arena.width - 300) / Math.max(1, entries.length - 1), margin, arena.width - margin),
      direction: index < entries.length / 2 ? 1 : -1, next: entry.boss ? .25 : .5 + index * .12,
      shield: 0, boosts: {}, stages: {}, fallenAllies: new Set(), status: null, knockback: 0, hurtUntil: 0, motion: 'Idle', motionSince: 0,
      cast: null, dashUntil: 0, dashReady: 0, cooldowns: {}, ultimatePp: equippedUltimate ?
        (infinitePp ? Infinity : battleMovePp(moves[equippedUltimate], raid, entry.boss)) : 0, ultimateCharge: 0, ultimateUses: 0,
      hasUltimate: Boolean(equippedUltimate), equippedUltimate,
      kit, pp: Object.fromEntries(kit.filter(key => !moves[key].ultimate).map(key => {
        const move = moves[key]
        return [key, infinitePp ? Infinity : battleMovePp(move, raid, entry.boss) + (entry.heldItem === 'leppa-berry' && move.power > 0 ? 2 : 0)]
      }))
    }
  })

  const armoredBoss = stagedRaid ? actors.find(actor => actor.boss && actor.raidArmor) : undefined
  if (armoredBoss) {
    armoredBoss.raidArmorActive = true
    armoredBoss.raidArmorHitsLeft = 48
  }

  const introDuration = 1.55
  const introReveal = .95
  function advanceMegaIntro(dt) {
    const current = megaQueue[introIndex]
    const actor = actors[current.index]
    introElapsed += dt
    if (introElapsed >= introReveal && !actor.megaForm) {
      const currentForm = megaForms[current.form]
      Object.assign(actor, megaStats(actor, current.balance, actor.level), { megaForm: current.form, form: current.form, types: currentForm.types })
      actor.abilities = new Set([current.balance.ability])
      onCombatEvent?.({ kind: 'mega', time, source: actor.index, form: current.form })
    }
    if (introElapsed >= introDuration) {
      introElapsed = 0
      introIndex++
      if (introIndex === megaQueue.length) applyIntimidation()
    }
  }
  function updateForm(actor) {
    if (actor.megaForm || !battleFormAssets[actor.id]) return
    const half = actor.hp <= actor.maxHp / 2
    const prior = actor.form
    const forms = {
      351: ['sun', 'rain', 'hail'].includes(field?.kind) ? field.kind : null,
      421: field?.kind === 'sun' ? 'sunshine' : null,
      555: half && !actor.normalOnly ? 'zen' : null,
      10177: half ? 'zen' : null,
      648: actor.signatureChanged ? 'pirouette' : null,
      658: actor.ashForm ? 'ash' : null,
      681: actor.stanceBlade ? 'blade' : null,
      718: half || prior === 'complete' ? 'complete' : null,
      746: actor.level >= 20 && actor.hp > actor.maxHp / 4 ? 'school' : null,
      774: half ? 'core' : null,
      778: actor.disguiseUsed ? 'busted' : null,
      845: actor.gulped ? (half ? 'gorging' : 'gulping') : null,
      875: actor.iceFaceUsed ? 'noice' : null,
      877: Math.floor(time / 8) % 2 ? 'hangry' : null,
      964: time >= 10 ? 'hero' : null,
      1024: actor.usedStellar ? 'stellar' : actor.tookDamage ? 'terastal' : null
    }
    actor.form = actor.equipmentForm ?? forms[actor.id] ?? null
    if (actor.id === 351) actor.types = { sun: ['fire'], rain: ['water'], hail: ['ice'] }[actor.form] ?? ['normal']
    if (actor.id === 648) actor.types = ['normal', actor.form ? 'fighting' : 'psychic']
    if (actor.id === 10177) actor.types = actor.form ? ['ice', 'fire'] : ['ice']
    if (actor.id === 555) actor.types = actor.form ? ['fire', 'psychic'] : ['fire']
    if (prior !== actor.form && (prior || actor.form)) {
      effects.push({ kind: 'clash', x: actor.x, at: time, expires: time + .55 })
    }
  }

  const forecasters=actors.filter(a=>a.id===351 && ['sun','rain','hail'].includes(a.forecast))
  function updateForecast(){
    const owner=forecasters.find(a=>a.hp>0)
    if(owner && (!field?.forecast || field.owner!==owner.index)){
      field={kind:owner.forecast,owner:owner.index,start:time,ends:Infinity,next:time+(owner.forecast==='hail'?3:1),forecast:true}
    }else if(!owner && field?.forecast){
      field.forecast=false
      field.ends=time+9
    }
  }
  if(forecasters.length)updateForecast()
  for (const actor of actors) updateForm(actor)
  function combatStrength(actor) {
    return actor.maxHp + actor.attack + actor.defense + actor.specialAttack + actor.specialDefense + actor.speed
  }

  for (const actor of actors) {
    if (actor.id !== 132) continue
    const target = actors.filter(enemy => enemy.id !== 132 && enemy !== actor && (actor.team == null || actor.team !== enemy.team))
      .sort((a, b) => combatStrength(b) - combatStrength(a))[0]
    if (!target) continue
    actor.appearance = { id: target.id, name: target.name, form: target.form, shiny: target.shiny }
    const { attack, defense, specialAttack, specialDefense, speed, equipmentForm } = target
    const equippedUltimate = actor.level >= ultimateLevel ? target.equippedUltimate : undefined
    const kit = target.kit.filter(key => !moves[key].ultimate || key === equippedUltimate)
    Object.assign(actor, { copiedSpecies: target.id, attack, defense, specialAttack, specialDefense, speed, equipmentForm,
      types: [...target.types], abilities: new Set(target.abilities), equippedUltimate, hasUltimate: Boolean(equippedUltimate),
      ultimatePp: infinitePp && equippedUltimate ? Infinity : equippedUltimate ? battleMovePp(moves[equippedUltimate], raid, actor.boss) : 0,
      kit, pp: Object.fromEntries(kit.filter(key => !moves[key].ultimate).map(key => {
        const move = moves[key]
        return [key, infinitePp ? Infinity : Math.min(5, movePp(move)) * (battleMovePp(move, raid, actor.boss) / movePp(move))]
      })) })
    effects.push({ kind: 'clash', x: actor.x, at: time, expires: time + .6 })
  }

  function useBerry(actor) {
    if (actor.heldItem !== 'sitrus-berry' || actor.berryUsed || actor.hp <= 0 || actor.hp > actor.maxHp * .2) return
    const recovery = actor.kit.find(key => moves[key].heal && actor.pp[key] > 0)
    if (actor.cast?.move.heal || !infinitePp && recovery && !actor.recovered && !immobilized(actor)) {
      if (!actor.cast && !infinitePp && cast(actor, recovery, true) && Number.isFinite(actor.pp[recovery])) actor.pp[recovery] = 0
      return
    }
    actor.berryUsed = true
    restoreHealth(actor, actor, Math.floor(actor.maxHp / 4), 'Baya Zidra')
  }

  const teams = entries.some(entry => entry.team != null)
  const teamOf = actor => actor.team ?? actor.index
  function rivals(a, b) { return a !== b && teamOf(a) !== teamOf(b) }
  const raidRivals = stagedRaid ? actors.map(actor => actors.filter(enemy => rivals(actor, enemy))) : null
  const viewerTeamOf = actor => actor.viewerId ?? teamOf(actor)
  const sameSquad = (a, b) => !rivals(a, b) && viewerTeamOf(a) === viewerTeamOf(b)
  const badges=entries.some(e=>e.medals?.length)&&badgeEffects(entries,actors,{
    sameSquad,rivals,random,
    heal:(a,b,n,name)=>restoreHealth(a,b,Math.max(1,Math.round(b.maxHp*n/100)),name,false,true),
    chip:(a,b,n,type)=>dealChip(b,n/100,type,'Medalla',a),
    status:(a,b,k,n)=>{if(canReceiveStatus(b,k))applyTimedStatus(b,k,n,a.index)},
    clear:clearStatus,
    weather:(a,kind,n)=>{
      if(field?.forecast||field?.synergySun||field?.kind===kind)return false
      field={kind,owner:a.index,start:time,ends:time+n,next:time+1}
      return true
    },
    emit:(a,id,what,name)=>{
      effects.push({kind:'medal',id,name,what,target:a.index,at:time,expires:time+(['tree','bees'].includes(what)?6:1.5)})
      onCombatEvent?.({kind:'medal',source:a.index,effect:String(id),time})
    }
  }) || null
  const squads = new Map()
  for (const actor of actors) if (!actor.boss && actor.team != null) {
    const key = viewerTeamOf(actor)
    if (!squads.has(key)) squads.set(key, [])
    squads.get(key).push(actor)
  }
  const combatStats = ['maxHp', 'attack', 'defense', 'specialAttack', 'specialDefense', 'speed']
  const activeSynergy = (actor, key) => actor?.synergies?.has(key)
  const solarSquad = () => actors.find(actor => actor.hp && activeSynergy(actor, 'fire'))
  for (const squad of squads.values()) {
    const ids = new Set(squad.map(actor => actor.id))
    const roots = squad.map(actor => lineage(actor.id)[0])
    const has = (...required) => required.every(id => ids.has(id))
    const four = predicate => squad.length === 4 && squad.every(predicate)
    const allType = type => four(actor => actor.types.includes(type))
    const grant = (key, members = squad) => {
      for (const actor of members) (actor.synergies ??= new Set()).add(key)
    }
    if (squad.length === 4 && squad.filter(actor => actor.types.includes('grass')).length >= 2 &&
        squad.filter(actor => actor.types.includes('fairy')).length >= 2 &&
        squad.every(actor => actor.types.includes('grass') || actor.types.includes('fairy'))) grant('garden')
    if (has(311, 312, 313, 314)) grant('couples')
    if (roots.filter(root => soundFamilies.has(root)).length >= 2) { grant('music'); if (!legacySynergies) for (const actor of squad) actor.musicReach = 1.35 }
    if (allType('dragon')) grant('dragon')
    if(weatherDuos){
      if(has(460,362))grant('polar')
      if(has(279,310))grant('tempest')
    }
    if (squad.length === 4 && roots.every(root => dogFamilies.has(root))) grant('dogs')
    if (allType('fairy')) { grant('fairy'); for (const actor of squad) actor.supportPower += legacySynergies ? 40 : 20 }
    if (has(92, 93, 94)) grant('ghosts', squad.filter(actor => [92, 93, 94].includes(actor.id)))
    if (four(actor => actor.id === 479 || /Rotom/i.test(byId.get(actor.id)?.[0] ?? ''))) grant('rotom')
    if (four(actor => byId.get(actor.id)?.[5])) grant('legendary')
    if (squad.length === 4 && roots.every(root => starterFamilies.has(root))) grant('starters')
    for (const [key, type] of Object.entries(synergyTypes)) if (key !== 'tauros' && allType(type)) grant(key)
    if (has(19, 20, 10091, 10092)) grant('rats')
    if (has(113, 242)) grant('nurses')
    if (four(actor => [128, 10250, 10251, 10252].includes(actor.id))) grant('tauros')
    for (const actor of squad) {
      const template = activeSynergy(actor, 'rats') ? 20 : activeSynergy(actor, 'ghosts') ? 94 : null
      const stats = template ? battleStatsAtLevel(template, byId.get(template)[1], actor.level, actor.dna, actor.training) : actor
      const scale = (activeSynergy(actor, 'rats') ? (legacySynergies ? 2 : 1.3) : activeSynergy(actor, 'rotom') ? (legacySynergies ? 1.5 : 1.18) : 1) *
        (activeSynergy(actor, 'legendary') ? (legacySynergies ? 1.2 : legacyHits ? 1.08 : 1.04) : 1)
      for (const key of combatStats) actor[key] = key === 'maxHp' ?
        Math.round((template ? stats[key] * hpMultiplier * (actor.hpBoost ?? 1) : stats[key]) * scale) : stats[key] * scale
      actor.hp = actor.maxHp
    }
    const representative = squad.find(actor => actor.synergies?.size)
    if (representative) effects.push({ kind: 'synergy', target: representative.index, at: 0, expires: 4 })
  }
  const synergyDamage = (actor, type, move) => {
    const typeBonus = actor.types.includes(type) && (activeSynergy(actor, 'starters') ||
      Object.entries(synergyTypes).some(([key, element]) => element === type && activeSynergy(actor, key)) ||
      activeSynergy(actor, 'couples'))
    return (1 + (typeBonus ? (legacySynergies ? .3 : .15) : 0) + (activeSynergy(actor, 'music') ? .1 : 0)) *
      (move.tags?.includes('bite') ? activeSynergy(actor, 'dogs') ? (legacySynergies ? 1.5 : 1.22) : activeSynergy(actor, 'rats') ? (legacySynergies ? 1.3 : 1.15) : 1 : 1)
  }
  const zones = []
  const walls = []
  const controlledEffects = new Set(['root', 'pull', 'mute', 'seal'])
  const health = actor => actor.hp / actor.maxHp
  const distanceTo = (a, b) => Math.abs(a.x - b.x)
  const modifier = (actor, key, negative = false) => {
    const entry = actor.tactics?.[key + (negative ? '-' : '+')]
    return entry?.until > time ? entry : undefined
  }
  const value = (actor, key) => (modifier(actor, key)?.amount ?? 0) + (modifier(actor, key, true)?.amount ?? 0)
  const controlScale = (actor, kind) => {
    if (actor.boss && (bossMovementControl.has(kind) || !stagedRaid && controlRules.bossImmune.includes(kind))) return 0
    if (kind !== 'pull' && activeScreen(actor, 'status')) return 0
    if (value(actor, 'brace') && ['pull', 'flinch', 'root'].includes(kind) || kind === 'pull' && value(actor, 'root')) return 0
    const state = actor.control
    if (!state || state.reset <= time) return controlRules.durationScales[0]
    return state.ready <= time ? controlRules.durationScales[state.count] ?? 0 : 0
  }
  function controlDuration(actor, kind, duration) {
    const scale = controlScale(actor, kind)
    if (!scale) return 0
    if (kind === 'flinch' && actor.abilities.has('inner-focus')) duration *= abilityRules.innerFocusDuration
    const count = actor.control?.reset > time ? actor.control.count : 0
    const end = time + duration * scale
    actor.control = { count: count + 1, ready: end + controlRules.recoverySeconds, reset: end + controlRules.resetSeconds }
    return duration * scale
  }
  const timedControl = kind => kind === 'sleep' || kind === 'freeze'
  const statusChance = (actor, move) => !move.power && actor.abilities.has('trickster') ? 1 : move.moveId === 'hypnosis' && activeSynergy(actor, 'ghosts') ? .9 : secondaryChance(actor,
    move.moveId === 'toxic' && actor.types.includes('poison') ? combatBalance.status.toxicPoisonChance : move.chance)
  const damageStatus = kind => kind === 'poison' || kind === 'burn'
  const statusFor = (actor, kind) => actor.status?.kind === kind ? actor.status : actor.damageStatuses?.[kind]
  const hasStatus = (actor, kind) => Boolean(statusFor(actor, kind))
  const hasAnyStatus = actor => Boolean(actor.status || Object.keys(actor.damageStatuses ?? {}).length)
  const canApplyStatus = (target, kind) => !timedControl(kind) || !timedControl(target.status?.kind)
  function clearStatus(actor, kind) {
    if (actor.status?.kind === kind) actor.status = null
    if (actor.damageStatuses) delete actor.damageStatuses[kind]
  }
  function storeStatus(actor, status) {
    const priority = kind => timedControl(kind) ? 3 : kind === 'paralysis' ? 2 : 1
    if (actor.status && actor.status.kind !== status.kind && priority(actor.status.kind) >= priority(status.kind)) {
      ;(actor.damageStatuses ??= {})[status.kind] = status
    } else {
      if (actor.status && actor.status.kind !== status.kind) (actor.damageStatuses ??= {})[actor.status.kind] = actor.status
      if (actor.damageStatuses) delete actor.damageStatuses[status.kind]
      actor.status = status
    }
  }
  const wet = actor => field?.kind === 'rain' || actor.wetUntil > time
  const elementalCombo = (type, target) => type === 'fire' && hasStatus(target, 'freeze') ? combatBalance.status.thawDamage :
    type === 'electric' && wet(target) ? combatBalance.status.wetDamage :
    type === 'fire' && hasStatus(target, 'poison') || type === 'poison' && hasStatus(target, 'burn') ? 1.1 : 1
  const offensive = (actor, category, exhausted = false) => actor.kit.filter(id => {
    const move = moves[id]
    return move.power > 0 && !move.ultimate && !move.struggle && (!category || moveDamageClass(move) === category) &&
      (exhausted ? actor.pp[id] === 0 : actor.pp[id] > 0)
  }).sort((a, b) => moves[b].power - moves[a].power)
  const enemiesNear = (actor, reach) => actors.filter(enemy => enemy.hp && rivals(actor, enemy) && distanceTo(actor, enemy) <= reach)
  const squadNear = (actor, reach) => actors.filter(ally => ally.hp && sameSquad(actor, ally) && distanceTo(actor, ally) <= reach)
  const provoker = actor => {
    const source = modifier(actor, 'taunt')?.source
    return source?.hp && rivals(actor, source) ? source : undefined
  }
  const aimingAt = (enemy, ally) => enemy.cast?.move.power && enemy.cast.target === ally ||
    enemy.focusIndex === ally.index || enemy.intentIndex === ally.index
  function attacksOn(ally) {
    const aimed = []
    for (const enemy of raidRivals?.[ally.index] ?? actors) {
      const cast = enemy.cast
      if (!enemy.hp || !rivals(enemy, ally) || !cast || !(cast.move.power || cast.move.effect || cast.move.confuse || cast.move.tactical?.effect === 'root')) continue
      const { move } = cast
      const area = move.kind === 'area'
      const center = cast.warning?.x ?? (enemy.boss && cast.target ? cast.target.x : enemy.x)
      if (area ? (!move.forwardArea || (ally.x - center) * enemy.direction >= 0) &&
        Math.abs(ally.x - center) <= move.reach + extraReach(ally) : cast.target === ally &&
        distanceTo(enemy, ally) <= move.reach + 70 + extraReach(ally)) aimed.push(move)
    }
    for (const shot of projectiles) {
      const gap = (ally.x - shot.x) * shot.direction
      if (shot.move.power && rivals(shot.actor, ally) && gap > 0 && gap < 320 && time + gap / 720 <= shot.end) aimed.push(shot.move)
    }
    for (const ultimate of activeUltimates.values()) if (rivals(ultimate.actor, ally) && ultimate.next - time <= .9 &&
        (ultimate.target === ally || distanceTo(ultimate.actor, ally) <= ultimate.move.reach)) aimed.push(ultimate.move)
    return aimed
  }
  const danger = target => attacksOn(target).length > 0 || (raidRivals?.[target.index] ?? actors).some(enemy => enemy.hp && rivals(enemy, target) &&
    (aimingAt(enemy, target) && distanceTo(enemy, target) <= 450 || distanceTo(enemy, target) <= supportRules.awarenessRange))
  const healingPossible = actor => Math.max(value(actor, 'antiHeal'), zoneValue(actor, 'antiHealZone')) < .8
  const activeScreen = (actor, kind) => actor.screens?.[kind]?.until > time
  const canReceiveScreen = (actor, kind) => (actor.screens?.[kind]?.until ?? -Infinity) + supportRules.screenCooldown <= time
  function breakShields(target) {
    for (const kind of ['physical', 'special']) {
      if (activeScreen(target, kind)) target.screens[kind].until = time
    }
    target.teamShield = null
    target.shield = 0
    delete target.tactics?.['endure+']
  }
  const hasShield = actor => activeScreen(actor, 'physical') || activeScreen(actor, 'special') || (actor.teamShield?.until > time && actor.teamShield.hp > 0) || actor.shield > time || value(actor, 'endure')
  const canSupport = id => moves[id]?.tags?.includes('support') || moves[id]?.kind === 'guard'
  const tacticalBlocked = (actor, move, id) =>
    (value(actor, 'mute') && (move.tags?.includes('support') || move.kind === 'guard')) || modifier(actor, 'seal')?.moveId === id
  function supportGroup(move) {
    if (move.healTeam || move.healAlly || ['heal', 'healOverTime', 'healZone'].includes(move.tactical?.effect)) return 'heal'
    if (move.teamBarrier) return move.teamBarrier
    if (['shield', 'endure'].includes(move.tactical?.effect)) return 'shield'
    if (move.teamCleanse || move.tactical?.effect === 'cleanse') return 'cleanse'
    return move.reviveAlly ? 'revive' : move.tactical?.effect
  }
  function reserved(source, recipient, move) {
    const group = supportGroup(move)
    return group && actors.some(actor => actor !== source && actor.hp && sameSquad(actor, source) &&
      actor.cast?.plan?.group === group && actor.cast.plan.targets.includes(recipient.index))
  }
  const attackSoon = (actor, duration, category, against) => offensive(actor, category).some(id => {
    const move = moves[id]
    const canDamage = enemy => effectiveness(actor, enemy, move) > 0 && !enemy.abilities.has(absorbAbility[move.type])
    const target = against ?? provoker(actor) ?? closest(actor, canDamage)
    return target && canDamage(target) && Math.max(actor.next, actor.cooldowns[id] ?? 0) <= time + duration &&
      distanceTo(actor, target) <= moveReach(actor, move) + supportRules.buffEngagementMargin + extraReach(target)
  })
  const canTaunt = target => !modifier(target, 'taunt') && !(target.tauntReady > time) && !activeScreen(target, 'status')
  const tauntRivals = (tank, move, planning = true) => enemiesNear(tank, move.reach).filter(enemy => canTaunt(enemy) &&
    (!planning || stagedRaid && enemy.boss && !aimingAt(enemy, tank) || (enemy.boss || enemy.cast?.move.power || attackSoon(enemy, move.duration, null, tank)) && squadNear(tank, move.reach).some(ally =>
      ally !== tank && (health(ally) < .85 || backline(ally)) && (aimingAt(enemy, ally) ||
        !enemy.cast && !enemy.boss && closest(enemy, () => true) === ally && distanceTo(enemy, ally) <= supportRules.awarenessRange))))
  const sealTarget = target => [target.cast?.moveId, target.lastMove, ...target.kit]
    .find(id => target.kit.includes(id) && (target.cast?.moveId === id || target.pp[id] > 0))
  function candidate(actor, target, move, planning) {
    const { effect, amount } = move.tactical
    if (move.tactical.target.startsWith('enem') && target.sanctuaryUntil > time) return false
    if (move.duration && modifier(target, effect, amount < 0)) return false
    if (controlledEffects.has(effect) && effect !== 'taunt' && !controlScale(target, effect)) return false
    if (planning && reserved(actor, target, move)) return false
    switch (effect) {
      case 'heal': return healingPossible(target) && health(target) < (move.tactical.target === 'team' ? 1 : supportRules.tacticalSingleTrigger) ||
        move.tactical.clearDrops && (Object.values(target.stages).some(stage => stage < 0) || value(target, 'attack') < 0 ||
          value(target, 'defense') < 0 || value(target, 'specialDefense') < 0)
      case 'healOverTime': return healingPossible(target) && health(target) < supportRules.tacticalAreaTrigger
      case 'statDrop': return !activeScreen(target, 'status') && Object.keys(move.tactical.stages).some(stat => (target.stages[stat] ?? 0) > -stageRules.max)
      case 'physicalDebuff': return !modifier(target, 'attack', true) && (!planning || attackSoon(target, move.duration, 'physical'))
      case 'cleanse': return Boolean(hasAnyStatus(target) || target.confusion)
      case 'restorePp': return offensive(target, null, true).length > 0
      case 'shield': case 'endure': return !hasShield(target) && danger(target) && health(target) < .8
      case 'defenses': return danger(target) && health(target) < .8
      case 'outgoing': case 'critical': case 'aura': case 'tempo': return planning ? attackSoon(target, move.duration) : offensive(target).length > 0
      case 'movement': return !planning || !immobilized(target) && !value(target, 'root') &&
        (target.supportIntent !== undefined || enemiesNear(target, 620).some(enemy =>
          aimingAt(enemy, target) || attackSoon(target, move.duration, null, enemy)))
      case 'attack': case 'specialAttack': {
        const category = effect === 'attack' ? 'physical' : 'special'
        return planning ? attackSoon(target, move.duration, category) : offensive(target, category).length > 0
      }
      case 'defense': case 'specialDefense': return !planning || squadNear(actor, 500).some(ally =>
        attackSoon(ally, move.duration, effect === 'defense' ? 'physical' : 'special', target))
      case 'healZone': return squadNear(actor, move.reach).filter(ally => health(ally) < supportRules.tacticalAreaTrigger &&
        (!planning || healingPossible(ally))).length >= supportRules.areaMinTargets
      case 'wall': return enemiesNear(actor, move.reach + 160).some(enemy => offensive(enemy).some(id => moves[id].kind === 'projectile') &&
        (!planning || squadNear(actor, move.reach).some(ally => aimingAt(enemy, ally) || attacksOn(ally).some(move => move.kind === 'projectile'))))
      case 'taunt': {
        if (target !== actor && canSupport(target.cast?.moveId) && !target.boss && canTaunt(target)) return true
        const rivals = tauntRivals(actor, move, planning)
        return (!planning || health(actor) >= supportRules.tankMinimumHp) && (target === actor ? rivals.length > 0 : rivals.includes(target))
      }
      case 'redirect': return health(actor) >= supportRules.tankMinimumHp && squadNear(actor, move.reach).some(ally =>
        ally !== actor && danger(ally) && health(ally) < .75 && !hasShield(ally) &&
        !squadNear(actor, move.reach).some(guard => guard !== actor && value(guard, 'redirect') && distanceTo(guard, ally) <= move.reach))
      case 'reduce': return danger(actor) && (!planning || !hasShield(actor) && !zoneValue(actor, 'safeZone'))
      case 'brace': return danger(actor) && (!planning || attacksOn(actor).some(attack => attack.flinch || attack.displace ||
        ['rush', 'maneuver'].includes(attack.kind)) || actor.kit.some(id => moves[id].channel && actor.pp[id] > 0))
      case 'areaReduce': return attacksOn(target).some(attack => attack.kind === 'area' || attack.ultimate)
      case 'mute': return target.kit.some(id => canSupport(id) && (target.pp[id] > 0 || target.cast?.moveId === id) &&
        (!planning || target.cast?.moveId === id || (target.cooldowns[id] ?? time) <= time + move.duration) &&
        (!planning || moves[id].heal || moves[id].healTeam || moves[id].healAlly || moves[id].teamBarrier ||
          moves[id].tactical || target.cast?.moveId === id))
      case 'seal': return Boolean(sealTarget(target))
      case 'antiHeal': case 'antiHealZone': return target.kit.some(id => moves[id].tags?.includes('heal') || moves[id].heal || moves[id].drain) ||
        squadNear(target, 400).some(ally => ally !== target && ally.kit.some(id => moves[id].tags?.includes('heal')))
      case 'guardianswap': {
        const rival = closest(actor)
        return rival && danger(actor) && !value(actor, 'root') && !value(target, 'root') &&
          (target.behaviour === 'defender' || bulkyBody(target.id)) &&
          distanceTo(target, rival) > distanceTo(actor, rival) + 65
      }
      case 'swap': case 'rescue': {
        const rival = closest(target, () => true)
        return rival && health(target) < .65 && health(actor) > health(target) && !value(target, 'root') &&
          distanceTo(actor, rival) > distanceTo(target, rival) + 65
      }
      case 'safeZone': return squadNear(actor, move.reach).some(ally => danger(ally) && health(ally) < .8 && !hasShield(ally))
      case 'grip': return !target.boss && !value(target, 'root') && !(target.gripReady > time) && distanceTo(actor, target) >= 165
      case 'pull': return health(actor) >= supportRules.tankMinimumHp && squadNear(actor, 400).some(ally =>
        offensive(ally).some(id => {
          const attack = moves[id]
          if (attack.kind !== 'area') return false
          if (!planning) return true
          const destination = target.x + Math.sign(actor.x - target.x) * Math.min(amount, distanceTo(actor, target))
          return (ally.cooldowns[id] ?? time) <= time + 1.5 &&
            distanceTo(ally, target) > attack.reach && Math.abs(ally.x - destination) <= attack.reach
        }))
      case 'breakShield': return hasShield(target)
      case 'root': return !planning || actor.gripTarget === target.index && actor.gripFollowUntil > time || (
        (target.cast?.move.kind === 'rush' || offensive(target).some(id => moves[id].kind === 'rush')) &&
        squadNear(actor, 460).some(ally => aimingAt(target, ally) && distanceTo(target, ally) > 90)
      )
      case 'mark': return !planning || squadNear(actor, 500).some(ally => attackSoon(ally, move.duration, null, target))
      case 'accuracy': return !planning || attackSoon(target, move.duration)
      case 'dispel': return Object.entries(target.tactics ?? {}).some(([key, buff]) => key.endsWith('+') && buff.until > time && !buff.harmful) ||
        Object.values(target.stages).some(stage => stage > 0) || Object.values(target.boosts).some(until => until > time) ||
        teamBoosts.get(viewerTeamOf(target))?.until > time
      case 'link': return health(target) < .8 && (actor.kit.some(id => moves[id].heal || moves[id].drain) ||
        squadNear(actor, 400).some(ally => ally.kit.some(id => moves[id].tags?.includes('heal'))))
      default: return false
    }
  }
  function buffTargetPriority(target, effect) {
    const defense = ['shield', 'endure', 'defenses', 'defense', 'specialDefense', 'reduce'].includes(effect)
    if (defense) {
      const isTank = target.behaviour === 'defender' || bulkyBody(target.id)
      return Number(danger(target)) * 1000 + Number(isTank) * 400 + (1 - health(target)) * 100
    }
    const offense = effect === 'attack' ? target.attack : effect === 'specialAttack' ? target.specialAttack :
      Math.max(target.attack, target.specialAttack)
    return Number(['melee', 'ranged', 'mixed'].includes(target.behaviour)) * 400 -
      Number(target.behaviour === 'defender' || target.behaviour === 'support') * 400 + offense
  }
  function tacticalTargets(actor, move, preferred, planning = auto) {
    const { target, effect, cost } = move.tactical
    if (cost && actor.hp <= Math.ceil(actor.maxHp * cost)) return []
    if (['healZone', 'safeZone', 'antiHealZone'].includes(effect) && zones.some(zone =>
      zone.effect === effect && zone.until > time && sameSquad(actor, zone.source))) return []
    if (effect === 'wall' && walls.some(wall => wall.hp > 0 && wall.until > time && sameSquad(actor, wall.source))) return []
    if (planning && ['healZone', 'safeZone', 'antiHealZone', 'wall', 'redirect', 'taunt'].includes(effect) &&
        squadNear(actor, move.reach + 120).some(ally => ally !== actor && ally.cast?.move.tactical?.effect === effect)) return []
    const forced = target === 'enemy' && provoker(actor)
    const eligible = (target.startsWith('enem') ? enemiesNear(actor, move.reach) :
      target === 'self' ? [actor] : squadNear(actor, move.reach).filter(ally => ally !== actor || effect === 'heal' && !cost || target === 'team' &&
        !['outgoing', 'attack', 'specialAttack', 'critical', 'tempo', 'defenses', 'defense', 'specialDefense', 'reduce', 'movement'].includes(effect)))
      .filter(member => (!forced || forced === member) && candidate(actor, member, move, planning))
      .filter(member => !planning || !cost || health(actor) - cost >= .30 || !danger(actor) && health(member) < .35)
    if (target === 'team' && effect === 'heal' &&
        eligible.filter(ally => health(ally) < supportRules.tacticalAreaTrigger).length < supportRules.areaMinTargets) return []
    if (target === 'team' || target === 'enemies') return areaTargets(actor, eligible, actor.x)
    if (preferred) return eligible.includes(preferred) ? [preferred] : []
    eligible.sort((a, b) => effect === 'guardianswap' ?
      (b.hp + b.defense + b.specialDefense) - (a.hp + a.defense + a.specialDefense) : effect === 'grip' ? targetBias(actor, a) - targetBias(actor, b) || distanceTo(actor, b) - distanceTo(actor, a) : effect === 'seal' ?
      (Number(Boolean(b.cast?.move.healingCast)) - Number(Boolean(a.cast?.move.healingCast))) * 400 +
        distanceTo(actor, a) - distanceTo(actor, b) :
      target !== 'enemy' && ['outgoing', 'attack', 'specialAttack', 'critical', 'tempo', 'shield', 'endure', 'defenses', 'defense', 'specialDefense', 'reduce'].includes(effect) ?
        buffTargetPriority(b, effect) - buffTargetPriority(a, effect) :
      target === 'enemy' ? distanceTo(actor, a) - distanceTo(actor, b) :
      health(a) - health(b) + (effect === 'heal' ? (Number(danger(b)) - Number(danger(a))) * .12 : 0))
    return eligible.slice(0, 1)
  }
  function applyTactic(actor, target, move) {
    const { effect, amount, cost, clearDrops, radius } = move.tactical
    const sealedMove = effect === 'seal' ? sealTarget(target) : undefined
    const duration = controlledEffects.has(effect) && effect !== 'taunt' ? controlDuration(target, effect, move.duration) : move.duration
    if (controlledEffects.has(effect) && !duration) return
    if (effect !== 'taunt') onCombatEvent?.({ kind: 'tactic', time, source: actor.index, target: target.index, effect, moveId: move.moveId })
    switch (effect) {
      case 'heal':
        if (cost) actor.hp -= Math.ceil(actor.maxHp * cost)
        restoreSupport(actor, target, amount, move.name, true)
        if (clearDrops) {
          for (const key of Object.keys(target.stages)) if (target.stages[key] < 0) delete target.stages[key]
          for (const key of ['attack-', 'defense-', 'specialDefense-']) delete target.tactics?.[key]
        }
        return
      case 'healOverTime':
        ;(target.tactics ??= {})['healOverTime+'] = { amount, source: actor, until: time + duration + .001, next: time + 1, name: move.name }
        return
      case 'statDrop':
        changeStages(target, move.tactical.stages, move.name)
        return
      case 'physicalDebuff':
        ;(target.tactics ??= {})['attack-'] = { amount: amount * supportFactor(actor), source: actor, until: time + duration, harmful: true }
        return
      case 'cleanse': target.status = target.confusion = null; target.damageStatuses = {}; if (!duration) return; break
      case 'restorePp': {
        const id = offensive(target, null, true)[0]
        if (id && !raid && !infinitePp && !target.boss) target.pp[id] = Math.min(amount, movePp(moves[id]))
        return
      }
      case 'shield': target.teamShield = { hp: shieldCapacity(actor, target, amount), until: time + duration, kind: 'both' }; return
      case 'breakShield': breakShields(target); return
      case 'dispel':
        for (const [key, buff] of Object.entries(target.tactics ?? {})) if (key.endsWith('+') && !buff.harmful) delete target.tactics[key]
        for (const key of Object.keys(target.stages)) if (target.stages[key] > 0) delete target.stages[key]
        target.boosts = {}
        teamBoosts.delete(viewerTeamOf(target))
        return
      case 'guardianswap': case 'swap': [actor.x, target.x] = [bound(target.x, actor), bound(actor.x, target)]; return
      case 'rescue': target.x = bound(actor.x, target); return
      case 'grip': {
        if (target.sanctuaryUntil > time || !controlScale(target, 'pull')) return
        const distance = distanceTo(actor, target)
        const direction = Math.sign(actor.x - target.x)
        target.gripReady = time + 7
        target.cast = null
        target.dashUntil = 0
        target.next = Math.max(target.next, time + .4)
        target.knockback = direction * Math.min(amount, distance - 72) * 7.5
        actor.gripTarget = target.index
        actor.gripFollowUntil = time + 3.6
        if (move.tactical.root) {
          target.vinePullUntil = time + .38
          target.vineRootUntil = target.vinePullUntil + duration * controlScale(target, 'root')
          target.rootedUntil = Math.max(target.rootedUntil ?? 0, target.vineRootUntil)
        }
        effects.push({ kind: 'grip', type: move.type, x: target.x, origin: actor.x, at: time, expires: time + .6 })
        return
      }
      case 'pull': target.x = bound(target.x + Math.sign(actor.x - target.x) * Math.min(amount * duration / move.duration, distanceTo(actor, target)), target); return
      case 'wall': {
        const incoming = projectiles.filter(shot => rivals(shot.actor, actor) && (actor.x - shot.x) * shot.direction > 0 &&
          Math.abs(actor.x - shot.x) <= move.reach)
          .sort((a, b) => Math.abs(actor.x - a.x) - Math.abs(actor.x - b.x))[0]
        const enemy = incoming?.actor ?? closest(actor, target => target.cast?.move.kind === 'projectile' &&
          sameSquad(target.cast.target ?? actor, actor)) ?? closest(actor)
        const direction = incoming ? -incoming.direction : Math.sign((enemy?.x ?? actor.x) - actor.x) || actor.direction
        const front = squadNear(actor, move.reach).filter(ally => !enemy || (enemy.x - ally.x) * direction > 25)
          .reduce((x, ally) => (ally.x - x) * direction > 0 ? ally.x : x, actor.x)
        const gap = enemy ? (enemy.x - front) * direction : 55
        const x = bound(front + direction * clamp(gap * .5, 12, 55), actor)
        onCombatEvent?.({ kind: 'wall-placed', time, source: actor.index, x, front, direction })
        const cue = { kind: 'tactical-wall', type: move.type, x, at: time, expires: time + duration }
        walls.push({ source: actor, x, hp: Math.ceil(actor.maxHp * amount), until: time + duration, cue, covered: new Set() })
        actor.cooldowns.stonewall = time + duration + 10
        effects.push(cue)
        return
      }
      case 'healZone': case 'safeZone': case 'antiHealZone': {
        zones.push({ source: actor, x: target.x, radius: radius ?? move.reach, effect, amount, next: time + 1, until: time + duration })
        effects.push({ kind: 'tactical-zone', type: move.type, reach: radius ?? move.reach, x: target.x, at: time, expires: time + duration })
        return
      }
      case 'taunt':
        for (const enemy of target === actor ? tauntRivals(actor, move, false) : [target]) {
          if (!canTaunt(enemy)) continue
          const raidTaunt = stagedRaid && enemy.boss
          const tauntDuration = raidTaunt ? duration + 1.5 : duration
          enemy.tauntReady = time + tauntDuration + (raidTaunt ? 1.2 : 4)
          if (raidTaunt) enemy.focusIndex = actor.index
          effects.push({ kind: 'taunt-feedback', target: enemy.index, at: time, expires: time + .95 })
          ;(enemy.tactics ??= {})['taunt+'] = { amount, source: actor, until: time + tauntDuration, harmful: true }
          const cast = enemy.cast
          if (move.moveId === 'taunt' && !enemy.boss && canSupport(cast?.moveId)) {
            enemy.cast = null
            enemy.tactics['mute+'] = { amount, source: actor, until: time + duration, harmful: true }
            onCombatEvent?.({ kind: 'tactic', time, source: actor.index, target: enemy.index, effect: 'mute', moveId: move.moveId })
          }
          if (cast?.move.power && ['target', 'rush', 'projectile', 'maneuver'].includes(cast.move.kind) &&
              distanceTo(enemy, actor) <= cast.move.reach + extraReach(actor)) {
            cast.target = actor
            cast.cue = { ...cast.cue, target: actor.index, targetX: actor.x }
            enemy.direction = Math.sign(actor.x - enemy.x) || enemy.direction
          }
          onCombatEvent?.({ kind: 'tactic', time, source: actor.index, target: enemy.index, effect, moveId: move.moveId })
        }
        return
      case 'mute':
        if (target.cast && canSupport(target.cast.moveId)) target.cast = null
        break
      case 'seal':
        if (target.cast?.moveId === sealedMove) target.cast = null
        break
      case 'root': target.dashUntil = 0; target.knockback = 0; break
      case 'brace': target.knockback = 0; break
    }
    (target.tactics ??= {})[effect + (amount < 0 ? '-' : '+')] = {
      amount: ['attack', 'specialAttack', 'defense', 'specialDefense', 'outgoing', 'aura', 'reduce', 'areaReduce',
        'movement', 'antiHeal', 'mark', 'critical', 'defenses'].includes(effect) ? amount * supportFactor(actor) : amount,
      source: actor, until: time + duration, harmful: move.tactical.target.startsWith('enem'),
      moveId: sealedMove
    }
  }
  const zoneValue = (actor, effect) => Math.max(0, ...zones.filter(zone => zone.effect === effect && zone.until > time &&
    (effect === 'antiHealZone' ? rivals(zone.source, actor) : sameSquad(zone.source, actor)) && distanceTo(zone, actor) <= zone.radius)
    .map(zone => zone.amount))
  function faint(actor) {
    actor.faintedAt = time
    for (const ally of actors) {
      if (ally !== actor && ally.abilities.has('fallen-allies') && sameSquad(actor, ally)) ally.fallenAllies.add(actor.index)
    }
  }
  const teamBoosts = new Map()
  const screenBusy = (actor, kind) => !squadNear(actor, Infinity).some(ally => canReceiveScreen(ally, kind)) ||
    actors.some(ally => ally.hp > 0 && sameSquad(ally, actor) && ally.cast?.move.teamBarrier === kind)
  const boostBusy = actor => teamBoosts.get(viewerTeamOf(actor))?.until > time || actors.some(ally =>
    ally.hp > 0 && sameSquad(ally, actor) && ally.cast?.move.teamBoost)
  const bossAreaLimit = armoredBoss ? 6 : 3
  function areaTargets(actor, candidates, center) {
    if (!actor.boss) return candidates
    const focus = provoker(actor)?.index ?? actor.focusIndex
    return candidates.sort((a, b) => Number(b.index === focus) - Number(a.index === focus) ||
      Math.abs(a.x - center) - Math.abs(b.x - center)).slice(0, bossAreaLimit)
  }
  function canReceiveStatus(actor, kind) {
    return Boolean(kind && !(activeSynergy(actor, 'nurses') && (legacyHits || random()<.4)) && (!actor.boss || kind !== 'paralysis') && !value(actor, 'cleanse') && !(actor.sanctuaryUntil > time) && !activeScreen(actor, 'status') &&
      (kind !== 'sleep' || !actor.abilities.has('vital-spirit')) &&
      (!timedControl(kind) || controlScale(actor, kind)) &&
      !actors.some(ally => ally.hp > 0 && sameSquad(ally, actor) && ally.abilities.has('team-safeguard')))
  }
  function applyTimedStatus(target, kind, configuredDuration, source) {
    const seconds = timedControl(kind) ? controlDuration(target, kind, configuredDuration === -1 ? bundledStatusMoves.estados[kind] : configuredDuration) : configuredDuration
    if (timedControl(kind) && !seconds) return
    const previous = target.status?.kind === kind ? target.status : target.damageStatuses?.[kind]
    const status = { source: previous?.orb ? undefined : source, kind,
      ends: previous?.orb ? Infinity : statusEnd(time, kind, seconds), orb: previous?.orb,
      tick: previous?.tick ?? time + 1, severity: kind === 'poison' ? Math.min(
        combatBalance.status.maxPoisonStacks, (previous?.severity ?? 0) + (activeSynergy(actors[source], 'poison') ? (legacyHits ? combatBalance.status.maxPoisonStacks : 2) : 1)) : 0 }
    storeStatus(target, status)
    const owner=actors[source]
    if(owner && rivals(owner,target))owner.statuses=(owner.statuses??0)+1
    if (timedControl(kind)) {
      target.cast = null
      target.knockback = 0
    }
  }
  const usefulStatus = (target, kind) => {
    const previous = target.status?.kind === kind ? target.status : target.damageStatuses?.[kind]
    return canReceiveStatus(target, kind) && canApplyStatus(target, kind) &&
    (!previous || previous.ends - time < 2 || kind === 'poison' && previous.severity < combatBalance.status.maxPoisonStacks) &&
    !(kind === 'sleep' && sleepBlocked()) && !target.types.some(type => immune[kind].includes(type))
  }
  const absorbAbility = { fire: 'flash-fire', water: 'water-absorb', electric: 'volt-absorb', ground: 'earth-absorb' }
  const areaHealingTargets = (actor, move) => actors.filter(ally => ally.hp > 0 && sameSquad(actor, ally) &&
    ally.hp < ally.maxHp && Math.abs(actor.x - ally.x) <= move.reach)
  const woundedSquadmates = (actor, threshold = supportRules.singleTrigger) => actors.filter(ally => sameSquad(actor, ally) &&
    ally.hp > 0 && ally.hp < ally.maxHp * threshold)
  function supportTarget(actor, move, planning = auto) {
    if (actor.team == null) return null
    if (move.reviveAlly) return actors.filter(ally => ally !== actor && sameSquad(ally, actor) && !ally.hp &&
      Number.isFinite(ally.faintedAt) && (!planning || !reserved(actor, ally, move))).sort((a, b) => b.faintedAt - a.faintedAt)[0]
    if (move.teamCleanse) return actors.find(ally => sameSquad(ally, actor) && ally.hp && hasAnyStatus(ally) &&
      (!planning || !reserved(actor, ally, move)))
    if (move.healTeam) return areaHealingTargets(actor, move)
      .filter(ally => ally.hp < ally.maxHp * supportRules.areaTrigger &&
        (!planning || healingPossible(ally) && !reserved(actor, ally, move))).length >= supportRules.areaMinTargets ? actor : null
    return woundedSquadmates(actor, move.healAlly <= .15 ? .86 : supportRules.singleTrigger).filter(ally => Math.abs(actor.x - ally.x) <= move.reach &&
      (!planning || healingPossible(ally) && !reserved(actor, ally, move)))
      .sort((a, b) => health(a) - health(b))[0]
  }
  function reserveSupport(actor, move, target, targets) {
    const group = supportGroup(move)
    if (!group) return undefined
    const recipients = targets ?? (move.healTeam ? areaHealingTargets(actor, move) :
      move.teamBarrier ? squadNear(actor, Infinity) :
      move.teamCleanse ? squadNear(actor, Infinity).filter(hasAnyStatus) : target ? [target] : [])
    return { group, targets: recipients.map(member => member.index) }
  }
  function applyIntimidation() {
    for (const actor of actors) if (actors.some(enemy => rivals(actor, enemy) && enemy.abilities.has('intimidate'))) {
      actor.attack *= .9
      actor.intimidated = true
    }
  }
  if (!megaQueue.length) applyIntimidation()

  const backline = actor => actor.behaviour === 'ranged' || actor.behaviour === 'support' ||
    actor.kit.some(id => moves[id].healAlly || moves[id].healTeam ||
      ['heal', 'healOverTime', 'healZone'].includes(moves[id].tactical?.effect))
  const wallBetween = (wall, a, b) => (wall.x - a.x) * (wall.x - b.x) < 0
  function targetBias(actor, enemy) {
    const healing = enemy.cast?.move.healingCast ? 95 : 0
    const exposed = (1 - health(enemy)) * 90
    const tank = enemy.behaviour === 'defender' || enemy.kit.some(id => moves[id].tactical?.effect === 'taunt')
    const shield = hasShield(enemy) ? 65 : 0
    const cover = walls.some(wall => wall.hp > 0 && wall.until > time && sameSquad(wall.source, enemy) &&
      wallBetween(wall, actor, enemy)) && !offensive(actor).some(id => moves[id].kind !== 'projectile') ? 145 : 0
    return cover + shield + (tank ? 75 : 0) - (backline(enemy) ? 145 : 0) - healing - exposed -
      (actor.intentIndex === enemy.index ? 48 : 0)
  }
  function smartTargetReady(actor, enemy) {
    return actor.intentIndex === enemy.index || !(actor.intentLock > time) || !actors[actor.intentIndex]?.hp
  }
  function closest(actor, eligible) {
    const provoked = provoker(actor)
    if (!eligible && provoked) return provoked
    const pulled = actors[actor.gripTarget]
    if (!eligible && pulled?.hp && actor.gripFollowUntil > time) return pulled
    const focus = actors[actor.focusIndex]
    if (actor.boss && !eligible && focus?.hp > 0) return focus
    if (!eligible) {
      const marked = actors.find(enemy => {
        const mark = modifier(enemy, 'mark')
        return enemy.hp && rivals(actor, enemy) && mark && sameSquad(actor, mark.source) && distanceTo(actor, enemy) <= 540
      })
      if (marked) return marked
    }
    let target
    let best = Infinity
    const spread = auto && spreadFocus && !raid && !eligible
    const claimed = new Map()
    if (spread) for (const other of actors) {
      if (other === actor || !other.hp) continue
      const index = other.cast?.target?.index ?? other.intentIndex
      const aimed = actors[index]
      if (aimed?.hp && rivals(other, aimed)) claimed.set(index, (claimed.get(index) ?? 0) + 1)
    }
    for (const enemy of actors) {
      if (!rivals(actor, enemy) || enemy.hp <= 0 || eligible && !eligible(enemy)) continue
      const range = Math.abs(enemy.x - actor.x)
      const switching = smartTargetReady(actor, enemy) ? 0 : 90
      const pressure = spread && (claimed.get(enemy.index) ?? 0) >= 2 ? 225 : 0
      const smart = auto && !eligible && !actor.boss && actor.team != null && !raid
      const raidTank = stagedRaid && actor.boss && !eligible && enemy.behaviour === 'defender' && range <= 620 ? 245 : 0
      const score = range + pressure - raidTank + (smart ? targetBias(actor, enemy) + switching : 0) + (actor.boss ? enemy.hp / enemy.maxHp * 120 : 0) -
        (spread && actor.intentIndex === enemy.index ? 50 : 0)
      if (score < best) { target = enemy; best = score }
    }
    if (actor.boss && !eligible) actor.focusIndex = target?.index
    return target
  }

  function confirmDodge(source, target, move, reason) {
    effects.push({ kind: 'hit', type: move.type, x: target.x, target: target.index, dodged: true, at: time, expires: time + .85 })
    onCombatEvent?.({ kind: 'dodge', time, source: source.index, target: target.index, move: move.name, reason })
  }

  function charge(actor, amount) {
    if (actor.hasUltimate && actor.ultimatePp > 0 && actor.hp > 0 && !activeUltimates.has(actor.index)) {
      const chargeTimeMultiplier = 1 + actor.ultimateUses * .2
      actor.ultimateCharge = Math.min(100, actor.ultimateCharge + amount * ultimateChargePercent / 100 / chargeTimeMultiplier)
    }
  }

  function changeStages(actor, stages, move) {
    if (!actor.hp) return
    const applied = {}
    for (const [key, increase] of Object.entries(stages)) {
      const current = actor.stages[key] ?? 0
      const next = clamp(current + increase, -stageRules.max, stageRules.max)
      if (next !== current) {
        actor.stages[key] = next
        applied[key] = next - current
      }
    }
    if (Object.keys(applied).length) {
      effects.push({ kind: 'target', visual: 'rage', x: actor.x, at: time, expires: time + .65 })
      onCombatEvent?.({ kind: 'stages', source: actor.index, time, move, stages: applied })
    }
  }

  const fallenAllyMultiplier = actor => 1 + actor.fallenAllies.size * abilityRules.fallenAlliesDamage

  function tickField() {
    if (!field) return
    while (field.next <= time + 1e-7 && field.next <= field.ends) {
      for (const actor of actors) {
        if (actor.hp <= 0) continue
        if ((field.kind === 'rain' && field.owner === actor.index) ||
            (field.kind === 'grass' && actor.types.includes('grass'))) {
          restoreHealth(actor, actor, damageHealth(actor) * .01, field.kind === 'rain' ? 'Danza Lluvia' : 'Campo de hierba')
        }
        if (['hail', 'sandstorm'].includes(field.kind)) {
          const immuneTypes = field.kind === 'hail' ? ['ice'] : ['rock', 'ground']
          const owner = actors[field.owner]
          if (!actor.types.some(type => immuneTypes.includes(type)) && (!teams || rivals(owner, actor))) {
            dealChip(actor, .035, field.kind === 'hail' ? 'ice' : 'rock', undefined, owner === actor ? undefined : owner)
          }
        }
      }
      field.next += ['hail', 'sandstorm'].includes(field.kind) ? 3 : 1
    }
    if (field.ends <= time + 1e-7) field = null
  }

  const sleepBlocked = () => field?.kind === 'electric'

  const fieldSpeedAbility = { sun: 'chlorophyll', rain: 'swift-swim', sandstorm: 'sand-rush', hail: 'slush-rush', electric: 'surge-surfer' }
  // These pair bonuses do not stack with a stronger personal weather ability.
  const weatherSpeed = actor => actor.abilities.has(fieldSpeedAbility[field?.kind]) ? 1.3 :
    (field?.kind==='hail'&&actor.synergies?.has('polar') || field?.kind==='rain'&&actor.synergies?.has('tempest')) ? 1.12 : 1

  function abilityDamage(actor, defender, move, type, physical, matchup) {
    const has = key => actor.abilities.has(key)
    let amount = fallenAllyMultiplier(actor)
    if (actor.hp <= actor.maxHp / 3 && has({ fire: 'blaze', water: 'torrent', grass: 'overgrow', bug: 'swarm' }[type])) amount *= 1.3
    if (has('strong-jaw') && move.tags?.includes('bite')) amount *= abilityRules.strongJaw
    if (has('sharpness') && move.tags?.includes('cut')) amount *= abilityRules.sharpness
    if (has('iron-fist') && move.tags?.includes('punch')) amount *= abilityRules.ironFistDamage
    if (has('berserker') && actor.hp <= actor.maxHp * abilityRules.berserkerThreshold) amount *= abilityRules.berserkerDamage
    if (has('ambush') && type === 'dark' && defender.hp > defender.maxHp * .75) amount *= 1.2
    if (!move.struggle) {
      if (has('reserves') && !physical && actor.hp <= actor.maxHp * .25) amount *= 1.08
      if (has('pressure-strike') && physical && matchup > 1) amount *= 1.08
      if (has('opening-strike') && time < 10) amount *= 1.06
      if (has('patient-hunter') && ['burn', 'poison', 'sleep'].some(kind => hasStatus(defender, kind))) amount *= 1.08
    }
    if (has('technician') && move.power <= 32) amount *= 1.2
    if (physical && (has('guts') && actor.status || has('huge-power'))) amount *= 1.2
    if (has('solar-power') && !physical && field?.kind === 'sun' || actor.flashFire && type === 'fire') amount *= 1.2
    if (['blade', 'hero', 'complete', 'school', 'sunshine', 'core', 'terastal', 'pirouette', 'ash', 'stellar', 'crowned'].includes(actor.form)) amount *= 1.15
    if (actor.form === 'zen' && !physical || actor.form === 'hangry' && type === 'dark') amount *= 1.2
    return amount
  }

  function defensiveMultiplier(defender, move, type, physical, matchup) {
    if (move.struggle) return 1
    const has = key => defender.abilities.has(key)
    let multiplier = 1
    if (has('steadfast') && health(defender) <= .25) multiplier *= .95
    if (has('storm-guard') && ['hail', 'sandstorm'].includes(field?.kind)) multiplier *= .92
    if (has('last-stand') && physical && health(defender) <= .3) multiplier *= .92
    if (has('thick-fat') && ['fire', 'ice'].includes(type) || has('filter') && matchup > 1) multiplier *= .8
    if (physical && (has('grass-pelt') && field?.kind === 'grass' || has('marvel-scale') && defender.status)) multiplier *= .8
    if (['school', 'complete', 'sunshine', 'terastal'].includes(defender.form) ||
        defender.id === 889 && defender.form === 'crowned' || defender.id === 681 && !defender.form) multiplier *= .88
    if (actors.some(ally => ally.hp && sameSquad(ally, defender) && ally.abilities.has('team-bulwark'))) multiplier *= .92
    return multiplier
  }

  function hit(actor, defender, move, direction) {
    if (!rivals(actor, defender)) return
    if (defender.sanctuaryUntil > time) {
      effects.push({ kind: 'hit', x: defender.x, target: defender.index, immune: true, type: 'fairy', at: time, expires: time + .45 })
      return
    }
    if (battleManeuver(defender, time)) return
    if (!move.ultimate && !move.struggle && !move.breakScreens && defender.shield > time) {
      effects.push({ kind: 'hit', type: move.type, x: defender.x, target: defender.index, blocked: true, at: time, expires: time + .7 })
      return
    }
    if (move.needsSleep && defender.status?.kind !== 'sleep') return
    const type = move.type ?? actor.types[0]
    const matchup = effectiveness(actor, defender, move)
    if (!matchup && !move.struggle) {
      effects.push({ kind: 'hit', type, x: defender.x, target: defender.index, immune: true, at: time, expires: time + .74 })
      return false
    }
    if (defender.ghostUntil > time) {
      confirmDodge(actor, defender, move, 'ghost')
      return false
    }
    if (!move.struggle && (move.power || move.effect)) {
      const absorbs = absorbAbility[type]
      if (defender.abilities.has(absorbs) && (absorbs !== 'earth-absorb' || move.power > 0)) {
        if (absorbs === 'flash-fire') defender.flashFire = true
        else if (absorbs === 'earth-absorb') {
          if (!move.earthAbsorbed.has(defender.index)) {
            move.earthAbsorbed.add(defender.index)
            restoreSupport(defender, defender, abilityRules.earthAbsorbHeal, 'Absorbe Tierra')
          }
        } else restoreSupport(defender, defender, .12, 'Absorción')
        effects.push({ kind: 'hit', type, x: defender.x, target: defender.index, absorbed: true, at: time, expires: time + .74 })
        return
      }
    }
    const fieldEvasion = field?.kind === 'sandstorm' && defender.abilities.has('sand-veil') ||
      field?.kind === 'hail' && defender.abilities.has('snow-cloak')
    const accurate = legacyHits && activeSynergy(actor, 'couples') || move.maxCount && actor.abilities.has('ojo-de-loca') ||
      field?.kind === 'rain' && move.moveId === 'lightning' || field?.kind === 'hail' && move.moveId === 'blizzard'
    if (!actor.boss && !accurate && !move.ultimate && !move.struggle && matchup &&
        random() < (defender.boosts.evasion > time ? .15 : fieldEvasion ? .10 : .03) + value(actor, 'accuracy') - (!legacyHits && activeSynergy(actor,'couples') ? .02 : 0)) {
      confirmDodge(actor, defender, move, 'evasion')
      return
    }
    if (defender.abilities.has('ghost-step') && move.power > 0 && !(defender.ghostReady > time) && random() < abilityRules.ghostChance) {
      defender.ghostUntil = time + abilityRules.ghostDuration
      defender.ghostReady = time + abilityRules.ghostCooldown
      confirmDodge(actor, defender, move, 'ghost')
      return false
    }
    const reduced = matchup
    const category = moveDamageClass(move)
    const usesPhysical = category === 'adaptive' ? stagedStat(actor, 'attack') > stagedStat(actor, 'specialAttack') : category === 'physical'
    const offense = usesPhysical ? 'attack' : 'specialAttack'
    const resistance = usesPhysical ? 'defense' : 'specialDefense'
    const weatherDefense = usesPhysical && field?.kind === 'sandstorm' && defender.types.some(type => type === 'rock' || type === 'ground') ||
      !usesPhysical && field?.kind === 'hail' && defender.types.includes('ice')
    const eviolite = defender.heldItem === 'eviolite' && evolutionChildren(defender.id).length > 0
    const defense = defender[resistance] * (eviolite ? 2 : 1) * (defender.abilities.has('sturdy') ? abilityRules.sturdyDefense : 1) *
      (!usesPhysical && defender.boosts.mind > time ? 1.65 : 1) * (weatherDefense ? 1.5 : 1)
    const levelFactor = battleLevelFactor(actor.level)
    const k = 150 * levelFactor
    const armor = Math.max(0, defense * Math.max(.1, 1 + value(defender, resistance) + value(defender, 'defenses')) *
      stageMultiplier(defender, resistance))
    const defenseMultiplier = k / (armor + k)
    const offenseMultiplier = 1.65 * clamp(actor[offense] / (115 * levelFactor), .55, 1.7)
    const mitigation = Math.max(value(defender, 'reduce'), zoneValue(defender, 'safeZone'),
      move.kind === 'area' || move.ultimate ? value(defender, 'areaReduce') : 0)
    const defenderUltimate = activeUltimates.get(defender.index)
    const solarCharge = defenderUltimate?.move.type === 'grass' && defenderUltimate.pulse === 0
    const synergyTrue = activeSynergy(actor, 'dark') && type === 'dark' ? .05 : 0
    const trueShare = !move.ultimate && !move.struggle ? Math.min(.1,
      1 - (1 - Math.max(synergyTrue, move.trueDamage ?? 0)) * (1 - (actor.abilities.has('piercing-edge') ? abilityRules.piercingTrueDamage : 0))) : 0
    const defendedRatio = Math.max(.25, defenseMultiplier * (1 - mitigation) * (activeSynergy(defender, 'couples') ? (legacySynergies ? .7 : .85) : 1) * (activeSynergy(defender, 'fighting') ? (legacySynergies ? .8 : .88) : 1) * (auraActive(defender, 'ground') ? (pre10 && !legacyHits && activeSynergy(defender,'dragon') ? .97 : .95) : 1) *
      defensiveMultiplier(defender, move, type, usesPhysical, matchup) * (solarCharge && !move.ultimate ? .7 : 1))
    const statRatio = offenseMultiplier * (defendedRatio * (1 - trueShare) + trueShare) *
      (1 + value(actor, offense)) * stageMultiplier(actor, offense) *
      (usesPhysical && hasStatus(actor, 'burn') && !actor.abilities.has('guts') ? .5 : 1)
    let sleepMultiplier = 1
    if (matchup && move.power && defender.status?.kind === 'sleep' && !move.needsSleep) {
      if (random() < .3) defender.status = null
      else sleepMultiplier += .1
    }
    const statusLands = matchup && canReceiveStatus(defender, move.effect) && canApplyStatus(defender, move.effect) && !(move.effect === 'sleep' && sleepBlocked()) &&
      !defender.types.some(type => immune[move.effect].includes(type)) && random() < statusChance(actor, move)
    const critical = !!(!move.ultimate && !move.struggle && matchup && move.power &&
      ((legacySynergies && activeSynergy(actor, 'tauros')) || random() < (activeSynergy(actor, 'tauros') ? .35 : actor.abilities.has('super-luck') ? .14 : .07) + value(actor, 'critical')))
    if (matchup && type === 'water' && move.power) defender.wetUntil = time + combatBalance.status.wetSeconds
    const thaw = matchup && move.power && type === 'fire' && defender.status?.kind === 'freeze'
    if (thaw) defender.status = null
    const fieldMultiplier = (fieldDamage[field?.kind]?.[type] ?? 1) *
      (thaw ? combatBalance.status.thawDamage : elementalCombo(type, defender))
    const stab = actor.types.includes(type) ? 1.25 : 1
    const stripped = move.moveId === 'thief' && Boolean(defender.heldItem)
    const itemMultiplier = type && heldItems[actor.heldItem]?.[2] === type || actor.heldItem === 'wise-glasses' && !usesPhysical ? 1.1 : 1
    const boost = teamBoosts.get(viewerTeamOf(actor))
    const raidDamage = raidDamageScale(actor)
    const bossArea = stagedRaid && actor.boss && (move.ultimate || move.kind === 'area' || move.kind === 'pierce')
    const hardBoss = stagedRaid && actor === armoredBoss
    const raidStrike = bossArea ? hardBoss ? 1.35 : .45 : 1
    const bossDamage = (actor.raidStats ? actor.damageScale * (actor.enteredEnrage || actor.hp <= actor.maxHp * .2 ? 1.25 : 1) :
      actor.boss ? move.ultimate ? 1.28 : 1.24 : 1) * raidDamage * raidStrike
    const mark = modifier(defender, 'mark')
    const abilityMultiplier = abilityDamage(actor, defender, move, type, usesPhysical, matchup) * bossDamage *
      (1 + Math.max(value(actor, 'outgoing'), value(actor, 'aura')) + (mark && sameSquad(actor, mark.source) ? mark.amount : 0)) *
      (boost?.until > time && boost.source !== actor.index ? 1 + boost.amount : 1) * (auraActive(actor, 'fire') ? (!legacySynergies && activeSynergy(actor, 'dragon') ? (legacyHits ? 1.06 : pre10 ? 1.04 : 1.05) : 1.1) : 1) * (stripped ? 2 : 1) * synergyDamage(actor, type, move)
    const variance = move.power && matchup ? .9 + random() * .2 : 1
    const execution = actor.abilities.has('executioner') && health(defender) < abilityRules.executionerThreshold ?
      abilityRules.executionerDamage : 1
    const criticalDamage = critical ? 1.45 * (actor.abilities.has('sniper') ? abilityRules.sniperDamage : 1) : 1
    const ultimateDamage = Math.min(move.power, 78) * (.65 + actor.level / 100) * statRatio *
      matchup * stab * fieldMultiplier * itemMultiplier * abilityMultiplier * variance * execution
    const overtimeDamage = actor.boss ? raidEnrageDamage() : 1
    const rawDamage = move.ultimate ? Math.min(Math.round(ultimateDamage), Math.floor(defender.maxHp * .6 * overtimeDamage)) :
      move.struggle ? Math.ceil(damageHealth(defender) * .2 * (actor.raidStats ? bossDamage : raidDamage) * fallenAllyMultiplier(actor) * execution *
        (actor.abilities.has('berserker') && actor.hp <= actor.maxHp * abilityRules.berserkerThreshold ? abilityRules.berserkerDamage : 1)) :
      Math.round(move.power * (0.5 + actor.level / 100) * statRatio * reduced * stab *
        sleepMultiplier * fieldMultiplier * criticalDamage * itemMultiplier * abilityMultiplier * variance * execution)
    const minimumDamage = Number(Boolean(move.power && matchup))
    const reducedDamage = Math.max(minimumDamage, actor.heldItem === 'pocket-stomach' ? Math.round(rawDamage * .2) : rawDamage)
    let damage = reducedDamage && defender.boss ? Math.max(1,
      Math.round(defender.raidStats ? reducedDamage * defender.damageReceivedScale : reducedDamage / raidPressure)) : reducedDamage
    if (move.struggle) {
      actor.hp = Math.max(0, actor.hp - Math.ceil(damageHealth(actor) * .1))
      if (!actor.hp) faint(actor)
    }
    if (bossArea && damage) {
      const maxHpFraction = move.ultimate ? (hardBoss ? .22 : .035) : (hardBoss ? .16 : .06)
      damage = Math.min(damage, Math.max(1, Math.round(defender.maxHp * maxHpFraction * overtimeDamage)))
    }
    if (stagedRaid && actor.boss && !bossArea && defender.behaviour === 'defender' && damage) {
      // Budget the whole attack, including its projectiles, against a tank's maximum health.
      damage = Math.min(damage, Math.max(0, Math.floor(defender.maxHp * .85 / (move.maxCount ?? move.count ?? 1))))
    }
    if (damage && !move.struggle && ((defender.id === 778 && !defender.disguiseUsed) ||
        (defender.id === 875 && usesPhysical && !defender.iceFaceUsed))) {
      defender.formShieldHits = (defender.formShieldHits ?? 0) + 1
      if (defender.id === 778) defender.disguiseUsed = defender.formShieldHits >= 5
      else defender.iceFaceUsed = defender.formShieldHits >= 5
      updateForm(defender)
      return
    }
    const screenKind = usesPhysical ? 'physical' : 'special'
    if (move.breakScreens) breakShields(defender)
    for (const shield of [defender.screens?.[screenKind], defender.teamShield]) {
      if (!damage || !(shield?.until > time) || !(shield.hp > 0) ||
          shield.kind && shield.kind !== 'both' && shield.kind !== screenKind) continue
      const shieldMultiplier = actor.abilities.has('shield-breaker') ? abilityRules.shieldBreakerDamage : 1
      const absorbed = Math.min(damage * shieldMultiplier, shield.hp)
      shield.hp -= absorbed
      if (!shield.hp) shield.until = time
      damage = Math.round(damage - absorbed / shieldMultiplier)
      if (!damage) effects.push({ kind: 'hit', type, x: defender.x, target: defender.index, blocked: true, at: time, expires: time + .70 })
      onCombatEvent?.({ kind: 'absorbed', time, source: actor.index, target: defender.index, amount: absorbed })
    }
    let dealt = 0
    if (damage) {
      if (stripped) {
        if (defender.heldItem === 'pocket-stomach') {
          defender.maxHp = defender.hpWithoutPocket
          defender.hp = Math.min(defender.hp, defender.maxHp)
        }
        for (const kind of ['burn', 'poison']) if (statusFor(defender, kind)?.orb) clearStatus(defender, kind)
        defender.heldItem = undefined
      }
      damage = redirectDamage(actor, defender, damage, type)
      damage = preventLethal(defender, damage)
      defender.tookDamage = true
      const inflicted = Math.min(defender.hp, damage)
      dealt = inflicted
      defender.hp = Math.max(0, defender.hp - damage)
      const fraction = inflicted / defender.maxHp
      creditDamage(actor, defender, inflicted, move.name)
      if (inflicted && actor.hp && defender.heldItem==='rocky-helmet' && moveDamageClass(move)==='physical' && !(defender.helmetUntil>time)) {
        defender.helmetUntil=time+1
        dealChip(actor,Math.min(.05,inflicted*(pre10 ? .2 : .1)/actor.maxHp),'rock','Casco Dentado',defender,true)
      }
      if (inflicted > 0 && move.reward && !actor.boss) onMoveReward(actor, move.reward)
      if (defender.raidArmorActive && inflicted > 0 && --defender.raidArmorHitsLeft === 0) {
        defender.raidArmorActive = false
        onCombatEvent?.({ kind: 'raid-armor-break', time, source: actor.index, target: defender.index })
      }
      const hitBonus = move.count ? .5 : 1
      if (!move.ultimate) charge(actor, chargeRules.hit * hitBonus + fraction * chargeRules.hitFraction)
      charge(defender, move.ultimate ? fraction * chargeRules.ultimateReceivedFraction : chargeRules.received * hitBonus + fraction * chargeRules.receivedFraction)
      if (critical && defender.abilities.has('anger-point')) {
        changeStages(defender, { attack: abilityRules.angerPointStages }, 'Anger Point')
      }
      if (actor.hp > 0 && (move.drain || actor.heldItem === 'shell-bell')) {
        restoreHealth(actor, actor, inflicted * ((move.moveId === 'dream' && activeSynergy(actor, 'ghosts') ? 1 : move.drain ?? 0) + (actor.heldItem === 'shell-bell' ? .12 : 0)), move.name)
      }
      const channeling = defender.cast?.move.channel && defender.cast.start + defender.cast.move.channel > time
      const interruptible = !defender.boss && !value(defender, 'brace') && !(defender.impactReady > time)
      if (interruptible && !immobilized(defender) && !channeling && !solarCharge) {
        const push = move.push ?? (move.count ? 95 : move.kind === 'rush' ? 430 : 270)
        defender.knockback = direction * push * (critical ? 1.25 : 1)
      }
      const impactDuration = defender.abilities.has('inner-focus') ? abilityRules.innerFocusDuration : 1
      if (interruptible) {
        defender.hurtUntil = time + (move.count ? .12 : .35) * impactDuration
        defender.impactReady = time + controlRules.impactRecoverySeconds
      }
      if (!defender.hp) {
        faint(defender)
        if (actor.id === 658) {
          actor.ashForm = true
          updateForm(actor)
        }
      }
      if (defender.gulped && actor.hp) {
        defender.gulped = false
        updateForm(defender)
        dealChip(actor, .08, 'flying', 'dreepy', defender)
      }
      if (!defender.hp || interruptible && !channeling) defender.cast = null
      if (interruptible) defender.next = Math.max(defender.next, time + .42 * impactDuration)
      if (defender.hp) updateForm(defender)
      if (move.flinch && !channeling && controlScale(defender, 'flinch') && random() < secondaryChance(actor, move.flinch)) {
        defender.flinchUntil = time + controlDuration(defender, 'flinch', 1.5)
        defender.cast = null
      }
      if (actor.hp && inflicted > 0 && defender.abilities.has('rough-skin') &&
          (move.kind === 'rush' || move.kind === 'maneuver')) {
        reflectContact(defender, actor, inflicted)
      }
    }
    if (move.leech && matchup && defender.hp && !defender.types.includes('grass')) {
      defender.leech = { source: actor.index, next: time + 1, ends: time + combatBalance.status.damageSeconds }
    }
    if (move.ongoing && matchup && defender.hp) {
      defender.ongoing = { source: actor.index, kind: move.ongoing, next: time + 1, ends: time + (actor.heldItem === 'grip-claw' ? 6.1 : 4.1) }
      if (!defender.boss && move.ongoing === 'wrap' && !activeScreen(defender, 'status')) defender.slowUntil = defender.ongoing.ends
    }
    if (!defender.boss && move.slow && matchup && defender.hp && !activeScreen(defender, 'status')) defender.slowUntil = time + 4
    if (!defender.boss && defender.hp && matchup && move.confuse && !defender.confusion && !activeScreen(defender, 'status') &&
        (move.confuseChance === undefined || random() < secondaryChance(actor, move.confuseChance))) {
      defender.confusion = { attempts: 0, ends: time + combatBalance.status.confusionSeconds }
    }
    if (dealt && type === 'electric' && activeSynergy(actor, 'electric')) {
      const struck = new Set([defender])
      let origin = defender
      for (let bounce = 0; bounce < 5; bounce++) {
        const target = actors.filter(candidate => candidate.hp && !struck.has(candidate) && rivals(actor, candidate) &&
          !candidate.types.includes('ground') && effectiveness(actor, candidate, move) && distanceTo(origin, candidate) <= 300)
          .sort((a, b) => distanceTo(origin, a) - distanceTo(origin, b))[0]
        if (!target) break
        struck.add(target)
        dealChip(target, dealt * ((legacySynergies ? .5 : .3) * .9 ** bounce) / target.maxHp, 'electric', 'lightning', actor, true)
        origin = target
      }
    }
    if (dealt && type === 'electric' && field?.kind === 'rain' && !move.ultimate) {
      const struck = new Set([defender.index])
      for (const direction of [-1, 1]) {
        projectiles.push({ actor, move: { type: 'electric', visual: 'lightning' }, groundPulse: true,
          x: defender.x, origin: defender.x, direction, at: time, end: time + arena.width / 720, evaded: struck })
      }
    }
    if (defender.hp && thaw && canReceiveStatus(defender, 'burn') && !immune.burn.some(type => defender.types.includes(type))) {
      applyTimedStatus(defender, 'burn', move.statusDuration ?? 10, actor.index)
    }
    if (defender.hp && statusLands && !thaw) {
      applyTimedStatus(defender, move.effect, move.statusDuration, actor.index)
    }
    effects.push({ kind: 'hit', type, visual: move.visual, moveId: move.moveId, animationProfile: move.animationProfile, style: move.kind,
      x: defender.x, target: defender.index, source: actor.index, direction, damage: dealt,
      critical: Boolean(dealt && critical), superEffective: Boolean(dealt && !move.struggle && matchup > 1),
      bossImpact: Boolean(actor.boss && dealt), at: time, expires: time + (critical || matchup > 1 ? .95 : .74) })
    return true
  }

  function cast(actor, moveId, force = false, tacticalTarget) {
    const species = actor.copiedSpecies ?? actor.id
    const baseMove = moveId === 'solar' && field?.kind === 'sun' ? { ...moves.solar, channel: 0 } :
      species === typedSignatures[moveId] && actor.equipmentForm ? { ...moves[moveId], type: actor.equipmentForm } : moves[moveId]
    if (baseMove?.field && solarSquad()) return false
    if (!baseMove || baseMove.dragonAura && (!actor.types.includes('dragon') || (aura(actor, baseMove.dragonAura)?.ready ?? 0) > time || auraCasting(actor, baseMove.dragonAura)) ||
        moveId === 'stonewall' && (!wallSpecies(actor.id, actor.types) || actor.cooldowns.stonewall > time)) return false
    const reach = moveReach(actor, baseMove)
    const status = !baseMove.ultimate ? moveStatusRule(moveId, baseMove) : {}
    const move = { ...baseMove, ...status, reach, moveId, animationProfile: moveAnimation(moveId, baseMove) }
    const healingCast = move.heal || supportGroup(move) === 'heal'
    if (healingCast) move.healingCast = true
    if ((move.type ?? actor.types[0]) === 'ground') move.earthAbsorbed = new Set()
    if (tacticalBlocked(actor, move, moveId)) return false
    if ((move.teamBarrier && (actor.team == null || screenBusy(actor, move.teamBarrier))) ||
        (move.teamBoost && (actor.team == null || boostBusy(actor)))) return false
    if (over || activeUltimates.has(actor.index) ||
        actor.hp <= 0 || actor.cast || isHurt(actor, time) || immobilized(actor) ||
        actor.exhaustedUntil > time || actor.flinchUntil > time || actor.truantUntil > time ||
        (move.stages && !Object.keys(move.stages).some(key => (actor.stages[key] ?? 0) < stageRules.max)) ||
        (!force && (actor.next > time || actor.cooldowns[moveId] > time)) ||
        (move.ultimate && ((!force && (moveId !== actor.equippedUltimate || actor.ultimateCharge < 100)) ||
          (actor.ultimatePp <= 0 || !actor.boss && actor.level < ultimateLevel))) ||
        (!force && actor.pp[moveId] === 0) || (move.heal && (!raid && !infinitePp && actor.recovered || actor.hp > actor.maxHp * .2))) return false
    const targets = move.tactical ? tacticalTargets(actor, move, tacticalTarget, !force) : undefined
    const target = targets ? targets[0] : move.kind === 'support' ? supportTarget(actor, move, !force) :
      provoker(actor) ?? tacticalTarget ?? closest(actor)
    if (!target && move.kind !== 'guard') return false
    if (target) actor.direction = Math.sign(target.x - actor.x) || actor.direction
    const cue = { kind: 'move-cue', source: actor.index, target: target?.index, x: actor.x, origin: actor.x,
      direction: actor.direction, type: moveElement(move), visual: move.visual, style: move.kind, moveId,
      animationProfile: move.animationProfile, targetX: target?.x,
      status: move.effect, stage: 'windup', at: time, expires: time + .32 }
    effects.push(cue)
    if (move.kind === 'area') effects.push({ kind: 'area-range', x: actor.boss && target ? target.x : actor.x,
      direction: move.forwardArea ? actor.direction : 0, reach, type: move.type, at: time, expires: time + .75 })
    onCombatEvent?.({ kind: 'cast', time, source: actor.index, target: target?.index, move: move.name, moveId })
    if (move.ultimate) {
      if (actor.id === 1024) { actor.usedStellar = true; updateForm(actor) }
      actor.ultimateUses = Math.min(4, actor.ultimateUses + 1)
      if (Number.isFinite(actor.ultimatePp)) actor.ultimatePp--
      actor.ultimateCharge = 0
      actor.motion = 'Special0'
      actor.motionSince = time
      const delay = move.type === 'grass' ? 1.15 : move.type === 'ground' ? 1 : .7
      if (actor.abilities.has('truant')) actor.truantUntil = time + delay + abilityRules.truantRecovery
      activeUltimates.set(actor.index, { actor, move, target, start: time, next: time + delay, pulse: 0,
        targets: new Set(), origin: actor.x, direction: actor.direction })
      return true
    }
    if (!force && Number.isFinite(actor.pp[moveId]) && actor.pp[moveId] > 0) {
      const pressure = !move.tactical && move.kind !== 'support' && !move.teamBarrier && !move.teamBoost &&
        actors.some(enemy => rivals(actor, enemy) && enemy.hp > 0 && enemy.abilities.has('pressure'))
      actor.pp[moveId] = Math.max(0, actor.pp[moveId] - (pressure ? 2 : 1))
    }
    if (move.selfConfuse && !actor.boss) actor.confuseAt = time + move.selfConfuse
    if (actor.confusion && !move.struggle) {
      if (random() < .1 + actor.confusion.attempts * .2) actor.confusion = null
      else {
        actor.confusion.attempts++
        if (random() < combatBalance.status.confusionSelfHit) {
          actor.hp = Math.max(0, actor.hp - Math.ceil(damageHealth(actor) * .08))
          if (!actor.hp) faint(actor)
          if (move.power && actor.abilities.has('truant')) actor.truantUntil = time + abilityRules.truantRecovery
          actor.next = time + .65
          effects.push({ kind: 'hit', type: 'psychic', x: actor.x, target: actor.index, damage: Math.ceil(damageHealth(actor) * .08), at: time, expires: time + .6 })
          return true
        }
      }
    }
    const healFraction = move.heal ?? move.healAlly ?? (move.tactical?.effect === 'heal' ? move.tactical.amount : 0)
    const extraHealCast = healFraction >= .3 && !move.channel ? .4 : 0
    const duration = moveId === 'solar' && field?.kind === 'sun' ? 0 : moveId === 'taunt' ? .3 :
      (move.channel ?? 0) + extraHealCast + (move.kind === 'pierce' ? .85 : move.kind === 'area' ? .75 :
      move.kind === 'maneuver' ? 1.6 : move.kind === 'rush' ? .36 : move.kind === 'target' ? .6 : .42)
    if (['icefall', 'rockfall'].includes(move.animationProfile)) cue.expires = time + duration
    if (actor.id === 681) {
      actor.stanceBlade = move.kind !== 'guard'
      updateForm(actor)
    }
    actor.cast = { move, moveId, target, start: time, resolve: time + duration, origin: actor.x, cue,
      plan: reserveSupport(actor, move, target, targets) }
    actor.repeat = moveId === actor.lastMove ? actor.repeat + 1 : 1
    actor.lastMove = moveId
    if (move.power && !move.ultimate && !move.struggle) actor.lastOffensiveMove = moveId
    actor.motionSince = time
    actor.motion = move.animation ?? (isRanged(move) ? 'Shoot' : move.kind === 'guard' ? 'Idle' :
      ['area', 'target'].includes(move.kind) ? 'Special0' : 'Attack')
    const quickClaw = actor.heldItem === 'quick-claw' && random() < .18
    const speed = stagedStat(actor, 'speed')
    actor.next = time + duration + clamp(1.25 - speed / 175, .45, 1.1) * (quickClaw ? .5 : 1) / weatherSpeed(actor)
    if (move.power && actor.abilities.has('truant')) actor.truantUntil = time + duration + abilityRules.truantRecovery
    const tempo = move.power ? value(actor, 'tempo') : 0
    actor.cooldowns[moveId] = time + duration + moveCooldown(move) * (move.dragonAura ? 1 : recastMultiplier(actor, move, speed) *
      (auraActive(actor, 'flying') ? (!legacySynergies && activeSynergy(actor, 'dragon') ? (legacyHits ? .87 : pre10 ? .92 : .90) : .7) : 1)) * (1 + tempo)
    if (move.kind === 'area') {
      const warning = { kind: 'warning', type: move.type, visual: move.visual,
        x: actor.boss && target && move.visual !== 'raid-geysers' ? target.x : actor.x, reach: move.reach, at: time, expires: time + duration }
      effects.push(warning)
      actor.cast.warning = warning
    }
    if (move.kind === 'pierce') {
      effects.push({ kind: 'charge', visual: move.visual, x: actor.x, at: time, expires: time + duration })
    }
    if (move.channel && !move.healingCast) effects.push({ kind: 'charge', visual: 'channel', type: move.type,
      x: actor.x, at: time, expires: time + move.channel })
    if (!duration) resolve(actor, 0)
    return true
  }

  function resolve(actor, dt) {
    const cast = actor.cast
    const { move, origin } = cast
    if (move.tactical) {
      if (time < cast.resolve) return
      actor.cast = null
      const wishTarget = move.tactical.effect === 'heal' && move.channel && cast.target.hp &&
        sameSquad(actor, cast.target) && distanceTo(actor, cast.target) <= move.reach ? [cast.target] : undefined
      const targets = wishTarget ?? tacticalTargets(actor, move, cast.target, false)
      for (const target of targets) {
        applyTactic(actor, target, move)
        effects.push({ ...cast.cue, x: target.x, target: target.index, origin: actor.x, stage: 'release', at: time, expires: time + .65 })
      }
      return
    }
    if (actor.boss && cast.warning && cast.target?.hp && move.visual !== 'raid-geysers') cast.warning.x = cast.target.x
    if (move.kind === 'support') {
      if (time < cast.resolve) return
      actor.cast = null
      const ally = cast.target
      effects.push({ ...cast.cue, x: ally.x, origin: actor.x, stage: 'release', at: time, expires: time + .54 })
      if (move.reviveAlly && !ally.hp) {
        Object.assign(ally, { hp: Math.max(1, Math.round(ally.maxHp * move.reviveAlly)), faintedAt: undefined,
          cast: null, status: null, ongoing: null, leech: null, knockback: 0, rootedUntil: 0, hurtUntil: 0,
          flinchUntil: 0, exhaustedUntil: 0, dashUntil: 0, ghostUntil: 0, next: time + .7,
          nextRegeneration: time + abilityRules.regenerationInterval })
        effects.push({ kind: 'target', visual: 'heal', x: ally.x, at: time, expires: time + 1 })
      } else if (move.teamCleanse) {
        for (const member of actors) if (member.hp && hasAnyStatus(member) && sameSquad(member, actor)) {
          member.status = null
          member.damageStatuses = {}
          effects.push({ kind: 'target', visual: 'heal', x: member.x, at: time, expires: time + .65 })
        }
      } else if (move.healTeam) {
        for (const member of areaHealingTargets(actor, move)) {
          restoreSupport(actor, member, move.healTeam, move.name, true)
          effects.push({ kind: 'target', visual: 'heal', x: member.x, at: time, expires: time + .65 })
        }
      } else if (ally.hp && move.healAlly && distanceTo(actor, ally) <= move.reach) {
        restoreSupport(actor, ally, move.healAlly, move.name, true)
        effects.push({ kind: 'target', visual: 'heal', x: ally.x, at: time, expires: time + .6 })
      }
      return
    }
    if (move.channel && time < cast.start + move.channel) return
    if (move.kind === 'maneuver') {
      const target = cast.target?.hp > 0 ? cast.target : closest(actor)
      if (target) {
        const direction = Math.sign(target.x - actor.x) || actor.direction
        actor.direction = direction
        if (!value(actor, 'root')) actor.x = bound(actor.x + direction * Math.min(Math.max(0, Math.abs(target.x - actor.x) - 45), 480 * dt), actor)
        if (time >= cast.resolve && Math.abs(target.x - actor.x) <= 108) {
          hit(actor, target, move, direction)
          effects.push({ kind: 'target', visual: move.visual, x: target.x, at: time, expires: time + .55 })
        }
      }
      if (time >= cast.resolve) {
        effects.push({ ...cast.cue, x: target?.x ?? actor.x, target: target?.index, origin: actor.x,
          stage: 'release', at: time, expires: time + .48 })
        actor.cast = null
      }
      return
    }
    if (move.kind === 'rush') {
      const prior = actor.x
      if (actor.boss && cast.target?.hp > 0) actor.direction = Math.sign(cast.target.x - actor.x) || actor.direction
      if (!value(actor, 'root')) actor.x = bound(actor.x + actor.direction * (actor.boss ? 680 : 540) * dt, actor)
      const contact = actors.find(enemy => rivals(actor, enemy) && enemy.hp > 0 &&
        (!stagedRaid || !actor.boss || !cast.target?.hp || cast.target === enemy) &&
        enemy.x >= Math.min(prior, actor.x) - 32 - extraReach(enemy) - extraReach(actor) &&
        enemy.x <= Math.max(prior, actor.x) + 32 + extraReach(enemy) + extraReach(actor))
      if (contact) {
        effects.push({ ...cast.cue, x: contact.x, target: contact.index, origin: actor.x,
          stage: 'release', at: time, expires: time + .52 })
        const rival = contact.cast
        if (!actor.boss && !contact.boss && !move.struggle && !rival?.move.struggle && rival?.move.kind === 'rush' && time >= rival.start + (rival.move.channel ?? 0) &&
            !value(actor, 'brace') && !value(contact, 'brace') &&
            actor.direction !== contact.direction && Math.abs(cast.resolve - rival.resolve) <= .16) {
          const direction = actor.direction
          actor.knockback = -direction * 780
          contact.knockback = direction * 780
          contact.cast = null
          effects.push({ kind: 'clash', x: (actor.x + contact.x) / 2, at: time, expires: time + .42 })
          actor.cast = null
          return
        }
        const landed = hit(actor, contact, move, actor.direction)
        if (landed && move.boxing === 'push' && contact.hp) actor.boxingCombo = { target: contact.index, until: time + 3 }
        if (contact.hp && actor.abilities.has('parental-bond') && !move.struggle) {
          hit(actor, contact, { ...move, power: Math.round(move.power * .3), effect: undefined }, actor.direction)
        }
        actor.cast = null
        return
      }
    }
    if (time < cast.resolve) return
    actor.cast = null
    const point = move.kind === 'target' && cast.target?.hp ? cast.target.x : actor.x
    effects.push({ ...cast.cue, x: point, origin: actor.x, stage: 'release', at: time, expires: time + .5 })
    if (actor.id === 845 && move.type === 'water' && move.power) {
      actor.gulped = true
      updateForm(actor)
    }
    if (cast.moveId === 'relicsong' && actor.id === 648) {
      actor.signatureChanged = !actor.signatureChanged
      updateForm(actor)
    }
    if (move.kind === 'guard') {
      if (move.dragonAura) activateDragonAura(actor, move)
      else if (move.teamBarrier) {
        const until = time + move.duration
        const kind = move.teamBarrier
        for (const ally of squadNear(actor, Infinity)) {
          if (!canReceiveScreen(ally, kind)) continue
          const screens = ally.screens ??= {}
          screens[kind] = kind === 'status' ? { until } : { hp: shieldCapacity(actor, ally, .2), until }
        }
        onCombatEvent?.({ kind: 'screen', time, source: actor.index, move: move.name })
      } else if (move.teamBoost) {
        teamBoosts.set(viewerTeamOf(actor), { until: time + move.duration, amount: move.teamBoost * supportFactor(actor), source: actor.index })
        onCombatEvent?.({ kind: 'boost', time, source: actor.index, move: move.name })
      } else if (move.blink && cast.target && !value(actor, 'root')) {
        const away = -Math.sign(cast.target.x - actor.x) || -actor.direction
        actor.x = bound(actor.x + (Math.abs(bound(actor.x + away * 250, actor) - actor.x) >= 100 ? away : -away) * 250, actor)
        actor.warpAt = time
        effects.push({ kind: 'warp', origin, x: actor.x, at: time, expires: time + .58 })
      } else if (move.field && !field?.forecast) field = { kind: move.field, owner: actor.index, start: time,
        ends: time + (['grass', 'electric'].includes(move.field) ? 10 : 9) +
          (actor.heldItem === { rain: 'damp-rock', sun: 'heat-rock' }[move.field] && actor.heldItem ? 5 : 0) +
          (actor.abilities.has('weathercraft') && ['rain', 'sun', 'hail', 'sandstorm'].includes(move.field) ? 2 : 0),
        next: time + (['hail', 'sandstorm'].includes(move.field) ? 3 : 1) }
      else if (move.stages) {
        changeStages(actor, move.stages, move.name)
        actor.lastSetup = time
      }
      else if (move.boost) {
        actor.boosts[move.boost] = time + 7
        actor.lastSetup = time
      }
      else if (move.heal) {
        restoreSupport(actor, actor, move.heal * (actor.heldItem === 'leftovers' ? 1.25 : 1), move.name, true)
        actor.recovered = true
      }
      else if (move.protect) actor.shield = time + .85
    } else if (move.kind === 'projectile') {
      if (actor.boss && cast.target?.hp > 0) actor.direction = Math.sign(cast.target.x - actor.x) || actor.direction
      if (move.recoil) actor.knockback = -actor.direction * move.recoil
      launch(actor, move, actor.direction, cast.target)
      const bonusHit = !move.count && move.power && actor.abilities.has('parental-bond')
      const baseCount = !legacyHits && move.count ? multiHits(actor,move) : move.maxCount ? actor.abilities.has('ojo-de-loca') ? move.maxCount :
        move.count + Math.floor(random() * (move.maxCount - move.count + 1)) :
        move.count ? move.count * (actor.abilities.has('skill-link') ? 2 : 1) : bonusHit ? 2 : 1
      const count = baseCount * (legacyHits && move.count && actor.heldItem === 'loaded-dice' ? 2 : 1)
      const followUp = bonusHit ? { ...move, power: Math.round(move.power * .3) } : move
      for (let i = 1; i < count; i++) queuedShots.push({ actor, move: followUp, direction: actor.direction,
        target: actor.boss || move.visual === 'dreepy' ? cast.target : undefined, at: time + i * .16 })
    } else if (move.kind === 'pierce') {
      const direction = actor.direction
      actor.knockback = -direction * move.recoil
      actor.exhaustedUntil = time + move.recovery
      actor.dashUntil = 0
      effects.push({ kind: 'pierce', type: move.type, visual: move.visual, x: actor.x, direction, reach: move.reach, at: time, expires: time + .68 })
      const enemies = actors.filter(enemy => rivals(actor, enemy) && enemy.hp > 0 &&
        (enemy.x - actor.x) * direction >= -24 && Math.abs(enemy.x - actor.x) <= move.reach + extraReach(enemy))
      for (const enemy of areaTargets(actor, enemies, actor.x)) hit(actor, enemy, move, direction)
    } else if (move.kind === 'target') {
      const target = cast.target.hp > 0 ? cast.target : actor.boss ? closest(actor) : undefined
      if (target?.hp > 0 && (actor.boss || cast.moveId === 'lightning' && field?.kind === 'rain' || Math.abs(target.x - actor.x) <= move.reach + 40 + extraReach(target))) {
        if (move.hazard) {
          const x = bound(target.x - actor.direction * Math.min(135, Math.abs(target.x - actor.x) * .44))
          placeSpikes(actor, x, move.duration ?? 8, move.hazard === 'web' ? 'web' : move.hazard === 'toxic' ? 'toxic' : 'poison')
          if (move.hazard === 'web') {
            const another = bound(x - actor.direction * 165)
            if (Math.abs(another - x) >= 85) placeSpikes(actor, another, move.duration, 'web')
          }
        } else {
          const canReposition = !(actor.rootedUntil > time) && !value(actor, 'root')
          if ((move.ghostStep || move.boxing === 'chase') && !canReposition) return
          const direction = Math.sign(target.x - actor.x) || actor.direction
          if (move.ghostStep || move.boxing === 'chase') actor.x = bound(target.x - direction * 65, actor)
          if (move.teleportBehind && !(actor.rootedUntil > time) && !value(actor, 'root')) actor.x = bound(target.x + actor.direction * 72, actor)
          effects.push({ kind: 'target', visual: move.visual, type: move.type, origin: actor.x, x: target.x, at: time, expires: time + .52 })
          const landed = hit(actor, target, move, Math.sign(target.x - actor.x) || actor.direction)
          if (move.ghostStep) {
            actor.ghostReturn = { x: origin, ends: time + .6 }
            actor.next = Math.max(actor.next, time + .45)
          }
          if (landed && move.boxing === 'chase' && target.hp) actor.boxingCombo = { target: target.index, until: time + 3, chased: true }
          if (landed && move.boxing === 'comet' && target.hp) {
            const stun = controlDuration(target, 'flinch', 2)
            if (stun) {
              target.flinchUntil = Math.max(target.flinchUntil ?? 0, time + stun)
              target.cast = null
            }
            for (let index = 1, hits = legacyHits ? move.count * (actor.heldItem === 'loaded-dice' ? 2 : 1) : multiHits(actor,move); index < hits; index++) queuedMelee.push({
              actor, target, move, at: time + index * .14, direction
            })
          }
          if (landed && move.displace && target.hp) {
            const seconds = controlDuration(target, 'pull', .4)
            if (seconds) target.x = bound(target.x + actor.direction * move.displace * seconds / .4, target)
          }
          if (move.chain) {
            const nearby = actors.filter(enemy => enemy !== target && enemy.hp && rivals(actor, enemy) && Math.abs(enemy.x - target.x) < 220)
              .sort((a, b) => Math.abs(a.x - target.x) - Math.abs(b.x - target.x))
            for (const enemy of nearby.slice(0, move.chain)) {
              effects.push({ kind: 'target', visual: 'lightning', x: enemy.x, at: time, expires: time + .52 })
              hit(actor, enemy, { ...move, power: Math.round(move.power * .5) }, Math.sign(enemy.x - target.x) || actor.direction)
            }
          }
        }
      }
    } else if (move.visual === 'raid-geysers') {
      const struck = new Set()
      const direction = cast.target?.hp > 0 ? Math.sign(cast.target.x - origin) || actor.direction : actor.direction
      const focus = actor.boss && cast.target?.hp > 0 ? cast.target : null
      for (let index = 0; index < 6; index++) {
        const offset = focus ? (index % 2 ? -1 : 1) * Math.ceil(index / 2) * (move.reach - 75) / 5 :
          direction * index * (move.reach - 75) / 5
        const x = bound((focus?.x ?? origin + direction * 75) + offset)
        if (index && x === geysers.at(-1)?.x) break
        const at = time + (focus ? .20 + index * .12 : .28 + index * .16)
        geysers.push({ actor, move, x, at, struck })
        effects.push({ kind: 'geyser', x, at, expires: at + .55 })
      }
    } else if (move.kind === 'area') {
      const center = actor.boss && cast.target?.hp > 0 ? cast.target.x : origin
      effects.push({ kind: 'area', type: move.type, visual: move.visual, x: center, reach: move.reach, at: time, expires: time + (move.visual === 'quake' ? 1.05 : .45) })
      const enemies = actors.filter(enemy => rivals(actor, enemy) && enemy.hp > 0 &&
        (!move.forwardArea || (enemy.x - center) * actor.direction >= 0) &&
        Math.abs(enemy.x - center) <= move.reach + extraReach(enemy))
      if (move.forwardArea) effects.push({ kind: 'ice-wave', x: center, direction: actor.direction,
        reach: move.reach, at: time, expires: time + .75 })
      for (const enemy of areaTargets(actor, enemies, center)) {
        hit(actor, enemy, move, Math.sign(enemy.x - center) || actor.direction)
      }
    }
  }

  function shieldCapacity(source, target, fraction) {
    const multiplier = source.abilities.has('reinforced-barrier') ? abilityRules.reinforcedBarrierCapacity : 1
    return Math.ceil(target.maxHp * fraction * multiplier * supportFactor(source))
  }

  function restoreSupport(source, target, fraction, move, healingMove = false, periodic = false) {
    const multiplier = healingMove && source.abilities.has('medical-expert') ? abilityRules.medicalExpertHeal : 1
    restoreHealth(source, target, Math.round(target.maxHp * fraction * multiplier * (healingMove ? supportFactor(source) : 1)), move, true, periodic)
  }

  function restoreHealth(source, target, raw, move, share = true, periodic = false) {
    if (!target.hp) return
    const penalty = Math.max(value(target, 'antiHeal'), zoneValue(target, 'antiHealZone'))
    const amount = Math.min(target.maxHp - target.hp, raw * (1 - penalty))
    target.hp += amount
    if (amount > 0) {
      if(source!==target)source.healing=(source.healing??0)+amount
      badges?.event(source,'heal',target)
      onCombatEvent?.({ kind: 'heal', time, source: source.index, target: target.index, amount, move })
      if (amount >= 1) effects.push({ kind: 'heal-feedback', target: target.index, amount, periodic, at: time, expires: time + .9 })
    }
    if (!share || !amount) return
    const linked = actors.find(ally => ally.hp && sameSquad(target, ally) && modifier(ally, 'link')?.source === target)
    if (linked) restoreHealth(target, linked, Math.round(amount * value(linked, 'link')), 'Vínculo Vital', false)
  }

  function advanceZones(dt) {
    for (let index = zones.length - 1; index >= 0; index--) {
      const zone = zones[index]
      if (zone.effect === 'magnetism' && zone.until > time) {
        for (const target of actors) {
          if (!target.hp || target.boss || !rivals(zone.source, target) || activeScreen(target, 'status')) continue
          const gap = zone.x - target.x
          if (Math.abs(gap) > zone.radius || Math.abs(gap) < 25) continue
          target.x = bound(target.x + Math.sign(gap) * Math.min(Math.abs(gap) - 25, 125 * dt), target)
        }
      }
      if (zone.effect === 'healZone' && zone.next <= time && zone.next <= zone.until) {
        zone.next++
        for (const ally of actors) if (ally.hp && sameSquad(ally, zone.source) && distanceTo(ally, zone) <= zone.radius) {
          restoreSupport(zone.source, ally, zone.amount, 'Campo Regenerativo', true, true)
        }
      }
      if (zone.until <= time) zones.splice(index, 1)
    }
    for (let index = walls.length - 1; index >= 0; index--) {
      if (walls[index].until <= time || walls[index].hp <= 0) {
        const [wall] = walls.splice(index, 1)
        wall.source.cooldowns.stonewall = time + 10
      }
    }
  }

  function launch(actor, move, direction, target) {
    const destination = move.moveId === 'magnetism' ? bound(target?.x ?? actor.x + direction * move.reach) : undefined
    projectiles.push({ actor, move, destination, focus: stagedRaid && actor.boss ? target?.index : undefined, x: actor.x, origin: actor.x, direction, at: time, end: time + move.reach / 720, evaded: new Set() })
    effects.push({ kind: 'muzzle', type: move.type, x: actor.x, direction, at: time, expires: time + .16 })
  }

  function placeSpikes(actor, x, seconds, kind = 'poison', allowedTargets) {
    if (hazards.some(trap => trap.owner === actor.index && trap.kind === kind && trap.expires > time && Math.abs(trap.x - x) < 85)) return
    hazards.push({ kind, x, owner: actor.index, expires: time + seconds, affected: new Set(), allowedTargets })
    effects.push({ kind: 'hazard', visual: kind, x, at: time, expires: time + seconds })
  }

  function stepOnSpikes(actor) {
    for (const hazard of hazards) {
      const owner = actors[hazard.owner]
      if (hazard.expires <= time || !rivals(owner, actor) || Math.abs(actor.x - hazard.x) > 85 ||
          (owner.boss && hazard.kind === 'poison' && hazard.affected.size >= bossAreaLimit) ||
          hazard.affected.has(actor.index) || (hazard.allowedTargets && !hazard.allowedTargets.has(actor.index))) continue
      hazard.affected.add(actor.index)
      if (hazard.kind === 'web') {
        const seconds = !actor.types.includes('flying') && !actor.abilities.has('levitate') ? controlDuration(actor, 'root', 2.5) : 0
        if (seconds) {
          actor.rootedUntil = time + seconds
          actor.dashUntil = 0
          actor.cast = null
        }
        continue
      }
      const damage = hazard.kind === 'toxic' ? 0 :
        preventLethal(actor, redirectDamage(owner, actor, Math.min(actor.hp, Math.round(4 * raidDamageScale(owner))), 'poison'))
      actor.hp -= damage
      if (damage) creditDamage(owner, actor, damage, 'Espinas')
      if (!actor.hp) faint(actor)
      if (damage) effects.push({ kind: 'hit', type: 'poison', x: actor.x, target: actor.index, damage, at: time, expires: time + .6 })
      const trap = moveStatusRule('spikes-trap')
      if (actor.hp && canReceiveStatus(actor, trap.effect) && !statusFor(actor, trap.effect)?.severe &&
          !immune[trap.effect].some(type => actor.types.includes(type)) && (hazard.kind === 'toxic' || trap.chance >= 1 || random() < trap.chance)) {
        storeStatus(actor, { source: hazard.owner, kind: trap.effect, severe: true, ends: statusEnd(time, trap.effect, trap.statusDuration), tick: time + 1, severity: 5 })
      }
      if (!actor.hp) break
    }
  }

  function advanceTrash(scene) {
    if (scene.landing) {
      const { target, x } = scene.landing
      if (target.hp > 0) hit(scene.actor, target, { ...scene.move, ...moveStatusRule('ultimate-poison'), push: 340 },
        Math.sign(x - scene.anchor) || scene.direction)
      placeSpikes(scene.actor, x, 6, 'poison', scene.actor.boss ? scene.targets : undefined)
      scene.anchor = x
      scene.landing = null
    }
    if (scene.falling) {
      if (scene.actor.abilities.has('truant')) scene.actor.truantUntil = time + abilityRules.truantRecovery
      activeUltimates.delete(scene.actor.index)
      return
    }
    const from = scene.anchor ?? scene.origin
    const target = scene.actor.boss && scene.targets.size >= bossAreaLimit ? undefined :
      actors.filter(actor => rivals(scene.actor, actor) && actor.hp > 0 && !scene.targets.has(actor.index) &&
    effectiveness(scene.actor, actor, scene.move) > 0)
      .sort((a, b) => Math.abs(a.x - from) - Math.abs(b.x - from))[0]
    const duration = target ? .34 : .42
    const x = target?.x ?? from
    if (target) {
      scene.targets.add(target.index)
      scene.landing = { target, x }
    } else scene.falling = true
    effects.push({ kind: 'ultimate', source: scene.actor.index, type: 'poison', visual: 'trash', x, origin: from, positions: [x],
      falling: scene.falling, pulse: scene.pulse++, at: time, expires: time + duration })
    scene.next = time + duration
  }

  function advanceUltimate(scene) {
    if (scene.pending?.length) {
      scene.pending = scene.pending.filter(({ target, when, power, variant, pushDirection }) => {
        if (when > time) return true
        if (target.hp > 0) hit(scene.actor, target, { ...scene.move, ...variant, power, count: 1 },
          pushDirection ?? (Math.sign(target.x - scene.actor.x) || scene.direction))
        return false
      })
    }
    if (time < scene.next) return
    const { actor, move, origin, direction } = scene
    if (move.visual === 'chaotic-dance') {
      if (!scene.pulse++) {
        for (const target of actors) {
          if (!target.hp || target.boss || target === actor || target.danceReady > time) continue
          target.danceReady = time + 10
          target.danceUntil = time + move.duration
          target.confusion = { attempts: 0, ends: target.danceUntil + 10 }
          effects.push({ kind: 'target', type: 'psychic', visual: 'telekinesis', x: target.x, at: time, expires: time + move.duration })
          onCombatEvent?.({ kind: 'tactic', time, source: actor.index, target: target.index, effect: 'confusion', moveId: 'ultimate-spinda' })
        }
        scene.next = time + move.duration
      } else activeUltimates.delete(actor.index)
      return
    }
    if (move.visual === 'sanctuary') {
      for (const ally of squadNear(actor, Infinity)) ally.sanctuaryUntil = time + move.duration
      effects.push({ kind: 'sanctuary', x: actor.x, at: time, expires: time + move.duration })
      onCombatEvent?.({ kind: 'sanctuary', time, source: actor.index })
      activeUltimates.delete(scene.actor.index)
      return
    }
    if (move.visual === 'trash') {
      advanceTrash(scene)
      return
    }
    if (scene.pulse >= move.pulses) {
      if (move.type === 'normal') actor.exhaustedUntil = time + 3
      if (actor.abilities.has('truant')) actor.truantUntil = time + abilityRules.truantRecovery
      activeUltimates.delete(scene.actor.index)
      return
    }

    const eligible = actors.filter(enemy => rivals(actor, enemy) && enemy.hp > 0 && effectiveness(actor, enemy, move) > 0)
    if (actor.boss && !scene.areaTargets) {
      const inRange = move.visual === 'beam' ? eligible.filter(enemy => (enemy.x - origin) * direction >= -24) : eligible
      scene.areaTargets = new Set(areaTargets(actor, inRange, scene.target?.x ?? origin).map(enemy => enemy.index))
    }
    const enemies = scene.areaTargets ? eligible.filter(enemy => scene.areaTargets.has(enemy.index)) : eligible
    const pulse = scene.pulse++
    const positions = enemies.map(enemy => enemy.x)
    let targets = enemies
    let anchor = origin
    let power = move.power
    let variant = {}
    switch (move.visual) {
      case 'beam':
        targets = enemies.filter(enemy => (enemy.x - origin) * direction >= -24)
        break
      case 'ice':
        variant = moveStatusRule('ultimate-ice')
        break
      case 'thunder':
        if (pulse) power = 24
        variant = moveStatusRule(pulse ? 'ultimate-electric-pulse' : 'ultimate-electric-first')
        break
      case 'vortex':
        variant = moveStatusRule('ultimate-fire')
        break
      case 'waves':
        variant = { push: 880 + pulse * 125 }
        break
      case 'combo':
      case 'orbs':
        targets = enemies.length ? [enemies[pulse % enemies.length]] : []
        anchor = targets[0]?.x ?? origin
        if (move.visual === 'combo' && targets.length) {
          const from = actor.x
          actor.x = bound(anchor - direction * 65, actor)
          if (Math.abs(actor.x - from) > 22) {
            actor.warpAt = time
            effects.push({ kind: 'warp', type: 'fighting', origin: from, x: actor.x, at: time, expires: time + .25 })
          }
        }
        break
      case 'fissure':
        anchor = arena.width / 2
        break
      case 'tornado':
        break
      case 'telekinesis':
      case 'web':
        if (!pulse) targets = []
        break
      case 'nightmare':
        if (!pulse) {
          const rule = moveStatusRule('ultimate-ghost')
          for (const enemy of enemies) {
            if (sleepBlocked()) break
            if (enemy.ghostUntil > time || !usefulStatus(enemy, rule.effect) || (rule.chance < 1 && random() >= rule.chance)) continue
            applyTimedStatus(enemy, rule.effect, rule.statusDuration)
          }
          targets = []
        } else {
          power = 65
          const missing = actor.maxHp - actor.hp
          const recoveryBase = actor.raidStats ? Math.min(missing, damageHealth(actor)) : missing
          restoreHealth(actor, actor, recoveryBase * .1 * enemies.length, move.name)
        }
        break
      case 'meteors':
        power = 17
        break
      case 'mist':
        variant = moveStatusRule('ultimate-fairy')
        break
    }
    const duration = move.visual === 'combo' ? .19 : move.visual === 'nightmare' ? (pulse ? 2 : .7) :
      ['waves', 'vortex', 'tornado', 'girder'].includes(move.visual) ? .62 : .46
    effects.push({ kind: 'ultimate', source: actor.index, visual: move.visual, type: move.type, x: anchor, origin, direction,
      positions, pulse, at: time, expires: time + duration })
    const travel = ['waves', 'vortex', 'comets'].includes(move.visual) || move.visual === 'thunder' && pulse || move.visual === 'meteors'
    if (travel) {
      scene.pending = targets.flatMap(target => {
        if (move.visual === 'comets') return [{ target, when: time + duration * .64, power, variant }]
        if (move.visual === 'meteors') return [
          { target, when: time + duration * .58, power, variant },
          { target, when: time + duration * .79, power: 7, variant }
        ]
        if (move.visual === 'thunder') {
          const branches = enemies.filter(other => other !== target)
          const landing = branches.length ? Math.min(...branches.map(other => Math.abs(other.x - target.x))) : 0
          return branches.length ? [{ target, when: time + duration * Math.max(.12, landing / arena.width),
            power: Math.min(34, power + (branches.length - 1) * 3), variant }] : []
        }
        const distance = direction > 0 ? target.x : arena.width - target.x
        return [{ target, when: time + duration * distance / arena.width, power, variant, pushDirection: direction }]
      })
      targets = []
    }
    for (const target of targets) {
      const landed = hit(actor, target, { ...move, ...variant, power, count: 1 }, Math.sign(target.x - actor.x) || direction)
      if (!landed) continue
      if (move.visual === 'tornado' && pulse === move.pulses - 1) {
        const seconds = controlDuration(target, 'pull', .4)
        if (seconds) target.knockback = (random() - .5) * 1600 * seconds / .4
      }
      if (move.visual === 'telekinesis' && !target.boss && target.hp && !activeScreen(target, 'status')) target.confusion = { attempts: 0 }
      if (move.visual === 'web' && target.hp) target.next = Math.max(target.next, time + .85)
    }
    scene.next = time + duration
  }

  function immobilized(actor) {
    return !actor.boss && (actor.danceUntil > time || actor.rootedUntil > time || actor.status?.kind === 'freeze' || actor.status?.kind === 'sleep')
  }

  function advanceKnockback(actor, dt) {
    if (actor.vinePullUntil && actor.vinePullUntil <= time) {
      actor.knockback = 0
      actor.vinePullUntil = 0
    }
    if (actor.boss || !actor.hp || immobilized(actor) && !actor.vinePullUntil ||
        value(actor, 'brace') || value(actor, 'root') || Math.abs(actor.knockback) <= 3) return
    actor.x = bound(actor.x + actor.knockback * dt, actor)
    actor.knockback *= Math.exp(-8 * dt)
  }

  function raidArmorDamage(target, damage) {
    return target.raidArmorActive && damage > 0 ? Math.max(1, Math.round(damage * .35)) : damage
  }

  function creditDamage(source, target, amount, move) {
    if (amount > 0) onCombatEvent?.({ kind: 'damage', time, source: source?.index ?? null, target: target.index, amount, move })
    if (!source || !rivals(source, target) || amount <= 0) return
    if(badges){badges.event(source,'hit',target);badges.event(target,'hurt',source)}
    if (raid && target.boss && !source.boss) source.raidBossDamage = (source.raidBossDamage ?? 0) + amount
    target.tanking=(target.tanking??0)+amount
    source.damageFraction = (source.damageFraction ?? 0) + amount / target.maxHp
    if (!target.hp) {
      source.knockouts = (source.knockouts ?? 0) + 1
      const stages = {}
      if (source.abilities.has('moxie')) stages.attack = 1
      if (source.abilities.has('beast-boost')) {
        const highest = source.bestBaseStat
        stages[highest] = (stages[highest] ?? 0) + 1
      }
      if (Object.keys(stages).length) changeStages(source, stages, move)
      knockouts.push({ killer: source.index, target: target.index, at: time })
      if (knockouts.length > 3) knockouts.shift()
    }
  }

  function redirectDamage(source, target, damage, type) {
    const guards = actors.filter(ally => ally !== target && ally.hp > 0 && sameSquad(ally, target))
    const share = ally => modifier(ally, 'redirect') && distanceTo(ally, target) <= moves.sharedguard.reach ?
      value(ally, 'redirect') : ally.abilities.has('friend-guard') ? abilityRules.friendGuardShare : 0
    const guard = guards.sort((a, b) => share(b) - share(a))[0]
    const redirected = guard ? Math.round(Math.min(target.hp, damage) * share(guard)) : 0
    const protectedGuard = guard?.abilities.has('natural-protector')
    const guardDamage = protectedGuard ? Math.round(redirected * abilityRules.naturalProtectorDamage) : redirected
    const amount = redirected ? preventLethal(guard, Math.min(guard.hp, guardDamage)) : 0
    const damageLeft = damage - (protectedGuard ? redirected : amount)
    if (!amount) return damageLeft
    guard.hp -= amount
    if (!guard.hp) { faint(guard); guard.cast = null }
    creditDamage(source, guard, amount, value(guard, 'redirect') ? 'Guardia Compartida' : 'Friend Guard')
    effects.push({ kind: 'hit', type, x: guard.x, target: guard.index, damage: amount, at: time, expires: time + .68 })
    return damageLeft
  }

  function preventLethal(target, damage) {
    damage = raidArmorDamage(target, damage)
    if (damage < target.hp) return damage
    if (value(target, 'endure')) {
      delete target.tactics['endure+']
      return Math.max(0, target.hp - 1)
    }
    return damage
  }

  function reflectContact(source, target, inflicted) {
    if (target.sanctuaryUntil > time) return
    const damage = preventLethal(target, Math.min(target.hp, Math.round(inflicted * abilityRules.roughSkinReturn)))
    if (!damage) return
    target.hp -= damage
    if (!target.hp) { faint(target); target.cast = null }
    creditDamage(source, target, damage, 'Cuerpo Espinoso')
    effects.push({ kind: 'hit', type: 'normal', x: target.x, target: target.index, source: source.index,
      damage, at: time, expires: time + .65 })
  }

  function firstAid(previousHp, medics) {
    const assisted = new Set()
    for (const medic of medics) {
      if (!medic.hp || medic.firstAidUsed) continue
      const ally = actors.filter(target => target !== medic && target.hp && sameSquad(medic, target) &&
        !assisted.has(target) && health(target) < abilityRules.firstAidThreshold &&
        previousHp[target.index] >= target.maxHp * abilityRules.firstAidThreshold)
        .sort((a, b) => health(a) - health(b))[0]
      if (!ally) continue
      medic.firstAidUsed = true
      assisted.add(ally)
      restoreSupport(medic, ally, abilityRules.firstAidHeal, 'Primeros Auxilios')
      effects.push({ kind: 'target', visual: 'heal', x: ally.x, at: time, expires: time + .65 })
    }
  }

  function dealChip(actor, fraction, type, visual, source, useMaxHp = false) {
    // Drain heals for actual chip damage, including zero under Sanctuary.
    if (actor.sanctuaryUntil > time) return 0
    if (source && !rivals(source, actor)) return 0
    const hp = useMaxHp ? actor.maxHp : damageHealth(actor)
    const multiplier = source ? fallenAllyMultiplier(source) * raidDamageScale(source) *
      (activeSynergy(source, 'bugs') && ['bug', 'poison'].includes(type) ? 1.05 : 1) : 1
    const raw = Math.min(actor.hp, Math.max(1, Math.round(hp * fraction * multiplier / (!useMaxHp && actor.boss && !actor.raidStats ? raidPressure : 1))))
    const damage = preventLethal(actor, redirectDamage(source, actor, raw, type))
    actor.hp -= damage
    creditDamage(source, actor, damage, visual)
    if (!actor.hp) faint(actor)
    effects.push({ kind: 'hit', type, visual, x: actor.x, target: actor.index, damage, at: time, expires: time + .55 })
    return damage
  }

  function tickStatus(actor) {
    if (actor.confusion?.ends <= time) actor.confusion = null
    const healing = modifier(actor, 'healOverTime')
    if (healing && healing.next <= time) {
      healing.next++
      restoreSupport(healing.source, actor, healing.amount, healing.name, true, true)
    }
    if (actor.abilities.has('regeneration') && time >= (actor.nextRegeneration ?? abilityRules.regenerationInterval)) {
      actor.nextRegeneration = time + abilityRules.regenerationInterval
      restoreSupport(actor, actor, abilityRules.regenerationHeal, 'Regeneración')
    }
    if (actor.abilities.has('team-heart') && time >= (actor.nextRescuePulse ?? 8)) {
      const ally = supportTarget(actor, { reach: Infinity })
      if (ally && ally.hp <= ally.maxHp * .65) {
        actor.nextRescuePulse = time + 8
        restoreSupport(actor, ally, .06, 'Team Heart')
        effects.push({ kind: 'target', visual: 'heal', x: ally.x, at: time, expires: time + .65 })
      }
    }
    if (actor.heldItem === 'leftovers' && time >= (actor.nextLeftovers ?? 5)) {
      actor.nextLeftovers = time + 5
      restoreSupport(actor, actor, .02, 'Restos')
    }
    const orbKind = actor.heldItem === 'toxic-orb' ? 'poison' : actor.heldItem === 'flame-orb' ? 'burn' : null
    if (orbKind && time >= 2 && !immune[orbKind].some(type => actor.types.includes(type))) {
      const current = statusFor(actor, orbKind)
      if (!current?.orb) storeStatus(actor, { kind: orbKind, orb: true, ends: Infinity,
        tick: current?.tick ?? time + 1, severity: current?.severity ?? 0, severe: orbKind === 'poison' })
    }
    const ongoing = actor.ongoing
    if (ongoing?.ends <= time) actor.ongoing = null
    else if (ongoing?.next <= time) {
      ongoing.next += 1
      const saltWeak = ongoing.kind === 'salt' && actor.types.some(type => ['steel', 'water'].includes(type))
      dealChip(actor, saltWeak ? .06 : .03, { salt: 'rock', wrap: 'normal', infestation: 'bug' }[ongoing.kind], ongoing.kind, actors[ongoing.source])
    }
    if (!actor.hp) return
    const leech = actor.leech
    if (leech?.ends <= time) actor.leech = null
    else if (leech?.next <= time) {
      leech.next += 1
      const source = actors[leech.source]
      if (source.hp > 0 && rivals(source, actor)) {
        const drained = dealChip(actor, .035, 'grass', 'leech', source)
        restoreHealth(source, source, drained, 'Drenadoras')
      }
    }
    for (const status of [actor.status, ...Object.values(actor.damageStatuses ?? {})]) {
      if (!status || !actor.hp) continue
      if (status.ends <= time || (status.source !== undefined && !rivals(actors[status.source], actor))) {
        if (actor.status === status) actor.status = null
        else delete actor.damageStatuses[status.kind]
        continue
      }
      if (!damageStatus(status.kind) || status.tick > time) continue
      status.tick += 1
      if (status.kind === 'poison' && actor.abilities.has('poison-heal')) {
        restoreSupport(actor, actor, .04, 'Campo de hierba')
        continue
      }
      const source = actors[status.source]
      const corrosion = status.kind === 'poison' && source?.abilities.has('corrosion') ? abilityRules.corrosionPoisonDamage : 1
      const fraction = status.kind === 'burn' ? .025 : Math.min(.05, (.0125 + .0075 * status.severity) * corrosion)
      dealChip(actor, fraction, status.kind === 'burn' ? 'fire' : 'poison', status.kind, source)
    }
  }

  function tickAroma() {
    const auras = actors.filter(actor => actor.hp > 0 && actor.abilities.has('aroma-fetido'))
    if (!auras.length) return
    for (const target of actors) {
      if (!target.hp || time < (target.nextAromaTick ?? abilityRules.aromaInterval)) continue
      const source = auras.find(actor => actor.hp > 0 && rivals(actor, target) && Math.abs(actor.x - target.x) <= abilityRules.aromaRange)
      if (!source) continue
      target.nextAromaTick = time + abilityRules.aromaInterval
      dealChip(target, abilityRules.aromaDamage, 'poison', 'Aroma Fétido', source, true)
    }
  }

  function walk(actor, direction, dt) {
    if (value(actor, 'root') || actor.rootedUntil > time) return 'Idle'
    if (actor.walkDirection && actor.walkDirection !== direction && actor.walkChanged + .28 > time) return 'Idle'
    const speed = (120 + stagedStat(actor, 'speed') * .65) * weatherSpeed(actor) * (activeSynergy(actor, 'dogs') || activeSynergy(actor, 'flying') ? (legacySynergies ? 2 : 1.35) : 1) * (actor.frostAuraUntil > time ? .5 : 1) * (auraActive(actor, 'flying') ? 1.1 : 1) * (actor.boosts.speed > time ? 1.5 : 1) *
      (hasStatus(actor, 'paralysis') ? .55 : 1) * (actor.slowUntil > time ? .65 : 1) * (1 + value(actor, 'movement'))
    let next = bound(actor.x + direction * speed * dt, actor)
    if (bodyCollision) for (const other of actors) {
      if (actor.boss || other.boss || !rivals(actor, other) || !other.hp || other.dashUntil > time || (other.x - actor.x) * direction < 0) continue
      if (direction > 0) next = Math.min(next, Math.max(actor.x, other.x - bodySpacing(actor, other)))
      else next = Math.max(next, Math.min(actor.x, other.x + bodySpacing(actor, other)))
    }
    if (next === actor.x) return 'Idle'
    actor.x = next
    if (actor.walkDirection !== direction) actor.walkChanged = time
    actor.walkDirection = direction
    actor.direction = direction
    return 'Walk'
  }

  function separateBodies() {
    if (!bodyCollision) return
    const solid = actors.filter(actor => !actor.boss && actor.hp > 0 && !(actor.dashUntil > time)).sort((a, b) => a.x - b.x)
    const anchored = actor => actor.rootedUntil > time || value(actor, 'root') || actor.cast?.move.channel && actor.cast.start + actor.cast.move.channel > time
    for (let i = 1; i < solid.length; i++) {
      const left = solid[i - 1]
      const right = solid[i]
      if (!rivals(left, right)) {
        if (!raid && left.motion === 'Walk' && right.motion === 'Walk' &&
            left.direction === right.direction && !anchored(left) && !anchored(right)) {
          const spacing = Math.max(0, 35 - (right.x - left.x)) * .06
          left.x = bound(left.x - spacing, left)
          right.x = bound(right.x + spacing, right)
        }
        continue
      }
      const gap = bodySpacing(left, right)
      const overlap = gap - (right.x - left.x)
      if (overlap <= 0) continue
      if (!anchored(left)) left.x = bound(left.x - overlap * (anchored(right) ? 1 : .5), left)
      if (!anchored(right)) right.x = bound(Math.max(right.x, left.x + gap), right)
    }
    for (let i = solid.length - 2; i >= 0; i--) {
      const left = solid[i]
      if (rivals(left, solid[i + 1]) && !anchored(left)) left.x = bound(Math.min(left.x, solid[i + 1].x - bodySpacing(left, solid[i + 1])), left)
    }
  }

  function startDash(actor, direction, dodging = false) {
    if (!actor.boss && actor.rootedUntil > time) return 'Idle'
    if (actor.boss) {
      actor.dashReady = time + 3.6
      actor.dashUntil = time + .46
    } else {
      actor.dashCharges = (actor.dashCharges ?? 2) - 1
      actor.dashRechargeAt ??= time + 5
      actor.dashReady = actor.dashCharges ? time + .5 : actor.dashRechargeAt
      actor.dashUntil = time + .33
    }
    actor.dodgeUntil = dodging && !(actor.dodgeReady > time) ? time + .15 : 0
    actor.dashDirection = direction
    actor.direction = direction
    return 'Run'
  }

  function spaceRaidParty(dt) {
    if (!raid || !auto) return
    const party = actors.filter(actor => !actor.boss && actor.hp > 0 && actor.dashUntil <= time)
      .sort((a, b) => a.x - b.x || a.index - b.index)
    for (let i = 1; i < party.length; i++) {
      const left = party[i - 1]
      const right = party[i]
      const overlap = 53 - (right.x - left.x)
      if (overlap <= 0) continue
      const correction = Math.min(overlap / 2, dt * 165)
      if (!left.cast && !(left.rootedUntil > time) && !value(left, 'root')) left.x = bound(left.x - correction, left)
      if (!right.cast && !(right.rootedUntil > time) && !value(right, 'root')) right.x = bound(right.x + correction, right)
    }
  }

  function supportPriority(move, targets) {
    const effect = move.tactical?.effect
    const lowest = Math.min(...targets.map(health))
    const underFire = targets.some(target => danger(target))
    if (move.reviveAlly) return 215
    if (move.healAlly || move.healTeam || effect === 'heal' || effect === 'healOverTime') {
      return 105 + (1 - lowest) * 48 + (underFire ? 15 : 0) +
        Math.min(24, (targets.length - 1) * 12) - ((move.channel || effect === 'healOverTime') && underFire ? 16 : 0)
    }
    if (effect === 'statDrop') {
      const first = targets[0]
      const depth = Math.min(...Object.keys(move.tactical.stages).map(stat => first.stages[stat] ?? 0))
      return (first.boss ? 153 : 118) + Math.max(0, 17 + 3 * depth)
    }
    if (effect === 'grip') return 165
    if (effect === 'root' && targets.some(target => target.gripReady > time)) return 185
    if (effect === 'endure' || effect === 'shield') return 155 + (1 - lowest) * 42
    if (['taunt', 'redirect', 'swap', 'rescue'].includes(effect)) return 165
    if (move.teamCleanse || effect === 'cleanse') return targets.some(ally => timedControl(ally.status?.kind)) ? 198 : 140
    if (['areaReduce', 'safeZone', 'wall'].includes(effect)) return 159
    if (['healZone', 'reduce', 'defenses', 'brace'].includes(effect)) return 142
    if (targets.some(target => target.cast && (effect === 'mute' && canSupport(target.cast.moveId) ||
        effect === 'seal' && target.cast.move.healingCast))) return 183
    if (['breakShield', 'dispel', 'restorePp'].includes(effect)) return 138
    return (move.tactical?.target.startsWith('enem') ? 101 : 107) + Math.min(28, (targets.length - 1) * 14)
  }

  function approachForSupport(actor, move, enemy) {
    if (actor.boss || actor.team == null || value(actor, 'root') || attacksOn(actor).length) return
    if (!['heal', 'shield', 'defenses'].includes(supportGroup(move)) || move.teamBarrier) return
    const expanded = { ...move, reach: move.reach + supportRules.approachMargin }
    const targets = move.tactical ? tacticalTargets(actor, expanded) : move.healTeam ?
      (supportTarget(actor, expanded) ? areaHealingTargets(actor, expanded).filter(ally =>
        health(ally) < supportRules.areaTrigger && !reserved(actor, ally, move)) : []) :
      [supportTarget(actor, expanded)].filter(Boolean)
    const target = targets.filter(ally => ally !== actor && health(ally) < .65 && distanceTo(actor, ally) > move.reach)
      .sort((a, b) => health(a) - health(b))[0]
    if (!target) return
    const direction = Math.sign(target.x - actor.x)
    if (Math.sign(enemy.x - actor.x) === direction && distanceTo(actor, enemy) <= 175) return
    return { direction, target, score: 102 + (1 - health(target)) * 54 + (danger(target) ? 18 : 0) }
  }

  function act(actor, enemy, dt) {
    if (actor.intentIndex !== enemy.index) {
      onCombatEvent?.({ kind: 'target-switch', time, source: actor.index, target: enemy.index,
        previous: actor.intentIndex, taunted: Boolean(provoker(actor)) })
      actor.intentIndex = enemy.index
      actor.intentLock = time + .65
    }
    const distance = Math.max(0, Math.abs(enemy.x - actor.x) - extraReach(enemy))
    const toward = Math.sign(enemy.x - actor.x) || actor.direction
    if (actor.boss) {
      if (stagedRaid && distance > 275 && actor.dashReady <= time) {
        actor.dashTarget = enemy.index
        return startDash(actor, toward)
      }
      if (!stagedRaid && actor.raidStats && time >= (actor.nextReposition ?? 3) && actor.dashReady <= time &&
          actor.next > time + .24 && distance < 470) {
        const from = actor.x
        const floor = actor.margin
        const ceiling = arena.width - floor
        const flank = from < enemy.x ? enemy.x + 260 : enemy.x - 260
        const destination = Math.max(floor, Math.min(ceiling, flank))
        const direction = Math.sign(destination - from) || (from < arena.width / 2 ? 1 : -1)
        actor.nextReposition = time + (actor.enteredEnrage ? 3.4 : 4.8)
        return startDash(actor, direction)
      }
      const rivalsNear = actors.filter(other => other.hp > 0 && rivals(actor, other) && Math.abs(other.x - actor.x) < 205).length
      const edge = Math.min(actor.x - actor.margin, arena.width - actor.margin - actor.x) < 105
      const inward = actor.x < arena.width / 2 ? 1 : -1
      if (edge && rivalsNear >= 3 && time >= (actor.blinkReady ?? 4)) {
        const from = actor.x
        actor.x = bound(actor.x + inward * 550, actor)
        actor.blinkReady = time + 9
        actor.next = Math.max(actor.next, time + .38)
        effects.push({ kind: 'boss-blink', origin: from, x: actor.x, at: time, expires: time + .65 })
        return 'Special0'
      }
      if (edge && rivalsNear >= 2 && actor.next > time && actor.dashReady <= time) {
        return startDash(actor, inward)
      }
    }
    let best
    let bestTarget
    let bestScore = 0
    let rangedScore = 0
    let rangedReach = 0
    let meleeScore = 0
    let rangedReady = 0
    let meleeReady = 0
    let reposition
    const available = actor.kit.filter(id => !tacticalBlocked(actor, moves[id], id) &&
      (moves[id].ultimate ? actor.ultimatePp > 0 &&
        actor.ultimateCharge >= 100 : actor.pp[id] > 0))
    const hasOffense = (infinitePp ? actor.kit : available).some(id => moves[id].power > 0 && !moves[id].ultimate)
    const choices = hasOffense ? available : [...available, 'struggle']
    const mixedAdvance = actor.behaviour === 'mixed' && distance <= 340 &&
      moves[actor.lastOffensiveMove] && roleRanged(moves[actor.lastOffensiveMove]) &&
      choices.some(id => isMelee(moves[id]) && !(actor.cooldowns[id] > time) && effectiveness(actor, enemy, moves[id]) > 0)
    let fallback
    let offensiveApproach
    const canSetup = time - (actor.lastSetup ?? -Infinity) >= 4.5 && actor.hp > actor.maxHp * .46
    const squad = actor.team == null ? [] : actors.filter(ally => ally.hp && sameSquad(actor, ally))
    const threatSoon = squad.some(ally => attacksOn(ally).some(attack => attack.power))
    const bossPressure = enemy.boss && squad.some(ally => enemy.focusIndex === ally.index || Math.abs(ally.x - enemy.x) < 260)
    const incomingClass = !threatSoon && bossPressure ?
      moveDamageClass(moves[enemy.kit.find(id => moves[id].power && !moves[id].ultimate)] ?? { power: 1 }) : undefined
    for (const id of choices) {
      const move = { ...moves[id], ...moveStatusRule(id, moves[id]), moveId: id }
      if (move.visual === 'sanctuary') {
        const endangered = squad.filter(ally => health(ally) < .75 && attacksOn(ally).some(attack => attack.power))
        if (endangered.length && bestScore < 206) { best = id; bestTarget = undefined; bestScore = 206 }
        continue
      }
      const ready = !(actor.cooldowns[id] > time)
      if (move.tactical) {
        if (ready) {
          const ranged = { ...move, reach: moveReach(actor, move) }
          const targets = tacticalTargets(actor, ranged)
          if (targets.length) {
            const gripDistance = distanceTo(actor, targets[0])
            if (move.tactical.effect === 'grip' && gripDistance < ranged.reach - 95 && actor.next <= time) {
              const direction = Math.sign(actor.x - targets[0].x) || -toward
              if ((direction < 0 ? actor.x - actor.margin : arena.width - actor.margin - actor.x) > 110) {
                reposition = { target: targets[0], direction, score: 170 }
                continue
              }
            }
            const priority = supportPriority(move, targets) + (actor.behaviour === 'support' || actor.behaviour === 'defender' ? 20 : 0)
            if (bestScore < priority) { best = id; bestTarget = targets[0]; bestScore = priority }
          } else if (!move.tactical.target.startsWith('enem')) {
            const approach = approachForSupport(actor, ranged, enemy)
            if (approach && (!reposition || approach.score > reposition.score)) reposition = approach
          }
        }
        continue
      }
      if (move.dragonAura) {
        if (ready && canSetup && (aura(actor, move.dragonAura)?.ready ?? 0) <= time && !auraCasting(actor, move.dragonAura) && bestScore < 135) {
          best = id
          bestTarget = undefined
          bestScore = 135
        }
        continue
      }
      if (move.stages) {
        const canRaise = Object.keys(move.stages).some(key => (actor.stages[key] ?? 0) < stageRules.max)
        const improvesOffense = move.stages.attack && attackSoon(actor, 2, 'physical') || move.stages.specialAttack && attackSoon(actor, 2, 'special')
        const defensive = move.stages.defense || move.stages.specialDefense
        if (canRaise && canSetup && !attacksOn(actor).length && distance > 150 && distance < 580 && ready &&
            (improvesOffense || defensive || move.stages.speed && offensive(actor).length) && bestScore < 106) {
          best = id
          bestTarget = undefined
          bestScore = 106
        }
        continue
      }
      if (move.kind === 'support') {
        if (!ready) continue
        const adjusted = { ...move, reach: moveReach(actor, move) }
        const target = supportTarget(actor, adjusted)
        if (target) {
          const targets = move.healTeam ? areaHealingTargets(actor, adjusted) : move.teamCleanse ?
            squad.filter(ally => ally.status && !reserved(actor, ally, move)) : [target]
          const priority = supportPriority(move, targets)
          if (bestScore < priority) { best = id; bestTarget = undefined; bestScore = priority }
        } else {
          const approach = approachForSupport(actor, adjusted, enemy)
          if (approach && (!reposition || approach.score > reposition.score)) reposition = approach
        }
        continue
      }
      if (move.power && !move.ultimate && !fallback && !(actor.cooldowns[id] > time) &&
          distance <= moveReach(actor, move) && effectiveness(actor, enemy, move) > 0 &&
          !enemy.abilities.has(absorbAbility[move.type])) fallback = id
      if (move.kind === 'guard') {
        if (move.teamBarrier) {
          const kind = move.teamBarrier
          const matches = attack => kind === 'status' ? attack.effect || attack.confuse || attack.slow || attack.tactical?.effect === 'root' :
            moveDamageClass(attack) === kind || moveDamageClass(attack) === 'adaptive'
          const needed = squad.some(ally => canReceiveScreen(ally, kind) &&
            (attacksOn(ally).some(matches) || kind !== 'status' && bossPressure && danger(ally) &&
              (incomingClass === kind || incomingClass === 'adaptive')))
          const priority = threatSoon ? 186 : 151
          if (needed && ready && !screenBusy(actor, kind) && bestScore < priority) {
            best = id; bestTarget = undefined; bestScore = priority
          }
          continue
        }
        if (move.teamBoost) {
          if (!boostBusy(actor) && squad.filter(ally => Math.abs(ally.x - enemy.x) < 520).length >= 2 &&
              !(actor.cooldowns[id] > time) && bestScore < 154) { best = id; bestTarget = undefined; bestScore = 154 }
          continue
        }
        const active = move.field ? field?.kind === move.field : move.boost ? actor.boosts[move.boost] > time : actor.shield > time
        const canBlink = actor.kit.some(key => isRanged(moves[key]) && actor.pp[key] > 0 && moves[key].power) &&
          distance < 145 && !(actor.rootedUntil > time) && (toward > 0 ? actor.x - actor.margin : arena.width - actor.margin - actor.x) > 98
        const usefulField = (move.field === 'rain' && health(actor) < .85) ||
          (move.field === 'grass' && squad.some(ally => ally.types.includes('grass') && health(ally) < .75)) ||
          (['sun', 'rain', 'electric', 'grass'].includes(move.field) && (squad.length ? squad : [actor]).some(ally =>
            offensive(ally).some(key => fieldDamage[move.field]?.[moves[key].type] > 1))) ||
          (['sandstorm', 'hail'].includes(move.field) && enemiesNear(actor, 550).filter(rival =>
            !rival.types.some(type => move.field === 'hail' ? type === 'ice' : ['rock', 'ground', 'steel'].includes(type))).length >= 2)
        const score = move.field ? (usefulField ? 64 : 0) :
          move.heal ? (actor.hp <= actor.maxHp * .2 && healingPossible(actor) ? 178 : 0) : move.protect ? (attacksOn(actor).length && !hasShield(actor) ? 134 : 0) :
          move.blink ? (canBlink ? 108 : 0) : move.boost ? (canSetup && !threatSoon && distance > 150 ? 95 : 0) : 23
        if (!active && !(actor.cooldowns[id] > time) && distance < 540 && bestScore < score) {
          best = id
          bestTarget = undefined
          bestScore = score
        }
        continue
      }
      const hasMatchup = target => effectiveness(actor, target, move) > 0 && !target.abilities.has(absorbAbility[move.type])
      const wantsStatus = target => usefulStatus(target, move.effect) && !actors.some(ally => ally !== actor && ally.hp &&
        sameSquad(actor, ally) && ally.cast?.target === target && ally.cast.move.effect === move.effect) &&
        !projectiles.some(shot => sameSquad(actor, shot.actor) && shot.move.effect === move.effect &&
          (target.x - shot.x) * shot.direction > 0 && time + Math.abs(target.x - shot.x) / 720 <= shot.end)
      const alternate = !provoker(actor) && !move.ultimate && !move.struggle &&
        (!hasMatchup(enemy) || !move.power && move.effect && !wantsStatus(enemy)) ?
        closest(actor, target => hasMatchup(target) && (move.power || wantsStatus(target)) &&
          distanceTo(actor, target) <= moveReach(actor, move) + extraReach(target)) : undefined
      const target = alternate ?? enemy
      const targetDistance = alternate ? Math.max(0, distanceTo(actor, target) - extraReach(target)) : distance
      const absorbs = move.power && target.abilities.has(absorbAbility[move.type])
      const matchup = move.ultimate || move.struggle ? 1 : absorbs ? 0 : effectiveness(actor, target, move)
      const category = moveDamageClass(move)
      const statBias = category === 'physical' ? stagedStat(actor, 'attack') / (stagedStat(actor, 'specialAttack') || 1) :
        category === 'special' ? stagedStat(actor, 'specialAttack') / (stagedStat(actor, 'attack') || 1) : 1
      if (move.needsSleep && target.status?.kind !== 'sleep') continue
      const statusUseful = wantsStatus(target)
      const fatigue = actor.lastMove === id ? Math.max(.66, 1 - ((actor.repeat ?? 1) - 1) * .12) : 1
      const setupWet = move.type === 'water' && move.power && !wet(target) &&
        squad.some(ally => offensive(ally).some(key => moves[key].type === 'electric'))
      const score = move.ultimate ? 125 : move.struggle ? 65 : id === 'magnetism' ?
        (zones.some(zone => zone.effect === 'magnetism' && zone.source === actor) ? -100 : 95) : move.hazard ?
        ((move.hazard !== 'web' && (enemy.status || immune.poison.some(type => enemy.types.includes(type)))) ? 10 :
          hazards.some(trap => trap.owner === actor.index && !trap.affected.has(enemy.index) && Math.abs(trap.x - enemy.x) < 160) ? 12 :
          actor.id === 213 || actor.types.includes('poison') ? 88 : 70) :
        (move.power * (move.count ?? 1) * elementalCombo(move.type, target) +
        (move.confuse && !target.confusion ? 88 * (move.confuseChance ?? 1) : 0) + (setupWet ? 12 : 0) + (move.leech && !enemy.leech && !enemy.types.includes('grass') ? 44 : 0) +
        (move.slow && !(enemy.slowUntil > time) ? 24 : 0) +
        (statusUseful ? (move.power ? 48 : 128) * statusChance(actor, move) : 0)) * matchup * fatigue * clamp(statBias, .85, 1.15)
      if (isRanged(move) && score > rangedScore) {
        rangedScore = score
        rangedReach = moveReach(actor, move)
      }
      if (isMelee(move)) meleeScore = Math.max(meleeScore, score)
      if (!(actor.cooldowns[id] > time)) {
        if (isMelee(move)) meleeReady = Math.max(meleeReady, score)
        if (isRanged(move)) rangedReady = Math.max(rangedReady, score)
      }
      const areaBonus = move.kind === 'area' && move.power && !move.ultimate ?
        Math.max(0, Math.min(2, enemiesNear(actor, moveReach(actor, move)).filter(hasMatchup).length - 1)) * 13 : 0
      const gripFollow = actor.gripTarget === target.index && actor.gripFollowUntil > time
      const singleTargetBonus = stagedRaid && actor.boss && move.power && !move.ultimate && !['area', 'pierce'].includes(move.kind) ? 25 : 0
      const boxing = actor.boxingCombo?.target === target.index && actor.boxingCombo.until > time
      const comboScore = boxing && (move.boxing === 'chase' && !actor.boxingCombo.chased ||
        move.boxing === 'comet' && actor.boxingCombo.chased) ? 100 : 0
      const roleBonus = singleTargetBonus + comboScore + (gripFollow && isMelee(move) ? 95 : 0) + (mixedAdvance && isMelee(move) ? 32 : 0) + (move.breakScreens && hasShield(target) ? 45 : 0)
      if ((actor.boss || actor.behaviour === 'support') && ready && move.power && !move.ultimate && !move.struggle && matchup > 0 &&
          target === enemy && targetDistance > moveReach(actor, move) &&
          (actor.boss || targetDistance - moveReach(actor, move) <= supportRules.attackSortie) &&
          (!offensiveApproach || score > offensiveApproach.score)) offensiveApproach = { score }
      if (!(mixedAdvance && roleRanged(move) && !move.ultimate) &&
          targetDistance <= moveReach(actor, move) && ready && score + areaBonus + roleBonus > bestScore) {
        best = id
        bestTarget = alternate
        bestScore = score + areaBonus + roleBonus
      }
    }
    const pureRange = rangedScore > 0 && !meleeScore
    const rangedRole = actor.behaviour === 'ranged' || actor.behaviour === 'support'
    const meleeRole = actor.behaviour === 'melee' || actor.behaviour === 'defender'
    const prefersRange = pureRange || (rangedRole && rangedScore > 0) ||
      (actor.behaviour === 'mixed' ? !mixedAdvance && Boolean(rangedReady || !meleeReady && rangedScore) :
      !meleeRole && rangedScore > 0 && rangedScore >= meleeScore * (distance < 135 ? 1.25 : .85) &&
      (rangedReady > 0 || !meleeReady || distance > 250))
    const threat = distance < 195 && (enemy.cast?.move.kind === 'rush' ||
      (enemy.motion === 'Walk' || enemy.motion === 'Run') && !value(enemy, 'root') &&
      enemy.direction === -toward && offensive(enemy).some(id => moves[id].kind === 'rush'))
    const cover = !actor.boss && walls.find(wall => wall.hp > 0 && wall.until > time &&
      sameSquad(actor, wall.source) && (wall.x - enemy.x) * toward < 0 &&
      Math.abs(wall.x - actor.x) <= 260)
    const incoming = !(actor.dodgeReady > time) && projectiles.find(shot => rivals(shot.actor, actor) &&
      !(cover && wallBetween(cover, shot, actor)) &&
      (actor.x - shot.x) * shot.direction > 0 && (actor.x - shot.x) * shot.direction < 115)
    const castArea = enemy.cast?.move.kind === 'area' && distance < enemy.cast.move.reach &&
      distance + 185 > enemy.cast.move.reach
    const enemyRanged = enemy.kit.some(id => isRanged(moves[id]))
    const closeGap = !prefersRange && (mixedAdvance || meleeReady > rangedReady * .9) &&
      distance > 130 && distance < 345 && (actor.behaviour === 'mixed' || meleeRole || enemyRanged || enemy.motion === 'Walk')
    const dashDirection = incoming ? (prefersRange ? incoming.direction : -incoming.direction) :
      castArea || (prefersRange && distance < 150 && (threat || !enemyRanged)) ? -toward :
      closeGap || actor.boss && distance > 180 && distance < 580 ? toward : 0
    const dashSpace = dashDirection < 0 ? actor.x - actor.margin : arena.width - actor.margin - actor.x
    const tacticalReady = best && actor.next <= time && (moves[best].blink || bestScore >= 145 &&
      (moves[best].kind === 'support' || moves[best].tactical || moves[best].teamBarrier))
    if (!tacticalReady && !value(actor, 'root') && dashDirection && (!actor.boss || !best || actor.next > time) && dashSpace > 85 && actor.dashReady <= time &&
        !hasStatus(actor, 'paralysis') && (actor.boss || incoming || castArea || threat || !best || actor.next > time)) {
      return startDash(actor, dashDirection, Boolean(incoming))
    }
    if (reposition && !tacticalReady && reposition.score > bestScore + 10) {
      if (actor.supportIntent !== reposition.target.index) onCombatEvent?.({ kind: 'support-position', time,
        source: actor.index, target: reposition.target.index })
      actor.supportIntent = reposition.target.index
      return walk(actor, reposition.direction, dt)
    }
    actor.supportIntent = undefined
    if (actor.behaviour === 'defender' && !tacticalReady && !best && squad.some(ally =>
      ally !== actor && (ally.behaviour === 'support' || ally.behaviour === 'ranged') &&
      distanceTo(ally, enemy) < distance && distanceTo(ally, actor) < 400)) return walk(actor, toward, dt)
    if (cover && !tacticalReady && !provoker(actor) && (rangedRole || prefersRange) &&
        offensive(enemy).some(id => moves[id].kind === 'projectile')) {
      const cross = (actor.x - cover.x) * toward
      const retreat = cross > -25 || distance < 150 && cross > -120
      if (retreat && (toward > 0 ? actor.x > actor.margin + 4 : actor.x < arena.width - actor.margin - 4)) {
        if (cross > -25 && !cover.covered.has(actor.index)) {
          cover.covered.add(actor.index)
          onCombatEvent?.({ kind: 'wall-cover', time, source: actor.index, wall: cover.x })
        }
        return walk(actor, -toward, dt)
      }
      if (!best && distance < Math.max(rangedReach, 360) && distance >= 150) return 'Idle'
    }
    const kite = actor.behaviour === 'support' ? Math.min(Math.max(300, rangedReach * .7), 340) :
      rangedRole || actor.behaviour === 'mixed' ? rangedReach * .8 : clamp(rangedReach * .55, rangeRules.kiteMin, rangeRules.kiteMax)
    if (actor.behaviour === 'support' && actor.supportRetreat && !tacticalReady && distance < kite) {
      const away = -toward
      const space = away < 0 ? actor.x - actor.margin : arena.width - actor.margin - actor.x
      if (space > 4) return walk(actor, away, dt)
    }
    actor.supportRetreat = false
    if (!actor.boss && prefersRange && distance < kite && actor.next > time && (rangedRole || actor.next - time < rangeRules.kiteWindow)) {
      const away = -toward
      const space = away < 0 ? actor.x - actor.margin : arena.width - actor.margin - actor.x
      if (space > 4) return walk(actor, away, dt)
    }
    if (best && actor.next <= time) {
      if (hasStatus(actor, 'paralysis') && random() < .25) actor.next = time + .55
      else if (cast(actor, best, false, bestTarget)) {
        if (actor.behaviour === 'support') actor.supportRetreat = true
        return actor.motion
      }
    }
    const blocker = bodyCollision && !raid && actor.team != null && !actor.boss && !rangedRole && !provoker(actor) && distance > 100 &&
      enemiesNear(actor, 115).some(other => other !== enemy && (other.x - actor.x) * toward > 0 &&
        distanceTo(actor, other) < distance)
    if (blocker && !best && !tacticalReady && actor.dashReady <= time && !value(actor, 'root') &&
        distance < 430 && offensive(actor).some(id => isMelee(moves[id]))) return startDash(actor, toward)
    if (!best && fallback && actor.next <= time && cast(actor, fallback)) return actor.motion
    if (!best && actor.gripTarget === enemy.index && actor.gripFollowUntil > time && distance > 106) return walk(actor, toward, dt)
    if (!best && offensiveApproach && actor.next <= time) return walk(actor, toward, dt)
    if (distance > (actor.boss ? 180 : prefersRange ? Math.max(kite + 55, rangedReach * .85) : rangeRules.meleeChase + 22)) return walk(actor, toward, dt)
    return 'Idle'
  }

  return {
    actors, projectiles, effects, knockouts,
    synergyIcons: actor => [...(actor.synergies ?? [])].map(key => synergyIcons[key]),
    activeDragonAuras: actor => ['fire', 'water', 'ground', 'flying'].filter(type => auraActive(actor, type)),
    get megaIntro() {
      const current = megaQueue[introIndex]
      return current && { index: current.index, elapsed: introElapsed, reveal: introReveal, duration: introDuration }
    },
    aromaRange: actor => actor.abilities.has('aroma-fetido') ? abilityRules.aromaRange : 0,
    hasTeamBoost: actor => teamBoosts.get(viewerTeamOf(actor))?.until > time ||
      Object.entries(actor.tactics ?? {}).some(([key, buff]) => key.endsWith('+') && !buff.harmful && buff.until > time),
    hasTacticalDebuff: actor => Object.values(actor.tactics ?? {}).some(effect => effect.harmful && effect.until > time),
    get time() { return time },
    hasHealingAura(actor) { return Boolean(modifier(actor, 'healOverTime')) || zoneValue(actor, 'healZone') > 0 },
    raid,
    get remaining() { return Math.max(0, roundEnd - time) },
    get raidEnrageSeconds() { return raidEnrageSeconds() },
    get raidEnragePercent() { return raidEnragePercent() },
    get winner() { return winner },
    get over() { return over },
    get suddenDeath() { return suddenDeath },
    get field() { return field ? { kind: field.kind, start: field.start, ends: field.ends } : null },
    get ultimate() { return ultimateView(activeUltimates.values().next().value) },
    get ultimates() { return Array.from(activeUltimates.values(), ultimateView) },
    ultimateFor(actor) { return ultimateView(activeUltimates.get(actor.index)) },
    manual(index, moveId) {
      return actors[index] && introIndex >= megaQueue.length ? cast(actors[index], moveId, !auto) : false
    },
    step(dt) {
      if (over) return
      if (introIndex < megaQueue.length) {
        advanceMegaIntro(dt)
        return
      }
      const medics = actors.filter(actor => actor.hp && !actor.firstAidUsed && actor.abilities.has('first-aid'))
      const previousHp = medics.length ? actors.map(actor => actor.hp) : null
      time += dt
      badges?.step(time,field)
      if(forecasters.length)updateForecast()
      const solar = solarSquad()
      if (!solar && field?.synergySun) field = null
      if (solar && !field?.forecast && !field?.synergySun) {
        field = { kind: 'sun', owner: solar.index, start: time, ends: Infinity, next: time + 1, synergySun: true }
        for (const target of actors) if (target.hp && rivals(solar, target) && canReceiveStatus(target, 'burn') && !target.types.includes('fire')) {
          applyTimedStatus(target, 'burn', -1, solar.index)
        }
      }
      for (const actor of actors) if (actor.hp) {
        const periodic = (key, period) => activeSynergy(actor, key) && Math.floor(time / period) > Math.floor((time - dt) / period)
        const recovery = .03 * (Number(periodic('garden', 5)) + Number(periodic('water', 3)) * (legacyHits ? 1 : 2/3) +
          Number(periodic('nurses', 3)) * (legacyHits ? 1 : .5) + Number(periodic('dragon', 3)) * (legacySynergies ? 1 : legacyHits ? .5 : 1/3))
        if (recovery) restoreSupport(actor, actor, recovery, '', false, true)
        if (actors.some(ice => ice.hp && activeSynergy(ice, 'ice') && rivals(ice, actor) && distanceTo(ice, actor) <= 125)) {
          actor.frostAuraUntil = time + 3
        }
      }
      tickField()
      for (const [team, fields] of dragonFields) {
        const water = fields.get('water')
        if (water?.until > time && water.next <= time) {
          water.next += 3
          for (const ally of actors) if (ally.hp && viewerTeamOf(ally) === team) {
            restoreSupport(ally, ally, .03, 'Aura Dragón de Agua', false, true)
          }
        }
      }
      tickAroma()
      for (let i = effects.length - 1; i >= 0; i--) if (effects[i].expires <= time) effects.splice(i, 1)
      for (const scene of activeUltimates.values()) {
        if (scene.actor.hp) advanceUltimate(scene)
        else activeUltimates.delete(scene.actor.index)
      }
      for (const actor of actors) {
        if (actor.hp <= 0) continue
        if (actor.raidStats && !actor.enteredEnrage && actor.hp <= actor.maxHp * .2) {
          actor.enteredEnrage = true
          onCombatEvent?.({ kind: 'enrage', time, source: actor.index, remainingHp: actor.hp })
          effects.push({ kind: 'target', visual: 'rage', x: actor.x, at: time, expires: time + .8 })
        }
        if (auto) charge(actor, dt * chargeRules.perSecond)
        if (actor.confuseAt !== undefined && time >= actor.confuseAt) {
          actor.confuseAt = undefined
          if (!activeScreen(actor, 'status')) actor.confusion = { attempts: 0 }
        }
        tickStatus(actor)
        useBerry(actor)
        if (!actor.hp) continue
        if (actor.id === 875 && field?.kind === 'hail' && actor.lastIceField !== field) {
          actor.lastIceField = field
          actor.iceFaceUsed = false
          actor.formShieldHits = 0
        }
        updateForm(actor)
        const locked = immobilized(actor)
        advanceKnockback(actor, dt)
        if (actor.ghostReturn) {
          const gap = actor.ghostReturn.x - actor.x
          if (!locked && !value(actor, 'root') && actor.ghostReturn.ends > time && Math.abs(gap) > 8) {
            actor.direction = Math.sign(gap)
            actor.x = bound(actor.x + actor.direction * Math.min(Math.abs(gap), dt * 940), actor)
            actor.motion = 'Run'
            continue
          }
          actor.ghostReturn = undefined
        }
        if (activeUltimates.has(actor.index)) continue
        if (actor.cast) {
          if (!(actor.danceUntil > time)) resolve(actor, dt)
          continue
        }
        const exhausted = actor.exhaustedUntil > time
        const enemy = auto && !locked && !exhausted && !(actor.flinchUntil > time) && closest(actor)
        if (!actor.boss && actor.dashRechargeAt <= time) {
          actor.dashCharges = Math.min(2, (actor.dashCharges ?? 2) + 1)
          actor.dashRechargeAt = actor.dashCharges < 2 ? actor.dashRechargeAt + 5 : undefined
        }
        const dashing = enemy && !value(actor, 'root') && !isHurt(actor, time) && actor.dashUntil > time
        if (dashing) {
          const landingTarget = actors[actor.dashTarget]
          const step = (actor.boss ? 1210 : 1040) * dt
          const distance = landingTarget?.hp > 0 ?
            Math.max(0, (landingTarget.x - actor.x) * actor.dashDirection - 95) : Infinity
          actor.x = bound(actor.x + actor.dashDirection * Math.min(step, distance), actor)
          if (distance <= step) actor.dashUntil = time
        } else actor.dashTarget = undefined
        const motion = dashing ? 'Run' : exhausted || locked && actor.status?.kind === 'sleep' ? 'Sleep' :
          enemy && !isHurt(actor, time) ? act(actor, enemy, dt) : 'Idle'
        if (motion !== actor.motion) {
          actor.motion = motion
          actor.motionSince = time
        }
      }
      separateBodies()
      spaceRaidParty(dt)
      for (let index = geysers.length - 1; index >= 0; index--) {
        const wave = geysers[index]
        if (wave.at > time) continue
        if (wave.actor.hp) for (const target of actors) {
          if (wave.actor.boss && wave.struck.size >= bossAreaLimit) break
          if (!target.hp || !rivals(wave.actor, target) || !wave.actor.boss && target.dashUntil > time || wave.struck.has(target.index) || Math.abs(target.x - wave.x) > 76) continue
          wave.struck.add(target.index)
          hit(wave.actor, target, wave.move, Math.sign(target.x - wave.x) || wave.actor.direction)
        }
        geysers.splice(index, 1)
      }
      advanceZones(dt)
      if (hazards.length) for (const actor of actors) if (actor.hp > 0) stepOnSpikes(actor)
      for (let i = hazards.length - 1; i >= 0; i--) if (hazards[i].expires <= time) hazards.splice(i, 1)
      for (let i = queuedShots.length - 1; i >= 0; i--) {
        const shot = queuedShots[i]
        if (shot.at > time) continue
        if (shot.actor.hp > 0) {
          const direction = shot.target?.hp > 0 ? Math.sign(shot.target.x - shot.actor.x) || shot.direction : shot.direction
          launch(shot.actor, shot.move, direction, shot.target)
        }
        queuedShots.splice(i, 1)
      }
      for (let index = queuedMelee.length - 1; index >= 0; index--) {
        const strike = queuedMelee[index]
        if (strike.at > time) continue
        queuedMelee.splice(index, 1)
        if (!strike.actor.hp || !strike.target.hp || immobilized(strike.actor) || distanceTo(strike.actor, strike.target) > 165) continue
        hit(strike.actor, strike.target, strike.move, strike.direction)
      }
      const destroyed = new Set()
      for (let i = 0; i < projectiles.length; i++) {
        for (let j = i + 1; j < projectiles.length; j++) {
          const a = projectiles[i], b = projectiles[j]
          if (a.groundPulse || b.groundPulse || destroyed.has(a) || destroyed.has(b) || a.direction === b.direction || !rivals(a.actor, b.actor)) continue
          const gap = (b.x - a.x) * a.direction
          if (gap < 0 || gap > 1440 * dt || !a.move.type || !b.move.type) continue
          const left = typeChart[a.move.type + ':' + b.move.type] ?? 1
          const right = typeChart[b.move.type + ':' + a.move.type] ?? 1
          if (left === right) continue
          destroyed.add(left > right ? b : a)
          effects.push({ kind: 'clash', x: (a.x + b.x) / 2, at: time, expires: time + .3 })
        }
      }
      for (let i = projectiles.length - 1; i >= 0; i--) {
        const shot = projectiles[i]
        if (destroyed.has(shot)) {
          onCombatEvent?.({ kind: 'miss', reason: 'clash', time, source: shot.actor.index, move: shot.move.name })
          projectiles.splice(i, 1)
          continue
        }
        const prior = shot.x
        shot.x += shot.direction * 720 * dt
        if (shot.groundPulse) {
          const low = Math.min(prior, shot.x) - 10
          const high = Math.max(prior, shot.x) + 10
          for (const target of actors) if (target.hp && rivals(shot.actor, target) && !shot.evaded.has(target.index) &&
              !target.types.some(type => type === 'ground' || type === 'flying') && target.x >= low && target.x <= high) {
            shot.evaded.add(target.index)
            dealChip(target, .005, 'electric', 'lightning', shot.actor, true)
          }
          if (shot.x < 0 || shot.x > arena.width || time >= shot.end) projectiles.splice(i, 1)
          continue
        }
        const arrived = shot.destination !== undefined && (shot.destination - shot.x) * shot.direction <= 0
        const projectileEnd = arrived ? shot.destination : shot.x
        const barrier = walls.filter(wall => wall.hp > 0 && rivals(shot.actor, wall.source) &&
          (wall.x - prior) * shot.direction >= 0 && (wall.x - projectileEnd) * shot.direction <= 0)
          .sort((a, b) => Math.abs(a.x - prior) - Math.abs(b.x - prior))[0]
        if (shot.destination !== undefined) {
          if (!barrier && (arrived || time >= shot.end)) {
            const x = shot.destination
            zones.push({ source: shot.actor, x, radius: 290, effect: 'magnetism', until: time + shot.move.duration })
            effects.push({ kind: 'target', type: 'electric', visual: 'psychic', x, at: time, expires: time + shot.move.duration })
            onCombatEvent?.({ kind: 'tactic', time, source: shot.actor.index, moveId: 'magnetism', effect: 'pullZone' })
            projectiles.splice(i, 1)
          }
          if (!barrier) continue
        }
        const left = Math.min(prior, shot.x) - 25
        const right = Math.max(prior, shot.x) + 25
        const contacts = shot.destination !== undefined ? [] : (raidRivals?.[shot.actor.index] ?? actors).filter(actor => actor.hp && rivals(shot.actor, actor) && !shot.evaded.has(actor.index) &&
          (shot.focus === undefined || !actors[shot.focus]?.hp || actor.index === shot.focus) &&
          actor.x >= left - extraReach(actor) && actor.x <= right + extraReach(actor))
          .sort((a, b) => Math.abs(a.x - prior) - Math.abs(b.x - prior))
        let enemy
        for (const target of contacts) {
          if (barrier && (target.x - barrier.x) * shot.direction >= 0) break
          if (!(target.dodgeUntil > time) || !effectiveness(shot.actor, target, shot.move)) {
            if (shot.move.projectilePiercing) {
              shot.evaded.add(target.index)
              hit(shot.actor, target, shot.move, shot.direction)
              shot.hit = true
              continue
            }
            enemy = target
            break
          }
          shot.evaded.add(target.index)
          target.dodgeUntil = 0
          target.dodgeReady = time + 8
          confirmDodge(shot.actor, target, shot.move, 'dash')
        }
        if (!enemy && barrier) {
          barrier.hp -= Math.max(1, shot.move.power)
          if (barrier.hp <= 0) barrier.cue.expires = time
          effects.push({ kind: 'clash', x: barrier.x, at: time, expires: time + .35 })
          onCombatEvent?.({ kind: 'miss', reason: 'barrier', time, source: shot.actor.index, move: shot.move.name })
          projectiles.splice(i, 1)
          continue
        }
        if (enemy) hit(shot.actor, enemy, shot.move, shot.direction)
        if (enemy || time >= shot.end || shot.x < 0 || shot.x > arena.width) {
          if (!enemy && !shot.hit) onCombatEvent?.({ kind: 'miss', reason: shot.evaded.size ? 'dodge' : 'range', time, source: shot.actor.index, move: shot.move.name })
          projectiles.splice(i, 1)
        }
      }
      if (previousHp) firstAid(previousHp, medics)
      while (time >= nextDuelBurn && actors.some(actor => actor.hp > 0)) {
        const fraction = (1 + Math.floor((nextDuelBurn - duelBurnAfter) / 3)) / 100
        nextDuelBurn++
        for (const actor of actors) if (actor.hp > 0) {
          const damage = Math.min(actor.hp, actor.maxHp * fraction)
          actor.hp -= damage
          if (!actor.hp) faint(actor)
          effects.push({ kind: 'hit', type: 'fire', visual: 'burn', x: actor.x, target: actor.index, damage: Math.round(damage), at: time, expires: time + .55 })
        }
      }
      const alive = actors.filter(actor => actor.hp > 0)
      const timedOut = auto && !raidOvertime && time >= roundEnd
      if (teams) {
        const survivors = new Set(alive.map(teamOf))
        const boss = raid && actors.find(actor => actor.boss)
        if (survivors.size <= 1 || timedOut) {
          over = true
          if (boss) winner = boss.hp > 0 ? boss : alive[0] ?? null
          else if (survivors.size === 1) winner = alive[0]
          else {
            const scores = [...survivors].map(team => [team, actors.filter(actor => teamOf(actor) === team)
              .reduce((sum, actor) => sum + actor.hp / actor.maxHp, 0)]).sort((a, b) => b[1] - a[1])
            if (scores[0]?.[1] > (scores[1]?.[1] ?? 0)) winner = alive.find(actor => teamOf(actor) === scores[0][0])
          }
        }
        return
      }
      const ranked = timedOut ? [...alive].sort((a, b) => b.hp / b.maxHp - a.hp / a.maxHp) : alive
      const tied = timedOut ? ranked.filter(actor => Math.abs(actor.hp / actor.maxHp - ranked[0].hp / ranked[0].maxHp) < 1e-7) : []
      if (auto && !suddenDeath && (tied.length > 1 || alive.length === 0)) {
        suddenDeath = true
        if (Number.isFinite(duration)) roundEnd = time + 25
        const finalists = alive.length ? tied : actors.filter(actor => actor.faintedAt === time)
        for (const actor of alive) if (!finalists.includes(actor)) {
          actor.hp = 0
          actor.faintedAt = time
        }
        activeUltimates.clear()
        geysers.length = 0
        projectiles.length = queuedMelee.length = 0
        zones.length = walls.length = 0
        dragonFields.clear()
        queuedShots.length = 0
        effects.length = 0
        hazards.length = 0
        field = null
        finalists.forEach((actor, index) => {
          Object.assign(actor, { hp: Math.ceil(actor.maxHp * .25), x: bound(arena.width / 2 + (index - (finalists.length - 1) / 2) * 130, actor),
            status: null, leech: null, ongoing: null, orbActivated: false, boosts: {}, cast: null, shield: 0, knockback: 0, hurtUntil: 0, faintedAt: undefined,
            cooldowns: {}, tactics: {}, control: null, dashCharges: 2, dashRechargeAt: undefined, impactReady: 0, confusion: null, flinchUntil: 0, slowUntil: 0, dashUntil: 0, dodgeUntil: 0, dodgeReady: 0, exhaustedUntil: 0, dashReady: time, next: time + .6 })
        })
      } else if (alive.length <= 1 || timedOut) {
        over = true
        winner = alive.length === 1 ? alive[0] : timedOut && tied.length === 1 ? ranked[0] : null
      }
    }
  }
}

export function hpColor(fraction) {
  return fraction <= .2 ? '#f35465' : fraction <= .5 ? '#ffd15a' : '#73e2a1'
}

