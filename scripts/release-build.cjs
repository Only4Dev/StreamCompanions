const { existsSync, readFileSync } = require('node:fs')
const { join } = require('node:path')
const { build } = require('../package.json')

const assets = process.env.SC_LOSSLESS_ASSETS === '1' ? 'dist/pmd-lossless' : 'pmd'
const rehearsal = process.env.SC_PACKAGE_CHECK === '1'
if(rehearsal&&!/^\d+$/.test(process.env.SC_CHECK_ID))throw Error('Invalid run')
const folder = rehearsal ? '.sc-dev/checks/'+process.env.SC_CHECK_ID : 'dist'
const manifestPath = join(__dirname, '..', folder, 'catalog', 'manifest.json')
if (!existsSync(manifestPath)) throw new Error('Import the sprite catalog before building a release.')
const { species } = JSON.parse(readFileSync(manifestPath, 'utf8'))
const regional = require('../ui/regional-species.js').regionalSpecies
const available = new Set(species.filter(entry => entry.normal).map(entry => Number(entry.id)))
const missing = regional.filter(form => !available.has(form.id))
if (missing.length) throw new Error('Import missing regional sprites before building: ' + missing.map(form => form.name).join(', '))

module.exports = {
  ...build,
  extraMetadata: { scBigUpdate: true },
  files: [...build.files, { from: assets, to: 'pmd', filter: ['**/*','!manifest.json'] },
    { from: folder+'/catalog', to: 'pmd', filter: ['manifest.json'] }],
  extraFiles: [
    { from: 'LICENSE', to: 'LICENSE' },
    { from: rehearsal ? folder+'/credits' : 'dist/sprite-credits', to: '.', filter: ['SPRITE-CREDITS.md', 'SpriteCollab-LICENSE.md'] }
  ],
  win: { signAndEditExecutable: process.env.SC_BUILD_EDIT_METADATA === '1' }
}
