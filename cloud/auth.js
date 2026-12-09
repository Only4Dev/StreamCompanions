const randomId = () => crypto.randomUUID().replaceAll('-', '') + crypto.randomUUID().replaceAll('-', '')
const duration = 86_400_000
export const tiktokOpenId = /^[a-zA-Z0-9_.+\/=-]{1,256}$/

export async function sessionKey(token) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))
  return 'sha256:' + Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
}

export function providerConfig(env, provider) {
  const prefix = { twitch: 'TWITCH_WEB', kick: 'KICK_WEB', tiktok: 'TIKTOK_WEB' }[provider]
  const id = env[prefix + '_CLIENT_ID']
  const secret = env[prefix + '_CLIENT_SECRET']
  return id && secret ? { id, secret } : null
}

async function oauthJson(url, options, provider, stage, report = () => {}) {
  try {
    const response = await fetch(url, { ...options, redirect: 'manual', signal: AbortSignal.timeout(8000) })
    if (response.ok) return await response.json()
    report(stage + '_http_' + response.status)
    console.warn(JSON.stringify({ event: 'viewer_oauth_failure', provider, stage, status: response.status }))
    return null
  } catch {
    report(stage + '_network_or_json')
    console.warn(JSON.stringify({ event: 'viewer_oauth_failure', provider, stage, status: 'network_or_json' }))
    return null
  }
}

export async function platformIdentity(provider, config, code, redirect, verifier, includeToken = false, report = () => {}) {
  if (provider === 'tiktok') {
    const token = await oauthJson('https://open.tiktokapis.com/v2/oauth/token/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Cache-Control': 'no-cache' },
      body: new URLSearchParams({ client_key: config.id, client_secret: config.secret, code,
        grant_type: 'authorization_code', redirect_uri: redirect }).toString()
    }, provider, 'token', report)
    if (!token) return null
    if (typeof token?.access_token !== 'string' || !token.access_token || !tiktokOpenId.test(token.open_id ?? '')) {
      const diagnostic = ['invalid_client', 'invalid_grant', 'invalid_request', 'unauthorized_client'].includes(token?.error)
        ? token.error : 'unexpected_token_response'
      report(diagnostic)
      console.warn(JSON.stringify({ event: 'viewer_oauth_failure', provider, stage: 'token_payload', diagnostic }))
      return null
    }
    const profile = typeof token.scope === 'string' && token.scope.split(',').some(scope => scope.trim() === 'user.info.profile')
    const fields = profile ? 'open_id,display_name,username' : 'open_id,display_name'
    const data = await oauthJson('https://open.tiktokapis.com/v2/user/info/?fields=' + fields, {
      headers: { Authorization: 'Bearer ' + token.access_token }
    }, provider, 'identity', report)
    if (!data) return null
    const user = data?.data?.user
    if (user?.open_id !== token.open_id) {
      const diagnostic = ['scope_not_authorized', 'access_token_invalid', 'invalid_params', 'rate_limit_exceeded'].includes(data.error?.code)
        ? data.error.code : user?.open_id ? 'identity_mismatch' : 'missing_identity'
      report(diagnostic)
      console.warn(JSON.stringify({ event: 'viewer_oauth_failure', provider, stage: 'identity_payload', diagnostic }))
      return null
    }
    return { viewerId: 'tiktok:' + user.open_id, login: profile ? String(user.username ?? '') : '', verifiedUsername: Boolean(profile && user.username) }
  }
  const isKick = provider === 'kick'
  const token = await oauthJson(isKick ? 'https://id.kick.com/oauth/token' : 'https://id.twitch.tv/oauth2/token', {
    method: 'POST',
    body: new URLSearchParams({
      client_id: config.id, client_secret: config.secret, code, grant_type: 'authorization_code',
      redirect_uri: redirect, ...(isKick ? { code_verifier: verifier } : {})
    })
  }, provider, 'token')
  if (typeof token?.access_token !== 'string' || !token.access_token) return null
  const data = await oauthJson(isKick ? 'https://api.kick.com/public/v1/users' : 'https://id.twitch.tv/oauth2/validate', {
    headers: { Authorization: (isKick ? 'Bearer ' : 'OAuth ') + token.access_token }
  }, provider, 'identity')
  if (!data) return null
  if (!isKick && data.client_id !== config.id) {
    console.warn(JSON.stringify({ event: 'viewer_oauth_failure', provider, stage: 'client_id' }))
    return null
  }
  const user = isKick ? data.data?.[0] : data
  const id = String(user?.user_id ?? '')
  return /^\d{1,24}$/.test(id) ? { viewerId: provider + ':' + id, login: String(user.name ?? user.login ?? ''),
    ...(includeToken ? { token } : {}) } : null
}

export async function signIn(db, identity, linkedAccountId) {
  const { viewerId, login } = identity
  const accountId = linkedAccountId || randomId()
  const providerPrefix = viewerId.split(':', 1)[0] + ':'
  const now = Date.now()
  const session = randomId()
  const statements = []
  if (linkedAccountId) {
    // A verified OAuth identity may bring a standalone account or a detached login.
    statements.push(db.prepare('UPDATE account_identities SET account_id = ?, detached_at = NULL WHERE viewer_id = ? AND account_id != ? ' +
      'AND EXISTS (SELECT 1 FROM accounts WHERE id = ?) ' +
      'AND NOT EXISTS (SELECT 1 FROM account_identities target WHERE target.account_id = ? AND substr(target.viewer_id, 1, ?) = ?) ' +
      'AND (detached_at IS NOT NULL OR NOT EXISTS (SELECT 1 FROM account_identities sibling ' +
      'WHERE sibling.account_id = account_identities.account_id AND sibling.viewer_id != account_identities.viewer_id))')
      .bind(accountId, viewerId, accountId, accountId, accountId, providerPrefix.length, providerPrefix))
    statements.push(db.prepare('DELETE FROM web_sessions WHERE viewer_id = ? AND changes() = 1').bind(viewerId))
  }
  if (!linkedAccountId) {
    statements.push(db.prepare(
      'INSERT INTO accounts SELECT ?, ? WHERE NOT EXISTS (SELECT 1 FROM account_identities WHERE viewer_id = ?)'
    ).bind(accountId, now, viewerId))
  }
  statements.push(
    db.prepare('INSERT INTO account_identities (viewer_id, account_id, login) SELECT ?, ?, ? ' +
      'WHERE NOT EXISTS (SELECT 1 FROM account_identities WHERE account_id = ? AND viewer_id != ? AND substr(viewer_id, 1, ?) = ?) ' +
      'AND EXISTS (SELECT 1 FROM accounts WHERE id = ?) ' +
      'ON CONFLICT(viewer_id) DO UPDATE SET login = excluded.login, ' +
      'detached_at = CASE WHEN account_id = excluded.account_id THEN NULL ELSE detached_at END ' +
      'WHERE account_id = excluded.account_id OR (? IS NULL AND detached_at IS NULL)')
      .bind(viewerId, accountId, login, accountId, viewerId, providerPrefix.length, providerPrefix, accountId, linkedAccountId ?? null),
    db.prepare('DELETE FROM web_sessions WHERE expires_at <= ?').bind(now),
    db.prepare('INSERT INTO web_sessions (id, viewer_id, expires_at, login) ' +
      'SELECT ?, viewer_id, ?, login FROM account_identities WHERE viewer_id = ? AND detached_at IS NULL AND (? IS NULL OR account_id = ?)')
      .bind(await sessionKey(session), now + duration, viewerId, linkedAccountId ?? null, linkedAccountId ?? null)
  )
  // A fresh link must never share a generation with the deleted identity.
  statements.push(db.prepare('UPDATE erased_viewers SET generation = generation + 1 WHERE viewer_id = ? ' +
    'AND EXISTS (SELECT 1 FROM web_sessions WHERE id = ? AND viewer_id = ?) ' +
    'AND generation % 2 = 1').bind(viewerId, await sessionKey(session), viewerId))
  const result = await db.batch(statements)
  return result.at(-2).meta.changes === 1 ? session : null
}

export async function unlinkIdentity(db, accountId, viewerId) {
  const [update] = await db.batch([
    db.prepare('UPDATE account_identities SET detached_at = ? WHERE account_id = ? AND viewer_id = ? AND detached_at IS NULL ' +
      'AND EXISTS (SELECT 1 FROM account_identities other WHERE other.account_id = ? AND other.viewer_id != ? AND other.detached_at IS NULL)')
      .bind(Date.now(), accountId, viewerId, accountId, viewerId),
    db.prepare('DELETE FROM web_sessions WHERE viewer_id = ? AND EXISTS ' +
      '(SELECT 1 FROM account_identities WHERE account_id = ? AND viewer_id = ? AND detached_at IS NOT NULL)').bind(viewerId, accountId, viewerId)
  ])
  return update.meta.changes === 1
}

export async function eraseAccount(db, accountId) {
  const identities = 'SELECT viewer_id FROM account_identities WHERE account_id = ?'
  const statements = [
    db.prepare('INSERT INTO erased_viewers (viewer_id) ' + identities +
      ' ON CONFLICT(viewer_id) DO UPDATE SET generation = generation + 1').bind(accountId),
    db.prepare('INSERT OR IGNORE INTO erasure_devices SELECT community_id, viewer_id FROM viewer_progress WHERE viewer_id IN (' + identities + ')').bind(accountId),
    db.prepare(`UPDATE community_passive_progress
      SET payload = json_patch(payload, (SELECT json_group_object(viewer_id, NULL) FROM (${identities})))
      WHERE community_id IN (
        SELECT e.community_id FROM erasure_devices e WHERE e.viewer_id IN (${identities})
      )`).bind(accountId, accountId),
    db.prepare('DELETE FROM dex_seen WHERE account_id = ?').bind(accountId),
    ...['viewer_progress', 'viewer_movesets', 'viewer_held_items', 'shop_orders', 'web_game_actions', 'web_sessions', 'kick_messages']
      .map(table => db.prepare('DELETE FROM ' + table + ' WHERE viewer_id IN (' + identities + ')').bind(accountId)),
    db.prepare('DELETE FROM account_identities WHERE account_id = ?').bind(accountId),
    db.prepare('DELETE FROM accounts WHERE id = ?').bind(accountId)
  ]
  await db.batch(statements)
}

export async function authorizeUrl(provider, config, redirect, state, verifier, scope = 'user:read') {
  const isKick = provider === 'kick'
  if (provider === 'tiktok') {
    const url = new URL('https://www.tiktok.com/v2/auth/authorize/')
    url.search = new URLSearchParams({ client_key: config.id, scope: 'user.info.basic,user.info.profile',
      response_type: 'code', redirect_uri: redirect, state })
    return url.href
  }
  const url = new URL(isKick ? 'https://id.kick.com/oauth/authorize' : 'https://id.twitch.tv/oauth2/authorize')
  const params = new URLSearchParams({
    client_id: config.id, redirect_uri: redirect, response_type: 'code', scope: isKick ? scope : '', state
  })
  if (isKick) {
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)))
    params.set('code_challenge', btoa(String.fromCharCode(...hash)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', ''))
    params.set('code_challenge_method', 'S256')
  }
  url.search = params
  return url.href
}

