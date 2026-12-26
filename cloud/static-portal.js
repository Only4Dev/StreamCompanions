export const staticPortalPaths = [
  'portal-v11.css', 'portal-v12.css', 'portal-v13.css', 'portal-controls.js', 'dex-search.js', 'dex-new.js', 'shop-status.js',
  'moveset.js', 'web-game.js', 'live-player.js', 'training.js', 'descriptions.js', 'battle-team.js',
  'lucky-ball-player.js', 'hatch-player.js', 'hatch-space.js', 'pokemon-cry.js', 'three-hatch-r187.js', 'hatch.css'
]
export const staticPortalDirectory = '/assets/portal-static-v4/'
const pattern = new RegExp('/assets/(' + staticPortalPaths.map(name => name.replaceAll('.', '\\.')).join('|') + ')(?:\\?v=\\d+)?', 'g')
export const staticPortalUrls = content => content.replace(pattern, (_, asset) => staticPortalDirectory + asset + (['portal-v13.css','dex-search.js'].includes(asset)?'?v=11':asset==='hatch-player.js'?'?v=10':''))
