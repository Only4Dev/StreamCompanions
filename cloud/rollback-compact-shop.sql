-- Run as one batch if the restored Worker still uses shop_orders.rowid.
-- Copy the current rows so orders completed since deployment survive the rollback.
CREATE TABLE shop_orders_legacy (
  id TEXT PRIMARY KEY,
  community_id TEXT NOT NULL,
  viewer_id TEXT NOT NULL,
  item TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  result TEXT,
  price INTEGER,
  species_key TEXT,
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity BETWEEN 1 AND 99),
  hatch TEXT,
  dispatched_at INTEGER
);

INSERT INTO shop_orders_legacy (id, community_id, viewer_id, item, created_at, result, price, species_key, quantity, hatch, dispatched_at)
SELECT id, community_id, viewer_id, item, created_at, result, price, species_key, quantity, hatch, dispatched_at
FROM shop_orders;

DROP TABLE shop_orders;
ALTER TABLE shop_orders_legacy RENAME TO shop_orders;
CREATE INDEX shop_orders_viewer ON shop_orders (community_id, viewer_id, created_at DESC);
CREATE UNIQUE INDEX shop_one_pending ON shop_orders (community_id, viewer_id) WHERE result IS NULL;
