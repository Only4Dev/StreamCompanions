// No automatic replay after send(), even if the acknowledgment disappears.
export function createBotSocket(timeout = 22000) {
  const sessions = new WeakMap()
  const waiting = new WeakMap()
  function open(socket) {
    if (sessions.has(socket) || waiting.has(socket)) return
    let finish
    const ready = new Promise(resolve => { finish = resolve })
    const timer = setTimeout(() => { close(socket); socket.close() }, 5000)
    waiting.set(socket,{ready,done(value){ clearTimeout(timer); waiting.delete(socket); finish(value) }})
  }
  function close(socket) {
    waiting.get(socket)?.done(false)
    const state = sessions.get(socket)
    if (!state) return
    sessions.delete(socket)
    for (const finish of state.pending.values()) finish(null)
  }
  function receive(socket, data) {
    if (socket.protocol !== 'sc-wake-v3' || typeof data !== 'string' || !data.startsWith('{')) return false
    let frame
    try { frame = JSON.parse(data) } catch { return false }
    if (frame.type === 'bot-ready' && !sessions.has(socket) && typeof frame.session === 'string') {
      sessions.set(socket, {session:frame.session, seq:0, pending:new Map()})
      waiting.get(socket)?.done(true)
      return true
    }
    const state = sessions.get(socket)
    if (frame.type !== 'bot-ack' || !state || frame.session !== state.session) return false
    state.pending.get(frame.seq)?.(frame.results)
    return true
  }
  function send(socket, platforms, message) {
    const state = sessions.get(socket)
    const opening = waiting.get(socket)
    if (opening) return opening.ready.then(ok => ok ? send(socket, platforms, message) : null)
    if (!state || socket.readyState !== 1 || state.pending.size >= 32 || socket.bufferedAmount > 65536)
      return Promise.resolve(null)
    const seq = ++state.seq
    return new Promise(resolve => {
      const finish = results => {
        clearTimeout(timer)
        state.pending.delete(seq)
        resolve(results)
      }
      const timer = setTimeout(() => finish(null), timeout)
      state.pending.set(seq, finish)
      try { socket.send(JSON.stringify({type:'bot',session:state.session,seq,platforms,message:message.slice(0,500)})) }
      catch { finish(null); socket.close() }
    })
  }
  return {open,receive,send,close}
}
