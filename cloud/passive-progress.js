import { level, xpAtLevel } from '../ui/levels.js'

const validId = /^(twitch|kick|tiktok-chat):\d{1,24}$/
const validScalars = new Set(['pokeDollars', 'rareCandies', 'master'])
const metricsKeys = new Set(['wins', 'losses', 'summonMinutes'])
const validCount = value => Number.isSafeInteger(value) && value >= 0
const validMetrics = value => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const entries = Object.entries(value)
  return entries.length > 0 && entries.every(([key, count]) => metricsKeys.has(key) && validCount(count))
}
const validLevels = value => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const entries = Object.entries(value)
  return entries.length > 0 && entries.length <= 64 && entries.every(([name, xp]) =>
    name.length > 0 && name.length <= 64 && validCount(xp) && xp === xpAtLevel(level(xp)))
}

export async function applyPassiveProgress(db, device, batch) {
  if (batch.length > 100) return null
  const ids = new Set()
  const incoming = []
  for (const patch of batch) {
    const { id, generation, revision, fields } = patch ?? {}
    if (typeof id !== 'string' || !validId.test(id) || ids.has(id) || !validCount(generation) ||
        !validCount(revision) || revision < 2 || !fields || typeof fields !== 'object' || Array.isArray(fields)) return null
    const entries = Object.entries(fields)
    if (!entries.length || entries.some(([key, value]) => key === 'collection' ? !validLevels(value) :
      key === 'metrics' ? !validMetrics(value) : !validScalars.has(key) || !validCount(value))) return null
    ids.add(id)
    const { master, ...scalars } = fields
    incoming.push({ id, generation, revision, fields: {
      ...scalars, ...(master === undefined ? {} : { balls: { master } })
    } })
  }
  const values = JSON.stringify(incoming)
  const eligible = `
    WITH incoming AS (
      SELECT json_extract(value, '$.id') AS id, json_extract(value, '$.revision') AS revision,
        json_extract(value, '$.generation') AS generation, json_extract(value, '$.fields') AS fields
      FROM json_each(?)
    ), base AS (
      SELECT i.*, p.revision AS base_revision,
        json_extract(c.payload, '$."' || i.id || '"') AS stored
      FROM incoming i
      CROSS JOIN viewer_progress p ON p.community_id = ? AND p.viewer_id = i.id
      LEFT JOIN community_passive_progress c USING (community_id)
      LEFT JOIN erased_viewers e ON e.viewer_id = i.id
      WHERE COALESCE(e.generation, 0) = i.generation
        AND (i.generation = 0 OR EXISTS (SELECT 1 FROM account_identities a WHERE a.viewer_id = i.id))
        AND EXISTS (SELECT 1 FROM devices WHERE key_hash = ? AND revoked_at IS NULL)
        AND NOT EXISTS (
          SELECT 1 FROM json_each(i.fields, '$.collection') AS changed
          WHERE NOT EXISTS (
            SELECT 1 FROM json_each(p.payload, '$.collection') AS owned WHERE owned.key = changed.key
          ) AND NOT EXISTS (
            -- A batched capture may have added the species after the base snapshot.
            SELECT 1 FROM json_each(json_extract(c.payload, '$."' || i.id || '"'), '$.fields.collection') AS added
            WHERE added.key = changed.key
              AND json_extract(json_extract(c.payload, '$."' || i.id || '"'), '$.base') = p.revision
          )
        )
    ), current AS (
      SELECT *, CASE WHEN json_extract(stored, '$.base') = base_revision THEN stored END AS active
      FROM base
    )
  `
  // A compact patch must follow the exact acknowledged revision. A receipt can win the race.
  // Merge only changed scalar fields, and leave the base progress row and its indexes untouched.
  // Store each entry as a JSON string so updating a viewer replaces their old entry atomically.
  const write = db.prepare(eligible + `
    INSERT INTO community_passive_progress (community_id, payload)
    SELECT ?, json_group_object(id, json_object('base', base_revision, 'revision', revision, 'updatedAt', ?,
      'fields', json_patch(COALESCE(json_extract(active, '$.fields'), '{}'), fields)) || '')
    FROM current
    WHERE COALESCE(json_extract(active, '$.revision'), base_revision) = revision - 1
    HAVING COUNT(*) > 0
    ON CONFLICT(community_id) DO UPDATE SET payload = json_patch(community_passive_progress.payload, excluded.payload)
    WHERE length(CAST(community_passive_progress.payload AS BLOB)) + length(CAST(excluded.payload AS BLOB)) <= 1000000
  `).bind(values, device.community_id, device.key_hash, device.community_id, Date.now())
  const read = db.prepare(`
    SELECT id, revision FROM (${eligible}
      SELECT id, revision, COALESCE(json_extract(active, '$.revision'), base_revision) AS stored_revision FROM current
    ) WHERE stored_revision >= revision
  `).bind(values, device.community_id, device.key_hash)
  const [, result] = await db.batch([write, read])
  return result.results
}
