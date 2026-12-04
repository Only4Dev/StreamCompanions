CREATE TABLE IF NOT EXISTS private_chat_diagnostics (
  community_id TEXT NOT NULL,
  bucket INTEGER NOT NULL,
  events TEXT NOT NULL,
  PRIMARY KEY (community_id, bucket)
);
CREATE INDEX IF NOT EXISTS private_chat_diagnostics_expiry ON private_chat_diagnostics (bucket);
