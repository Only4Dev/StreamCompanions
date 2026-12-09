-- Disable SC_PASSIVE_PROGRESS first. Run both statements in one batch with ?1 bound to the community ID.
-- Existing snapshots and account access survive a rollback to a snapshot-only Worker.
WITH active AS MATERIALIZED (
  SELECT v.community_id, v.viewer_id, v.revision, v.payload, v.updated_at
  FROM viewer_public_progress v JOIN viewer_progress p USING (community_id, viewer_id)
  WHERE p.community_id = ?1 AND v.revision > p.revision
)
UPDATE viewer_progress AS p
SET revision = a.revision, payload = a.payload, updated_at = a.updated_at
FROM active a
WHERE p.community_id = a.community_id AND p.viewer_id = a.viewer_id;

DELETE FROM community_passive_progress WHERE community_id = ?1 AND NOT EXISTS (
  SELECT 1 FROM viewer_public_progress v JOIN viewer_progress p USING (community_id, viewer_id)
  WHERE p.community_id = ?1 AND v.revision > p.revision
);
