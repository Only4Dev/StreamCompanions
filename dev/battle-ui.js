import { battleClip, giantBossHeight, drawBossLift, drawVineRoots, sprite, spriteScale, warmBattleSprites } from '/sprites.js'
import { arena, battleRoster, battleManeuver, bossAttackLift, battleTeamSize, createBattle, createRoyalePreview, formAtLevel, hpColor, moveOptions, moves, movesFor, ultimateOptions } from './battle.js'
import raidBosses from '/ui/raid-bosses.json' with { type: 'json' }
import { maxLevel, ultimateLevel } from '/levels.js'
import { drawArea, drawBattleContact, drawChannel, drawClash, drawDigMound, drawField, drawGraveyard, drawHeavyFireImpact, drawHyper, drawOngoing, drawPoisonHazard, drawProjectile, drawPunch, drawStatus, drawTarget, drawUltimate, drawWaterImpact } from './battle-vfx.js'

const colors = { fire: '#ff8754', water: '#63b5ff', grass: '#9af36b', normal: '#fff3c1',
  electric: '#ffd454', ice: '#b3f3ff', poison: '#d599ff', ground: '#e7b176', fairy: '#ffc5e6',
  rock: '#e4c7a0', fighting: '#ffad70', flying: '#b9e5fb', steel: '#c3d5e9', bug: '#d8f496' }
const auras = {
  sleep: ['Zzz', '#e1b5ff'],
  speed: ['↑', '#9af36b'], evasion: ['≋', '#e1b5ff'], mind: ['✦', '#f2b3ff']
}
const palette = type => colors[type] ?? '#e1b5ff'
const teamColors = ['#79e0ff', '#ff9777', '#ffe080', '#cba6ff', '#9cf6ab',
  '#ffabd9', '#fcb460', '#8aafff', '#f0a2ff', '#9bebe0']
const words = {
  es: { roles: { defender: 'tanque', support: 'apoyo', melee: 'cuerpo a cuerpo', ranged: 'rango', mixed: 'mixto' }, tab: 'Combate dev', title: 'Laboratorio de combate', random: 'Ronda aleatoria', test: 'Probar movimiento',
    level: 'Nivel', pokemon: 'Pokémon de prueba', move: 'Movimiento', idle: 'Elige una ronda o un movimiento.',
    over: 'Fin de la ronda sin ganador', wins: 'ganó', victory: 'Victoria', live: 'Ronda en curso', manual: 'Prueba de movimiento',
    sudden: 'Muerte súbita', kit: 'Ataques disponibles en la prueba', all: 'Probar cualquier ataque', community: 'Batalla de viewers',
    communityError: 'Conecta Twitch y reúne al menos dos summons activos. Solo puede haber una batalla en curso.',
    hint: 'Pokédex Nacional · Las pruebas usan las mismas probabilidades de estado que la ronda.' },
  en: { roles: { defender: 'tank', support: 'support', melee: 'melee', ranged: 'ranged', mixed: 'mixed' }, tab: 'Battle dev', title: 'Battle lab', random: 'Random round', test: 'Test move',
    level: 'Level', pokemon: 'Test Pokémon', move: 'Move', idle: 'Choose a round or a move.',
    over: 'Round ended without a winner', wins: 'wins', victory: 'Victory', live: 'Round in progress', manual: 'Move test',
    sudden: 'Sudden death', kit: 'Moves available for testing', all: 'Try any move', community: 'Viewer battle',
    communityError: 'Connect Twitch and gather at least two active summons. Only one battle can run at a time.',
    hint: 'National Pokédex · Move tests use the same status chances as random rounds.' }
}

export function mountBattleLab({ catalog, mount, language, advanced = false }) {
  const pane = document.createElement('div')
  pane.className = 'battle-preview'
  pane.innerHTML = '<section><h2></h2><p class="lab-hint"></p><form class="lab-controls">' +
    '<label><span></span><select name="pokemon"></select></label>' +
    '<label><span></span><select name="move"></select></label>' +
    '<label><span></span><input name="level" type="number" min="1" max="' + maxLevel + '" value="45" required></label>' +
    '<label><input type="checkbox" name="allMoves"> <span></span></label>' +
    '<button type="button" data-start="random"></button><button type="submit" data-start="test"></button>' +
    '<button type="button" data-start="community"></button></form>' +
    '<form class="lab-royale"><label><span></span><select name="format"><option value="royale"></option><option value="duels"></option><option value="raid"></option></select></label>' +
    '<label><span></span><select name="teams"></select></label>' +
    '<label class="lab-boss" hidden><span></span><select name="boss"></select></label>' +
    '<label class="lab-raid-build" hidden><span></span><select name="raidBuild"><option value="full"></option><option value="untrained"></option><option value="offense"></option><option value="control"></option><option value="synergy"></option><option value="varied"></option></select></label>' +
    '<label><span></span><select name="pp"><option value="limited"></option><option value="unlimited"></option></select></label>' +
    '<label><span></span><select name="speed"><option value=".5">0.5×</option><option value="1" selected>1×</option><option value="2">2×</option></select></label>' +
    '<button type="submit" data-start="royale"></button><button type="button" data-start="replay" disabled></button>' +
    '<button type="button" data-start="pause" disabled></button></form><p class="lab-error" role="status"></p>' +
    '<p class="lab-learnset lab-hint"></p><p class="lab-status" role="status"></p><div class="lab-stage"><canvas width="1920" height="550"></canvas>' +
    '<div class="lab-victory" hidden aria-hidden="true"><span></span><strong></strong></div></div>' +
    '<details class="lab-teams" hidden><summary></summary><ul></ul></details></section>'
  mount.append(pane)
  const css = document.createElement('link')
  css.rel = 'stylesheet'
  css.href = '/dev/battle.css'
  document.head.append(css)
  const form = pane.querySelector('form')
  const royale = pane.querySelector('.lab-royale')
  const replayButton = royale.querySelector('[data-start="replay"]')
  const pauseButton = royale.querySelector('[data-start="pause"]')
  const canvas = pane.querySelector('canvas')
  const ctx = canvas.getContext('2d')
  const flash = document.createElement('canvas')
  const flashCtx = flash.getContext('2d')
  const victory = pane.querySelector('.lab-victory')
  const status = pane.querySelector('.lab-status')
  const error = pane.querySelector('.lab-error')
  const communityButton = form.querySelector('[data-start="community"]')
  communityButton.hidden = true
  if (!advanced) {
    for (const label of form.querySelectorAll('label')) label.hidden = !label.querySelector('[name="level"]')
    form.querySelector('[data-start="test"]').hidden = true
    pane.querySelector('.lab-learnset').hidden = true
  }
  const learnset = pane.querySelector('.lab-learnset')
  const art = new Map(catalog.map(species => [Number(species.id), species]))
  const roster = battleRoster.filter(([id]) => art.has(id))
  const rosterById = new Map(roster.map(row => [row[0], row]))
  const bossOptions = raidBosses.bosses.filter(entry => rosterById.has(entry.species))
  bossOptions.forEach((entry, index) => royale.elements.boss.add(new Option(entry.name, index)))
  const defaultBoss = bossOptions.findIndex(entry => entry.species === 9)
  if (defaultBoss >= 0) royale.elements.boss.value = defaultBoss
  const teamDetails = pane.querySelector('.lab-teams')
  const showBoss = () => {
    const hidden = royale.elements.format.value !== 'raid'
    pane.querySelector('.lab-boss').hidden = hidden
    pane.querySelector('.lab-raid-build').hidden = hidden
  }
  royale.elements.format.addEventListener('change', showBoss)
  function showBuilds() {
    teamDetails.hidden = !localRoyale
    if (!localRoyale) return
    const list = teamDetails.querySelector('ul')
    list.replaceChildren(...battle.actors.filter(actor => !actor.boss).map(actor => {
      const row = document.createElement('li')
      const role = words[language()].roles[actor.behaviour] ?? actor.behaviour
      row.textContent = '#' + (actor.viewerId ?? actor.team) + ' · ' + actor.name + ' · ' + role + ' · ' +
        (language() === 'es' ? 'Apoyo ' : 'Support ') + actor.supportPower + ' · ' + actor.kit.map(id => moves[id].name).join(' / ')
      return row
    }))
  }
  const importHint = { es: 'Importa el catálogo PMD para ver todos los sprites.', en: 'Import the PMD catalog to see every sprite.' }
  for (const [id] of roster) form.elements.pokemon.add(new Option(art.get(id).name, id))
  function showLearnset() {
    const species = roster.find(([id]) => id === Number(form.elements.pokemon.value))
    if (!species) return
    const combatant = build(species)
    const learned = movesFor(combatant.id, combatant.types, combatant.final, combatant.level)
    learnset.textContent = combatant.name + ' · ' + words[language()].kit + ' · ' + learned.map(key => moves[key].name).join(' / ')
    const selector = pane.querySelector('select[name="move"]')
    const options = pane.querySelector('input[name="allMoves"]').checked ? Object.keys(moves) :
      moveOptions(combatant.id, combatant.types, combatant.final, combatant.level)
    if (Array.from(selector.options, option => option.value).join() === options.join()) return
    const previous = selector.value
    selector.replaceChildren(...options.map(key => {
      const move = moves[key]
      const chance = move.chance ? ' · ' + Math.round(move.chance * 100) + '%' : ''
      return new Option(move.name + chance, key)
    }))
    if (options.includes(previous)) selector.value = previous
  }
  form.addEventListener('input', showLearnset)
  if (!roster.length) {
    for (const button of form.querySelectorAll('button')) button.disabled = true
  }

  let battle
  let isAuto
  let last
  let accumulated = 0
  let postRound = 0
  let decisive = false
  let healthBars = new Map()
  let previousPositions = []
  let series
  let remote = false
  let royaleSeed
  let localRoyale = false
  let paused = false
  let pollId = 0
  function build(species, previewEvolution = false) {
    const level = Number(form.elements.level.value)
    const evolvedId = previewEvolution ? formAtLevel(species[0], level) : species[0]
    const [id, stats, types, final] = rosterById.get(evolvedId) ?? species
    const pokemon = art.get(id)
    return { id, stats, types, final, name: pokemon.name, level,
      margin: Math.max(75, ...Object.values(pokemon.normal?.animations ?? {}).map(clip => clip.width * spriteScale(clip, 3) / 2 + 18)) }
  }
  function reset(entries, auto, preview) {
    series = preview?.battle ? preview : undefined
    localRoyale = Boolean(preview)
    paused = false
    pauseButton.disabled = !preview
    updatePauseLabel()
    pollId++
    remote = !entries && !preview
    battle = series?.battle ?? preview ?? (entries ? createBattle(entries, { auto }) : null)
    previousPositions = battle?.actors.map(actor => actor.x) ?? []
    for (const actor of battle?.actors ?? []) warmBattleSprites(art.get(actor.id)?.normal?.animations)
    error.textContent = ''
    isAuto = auto
    learnset.hidden = auto
    last = undefined
    accumulated = 0
    postRound = 0
    decisive = false
    healthBars = new Map()
    victory.hidden = true
    showBuilds()
  }
  function updatePauseLabel() {
    pauseButton.textContent = language() === 'es' ? (paused ? 'Continuar' : 'Pausar') : (paused ? 'Resume' : 'Pause')
  }
  function startRoyale() {
    if (!form.reportValidity()) return
    if (Number(royale.elements.teams.value) < 2 && royale.elements.format.value !== 'raid') {
      error.textContent = language() === 'es' ? 'Elige al menos dos equipos.' : 'Choose at least two teams.'
      return
    }
    const isRaid = royale.elements.format.value === 'raid'
    const selectedBoss = bossOptions[Number(royale.elements.boss.value)]
    if (isRaid && !selectedBoss) { error.textContent = importHint[language()]; return }
    const boss = isRaid ? { ...build(rosterById.get(selectedBoss.species)), name: selectedBoss.name,
      level: 50, boss: true, team: 'raid-boss', bossMoves: selectedBoss.moves, bossUltimate: selectedBoss.ultimate,
      bossForm: selectedBoss.megaForm, stageHpFactor: selectedBoss.stageHpFactor,
      raidStats: { ...selectedBoss.stats, maxHp: 100000 }, margin: 180 } : undefined
    const preview = createRoyalePreview({
      teamCount: Number(royale.elements.teams.value), level: Number(form.elements.level.value), seed: royaleSeed,
      infinitePp: royale.elements.pp.value === 'unlimited', format: royale.elements.format.value,
      boss, raidBuild: royale.elements.raidBuild.value, species: id => rosterById.has(id) ? build(rosterById.get(id)) : undefined
    })
    if (!preview) {
      error.textContent = importHint[language()]
      return
    }
    reset(null, true, preview)
    replayButton.disabled = false
  }
  royale.addEventListener('submit', event => {
    event.preventDefault()
    royaleSeed = Math.floor(Math.random() * 2 ** 32)
    startRoyale()
  })
  replayButton.addEventListener('click', startRoyale)
  pauseButton.addEventListener('click', () => {
    paused = !paused
    updatePauseLabel()
  })
  communityButton.addEventListener('click', async () => {
    communityButton.disabled = true
    try {
      const start = await fetch('/demo', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ startCommunityBattle: true }) })
      if (!start.ok && start.status !== 409) throw new Error('Battle unavailable')
      const response = await fetch('/dev/community-battle')
      const initial = await response.json()
      if (!initial || initial.over && !start.ok) throw new Error('Battle unavailable')
      reset(null, true)
      battle = initial
      const id = pollId
      const poll = async () => {
        if (id !== pollId || battle.over) return
        try {
          if (!pane.hidden) {
            const result = await fetch('/dev/community-battle')
            const next = await result.json()
            if (id === pollId && next) battle = next
          }
        } finally {
          if (id === pollId && !battle.over) setTimeout(() => poll().catch(console.warn), 65)
        }
      }
      void poll().catch(console.warn)
    } catch {
      error.textContent = words[language()].communityError
    } finally {
      communityButton.disabled = false
    }
  })
  form.querySelector('[data-start="random"]').addEventListener('click', () => {
    if (!form.reportValidity()) return
    const pool = [...new Map(roster.map(species => [build(species, true).id, species])).values()]
    const count = Math.min(pool.length, 4 + Math.floor(Math.random() * 3))
    const entries = Array.from({ length: count }, () => {
      const entry = build(pool.splice(Math.floor(Math.random() * pool.length), 1)[0], true)
      const options = moveOptions(entry.id, entry.types, entry.final, entry.level).filter(key => !moves[key].ultimate)
      entry.selectedMoves = Array.from({ length: Math.min(4, options.length) }, () =>
        options.splice(Math.floor(Math.random() * options.length), 1)[0])
      const ultimates = ultimateOptions(entry.types, entry.level)
      entry.selectedUltimate = ultimates[Math.floor(Math.random() * ultimates.length)]
      return entry
    })
    reset(entries, true)
  })
  form.addEventListener('submit', event => {
    event.preventDefault()
    const moveId = form.elements.move.value
    const move = moves[moveId]
    let source = roster.find(([id]) => id === Number(form.elements.pokemon.value))
    if (move.ultimate && source?.[2][0] !== move.ultimate) {
      source = roster.find(([, , types]) => types[0] === move.ultimate) ??
        roster.find(([, , types]) => types.includes(move.ultimate)) ?? source
    }
    if (!source) return
    const opponent = roster.find(([id]) => id === 19 && id !== source[0]) ?? roster.find(([id]) => id !== source[0])
    if (!opponent) return
    form.elements.pokemon.value = source[0]
    if (move.ultimate && Number(form.elements.level.value) < ultimateLevel) form.elements.level.value = ultimateLevel
    showLearnset()
    reset([build(source), build(opponent)], false)
    battle.actors[0].x = arena.width / 2 - 140
    battle.actors[1].x = battle.actors[0].x + (['projectile', 'target', 'pierce'].includes(move.kind) ? 270 : 100)
    battle.manual(0, moveId)
  })

  function text(value, x, y, size = 22, color = '#fff', border = 4) {
    ctx.font = 'bold ' + size + 'px system-ui'
    ctx.textAlign = 'center'
    ctx.lineWidth = border
    ctx.lineJoin = 'round'
    ctx.strokeStyle = '#17272c'
    ctx.strokeText(value, x, y)
    ctx.fillStyle = color
    ctx.fillText(value, x, y)
  }

  function drawHealth(actor, x, y, time, delta) {
    const health = actor.hp / actor.maxHp
    const bar = healthBars.get(actor.index) ?? { hp: 1, trail: 1, changed: -1 }
    if (health < bar.hp) bar.changed = time
    bar.hp = health
    if (time - bar.changed > .13) {
      bar.trail += (health - bar.trail) * (1 - Math.exp(-delta * 11))
    }
    healthBars.set(actor.index, bar)
    const age = time - bar.changed
    const jitter = age < .14 ? Math.sin(age * 170) * (1 - age / .14) * 4 : 0
    ctx.fillStyle = '#142229'
    ctx.fillRect(x - 55 + jitter, y - 66, 110, 12)
    ctx.fillStyle = '#fff7e2'
    ctx.fillRect(x - 53 + jitter, y - 64, 106 * bar.trail, 8)
    ctx.fillStyle = age < .055 ? '#fff' : hpColor(health)
    ctx.fillRect(x - 53 + jitter, y - 64, 106 * health, 8)
    if (actor.hasUltimate && actor.ultimatePp > 0 && actor.hp) {
      const amount = actor.ultimateCharge / 100
      ctx.fillStyle = '#142229'
      ctx.fillRect(x - 55 + jitter, y - 54, 110, 6)
      ctx.fillStyle = amount >= 1 ? '#ffef9b' : '#e9ad3b'
      ctx.fillRect(x - 53 + jitter, y - 53, 106 * amount, 4)
      if (Number.isFinite(actor.ultimatePp)) {
        for (let i = 0; i < actor.ultimatePp; i++) ctx.fillRect(x + 58 + i * 7, y - 53, 4, 4)
      }
    }
  }

  function drawUltimateMarker(x, y, time) {
    const top = y - 112 + Math.sin(time * 9) * 3
    ctx.save()
    ctx.lineJoin = 'round'
    ctx.lineWidth = 3
    ctx.strokeStyle = '#142e45'
    ctx.fillStyle = '#86ecff'
    ctx.beginPath()
    ctx.moveTo(x - 11, top)
    ctx.lineTo(x + 11, top)
    ctx.lineTo(x, top + 13)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#d8fbff'
    ctx.fillRect(x - 5, top + 3, 10, 2)
    ctx.restore()
  }

  function flashSprite(clip, x, y, direction, elapsed, strength, color = '#fff0cc') {
    if (!clip || strength <= 0) return
    const width = clip.width * 3
    const height = clip.height * 3
    if (flash.width !== width || flash.height !== height) {
      flash.width = width
      flash.height = height
    }
    flashCtx.clearRect(0, 0, width, height)
    flashCtx.imageSmoothingEnabled = false
    if (!sprite(flashCtx, clip, width / 2, height / 2, direction, elapsed, false, 3, true)) return
    flashCtx.globalCompositeOperation = 'source-in'
    flashCtx.fillStyle = color
    flashCtx.fillRect(0, 0, width, height)
    flashCtx.globalCompositeOperation = 'source-over'
    ctx.save()
    ctx.globalAlpha *= strength
    ctx.drawImage(flash, Math.round(x - width / 2), Math.round(y - height / 2))
    ctx.restore()
  }

  function draw(now) {
    requestAnimationFrame(draw)
    if (mount.closest('[hidden]')) { last = undefined; return }
    if (!battle) return
    const delta = last === undefined ? 0 : Math.min(.1, (now - last) / 1000)
    last = now
    if (battle.over) {
      decisive = isAuto && !!battle.winner && battle.actors.some(actor => actor.faintedAt === battle.time)
      postRound += delta
    }
    const step = 1 / 30
    if (!remote && !paused && !(series ?? battle).over) {
      accumulated = Math.min(.15, accumulated + delta * (localRoyale ? Number(royale.elements.speed.value) : 1))
      while (accumulated >= step && !(series ?? battle).over) {
        previousPositions = battle.actors.map(actor => actor.x)
        ;(series ?? battle).step(step)
        if (series && battle !== series.battle) {
          battle = series.battle
          previousPositions = battle.actors.map(actor => actor.x)
          postRound = 0
          decisive = false
          healthBars.clear()
          victory.hidden = true
          showBuilds()
        }
        accumulated -= step
      }
    }
    const slowWindow = decisive ? Math.min(postRound, .95) : 0
    const fraction = remote || battle.over ? 1 : Math.min(1, accumulated / step)
    const visualTime = battle.time + (battle.over ? slowWindow * .28 + postRound - slowWindow : accumulated)
    const winner = battle.over ? series?.winner ?? battle.winner : undefined
    const showWinner = !!winner && postRound >= (decisive ? 1.35 : .65)
    ctx.reset()
    ctx.imageSmoothingEnabled = false
    ctx.save()
    const recentHit = battle.effects.find(effect => effect.kind === 'hit' && effect.damage && visualTime - effect.at < .12)
    const release = battle.effects.find(effect => effect.kind === 'ultimate' && visualTime - effect.at < .11)
    const crowded = localRoyale && battle.actors.length > 9
    if (recentHit && !crowded) {
      const age = visualTime - recentHit.at
      ctx.translate(Math.sin(age * 155) * (1 - age / .12) * (release ? 11 : decisive ? 8 : 3),
        release ? Math.cos(age * 137) * (1 - age / .12) * 4 : 0)
    }
    if (battle.field) drawField(ctx, battle.field, arena.width, arena.height, arena.floor, visualTime)
    const ultimates = battle.ultimates
    if (ultimates.length) {
      ctx.fillStyle = '#0814247a'
      ctx.fillRect(0, 0, arena.width, arena.height)
      if (ultimates.some(ultimate => ultimate.visual === 'nightmare')) drawGraveyard(ctx, arena.width, arena.floor, visualTime)
      for (const ultimate of ultimates) drawChannel(ctx, battle.actors[ultimate.index].x, arena.floor, visualTime, '#7ce9ff')
      if (release) {
        ctx.fillStyle = '#9adfff1c'
        ctx.fillRect(0, 0, arena.width, arena.height)
      }
    }
    const healFeedback = new Map()
    const tauntFeedback = new Set()
    for (const effect of battle.effects) {
      if (effect.kind === 'heal-feedback' && effect.expires > visualTime) healFeedback.set(effect.target, effect)
      if (effect.kind === 'taunt-feedback' && effect.expires > visualTime) tauntFeedback.add(effect.target)
      if (effect.expires <= visualTime || ['hit', 'move-cue', 'heal-feedback', 'taunt-feedback', 'sanctuary'].includes(effect.kind)) continue
      if (effect.kind === 'geyser') {
        if (effect.at <= visualTime) drawArea(ctx, { ...effect, reach: 76, visual: 'storm' }, arena.floor, '#89d9ff', visualTime)
        continue
      }
      if (effect.kind === 'muzzle') { drawBattleContact(ctx, effect.x, arena.floor, effect, visualTime); continue }
      if (effect.kind === 'ultimate') {
        drawUltimate(ctx, effect, arena.width, arena.floor, visualTime, palette(effect.type))
        continue
      }
      if (effect.kind === 'hazard') {
        drawPoisonHazard(ctx, effect, arena.floor, visualTime)
        continue
      }
      if (effect.kind === 'clash') {
        drawClash(ctx, effect.x, arena.floor, visualTime - effect.at)
        continue
      }
      if (effect.visual === 'channel') {
        drawChannel(ctx, effect.x, arena.floor, visualTime, palette(effect.type))
        continue
      }
      if (effect.visual === 'hyper') {
        drawHyper(ctx, effect, arena.width, arena.floor, visualTime)
        continue
      }
      if (effect.kind === 'target') {
        drawTarget(ctx, effect, arena.floor, visualTime)
        continue
      }
      drawArea(ctx, effect, arena.floor, palette(effect.type), visualTime)
    }
    for (const actor of battle.actors) {
      const ultimate = battle.ultimateFor(actor)
      const faintAge = actor.hp ? 0 : visualTime - actor.faintedAt
      if (!actor.hp && (!Number.isFinite(faintAge) || faintAge >= .62)) continue
      if (actor.sanctuaryUntil > battle.time) drawChannel(ctx, actor.x, arena.floor - 15, visualTime, '#ffce57')
      if (actor.cast?.move.healingCast) drawChannel(ctx, actor.x, arena.floor, visualTime, '#67f59a')
      const appearance = actor.appearance ?? actor
      const base = art.get(appearance.id)
      const form = base?.battleForms?.[actor.bossForm ?? appearance.form]
      const pokemon = form ? { ...base, normal: form.normal ?? base.normal, shiny: form.shiny ?? base.shiny } : base
      const animations = (appearance.shiny ? pokemon?.shiny ?? pokemon?.normal : pokemon?.normal)?.animations
      const hurt = actor.hurtUntil > battle.time
      const frozen = actor.status?.kind === 'freeze'
      const asleep = actor.status?.kind === 'sleep'
      const resting = asleep || actor.exhaustedUntil > battle.time
      const motion = !actor.hp ? 'Faint' :
        frozen ? 'Idle' : resting ? 'Sleep' : hurt ? 'Hurt' : actor.motion
      const clip = battleClip(animations, motion, actor.cast?.move.kind)
      const opacity = actor.hp ? 1 : Math.max(0, 1 - faintAge / .62)
      const drift = actor.hp ? 0 : 1 - Math.exp(-6 * faintAge)
      const scene = !actor.boss && battle.effects.find(effect => effect.kind === 'ultimate' &&
        effect.source !== actor.index && effect.expires > visualTime &&
        (effect.visual === 'tornado' || effect.visual === 'telekinesis' && !effect.pulse))
      const lifted = Boolean(scene)
      const previousX = previousPositions[actor.index] ?? actor.x
      const position = Math.abs(actor.x - previousX) > 100 ? actor.x : previousX + (actor.x - previousX) * fraction
      const orbit = lifted && scene.visual === 'tornado' ? arena.width / 2 + Math.cos(visualTime * 8 + actor.index) * 185 : position
      const x = Math.min(arena.width - actor.margin, Math.max(actor.margin, orbit + drift * actor.knockback * .11))
      const maneuver = battleManeuver(actor, battle.time)
      const lane = localRoyale && battle.actors.length > 9 ? ((actor.index * 3 + Math.floor(actor.index / 3)) % 7 - 3) * 23 : 0
      const scale = localRoyale && battle.actors.length > 9 ? 1.9 : 3
      const bossPose = actor.boss ? { bossHeight: giantBossHeight(arena.floor), viewportWidth: arena.width, floor: arena.floor } : undefined
      const bossLift = bossAttackLift(actor, visualTime, ultimate)
      drawBossLift(ctx, x, arena.floor + lane, bossLift)
      const y = arena.floor + lane + drift * 19 - (lifted ? 64 + Math.sin(visualTime * 12 + actor.index) * 23 : 0) -
        (maneuver?.kind === 'fly' ? Math.sin(Math.PI * maneuver.phase) * 130 : 0) - bossLift
      ctx.save()
      ctx.globalAlpha = opacity
      if (actor.motion === 'Run' && actor.dashUntil > battle.time) {
        ctx.fillStyle = '#d8f3e4'
        for (let i = 1; i <= 5; i++) {
          ctx.globalAlpha = opacity * (.58 - i * .08)
          ctx.fillRect(x - actor.direction * (30 + i * 15), y + (i % 3 - 1) * 11, 22 + i * 4, 3)
        }
        ctx.globalAlpha = opacity
      }
      const hurtAge = visualTime - (actor.hurtUntil - .35)
      const elapsed = !actor.hp ? faintAge * 1000 :
        frozen ? 0 : Math.max(0, visualTime - (hurt ? actor.hurtUntil - .35 : actor.motionSince)) * 1000
      const frameTime = motion === 'Run' && !animations?.Run ? elapsed * 1.8 : elapsed
      if (actor.sanctuaryUntil > battle.time) ctx.filter = 'sepia(1) saturate(2.3) brightness(1.45)'
      ctx.save()
      if (actor.danceUntil > battle.time) {
        ctx.translate(x, y - 28)
        ctx.rotate((visualTime - (actor.danceUntil - 3)) * Math.PI * 4)
        ctx.translate(-x, -(y - 28))
      }
      const digging = maneuver?.kind === 'dig'
      if (digging) drawDigMound(ctx, x, y, battle.time)
      if ((!digging || actor.boss) && !sprite(ctx, clip, x, y, actor.direction, frameTime, frozen, scale, !actor.hp || hurt || !!actor.cast, actor.boss, bossPose)) {
        text(actor.name.slice(0, 1), x, y + 5, 36, '#e7e0be')
      }
      ctx.restore()
      ctx.filter = 'none'
      if (ultimate?.index === actor.index && !actor.boss) {
        const pulse = .58 + Math.sin(visualTime * 16) * .18
        for (const offset of [-4, 4]) flashSprite(clip, x + offset, y, actor.direction, elapsed, pulse, '#78e9ff')
        sprite(ctx, clip, x, y, actor.direction, elapsed, false, 3, true)
      }
      if (!crowded && hurtAge >= 0 && hurtAge < .16) flashSprite(clip, x, y, actor.direction, elapsed, .88 * (1 - hurtAge / .16))
      if (actor.hp && actor.status && !asleep) {
        drawStatus(ctx, actor.status.kind, x, y - 110, visualTime, 30, 26)
      }
      if (actor.hp && actor.ongoing) drawOngoing(ctx, actor.ongoing.kind, x, y, battle.time)
      if (actor.hp && actor.leech) drawTarget(ctx, { visual: 'seed', x, at: battle.time - .4, expires: battle.time + .6 }, y, battle.time)
      const activeEffects = actor.hp ? Object.keys(actor.boosts).filter(key => actor.boosts[key] > battle.time) : []
      if (actor.hp && resting && !frozen) activeEffects.unshift('sleep')
      if (actor.hp && actor.confusion) text('✦ • ✦', x, y - 108, 22, '#f9a4ff')
      if (actor.hp && actor.flinchUntil > battle.time) text('✦ ✦', x, y - 108, 22, '#ffe299')
      activeEffects.forEach((key, index) => {
        const [symbol, color] = auras[key]
        const phase = battle.time * (key === 'paralysis' ? 12 : 5) + index
        text(symbol, x + (index - (activeEffects.length - 1) / 2) * 27 + Math.cos(phase) * 8,
          y - 106 + Math.sin(phase) * 7, 24, color)
      })
      if (localRoyale && actor.hp && battle.hasHealingAura(actor)) {
        drawChannel(ctx, x, y - 15, visualTime, '#67f59a')
        for (let i = 0; i < 3; i++) {
          const rise = (visualTime + i / 3) % 1
          text('+', x + (i - 1) * 15, y - 16 - rise * 44, 16, '#88ffae', 2)
        }
      }
      if (localRoyale && tauntFeedback.has(actor.index)) {
        text('Taunted!', x, y - 101, 18, '#ffbb71', 3)
      }
      const heal = healFeedback.get(actor.index)
      if (localRoyale && heal) {
        const age = visualTime - heal.at
        if (!heal.periodic && age < .45) drawChannel(ctx, x, y - 22, visualTime, '#65ffa8')
        text('+' + Math.round(heal.amount), x + 16, y - 93 - age * 30, 17, '#88ffae', 2)
      }
      if (localRoyale) {
        const color = actor.boss ? '#ffd37b' : teamColors[((actor.viewerId ?? actor.team) - 1) % teamColors.length]
        const width = scale === 3 ? 74 : 42
        text(actor.boss ? actor.name : String(actor.viewerId ?? actor.team), x, y + 17, 17, color, 3)
        ctx.fillStyle = '#142229'
        ctx.fillRect(x - width / 2, y - 51, width, 5)
        ctx.fillStyle = color
        ctx.fillRect(x - width / 2, y - 51, width * actor.hp / actor.maxHp, 5)
      } else {
        text((actor.ownerName ? actor.ownerName + ' · ' : '') + (appearance.disguised ? appearance.name : actor.name) + ' · Lv. ' + actor.level, x, y - 76)
        drawHealth(actor, x, y, visualTime, delta)
      }
      if (ultimate?.index === actor.index) drawUltimateMarker(x, y, visualTime)
      ctx.restore()
    }
    for (const projectile of battle.projectiles) {
      const shot = remote || battle.over ? projectile : { ...projectile, x: projectile.x -
        projectile.direction * 720 * Math.min(step * (1 - fraction), Math.max(0, battle.time - projectile.at)) }
      if (visualTime >= shot.end || (battle.over && postRound > .3)) continue
      const color = palette(shot.move.type ?? shot.actor.types[0])
      if (shot.move.visual === 'beam') {
        ctx.save()
        ctx.shadowColor = color
        ctx.shadowBlur = 13
        ctx.fillRect(shot.x - shot.direction * 65, arena.floor - 7, shot.direction * 65, 14)
        ctx.fillStyle = '#fff6d8'
        ctx.fillRect(shot.x - shot.direction * 55, arena.floor - 2, shot.direction * 55, 4)
        ctx.restore()
        continue
      }
      drawProjectile(ctx, shot, arena.floor, visualTime)
    }
    for (const effect of battle.effects) {
      if (effect.kind !== 'hit' || effect.expires <= visualTime) continue
      const elapsed = visualTime - effect.at
      ctx.fillStyle = palette(effect.type)
      if (effect.damage && effect.visual === 'punch') drawPunch(ctx, effect.x, arena.floor, elapsed)
      if (effect.damage && effect.visual === 'fireblast') drawHeavyFireImpact(ctx, effect.x, arena.floor, elapsed)
      if (effect.damage && effect.visual === 'hydro') drawWaterImpact(ctx, effect.x, arena.floor, elapsed)
      if (effect.damage && effect.visual === 'drain') drawTarget(ctx, effect, arena.floor, visualTime)
      if (effect.damage) {
        ctx.save()
        ctx.globalAlpha = Math.max(0, 1 - elapsed / .34)
        ctx.strokeStyle = decisive ? '#fff1b0' : palette(effect.type)
        ctx.lineWidth = decisive ? 7 : 4
        ctx.beginPath()
        ctx.arc(effect.x, arena.floor, 13 + elapsed * (decisive ? 240 : 145), 0, Math.PI * 2)
        ctx.stroke()
        ctx.restore()
      }
      for (let i = 0; i < (crowded ? 2 : 6); i++) {
        const angle = i * Math.PI / 3
        const distance = 8 + elapsed * 92
        ctx.fillRect(effect.x + Math.cos(angle) * distance, arena.floor + Math.sin(angle) * distance, 6, 6)
      }
      const label = effect.dodged ? (language() === 'es' ? 'Esquivó' : 'Dodged') :
        effect.damage ? '−' + effect.damage + (effect.critical ? ' !!!' : '') : '•'
      text(label, effect.x, arena.floor - 32 - elapsed * 83, effect.critical ? 39 : 29, effect.critical ? '#ffd066' : '#fff4e3', 7)
    }
    ctx.restore()
    const copy = words[language()]
    if (showWinner) {
      if (victory.hidden) {
        victory.lastElementChild.textContent = localRoyale && !battle.raid ? (language() === 'es' ? 'Equipo ' : 'Team ') + winner.team : battle.raid && !winner.boss ? (language() === 'es' ? 'Jefe derrotado' : 'Boss defeated') : winner.name
        victory.hidden = false
      }
      if (victory.firstElementChild.textContent !== copy.victory) victory.firstElementChild.textContent = copy.victory
    }
    const remaining = localRoyale ? new Set(battle.actors.filter(actor => actor.hp > 0 && !actor.boss).map(actor => actor.viewerId ?? actor.team)).size : 0
    if ((series ?? battle).over && localRoyale) pauseButton.disabled = true
    const raidClock = !battle.raid ? '' : Number.isInteger(battle.raidEnragePercent)
      ? ' · ' + (language() === 'es' ? 'Furia' : 'Enrage') + ' +' + battle.raidEnragePercent + '%'
      : ' · ' + Math.ceil(battle.remaining) + ' s'
    const nextStatus = localRoyale ? (showWinner ? victory.lastElementChild.textContent + ' · ' + copy.victory :
      (battle.over ? copy.over : (language() === 'es' ? remaining + ' equipos activos' : remaining + ' active teams')) +
      raidClock) : showWinner ? battle.winner.name + ' ' + copy.wins :
      battle.over && !battle.winner ? copy.over : battle.suddenDeath ? copy.sudden : isAuto ? copy.live : copy.manual
    const stage = series?.phase === 'raid' ? (language() === 'es' ? 'Tanda ' : 'Raid stage ') :
      series?.phase === 'pool' ? (language() === 'es' ? 'Grupo ' : 'Pool ') : (language() === 'es' ? 'Duelo ' : 'Duel ')
    const displayStatus = series ? stage + series.round +
      ' / ' + series.total + ' · ' + nextStatus : nextStatus
    if (status.textContent !== displayStatus) status.textContent = displayStatus
  }
  requestAnimationFrame(draw)
  return () => {
    const copy = words[language()]
    pane.querySelector('h2').textContent = language() === 'es' ? 'Vista previa de batalla' : 'Battle preview'
    pane.querySelector('.lab-hint').textContent = language() === 'es' ? 'Prueba una ronda con Pokémon aleatorios sin afectar el directo ni el progreso.' : 'Simulate a round with random Pokémon without affecting the stream or progress.'
    for (const [index, label] of form.querySelectorAll('label span').entries()) {
      label.textContent = [copy.pokemon, copy.move, copy.level, copy.all][index]
    }
    const es = language() === 'es'
    const teamCount = royale.elements.teams.value || '2'
    royale.elements.teams.replaceChildren(...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 20, 40, 60, 100].map(count =>
      new Option(count + (es ? (count === 1 ? ' equipo · ' : ' equipos · ') : (count === 1 ? ' team · ' : ' teams · ')) + count * battleTeamSize + ' Pokémon', count)))
    royale.elements.teams.value = teamCount
    for (const [index, label] of royale.querySelectorAll('label span').entries()) {
      label.textContent = [es ? 'Formato offline' : 'Offline format', es ? 'Equipos' : 'Teams', es ? 'Jefe' : 'Boss', es ? 'Composición' : 'Composition', es ? 'Recursos' : 'Resources', es ? 'Velocidad' : 'Speed'][index]
    }
    royale.elements.format.options[0].text = 'Royale'
    royale.elements.format.options[1].text = es ? 'Duelos 4v4' : '4v4 duels'
    royale.elements.format.options[2].text = es ? 'Jefe por tandas' : 'Staged boss raid'
    const trainingLabels = es ? ['Equilibrado · 75 vitaminas', 'Equilibrado · sin vitaminas', '4 DPS · 75 vitaminas',
      'Debuffer · 75 vitaminas', 'Buff + debuff + parálisis', 'Composiciones variadas'] : ['Balanced · 75 vitamins', 'Balanced · no vitamins',
      '4 DPS · 75 vitamins', 'Debuffer · 75 vitamins', 'Buff + debuff + paralysis', 'Varied teams']
    trainingLabels.forEach((label, i) => { royale.elements.raidBuild.options[i].text = label })
    teamDetails.querySelector('summary').textContent = es ? 'Ver composiciones y movimientos' : 'View teams and moves'
    royale.elements.pp.options[0].text = es ? 'Con PP' : 'With PP'
    royale.elements.pp.options[1].text = es ? 'Sin PP · solo cooldown' : 'No PP · cooldowns only'
    royale.querySelector('[data-start="royale"]').textContent = es ? 'Simular' : 'Simulate'
    replayButton.textContent = es ? 'Repetir semilla' : 'Replay seed'
    updatePauseLabel()
    form.querySelector('[data-start="random"]').textContent = copy.random
    form.querySelector('[data-start="test"]').textContent = copy.test
    communityButton.textContent = copy.community
    showLearnset()
    if (!battle) status.textContent = roster.length ? copy.idle : importHint[language()]
  }
}
