import { moves, withBattleData } from '../dev/battle.js'
import { validateTmLearn } from '../ui/tm.js'
import { normalizeSpeciesRules } from '../ui/species-rules.js'
import { parseEggPool } from '../ui/egg-rules.js'

export const gameDataNames = new Set(['learnsets', 'base-stats', 'statusmoves', 'egg-pool', 'catch-rates', 'encounter-rarities', 'raid-bosses', 'tmlearn', 'mega-balance'])
export const maxPackedData = 700_000
const maxUnpackedData = 12_000_000

export async function decodeGameData(packed) {
  if (typeof packed !== 'string' || packed.length > maxPackedData) throw new Error('Invalid game data size')
  const bytes = Uint8Array.from(atob(packed), char => char.charCodeAt(0))
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader()
  const decoder = new TextDecoder()
  let size = 0, json = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.length
    if (size > maxUnpackedData) {
      await reader.cancel()
      throw new Error('Invalid uncompressed size')
    }
    json += decoder.decode(value, { stream: true })
  }
  return JSON.parse(json + decoder.decode())
}

export function validateGameData(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data) ||
      Object.entries(data).some(([name, value]) => !gameDataNames.has(name) || !value || typeof value !== 'object' || Array.isArray(value)))
    throw new Error('Invalid game data')
  withBattleData(data, () => {
    if (data.tmlearn) validateTmLearn(data.tmlearn, moves)
    if (data['egg-pool']) parseEggPool(data['egg-pool'])
    if (data['catch-rates'] && !normalizeSpeciesRules('catch', data['catch-rates']) ||
        data['encounter-rarities'] && !normalizeSpeciesRules('rarity', data['encounter-rarities']))
      throw new Error('Invalid species rules')
  })
}

let cachedGameData

export async function readCommunityGameData(db, community, applyWinter) {
  if (!community) return undefined
  const { results } = await db.prepare(applyWinter
    ? "SELECT d.data, s.winter_until, k.login AS community_name FROM (SELECT ? AS id) c LEFT JOIN community_game_data d ON d.community_id = c.id LEFT JOIN shop_online s ON s.community_id = c.id LEFT JOIN kick_channels k ON k.community_id = c.id AND c.id LIKE 'kick-%' ORDER BY d.part"
    : 'SELECT data FROM community_game_data WHERE community_id = ? ORDER BY part').bind(community).all()
  if (applyWinter) applyWinter(results[0]?.winter_until, results[0]?.community_name)
  if (!results[0]?.data) return undefined
  const packed = results.map(row => row.data).join('')
  if (cachedGameData?.packed === packed) return cachedGameData.data
  const data = decodeGameData(packed)
  cachedGameData = { packed, data }
  try { return await data }
  catch (error) {
    if (cachedGameData?.data === data) cachedGameData = undefined
    throw error
  }
}
