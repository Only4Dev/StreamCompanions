export function createPokemonCry() {
  const cached = new Map()
  let context, active, pending, turn = 0
  async function play(id, base) {
    if (!Number.isInteger(id) || id < 1) return
    pending = [id, base]
    if (context?.state !== 'running') return
    pending = undefined
    const request = ++turn
    try {
      let buffer = cached.get(id)
      if (!buffer) {
        const root = 'https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon/'
        const paths = ['latest/' + id, 'legacy/' + id]
        if (base && base !== id) paths.push('latest/' + base)
        for (const path of paths) {
          try {
            const response = await fetch(root + path + '.ogg', { signal: AbortSignal.timeout(4000) })
            if (response.ok) {
              buffer = await context.decodeAudioData(await response.arrayBuffer())
              break
            }
          } catch { /* try another available recording */ }
        }
        if (!buffer) return
        if (cached.size >= 12) cached.delete(cached.keys().next().value)
        cached.set(id, buffer)
      }
      if (request !== turn) return
      active?.stop()
      const voice = context.createBufferSource()
      const volume = context.createGain()
      volume.gain.value = .34
      voice.buffer = buffer
      voice.connect(volume).connect(context.destination)
      active = voice
      voice.onended = () => { if (active === voice) active = undefined; voice.disconnect(); volume.disconnect() }
      voice.start()
    } catch { /* audio is optional */ }
  }
  return {
    async enable() {
      try {
        const Audio = globalThis.AudioContext ?? globalThis.webkitAudioContext
        if (!Audio) return false
        context ??= new Audio()
        await context.resume()
        if (pending) void play(...pending)
        return context.state === 'running'
      } catch { return false }
    },
    play,
    stop() { turn++; pending = undefined; active?.stop(); active = undefined }
  }
}

export function createOverlayCry() {
  const audio = new Audio()
  audio.preload = 'auto'
  let current = 0
  async function play(id, baseId, volume) {
    const token = ++current
    if (!Number.isInteger(id) || id < 1 || volume <= 0) return
    audio.volume = Math.max(0, Math.min(1, volume))
    const paths = ['latest/' + id, 'legacy/' + id]
    if (baseId && baseId !== id) paths.push('latest/' + baseId)
    for (const path of paths) {
      if (token !== current) return
      try {
        audio.src = 'https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon/' + path + '.ogg'
        await audio.play()
        return
      } catch (error) {
        if (error.name === 'NotAllowedError') return
      }
    }
  }
  return {
    play,
    stop() { current++; audio.pause(); audio.removeAttribute('src'); audio.load() }
  }
}

export function bindCryToggle(button, player, onEnable) {
  const key = 'sc-pokemon-cries'
  let on = false
  try { on = localStorage.getItem(key) === '1' } catch {}
  function render() {
    button.setAttribute('aria-pressed', String(on))
    button.textContent = on ? button.dataset.on : button.dataset.off
  }
  render()
  button.addEventListener('click', async () => {
    on = !on
    try { localStorage.setItem(key, Number(on)) } catch {}
    render()
    if (!on) player.stop()
    else {
      await player.enable()
      if (on) onEnable?.()
    }
  })
  return {
    enable() { if (on) return player.enable() },
    play(id, baseId) { if (on) return player.play(id, baseId) },
    stop() { player.stop() }
  }
}
