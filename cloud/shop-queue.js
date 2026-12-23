// One durable dispatch timestamp per order, packed into a single bounded row.
// Preserve the previous batch while any member is pending, including orders
// invisible to a downgraded client. New orders then use the original column.
export const dispatched = (orders, online) =>
  `COALESCE(${orders}.dispatched_at, json_extract(${online}.dispatch_batch, '$."' || ${orders}.id || '"'))`

function dispatchTime(table) {
  return `COALESCE(${table}.dispatched_at, (SELECT json_extract(s.dispatch_batch, '$."' || ${table}.id || '"')
    FROM shop_online s WHERE s.community_id = ${table}.community_id))`
}

export function dispatchOrders(db, community, now, eligible, queue, compact) {
  const mark = db.prepare('UPDATE shop_orders SET dispatched_at = ? WHERE id IN (SELECT id ' +
    eligible + ') AND ' + (compact ? dispatchTime('shop_orders') : 'dispatched_at') + ' IS NULL').bind(now, ...queue)
  if (!compact) return [mark]
  const pack = db.prepare(`
    WITH fresh AS MATERIALIZED (SELECT id, dispatched_at ${eligible})
    UPDATE shop_online SET dispatch_batch = (
      SELECT json_group_object(id, ?) FROM fresh WHERE dispatched_at IS NULL
    ) WHERE community_id = ?
      AND (SELECT count(*) FROM fresh WHERE dispatched_at IS NULL) >= 2
      AND NOT EXISTS (
        SELECT 1 FROM json_each(shop_online.dispatch_batch) b
        CROSS JOIN shop_orders o ON o.id = b.key
        WHERE o.community_id = shop_online.community_id AND o.result IS NULL
      )
  `).bind(...queue, now, community)
  return [pack, mark]
}

export function expireShopOrders(db, community, now, orderId, account, compact = false) {
  const time = table => compact ? dispatchTime(table) : 'dispatched_at'
  const expire = `UPDATE shop_orders SET result = CASE WHEN ${time('shop_orders')} IS NULL THEN 'expired' ELSE 'review' END `
  const sent = time(account ? 'o' : 'shop_orders')
  const stale = `community_id = ? AND result IS NULL AND created_at <= ? AND (${sent} IS NULL OR ${sent} <= ?)`
  const ages = [now - 120_000, now - 600_000]
  if (account) {
    return db.prepare(expire + 'WHERE id IN (' +
      'SELECT o.id FROM account_identities i CROSS JOIN shop_orders o ON o.viewer_id = i.viewer_id ' +
      'WHERE i.account_id = ? AND i.detached_at IS NULL AND ' + stale + ')')
      .bind(account, community, ...ages)
  }
  return db.prepare(expire + 'WHERE ' + stale + (orderId === undefined ? '' : ' AND id = ?'))
    .bind(community, ...ages, ...(orderId === undefined ? [] : [orderId]))
}
