import { recognizedChatCommand } from './commands.js'

const recoverable = new Set(['!balls', '!summon', '!summonshiny', '!catch'])
const idPattern = /^[a-z0-9_-]{1,80}$/i

export function kickChatIdentity(message) {
  if (message?.sender?.is_bot === true || message?.sender?.is_anonymous === true) return null
  const id = message?.id ?? message?.message_id
  const userId = String(message?.sender?.id ?? message?.sender?.user_id ?? '')
  const sentAt = Date.parse(message?.created_at)
  const command = recognizedChatCommand(message?.content)
  if (typeof id !== 'string' || !idPattern.test(id) || !/^\d{1,24}$/.test(userId) ||
      !Number.isFinite(sentAt) || !command) return null
  return { id, userId, sentAt, command, displayName: String(message.sender.username ?? '').slice(0, 100) }
}

export function planKickRecovery(messages, receivedIds, { disconnectedAt, restoredAt, encounter }) {
  if (!Number.isFinite(disconnectedAt) || !Number.isFinite(restoredAt) ||
      restoredAt < disconnectedAt || restoredAt - disconnectedAt > 60_000) return []
  const queued = new Set(receivedIds)
  const candidates = []
  for (const source of messages.slice(0, 200)) {
    const message = kickChatIdentity(source)
    if (!message) continue
    const { id, sentAt, command } = message
    const action = command.split(' ', 1)[0]
    if (!recoverable.has(action) || sentAt < disconnectedAt || sentAt > restoredAt) continue
    if (action === '!catch' && (!encounter?.id || sentAt < encounter.openedAt ||
        sentAt >= encounter.catchUntil || restoredAt >= encounter.catchUntil)) continue
    if (queued.has(id)) continue
    queued.add(id)
    candidates.push({ ...message, ...(action === '!catch' ? { encounterId: encounter.id } : {}) })
  }
  return candidates.sort((first, second) => first.sentAt - second.sentAt)
}
