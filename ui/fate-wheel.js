import { hatchDialog, revealHatches } from '/assets/hatch-player.js'

const wheel = document.querySelector('#wheel')
const disk = document.querySelector('#disk')
const needle = document.querySelector('#needle')
const options = document.querySelector('#options')
const outcome = document.querySelector('#outcome')
const rewardIcons = { levels: '🔻', egg: '🥚', money: '💰', shiny: '✨' }
wheel.insertAdjacentHTML('beforeend', hatchDialog(false))
const hatch = wheel.querySelector('dialog')
let current
let revealed = false
let hatched = false
const params = new URLSearchParams(location.search)
const preview = new URLSearchParams()
if (params.has('preview')) preview.set('preview', params.get('preview') || 'invalid')
if (params.has('start')) preview.set('start', params.get('start'))

function show(event) {
  const now = Date.now()
  wheel.classList.toggle('visible', Boolean(event && now < event.endAt - 550))
  if (!event) {
    if (hatch.open) hatch.close()
    return
  }
  if (current !== event.startAt) {
    current = event.startAt
    revealed = hatched = false
    outcome.textContent = ''
    options.replaceChildren()
    disk.replaceChildren()
    let start = 0
    let landing = 0
    const sectors = event.options.map(({ id, text, weight, color }, index) => {
      const end = start + weight
      if (index === event.selected) landing = (start + end) * 1.8
      const angle = (start + end) * Math.PI / 100
      const icon = document.createElement('span')
      icon.className = 'reward-icon'
      icon.setAttribute('aria-hidden', 'true')
      icon.textContent = rewardIcons[id] ?? ''
      icon.style.left = 50 + Math.sin(angle) * 32 + '%'
      icon.style.top = 50 - Math.cos(angle) * 32 + '%'
      disk.append(icon)
      const item = document.createElement('li')
      item.style.setProperty('--sector', color)
      item.textContent = (rewardIcons[id] ?? '') + ' ' + text + ' · ' + weight + '%'
      options.append(item)
      const sector = color + ' ' + start + '% ' + end + '%'
      start = end
      return sector
    })
    disk.style.background = 'conic-gradient(' + sectors.join(', ') + ')'
    needle.getAnimations().forEach(animation => animation.cancel())
    needle.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(' + (1800 + landing) + 'deg)' }], {
      duration: 5500, delay: 1500 - Math.max(0, now - event.startAt), fill: 'both', easing: 'cubic-bezier(.16,.62,.16,1)'
    })
  }
  if (now >= event.revealAt && !revealed) {
    revealed = true
    options.children[event.selected].classList.add('selected')
    outcome.textContent = event.options[event.selected].text
  }
  if (event.hatch && !hatched && now < event.endAt - 1000) {
    hatched = true
    void revealHatches(hatch, event.hatch, 'es')
  }
  if (hatch.open && now >= event.endAt - 550) hatch.classList.add('leaving')
  else hatch.classList.remove('leaving')
}

async function poll() {
  try {
    const response = await fetch('/fate-wheel/state?' + preview, { signal: AbortSignal.timeout(2500) })
    if (!response.ok) throw Error('Wheel unavailable')
    show(await response.json())
  } catch {
    show(null)
  }
  if (!preview.has('start') || Date.now() < Number(preview.get('start')) + 15_500) setTimeout(poll, 150)
}

poll()
