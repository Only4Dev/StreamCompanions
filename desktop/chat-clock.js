// Remote time is sampled on the existing Kick queue response. Never adjust
// Windows time, persisted game deadlines or the timestamps of other subsystems.
export const commandLifetime = 15_000
export function freshChatTime(sent, now) {
  return Number.isSafeInteger(sent) && Number.isFinite(now) &&
    sent >= now - commandLifetime && sent <= now + 2000
}

export function createChatClock(tick = () => performance.now()) {
  const start = tick()
  let anchor
  let encounterStart
  const now = () => anchor ? anchor.server + (tick() - anchor.local) : NaN
  return {
    now,
    sample(server, started) {
      const end = tick()
      if (!Number.isSafeInteger(server) || server <= 0 || end < started || end - started > 6500) return false
      anchor = {server, local:(started + end) / 2}
      return true
    },
    encounter(active) { encounterStart = active ? tick() : undefined },
    check(time, command) {
      const current = now()
      if (!freshChatTime(time, current)) return 'stale'
      // Kick timestamps may have only whole-second precision.
      if (time + 999 < current - (tick() - start)) return 'before-session'
      if (command.split(' ',1)[0] === '!catch' && encounterStart !== undefined &&
          time + 999 < current - (tick() - encounterStart)) return 'before-encounter'
      return null
    }
  }
}
