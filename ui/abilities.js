import abilitiesData from './pokemon-abilities.json' with { type: 'json' }

const indexedTypes = types => Object.fromEntries(types.split(' ').map((type, index) => [type, index + 1]))

export const battleFormAssets = {
  493: indexedTypes('bug dark dragon electric fighting fire flying ghost grass ground ice poison psychic rock steel water fairy'),
  649: { water: 1, electric: 2, fire: 3, ice: 4 },
  773: indexedTypes('fighting flying poison ground rock bug ghost steel fire water grass electric psychic ice dragon dark fairy'),
  888: { crowned: 1 },
  889: { crowned: 1 },
  351: { sun: 1, rain: 2, hail: 3 },
  421: { sunshine: 1 },
  555: { zen: 1 },
  10177: { zen: 3 },
  648: { pirouette: 1 },
  658: { ash: 1 },
  681: { blade: 1 },
  718: { complete: 2 },
  746: { school: 1 },
  774: { core: 1 },
  778: { busted: 1 },
  845: { gulping: 1, gorging: 2 },
  875: { noice: 1 },
  877: { hangry: 1 },
  964: { hero: 1 },
  1024: { terastal: 1, stellar: 2 }
}

export const battleFormFallbacks = {
  10177: { zen: 10178 }, 658: { ash: 10117 }, 774: { core: 10136 },
  845: { gulping: 10182, gorging: 10183 }, 1024: { terastal: 10276, stellar: 10277 }
}

export { abilitiesData }

for (const [id, entry] of Object.entries(abilitiesData.species)) {
  if (!Array.isArray(entry.abilities) || entry.abilities.some(key => {
    const definition = abilitiesData.definitions[key]
    return !definition || (definition.exclusiveTo && !definition.exclusiveTo.includes(Number(id)))
  })) throw new Error('Invalid abilities for species ' + id)
}

let customAbilities = abilitiesData.species
export const maxAbilityOptions = 3
export function validAbilityRoster(species) {
  return species && typeof species === 'object' && !Array.isArray(species) &&
    Object.keys(species).length === Object.keys(abilitiesData.species).length &&
    Object.keys(abilitiesData.species).every(id => {
      const list = species[id]?.abilities
      return Array.isArray(list) && list.length >= 1 && list.length <= maxAbilityOptions && new Set(list).size === list.length && list.every(key => {
        const ability = Object.hasOwn(abilitiesData.definitions, key) && abilitiesData.definitions[key]
        return ability && (!ability.exclusiveTo || ability.exclusiveTo.includes(Number(id)))
      })
    })
}
export function applyAbilities(data, { legacy = false } = {}) {
  const species = legacy && data?.species ? Object.fromEntries(Object.entries(data.species).map(([id, entry]) =>
    [id, { ...entry, abilities: Array.isArray(entry?.abilities) ?
      (entry.abilities.length ? entry.abilities.slice(0, maxAbilityOptions) : abilitiesData.species[id]?.abilities) : null }])) : data?.species
  if (!validAbilityRoster(species)) throw new Error('Invalid ability file')
  customAbilities = { ...species }
  for (const id of [924, 925]) {
    const entry = species[id]
    if (entry.abilities.length < maxAbilityOptions && !entry.abilities.includes('ojo-de-loca')) {
      customAbilities[id] = { ...entry, abilities: [...entry.abilities, 'ojo-de-loca'] }
    }
  }
  for (const id of [335, 336]) {
    const entry = species[id]
    if (!data.definitions?.['piercing-edge'] && !entry.abilities.includes('piercing-edge') && entry.abilities.length < maxAbilityOptions) {
      customAbilities[id] = { ...entry, abilities: [...entry.abilities, 'piercing-edge'] }
    }
  }
}
export const activeAbilityData = () => ({ ...abilitiesData, species: customAbilities })
export const abilityRoster = () => customAbilities
export const abilitiesFor = (id, roster = customAbilities) => roster[id]?.abilities ?? ['steadfast']
export function activeAbility(id, preferred, roster) {
  const choices = abilitiesFor(id, roster)
  return choices.includes(preferred) ? preferred : choices[0]
}
export const parseAbilityCommand = command => typeof command === 'string' && /^!ability ([a-z0-9-]{1,40}) (.{1,64})$/.exec(command)

export function abilityDetails(id, english, roster) {
  const position = Number(english)
  return [
    ...(abilitiesData.innate[id] ? [{ ...abilitiesData.innate[id], innate: true }] : []),
    ...abilitiesFor(id, roster).map(key => ({ ...abilitiesData.definitions[key], key }))
  ].map(entry => ({ key: entry.key, innate: entry.innate, name: entry.names[position], effect: entry.effects[position] }))
}
