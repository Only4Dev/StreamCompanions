CREATE TABLE community_passive_progress (
  community_id TEXT PRIMARY KEY,
  payload TEXT NOT NULL
) WITHOUT ROWID;

CREATE VIEW viewer_public_progress AS
WITH entries AS (
  SELECT p.*, json_extract(c.payload, '$."' || p.viewer_id || '"') AS entry
  FROM viewer_progress p LEFT JOIN community_passive_progress c USING (community_id)
), progress AS (
  SELECT *, CASE WHEN json_extract(entry, '$.base') = revision THEN entry END AS passive FROM entries
)
SELECT community_id, viewer_id, COALESCE(json_extract(passive, '$.revision'), revision) AS revision,
  CASE WHEN passive IS NULL THEN payload ELSE json_patch(payload, json_extract(passive, '$.fields')) END AS payload,
  COALESCE(json_extract(passive, '$.updatedAt'), updated_at) AS updated_at
FROM progress;
