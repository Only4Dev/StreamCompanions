import { prizes } from '../ui/lucky-ball.js'
import { itemImage as iconFor } from './item-icons.js'
import { megaForms, megaName } from '../ui/megas.js'

const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char])

export function luckyBallPanel({ community, price, skin, inventory, balance, enabled, en }) {
  const eggs = inventory?.eggs ?? {}
  const step = 360 / prizes.length
  const gradient = 'conic-gradient(from ' + (-step / 2) + 'deg,' + prizes.map(({tier}, i) =>
    'var(--sector-' + tier + ') ' + i * step + 'deg ' + ((i + 1) * step - .6) + 'deg,var(--sector-divider) ' +
    ((i + 1) * step - .6) + 'deg ' + (i + 1) * step + 'deg').join(',') + ')'
  const position = (index, count, radius) => {
    const angle = index * Math.PI * 2 / count
    return 'left:' + (50 + Math.sin(angle) * radius) + '%;top:' + (50 - Math.cos(angle) * radius) + '%'
  }
  const sectors = prizes.map((prize, index) => '<div class="lucky-sector" style="' + position(index, prizes.length, 40) +
    '" data-name="' + escape(prize.name) + '" data-tier="' + prize.tier + '">' +
    (prize.icon ? '<img src="' + escape(iconFor(prize.icon)) + '" alt="">' : '<span>×</span>') +
    '<small>' + escape(prize.credits ? '+' + prize.credits : prize.name.match(/^\d[\d.]*/)?.[0] ?? '') + '</small></div>').join('')
  const lights = Array.from({length: 32}, (_, i) => '<i style="' + position(i, 32, 43.8) + ';--phase:' + (-i * .09) + 's"></i>').join('')
  const forms = (quantities, egg) => quantities.map(quantity => {
    const action = '/shop/buy?' + new URLSearchParams({ community, item: 'lucky-ball', order: crypto.randomUUID(), price, ...(egg ? { egg } : {}) })
    const disabled = !enabled || (egg ? (eggs[egg] ?? 0) < quantity : balance < price * quantity)
    const label = egg ? (en ? 'Open ' : 'Abrir ') + quantity : (en ? 'Spin ' : 'Girar ') + quantity + ' · $' + price * quantity
    return '<form method="post" action="' + escape(action) + '"' +
      (egg ? ' data-lucky-egg="' + egg + '" data-lucky-quantity="' + quantity + '"' :
        ' data-shop-buy data-shop-feature data-shop-product="lucky-ball" data-shop-price="' + price + '" data-egg-quantity="' + quantity + '"') +
      '><input type="hidden" name="quantity" value="' + quantity + '"><button data-buy="' + escape(label) + '"' + (disabled ? ' disabled' : '') + '>' + label + '</button></form>'
  }).join('')
  const stones = Object.entries(megaForms).map(([id, form]) => '<span data-stone="' + escape(id) + '" data-name="' +
    escape(megaName(form)) + '" data-icon="' + escape(iconFor(id)) + '"></span>').join('')
  return '<div data-local-panel="lucky" data-lucky-ball lang="' + (en ? 'en' : 'es') + '"><link rel="stylesheet" href="/assets/lucky-ball-v2.css">' +
    '<div class="lucky-wheel-column"><div class="lucky-wheel" aria-hidden="true" data-skin="' + escape(skin) + '"><div class="lucky-frame"></div><div class="lucky-rotor" style="background:' + gradient + '">' + sectors +
    '</div><div class="lucky-lights">' + lights + '</div><div class="lucky-hub"></div><div class="lucky-pointer"></div></div></div>' +
    '<div class="lucky-controls"><h2>Lucky Ball</h2><label><input type="checkbox" data-lucky-sound checked> ' + (en ? 'Sound' : 'Sonido') + '</label>' +
    '<div class="lucky-actions">' + forms([1, 5, 10]) + '</div><p data-lucky-credits>' +
    (inventory?.credits ? (en ? 'Extra spins saved: ' : 'Tiradas extra guardadas: ') + inventory.credits : '') + '</p>' +
    '<section class="lucky-eggs"><h3>Poké Eggs · <span data-lucky-count="normal">' + (eggs.normal ?? 0) + '</span></h3><div class="lucky-actions">' + forms([1, 5, 10], 'normal') +
    '</div><h3>Legendary Eggs · <span data-lucky-count="legendary">' + (eggs.legendary ?? 0) + '</span></h3><div class="lucky-actions">' +
    forms([1], 'legendary') + '</div></section></div><div hidden>' + stones + '</div>' +
    '<dialog class="lucky-result"><div data-lucky-result></div><button type="button">' + (en ? 'Next' : 'Siguiente') + '</button></dialog></div>'
}

export async function playLuckyBallReceipt(receipt) {
  const panel = document.querySelector('[data-lucky-ball]')
  if (!panel || panel.dataset.playing || !receipt?.spins?.length) return
  const rotor = panel.querySelector('.lucky-rotor')
  const dialog = panel.querySelector('dialog')
  const result = dialog.querySelector('[data-lucky-result]')
  const next = dialog.querySelector('button')
  const sectors = [...rotor.children]
  const sound = panel.querySelector('[data-lucky-sound]')
  const en = panel.lang === 'en'
  const audio = panel.luckyAudio
  const pointer = panel.querySelector('.lucky-pointer')
  function tick() {
    pointer.getAnimations().forEach(animation => animation.cancel())
    pointer.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(-10deg)' }, { transform: 'rotate(0deg)' }], 110)
    if (!sound.checked || audio?.state !== 'running') return
    const oscillator = audio.createOscillator()
    const volume = audio.createGain()
    oscillator.type = 'triangle'
    oscillator.frequency.value = 540
    volume.gain.setValueAtTime(.045, audio.currentTime)
    volume.gain.exponentialRampToValueAtTime(.001, audio.currentTime + .045)
    oscillator.connect(volume).connect(audio.destination)
    oscillator.start()
    oscillator.stop(audio.currentTime + .05)
  }
  async function rewardCue() {
    const buffer = await panel.luckyReward
    if (!buffer || !sound.checked || audio?.state !== 'running') return
    const source = audio.createBufferSource()
    const volume = audio.createGain()
    volume.gain.value = .8
    source.buffer = buffer
    source.connect(volume).connect(audio.destination)
    source.start()
  }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const names = []
  rotor.style.setProperty('--counter-turn', '0deg')
  let angle = 0
  panel.dataset.playing = '1'
  try {
    for (const [number, { index, stone, refund }] of receipt.spins.entries()) {
      const sector = sectors[index]
      if (!sector) continue
      const end = Math.ceil(angle / 360) * 360 + 2160 - index * 360 / sectors.length
      const motion = rotor.animate([{ transform: 'rotate(' + angle + 'deg)' }, { transform: 'rotate(' + end + 'deg)' }],
        { duration: reduce ? 0 : 2600, easing: 'cubic-bezier(.12,.72,.19,1)', fill: 'forwards' })
      if (!reduce) {
        let previous = -1
        const tickFrame = () => {
          if (motion.playState !== 'running') return
          const phase = motion.effect.getComputedTiming().progress ?? 0
          const rotation = angle + (end - angle) * phase
          rotor.style.setProperty('--counter-turn', -rotation + 'deg')
          const mark = Math.floor(rotation / (360 / sectors.length))
          if (previous >= 0 && mark !== previous) tick()
          previous = mark
          requestAnimationFrame(tickFrame)
        }
        requestAnimationFrame(tickFrame)
      }
      await motion.finished
      rotor.style.transform = 'rotate(' + end + 'deg)'
      motion.cancel()
      rotor.style.setProperty('--counter-turn', -end + 'deg')
      angle = end
      const stoneArt = stone && panel.querySelector('[data-stone="' + CSS.escape(stone) + '"]')
      const icon = stoneArt?.dataset.icon ?? sector.querySelector('img')?.src
      const prizeName = stoneArt?.dataset.name ?? sector.dataset.name
      const name = refund ? prizeName + ' · +$' + new Intl.NumberFormat(en ? 'en' : 'es').format(refund) : prizeName
      names.push(name)
      result.replaceChildren()
      result.dataset.tier = sector.dataset.tier
      if (icon) {
        const art = document.createElement('img')
        art.src = icon
        art.alt = ''
        result.append(art)
        void rewardCue()
      }
      const title = document.createElement('h3')
      title.textContent = name
      const progress = document.createElement('p')
      progress.textContent = (number + 1) + ' / ' + receipt.spins.length
      result.append(title, progress)
      next.textContent = en ? 'Next' : 'Siguiente'
      await new Promise(resolve => {
        dialog.addEventListener('close', resolve, { once: true })
        next.onclick = () => dialog.close()
        dialog.showModal()
      })
    }
    result.replaceChildren()
    const list = document.createElement('ul')
    for (const name of names) {
      const item = document.createElement('li')
      item.textContent = name
      list.append(item)
    }
    result.append(list)
    next.textContent = en ? 'Close' : 'Cerrar'
    dialog.showModal()
  } finally { delete panel.dataset.playing }
}
