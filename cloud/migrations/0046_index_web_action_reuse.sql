CREATE INDEX web_game_viewer_community_created ON web_game_actions (viewer_id, community_id, created_at);
DROP INDEX web_game_viewer;
