const ticker = document.querySelector('#ticker')
const lane = document.querySelector('.lane')
const notice = document.querySelector('#notice')
const seen = new Set()
const pending = []
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let animation
let nextAt = 0
let enabled = false
let language = 'en'

function display() {
  if (!enabled || animation || Date.now() < nextAt) return
  const text = pending.shift() ?? (language === 'es'
    ? 'Escribe !poke join para recibir tu inicial · !catch ball para capturar'
    : 'Type !poke join to get your starter · !catch ball to catch')
  notice.textContent = text
  if (reduced.matches) {
    nextAt = Date.now() + 6500
    return
  }
  animation = notice.animate([
    { transform: 'translateX(' + lane.clientWidth + 'px)' },
    { transform: 'translateX(-' + notice.offsetWidth + 'px)' }
  ], { duration: Math.max(6000, (lane.clientWidth + notice.offsetWidth) * 12), easing: 'linear' })
  animation.onfinish = () => { animation = undefined; display() }
}

async function poll() {
  try {
    const response = await fetch('/tiktok-notices/state', { signal: AbortSignal.timeout(3500) })
    if (!response.ok) throw Error()
    const state = await response.json()
    enabled = state.live
    language = state.language
    ticker.hidden = !enabled
    if (!enabled) {
      pending.length = 0
      animation?.cancel()
      animation = undefined
    }
    for (const item of state.messages) if (!seen.has(item.id)) {
      seen.add(item.id)
      pending.push(item.text)
    }
    while (pending.length > 8) pending.shift()
    while (seen.size > 64) seen.delete(seen.values().next().value)
    display()
  } catch {
    ticker.hidden = true
    enabled = false
  } finally { setTimeout(poll, 750) }
}

void poll()
