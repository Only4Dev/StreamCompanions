const { existsSync, readFileSync } = require('node:fs')
const { join } = require('node:path')
const { build } = require('../package.json')

const assets = process.env.SC_LOSSLESS_ASSETS === '1' ? 'dist/pmd-lossless' : 'pmd'
const manifestPath = join(__dirname, '..', assets, 'manifest.json')
if (!existsSync(manifestPath)) throw new Error('Import the sprite catalog before building a release.')
const { species } = JSON.parse(readFileSync(manifestPath, 'utf8'))
const regional = require('../ui/regional-species.js').regionalSpecies
const available = new Set(species.filter(entry => entry.normal).map(entry => Number(entry.id)))
const missing = regional.filter(form => !available.has(form.id))
if (missing.length) throw new Error('Import missing regional sprites before building: ' + missing.map(form => form.name).join(', '))

module.exports = {
  ...build,
  files: [...build.files, { from: assets, to: 'pmd' }],
  extraFiles: [
    { from: 'LICENSE', to: 'LICENSE' },
    { from: 'dist/sprite-credits', to: '.', filter: ['SPRITE-CREDITS.md', 'SpriteCollab-LICENSE.md'] }
  ],
  win: { signAndEditExecutable: process.env.SC_BUILD_EDIT_METADATA === '1' }
}
