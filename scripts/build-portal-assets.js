import { mkdir, writeFile } from 'node:fs/promises'
import worker from '../cloud/worker.js'
import { staticPortalDirectory, staticPortalPaths, staticPortalUrls } from '../cloud/static-portal.js'

const directory = new URL('../cloud/public' + staticPortalDirectory, import.meta.url)
await mkdir(directory, { recursive: true })
const assets = [...staticPortalPaths.map(name => [name, name]), ...['es', 'en'].map(lang =>
  ['dex-' + lang + '.html', 'dex-catalog-v3.html?lang=' + lang])]
for (const [name, route] of assets) {
  const response = await worker.fetch(new Request('https://build.invalid/assets/' + route), {})
  if (!response.ok) throw new Error('Could not build portal asset ' + route)
  await writeFile(new URL(name, directory), staticPortalUrls(await response.text()))
}
console.log('Generated ' + assets.length + ' versioned portal assets')
