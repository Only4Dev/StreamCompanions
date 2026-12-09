CREATE TABLE web_game_actions_compact (
  id TEXT PRIMARY KEY,
  community_id TEXT NOT NULL,
  viewer_id TEXT NOT NULL,
  platform TEXT NOT NULL,
  command TEXT NOT NULL,
  encounter_id TEXT,
  created_at INTEGER NOT NULL,
  result TEXT,
  finished_at INTEGER
) WITHOUT ROWID;

INSERT INTO web_game_actions_compact (id, community_id, viewer_id, platform, command, encounter_id, created_at, result, finished_at)
SELECT id, community_id, viewer_id, platform, command, encounter_id, created_at, result, finished_at
FROM web_game_actions;

DROP TABLE web_game_actions;
ALTER TABLE web_game_actions_compact RENAME TO web_game_actions;
CREATE INDEX web_game_viewer ON web_game_actions (viewer_id);
CREATE INDEX web_game_pending_only ON web_game_actions (community_id, created_at) WHERE result IS NULL;
