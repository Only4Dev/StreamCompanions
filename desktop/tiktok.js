import { TikTokLiveConnection, ControlEvent, WebcastEvent } from 'tiktok-live-connector'

export function readTikTokChat(login, { message, status, signal }) {
  let active
  let timer
  let stopped = false
  let retry = 0
  const seen = new Set()
  function schedule(connection, error) {
    if (active !== connection || stopped) return
    active = undefined
    status(false, error?.name)
    clearTimeout(timer)
    timer = setTimeout(connect, Math.min(60_000, 4_000 * 2 ** Math.min(retry++, 4)))
  }
  async function connect() {
    if (stopped) return
    const connection = new TikTokLiveConnection(login, {
      processInitialData: false,
      ...(process.env.STREAM_COMPANIONS_TIKTOK_SIGN_KEY ? { signApiKey: process.env.STREAM_COMPANIONS_TIKTOK_SIGN_KEY } : {})
    })
    active = connection
    connection.on(WebcastEvent.CHAT, event => {
      if (active !== connection || stopped) return
      const id = String(event.user?.id ?? event.user?.userId ?? '')
      const username = event.user?.displayId ?? event.user?.uniqueId
      const text = event.content ?? event.comment
      const messageId = String(event.common?.msgId ?? event.common?.messageId ?? event.msgId ?? '')
      if (!/^\d{1,24}$/.test(id) || typeof username !== 'string' || typeof text !== 'string' ||
          text.length > 500 || !messageId || seen.has(messageId)) return
      seen.add(messageId)
      if (seen.size > 2048) seen.delete(seen.values().next().value)
      message({ id: 'tiktok-chat:' + id, login: username, text })
    })
    connection.on(ControlEvent.ERROR, () => {})
    connection.on(ControlEvent.DISCONNECTED, () => schedule(connection))
    try {
      await connection.connect()
      if (active !== connection || stopped) { await connection.disconnect(); return }
      retry = 0
      status(true)
    } catch (error) {
      schedule(connection, error)
      await connection.disconnect().catch(() => {})
    }
  }
  function stop() {
    stopped = true
    clearTimeout(timer)
    const connection = active
    active = undefined
    if (connection) void Promise.resolve(connection.disconnect()).catch(() => {})
    signal.removeEventListener('abort', stop)
  }
  signal.addEventListener('abort', stop, { once: true })
  void connect()
  return stop
}
