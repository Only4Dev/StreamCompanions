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
