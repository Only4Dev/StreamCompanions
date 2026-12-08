const params = new URLSearchParams(location.search)
const english = params.get('lang') === 'en'
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
document.body.dataset.side = params.get('side') === 'right' ? 'right' : 'left'
const card = document.querySelector('.reward')
const player = card.querySelector('.player')
const message = card.querySelector('.message')
const queue = []
let busy = false

function enqueue(alert) {
  if (queue.length >= 512) return
  queue.push(alert)
  if (!busy) showNext()
}

async function showNext() {
  const alert = queue.shift()
  if (!alert) {
    busy = false
    card.hidden = true
    return
  }
  busy = true
  player.textContent = alert.name
  message.textContent = alert.kind === 'raid-stone'
    ? (english ? ' got a Raw Mega Stone in the raid!' : ' obtuvo una Mega Piedra en bruto en la incursión!')
    : english
    ? ' got ' + alert.reward + (alert.kind === 'egg' ? ' from an egg!' : ' from Lucky Ball!')
    : ' obtuvo ' + alert.reward + (alert.kind === 'egg' ? ' en un huevo!' : ' en la ruleta!')
  card.hidden = false
  const side = document.body.dataset.side === 'right' ? '110%' : '-110%'
  const outside = { opacity: 0, transform: reducedMotion.matches ? 'none' : 'translateX(' + side + ')' }
  const inside = { opacity: 1, transform: 'translateX(0)' }
  await card.animate([outside, inside], { duration: 450, easing: 'cubic-bezier(.2,.8,.2,1)' }).finished
  await new Promise(resolve => setTimeout(resolve, 10_000))
  await card.animate([inside, outside], { duration: 380, easing: 'ease-in', fill: 'forwards' }).finished.then(animation => {
    card.hidden = true
    animation.cancel()
  })
  setTimeout(showNext, 200)
}

if (params.has('preview')) {
  enqueue({ kind: 'egg', name: 'Only4G', reward: 'Rayquaza' })
  enqueue({ kind: 'wheel', name: 'Luna', reward: 'Shiny Dust' })
  enqueue({ kind: 'raid-stone', name: 'Nova' })
} else {
  const events = new EventSource('/legendary-rewards/events')
  events.onmessage = ({ data }) => enqueue(JSON.parse(data))
}
