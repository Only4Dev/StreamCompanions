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
  await events.getByName(type === 'shop-receipt' ? shopReceiptChannel(community) : community).fetch('https://events.internal/receipt', {
    method: 'POST', headers: { 'X-Receipt-Audience': receiptAudience(account) },
    body: JSON.stringify({ type, id })
  })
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
    const deviceV2 = path === '/device-v2'
    this.state.acceptWebSocket(server, path === '/viewer' ? [audience] : deviceV2 ? ['device-v2'] : [])
    if (deviceV2) server.serializeAttachment({ device: true, community: request.headers.get('X-Device-Community'), running: false })
    const protocol = deviceV2 ? 'sc-wake-v2' : path === '/device' ? 'sc-wake-v1' : path === '/pairing' ? 'sc-pair-v1' : null
    return new Response(null, { status: 101, webSocket: client, ...(protocol ? { headers: { 'Sec-WebSocket-Protocol': protocol } } : {}) })
  }
  webSocketMessage(socket, message) {
    const owner = socket.deserializeAttachment()
    if (owner?.device && (message === 'running' || message === 'paused')) {
      socket.serializeAttachment({ ...owner, running: message === 'running' })
      return
    }
    socket.close(1008, 'Receive only')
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
