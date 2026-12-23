CREATE TABLE IF NOT EXISTS community_rankings (
  community_id TEXT NOT NULL,
  metric TEXT NOT NULL,
  pages TEXT NOT NULL,
  PRIMARY KEY (community_id,metric)
) WITHOUT ROWID;
