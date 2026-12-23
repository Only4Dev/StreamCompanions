-- Pause writers and materialize all pending dispatches before disabling
-- SC_BATCH_DISPATCH. Keep the additive column for forward compatibility.
UPDATE shop_orders SET dispatched_at = (
  SELECT json_extract(s.dispatch_batch, '$."' || shop_orders.id || '"')
  FROM shop_online s WHERE s.community_id = shop_orders.community_id
)
WHERE result IS NULL AND dispatched_at IS NULL AND EXISTS (
  SELECT 1 FROM shop_online s WHERE s.community_id = shop_orders.community_id
  AND json_extract(s.dispatch_batch, '$."' || shop_orders.id || '"') IS NOT NULL
);
UPDATE shop_online SET dispatch_batch = '{}' WHERE dispatch_batch != '{}';
