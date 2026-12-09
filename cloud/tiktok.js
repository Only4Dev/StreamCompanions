import { authorizeUrl, platformIdentity, providerConfig, sessionKey, tiktokOpenId } from './auth.js'

export const validTikTokLogin = value => typeof value === 'string' && /^[a-z0-9_.]{1,24}$/i.test(value)
export const tikTokLiveUrl = login => 'https://www.tiktok.com/@' + encodeURIComponent(login) + '/live'
export const viewerPattern = { test: value => /^(?:twitch|kick|tiktok-chat):\d{1,24}$/.test(value) ||
  (value.startsWith('tiktok:') && tiktokOpenId.test(value.slice(7))) }
export const trustedTikTokCommunity = (env, community) => (env.TIKTOK_LINK_TRUSTED_COMMUNITIES ?? '').split(',').map(value => value.trim()).includes(community)
const hex = /^[a-f0-9]{64}$/
const statePattern = /^sc-tiktok-[a-f0-9]{64}$/
const cookie = state => 'sc_pair_' + state
const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
const redirect = (target, state) => new Response(null, { status: 303, headers: {
  Location: target, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer',
  'Set-Cookie': cookie(state) + '=1; Path=/auth/tiktok/callback; Max-Age=600; Secure; HttpOnly; SameSite=Lax'
} })

export async function tiktokDevice(request, url, env, device) {
  const db = env.DB
  const path = url.pathname
  if (path === '/api/tiktok/register' && ['GET', 'POST'].includes(request.method)) {
    const config = providerConfig(env, 'tiktok')
    if (!config) return json({ error: 'TikTok Login Kit is not configured' }, 503)
    const token = request.headers.get('X-TikTok-Pairing') ?? ''
    if (!hex.test(token)) return json({ error: 'invalid pairing key' }, 400)
    const hash = (await sessionKey(token)).slice(7)
    if (request.method === 'GET') {
      const row = await db.prepare('SELECT d.community_id AS community, c.login FROM devices d JOIN tiktok_channels c USING(community_id) WHERE d.key_hash = ? AND d.revoked_at IS NULL')
        .bind(device?.key_hash ?? hash).first()
      return json(row ?? {}, row ? 200 : 202)
    }
    if (request.headers.has('Authorization') && !device) return json({ error: 'unauthorized' }, 401)
    const state = 'sc-tiktok-' + crypto.randomUUID().replaceAll('-', '') + crypto.randomUUID().replaceAll('-', '')
    await db.batch([
      db.prepare('DELETE FROM tiktok_device_pairings WHERE expires_at < ? OR device_hash = ?').bind(Date.now(), device?.key_hash ?? hash),
      db.prepare('INSERT INTO tiktok_device_pairings VALUES (?, ?, ?, ?)').bind(state, device?.key_hash ?? hash, device?.community_id ?? null, Date.now() + 600_000)
    ])
    return json({ url: url.origin + '/auth/tiktok/desktop?state=' + state })
  }
  if (!device) return json({ error: 'unauthorized' }, 401)
  if (path === '/api/tiktok/channel' && request.method === 'GET') {
    return json(await db.prepare('SELECT login FROM tiktok_channels WHERE community_id = ?').bind(device.community_id).first() ?? {})
  }
  if (path === '/api/tiktok/links' && request.method === 'GET') {
    const { results } = await db.prepare(
      "SELECT c.viewer_id AS source, COALESCE((SELECT i.viewer_id FROM account_identities i WHERE i.account_id = c.account_id AND i.detached_at IS NULL AND (i.viewer_id LIKE 'twitch:%' OR i.viewer_id LIKE 'kick:%') ORDER BY i.viewer_id LIKE 'twitch:%' DESC LIMIT 1), c.viewer_id) AS target " +
      "FROM account_identities c WHERE c.viewer_id LIKE 'tiktok-chat:%' AND c.detached_at IS NULL " +
      "AND EXISTS (SELECT 1 FROM account_identities w WHERE w.account_id = c.account_id AND w.viewer_id LIKE 'tiktok:%' AND w.detached_at IS NULL) " +
      "AND EXISTS (SELECT 1 FROM viewer_progress p JOIN account_identities i ON i.viewer_id = p.viewer_id WHERE i.account_id = c.account_id AND p.community_id = ?)"
    ).bind(device.community_id).all()
    return json(results)
  }
  if (path === '/api/tiktok/chat-link' && request.method === 'POST') {
    if (!trustedTikTokCommunity(env, device.community_id)) return json({ accepted: false }, 403)
    const body = await request.json().catch(() => ({}))
    if (!body || !/^[a-f0-9]{16}$/.test(body.code ?? '') || !/^tiktok-chat:\d{1,24}$/.test(body.id ?? '') || !validTikTokLogin(body.login)) return json({ error: 'invalid request' }, 400)
    const result = await db.prepare(
      "UPDATE tiktok_chat_links SET chat_id = ?, chat_login = ? WHERE code_hash = ? AND community_id = ? AND expires_at > ? AND chat_id IS NULL " +
      "AND EXISTS (SELECT 1 FROM tiktok_channels WHERE community_id = ?) " +
      "AND EXISTS (SELECT 1 FROM account_identities w WHERE w.account_id = tiktok_chat_links.account_id AND w.detached_at IS NULL AND w.viewer_id LIKE 'tiktok:%' AND lower(w.login) = lower(?))"
    ).bind(body.id, body.login, await sessionKey(body.code), device.community_id, Date.now(), device.community_id, body.login).run()
    return json({ accepted: result.meta.changes === 1 })
  }
  return json({ error: 'not found' }, 404)
}

export async function tiktokDesktopOAuth(request, url, env, onConnected) {
  const state = url.searchParams.get('state') ?? ''
  if (!statePattern.test(state) || request.method !== 'GET') return new Response('Invalid pairing', { status: 400 })
  const config = providerConfig(env, 'tiktok')
  if (!config) return new Response('TikTok Login Kit is not configured', { status: 503 })
  const db = env.DB
  const callback = url.origin + '/auth/tiktok/callback'
  if (url.pathname === '/auth/tiktok/desktop') {
    const pending = await db.prepare('SELECT 1 FROM tiktok_device_pairings WHERE state = ? AND expires_at > ?').bind(state, Date.now()).first()
    if (!pending) return new Response('Pairing expired', { status: 400 })
    return redirect(await authorizeUrl('tiktok', config, callback, state), state)
  }
  const code = url.searchParams.get('code')
  if (!code || !request.headers.get('Cookie')?.split(';').some(value => value.trim() === cookie(state) + '=1')) return new Response('Pairing expired or cancelled', { status: 400 })
  const pending = await db.prepare('DELETE FROM tiktok_device_pairings WHERE state = ? AND expires_at > ? RETURNING device_hash, community_id')
    .bind(state, Date.now()).first()
  if (!pending) return new Response('Pairing expired', { status: 400 })
  const identity = await platformIdentity('tiktok', config, code, callback)
  if (!validTikTokLogin(identity?.login) || !identity.verifiedUsername) return new Response('TikTok did not grant access to your channel username.', { status: 403 })
  const existing = await db.prepare('SELECT community_id FROM tiktok_channels WHERE broadcaster_id = ?').bind(identity.viewerId).first()
  const community = pending.community_id ?? 'tiktok-' + (await sessionKey(identity.viewerId)).slice(7, 39)
  if (existing && existing.community_id !== community) return new Response('This TikTok channel already belongs to another community.', { status: 409 })
  const result = await db.batch([
    db.prepare('INSERT OR IGNORE INTO devices (key_hash, community_id) SELECT ?, ? WHERE ? IS NULL AND NOT EXISTS (SELECT 1 FROM devices WHERE community_id = ?)')
      .bind(pending.device_hash, community, pending.community_id, community),
    db.prepare('INSERT OR IGNORE INTO tiktok_channels SELECT ?, ?, ? WHERE EXISTS (SELECT 1 FROM devices WHERE key_hash = ? AND community_id = ? AND revoked_at IS NULL)')
      .bind(community, identity.viewerId, identity.login, pending.device_hash, community),
    db.prepare('SELECT 1 FROM tiktok_channels c JOIN devices d USING(community_id) WHERE c.community_id = ? AND c.broadcaster_id = ? AND d.key_hash = ? AND d.revoked_at IS NULL')
      .bind(community, identity.viewerId, pending.device_hash)
  ])
  if (!result[2].results.length) return new Response('Channel or community is already linked.', { status: 409 })
  await db.prepare('UPDATE tiktok_channels SET login = ? WHERE community_id = ? AND broadcaster_id = ?').bind(identity.login, community, identity.viewerId).run()
  onConnected?.(community, pending.device_hash)
  return new Response('TikTok conectado. Puedes volver a Stream Companions. / TikTok connected. You can return to Stream Companions.', { headers: { 'Cache-Control': 'no-store' } })
}

export async function tiktokAccountLink(request, url, env, account) {
  if (request.method !== 'POST' || !account || request.headers.get('Origin') !== url.origin) return new Response(null, { status: 403 })
  const db = env.DB
  const form = await request.formData()
  const community = String(form.get('community') ?? '')
  const oauth = await db.prepare("SELECT login FROM account_identities WHERE account_id = ? AND viewer_id LIKE 'tiktok:%' AND detached_at IS NULL").bind(account).first()
  if (!validTikTokLogin(oauth?.login)) return new Response(null, { status: 403 })
  if (form.has('confirm')) {
    const [result] = await db.batch([
      db.prepare("INSERT OR IGNORE INTO account_identities (viewer_id, account_id, login) SELECT chat_id, account_id, chat_login FROM tiktok_chat_links WHERE account_id = ? AND expires_at > ? AND chat_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM account_identities WHERE account_id = ? AND viewer_id LIKE 'tiktok-chat:%')")
        .bind(account, Date.now(), account),
      db.prepare('UPDATE erased_viewers SET generation = generation + 1 WHERE generation % 2 = 1 AND viewer_id IN ' +
        "(SELECT viewer_id FROM account_identities WHERE account_id = ? AND viewer_id LIKE 'tiktok-chat:%')").bind(account),
      db.prepare('DELETE FROM tiktok_chat_links WHERE account_id = ? AND EXISTS (SELECT 1 FROM account_identities WHERE account_id = ? AND viewer_id LIKE ?)').bind(account, account, 'tiktok-chat:%')
    ])
    return Response.redirect(url.origin + '/?account=1' + (result.meta.changes ? '' : '&tiktokLinkError=1'), 303)
  }
  if (!trustedTikTokCommunity(env, community)) return new Response(null, { status: 403 })
  const channel = await db.prepare('SELECT login FROM tiktok_channels WHERE community_id = ?').bind(community).first()
  if (!channel) return new Response(null, { status: 404 })
  const code = crypto.randomUUID().replaceAll('-', '').slice(0, 16)
  await db.batch([
    db.prepare('DELETE FROM tiktok_chat_links WHERE account_id = ? OR expires_at <= ?').bind(account, Date.now()),
    db.prepare('INSERT INTO tiktok_chat_links (code_hash, account_id, community_id, expires_at) VALUES (?, ?, ?, ?)')
      .bind(await sessionKey(code), account, community, Date.now() + 300_000)
  ])
  return { code, login: channel.login }
}
