import { randomUUID } from 'node:crypto'

export function startCloudSync({ progress, url, token, onStatus, onAnalytics = () => {}, interval = 5_000 }) {
  const endpoint = new URL('/api/sync', url)
  if (endpoint.protocol !== 'https:' || !/^[0-9a-f]{64}$/.test(token)) {
    throw new Error('Configuración de sincronización inválida')
  }
  const controller = new AbortController()
  let sending = false
  let timer
  let retryDelay = interval
  let supportsPassive = true
  let activeRun
  let urgent = false
  function launch() {
    urgent = false
    activeRun = run().finally(() => { activeRun = undefined })
    return activeRun
  }
  function schedule(delay) {
    if (sending || controller.signal.aborted) return
    if (timer && delay !== 0) return
    clearTimeout(timer)
    timer = setTimeout(() => {
      timer = undefined
      void launch()
    }, delay)
  }
  async function post({ viewers, passive = [] }) {
    const batchId = randomUUID()
    const notify = progress.urgentIds?.([...viewers, ...passive]) ?? []
    const body = JSON.stringify({ viewers, ...(passive.length ? { passive } : {}), ...(notify.length ? { notify } : {}) })
    const started = performance.now()
    onAnalytics('progress_send', { batchId, snapshots: viewers.length, patches: passive.length,
      fields: [...new Set([...viewers, ...passive].flatMap(Object.keys))].sort(), bytes: Buffer.byteLength(body) })
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        redirect: 'error',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body,
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8000)])
      })
      onAnalytics('progress_http', { batchId, status: response.status, durationMs: Math.round(performance.now() - started) })
      return response
    } catch (error) {
      onAnalytics('progress_http', { batchId, error: error.name, durationMs: Math.round(performance.now() - started) })
      throw error
    }
  }

  async function run() {
    if (sending || controller.signal.aborted) return
    const viewers = progress.pending(supportsPassive ? 100 : 10)
    if (!viewers.length) {
      onStatus('Sincronización al día')
      return
    }
    sending = true
    let nextDelay
    try {
      let passive = supportsPassive ? viewers.map(viewer => progress.passivePatch(viewer)).filter(Boolean) : []
      if (viewers.length > 10 && passive.length !== viewers.length) {
        viewers.length = 10
        passive = passive.filter(patch => viewers.some(viewer => viewer.id === patch.id))
      }
      const snapshots = viewers.filter(viewer => !passive.some(patch => patch.id === viewer.id))
      const response = await post({ viewers: snapshots, ...(passive.length ? { passive } : {}) })
      let received = []
      if (response.ok) {
        const result = await response.json()
        if (!Array.isArray(result.received)) throw new Error('confirmación inesperada')
        received = result.received
        supportsPassive = result.passive === true
      } else if (passive.length && (response.status === 400 || response.status === 404)) {
        supportsPassive = false
      } else throw new Error('HTTP ' + response.status)

      const matches = (item, ack) => ack?.id === item.id && ack.revision === item.revision
      if (passive.length) {
        // Full snapshots also recover a revision gap or an older Worker after a rollback.
        const missing = viewers.filter(viewer => !received.some(ack => matches(viewer, ack)))
        for (let index = 0; index < missing.length; index += 10) {
          const fallback = await post({ viewers: missing.slice(index, index + 10) })
          if (!fallback.ok) throw new Error('HTTP ' + fallback.status)
          const result = await fallback.json()
          if (!Array.isArray(result.received)) throw new Error('confirmación inesperada')
          received.push(...result.received)
        }
      }
      if (received.length !== viewers.length || !viewers.every(item => received.some(ack => matches(item, ack)))) {
        throw new Error('confirmación inesperada')
      }
      if (controller.signal.aborted) return
      progress.acknowledge(viewers)
      onAnalytics('progress_ack', { viewers: received.length })
      retryDelay = interval
      const pending = progress.hasPending()
      if (pending) nextDelay = Math.min(100, interval)
      onStatus(pending ? 'Hay cambios pendientes' : 'Sincronización al día')
    } catch (error) {
      if (!controller.signal.aborted) {
        nextDelay = retryDelay
        retryDelay = Math.min(60_000, retryDelay * 2)
        onStatus('Cambios pendientes de sincronizar (' + error.message + ')')
      }
    } finally {
      sending = false
      if (urgent && retryDelay === interval) schedule(0)
      else if (nextDelay !== undefined) schedule(nextDelay)
    }
  }
  const unsubscribe = progress.onPending(immediate => {
    if (immediate) urgent = true
    schedule(immediate ? 0 : interval)
  })
  void launch()
  const stop = () => {
    controller.abort()
    unsubscribe()
    clearTimeout(timer)
  }
  stop.flush = async () => {
    const deadline = Date.now() + 10_000
    do {
      clearTimeout(timer)
      timer = undefined
      await (activeRun ?? launch())
    } while (progress.hasPending() && retryDelay === interval && Date.now() < deadline && !controller.signal.aborted)
    return !progress.hasPending()
  }
  return stop
}
