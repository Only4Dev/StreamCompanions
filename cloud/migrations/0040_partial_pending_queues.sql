CREATE INDEX shop_orders_pending_only ON shop_orders (community_id, created_at) WHERE result IS NULL;
CREATE INDEX web_game_pending_only ON web_game_actions (community_id, created_at) WHERE result IS NULL;
DROP INDEX shop_orders_pending;
DROP INDEX web_game_pending;
