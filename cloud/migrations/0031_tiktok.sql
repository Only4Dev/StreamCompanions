CREATE TABLE tiktok_device_pairings (
  state TEXT PRIMARY KEY,
  device_hash TEXT NOT NULL,
  community_id TEXT,
  expires_at INTEGER NOT NULL
);
CREATE TABLE tiktok_channels (
  community_id TEXT PRIMARY KEY,
  broadcaster_id TEXT NOT NULL UNIQUE,
  login TEXT NOT NULL
);
CREATE TABLE tiktok_chat_links (
  code_hash TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  community_id TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  chat_id TEXT,
  chat_login TEXT
);
CREATE INDEX tiktok_chat_links_account ON tiktok_chat_links(account_id);
