import { drawScene, drawBehind, drawFront, effectScale } from './ornaments.js'
import { level, maxLevel, xpAtLevel } from './levels.js'
import { drawArea, drawBattleContact, drawChannel, drawClash, drawDigMound, drawField, drawHyper, drawOngoing, drawPoisonHazard, drawProjectile, drawStatus, drawTarget, drawUltimate } from '../dev/battle-vfx.js'
import { battleFxColor, createBattleParticles, drawBarrier, drawImpact, drawMeleeVolume, drawMoveCue, drawPiercingBeam, drawSpellProjectile,
  drawStageAura, drawStageMarks, drawStatusParticles } from './battle-fx.js'
import { drawEarthImpact, drawElementalUltimate, drawFrozenShell, drawRainLayers, drawWarp } from './battle-elemental.js'
import { drawSignatureCue, drawSignatureImpact, drawSignatureProjectile } from './battle-signatures.js'

const images = new Map()

export { level }

export const companionWidth = 1920
export const companionHeight = 1080
export const companionStripHeight = 550
export const companionFloor = height => height - Math.min(105, Math.round(height * .19))
const scales = new Map()

const battleClipFallbacks = {
  Run: ['Walk', 'Charge'], Walk: ['Run'], Sleep: [], Hurt: ['Idle'],
  Faint: ['Hurt'], Shoot: ['Special0', 'Attack'], Special0: ['Shoot', 'Attack'],
  Attack: ['Strike', 'Charge', 'Shoot']
}

export function battleClip(animations, motion, kind) {
  const fallbacks = battleClipFallbacks[motion] ?? (kind === 'rush' ? ['Strike', 'Attack'] : ['Attack', 'Shoot'])
  return [motion, ...fallbacks, 'Idle', 'Walk'].map(name => animations?.[name]).find(Boolean)
}

function loadImage(animation) {
  if(animation.bitmap)return animation.bitmap
  let cached = images.get(animation.url)
  if (!cached || (cached.retryAt !== Infinity && cached.retryAt <= Date.now())) {
    const attempt = (cached?.attempt ?? -1) + 1
    const image = new Image()
    cached = { image, attempt, retryAt: Infinity }
    image.onerror = () => { cached.retryAt = Date.now() + Math.min(30_000, 3000 * 2 ** attempt) }
    images.set(animation.url, cached)
    const separator = animation.url.includes('?') ? '&' : '?'
    image.src = attempt ? animation.url + separator + 'retry=' + Date.now() : animation.url
  }
  const { image } = cached
  return image.complete && image.naturalWidth ? image : null
}

export function warmBattleSprites(animations) {
  for (const key of ['Idle', 'Walk', 'Run', 'Attack', 'Shoot', 'Special0', 'Hurt', 'Faint']) {
    if (animations?.[key]) loadImage(animations[key])
  }
}

function readyClip(clip, animations) {
  return [clip, animations?.Idle, animations?.Walk].find(candidate => candidate && (candidate.packed || loadImage(candidate)))
}

const ornamentBounds=new Map()
function poseScale(reference,scale){
  if(!reference)return scale/3
  const packed=reference.packed?.[reference.rows===1?0:2]?.[0]
  const bounds=ornamentBounds.get(reference.url)
  return effectScale(packed?.[3] || bounds?.width || reference.packedWidth || 24,
    packed?.[4] || reference.packedHeight || bounds?.height || 24,spriteScale(reference,scale))
}
function companionScale(reference) {
  if (!reference) return 3
  if (scales.has(reference.url)) return scales.get(reference.url)
  const packedHeight = reference.packedHeight || reference.packed?.[reference.rows === 1 ? 0 : 2]?.[0]?.[4]
  if (packedHeight) return Math.max(3, Math.min(5, Math.ceil(48 / packedHeight)))
  const image = loadImage(reference)
  if (!image) return 3
  const { width, height, rows } = reference
  const sample = document.createElement('canvas')
  sample.width = width
  sample.height = height
  const context = sample.getContext('2d')
  context.drawImage(image, 0, rows === 1 ? 0 : height * 2, width, height, 0, 0, width, height)
  const pixels = context.getImageData(0, 0, width, height).data
  let top = height
  let bottom = -1, left=width, right=0
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (pixels[(y * width + x) * 4 + 3]) {
        top = Math.min(top, y)
        bottom = y
        left=Math.min(left,x)
        right=Math.max(right,x)
      }
    }
  }
  const visibleHeight = bottom - top + 1
  const scale = visibleHeight > 0 ? Math.max(3, Math.min(5, Math.ceil(48 / visibleHeight))) : 3
  ornamentBounds.set(reference.url,{width:right-left+1,height:visibleHeight})
  scales.set(reference.url, scale)
  return scale
}

export function spriteScale(animation, scale) {
  if (!/\/Static\.(?:png|webp)$/.test(animation?.url ?? '')) return scale
  return scale * Math.min(1, 40 / Math.max(animation.width, animation.height))
}

export function drawBossLift(context, x, y, lift) {
  if (!(lift > 0)) return
  context.save()
  context.strokeStyle = '#ffe8aa'
  context.shadowColor = '#ffbf68'
  context.shadowBlur = 12
  context.lineWidth = 2
  context.globalAlpha *= Math.min(.65, lift / 46)
  for (const size of [1, .72]) {
    context.beginPath()
    context.ellipse(x, y, (52 + lift * .7) * size, (9 + lift * .15) * size, 0, 0, Math.PI * 2)
    context.stroke()
  }
  context.restore()
}

export function giantBossHeight(floor, multiplier = 4) {
  return Math.min(560, floor * Math.min(.84, Math.max(.66, .76 * multiplier / 4)))
}

const frameBounds = new WeakMap()
const bossClipBounds = new WeakMap()
function cachedFrames(image) {
  let frames = frameBounds.get(image)
  if (!frames) { frames = new Map(); frameBounds.set(image, frames) }
  return frames
}

function opaqueBounds(pixels, width, height, stride, offset, horizontal) {
  let top = height
  let bottom = 0
  let left = width
  let right = 0
  for (let scan = 0; scan < height; scan++) {
    for (let x = 0; x < width; x++) if (pixels[(offset + scan * stride + x) * 4 + 3]) {
      top = Math.min(top, scan)
      bottom = scan + 1
      left = Math.min(left, x)
      right = Math.max(right, x + 1)
      if (!horizontal) break
    }
  }
  return bottom ? { top, bottom, left, right, visible: true } :
    { top: 0, bottom: height, left: 0, right: width, visible: false }
}

function visibleFrame(image, frame, row, width, height, horizontal = false) {
  const frames = cachedFrames(image)
  const key = horizontal ? [frame, row, width, height, true].join(':') : frame * width + row * height * image.naturalWidth
  if (frames.has(key)) return frames.get(key)
  const sample = document.createElement('canvas')
  sample.width = width
  sample.height = height
  const context = sample.getContext('2d', { willReadFrequently: true })
  context.drawImage(image, frame * width, row * height, width, height, 0, 0, width, height)
  const pixels = context.getImageData(0, 0, width, height).data
  const bounds = opaqueBounds(pixels, width, height, width, 0, true)
  frames.set(key, bounds)
  return bounds
}

function bossClipSize(image, animation) {
  const cached = bossClipBounds.get(animation)
  if (cached?.image === image) return cached
  const { width, height, rows, durations } = animation
  const sheet = document.createElement('canvas')
  sheet.width = width * durations.length
  sheet.height = height * rows
  const context = sheet.getContext('2d', { willReadFrequently: true })
  context.drawImage(image, 0, 0)
  const pixels = context.getImageData(0, 0, sheet.width, sheet.height).data
  const frames = cachedFrames(image)
  const poses = []
  for (const row of rows === 1 ? [0] : [0, 2, 6]) {
    for (let frame = 0; frame < durations.length; frame++) {
      const pose = opaqueBounds(pixels, width, height, sheet.width, row * height * sheet.width + frame * width, true)
      frames.set([frame, row, width, height, true].join(':'), pose)
      if (pose.visible) poses.push({ ...pose, row, frame })
    }
  }
  const heights = poses.map(({ top, bottom }) => bottom - top).sort((a, b) => a - b)
  const body = { image, height: heights[Math.floor(heights.length / 2)] ?? height,
    tallest: heights.at(-1) ?? height, width: Math.max(1, ...poses.map(({ left, right }) => right - left)), fallback: poses[0] }
  bossClipBounds.set(animation, body)
  return body
}

// Cache only visible tinted frames. Shared by desktop, browser source and combat.
const palettes=new Map()
function paletteContext(target,code){
  return {
    imageSmoothingEnabled:target.imageSmoothingEnabled,filter:target.filter,shadowBlur:target.shadowBlur,
    drawImage(image,x,y,w,h,dx,dy,dw,dh){
      const key=[code,x,y,w,h].join('/')
      let frames=palettes.get(image)
      if(!frames){
        if(palettes.size>=32)palettes.delete(palettes.keys().next().value)
        palettes.set(image,frames=new Map())
      }
      let tile=frames.get(key)
      if(!tile){
        if(frames.size>=64)frames.delete(frames.keys().next().value)
        tile=document.createElement('canvas')
        tile.width=w
        tile.height=h
        const ctx=tile.getContext('2d')
        ctx.filter=code===-1?'grayscale(1) sepia(1) hue-rotate(225deg) saturate(4) brightness(.75)':'hue-rotate('+((code*137.508)%360)+'deg) saturate(1.45)'
        ctx.drawImage(image,x,y,w,h,0,0,w,h)
        ctx.filter='none'
        ctx.globalCompositeOperation='source-atop'
        ctx.fillStyle='hsla('+((code*137.508)%360)+',92%,57%,0.16)'
        ctx.fillRect(0,0,w,h)
        frames.set(key,tile)
      }
      target.drawImage(tile,0,0,w,h,dx,dy,dw,dh)
    }
  }
}

export function sprite(context, animation, x, y, direction, elapsed, still = false, scale = 2, once = false, grounded = false, placement, palette) {
  if (!animation) return false


  if(palette)context=paletteContext(context,palette)
  const { width, height, durations, rows } = animation
  let drawScale = spriteScale(animation, scale)
  const total = durations.reduce((sum, duration) => sum + duration, 0)
  const ticks = Math.floor(elapsed * 60 / 1000)
  let clock = still ? 0 : once ? Math.min(ticks, total - 1) : ticks % total
  let frame = 0
  while (frame < durations.length - 1 && clock >= durations[frame]) {
    clock -= durations[frame++]
  }
  let row = rows === 1 ? 0 : direction < 0 ? 6 : direction > 0 ? 2 : 0

  // Offline pages keep the original frame origin, including transparent margins.
  const packed = !placement?.bossHeight && animation.packed?.[row]?.[frame]
  if (packed) {
    if (!packed.length) return true
    const [page,sx,sy,w,h,left,top] = packed
    if (placement) {
      drawScale = Math.min(drawScale, Math.max(1, y - placement.headroom) / h)
      placement.top = y - h * drawScale
    }
    const dx = Math.round(x - width * drawScale / 2)
    const dy = Math.round(y - (grounded ? top+h : height/2) * drawScale)
    if(placement&&grounded)placement.top=dy+top*drawScale
    context.drawImage(page,sx,sy,w,h,dx+left*drawScale,dy+top*drawScale,w*drawScale,h*drawScale)
    return true
  }
  const image = loadImage(animation)
  if (!image) return false
  const body = placement?.bossHeight && grounded ? bossClipSize(image, animation) : null
  let bounds = grounded ? visibleFrame(image, frame, row, width, height, Boolean(body)) : null
  if (body) {
    if (!bounds.visible && body.fallback) {
      bounds = body.fallback
      row = bounds.row
      frame = bounds.frame
    }
    drawScale = Math.min(placement.bossHeight / body.height, (placement.floor - 18) / body.tallest, placement.viewportWidth * .72 / body.width)
    const leftEdge = (width / 2 - bounds.left) * drawScale
    const rightEdge = (bounds.right - width / 2) * drawScale
    x = Math.max(leftEdge + 8, Math.min(placement.viewportWidth - rightEdge - 8, x))
    const drawnHeight = (bounds.bottom - bounds.top) * drawScale
    y = Math.min(placement.floor, Math.max(y, drawnHeight + 18))
    placement.top = y - drawnHeight
  } else if (placement && bounds) {
    const drawnHeight = Math.max(1, bounds.bottom - bounds.top)
    drawScale = Math.min(drawScale, Math.max(1, y - placement.headroom) / drawnHeight)
    placement.top = y - drawnHeight * drawScale
  }
  const anchor = bounds?.bottom ?? height / 2
  const dx = Math.round(x - width * drawScale / 2)
  const dy = Math.round(y - anchor * drawScale)
  // Retain the original pixel grid and the full quad for filtered poses.
  if (bounds?.visible && Number.isInteger(drawScale) && !context.imageSmoothingEnabled &&
      (!context.filter || context.filter === 'none') && !context.shadowBlur) {
    const { left, right, top, bottom } = bounds
    context.drawImage(image, frame * width + left, row * height + top, right - left, bottom - top,
      dx + left * drawScale, dy + top * drawScale, (right - left) * drawScale, (bottom - top) * drawScale)
  } else {
    context.drawImage(image, frame * width, row * height, width, height, dx, dy, width * drawScale, height * drawScale)
  }
  return true
}

function label(context, text, x, y, size = 15, color = '#fff', outline = 3) {
  context.font = 'bold ' + size + 'px system-ui'
  context.textAlign = 'center'
  context.lineWidth = outline
  context.strokeStyle = '#101719'
  context.fillStyle = color
  context.strokeText(text, x, y)
  context.fillText(text, x, y)
}

// Pack stable battle captions once. Keep the atlas local to a crowded battle.
function battleCaptions(fallback) {
  const sheet = document.createElement('canvas')
  sheet.width = 4096
  sheet.height = 2048
  const ctx = sheet.getContext('2d')
  const entries = new Map()
  let left = 0, top = 0
  return (context, text, x, y) => {
    let tile = entries.get(text)
    if (!tile) {
      ctx.font = 'bold 21px system-ui'
      const bounds = ctx.measureText(text)
      const width = Math.ceil(bounds.width / 2) * 2 + 16
      if (left + width > sheet.width) { left = 0; top += 40 }
      if (top + 40 > sheet.height || width > sheet.width ||
          bounds.actualBoundingBoxAscent > 24 || bounds.actualBoundingBoxDescent > 10) {
        // A full sheet must not force a full-screen GPU flush per remaining name.
        label(fallback, text, x, y, 21)
        return
      }
      label(ctx, text, left + width / 2, top + 27, 21)
      entries.set(text, tile = { left, top, width })
      left += width
    }
    context.drawImage(sheet, tile.left, tile.top, tile.width, 40,
      Math.round(x) - tile.width / 2, Math.round(y) - 27, tile.width, 40)
  }
}

export function createCaptureQueue() {
  let seen = new Set()
  let nextRowAt = 0
  const pending = []
  let visible = []
  return (captures, time, wallTime, elapsed) => {
    const current = new Set()
    for (const capture of captures) {
      const key = capture.encounterId + ':' + capture.id
      current.add(key)
      if (!seen.has(key) && wallTime - capture.at < 10_000) pending.push(capture)
    }
    seen = current
    visible = visible.filter(row => time - row.shownAt < 4100)
    if (visible.length < 3 && pending.length && time >= nextRowAt) {
      visible.push({ capture: pending.shift(), shownAt: time, y: visible.length * 24 + 12 })
      nextRowAt = time + 450
    }
    return visible.map((row, index) => {
      row.y += (index * 24 - row.y) * (1 - Math.exp(-elapsed * 18))
      const age = time - row.shownAt
      return { ...row.capture, y: row.y, opacity: Math.min(1, age / 180, (4100 - age) / 700) }
    })
  }
}

function encounterCard(ctx, wild, entry, captures, width, height, fade, time, formatTime, language, arrivalAge) {
  const scale = Math.min(1, height / 295, width / 410)
  const x = width / 2
  const y = height / 2 - 124 * scale + (1 - fade) * 8
  const accent = wild.specialTag ? '#d7a7ff' : wild.shiny ? '#fad77f' : '#c2d9c8'
  const box = (left, top, w, h, radius, color) => {
    ctx.beginPath()
    ctx.roundRect(left, top, w, h, radius)
    ctx.fillStyle = color
    ctx.fill()
  }
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(scale, scale)
  ctx.globalAlpha = fade
  if (wild.specialTag && arrivalAge < 1250) {
    const burst = arrivalAge / 1250
    ctx.save()
    ctx.globalAlpha = fade * (1 - burst)
    for (let i = 0; i < 2; i++) {
      ctx.beginPath()
      ctx.ellipse(0, 84, 83 + burst * 54 + i * 15, 92 + burst * 12 + i * 7, 0, 0, 2 * Math.PI)
      ctx.strokeStyle = i ? '#ffe7a3' : accent
      ctx.lineWidth = i ? 2 : 4
      ctx.stroke()
    }
    ctx.restore()
  }
  if (wild.specialTag) {
    const tags = { legendary: ['Legendario', 'Legendary'], mythical: ['Mítico', 'Mythical'],
      ultraBeast: ['Ultraente', 'Ultra Beast'], paradox: ['Paradoja', 'Paradox'] }
    const en = language === 'en'
    const text = (en ? 'Ultra-rare' : 'Ultrarraro') + ' · ' + tags[wild.specialTag][Number(en)]
    label(ctx, text, 0, -6, 13, accent)
  }
  box(-78, 4, 160, 176, 12, '#0e151dcc')
  box(-80, 0, 160, 176, 12, '#202d32')
  box(-77, 3, 154, 170, 10, accent)
  box(-74, 6, 148, 164, 8, '#233339')
  box(-55, 12, 110, 110, 5, '#16272b')
  const cropped = wild.shiny ? entry?.shinyPortrait ?? entry?.portrait : entry?.portrait
  const image = cropped ? loadImage({ url: cropped }) : null
  if (image) ctx.drawImage(image, -53, 14, 106, 106)
  else {
    const animations = (wild.shiny ? entry?.shiny ?? entry?.normal : entry?.normal)?.animations
    sprite(ctx, readyClip(null, animations), 0, 66, 0, 0, true, 1.6)
    if (!cropped && !animations?.Idle && !animations?.Walk) label(ctx, wild.name[0], 0, 74, 34)
  }
  if (wild.shiny) sparkles(ctx, 0, 68, time, 0, 2)
  label(ctx, wild.name + (wild.letter?' '+wild.letter:'') + (wild.shiny ? ' ✦' : '') + ' · Lv. ' + (wild.level ?? 1), 0, 140, wild.name.length > 13 ? 13 : 15)
  box(-69, 146, 138, 19, 4, '#101e23')
  label(ctx, [wild.difficulty, formatTime(wild.endsAt)].filter(Boolean).join(' · '), 0, 161, 13)
  for (const caught of captures) {
    ctx.globalAlpha = fade * caught.opacity
    box(-185, 184 + caught.y, 370, 22, 6, '#17232bef')
    const name = caught.viewer.length > 20 ? caught.viewer.slice(0, 19) + '…' : caught.viewer
    const text = language === 'en' ? name + ' caught ' + caught.pokemon + '!' : '¡' + name + ' capturó a ' + caught.pokemon + '!'
    label(ctx, text, 0, 200 + caught.y, text.length > 47 ? 12 : 14)
  }
  ctx.restore()
}

function summonCapsule(context, x, y, age) {
  const opening = Math.max(0, Math.min(1, (age - 180) / 310))
  const drop = Math.max(0, 1 - age / 180)
  const cy = y + 14 - drop * drop * 48
  context.save()
  context.translate(x, cy)
  context.globalAlpha = 1 - opening
  context.lineWidth = 3
  context.strokeStyle = '#3b2939'
  for (const half of [-1, 1]) {
    context.save()
    context.translate(0, half * opening * 20)
    context.beginPath()
    context.arc(0, 0, 15, half < 0 ? Math.PI : 0, half < 0 ? 2 * Math.PI : Math.PI)
    context.closePath()
    context.fillStyle = half < 0 ? '#e86b62' : '#fff1d7'
    context.fill()
    context.stroke()
    context.restore()
  }
  context.beginPath()
  context.arc(0, 0, 5, 0, Math.PI * 2)
  context.fillStyle = '#fff7df'
  context.fill()
  context.stroke()
  const burst = (age - 180) / 450
  if (burst > 0 && burst < 1) {
    context.globalAlpha = 1 - burst
    context.fillStyle = '#fff2aa'
    for (let i = 0; i < 10; i++) {
      const angle = i * Math.PI / 5
      const distance = 12 + burst * 60
      const size = Math.max(1, 6 - burst * 5)
      context.fillRect(Math.cos(angle) * distance, Math.sin(angle) * distance - burst * 20, size, size)
    }
  }
  context.restore()
}

function sparkles(context, x, y, time, phase, scale) {
  context.save()
  const colors = ['#fff8c7', '#ffd15e', '#ffffff']
  for (let index = 0; index < colors.length; index++) {
    const cycle = (time / 1600 + phase + index * .33) % 1
    if (cycle > .65) continue
    const glow = Math.sin(Math.PI * cycle / .65)
    const px = x + [-1, .85, .45][index] * 12 * scale
    const py = y + ([-.45, .1, -.85][index] - cycle * .65) * 12 * scale
    const radius = (1 + glow * 2) * scale
    context.globalAlpha = glow
    context.fillStyle = colors[index]
    context.beginPath()
    context.moveTo(px, py - radius)
    context.lineTo(px + radius * .28, py - radius * .28)
    context.lineTo(px + radius, py)
    context.lineTo(px + radius * .28, py + radius * .28)
    context.lineTo(px, py + radius)
    context.lineTo(px - radius * .28, py + radius * .28)
    context.lineTo(px - radius, py)
    context.lineTo(px - radius * .28, py - radius * .28)
    context.fill()
  }
  context.restore()
}

export function chooseBehavior(actor, animations, time, random = Math.random) {
  const roll = random()
  const jump = animations.Jump ? 'Jump' : animations.Hop ? 'Hop' : null
  const attack = animations.Shoot && roll >= .42 ? 'Shoot' : animations.Attack ? 'Attack' : null
  let behavior = 'Walk'
  let duration = 2800 + random() * 4300
  actor.turnAt = null

  if (actor.behavior === 'Walk') {
    const turns = random() < .6
    behavior = 'Idle'
    duration = (turns ? 4700 : 2900) + random() * 2800
    if (turns) actor.turnAt = time + duration * .48
  } else if (actor.behavior === 'Idle') {
    if (roll < .28 && animations.Sleep) {
      behavior = 'Sleep'
      duration = 4000 + random() * 4200
    } else if (roll >= .28 && roll < .49 && attack) {
      behavior = attack
      duration = Math.max(650, animations[attack].durations.reduce((sum, frames) => sum + frames, 0) * 1000 / 60)
    } else if (roll >= .49 && roll < .65 && jump) {
      behavior = jump
      duration = 700
    } else if (random() < .5) {
      actor.direction *= -1
    }
  }

  actor.speed = behavior === 'Walk' ? 75 + random() * 65 : jump && behavior === jump ? 50 : 0
  actor.behavior = behavior
  actor.since = time
  actor.until = time + duration
}

function drawWeb(context, x, y, width, height) {
  context.save()
  context.strokeStyle = '#e7d0ff'
  context.shadowColor = '#ad79ff'
  context.shadowBlur = 9
  context.lineWidth = 2
  context.beginPath()
  for (const size of [.35, .68, 1]) {
    context.moveTo(x + width * size, y)
    context.ellipse(x, y, width * size, height * size, 0, 0, Math.PI * 2)
  }
  for (let index = 0; index < 8; index++) {
    const angle = index * Math.PI / 4
    context.moveTo(x, y)
    context.lineTo(x + Math.cos(angle) * width, y + Math.sin(angle) * height)
  }
  context.stroke()
  context.restore()
}

export function drawVineRoots(context, x, y, time) {
  context.save()
  context.strokeStyle = '#9fda67'
  context.shadowColor = '#568630'
  context.shadowBlur = 7
  context.lineWidth = 3
  for (let index = 0; index < 5; index++) {
    const dx = (index - 2) * 15
    context.beginPath()
    context.moveTo(x + dx * 1.35, y + 6)
    context.bezierCurveTo(x + dx, y - 6, x - dx * .5, y - 9, x + dx * .55, y - 19 - 5 * Math.sin(time * 11 + index))
    context.stroke()
  }
  context.restore()
}

function dynamaxAura(context, x, y, top, time, age) {
  const height = Math.max(90, y - top)
  const radius = Math.min(170, height * .64)
  const pulse = .82 + Math.sin(time / 220) * .18
  context.save()
  const glow = context.createRadialGradient(x, y - height * .36, 7, x, y - height * .36, radius)
  glow.addColorStop(0, '#e044803d')
  glow.addColorStop(.55, '#f434656b')
  glow.addColorStop(1, '#f4346500')
  context.fillStyle = glow
  context.fillRect(x - radius, y - height * .36 - radius, radius * 2, radius * 2)
  context.globalAlpha = pulse
  context.lineWidth = 2
  context.strokeStyle = '#ff557b'
  context.shadowColor = '#ff003f'
  context.shadowBlur = 13
  for (let arc = 0; arc < 3; arc++) {
    context.beginPath()
    context.ellipse(x, y + 6 + arc * 4, radius * (.56 + arc * .12), 8 + arc * 3, 0, time / 480 + arc * 2, time / 480 + arc * 2 + 1.8)
    context.stroke()
  }
  context.shadowBlur = 0
  for (let i = 0; i < 14; i++) {
    const drift = (time / (24 + i) + i * 13) % 100 / 100
    context.globalAlpha = Math.sin(drift * Math.PI) * .85
    context.fillStyle = i % 3 === 0 ? '#ffd2df' : '#ff4e78'
    context.fillRect(x + Math.sin(i * 8.1 + drift * 2) * radius * .8, y - drift * (height + 32), 3, 4)
  }
  if (age < 11) {
    context.globalAlpha = Math.min(1, age * 2 + .25, (11 - age) / 2)
    for (let i = 0; i < 5; i++) {
      const cx = x + (i - 2) * radius * .28 + Math.sin(time / 460 + i * 1.1) * 12
      const cy = Math.max(28, top - 24) - Math.sin(i * 1.8 + time / 610) * 10
      const w = radius * (.22 + i % 2 * .09)
      const mist = context.createRadialGradient(cx, cy, 1, cx, cy, w)
      mist.addColorStop(0, '#ffadcbe8')
      mist.addColorStop(.4, '#c43f79db')
      mist.addColorStop(.75, '#8628579c')
      mist.addColorStop(1, '#5c214e00')
      context.fillStyle = mist
      context.beginPath()
      context.ellipse(cx, cy, w, w * .47, Math.sin(i) * .16, 0, Math.PI * 2)
      context.fill()
    }
  }
  context.restore()
}

export function showScene(canvas, kind, catalog, getState, formatTime, { strip = false, signal, manual=false } = {}) {
  if (kind === 'companions') {
    canvas.width = companionWidth
    canvas.height = strip ? companionStripHeight : companionHeight
  }
  const context = canvas.getContext('2d')
  const actors = new Map()
  let roster, rosterLimit, expiresAt, activeCount, visible
  const battlePositions = new Map()
  const defeats = new Map()
  const particles = kind === 'companions' ? createBattleParticles(canvas) : null
  let captions
  // Reuse status artwork across fighters instead of tracing every spark per actor.
  const statusSheets=new Map()
  function statusSheet(kind){
    if(!statusSheets.has(kind)){
      const sheet=document.createElement('canvas')
      sheet.width=8*96
      sheet.height=8*96
      const pen=sheet.getContext('2d')
      for(let i=0;i<64;i++)drawStatus(pen,kind,(i%8)*96+48,(i>>3)*96+48,i/32,26,24)
      statusSheets.set(kind,sheet)
    }
    return statusSheets.get(kind)
  }
  function statusIcon(kind,x,y,t,dense){
    if(!dense)return drawStatus(context,kind,x,y,t,26,24)
    const i=Math.floor(t*32)%64
    batch.drawImage(statusSheet(kind),(i%8)*96,(i>>3)*96,96,96,x-48,y-48,96,96)
  }
  let faintSpark
  const marks=new Map()
  function cachedMarks(f,x,y){
    const stats=f.stages??{}
    if(!f.intimidated&&!f.temporaryStats?.length&&!Object.values(stats).some(Boolean))return
    const key=JSON.stringify([stats,f.intimidated,f.temporaryStats])
    let image=marks.get(key)
    if(!image){
      if(marks.size>=96)marks.delete(marks.keys().next().value)
      const values=Object.values(stats).filter(Boolean)
      const w=40*((f.intimidated?1:0)+(f.temporaryStats?.length||0))+values.reduce((n,v)=>n+24+13*Math.abs(v),0)
      image=document.createElement('canvas')
      image.width=w+10
      image.height=28
      drawStageMarks(image.getContext('2d'),stats,image.width/2,14,f.intimidated,f.temporaryStats)
      marks.set(key,image)
    }
    batch.drawImage(image,0,0,image.width,image.height,Math.round(x-image.width/2),Math.round(y-14),image.width,image.height)
  }
  const labels = new Map()
  function cachedLabel(ctx,text,x,y,size,tint,outline,pop=0){
    const key=text+'|'+size+tint
    let tile=labels.get(key)
    if(!tile){
      if(labels.size>=768)labels.delete(labels.keys().next().value)
      tile=document.createElement('canvas')
      const pen=tile.getContext('2d')
      pen.font='bold '+size+'px system-ui'
      tile.width=Math.ceil(pen.measureText(text).width)+outline*2+6
      tile.height=size*2
      pen.lineJoin='round'
      label(pen,text,tile.width/2,size*1.3,size,tint,outline)
      labels.set(key,tile)
    }
    const scale=1+pop/size
    batch.setPose(ctx.globalAlpha,0)
    batch.drawImage(tile,0,0,tile.width,tile.height,Math.round(x-tile.width*scale/2),Math.round(y-size*1.3*scale),tile.width*scale,tile.height*scale)
    batch.setPose(1,0)
  }
  let batch, loading=false, disabled=false
  function instances() {
    if (batch?.failed) {
      if(canvas.dataset)canvas.dataset.batch='fallback'
      batch.dispose()
      batch=undefined
      disabled=true
    }
    if (!batch && !loading && !disabled && typeof WebGL2RenderingContext !== 'undefined') {
      loading=true
      import('./sprite-instances.js').then(module=>{
        if (!signal?.aborted) batch=module.createSpriteInstances(context)
      }).catch(()=>{ disabled=true }).finally(()=>{ loading=false })
    }
    return batch
  }
  let renderingBattle = false
  let battleEndedAt
  let battleSnapshot
  let previousBattleSnapshot
  let snapshotAt
  const species = new Map(catalog.map(entry => [entry.name, entry]))
  const speciesById = new Map(catalog.map(entry => [Number(entry.id), entry]))
  const dreepy = kind === 'companions' ? catalog.find(entry => Number(entry.id) === 885)?.normal?.animations : null
  let previous = 0
  let shownEncounter
  let shownEncounterAt = 0
  const captureQueue = createCaptureQueue()
  let encounterOpacity = 0
  function draw(time) {
    if (signal?.aborted) {
      batch?.dispose()
      particles?.reset()
      return
    }
    if(!manual)requestAnimationFrame(draw)
    // The browser source owns frame pacing. Avoid a second timer fighting CEF.
    const elapsed = time < previous ? .1 : Math.min(.1, (time - previous) / 1000)
    previous = time
    let state = getState()
    if (!state) return
    if (state.battle?.displayUntil && Date.now() >= state.battle.displayUntil) {
      state = { ...state, battle: undefined }
    }
    const width = kind === 'companions' ? companionWidth : canvas.clientWidth
    const height = kind === 'companions' ? (strip ? companionStripHeight : companionHeight) : canvas.clientHeight
    if (!canvas.clientWidth || !canvas.clientHeight) { particles?.hide(); return }
    // Web replay only. Retain the stream's world coordinates and simulation timing.
    const scale = manual && canvas.dataset?.replaySurface ? (canvas.clientWidth>1100 ? .75 : .5) : 1
    const pixelsX=Math.round(width*scale), pixelsY=Math.round(height*scale)
    if (canvas.width !== pixelsX || canvas.height !== pixelsY) {
      canvas.width = pixelsX
      canvas.height = pixelsY
      if(scale!==1)context.setTransform(scale,0,0,scale,0,0)
    }
    context.clearRect(0, 0, width, height)
    context.imageSmoothingEnabled = false

    const zoom = (state.config.spriteScale ?? 100) / 100

    if (kind === 'encounter') {
      const wild = state.encounter
      const active = wild && Date.now() < wild.endsAt
      if (active) {
        if (shownEncounter?.id !== wild.id) {
          encounterOpacity = 0
          shownEncounterAt = time
        }
        shownEncounter = wild
      }
      if (!shownEncounter) return
      const captures = captureQueue(state.recentCaptures ?? [], time, Date.now(), elapsed)
      encounterOpacity = Math.max(0, Math.min(1, encounterOpacity + elapsed * (active || captures.length ? 3.1 : -2.7)))
      if (!encounterOpacity) return
      const wildEntry=species.get(shownEncounter.name)
      const wildForm=shownEncounter.letter?wildEntry?.battleForms?.['alt'+'ABCDEFGHIJKLMNOPQRSTUVWXYZ!?'.indexOf(shownEncounter.letter)]:null
      encounterCard(context, shownEncounter, wildForm??wildEntry, captures, width, height,
        encounterOpacity * encounterOpacity * (3 - 2 * encounterOpacity), time, formatTime, state.bot?.language, time - shownEncounterAt)
      return
    }

    if (state.battle && !state.battleStart) {
      particles.begin()
      renderingBattle = true
      const floor = companionFloor(height)
      const battle = state.battle
      const showFeedback = state.config.floatingText !== false
      if (battleSnapshot !== battle) {
        if (battleSnapshot && (battle.time < battleSnapshot.time || battle.duelRound !== battleSnapshot.duelRound)) {
          if (!batch?.packed) captions = undefined
          battlePositions.clear()
          defeats.clear()
          previousBattleSnapshot = undefined
        } else {
          previousBattleSnapshot = battleSnapshot
        }
        battleSnapshot = battle
        snapshotAt = time
      }
      if (battle.over) battleEndedAt ??= time
      else battleEndedAt = undefined
      const ahead = battle.over ? 0 : Math.min(.10, (time - snapshotAt) / 1000)
      const renderTime = battle.time + ahead
      const feedbackTime = renderTime + (battleEndedAt === undefined ? 0 : (time - battleEndedAt) / 1000)
      actors.clear()
      roster = undefined
      if (battle.field && !battle.over) {
        drawField(context, battle.field, width, height, floor, renderTime)
        if (battle.field.kind === 'rain') drawRainLayers(context, width, floor, renderTime)
      }
      const hitFeedback = new Map()
      const taunts = new Map(), heals = new Map()
      const poseMs = feedbackTime * 1000
      const agilityPoses = new Map()
      const overheadCues = new Map()
      for (const effect of battle.effects) {
        if (effect.expires <= feedbackTime) continue
        if (effect.kind === 'taunt-feedback') taunts.set(effect.target, effect)
        if (effect.kind === 'heal-feedback') heals.set(effect.target, effect)
        if (effect.kind === 'hit' && (effect.damage > 0 || effect.dodged || effect.blocked || effect.immune || effect.absorbed) && Number.isInteger(effect.target)) {
          if (!hitFeedback.has(effect.target)) hitFeedback.set(effect.target, [])
          hitFeedback.get(effect.target).push(effect)
        }
        if (battle.over) continue
        const color = battleFxColor(effect.type)
        if(effect.kind==='medal'){
          const target=battle.actors[effect.target]
          if(target)drawMedal(context,effect,target.x,floor,feedbackTime-effect.at)
        }
        if (effect.kind === 'synergy') {
          const fighter = battle.actors[effect.target]
          if (fighter) {
            const phase = 1 - (effect.expires - feedbackTime) / (effect.expires - effect.at)
            context.save()
            context.globalAlpha = Math.min(1, (1 - phase) * 4)
            context.font = 'bold 20px system-ui'
            context.textAlign = 'center'
            context.lineWidth = 4
            context.strokeStyle = '#251932'
            context.fillStyle = '#ffdb7d'
            const x = Math.max(Math.min(145, width / 2), Math.min(fighter.x, width - Math.min(145, width / 2)))
            const y = floor - 135 - phase * 35
            const label = state.bot?.language === 'en' ? 'SECRET SYNERGY ACTIVATED!' : '¡SINERGIA SECRETA ACTIVADA!'
            context.strokeText(label, x, y)
            context.fillText(label, x, y)
            context.restore()
          }
        } else if (effect.kind === 'move-cue') {
          const fighter = battle.actors[effect.source]
          const aroundCaster = effect.stage === 'windup'
          const falling = effect.animationProfile === 'rockfall' || effect.animationProfile === 'icefall'
          const subject = falling ? battle.actors[effect.target] : fighter
          const x = falling && aroundCaster ? subject?.x ?? effect.targetX ?? effect.x :
            aroundCaster ? battlePositions.get(effect.source) ?? fighter?.x ?? effect.x : effect.x
          if (effect.animationProfile === 'amnesia' && !aroundCaster) {
            overheadCues.set(effect.source, effect)
            continue
          }
          const y = floor - (subject?.boss ? 98 : 41)
          if (effect.animationProfile === 'agility' && !aroundCaster) agilityPoses.set(effect.source, effect)
          if (effect.animationProfile === 'speed-strike' && aroundCaster && effect.style === 'rush') agilityPoses.set(effect.source, effect)
          drawMeleeVolume(particles, effect, x, y, renderTime)
          if (!drawSignatureCue(context, particles, effect, x, y, renderTime)) drawMoveCue(context, particles, effect, x, y, renderTime)
        } else if (['area-range', 'ice-wave', 'grip'].includes(effect.kind)) drawArea(context, effect, floor, color, renderTime)
        else if (effect.kind === 'muzzle') drawBattleContact(context, effect.x, floor - 40, effect, renderTime)
        else if (effect.kind === 'geyser') {
          const age = renderTime - effect.at
          context.save()
          context.shadowColor = '#66eaff'
          context.shadowBlur = 20
          if (age < 0) {
            context.strokeStyle = '#74e4ff'
            context.lineWidth = 4
            context.beginPath()
            context.ellipse(effect.x, floor - 12, 47, 10, 0, 0, Math.PI * 2)
            context.stroke()
          } else {
            const rise = Math.sin(Math.min(1, age / .55) * Math.PI)
            particles.volume('orb', effect.x, floor - 15 - rise * 55, 29 + rise * 18, 25 + rise * 79,
              'water', rise * .72, age * 3)
            const plume = context.createLinearGradient(0, floor - rise * 125 - 12, 0, floor - 12)
            plume.addColorStop(0, '#e8fbff00')
            plume.addColorStop(.25, '#e2fbff')
            plume.addColorStop(1, '#147dda')
            context.fillStyle = plume
            for (const dx of [-18, 0, 18]) {
              context.beginPath()
              context.ellipse(effect.x + dx, floor - 16 - rise * 54, 24, 15 + rise * (58 - Math.abs(dx)), dx * .012, 0, Math.PI * 2)
              context.fill()
            }
          }
          context.restore()
        } else if (effect.kind === 'boss-blink') {
          const phase = Math.max(0, Math.min(1, (renderTime - effect.at) / .65))
          context.save()
          context.globalAlpha = 1 - phase
          context.shadowBlur = 19
          context.shadowColor = '#f4588c'
          context.strokeStyle = '#ff85b5'
          context.lineWidth = 4
          for (const x of [effect.origin, effect.x]) {
            context.beginPath()
            context.ellipse(x, floor - 35, 22 + phase * 74, 12 + phase * 47, 0, 0, Math.PI * 2)
            context.stroke()
          }
          context.restore()
        } else if (effect.kind === 'warning' && effect.visual === 'quake') {
          drawArea(context, effect, floor, color, renderTime)
        } else if (effect.kind === 'warning') {
          context.save()
          context.globalAlpha = .55
          context.strokeStyle = color
          context.lineWidth = 3
          context.beginPath()
          context.ellipse(effect.x, floor - 10, effect.reach, 11, 0, 0, Math.PI * 2)
          context.stroke()
          context.restore()
        } else if (effect.kind === 'ultimate') {
          if (!drawElementalUltimate(context, particles, effect, width, floor, renderTime)) drawUltimate(context, effect, width, floor, renderTime, color)
        } else if (effect.kind === 'warp') drawWarp(context, particles, effect, floor - 36, renderTime)
        else if (effect.visual === 'hyper') drawHyper(context, effect, width, floor, renderTime)
        else if (effect.kind === 'charge') drawChannel(context, effect.x, floor - 40, renderTime, color)
        else if (effect.kind === 'pierce') drawPiercingBeam(context, particles, effect, floor - 42, renderTime)
        else if (effect.kind === 'clash') drawClash(context, effect.x, floor, renderTime - effect.at)
        else if (effect.kind === 'tactical-wall') {
          if (particles.volume('wall', effect.x, floor - 33, 26, 35, 'rock', .88, renderTime * .65)) continue
          context.save()
          context.translate(effect.x, floor)
          context.shadowColor = color
          context.shadowBlur = 12
          for (let row = 0; row < 4; row++) for (let block = 0; block < 2; block++) {
            const left = -17 + block * 17 + (row % 2 ? 5 : 0)
            const top = -16 * (row + 1)
            context.fillStyle = (row + block) % 2 ? '#777480' : '#a49ca0'
            context.strokeStyle = '#403a46'
            context.fillRect(left, top, 17, 16)
            context.strokeRect(left, top, 17, 16)
          }
          context.restore()
        }
        else if (effect.kind === 'tactical-zone') {
          if (particles.volume('halo', effect.x, floor - 2, effect.reach * 1.1, 47, effect.type, .76, renderTime)) continue
          context.save()
          context.beginPath()
          context.ellipse(effect.x, floor - 2, effect.reach, 14 + 3 * Math.sin(renderTime * 5), 0, 0, Math.PI * 2)
          context.fillStyle = context.strokeStyle = color
          context.globalAlpha = .20
          context.fill()
          context.globalAlpha = .85
          context.lineWidth = 2
          context.shadowColor = color
          context.shadowBlur = 12
          context.stroke()
          context.restore()
        }
        else if (effect.kind === 'hazard' && effect.visual === 'web') drawWeb(context, effect.x, floor - 7, 80, 29)
        else if (effect.kind === 'hazard') {
          drawPoisonHazard(context, effect, floor, renderTime)
          const spin = renderTime * 3 + effect.x
          particles.add(effect.x + Math.sin(spin) * 16, floor - 15 - Math.sin(spin * .73) ** 2 * 18, 23, 'poison', .63, 18, spin * .18)
        }
        else if (effect.kind === 'target') drawTarget(context, effect, floor - 38, renderTime)
        else if (effect.kind === 'area') {
          if (effect.type === 'ground' || effect.type === 'rock') drawEarthImpact(context, particles, effect, floor, renderTime)
          else drawArea(context, effect, floor, color, renderTime)
        }
      }
      const volley = battle.projectiles.length >= 64 && battle.projectiles.every(s => !s.move.visual && !s.groundPulse) && instances()
      if (!battle.over) for (const shot of battle.projectiles) {
        const x = shot.x + shot.direction * 720 * ahead
        if (renderTime >= shot.end || x < 0 || x > width) continue
        const y = (shot.groundPulse ? floor - 7 : floor - 40) - (shot.move.visual === 'dreepy' ? 7 * Math.sin((renderTime - (shot.at ?? renderTime)) * 24) : 0)
        const styled = drawSpellProjectile(context, particles, { ...shot, x }, y, renderTime, volley)
        drawSignatureProjectile(particles, shot, x, y, renderTime)
        if (shot.move.visual === 'dreepy' && sprite(context, battleClip(dreepy, 'Walk'), x, y, shot.direction, poseMs, false, 2.1)) continue
        if (!styled) drawProjectile(context, { ...shot, x }, y, renderTime)
      }
      // Keep complex poses and interleaved effects on their original drawing path.
      const grouped = battle.actors.length > 50 && !battle.effects.length && !battle.megaIntro &&
        battle.actors.every(f => f.hp && !f.boss && !f.status && !f.ongoing && !f.ulting && !f.ghost &&
          !f.buffed && !f.debuffed && !f.intimidated && !f.evasion && !f.flinched && !f.slowed &&
          !f.maneuver && !f.sanctuary && !f.rooted && !f.vineRoot && !f.healingAura &&
          !f.healingCast && !f.aromaRange && !f.statusBarrier && !f.dragonChannel && !f.synergyIcons?.length &&
          !f.secondaryStatuses?.length && !f.temporaryStats?.length && !Object.values(f.stages ?? {}).some(Boolean))
      // Separate combat overlays from the packed sprite pass. Keep bosses and
      // special introductions on the interleaved path.
      const dense = !grouped && batch?.packed && battle.actors.length>50 &&
        !battle.megaIntro && !battle.actors.some(a=>a.boss)
      const layerContext = (dense ? batch : grouped && instances()) || context
      batch?.present(Boolean(batch.packed && layerContext===batch && canvas.id==='overlay'))
      const feedback = dense ? [] : null
      if (volley && layerContext !== volley) volley.flush()
      const labels=manual?[]:null
      const drawingOrder = [...battle.actors.keys()].sort((a, b) => Number(Boolean(battle.actors[b].boss)) - Number(Boolean(battle.actors[a].boss)))
      for (const index of drawingOrder) {
        const fighter = battle.actors[index]
        const hits = hitFeedback.get(index)
        if (fighter.hp) defeats.delete(index)
        else if (!defeats.has(index)) defeats.set(index, time)
        const faintAge = fighter.hp ? 0 : (time - defeats.get(index)) / 1000
        if (!fighter.hp && !hits && faintAge > .65) continue
        const appearance = fighter.appearance ?? fighter
        const entry = speciesById.get(Number(appearance.id)) ?? species.get(appearance.name)
        const formKey = fighter.boss ? fighter.form : appearance.form
        const alt=appearance.disguised?undefined:entry?.battleForms?.[fighter.artKey??('alt'+fighter.variantCode)]
        const form = (formKey==='core'&&alt?alt:entry?.battleForms?.[formKey])??alt
        const mega = formKey?.startsWith('mega-stone-')
        const variant = appearance.shiny ? form?.shiny ?? (mega||form&&form===alt ? form?.normal : entry?.shiny) ?? form?.normal ?? entry?.normal : form?.normal ?? entry?.normal
        const animations = variant?.animations
        const attackMotion = !['Idle', 'Walk', 'Run', 'Sleep', 'Hurt'].includes(fighter.motion)
        const spin = mega && attackMotion && !animations?.[fighter.motion] && !animations?.Attack
        const clip = spin ? animations?.Rotate ?? animations?.Twirl ?? animations?.Walk ?? animations?.Idle :
          battleClip(animations, fighter.motion)
        const start = battlePositions.get(index) ?? fighter.x
        const warped = renderTime - fighter.warpAt < .24
        const previousFighter = previousBattleSnapshot?.actors[index]
        const sampleInterval = battle.time - previousBattleSnapshot?.time
        const moving = fighter.motion === 'Walk' || fighter.motion === 'Run'
        const predict = !warped && moving && previousFighter?.motion === fighter.motion &&
          fighter.direction === previousFighter.direction && sampleInterval > 0 && sampleInterval <= .15
        const projected = predict ? (fighter.x - previousFighter.x) / sampleInterval * ahead : 0
        const targetX = Math.max(0, Math.min(width, fighter.x + Math.max(-60, Math.min(60, projected))))
        const x = warped ? fighter.x : start + (targetX - start) * Math.min(1, elapsed * 13)
        battlePositions.set(index, x)
        const laneLift = battle.raid && !fighter.boss ? (index % 4) * 9 : 0
        const baseY = floor - laneLift - (fighter.flying && !fighter.boss ? 28 - Math.sin(poseMs / 280 + index) * 5 : 0)
        const channelLift = fighter.dragonChannel ? 23 + Math.sin(renderTime * 9) * 7 : 0
        drawBossLift(context, x, baseY, fighter.bossLift)
        const y = (fighter.maneuver?.kind === 'fly' ? baseY - Math.sin(Math.PI * fighter.maneuver.phase) * 130 : baseY) - (fighter.bossHop ?? 0) - (fighter.bossLift ?? 0) - channelLift
        const scale = 3 * zoom
        const bossPose = fighter.boss ? { bossHeight: giantBossHeight(floor, fighter.bossScale), viewportWidth: width, floor } : undefined
        let top = Math.max(28, y - (bossPose?.bossHeight ?? Math.max(38, (clip?.height ?? 0) * spriteScale(clip, scale))))
        const captionPose=manual&&!fighter.boss?{headroom:58,top}:bossPose
        if (fighter.hp && fighter.aromaRange > 0) {
          context.save()
          context.fillStyle = '#a2974840'
          context.strokeStyle = '#c4ba7290'
          context.lineWidth = 2
          context.beginPath()
          context.ellipse(x, y - 6, fighter.aromaRange, 14 + 3 * Math.sin(renderTime * 4), 0, 0, Math.PI * 2)
          context.fill()
          context.stroke()
          context.restore()
        }
        if (fighter.hp && fighter.sanctuary) {
          drawChannel(context, x, y - 22, renderTime, '#ffce57')
          particles.volume('halo', x, y - 36, 44, 50, 'electric', .82, renderTime)
        }
        if (fighter.hp && fighter.healingCast) drawChannel(context, x, y - 18, renderTime, '#67f59a')
        if (fighter.hp && fighter.statusBarrier) drawChannel(context, x, y - 32, renderTime, '#bda7ff')
        if (fighter.hp && fighter.vineRoot) drawVineRoots(context, x, y, renderTime)
        else if (fighter.hp && fighter.rooted) drawWeb(context, x, y - 6, 41, 21)
        if (fighter.hp) {
          if (fighter.physicalBarrier || fighter.specialBarrier) {
            drawBarrier(context, particles, x, y, top, renderTime, fighter.physicalBarrier, fighter.specialBarrier)
          }
          drawStageAura(context, particles, fighter, x, y, renderTime)
          if (fighter.synergyIcons?.length) {
            context.save()
            context.font = 'bold 16px system-ui'
            context.textAlign = 'center'
            context.fillStyle = '#ffdf91'
            const icon = fighter.synergyIcons[Math.floor(renderTime / 1.5) % fighter.synergyIcons.length]
            context.fillText(icon, x + Math.sin(renderTime * 2.5) * 8, top - 25)
            context.restore()
          }
          for (const [index, type] of (fighter.dragonAuras ?? []).entries()) {
            const phase = renderTime * 3 + index * Math.PI / 2
            particles.add(x + Math.cos(phase) * 34, y - 20 + Math.sin(phase) * 12, 20, type, .72, 0, phase)
          }
        }
        const digging = fighter.hp && fighter.maneuver?.kind === 'dig'
        if (digging) drawDigMound(context, x, y, renderTime)
        if (fighter.hp && (!digging || fighter.boss)) {
          context.save()
          if (fighter.boss) context.globalAlpha *= fighter.bossOpacity ?? .8
          if (fighter.ghost) {
            context.globalAlpha *= .58
            context.shadowColor = '#bd9cff'
            context.shadowBlur = 18
          }
          if (fighter.boss) {
            dynamaxAura(context, x, y, top, poseMs, renderTime)
            context.shadowColor = fighter.enraged ? '#ff8000' : '#ff315e'
            context.shadowBlur = fighter.enraged ? 30 : 18
            if (fighter.motion === 'Run') {
              const ghost = readyClip(clip, variant?.animations)
              context.save()
              context.globalAlpha *= .24
              for (const distance of [36, 18]) sprite(context, ghost, x - fighter.direction * distance, y, fighter.direction, poseMs, false, scale, false, true, bossPose)
              context.restore()
            }
          }
          if (fighter.ulting) {
            const charged = readyClip(clip, variant?.animations)
            if (charged && dense) {
              particles.add(x,y-42,55+Math.sin(poseMs/73)*5,'ice',.85,2,0)
              batch.setPose(1,3)
              for (const [dx,dy] of [[-4,0],[4,0],[0,-4],[0,4]])
                sprite(batch,charged,x+dx,y+dy,fighter.direction,poseMs,false,scale,false,true,bossPose)
              batch.setPose(1,0)
            } else if (charged) {
              context.save()
              context.filter = 'brightness(0) saturate(100%) invert(86%) sepia(71%) saturate(2736%) hue-rotate(151deg)'
              context.shadowBlur = 18 + Math.sin(poseMs / 73) * 5
              context.shadowColor = '#50d8ff'
              for (const [dx, dy] of [[-4, 0], [4, 0], [0, -4], [0, 4]]) {
                sprite(context, charged, x + dx, y + dy, fighter.direction, poseMs, false, scale, false, true, bossPose)
              }
              context.restore()
            }
          }
          const activeHit = hits?.findLast(hit => hit.damage > 0 && feedbackTime >= hit.at && feedbackTime - hit.at < (hit.critical ? .095 : .065))
          if (dense && activeHit?.type==='psychic') particles.add(x,y-35,55,'psychic',.85,2,0)
          if (activeHit && !fighter.boss && !dense) {
            context.filter = feedbackTime - activeHit.at < .045 ? 'brightness(1.85) saturate(.65)' : 'brightness(1.3)'
            if (activeHit.type === 'psychic') { context.shadowColor = '#d995ff'; context.shadowBlur = 24 }
          }
          const poseTime = activeHit ? activeHit.at : renderTime
          const motionTime = fighter.motionSince === undefined ? poseMs : Math.max(0, (poseTime - fighter.motionSince) * 1000)
          const oneShot = !['Idle', 'Walk', 'Run', 'Sleep'].includes(fighter.motion)
          const speedPose = agilityPoses.get(index)
          const phase = speedPose ? Math.max(0, Math.min(1, (renderTime - speedPose.at) / (speedPose.expires - speedPose.at))) : 0
          const agility = speedPose?.animationProfile === 'agility'
          const speedShift = agility ? Math.sin(phase * Math.PI * 6) * Math.sin(phase * Math.PI) * 42 : 0
          if (speedPose && !activeHit) {
            const ghost = readyClip(battleClip(variant?.animations, 'Run'), variant?.animations)
            context.save()
            context.filter = agility ? 'brightness(1.5) sepia(.4) hue-rotate(50deg)' : 'brightness(1.85) saturate(.4)'
            const trails = agility ? [[-52, .27], [52, .19]] : [[-38 * fighter.direction, .43], [-78 * fighter.direction, .22]]
            for (const [distance, opacity] of trails) {
              context.globalAlpha = opacity * Math.sin(phase * Math.PI)
              sprite(context, ghost, x + distance, y, fighter.direction, poseMs, false, scale, false, true, bossPose)
            }
            context.restore()
          }
          const spriteDirection = spin && !animations?.Rotate && !animations?.Twirl && Math.floor(motionTime / 65) % 2 ?
            -fighter.direction : fighter.direction
          if (fighter.sanctuary) context.filter = 'sepia(1) saturate(2.3) brightness(1.45)'
          const direct = dense && (fighter.sanctuary || fighter.ghost)
          if (dense) batch.setPose(1,activeHit ? (feedbackTime-activeHit.at<.045?2:1) : 0)
          sprite(direct ? context : layerContext, readyClip(clip, variant?.animations), x + speedShift + (activeHit && !fighter.boss ? (activeHit.direction ?? 1) * 4 : 0),
            y, spriteDirection, motionTime, false, scale, oneShot, true, captionPose, appearance.disguised||form?0:fighter.variantCode)
          context.restore()
          if (dense) batch.setPose(1,0)
          if (fighter.status === 'freeze') drawFrozenShell(context, particles, x, y, top, renderTime)
          if (!clip) label(context, fighter.name[0], x, y, 25)
        }
        if(labels&&fighter.hp){
          const cx=Math.max(155,Math.min(width-155,x))
          top=Math.max(46,captionPose.top-12)
          const free=cy=>labels.every(p=>Math.abs(cx-p.x)>296||Math.abs(cy-p.y)>44)
          while(top>=92&&!free(top))top-=46
          labels.push({x:cx,y:top})
        }
        const megaIntro = battle.megaIntro
        if (megaIntro?.index === index) {
          const charging = megaIntro.elapsed < megaIntro.reveal
          const phase = charging ? megaIntro.elapsed / megaIntro.reveal :
            (megaIntro.elapsed - megaIntro.reveal) / (megaIntro.duration - megaIntro.reveal)
          const radius = (charging ? 36 + 30 * phase : 38 + 105 * phase) * zoom
          const coreY = (top + y) / 2
          context.save()
          context.globalCompositeOperation = 'lighter'
          const aura = context.createRadialGradient(x, coreY, 1, x, coreY, radius)
          aura.addColorStop(0, charging ? 'rgba(204,175,255,.5)' : 'rgba(255,255,255,.95)')
          aura.addColorStop(.48, 'rgba(175,85,255,.42)')
          aura.addColorStop(1, 'rgba(175,85,255,0)')
          context.globalAlpha = charging ? .45 + .55 * phase : 1 - phase
          context.fillStyle = aura
          context.fillRect(x - radius, coreY - radius, radius * 2, radius * 2)
          context.strokeStyle = charging ? '#dcb5ff' : '#fff3bd'
          context.shadowColor = '#ca8aff'
          context.shadowBlur = 14
          context.beginPath()
          context.ellipse(x, coreY, radius * .9, radius * .55, phase * 2, 0, Math.PI * 2)
          context.stroke()
          context.fillStyle = '#fff7dd'
          for (let spark = 0; spark < 21; spark++) {
            const angle = spark * 2.39996 + phase * (charging ? 7 : 1.2)
            const spread = radius * (.65 + (spark % 6) * .1)
            const sx = x + Math.cos(angle) * spread
            const sy = coreY + Math.sin(angle) * spread * .7
            const size = 2 + spark % 4
            context.fillRect(sx - size, sy, size * 2, 2)
            context.fillRect(sx, sy - size, 2, size * 2)
          }
          context.restore()
        }
        if (hits) {
          const drawHits = () => hits.slice(-4).forEach((hit, slot) => {
            const age = Math.max(0, feedbackTime - hit.at)
            const anchor = top > 100 ? top - 28 : Math.min(height - 28, top + 55)
            if (hit.damage > 0) {
              const impactY = y - Math.min(fighter.boss ? 115 : 58, (y - top) * .48)
              drawImpact(context, particles, x, impactY, hit, feedbackTime, dense ? batch : null)
              drawSignatureImpact(particles, x, impactY, hit, feedbackTime)
            }
            if (!showFeedback) return
            context.save()
            context.globalAlpha = Math.min(1, (hit.expires - feedbackTime) * 5)
            context.lineJoin = 'round'
            const english = state.bot?.language === 'en'
            const value = hit.dodged ? (english ? 'DODGED' : 'ESQUIVÓ') :
              hit.blocked ? (english ? 'BLOCKED' : 'BLOQUEÓ') : hit.immune ? (english ? 'IMMUNE' : 'INMUNE') :
                hit.absorbed ? (english ? 'ABSORBED' : 'ABSORBIÓ') : '−' + Math.round(hit.damage)
            const tx = Math.min(width - 90, Math.max(90, x + (slot % 2 ? 40 : -18) + (hit.critical ? Math.sin(age * 96) * Math.max(0, 8 - age * 35) : 0)))
            const ty = Math.max(40, anchor - age * 51 - slot * 20)
            const pop = Math.max(0, 1 - age * 10) * 8
            const tint = hit.dodged || hit.absorbed ? '#8beaff' : hit.blocked || hit.immune ? '#b4cdff' : hit.critical ? '#ffca58' : hit.superEffective ? '#b4ff88' : '#ffffff'
            const base = hit.critical ? 38 : hit.damage > 0 ? 28 : 23
            if (dense) cachedLabel(context,value,tx,ty,base,tint,hit.critical?7:5,pop)
            else label(context,value,tx,ty,base+pop,tint,hit.critical?7:5)
            if (hit.critical || hit.superEffective) {
              const critical = english ? 'CRITICAL' : 'CRÍTICO'
              const effective = english ? 'SUPER EFFECTIVE' : 'SÚPER EFICAZ'
              const badges = [hit.critical ? critical : '', hit.superEffective ? effective : ''].filter(Boolean).join(' · ')
              const badgeLabel=dense?cachedLabel:label
              badgeLabel(context, badges, tx, ty - (hit.critical ? 32 : 25), hit.critical ? 19 : 17, tint, 4)
            }
            context.restore()
          })
          if (dense) feedback.push(drawHits)
          else drawHits()
        }
        if (!fighter.hp) {
          if (faintAge>=1/1.8) continue
          const age = faintAge
          context.save()
          context.globalAlpha = Math.max(0, 1 - age * 1.8)
          if (dense) batch.setPose(context.globalAlpha,0)
          if (age < .35) sprite(layerContext, readyClip(clip, variant?.animations), x, y - age * 30, fighter.direction,
            bossPose ? age * 1000 : poseMs, false, scale, Boolean(bossPose), true, bossPose)
          if (dense) {
            batch.setPose(1,0)
            if(!faintSpark){
              faintSpark=document.createElement('canvas')
              faintSpark.width=faintSpark.height=54
              const pen=faintSpark.getContext('2d')
              pen.shadowBlur=14
              pen.shadowColor='#a26aff'
              pen.fillStyle='#eee2ff'
              pen.fillRect(24,24,6,6)
            }
          }
          context.fillStyle = '#eee2ff'
          context.shadowBlur = 14
          context.shadowColor = dense?'transparent':'#a26aff'
          for (let i = 0; i < 9; i++) {
            const angle = i * .698
            const px=x+Math.cos(angle)*(18+age*75),py=top+28+Math.sin(angle)*(18+age*75)-age*38
            if(dense){
              batch.setPose(context.globalAlpha,0)
              batch.drawImage(faintSpark,0,0,54,54,px-24,py-24,54,54)
              batch.setPose(1,0)
            }
            else context.fillRect(px,py,6,6)
          }
          context.restore()
          continue
        }
        if (fighter.ongoing) drawOngoing(context, fighter.ongoing, x, y, renderTime)
        const overhead = overheadCues.get(index)
        if (overhead) drawSignatureCue(context, particles, overhead, x, Math.max(86, top - 29), renderTime)
        if (fighter.status) {
          statusIcon(fighter.status,x,top-56,renderTime,dense)
          drawStatusParticles(particles, fighter.status, x, y - 35, renderTime)
        }
        fighter.secondaryStatuses?.forEach((status, slot) => {
          statusIcon(status,x+28*(slot+1),top-56,renderTime,dense)
          drawStatusParticles(particles, status, x, y - 35, renderTime)
        })
        if (fighter.healingAura) {
          context.save()
          context.strokeStyle = '#65f6d8'
          context.shadowColor = '#65f6d8'
          context.shadowBlur = 12
          const phase = renderTime % 1
          context.globalAlpha = .65 * (1 - phase)
          context.lineWidth = 3
          context.beginPath()
          context.ellipse(x, y - 6, 25 + phase * 21, 8 + phase * 5, 0, 0, Math.PI * 2)
          context.stroke()
          for (let i = 0; i < 3; i++) {
            const rise = (renderTime * .85 + i / 3) % 1
            context.globalAlpha = Math.sin(rise * Math.PI) * .9
            if (showFeedback) label(context, '+', x + (i - 1) * 22, y - 12 - rise * 55, 19, '#88ffae', 2)
          }
          context.restore()
        }
        const taunt = taunts.get(index)
        if (taunt && showFeedback) {
          context.save()
          context.globalAlpha = Math.min(1, (taunt.expires - feedbackTime) * 5)
          label(context, 'Taunted!', x, Math.max(22, top - 25 - (feedbackTime - taunt.at) * 38), 23, '#ffbb71', 4)
          context.restore()
        }
        if (showFeedback && (fighter.evasion || fighter.flinched)) label(context, fighter.flinched ? '✦ ✦' : '≋', x + 32, top - 49, 20)
        if(dense)cachedMarks(fighter,x,Math.max(16,top-40))
        else drawStageMarks(context, fighter.stages, x, Math.max(16, top - 40), fighter.intimidated, fighter.temporaryStats)
        const displayName = appearance.disguised ? appearance.name : fighter.name+(fighter.variantLabel?' · '+fighter.variantLabel:'')
        const megaVariant = mega ? appearance.form.match(/-([xy])$/)?.[1].toUpperCase() : undefined
        if (!fighter.boss) {
          const caption = (fighter.teamIndex ? '#T' + fighter.teamIndex + ' · ' : '') + (fighter.ownerName ? fighter.ownerName + ' | ' : '') +
          (mega ? 'Mega ' : '') + displayName + (megaVariant ? ' ' + megaVariant : '') + ' · Lv. ' + fighter.level
          if (battle.actors.length > 50) (captions ??= battleCaptions(context))(layerContext, caption, x, top - 14)
          else if(manual){
            context.save()
            context.font='bold 21px system-ui'
            const half=Math.ceil(context.measureText(caption).width/2)+9
            const cx=Math.max(half,Math.min(width-half,x))
            context.fillStyle='rgba(4,8,18,.78)'
            context.beginPath()
            context.roundRect(cx-half,top-42,half*2,31,8)
            context.fill()
            label(context,caption,cx,top-18,21)
            context.restore()
          }else label(context,caption,x,top-14,21)
        }
        const hp = fighter.hp / fighter.maxHp
        if (fighter.barrierHp > 0) {
          layerContext.fillStyle = fighter.physicalBarrier && fighter.specialBarrier ? '#56bfff' :
            fighter.physicalBarrier ? '#9a5dca' : '#cb9dff'
          layerContext.fillRect(x - 44, top - 12, 88 * Math.min(1, fighter.barrierHp / fighter.maxHp), 3)
        }
        const heal = heals.get(index)
        if (heal) {
          context.save()
          context.globalAlpha = Math.min(1, (heal.expires - feedbackTime) * 5)
          const age = feedbackTime - heal.at
          if (!heal.periodic && age < .48) {
            const phase = Math.max(0, age / .48)
            context.fillStyle = '#65ffa8'
            context.shadowColor = '#32eb83'
            context.shadowBlur = 10
            context.globalAlpha = (1 - phase) * .85
            for (let i = 0; i < 9; i++) {
              const angle = i * Math.PI * 2 / 9
              context.beginPath()
              context.arc(x + Math.cos(angle) * (10 + phase * 42),
                y - 30 + Math.sin(angle) * (6 + phase * 26), 2 + (1 - phase) * 3, 0, Math.PI * 2)
              context.fill()
            }
            context.shadowBlur = 0
            context.globalAlpha = Math.min(1, (heal.expires - feedbackTime) * 5)
          }
          if (showFeedback) label(context, '+' + Math.round(heal.amount), x + 30, Math.max(25, top - 42 - (feedbackTime - heal.at) * 42), 23, '#8bffaa', 4)
          context.restore()
        }
        if (fighter.boss) continue
        layerContext.fillStyle = '#131b22'
        layerContext.fillRect(x - 46, top - 8, 92, 9)
        layerContext.fillStyle = hp <= .2 ? '#ed5863' : hp <= .5 ? '#ffce66' : '#65e595'
        layerContext.fillRect(x - 44, top - 6, 88 * hp, 5)
        if (Number.isFinite(fighter.ultimateCharge)) {
          const charge = Math.max(0, Math.min(100, fighter.ultimateCharge))
          layerContext.fillStyle = '#21162f'
          layerContext.fillRect(x - 46, top + 2, 92, 5)
          layerContext.fillStyle = charge >= 100 ? '#ffda75' : '#b588ff'
          layerContext.fillRect(x - 45, top + 3, 90 * charge / 100, 3)
        }
      }
      if (!feedback && layerContext !== context) layerContext.flush()
      if (feedback) {
        for (const paint of feedback) paint()
        batch.flush()
      }
      particles.paint(context, width, height, feedbackTime)
      if (battle.raidDifficulty && battle.time < 4 && !battle.over) {
        label(context, (state.bot?.language === 'en' ? 'Raid · ' : 'Incursión · ') + battle.raidDifficulty,
          width / 2, height * .22, 47, '#ffe7a6')
      }
      if (Number.isInteger(battle.raidEnragePercent) && !battle.over) {
        const enrage = state.bot?.language === 'en' ? 'Enrage' : 'Furia'
        label(context, enrage + ' · +' + battle.raidEnragePercent + '%', width / 2, height * .18, 32, '#ffad69')
      }
      if (battle.raidArmorHitsLeft > 0 && !battle.over) {
        label(context, state.bot?.language === 'en' ? 'Armor · Hits left: ' + battle.raidArmorHitsLeft : 'Armadura · Golpes restantes: ' + battle.raidArmorHitsLeft,
          width / 2, height * .28, 26, '#a9dfff')
      }
      if (battle.challengeTitle && battle.time < 3) {
        label(context, battle.challengeTitle, width / 2, height * .22, 47, '#ffe7a6')
      }
      if (battle.duelTotal > 1) {
        label(context, (battle.stagePhase === 'raid' ? (state.bot?.language === 'en' ? 'Raid stage ' : 'Tanda ') :
          battle.stagePhase === 'pool' ? (state.bot?.language === 'en' ? 'Royale pool ' : 'Grupo royale ') :
          (state.bot?.language === 'en' ? 'Duel ' : 'Duelo ')) + battle.duelRound + ' / ' + battle.duelTotal,
          width / 2, 34, 24, '#a9f4d6')
      }
      if (battle.raid && battle.over) label(context, state.battle.actors.some(actor => actor.boss && actor.hp) ?
        (state.bot?.language === 'es' ? 'Incursión terminada' : 'Raid ended') : (state.bot?.language === 'es' ? '¡Jefe derrotado!' : 'Boss defeated!'), width / 2, height * .25, 49, '#ffe7a6')
      else if (state.battle.over && state.battle.winner) label(context, state.battle.winner +
        (state.bot?.language === 'es' ? ' gana la batalla' : ' wins the battle'), width / 2, height * .25, 49, '#ffe7a6')
      return
    }
    if (renderingBattle) {
      batch?.present(false)
      particles.hide()
      if (!batch?.packed) captions = undefined
      renderingBattle = false
    }
    battleSnapshot = undefined
    previousBattleSnapshot = undefined
    battlePositions.clear()
    defeats.clear()
    battleEndedAt = undefined
    if (state.battleStart) label(context, state.bot?.language === 'es' ? '¡Empieza la batalla!' : 'Battle Start!', width / 2, height * .62, 64, '#ffe7a6')
    // SSE provides immutable snapshots. Expirations can still occur between messages.
    const now = Date.now()
    if (roster !== state.viewers || rosterLimit !== state.config.visibleLimit || now >= expiresAt) {
      roster = state.viewers
      rosterLimit = state.config.visibleLimit
      expiresAt = Infinity
      const active = Object.entries(roster).filter(([, data]) => {
        if (!data.active || !(data.active.expires > now)) return false
        expiresAt = Math.min(expiresAt, data.active.expires)
        return true
      }).sort((a, b) => a[1].active.layer - b[1].active.layer)
      activeCount = active.length
      visible = active.slice(-rosterLimit)
      const layers = new Set(visible.map(([, data]) => data.active.layer))
      for (const layer of actors.keys()) if (!layers.has(layer)) actors.delete(layer)
    }
    const showNames = activeCount <= state.config.nameLimit

    const crowd = !showNames && visible.length >= 100 && visible.every(([, data])=>{
      const a=data.active, actor=actors.get(a.layer)
      return actor && time-actor.arrived>=640 && !a.key.endsWith(' ✦') &&
        (!a.evolvedAt || a.evolvedAt===actor.evolvedAt) && (!a.pickup || now-a.pickup.at>2100) &&
        !(time-actor.levelUpAt<1650) && actor.rank===level(data.collection[a.key])
    }) && instances()
    const ornaments = state.config.showOrnaments !== false
    const foreground = ornaments && state.config.showScenes !== false && visible.some(([,data])=>data.scene) ? [] : null
    for (const [viewer, data] of visible) {
      const { key, layer } = data.active
      const name = key.replace(/ ✦$/, '')
      const baseEntry = data.sourceId?speciesById.get(data.sourceId):species.get(name)
      const artKey=data.artKey??('alt'+(data.letter?'ABCDEFGHIJKLMNOPQRSTUVWXYZ!?'.indexOf(data.letter):data.variantCode))
      const art=baseEntry?.battleForms?.[artKey]
      const entry = art??baseEntry?.battleForms?.[data.form]??baseEntry
      const animations = (key.endsWith(' ✦') ? entry?.shiny ?? entry?.normal : entry?.normal)?.animations ?? {}
      if (!actors.has(layer)) actors.set(layer, { x: width * (.15 + Math.random() * .7),
        direction: Math.random() < .5 ? -1 : 1, until: time + 640, since: time, arrived: time,
        behavior: 'Idle', turnAt: null, speed: 0 })
      const actor = actors.get(layer)
      if (data.active.evolvedAt && actor.evolvedAt !== data.active.evolvedAt) {
        actor.evolvedAt = data.active.evolvedAt
        actor.arrived = time
        actor.since = time
        actor.behavior = 'Idle'
      }
      const rank = level(data.collection[key])
      if (actor.rank !== undefined && rank > actor.rank) actor.levelUpAt = time
      actor.rank = rank
      if (actor.until <= time) chooseBehavior(actor, animations, time)
      if (actor.turnAt !== null && time >= actor.turnAt) {
        actor.direction *= -1
        actor.turnAt = null
      }
      actor.x += elapsed * actor.speed * actor.direction
      const standing = animations.Idle || animations.Walk
      const scale = companionScale(standing) * zoom * (data.growth ? 1.45 : 1)
      const animation = animations[actor.behavior] || standing
      const once = ['Attack', 'Shoot', 'Jump', 'Hop'].includes(actor.behavior)
      if (actor.marginScale !== scale) {
        actor.marginScale = scale
        actor.margin = Math.min(Math.max(82, ...Object.values(animations).map(clip => clip.width * spriteScale(clip, scale) / 2 + 18)), width / 2)
      }
      const margin = actor.margin
      if (actor.x < margin || actor.x > width - margin) {
        actor.x = Math.max(margin, Math.min(width - margin, actor.x))
        actor.direction = actor.x === margin ? 1 : -1
      }
      const jumping = actor.behavior === 'Jump' || actor.behavior === 'Hop'
      const lift = jumping ? 36 * Math.sin(Math.PI * (time - actor.since) / (actor.until - actor.since)) : 0
      const y = companionFloor(height) - lift
      const summonAge = time - actor.arrived
      if (summonAge < 640) summonCapsule(context, actor.x, y, summonAge)
      if (summonAge < 230) continue
      const clip = readyClip(animation, animations)
      const fxScale=ornaments && (data.aura || data.scene || data.pet || data.trail || data.growth || data.spark) ? poseScale(standing,scale) : 1
      if (foreground && data.scene) drawScene(context,data.scene,actor.x,y,time,fxScale,layer)
      const paint = () => {
      if (ornaments && (data.aura || data.pet || data.trail || data.spark)) drawBehind(crowd || context,data,actor,y,time,fxScale,layer,elapsed,zoom,width,false)
      if (crowd && clip) {
        sprite(crowd, clip, actor.x, y, actor.direction, time - actor.since, false, scale, once && clip === animation, true, {headroom:0},art?0:data.variantCode)
        if (ornaments && (data.pet || data.aura || data.spark || data.growth)) drawFront(crowd,data,actor.x,y,time,fxScale,layer,actor,elapsed,zoom,width)
        return
      }
      context.save()
      context.globalAlpha = Math.min(1, (summonAge - 230) / 230)
      const placement = { headroom: showNames ? 62 : 0, top: y - 45 }
      sprite(context, clip, actor.x, y, actor.direction, time - actor.since, false, scale, once && clip === animation, true, placement,art?0:data.variantCode)
      if (!animation) label(context, name[0], actor.x, y, 22)
      if (key.endsWith(' ✦')) sparkles(context, actor.x, y, time, layer * .13, scale)
      if (ornaments && (data.pet || data.aura || data.spark || data.growth)) drawFront(context,data,actor.x,y,time,fxScale,layer,actor,elapsed,zoom,width)
      const pickup = data.active.pickup
      const pickupAge = pickup && (Date.now() - pickup.at) / 2100
      const labelY = Math.max(40, placement.top - 18)
      const levelUpAge = time - (actor.levelUpAt ?? -Infinity)
      if (pickup && pickupAge >= 0 && pickupAge < 1) {
        context.save()
        context.globalAlpha *= 1 - pickupAge
        const top = labelY - (levelUpAge < 1650 ? 105 : 40) - pickupAge * 42
        const rewards = [pickup.candy && '🍬 +1', pickup.money && '+$' + pickup.money, pickup.masterBall && 'Master Ball +1'].filter(Boolean)
        rewards.forEach((reward, index) => label(context, reward, actor.x, top - index * 29, 25))
        context.restore()
      }
      if (showNames) {
        const nameInChat = data.displayName || viewer
        const display = nameInChat.length > 16 ? nameInChat.slice(0, 15) + '…' : nameInChat
        const names = [state.config.showViewerName !== false && display, state.config.showPokemonName !== false && (data.letter?key+' '+data.letter:data.variantLabel?key+' · '+data.variantLabel:key)].filter(Boolean)
        if (names.length) label(context, names.join(' | '), actor.x, labelY - 22, 23)
        const bounce = levelUpAge < 650 ? Math.sin(Math.PI * levelUpAge / 650) * 9 : 0
        label(context, 'Lv. ' + rank, actor.x, labelY + bounce * .3, 19 + bounce, bounce ? '#a2fce1' : '#fff')
        const start = xpAtLevel(rank)
        const fraction = rank >= maxLevel ? 1 : (data.collection[key] - start) / (xpAtLevel(rank + 1) - start)
        context.fillStyle = '#142c44'
        context.fillRect(actor.x - 27, labelY + 14, 54, 5)
        context.fillStyle = '#79d7ff'
        context.fillRect(actor.x - 27, labelY + 14, 54 * Math.max(0, Math.min(1, fraction)), 5)
      }
      if (levelUpAge < 1650) {
        const rise = levelUpAge / 1650
        context.globalAlpha *= Math.min(1, (1 - rise) * 2.5)
        label(context, state.bot?.language === 'es' ? '¡Subió de nivel!' : 'Level up!!', actor.x,
          labelY - 49 - rise * 44, 29, '#a2fce1')
      }
      context.restore()
      }
      if (foreground) foreground.push(paint)
      else paint()
    }
    if (foreground) for (const paint of foreground) paint()
    if (crowd) crowd.flush()
  }
  if(manual){
    signal?.addEventListener('abort',()=>{batch?.dispose();particles?.reset()},{once:true})
    return draw
  }
  requestAnimationFrame(draw)
  return async (page,statuses=[]) => {
    if (!page) return
    disabled=false
    try {
      if (batch?.failed) {
        batch.dispose()
        batch=undefined
      }
      if (!batch) batch = (await import('./sprite-instances.js')).createSpriteInstances(context, true)
      for(const kind of statuses)statusSheet(kind)
      if(batch.preparePage(page)) captions=undefined
      canvas.dataset.batch='gpu'
    } catch {
      disabled=true
      canvas.dataset.batch='fallback'
      batch?.dispose()
      batch=undefined
    }
  }
}

function drawMedal(c,e,x,y,t){
 const tree=e.what==='tree',bees=e.what==='bees'
 const color=tree?'#92ff9d':bees?'#ffd653':({hail:'#a3ebff',shards:'#5ffaff',rain:'#69bfff',blast:'#ff654d',sun:'#ffab46',poison:'#d78fff',heal:'#62ffac',chain:'#fff261'})[e.what]||'#ffd58a'
 c.save()
 c.translate(x,y-12)
 c.globalAlpha=Math.max(0,Math.min(1,t*5,(e.expires-e.at-t)*3))
 c.shadowColor=color;c.shadowBlur=9;c.strokeStyle=color;c.lineWidth=2.5
 const oval=(x,y,w,h,fill,angle=0)=>{
  c.beginPath();c.ellipse(x,y,w,h,angle,0,Math.PI*2);c.fillStyle=fill;c.fill()
 }
 c.beginPath();c.ellipse(0,0,46+8*Math.sin(5*t),12,0,0,7);c.stroke()
 if(tree){
  c.translate(58,-10)
  c.scale(1,Math.min(1,t*3))
  c.beginPath();c.moveTo(-9,0);c.quadraticCurveTo(1,-34,-6,-70);c.lineTo(6,-70);c.lineTo(9,0);c.fillStyle='#975231';c.fill()
  for(let i=0;i<10;i++)oval(24*Math.sin(i*2.4),-65-5*i+3*Math.sin(i+t*3),22,17,['#1da478','#81de69','#cef977'][i%3])
 }else if(bees){
  for(const dir of [-1,1]){
   c.save();c.translate(dir*(65+24*Math.cos(5*t)),-108+14*Math.sin(7*t+dir))
   c.scale(dir,1)
   for(const j of [-1,1])oval(-6,-12,6,16,'#dbf8ffcc',j*.8*Math.cos(t*35))
   oval(-6,0,17,10,'#f7bd3d');oval(-9,0,4,10,'#382542');oval(11,-4,9,9,'#ffdf52');oval(15,-6,3,4,'#b21946')
   for(const j of [-1,1])oval(12,j*10,13,3,'#fff',j*.3)
   c.restore()
  }
 }
 for(let i=0;i<12;i++){
  const a=i*2.4+t*2,h=(t*85+i*17)%125
  oval(Math.sin(a)*55,-h,2,4,color,a)
 }
 c.font='bold 16px system-ui';c.textAlign='center';c.fillStyle='#fff'
 c.fillText('✦ '+e.name,0,-156)
 c.restore()
}
