import { BrowserWindow } from 'electron'
import { createHash } from 'node:crypto'
import { appendFileSync, writeFileSync } from 'node:fs'
import { recognizedChatCommand } from './commands.js'

function parseObject(value) {
  if (value && typeof value === 'object') return value
  if (typeof value !== 'string' || value.length > 64_000) return null
  try { return JSON.parse(value) } catch { return null }
}

const fingerprint = value => createHash('sha256').update(String(value)).digest('hex').slice(0, 20)

export async function openKickChatProbe(channel, logFile) {
  const window = new BrowserWindow({
    title: 'Kick chat diagnostic',
    width: 560,
    height: 720,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, partition: 'kick-chat-probe' }
  })
  const { webContents } = window
  const page = 'https://kick.com/popout/' + encodeURIComponent(channel) + '/chat'
  webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  webContents.on('will-navigate', (event, url) => { if (url !== page) event.preventDefault() })
  writeFileSync(logFile, '')
  const record = (type, fields = {}) => appendFileSync(logFile, JSON.stringify({ at: Date.now(), type, ...fields }) + '\n')
  let frames = 0
  const started = Date.now()
  webContents.debugger.attach('1.3')
  webContents.debugger.on('message', (_event, method, params) => {
    if (method === 'Network.webSocketHandshakeResponseReceived') {
      record('connected', { status: params.response.status })
    } else if (method === 'Network.webSocketClosed') {
      record('disconnected')
    } else if (method === 'Network.webSocketFrameReceived') {
      const frame = parseObject(params.response?.payloadData)
      frames++
      const message = parseObject(frame?.data ?? frame)
      const command = recognizedChatCommand(message?.content)
      if (!command) return
      const userId = message.sender?.id ?? message.sender?.user_id
      const messageId = message.id ?? message.message_id
      record('command', {
        command: command.split(' ')[0],
        user: userId == null ? null : fingerprint(userId),
        message: messageId == null ? null : fingerprint(messageId),
        sentAt: message.created_at ?? null
      })
    }
  })
  window.on('closed', () => record('finished', { frames, elapsedMs: Date.now() - started }))
  try {
    await webContents.debugger.sendCommand('Network.enable')
    await window.loadURL(page)
    record('page-loaded')
  } catch (error) {
    record('page-error')
    window.close()
    throw error
  }
}
