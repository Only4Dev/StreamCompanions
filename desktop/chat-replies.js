export function createChatReplyQueue(send, { signal, now = Date.now, report = () => {} } = {}) {
  const pending = []
  let active = false
  signal?.addEventListener('abort', () => { pending.length = 0 }, { once: true })

  async function drain() {
    active = true
    try {
      while (pending.length && !signal?.aborted) {
        const { message, queuedAt } = pending.shift()
        const delay = now() - queuedAt
        if (delay > 20_000) {
          report('expired', delay)
          continue
        }
        const started = now()
        let status
        try {
          const result = await send(message)
          status = result === true || result === 'bot' || result === 'channel' ? 'sent' : result || 'failed'
        } catch {
          status = 'failed'
        }
        if (!signal?.aborted) report(status, delay, now() - started)
      }
    } finally {
      active = false
    }
  }

  return message => {
    if (!message || signal?.aborted) return
    if (pending.length >= 24) {
      pending.shift()
      report('queueFull')
    }
    pending.push({ message, queuedAt: now() })
    if (!active) void drain()
  }
}
