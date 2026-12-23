import { BrowserWindow } from 'electron'
import { createHash } from 'node:crypto'
import { appendFileSync, writeFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { kickChatIdentity, planKickRecovery } from './kick-recovery.js'
import { recognizedChatCommand } from './commands.js'

function parseObject(value) {
  if (value && typeof value === 'object') return value
  if (typeof value !== 'string' || value.length > 64_000) return null
  try { return JSON.parse(value) } catch { return null }
}

const fingerprint = value => createHash('sha256').update(String(value)).digest('hex').slice(0, 20)

export async function openKickChatProbe(channel, logFile, recovery, live) {
  const window = new BrowserWindow({
    title: 'Kick chat diagnostic',
    show: !live,
    width: 560,
    height: 720,
    webPreferences: { backgroundThrottling: !live, sandbox: true, contextIsolation: true, nodeIntegration: false, partition: 'kick-chat-probe' }
  })
  const { webContents } = window
  const page = 'https://kick.com/popout/' + encodeURIComponent(channel) + '/chat'
  webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  webContents.on('will-navigate', (event, url) => { if (url !== page) event.preventDefault() })
  writeFileSync(logFile, '')
  const record = (type, fields = {}) => appendFileSync(logFile, JSON.stringify({ at: Date.now(), type, ...fields }) + '\n')
  const historyRequests = new Set()
  const chatSubscriptions = new Map()
  let reloadTimer
  let watchdog
  let chatSocket, chatChannel
  let disconnectedAt
  let history = []
  let stopping = false
  const reconnect = () => {
    if (!live || stopping || reloadTimer) return
    disconnectedAt ??= live.now()
    live.onStatus(false)
    reloadTimer = setTimeout(() => {
      reloadTimer = undefined
      if (!window.isDestroyed()) window.webContents.reload()
    }, 1500)
  }
  function expectChatFrame() {
    if (!live || stopping) return
    clearTimeout(watchdog)
    watchdog = setTimeout(() => {
      chatSocket = undefined
      reconnect()
    }, chatSocket ? 75_000 : 15_000)
  }
  const recover = () => {
    if (!live || disconnectedAt === undefined || !chatSocket || !history.length) return
    const gap = { disconnectedAt, restoredAt: live.now(), encounter: live.encounter() }
    disconnectedAt = undefined
    for (const command of planKickRecovery(history, live.receivedIds(), gap)) live.onCommand(command)
    history = []
  }
  const journal = recovery && new DatabaseSync(recovery.journalFile)
  journal?.exec('CREATE TABLE IF NOT EXISTS observed (id TEXT PRIMARY KEY, source TEXT NOT NULL) STRICT')
  const observed = journal?.prepare('SELECT id FROM observed')
  const remember = journal?.prepare('INSERT OR IGNORE INTO observed VALUES (?, ?)')
  let frames = 0
  let tracedFrames = 0
  const started = Date.now()
  record('starting')
  webContents.debugger.on('detach', (_event, reason) => record('debugger-detached', { reason }))
  webContents.debugger.on('message', (_event, method, params) => {
    if ((recovery || live) && method === 'Network.responseReceived') {
      const address = new URL(params.response.url)
      if ((address.hostname === 'kick.com' || address.hostname.endsWith('.kick.com')) &&
          /^\/api\/v1\/chat\/\d+\/history$/.test(address.pathname) && params.response.status === 200) {
        historyRequests.add(params.requestId)
      }
    } else if (historyRequests.has(params.requestId) && method === 'Network.loadingFinished') {
      historyRequests.delete(params.requestId)
      if (params.encodedDataLength > 2_000_000) return
      webContents.debugger.sendCommand('Network.getResponseBody', { requestId: params.requestId })
        .then(({ body, base64Encoded }) => {
          if (window.isDestroyed()) return
          const decoded = base64Encoded ? Buffer.from(body, 'base64').toString('utf8') : body
          const payload = parseObject(decoded)
          const messages = Array.isArray(payload) ? payload : payload?.data?.messages ?? payload?.messages ?? payload?.data
          if (!Array.isArray(messages)) {
            record('history-shape', { fields: Object.keys(payload ?? {}) })
            return
          }
          if (live) {
            history = messages
            recover()
          }
          if (!recovery) return
          const candidates = planKickRecovery(messages, observed.all().map(row => row.id), recovery)
          for (const { id, command, sentAt } of candidates) {
            if (remember.run(id, 'recovered').changes) record('recovery-candidate', {
              command: command.split(' ')[0], message: fingerprint(id), sentAt
            })
          }
          record('history-checked', { count: messages.length, candidates: candidates.length })
        }).catch(error => record('history-error', { message: error.message }))
    } else if (method === 'Network.webSocketCreated') {
      record('socket-created', { host: new URL(params.url).hostname })
    } else if (method === 'Network.webSocketHandshakeResponseReceived') {
      record('connected', { status: params.response.status })
    } else if (method === 'Network.webSocketClosed') {
      record('disconnected')
      if (params.requestId === chatSocket) {
        chatSocket = undefined
        history = []
        clearTimeout(watchdog)
        reconnect()
      }
    } else if (method === 'Network.webSocketFrameSent' || method === 'Network.webSocketFrameReceived') {
      const { opcode, payloadData } = params.response
      if (params.requestId === chatSocket && method.endsWith('Received')) expectChatFrame()
      if (opcode !== 1 || payloadData.length > 64_000) return
      const outgoing = method.endsWith('Sent')
      for (const line of payloadData.split('\n')) {
        const frame = parseObject(line)
        if (!frame || typeof frame !== 'object') continue
        if (outgoing) {
          const channel = frame.subscribe?.channel
          if (typeof channel === 'string') {
            if (Number.isSafeInteger(frame.id) && /^chatrooms?[:_.]/i.test(channel)) {
              chatSubscriptions.set(params.requestId + ':' + frame.id, channel)
            }
            record('subscribe', {
              id: frame.id,
              channelKind: channel.replace(/\d+/g, '#').split(/[:.]/)[0]
            })
          }
          continue
        }
        frames++
        if (frame.subscribe && Number.isSafeInteger(frame.id)) {
          record('subscription-confirmed', { id: frame.id })
          const key = params.requestId + ':' + frame.id
          const subscribed = chatSubscriptions.get(key)
          if (subscribed && chatSubscriptions.delete(key)) {
            chatChannel = subscribed
            chatSocket = params.requestId
            expectChatFrame()
            live?.onStatus(true)
            recover()
          }
        }
        if (frame.error && Number.isSafeInteger(frame.id)) record('subscription-error', { id: frame.id, code: frame.error.code })
        const publication = frame.push?.pub?.data
        const body = parseObject(publication ?? frame.data ?? frame)
        const message = parseObject(body?.data ?? body)
        if (publication && tracedFrames++ < 15) {
          record('publication', {
            channelKind: String(frame.push?.channel ?? '').replace(/\d+/g, '#').split(/[:.]/)[0],
            fields: Object.keys(message ?? {}).filter(key => /^[a-zA-Z_]{1,30}$/.test(key)).slice(0, 15)
          })
        }
        const command = recognizedChatCommand(message?.content)
        const identity = kickChatIdentity(message)
        if (live && identity && params.requestId === chatSocket &&
            frame.push?.channel === chatChannel) live.onCommand(identity)
        if (!command) continue
        const userId = message.sender?.id ?? message.sender?.user_id
        const messageId = message.id ?? message.message_id
        if (remember && (typeof messageId !== 'string' || !remember.run(messageId, 'live').changes)) continue
        record('command', {
          command: command.split(' ')[0],
          user: userId == null ? null : fingerprint(userId),
          message: messageId == null ? null : fingerprint(messageId),
          sentAt: message.created_at ?? null
        })
      }
    }
  })
  window.on('closed', () => {
    stopping = true
    clearTimeout(reloadTimer)
    clearTimeout(watchdog)
    live?.onStatus(false)
    journal?.close()
    record('finished', { frames, elapsedMs: Date.now() - started })
  })
  try {
    await window.loadURL('about:blank')
    webContents.debugger.attach('1.3')
    let timer
    try {
      await Promise.race([
        webContents.debugger.sendCommand('Network.enable'),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error('Network debugger did not start')), 5000)
        })
      ])
    } finally {
      clearTimeout(timer)
    }
    record('network-enabled')
    webContents.on('did-finish-load', expectChatFrame)
    await window.loadURL(page)
    record('page-loaded')
    return window
  } catch (error) {
    record('page-error', { message: error.message })
    if (!window.isDestroyed()) window.close()
    throw error
  }
}
