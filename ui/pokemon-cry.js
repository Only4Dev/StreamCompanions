export function createPokemonCry() {
  const cached = new Map()
  let context, active, pending, turn = 0
  async function play(id, base, gain = .34) {
    if (!Number.isInteger(id) || id < 1) return
    pending = [id, base, gain]
    if (context?.state !== 'running') return
    pending = undefined
    const request = ++turn
    try {
      let buffer = cached.get(id)
      if (!buffer) {
        const root = '/assets/cries-v1/'
        const sound = n => n + ([25, 808, 809].includes(n) ? '.mp3' : '.ogg')
        const paths = [sound(id)]
        if (id === 25) paths.push('25.ogg')
        if (base && base !== id) paths.push(sound(base))
        for (const path of paths) {
          try {
            const response = await fetch(root + path, { signal: AbortSignal.timeout(4000) })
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
      volume.gain.value = Math.max(0, Math.min(1, gain))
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

export function bindCryToggle(button, player, onEnable) {
  const key = 'sc-pokemon-cries'
  let on = false
  try { on = localStorage.getItem(key) === '1' } catch {}
  function render() {
    button.setAttribute('aria-pressed', String(on))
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
