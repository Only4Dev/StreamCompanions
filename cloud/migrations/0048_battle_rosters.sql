CREATE TABLE IF NOT EXISTS battle_rosters (
  community_id TEXT NOT NULL,
  part INTEGER NOT NULL,
  battle TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  viewers TEXT NOT NULL,
  PRIMARY KEY (community_id, part)
) WITHOUT ROWID;
