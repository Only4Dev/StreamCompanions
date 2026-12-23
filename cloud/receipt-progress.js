// Precede the normal revision-guarded writes in the SAME transaction.
// Any snapshot not represented exactly by the overlay falls through to its
// ordinary full write. Never merge a deleted key back from the base snapshot.
export function receiptProgress(db, device, rows) {
  if (!rows || rows.length < 2 || new Set(rows.map(r => r.id)).size !== rows.length) return null
  const entries = rows.filter(r => r.generation === 0 && r.payload.length <= 2048)
  if (entries.length < 2) return null
  return db.prepare(`
    WITH incoming AS (
      SELECT json_extract(value,'$.id') AS id, json_extract(value,'$.revision') AS rev,
             json_extract(value,'$.payload') AS snapshot, json_extract(value,'$.order') AS purchase
      FROM json_each(?)
    ), eligible AS (
      SELECT i.*, p.revision AS base
      FROM incoming i CROSS JOIN viewer_progress p ON p.community_id = ? AND p.viewer_id = i.id
      LEFT JOIN community_passive_progress c USING (community_id)
      WHERE p.revision < i.rev
        AND NOT EXISTS (SELECT 1 FROM erased_viewers WHERE viewer_id = i.id)
        AND EXISTS (SELECT 1 FROM devices WHERE key_hash = ? AND revoked_at IS NULL)
        AND (i.purchase IS NULL OR EXISTS (SELECT 1 FROM shop_orders WHERE community_id = p.community_id
          AND id = i.purchase AND (result IS NULL OR result = 'review')))
        AND NOT EXISTS (
          SELECT 1 FROM json_each(c.payload, '$."' || i.id || '"') e
          WHERE json_extract(e.value,'$.base') = p.revision AND json_extract(e.value,'$.revision') >= i.rev
        )
        AND length(p.payload) <= 4096
        AND json_patch('{}',i.snapshot) = i.snapshot
        AND json_patch(i.snapshot,json_patch(p.payload,i.snapshot)) = i.snapshot
    )
    INSERT INTO community_passive_progress (community_id,payload)
    SELECT ?, json_group_object(id,json_object('base',base,'revision',rev,'updatedAt',?,
      'fields',json(snapshot)) || '')
    FROM eligible HAVING count(*) >= 2
    ON CONFLICT(community_id) DO UPDATE SET payload = json_patch(community_passive_progress.payload,excluded.payload)
    WHERE length(CAST(community_passive_progress.payload AS BLOB)) + length(CAST(excluded.payload AS BLOB)) <= 131072
  `).bind(JSON.stringify(entries),device.community_id,device.key_hash,device.community_id,Date.now())
}
