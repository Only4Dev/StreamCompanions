DROP TRIGGER shop_dispatch_offline;
DROP TRIGGER shop_dispatch_forget;
CREATE TABLE shop_orders_compact (
  id TEXT PRIMARY KEY,
  community_id TEXT NOT NULL,
  viewer_id TEXT NOT NULL,
  item TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  result TEXT,
  price INTEGER,
  species_key TEXT,
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity BETWEEN 1 AND 99 OR (item IN ('poke-ball','great-ball','ultra-ball','master-ball') AND quantity BETWEEN 100 AND 9007199254740991)),
  hatch TEXT,
  dispatched_at INTEGER
) WITHOUT ROWID;

INSERT INTO shop_orders_compact (id, community_id, viewer_id, item, created_at, result, price, species_key, quantity, hatch, dispatched_at)
SELECT id, community_id, viewer_id, item, created_at, result, price, species_key, quantity, hatch, dispatched_at
FROM shop_orders;

DROP TABLE shop_orders;
ALTER TABLE shop_orders_compact RENAME TO shop_orders;
CREATE INDEX shop_orders_viewer ON shop_orders (community_id, viewer_id, created_at DESC);
CREATE UNIQUE INDEX shop_one_pending ON shop_orders (community_id, viewer_id) WHERE result IS NULL;

CREATE TRIGGER shop_dispatch_forget AFTER DELETE ON shop_orders BEGIN UPDATE shop_online SET dispatch_batch = json_remove(dispatch_batch, '$."' || OLD.id || '"') WHERE community_id = OLD.community_id AND json_extract(dispatch_batch, '$."' || OLD.id || '"') IS NOT NULL; END;
CREATE TRIGGER shop_dispatch_offline BEFORE DELETE ON shop_online WHEN OLD.dispatch_batch != '{}' BEGIN UPDATE shop_orders SET dispatched_at = json_extract(OLD.dispatch_batch, '$."' || id || '"') WHERE community_id = OLD.community_id AND result IS NULL AND dispatched_at IS NULL AND id IN (SELECT key FROM json_each(OLD.dispatch_batch)); END;
