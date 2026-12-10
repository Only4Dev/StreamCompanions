export const staticPortalPaths = [
  'portal-v11.css', 'portal-v12.css', 'portal-controls.js', 'dex-search.js', 'dex-new.js', 'shop-status.js',
  'moveset.js', 'web-game.js', 'live-player.js', 'training.js', 'descriptions.js', 'battle-team.js',
  'lucky-ball-player.js', 'hatch-player.js', 'hatch-space.js', 'pokemon-cry.js', 'three-hatch-r187.js', 'hatch.css'
]
const version = '/assets/portal-static-v2/'
const pattern = new RegExp('/assets/(' + staticPortalPaths.map(name => name.replaceAll('.', '\\.')).join('|') + ')(?:\\?v=\\d+)?', 'g')
export const staticPortalUrls = content => content.replace(pattern, (url, asset) =>
  asset === 'battle-team.js' ? url : version + asset)
