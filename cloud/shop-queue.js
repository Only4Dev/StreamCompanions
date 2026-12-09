export function expireShopOrders(db, community, now, orderId, account) {
  const expire = "UPDATE shop_orders SET result = CASE WHEN dispatched_at IS NULL THEN 'expired' ELSE 'review' END "
  const stale = 'community_id = ? AND result IS NULL AND created_at <= ? AND (dispatched_at IS NULL OR dispatched_at <= ?)'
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
