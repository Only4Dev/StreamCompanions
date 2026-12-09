import { shopItems } from '/ui/shop.js'
import { rawMegaStoneInfo } from '/ui/megas.js'
import { hatchDialog, revealHatches } from '/assets/hatch-player.js'
import { watchLocalState } from '/ui/local-state.js'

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

function rewardText(option, language) {
  if (!option.action) return option.text
  const english = language === 'en'
  const words = { money: 'Pokédólares', candy: english ? 'Rare Candy' : 'Caramelos raros',
    vitamins: english ? 'Vitamins' : 'Vitaminas', tm: english ? 'TM Disks' : 'Discos TM' }
  const name = words[option.item] ?? (option.item === 'raw-mega-stone' ? rawMegaStoneInfo : shopItems[option.item])?.names[Number(english)] ?? option.item
  return (option.action === 'take' ? (english ? 'Removed ' : 'Quitó ') : (english ? 'Awarded ' : 'Entregó ')) +
    option.amount.toLocaleString(language) + ' ' + name
}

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
    const sectors = event.options.map((option, index) => {
      const { id, weight, color } = option
      const text = rewardText(option, event.language ?? 'es')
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
    outcome.textContent = rewardText(event.options[event.selected], event.language ?? 'es')
  }
  if (event.hatch && !hatched && now < event.endAt - 1000) {
    hatched = true
    void revealHatches(hatch, event.hatch, 'es')
  }
  if (hatch.open && now >= event.endAt - 550) hatch.classList.add('leaving')
  else hatch.classList.remove('leaving')
}

let animationTimers = []
function scheduleWheel(event) {
  for (const timer of animationTimers) clearTimeout(timer)
  animationTimers = []
  show(event)
  if (event) {
    const now = Date.now()
    for (const at of [event.revealAt, event.endAt - 550, event.endAt]) {
      if (at > now) animationTimers.push(setTimeout(() => show(at === event.endAt ? null : event), at - now))
    }
  }
}

watchLocalState('/fate-wheel/state?' + preview, scheduleWheel, () => scheduleWheel(null))
