export async function wakeDevice(events, community, message = 'wake') {
  if (!events) return
  await events.get(events.idFromName('orders:' + community))
    .fetch('https://events.internal/wake', { method: 'POST', body: message })
}

export const pairingChannel = (provider, hash) => 'pairing:' + provider + ':' + hash

export async function notifyPairing(events, provider, hash) {
  if (!events) return
  await events.getByName(pairingChannel(provider, hash))
    .fetch('https://events.internal/wake', { method: 'POST', body: 'paired' })
}

export async function deviceAvailable(events, community, row, ttl) {
  if (!row) return false
  if (!row.event_presence) return row.seen_at > Date.now() - ttl
  try {
    const response = await events?.getByName('orders:' + community).fetch('https://events.internal/presence')
    return response?.ok === true && (await response.json()).active === true
  } catch { return false }
}

export const receiptAudience = account => 'receipt:' + account
export const shopReceiptChannel = community => 'shop-receipts:' + community

export async function notifyWebReceipt(events, community, account, id, type = 'web-receipt') {
  await events.getByName(type === 'web-receipt' ? community : shopReceiptChannel(community)).fetch('https://events.internal/receipt', {
    method: 'POST', headers: { 'X-Receipt-Audience': receiptAudience(account) },
    body: JSON.stringify({ type, id })
  })
}

// One internal call per channel. Never send the envelope to a client socket.
// The sentinel audience also prevents older /receipt handlers from broadcasting.
const batchAudience = 'internal-batch-v1'
export async function notifyReceipts(events, community, rows, type = 'web-receipt') {
  if (!events || !rows.length) return
  if (rows.length === 1) return notifyWebReceipt(events, community, rows[0].account, rows[0].id, type)
  if (rows.length > 100) throw new RangeError('receipt batch')
  const channel = type === 'web-receipt' ? community : shopReceiptChannel(community)
  const response = await events.getByName(channel).fetch('https://events.internal/receipt', {
    method: 'POST', headers: { 'X-Receipt-Audience': batchAudience },
    body: JSON.stringify({ type, rows })
  })
  if (response?.headers?.get('X-Delivered-Batch') !== '1') {
    await Promise.allSettled(rows.map(row => notifyWebReceipt(events, community, row.account, row.id, type)))
  }
}

export class EncounterEvents {
  constructor(state, env) {
    this.state = state
    this.env = env
  }

  async fetch(request) {
    const path = new URL(request.url).pathname
    if (request.method === 'GET' && path === '/presence') {
      return Response.json({ active: this.state.getWebSockets('device-v2').some(socket =>
        socket.readyState === WebSocket.OPEN && socket.deserializeAttachment()?.running === true) })
    }
    if (request.method === 'POST') {
      const audience = request.headers.get('X-Receipt-Audience')
      if (path === '/receipt' && !audience) return new Response(null, { status: 400 })
      if (path === '/receipt' && audience === batchAudience) {
        const { type, rows } = await request.json()
        if (!['web-receipt','shop-receipt','progress-updated'].includes(type) ||
            !Array.isArray(rows) || rows.length > 100 ||
            rows.some(row => !row || typeof row.account !== 'string' || !row.account || typeof row.id !== 'string')) {
          return new Response(null, { status: 400 })
        }
        for (const { account, id } of rows) {
          const message = JSON.stringify({ type, id })
          for (const socket of this.state.getWebSockets(receiptAudience(account))) {
            try { socket.send(message) } catch { try { socket.close(1011, 'Reconnect') } catch {} }
          }
        }
        return new Response(null, { status: 204, headers: { 'X-Delivered-Batch': '1' } })
      }
      const update = await request.text()
      const sockets = path === '/receipt' ? this.state.getWebSockets(audience) : this.state.getWebSockets()
      for (const socket of sockets) {
        try { socket.send(update) } catch { socket.close(1011, 'Reconnect') }
      }
      return new Response(null, { status: 204 })
    }
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return new Response(null, { status: 426 })
    const [client, server] = Object.values(new WebSocketPair())
    const audience = request.headers.get('X-Receipt-Audience')
    if (path === '/viewer' && !audience) return new Response(null, { status: 400 })
    const bot = path === '/device-v3'
    const deviceV2 = bot || path === '/device-v2'
    this.state.acceptWebSocket(server, path === '/viewer' ? [audience] : deviceV2 ? ['device-v2'] : [])
    // Subscribe first so a receipt cannot slip between the snapshot and registration.
    if (path === '/viewer' && request.headers.has('X-Initial-State')) {
      this.state.waitUntil(this.initialState(request.headers, server).catch(() => {
        // Disconnected clients and failed snapshots use the existing HTTP recovery path.
      }))
    }
    if (deviceV2) server.serializeAttachment({ device: true, community: request.headers.get('X-Device-Community'), running: false })
    if (bot) {
      const session = crypto.randomUUID()
      server.serializeAttachment({...server.deserializeAttachment(), key:request.headers.get('X-Device-Key'), session, seq:0})
      server.send(JSON.stringify({type:'bot-ready',session}))
    }
    const protocol = bot ? 'sc-wake-v3' : deviceV2 ? 'sc-wake-v2' : path === '/device' ? 'sc-wake-v1' : path === '/pairing' ? 'sc-pair-v1' : null
    return new Response(null, { status: 101, webSocket: client, ...(protocol ? { headers: { 'Sec-WebSocket-Protocol': protocol } } : {}) })
  }
  webSocketMessage(socket, message) {
    const owner = socket.deserializeAttachment()
    if (owner?.device && (message === 'running' || message === 'paused')) {
      socket.serializeAttachment({ ...owner, running: message === 'running' })
      return
    }
    if (owner?.device && owner.session && owner.key && typeof message === 'string' && message.length <= 4096) {
      let frame
      try { frame = JSON.parse(message) } catch {}
      if (frame?.type === 'bot' && frame.session === owner.session && Number.isSafeInteger(frame.seq) &&
          frame.seq > 0 && typeof frame.message === 'string' && frame.message.trim() && frame.message.length <= 500 &&
          Array.isArray(frame.platforms) && frame.platforms.length >= 1 && frame.platforms.length <= 2 &&
          new Set(frame.platforms).size === frame.platforms.length &&
          frame.platforms.every(p => p === 'twitch' || p === 'kick')) {
        if (frame.seq <= owner.seq) return
        if (frame.seq === owner.seq + 1) {
          // Claim before the first await. Survives hibernation with the socket.
          socket.serializeAttachment({...owner,seq:frame.seq})
          return this.forwardBot(socket,owner,frame)
        }
      }
    }
    socket.close(1008, 'Receive only')
  }

  async forwardBot(socket, owner, frame) {
    const results = {}
    try {
      const device = await this.env.DB.prepare('SELECT community_id, key_hash FROM devices WHERE key_hash = ? AND community_id = ? AND revoked_at IS NULL')
        .bind(owner.key,owner.community).first()
      if (!device) { socket.close(1008,'Device revoked'); return }
      await Promise.all(frame.platforms.map(async platform => {
        try {
          const response = await this.deliverBot(platform,frame.message,device)
          results[platform] = response.ok ? 'bot' : (await response.json().catch(()=>null))?.reason || 'failed'
        } catch { results[platform] = 'failed' }
      }))
    } catch { /* No retries on an ambiguous failure. */ }
    try { socket.send(JSON.stringify({type:'bot-ack',session:owner.session,seq:frame.seq,results})) } catch {}
  }

  async webSocketClose(socket) {
    socket.close()
    const owner = socket.deserializeAttachment()
    if (!owner?.community || !this.env?.DB || this.state.getWebSockets('device-v2').some(other =>
      other !== socket && other.readyState === WebSocket.OPEN)) return
    await this.env.DB.prepare('UPDATE community_stream_status SET disconnected = 1 WHERE community_id = ? AND event_presence = 1 AND disconnected = 0')
      .bind(owner.community).run()
  }
}
