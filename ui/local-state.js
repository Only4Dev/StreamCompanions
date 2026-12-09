export function watchLocalState(path, update, onError = () => {}) {
  const endpoint = new URL(path, location.origin)
  endpoint.searchParams.set('stream', '1')
  const source = new EventSource(endpoint)
  source.addEventListener('message', event => update(JSON.parse(event.data)))
  source.addEventListener('error', onError)
  return () => source.close()
}
