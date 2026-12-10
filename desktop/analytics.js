import { appendFileSync, readFileSync, renameSync, rmSync, statSync } from 'node:fs'

export function openAnalytics(path, { maxBytes = 2_000_000 } = {}) {
  let buffer = ''
  let bytes = 0
  let timer
  function flush() {
    clearTimeout(timer)
    timer = undefined
    if (!buffer) return
    try {
      if ((statSync(path, { throwIfNoEntry: false })?.size ?? 0) + bytes > maxBytes) {
        rmSync(path + '.previous', { force: true })
        if (statSync(path, { throwIfNoEntry: false })) renameSync(path, path + '.previous')
      }
      appendFileSync(path, buffer)
    } catch (error) { console.warn('Could not save analytics:', error.code ?? error.name) }
    buffer = ''
    bytes = 0
  }
  return {
    record(event, fields) {
      const line = JSON.stringify({ at: new Date().toISOString(), event, ...fields }) + '\n'
      const length = Buffer.byteLength(line)
      if (length > maxBytes) return
      if (bytes + length > Math.min(maxBytes, 64_000)) flush()
      buffer += line
      bytes += length
      timer ??= setTimeout(flush, 500).unref()
    },
    export() {
      flush()
      return [path + '.previous', path].map(file => statSync(file, { throwIfNoEntry: false }) ? readFileSync(file, 'utf8') : '').join('')
    },
    flush
  }
}
