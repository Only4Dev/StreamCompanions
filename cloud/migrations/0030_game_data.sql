CREATE TABLE community_game_data (
  community_id TEXT NOT NULL,
  part INTEGER NOT NULL,
  data TEXT NOT NULL,
  PRIMARY KEY (community_id, part)
);
