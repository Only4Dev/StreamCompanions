export function sendLocalState(response, parameters, snapshot, interval = () => 500) {
  if (parameters.get('stream') !== '1') {
    response.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
    return response.end(JSON.stringify(snapshot()))
  }
  response.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' })
  response.flushHeaders()
  let timer
  let previous
  response.once('close', () => clearTimeout(timer))
  function frame() {
    if (response.destroyed || response.writableEnded) return
    try {
      const state = snapshot()
      const data = JSON.stringify(state)
      if (data !== previous && !response.writableNeedDrain) {
        response.write('data: ' + data + '\n\n')
        previous = data
      }
      timer = setTimeout(frame, interval(state))
    } catch (error) {
      response.destroy()
      console.warn('Could not publish local state:', error.message)
    }
  }
  frame()
}
