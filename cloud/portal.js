import {rosterGuard} from './battle-roster.js'
import {equipped as equippedMedals} from '../ui/badge-rules.js'
import { ornamentPage } from './ornament-page.js'
import {medalPage,medalSlots} from './medals.js'
import { gymPage } from './gym-page.js'
import { leaderboard, trainerPage, trainerStyles } from './trainer-page.js'
import { describeMove } from './move-description.js'
import { adminPortal } from './admin.js'
import { expireShopOrders, dispatched } from './shop-queue.js'
import { wakeDevice } from './encounter-events.js'
import { deviceAvailable, receiptAudience, shopReceiptChannel } from './encounter-events.js'
import { pendingMs as actionPendingMs, encounterPokemon, enqueueWebGame, webActionLock, webGameAccess, webGameStatus, webGameViewer } from './web-game.js'
import learnsetData from '../ui/learnsets.json' with { type: 'json' }
import moveCatalog from '../ui/moves.json' with { type: 'json' }
import { variants, selectedVariant, hiddenSpecies, slotVariant, slotOptions, pinnedForm } from '../ui/variant-data.js'
import { normalizeTraining, trainingKey, trainingRules } from '../ui/training.js'
import { eggPool } from '../ui/egg-rules.js'
import statusMoves from '../ui/statusmoves.json' with { type: 'json' }
import raidBossData from '../ui/raid-bosses.json' with { type: 'json' }
import { shinyCaptureGoal } from '../ui/capture-rates.js'
import { catchRates } from '../ui/capture-rates.js'
import { encounterRarities } from '../ui/species-rules.js'
import { abilitiesData, abilityDetails, activeAbility } from '../ui/abilities.js'
import { readAbilityRoster } from './ability-roster.js'
import { botCopy } from '../ui/bot-copy.js'
import {welcome} from './welcome.js'
import { helpPage } from './help.js'
import { aboutCopy, projectLinks } from '../ui/about.js'
import appPackage from '../package.json' with { type: 'json' }
import { webEnglish } from "./web-copy.js"
import { policies, policyLinks } from './policies.js'
import { platformPng } from './portal-platform-icons.js'
import { tiktokAccountLink, tikTokLiveUrl, trustedTikTokCommunity, viewerPattern } from './tiktok.js'
import { authorizeUrl, eraseAccount, platformIdentity, providerConfig, sessionKey, signIn, unlinkIdentity } from './auth.js'
import { nationalDex } from './national-dex.js'
import { kanto } from './kanto.js'
import { baseStatsData, battleSpecies, battleBehaviours, battleTeamSize, dexBattleRoles, recommendedBattleRole, equippedMoves, moveCooldown, moveDamageClass, moveElement, movePp, moves, validBattleBehaviour, withBattleData } from '../dev/battle.js'
import { gameDataNames, readCommunityGameData } from './game-data.js'
import { renderMovesWiki } from './move-wiki.js'
import { attackRangeClass, rangeLabels } from './move-range.js'
import { tacticalTags } from '../ui/tactical-move-details.js'
import { browserModule, hatchAsset } from '../ui/hatch-assets.js'
import { bindCryToggle, createPokemonCry } from '../ui/pokemon-cry.js'
import { staticPortalDirectory, staticPortalUrls } from './static-portal.js'
import { christmasSeason, lights, snow } from './winter.js'
import { luckyBallPanel, playLuckyBallReceipt } from './lucky-ball.js'
import { hatchDialog } from '../ui/hatch-ui.js'
import { ancestralFragmentCost, learnedTmMoves, tmLearn, tmOptions } from '../ui/tm.js'
import { familyDnaCount, familyRoot, maxDnaBoosters, sharesRegionalBase } from '../ui/evolution.js'
import { regionalSpecies } from '../ui/regional-species.js'
import { activeSlots, teamBook, presets, creatureMoves, dexEntries, parseLoadout, speciesName, teamSlotEquipment, validMoveset } from './movesets.js'
import { portalControlStyles, portalControls } from './portal-controls.js'
import { navigationStyles, portalStyles, dexStyles, providerStyles, languageStyles, helpStyles, darkStyles, mobileStyles, liveReactionStyles, sharedBackgroundStyles } from './portal-style.js'
import { level, maxLevel, ultimateLevel } from '../ui/levels.js'
import { arenaShopItems, heldItems, itemEffect } from '../ui/held-items.js'
import { featuredShopItems, legendaryEggChance, maxShopQuantity, shopIconUrl, shopItems, stackableKeyItems, validShopQuantity } from '../ui/shop.js'
import { activeMegaBalance, canCraftMega, megaBracelet, megaForms, megaName, megaRecipes, megaStats, rawMegaStone, rawMegaStoneInfo, validateMegaBalance } from '../ui/megas.js'

function communityHeader(language, viewer, communityName) {
  const en = language === 'en'
  return '<div class="toolbar album-head"><div><p class="meta">Viewer · ' + escape(viewer || 'Viewer') + '</p><h1>' +
    (en ? 'Your album' : 'Tu álbum') + '</h1></div><details class="album-menu"><summary>' + (en?'Account':'Cuenta') + '</summary><div class="album-actions">' +
    '<a class="button" href="/?account=1">' + (en ? 'Linked accounts' : 'Cuentas vinculadas') + '</a>' +
    '<a class="button" href="/">' + (en ? 'Switch streamer' : 'Cambiar streamer') + '</a>' +
    '<form class="logout" method="post" action="/auth/logout"><button>' + (en ? 'Sign out' : 'Cerrar sesión') +
    '</button></form></div></details></div><p class="meta community-label">' + (en ? 'Community · ' : 'Comunidad · ') +
    escape(communityName) + '</p>'
}

function communityTabs(community, language, current, region = 'kanto', economy = false, shopSection='shop', nested=false) {
  const en = language === 'en'
  const tabs = [['dex', 'Pokédex'], ['inventory', en ? 'Inventory' : 'Inventario'], ['shop', en ? 'Shop' : 'Tienda'],
    ['team', en ? 'Battle team' : 'Equipo'], ['craft', en ? 'Craft' : 'Fabricar'], ['live', en ? 'Play on the web' : 'Jugar en web'],
    ['overview', en ? 'Overview' : 'Resumen'], ['achievements', en ? 'Achievements' : 'Logros'], ['wiki', en?'Help':'Ayuda']]
  const sections={
    achievements:[['achievements',en?'Trainer card':'Tarjeta de entrenador'],['ranking',en?'Ranking':'Clasificación'],['goals',en?'Achievements':'Logros'],['medals',en?'Badges':'Medallas']],
    inventory:[['inventory',en?'Items':'Objetos'],['wardrobe',en?'Ornaments':'Ornamentos'],['craft',en?'Craft':'Fabricar']],
    shop:[['shop',en?'Items':'Objetos'],['ornaments',en?'Ornaments':'Ornamentos']],
    live:[['live',en?'Stream':'Directo'],['gyms',en?'Gyms':'Gimnasios']]
  }
  if(economy){
    tabs.splice(6,2,['achievements',en?'Progress':'Progreso'])
    tabs.splice(4,1)
    const selected=shopSection==='shop'?current:shopSection
    current=Object.keys(sections).find(key=>sections[key].some(([tab])=>tab===selected))??current
    shopSection=selected
  }
  const nav = '<nav class="tabs community-tabs" aria-label="' + (en ? 'Community' : 'Comunidad') + '">' + tabs.map(([tab, label]) =>
    '<a href="/?' + escape(new URLSearchParams({ community, tab, region })) + '"' + (current === tab ? ' aria-current="page"' : '') +
    '>' + label + '</a>').join('') + '</nav>'
  if(!economy||!sections[current])return nav
  const title=tabs.find(t=>t[0]===current)[1]
  const local='<nav class="section-links" data-section="'+current+'" aria-label="'+title+'">'+
    sections[current].map(([tab,label])=>
      '<a href="/?'+escape(new URLSearchParams({community,tab,region}))+'"'+(tab===shopSection?' aria-current="page"':'')+'>'+label+'</a>').join('')+'</nav>'
  if(current==='inventory'&&shopSection==='inventory')return nested?local:nav
  return nav+'<section class="section-head"><h2>'+title+'</h2>'+local+'</section>'
}

function encounterSprite(id, shiny) {
  return '/assets/portal-static-v4/pokemon-v1/' + id + (shiny ? '-s' : '') + '.png'
}

const portraitPath = (id, shiny) => id ? staticPortalDirectory + 'faces/' + id + (shiny ? '-s' : '') + '.png' : ''

const itemGroup = item => Object.hasOwn(megaForms, item) ? 'mega' : item.endsWith('-berry') ? 'berry' :
  heldItems[item]?.[2] && !item.endsWith('-drive') ? 'boost' : 'battle'
const itemGroups = en => Object.entries({ boost: en ? 'Boost items' : 'Potenciadores', battle: en ? 'Battle items' : 'Combate',
  berry: en ? 'Berries' : 'Bayas', mega: en ? 'Mega Stones' : 'Megapiedras' }).map(([key, label]) => key + ':' + label).join('|')
const categoryTabs = (en, items) => '<div class="portal-tabs" role="tablist" data-initial-item-tabs>' +
  itemGroups(en).split('|').map(entry => entry.split(':')).filter(([id]) => items.some(item => itemGroup(item) === id))
    .map(([id, label], index) => '<button type="button" role="tab" data-filter="' + id + '" aria-selected="' + (index === 0) + '">' + label + '</button>').join('') +
  '</div>'
function formFace(id,code,shiny=false){
  return '/assets/portal-static-v4/faces/'+id+'-alt'+code+(shiny?'-s':'')+'.png'
}
function formPanel(id,t,community,platform,en){
  const group=variants[id]
  if((!group&&![201,351].includes(Number(id)))||!platform)return ''
  const selected=selectedVariant(t,id)
  const options=group?[{code:0,label:en?'Base form':'Forma base'},...group.forms]:null
  const unown=Number(id)===201
  const letters=t?.letters||'A'
  const choices=group?options.map(f=>f.label+(f.types?' · '+f.types.join('/'):' ')):unown?[...letters]:en?['Automatic','Sunny','Rainy','Snowy']:['Automática','Soleada','Lluviosa','Nevada']
  const values=group?options.map(f=>id+'-'+f.code):unown?choices:['auto','sun','rain','hail']
  const op=group?'variant':unown?'letter':'forecast'
  const hint=group?(selected?.training?(en?'Independent vitamins':'Vitaminas independientes'):(en?'Uses base training':'Usa el entrenamiento base'))+
    (selected?' · '+selected.label:''):unown?[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ!?'].map(l=>letters.includes(l)?l:'·').join(' '):en?'Applies to both variants. Fixed weather lasts until defeat, then fades in 9 s.':'Se aplica a ambas variantes. El clima fijo se mantiene hasta la derrota y dura 9 s más.'
  return `<form class="toolbar" data-weather method="post" action="/live/action?${escape(new URLSearchParams({community,platform}))}">
    <input type="hidden" name="action" value="trainer"><input type="hidden" name="id" value="${crypto.randomUUID()}">
    <label>${group?(en?'Form':'Forma'):unown?'Unown · '+letters.length+'/28':'Forecast'} <select name="order">${values.map((v,i)=>`<option value="!tp1 ${Number(t?.revision)||0} ${op} ${v}" ${v===(group?id+'-'+(selected?.code??0):t?.[op])?'selected':''}>${choices[i]}</option>`).join('')}</select></label>
    <button>${en?'Save form':'Guardar forma'}</button><span role="status"></span>
    <small>${hint}</small>
    </form><script type="module" src="/assets/portal-static-v4/trainer-title.js"></script>`
}

function pokemonOption(name, sprite, selected = false, xp, avatar=false,trainer) {
  const [base,variant]=avatar?name.split(' · '):[name]
  const id = dexByName.get(base.replace(/ ✦$/, ''))
  const secret=hiddenSpecies.find(s=>s.name===base?.replace(/ ✦$/,''))
  const choice=selectedVariant(trainer,id)
  const alt=secret??choice
  const face=shiny=>alt?formFace(id,alt.code,shiny):avatar||id>1025?'/assets/portal-static-v4/faces/'+id+(shiny?'-s':'')+(variant&&/^[a-z]+$/.test(variant)?'-'+variant:'')+'.png':portraitPath(id,shiny)
  return '<option value="' + escape(name) + '" data-species="' + (id ?? 0) + '" data-sprite="' + escape(avatar||alt?face(base.endsWith(' ✦')):sprite ?? (id ? encounterSprite(id, name.endsWith(' ✦')) : '')) +
    '" data-portrait-fallback="' + face(false) + '" data-portrait="' + face(base.endsWith(' ✦')) + '" data-group="' + (id ? dexBattleRoles(id, tmOptions(id)).join(' ') : '') + '"' +
    (xp === undefined ? '' : ' data-level="' + level(xp) + '"') + (selected ? ' selected' : '') + '>' + escape(name+(choice?' · '+choice.label:'')) + '</option>'
}

const rarityLabels = {
  common: ['Común', 'Common'], uncommon: ['Poco común', 'Uncommon'], rare: ['Raro', 'Rare'], epic: ['Épico', 'Epic'],
  legendary: ['Legendario', 'Legendary'], mythical: ['Singular', 'Mythical'], ultraBeast: ['Ultraente', 'Ultra Beast'], paradox: ['Paradoja', 'Paradox']
}

const cryToggleHtml = en => {
  const label = en ? 'Pokémon cries' : 'Gritos Pokémon'
  return '<button type="button" class="cry-toggle" data-cry-toggle aria-pressed="false" aria-label="' +
    label + '" title="' + label + '"><span aria-hidden="true">' + label + '</span></button>'
}

const webGameScript = browserModule(createPokemonCry, bindCryToggle) + `
(() => {
const root = document.querySelector('[data-web-game]');
const status = root.querySelector('[role=status]');
const capture = root.querySelector('[data-capture-form]');
const endpoint = new URL('/live/status', location.origin);
endpoint.search = location.search;
let submitting = false;
let locked = false;
let timer;
let cooldownTimer;
let version = 0;
let encounterVersion = 0;
let lastLog = '';
let clearReaction;
const reaction = document.querySelector('[data-live-reaction]');
let currentSpecies;
const cry = bindCryToggle(root.querySelector('[data-cry-toggle]'), createPokemonCry(), () => {
  if (currentSpecies) void cry.play(currentSpecies.id, currentSpecies.baseId);
});
root.addEventListener('pointerup', () => { void cry.enable(); });
let lastEncounter;
let encounterTimer;
const countdown = root.querySelector('[data-encounter-countdown]');
const collection = new Set(Array.from(root.querySelectorAll('select[name="pokemon"] option'), option => option.value));
function showFeedback(message, result, captureAction = false) {
  const kind = result === 'catchSuccess' ? 'catch' : captureAction || result === 'escaped' ? 'miss' :
    ['summoned', 'removed', 'candyUsed', 'trackerUsed'].includes(result) ? 'success' : 'warning';
  status.dataset.feedback = kind;
  status.textContent = message;
  if (!reaction) return;
  clearTimeout(clearReaction);
  const badge = document.createElement('span');
  badge.className = 'live-reaction-badge';
  badge.dataset.effect = kind;
  const icon = document.createElement('span');
  icon.className = kind === 'catch' || kind === 'miss' ? 'live-reaction-ball' : 'live-reaction-symbol';
  icon.textContent = kind === 'success' ? '✓' : kind === 'warning' ? '!' : '';
  const text = document.createElement('span');
  text.textContent = message;
  badge.append(icon, text);
  reaction.replaceChildren(badge);
  clearReaction = setTimeout(() => reaction.replaceChildren(), 4200);
}
function updateCountdown(deadline) {
  const remaining = deadline - Date.now();
  if (remaining <= 0) {
    renderEncounter({ encounter: null });
    capture.querySelector('button').disabled = true;
    return;
  }
  const seconds = Math.ceil(remaining / 1000);
  countdown.hidden = false;
  countdown.querySelector('time').textContent = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  encounterTimer = setTimeout(() => updateCountdown(deadline), remaining % 1000 || 1000);
}
function renderEncounter(state) {
  clearTimeout(encounterTimer);
  countdown.hidden = true;
  if (state.encounter && state.catchUntil && state.catchUntil <= Date.now()) state = { encounter: null };
  if (state.encounter && state.catchUntil) updateCountdown(state.catchUntil);
  const changed = lastEncounter !== state.encounter;
  currentSpecies = state.species;
  if (changed && state.encounter && currentSpecies && !document.hidden) {
    void cry.play(currentSpecies.id, currentSpecies.baseId);
  } else if (changed && !state.encounter) cry.stop();
  lastEncounter = state.encounter;
  capture.querySelector('input[name="encounter"]').value = state.encounter || '';
  root.querySelector('[data-capture-difficulty]').textContent = state.difficulty || root.dataset.noEncounter;
  root.querySelector('[data-encounter-rarity]').textContent = state.rarity || '';
  const portrait = root.querySelector('[data-encounter-portrait]');
  const owned = root.querySelector('[data-encounter-owned]');
  if (changed || typeof state.owned === 'boolean') owned.hidden = !state.owned;
  if (state.species) {
    const src = (${encounterSprite.toString()})(state.species.id, state.shiny);
    if (portrait.getAttribute('src') !== src) portrait.src = src;
    portrait.alt = state.species.name;
    portrait.hidden = false;
  } else {
    portrait.hidden = true;
    owned.hidden = true;
    portrait.removeAttribute('src');
  }
}
let actionType = '';
const earlyReceipts = new Set();
let socket;
let reconnect;
function connect() {
  if (document.hidden || socket) return;
  const events = new URL(endpoint);
  events.pathname = '/live/events';
  events.protocol = events.protocol === 'https:' ? 'wss:' : 'ws:';
  events.searchParams.delete('game');
  events.searchParams.delete('initial');
  const initial = !endpoint.searchParams.has('game') && !submitting;
  if (initial) events.searchParams.set('initial', '1');
  const connection = socket = new WebSocket(events);
  const atOpen = version, encounterAtOpen = encounterVersion;
  let waiting = initial;
  socket.addEventListener('open', () => {
    if (connection !== socket || submitting || atOpen !== version) return;
    schedule(initial ? 3000 : 0);
  });
  socket.addEventListener('message', event => {
    if (connection !== socket) return;
    const state = JSON.parse(event.data);
    if (state.type === 'initial-state') {
      if (waiting && atOpen === version && !submitting && !document.hidden) {
        clearTimeout(timer);
        void refresh(state.state, encounterAtOpen);
      }
      waiting = false;
      return;
    }
    if (state.type === 'web-receipt') {
      if (submitting) earlyReceipts.add(state.id);
      else if (waiting || endpoint.searchParams.get('game') === state.id || locked) { waiting = false; schedule(0); }
      return;
    }
    encounterVersion++;
    const owned = Boolean(state.species && collection.has(state.species.name + (state.shiny ? ' ✦' : '')));
    const language = document.documentElement.lang === 'en' ? 'en' : 'es';
    renderEncounter({ ...state, owned, difficulty: state[language], rarity: (${JSON.stringify(rarityLabels)})[state.rarity]?.[Number(language === 'en')] });
    capture.querySelector('button').disabled = submitting || locked || endpoint.searchParams.has('game') || !lastEncounter ||
      !capture.querySelector('input[name="ball"]:checked:not(:disabled)');
  });
  socket.addEventListener('close', () => {
    socket = undefined;
    clearTimeout(reconnect);
    if (!document.hidden) reconnect = setTimeout(connect, 15000);
  });
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) socket?.close();
  else {
    if (socket?.readyState === WebSocket.OPEN && !submitting) schedule(0);
    else connect();
  }
});
function schedule(delay) {
  clearTimeout(timer);
  timer = setTimeout(refresh, delay);
}
function updateButtons(state) {
  locked = state.locked || state.cooldown > 0;
  capture.querySelector('button').disabled = submitting || locked || state.pending || !lastEncounter ||
    !capture.querySelector('input[name="ball"]:checked:not(:disabled)');
  for (const button of root.querySelectorAll('form:not([data-capture-form]) button')) {
    const maximum = button.hasAttribute('data-shiny-use') ? state.shinyDust || 0 : button.hasAttribute('data-tracker-use') ? state.legendaryTrackers || 0 : button.hasAttribute('data-candy-use') ? state.rareCandies || 0 : Infinity;
    button.disabled = submitting || locked || state.pending || !state.online || maximum < 1;
  }
}
root.addEventListener('submit', async event => {
  event.preventDefault();
  if (submitting || locked || endpoint.searchParams.has('game')) return;
  const form = event.target;
  const data = new URLSearchParams(new FormData(form));
  actionType = data.get('action');
  delete status.dataset.feedback;
  submitting = true;
  version++;
  clearTimeout(timer);
  status.textContent = root.dataset.waiting;
  for (const button of root.querySelectorAll('form button')) button.disabled = true;
  try {
    const response = await fetch(form.getAttribute('action'), {method: 'POST', body: data, headers: {Accept: 'application/json'}, signal: AbortSignal.timeout(8000)});
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const result = await response.json();
    status.textContent = result.message || root.dataset.waiting;
    if (result.id) endpoint.searchParams.set('game', result.id);
    else if (result.message) showFeedback(result.message, result.result, actionType === 'catch');
    form.elements.namedItem('id').value = crypto.randomUUID();
  } catch {
    showFeedback(root.dataset.failed, 'network');
  } finally {
    submitting = false;
    const receipt = endpoint.searchParams.get('game');
    const received = earlyReceipts.has(receipt);
    earlyReceipts.clear();
    if (!receipt || received) void refresh();
    else schedule(16000);
  }
});
async function refresh(initial, encounterAtRequest = encounterVersion) {
  const current = ++version;
  try {
    if (document.hidden && !endpoint.searchParams.has('game')) return;
    let state = initial;
    if (!state) {
      const url = new URL(endpoint);
      const response = await fetch(url, {cache: 'no-store', signal: AbortSignal.timeout(8000)});
      if (current !== version) return;
      if (response.status === 401 || response.status === 404) {
        status.textContent = root.dataset.failed;
        return;
      }
      if (!response.ok) throw new Error('HTTP ' + response.status);
      state = await response.json();
      if (current !== version) return;
    }
    if (encounterAtRequest === encounterVersion) renderEncounter(state);
    if (state.owned && state.species) collection.add(state.species.name + (state.shiny ? ' ✦' : ''));
    for (const input of capture.querySelectorAll('input[name="ball"]')) {
      const amount = state.balls?.[input.value] ?? 0;
      input.disabled = amount < 1;
      input.parentElement.querySelector('[data-ball-count]').textContent = '×' + amount;
    }
    if (!capture.querySelector('input[name="ball"]:checked:not(:disabled)')) {
      const available = capture.querySelector('input[name="ball"]:not(:disabled)');
      if (available) available.checked = true;
    }
    clearTimeout(cooldownTimer);
    updateButtons(state);
    root.querySelector('[data-shiny-dust-count]').textContent = '×' + (state.shinyDust || 0);
    root.querySelector('[data-tracker-count]').textContent = '×' + (state.legendaryTrackers || 0);
    root.querySelector('[data-candy-count]').textContent = '×' + (state.rareCandies || 0);
    const activity = root.querySelector('[data-live-activity]');
    const key = JSON.stringify(state.activity ?? []);
    if (key !== lastLog) {
      lastLog = key;
      activity.replaceChildren(...(state.activity ?? []).map(entry => {
        const row = document.createElement('li');
        row.textContent = entry.action + ' · ' + entry.message;
        return row;
      }));
    }
    if (!state.pending && state.result && endpoint.searchParams.has('game')) {
      showFeedback(state.message, state.result, actionType === 'catch');
    } else if (state.message) status.textContent = state.message;
    else if (!state.online) status.textContent = root.dataset.offline;
    else if (status.textContent === root.dataset.offline) status.textContent = '';
    if (!state.pending) endpoint.searchParams.delete('game');
    if (!state.pending && state.cooldown > 0) {
      cooldownTimer = setTimeout(() => updateButtons({ ...state, cooldown: 0 }), state.cooldown);
    }
  } catch (error) {
    console.warn('Could not refresh live game status', error);
    if (current === version) status.textContent = root.dataset.failed;
  }
}
connect();
})();`


function webGameState(runtime, row, language, online = Boolean(runtime?.seen_at > Date.now() - 20_000)) {
  const en = language === 'en'
  const pending = Boolean(row && !row.result && row.created_at > Date.now() - 15000)
  const result = row?.result || (row && !pending ? 'expired' : '')
  const messages = {
    gymLimit: en ? 'No lives left. Resets at 00:00 UTC.' : 'Agotaste las vidas de hoy. Reinicio a las 00:00 UTC.',
    abilityChanged: en ? 'Active ability changed.' : 'Habilidad activa cambiada.',
    abilityAlreadyActive: en ? 'This ability is already active.' : 'Esta habilidad ya está activa.',
    abilityNoCapsule: en ? 'You need one Ability Capsule.' : 'Necesitas una Cápsula Habilidad.',
    abilityUnavailable: en ? 'This ability is unavailable for this Pokémon.' : 'Esta habilidad ya no está disponible para este Pokémon.',
    catchSuccess: en ? 'You caught the Pokémon!' : '¡Capturaste al Pokémon!',
    ballInventory: en ? 'Checked Poké Ball inventory.' : 'Consultó el inventario de Poké Balls.',
    summoned: en ? 'Companion summoned.' : 'Compañero invocado.',
    removed: en ? 'Companion withdrawn.' : 'Compañero retirado.',
    expired: en ? 'The encounter or request expired.' : 'El encuentro o la solicitud caducó.',
    pending: en ? 'An action is already pending.' : 'Ya hay una acción pendiente.',
    offline: en ? 'The streamer’s app is offline.' : 'La app del streamer está desconectada.',
    cooldown: en ? 'Wait five seconds between game commands.' : 'Espera cinco segundos entre comandos de juego.',
    funds: en ? 'Not enough Pokédollars to unlock the move.' : 'No tienes suficientes Pokédólares para desbloquear el ataque.',
    noBalls: en ? 'You have none of the selected Poké Ball.' : 'No te quedan Poké Balls del tipo elegido.',
    escaped: en ? 'The Pokémon escaped.' : 'El Pokémon escapó.'
  }
  const message = pending ? (en ? 'Waiting for the streamer’s app…' : 'Esperando a la app del streamer…') :
    result ? messages[result] || botCopy[language][result] || (en ? 'The action could not be completed.' : 'No se pudo completar la acción.') : ''
  const active = online && runtime.encounter_id && (!runtime.catch_until || runtime.catch_until > Date.now())
  return { online, pending, message, ...(result ? { result } : {}), encounter: active ? runtime.encounter_id : null,
    catchUntil: active ? runtime.catch_until : null,
    rarity: active ? rarityLabels[runtime.rarity]?.[Number(en)] ?? null : null,
    species: active ? encounterPokemon(runtime.species_id) : null,
    difficulty: active ? runtime[en ? 'difficulty_en' : 'difficulty_es'] : null, ...(active && runtime.shiny ? { shiny: true } : {}) }
}

async function viewerSession(request, db) {
  const session = getCookie(request, 'sc_session')
  const key = /^[a-f0-9]{64}$/.test(session ?? '') ? await sessionKey(session) : null
  const identity = key ? await db.prepare(
    'SELECT s.viewer_id, s.login, ident.account_id FROM web_sessions s ' +
    'JOIN account_identities ident ON ident.viewer_id = s.viewer_id WHERE s.id IN (?, ?) AND s.expires_at > ? AND ident.detached_at IS NULL'
  ).bind(session, key, Date.now()).first() : null
  return { session, key, identity }
}

const ownsEncounter = (state, collection = {}) => Boolean(state.species &&
  Object.hasOwn(collection, state.species.name + (state.shiny ? ' ✦' : '')))

async function renderLiveGame(request, db, url, language, events) {
  const en = language === 'en'
  const community = url.searchParams.get('community')
  const platform = url.searchParams.get('platform')
  const { identity } = await viewerSession(request, db)
  const viewer = identity && await webGameViewer(db, identity.account_id, community, platform)
  if (!viewer) return '<section class="sheet" id="play-web"><h2>' + (en ? 'Play on the web' : 'Jugar en web') + '</h2><p>' + (en ? 'Sign in and link your channel account to play.' : 'Inicia sesión y vincula tu cuenta del canal para jugar.') + ' <a href="/">' +
    (en ? 'Viewer portal' : 'Portal de viewers') + '</a></p></section>'
  const { collection, balls, legendaryTrackers = 0, rareCandies = 0, shinyDust = 0 } = JSON.parse(viewer.payload)
  const runtime = await db.prepare('SELECT * FROM web_game_runtime WHERE community_id = ?').bind(community).first()
  const id = url.searchParams.get('game')
  const row = ['offline', 'expired', 'pending'].includes(id) ? { result: id } : await webGameStatus(db, identity.account_id, community, id)
  const state = webGameState(runtime, row, language, await deviceAvailable(events, community, runtime, 20_000))
  const captured = ownsEncounter(state, collection)
  const capturedLabel = en ? 'Already caught' : 'Ya capturado'
  const destination = escape('/live/action?' + new URLSearchParams({ community, platform }))
  const open = (action, extra = '') => '<form method="post" action="' + destination + '"' + extra + '>' +
    '<input type="hidden" name="id" value="' + crypto.randomUUID() + '"><input type="hidden" name="action" value="' + action + '">'
  const lock = await webActionLock(db, identity.account_id, community)
  const disabled = !state.online || lock.pending || lock.cooldown > 0 || state.pending ? ' disabled' : ''
  const names = [['normal', 'Poké Ball', 'poke-ball'], ['great', en ? 'Great Ball' : 'Super Ball', 'great-ball'],
    ['ultra', 'Ultra Ball', 'ultra-ball'], ['master', 'Master Ball', 'master-ball']]
  const firstAvailable = names.find(([type]) => balls[type] > 0)?.[0]
  const options = names.map(([type, name, icon]) =>
    '<label class="live-ball"><input type="radio" name="ball" value="' + type + '" required' +
    (type === firstAvailable ? ' checked' : '') + (balls[type] > 0 ? '' : ' disabled') + '>' +
    itemIcon(icon) + '<span>' + name + '</span><strong data-ball-count>×' + escape(balls[type] ?? 0) + '</strong></label>').join('')
  const creatures = Object.keys(collection).map(name => pokemonOption(name, undefined, false, collection[name])).join('')
  const tabs = [['catch', en ? 'Catch' : 'Captura'], ['summon', en ? 'Summon' : 'Invocar'], ['items', en ? 'Items' : 'Objetos']]
  const requestedPanel = url.searchParams.get('controls')
  const panel = tabs.some(([key]) => key === requestedPanel) ? requestedPanel : 'catch'
  const tabLinks = tabs.map(([key, label]) => {
    const link = new URL(url)
    link.searchParams.set('controls', key)
    return '<a class="button" data-panel="' + key + '" href="' + escape(link.pathname + link.search) +
      '" aria-controls="live-controls-' + key + '"' + (panel === key ? ' aria-current="page"' : '') + '>' + label + '</a>'
  }).join('')
  const panelStart = key => '<section class="live-game-card" id="live-controls-' + key +
    '" data-panel-slot="' + key + '"' + (panel === key ? '' : ' hidden') + '>'
  const noEncounter = en ? 'No Pokémon available to catch.' : 'No hay un Pokémon disponible para capturar.'
  return '<section class="sheet" id="play-web" data-web-game data-waiting="' + (en ? 'Sending action…' : 'Enviando acción…') +
    '" data-failed="' + (en ? 'Could not send the action. Try again.' : 'No se pudo enviar la acción. Intenta de nuevo.') +
    '" data-offline="' + (en ? 'Waiting for the streamer to start the app…' : 'Esperando a que el streamer inicie la app…') +
    '" data-no-encounter="' + noEncounter + '"><header class="cry-section-heading"><h2>' + (en ? 'Controls' : 'Controles') +
    '</h2>' + cryToggleHtml(en) + '</header><nav class="live-control-tabs" data-local-nav="controls" data-default-panel="catch" aria-label="' +
    (en ? 'Game controls' : 'Controles del juego') + '">' + tabLinks + '</nav><p class="live-game-status" role="status">' + escape(state.message) + '</p><div class="live-game-grid">' +
    panelStart('catch') + '<header class="capture-heading"><div><h3>' + (en ? 'Catch' : 'Captura') + '</h3><p class="meta" data-capture-difficulty>' +
    escape(state.difficulty ?? noEncounter) + '</p><p class="meta" data-encounter-rarity>' + escape(state.rarity ?? '') + '</p><p class="meta" data-encounter-countdown hidden>' +
    (en ? 'Time to catch' : 'Tiempo para capturar') + ' · <time></time></p></div>' +
    '<div class="capture-portrait-frame"><img data-encounter-portrait width="96" height="96" alt="' + escape(state.species?.name ?? '') + '"' +
    (state.species ? ' src="' + encounterSprite(state.species.id, state.shiny) + '"' : ' hidden') + '><span class="capture-owned" data-encounter-owned role="img" aria-label="' +
    capturedLabel + '" title="' + capturedLabel + '"' + (captured ? '' : ' hidden') + '>' + itemIcon('poke-ball') + '</span></div></header>' +
    open('catch', ' data-capture-form') + '<input type="hidden" name="encounter" value="' + escape(state.encounter ?? '') + '">' +
    '<fieldset class="live-balls"><legend>' + (en ? 'Choose a Poké Ball' : 'Elige una Poké Ball') + '</legend>' + options +
    '</fieldset><button' + (state.encounter && firstAvailable ? disabled : ' disabled') + '>' +
    (en ? 'Catch' : 'Capturar') + '</button></form></section>' +
    panelStart('summon') + '<div class="section-with-help"><h3>' + (en ? 'Companion' : 'Compañero') + '</h3>' + helpHint('Companion', en ? 'Your summoned Pokémon earns money every minute and can find items. Duplicate finds grant money.' : 'Tu Pokémon invocado gana dinero cada minuto y puede encontrar objetos. Los repetidos dan dinero.') + '</div><div class="live-companion">' +
    (creatures ? open('summon') + '<label>Pokémon <select data-picker="pokemon" name="pokemon">' + creatures + '</select></label><button' +
      disabled + '>' + (en ? 'Summon' : 'Invocar') + '</button></form>' : '') +
    open('withdraw') + '<button class="live-secondary"' + disabled + '>' + (en ? 'Withdraw' : 'Retirar') + '</button></form><figure class="companion-display" hidden><img class="companion-portrait" alt="" width="80" height="80"><figcaption></figcaption></figure></div></section>' +
    panelStart('items') + '<h3>' + (en ? 'Items' : 'Objetos') + '</h3>' + open('candy', ' class="live-candy"') + '<p class="meta live-item-count">' + itemIcon('rare-candy') + ' <strong data-candy-count>×' + rareCandies + '</strong></p><div class="section-with-help"><label for="live-candy-quantity">' + (en ? 'Rare Candy quantity' : 'Cantidad de Caramelos Raros') + '</label>' + helpHint('Rare Candy', en ? 'Raises your summoned Pokémon’s level.' : 'Sube el nivel de tu Pokémon invocado.') +
    '</div><input id="live-candy-quantity" type="number" name="quantity" min="1" max="50" value="1" required><button' +
    (rareCandies ? disabled : ' disabled') + ' data-candy-use>' + (en ? 'Use Rare Candy' : 'Usar Caramelo Raro') + '</button></form>' + open('tracker') +
    '<div class="meta live-item-count">' + itemIcon('dowsing-machine') + ' Legendary Tracker ' + helpHint('Legendary Tracker', en ? 'Makes the next wild encounter legendary.' : 'Hace legendario el próximo encuentro salvaje.') + ' <strong data-tracker-count>×' + legendaryTrackers + '</strong></div><button data-tracker-use' +
    (legendaryTrackers ? disabled : ' disabled') + '>' + (en ? 'Use Legendary Tracker' : 'Usar Legendary Tracker') + '</button></form>' + open('shiny') + '<div class="meta live-item-count">' + itemIcon('stardust') + ' Shiny Dust ' + helpHint('Shiny Dust', en ? 'Makes your summoned Pokémon shiny.' : 'Vuelve shiny a tu Pokémon invocado.') + ' <strong data-shiny-dust-count>×' + shinyDust + '</strong></div><button data-shiny-use' +
    (shinyDust ? disabled : ' disabled') + '>' + (en ? 'Use Shiny Dust' : 'Usar Shiny Dust') + '</button></form></section>' +
    '</div>' +
    '<details class="live-activity"><summary>' + (en ? 'Your game activity' : 'Tu actividad de juego') +
    '</summary><ol data-live-activity></ol></details></section><script type="module" src="/assets/web-game.js?v=23"></script>'

}

const regionalBase = new Map(regionalSpecies.map(form => [form.id, form.baseId]))
const families = new Map()
for (const entry of dexEntries) {
  const root = familyRoot(entry[0])
  if (!families.has(root)) families.set(root, [])
  families.get(root).push(entry)
}
const familyLinks = id => families.get(familyRoot(id)) ?? []
const dexByName = new Map(dexEntries.map(([id]) => [speciesName(id), id]))
for(const s of hiddenSpecies)dexByName.set(s.name,s.source)
function sharedDna(boosters, key) {
  const name = key.replace(/ ✦$/, '')
  const id = dexByName.get(name)
  const names = id ? familyLinks(id).map(([member]) => speciesName(member)) : [name]
  return familyDnaCount(boosters, names.flatMap(name => [name, name + ' ✦']))
}
const typeNames = {
  normal: 'Normal', fighting: 'Lucha', flying: 'Volador', poison: 'Veneno', ground: 'Tierra', rock: 'Roca',
  bug: 'Bicho', ghost: 'Fantasma', steel: 'Acero', fire: 'Fuego', water: 'Agua', grass: 'Planta',
  electric: 'Eléctrico', psychic: 'Psíquico', ice: 'Hielo', dragon: 'Dragón', dark: 'Siniestro', fairy: 'Hada'
}
const typeIds = Object.keys(typeNames)
function dexTypeFilters(en) {
  return '<div class="portal-filters" data-initial-types aria-label="' + (en ? 'Pokémon types' : 'Tipos Pokémon') +
    '"><button type="button" data-reset-types aria-pressed="true">' + (en ? 'All' : 'Todos') + '</button>' +
    typeIds.map(type => '<button type="button" data-filter="' + type + '" aria-pressed="true">' + typeIcon(type, en) + '</button>').join('') + '</div>'
}
const descriptionHint = (trigger, description, label) => {
  if (!description) return trigger
  const id = 'description-' + crypto.randomUUID()
  return '<span class="description-hint"><button type="button" class="description-trigger" aria-label="' + escape(label) +
    '" aria-expanded="false" aria-controls="' + id + '">' + trigger + '</button><span class="description-slot" hidden><span id="' + id + '">' +
    escape(description) + '</span></span></span>'
}
const itemDescription = (item, en, graphic, label) => descriptionHint(graphic, itemEffect(item, en), label ?? shopItems[item]?.names[Number(en)] ?? item)

const abilitySummary = (choices, active, en) => choices.map(ability =>
  '<div class="summary-abilities"><div><strong>' + (ability.innate ? (en ? 'Innate form' : 'Forma innata') :
    ability.key === active ? (en ? 'Active ability' : 'Habilidad activa') : (en ? 'Available ability' : 'Habilidad disponible')) + '</strong> · ' +
  escape(ability.name) + '</div><p>' + escape(ability.effect) + '</p></div>').join('')

const itemImage = item => item === 'poke-ball' ? '/assets/poke-ball.png' :
  item === 'pocket-stomach' || item === 'leftovers' ? '/assets/leftovers.png' :
  item === 'challenge-ticket' ? shopIconUrl(item) :
  'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/' + (megaForms[item]?.icon ?? item) + '.png'
const ancestralIcon = '<span class="ancestral-icon" aria-hidden="true">◆</span>'
const itemIcon = item => item === 'shard-yellow' ? ancestralIcon : '<img class="bag-icon" src="' + itemImage(item) + '" alt="" width="30" height="30">'
const moveFilterScript = `
document.addEventListener('click', event => {
  const button = event.target.closest('[data-move-filter]');
  if (!button) return;
  const form = button.closest('.moveset-form');
  for (const tab of form.querySelectorAll('[data-move-filter]')) tab.setAttribute('aria-pressed', String(tab === button));
  for (const card of form.querySelectorAll('[data-move-tags]')) card.hidden = button.dataset.moveFilter !== 'all' &&
    !card.dataset.moveTags.split(' ').includes(button.dataset.moveFilter);
  form.dispatchEvent(new Event('portal:move-filtered'));
});
`
function typeIcon(type, en) {
  const id = typeIds.indexOf(type) + 1
  if (!id) return ''
  const name = en ? type[0].toUpperCase() + type.slice(1) : typeNames[type]
  return '<img class="type-icon" width="26" height="26" alt="' + name + '" title="' + name + '" src="' + staticPortalDirectory + 'dex-types/' + id + '.png">'
}

const helpHint = (label, copy) => '<details class="portal-hint"><summary aria-label="' + escape(label) + '"><svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="6.75" stroke="currentColor" stroke-width="1.5"/><path d="M8 7v4.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><circle cx="8" cy="4.7" r=".85" fill="currentColor"/></svg></summary><p>' + escape(copy) + '</p></details>'

function moveCard(key, selected, en, unlockLevel = 0, readOnly = false) {
  const move = moves[key]
  const ultimate = Boolean(move.ultimate)
  const type = moveElement(move)
  const target = move.dragonAura || move.tactical?.target === 'team' || move.teamBarrier || move.teamCleanse || move.teamBoost ? (en ? 'Team' : 'Equipo') :
    move.healTeam ? (en ? 'Team area' : 'Área del equipo') : move.kind === 'support' ? (en ? 'Ally' : 'Aliado') :
    move.field || ['area', 'pierce'].includes(move.kind) ? (en ? 'Area' : 'Área') :
    move.kind === 'guard' ? (en ? 'Self' : 'Propio') : (en ? 'Single target' : 'Un objetivo')
  const { info, effects } = describeMove(key, move, en)
  const note = '<small>' + escape(effects.length ? effects.join(' · ') : info) + '</small>'
  const category = { physical: ['Físico', 'Physical'], special: ['Especial', 'Special'],
    status: ['Estado', 'Status'], adaptive: ['Adaptativo', 'Adaptive'] }[moveDamageClass(move)][Number(en)]
  const power = move.power > 0 ? ' · BP ' + move.power + (move.count ? ' × ' + move.count : '') : ''
  const distance = rangeLabels[attackRangeClass(move)]?.[Number(en)]
  const selectable = !readOnly && !ultimate && !unlockLevel
  const tag = selectable ? 'label' : 'div'
  return '<' + tag + ' class="move-card' + (unlockLevel ? ' move-locked' : '') + '">' +
    (selectable ? '<input type="checkbox" name="move" value="' + escape(key) + '"' + (selected ? ' checked' : '') + '>' : '') +
    '<span class="move-title">' + typeIcon(type, en) + '<strong>' + escape(move.name) + '</strong></span>' +
    (move.tags?.includes('support') ? '<small class="move-support">' + (en ? 'Support' : 'Apoyo') + '</small>' : '') +
    (move.tags ?? []).filter(key => ['heal', 'shield', 'buff', 'debuff'].includes(key))
      .map(key => '<small class="move-support">' + tacticalTags[key][Number(en)] + '</small>').join('') +
    '<span class="move-limits">' + (ultimate ? (en ? 'Charge' : 'Carga') : 'CD ' + moveCooldown(move).toLocaleString(en ? 'en' : 'es') + ' s') + ' · PP ' + movePp(move) + '</span>' +
    '<small>' + category + power + ' · ' + (distance ? distance + ' · ' : '') + target + '</small>' + (move.trueDamage ? '<small>' + Math.round(move.trueDamage * 100) + '% · ' + (en ? 'True damage' : 'Daño verdadero') + '</small>' : '') + (unlockLevel ? '<small>' + (en ? 'Unlocks at Lv. ' : 'Se aprende al Nv. ') + unlockLevel + '</small>' : note) + '</' + tag + '>'
}

const cookie = (name, value, seconds) =>
  name + '=' + value + '; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=' + seconds
const getCookie = (request, name) => request.headers.get('Cookie')?.split(';')
  .map(part => part.trim()).find(part => part.startsWith(name + '='))?.slice(name.length + 1)
const randomId = () => crypto.randomUUID().replaceAll('-', '') + crypto.randomUUID().replaceAll('-', '')
const escape = value => String(value).replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char])

function renderPage(body, status, language, theme, url, signedIn, winter) {
  const wikiRoute = ['/wiki', '/wiki/movimientos'].includes(url.pathname)
  const viewQuery = url.pathname === '/' || wikiRoute ? new URLSearchParams(url.search) : new URLSearchParams()
  if (wikiRoute) viewQuery.set('tab', 'wiki')
  if (viewQuery.get('tab') === 'wiki' && !viewQuery.has('topic')) {
    if (viewQuery.get('guide') === 'synergies') viewQuery.set('topic', 'synergies')
    else if (url.pathname === '/wiki/movimientos') viewQuery.set('topic', 'moves')
  }
  for (const key of [...viewQuery.keys()]) {
    if (!['community', 'tab', 'region', 'pokemon', 'account', 'lang', 'theme', 'pocket', 'section', 'platform', 'controls'].includes(key) &&
        !(viewQuery.get('tab') === 'wiki' && ['q', 'tipo', 'categoria', 'funcion', 'alcance', 'topic'].includes(key))) viewQuery.delete(key)
  }
  const languageLinks = ['es', 'en'].map(item => {
    const query = new URLSearchParams(viewQuery)
    query.delete('theme')
    query.set('lang', item)
    return '<a href="/?' + escape(query) + '"' + (language === item ? ' aria-current="true"' : '') + '><span class="flag flag-' + (item === 'es' ? 'es' : 'us') + '" aria-hidden="true"></span> ' + item.toUpperCase() + '</a>'
  }).join('')
  const themeQuery = new URLSearchParams(viewQuery)
  themeQuery.set('theme', theme === 'dark' ? 'light' : 'dark')
  const themeLabel = theme === 'dark' ? (language === 'en' ? 'Light mode' : 'Modo claro') : (language === 'en' ? 'Dark mode' : 'Modo oscuro')
  const themeLink = '<a class="theme-toggle" role="switch" aria-checked="' + (theme === 'dark') + '" aria-label="' + themeLabel + '" href="/?' + escape(themeQuery) + '"><span aria-hidden="true">☀</span><span aria-hidden="true">☾</span></a>'
  const headers = new Headers({ 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'same-origin',
    'Content-Security-Policy': "default-src 'none'; script-src 'self'; connect-src 'self' https://raw.githubusercontent.com; media-src 'self'; frame-src https://player.twitch.tv https://player.kick.com; img-src 'self' blob: https://raw.githubusercontent.com https://play.pokemonshowdown.com https://static-cdn.jtvnw.net https://*.kick.com; style-src 'self' 'unsafe-inline'; form-action 'self' https://id.kick.com https://id.twitch.tv https://www.tiktok.com; frame-ancestors 'none'" })
  headers.append('Set-Cookie', cookie('sc_lang', language, 31_536_000))
  headers.append('Set-Cookie', cookie('sc_theme', theme, 31_536_000))
  return new Response(staticPortalUrls('<!doctype html><html' + (winter ? ' data-season="winter"' : '') + ' lang="' + language + '" data-theme="' + theme + '"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">' +
    '<title>Stream Companions</title>' + (winter ? '<link rel="stylesheet" href="/assets/winter-v3.css">' : '') +
    '<link rel="stylesheet" href="/assets/portal-v13.css"><link rel="preload" href="/assets/portal-controls.js?v=14" as="script">' +
    '<main>' + (signedIn ? '<header class="mast"><span class="mark" aria-hidden="true">✦</span>Stream Companions<nav class="web-language" aria-label="' + (language === 'en' ? 'Portal navigation' : 'Navegación del portal') + '"><a href="/">' +
    (language === 'en' ? 'Home' : 'Inicio') + '</a><a href="/?tab=live">' + (language === 'en' ? 'Live' : 'En directo') + '</a><a href="/?tab=help"' + (url.pathname === '/' && url.searchParams.get('tab') === 'help' ? ' aria-current="page"' : '') + '>' +
    (language === 'en' ? 'How to play' : 'Cómo jugar') + '</a><a href="/?tab=about">' + aboutCopy[language].about + '</a>' + themeLink + languageLinks + '</nav></header>' :
      url.pathname === '/' && !url.searchParams.get('tab') ?
        '<nav class="tabs guest-language" aria-label="' + (language === 'en' ? 'Language' : 'Idioma') + '" style="justify-content:flex-end">' + languageLinks + '</nav>' : '') +
    (winter ? '<div class="winter-lane" aria-hidden="true">' + lights + '</div>' : '') + body + policyLinks(language === 'en') + '<script src="/assets/descriptions.js?v=2" defer></script><script src="/assets/portal-controls.js?v=14" defer></script></main>' + (winter ? snow : '') + '</html>'), { status, headers })
}

function redirect(location, cookies) {
  const headers = new Headers({ Location: location, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' })
  for (const item of cookies) headers.append('Set-Cookie', item)
  return new Response(null, { status: 303, headers })
}

const providers = { twitch: 'Twitch', kick: 'Kick', tiktok: 'TikTok' }

const platformLogo = provider => '<img class="platform-logo" src="/assets/platform-' + provider + '-v1.png" width="30" height="30" alt="">'

function platformButton(provider, enabled, t, language) {
  const name = providers[provider] + (provider === 'tiktok' ? ' <small class="platform-beta">Beta</small>' : '')
  const icon = platformLogo(provider)
  return enabled
    ? '<a class="button provider ' + provider + '" href="/auth/' + provider + '">' + icon + (language === 'en' ? 'Continue with ' : 'Continuar con ') + name + '</a>'
    : '<span class="button provider unavailable" aria-disabled="true">' + icon + name + ' <small>' + t('Próximamente') + '</small></span>'
}

function quantityField(en, price, limit) {
  return '<div class="shop-quantity"><label>' + (en ? 'Quantity' : 'Cantidad') + ' <input type="number" name="quantity" data-shop-quantity="' +
    price + '" min="1" max="' + Math.max(1, limit) + '" value="1" required></label><span>Total <output aria-live="polite">$' + price + '</output></span></div>'
}

function submittingPurchase(en) {
  return '<span role="status" data-shop-submitting hidden>' + (en ? 'Sending order…' : 'Enviando pedido…') + '</span>'
}

function pendingPurchase(en) {
  return ' data-order-pending aria-live="polite" data-waiting="' +
    (en ? 'Still waiting for the streamer’s app. Please wait.' : 'Seguimos esperando a la app del streamer. Espera un momento.') + '"'
}

const dexRegionIds = ['kanto', 'johto', 'hoenn', 'sinnoh', 'unova', 'kalos', 'alola', 'galar', 'hisui', 'paldea']
const dexRegionFor = (id, generation) => typeof generation === 'string' ? generation :
  dexRegionIds[id >= 899 && id <= 905 ? 8 : id >= 906 ? 9 : generation - 1]
const portalDexSpecies = [...nationalDex, ...dexEntries.slice(nationalDex.length)
  .filter(([id]) => [10115, 10233].includes(id) || !sharesRegionalBase(id))]
const dexRegionalForms = new Map()
for (const form of regionalSpecies) if (sharesRegionalBase(form.id)) {
  if (!dexRegionalForms.has(form.baseId)) dexRegionalForms.set(form.baseId, [])
  dexRegionalForms.get(form.baseId).push(form)
}
const dexStandardBlueprints = new Map()
function dexBlueprint(dex, generation, label) {
  let card = dexStandardBlueprints.get(dex)
  if (card) return card
  const key = kanto[dex - 1] ?? label
  const regionalForms = dexRegionalForms.get(dex) ?? []
  const number = regionalBase.get(dex) ?? dex
  const region = dexRegionFor(dex, generation)
  const search = dexSearchText([key, label, '#' + String(number).padStart(3, '0'), number, ...regionalForms.map(form => form.name)].join(' '))
  const types = (battleSpecies(dex)?.[2] ?? []).join(' ')
  const roles = [...new Set([dex, ...regionalForms.map(form => form.id)].flatMap(id => dexBattleRoles(id, tmOptions(id))))].join(' ')
  card = { key, regionalForms, number, region, search, types, roles }
  dexStandardBlueprints.set(dex, card)
  return card
}
const legendaryDexClass = id => ['legendary', 'mythical'].includes(encounterRarities.species[id]?.rarity) ? ' legendary-slot' : ''

function staticDexCards(en) {
  return portalDexSpecies.map(([dex, generation, label]) => {
    const card = dexBlueprint(dex, generation, label)
    const caught = en ? 'Caught' : 'Capturado'
    return '<li class="slot locked' + legendaryDexClass(dex) + '" data-dex-id="' + dex + '" data-family="' + familyRoot(dex) +
      '" data-group="' + card.types + '" data-dex-region="' + card.region + '" data-dex-roles="' + card.roles +
      '" data-dex-search="' + escape(card.search) + '"><span class="dex-number">#' + String(card.number).padStart(3, '0') +
      '</span><img src="' + encounterSprite(dex, false) + '" width="96" height="96" loading="lazy" alt=""><strong>' +
      escape(label) + '</strong><div class="dex-ownership"><span class="locked-marker">' + itemIcon('poke-ball') +
      '</span><span class="locked-marker">★</span></div><small class="dex-capture-progress">' + caught + ' 0/' + shinyCaptureGoal +
      '</small>' + helpHint(caught, en ? 'Catch ' + shinyCaptureGoal + ' to unlock the shiny variant.' :
        'Captura ' + shinyCaptureGoal + ' para desbloquear la variante shiny.') + '<div class="variants"><span>' +
      (en ? 'Not caught' : 'Sin capturar') + '</span></div></li>'
  }).join('')
}
const staticDexHtml = new Map()
const communityDexRoles = new WeakMap()
const dexSearchText = value => value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()

async function readPortalForm(request, maxBytes) {
  const reader = request.body?.getReader()
  if (!reader) return new URLSearchParams()
  const decoder = new TextDecoder()
  let bytes = 0
  let body = ''
  while (true) {
    const { value, done } = await reader.read()
    if (done) return new URLSearchParams(body + decoder.decode())
    bytes += value.byteLength
    if (bytes > maxBytes) {
      await reader.cancel().catch(() => {})
      return null
    }
    body += decoder.decode(value, { stream: true })
  }
}

// Optimistic concurrency token for the entire preset book, including its active slot.
async function teamVersion(slots=''){
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(slots))
  return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')
}

export async function portal(request, url, env, ctx) {
  function notifyDevice(community, message) {
    const notification = wakeDevice(env.ENCOUNTER_EVENTS, community, message).catch(() => {})
    ctx?.waitUntil(notification)
  }
  async function communitiesForAccount(account) {
    if (!env.ENCOUNTER_EVENTS) return []
    const { results } = await env.DB.prepare('SELECT DISTINCT p.community_id FROM account_identities i ' +
      'CROSS JOIN viewer_progress p ON p.viewer_id = i.viewer_id WHERE i.account_id = ? UNION ' +
      'SELECT e.community_id FROM account_identities i CROSS JOIN erasure_devices e ON e.viewer_id = i.viewer_id WHERE i.account_id = ?')
      .bind(account, account).all()
    return results
  }
  function notifyIdentity(communities) {
    for (const { community_id } of communities) notifyDevice(community_id, 'identity')
  }
  if (['GET', 'HEAD'].includes(request.method) && url.pathname === '/tiktokTw1LnP0qX3GoqbHSN1um37eIS23CrMUy.txt') {
    const bytes = Uint8Array.from(atob('dGlrdG9rLWRldmVsb3BlcnMtc2l0ZS12ZXJpZmljYXRpb249VHcxTG5QMHFYM0dvcWJIU04xdW0zN2VJUzIzQ3JNVXk='), char => char.charCodeAt(0))
    return new Response(request.method === 'HEAD' ? null : bytes, { headers: {
      'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff'
    } })
  }
  const platformIcon = request.method === 'GET' && /^\/assets\/platform-(twitch|kick|tiktok)-v1\.png$/.exec(url.pathname)
  if (platformIcon) return new Response(Uint8Array.from(atob(platformPng[platformIcon[1]]), byte => byte.charCodeAt(0)), {
    headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' }
  })
  if (request.method === 'GET' && url.pathname === '/assets/lucky-ball-player.js') {
    return new Response(browserModule(playLuckyBallReceipt), { headers: { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-cache' } })
  }
  const asset = request.method === 'GET' && hatchAsset(url.pathname)
  if (asset) return new Response(asset.source, { headers: {
    'Content-Type': asset.type ?? 'text/javascript; charset=utf-8',
    'Cache-Control': asset.immutable ? 'public, max-age=31536000, immutable' : 'no-cache',
    'X-Content-Type-Options': 'nosniff'
  } })

  if (request.method === 'GET' && ['/assets/portal-v1.css', '/assets/portal-v2.css', '/assets/portal-v3.css', '/assets/portal-v4.css', '/assets/portal-v5.css', '/assets/portal-v6.css', '/assets/portal-v7.css', '/assets/portal-v8.css', '/assets/portal-v9.css', '/assets/portal-v10.css', '/assets/portal-v11.css', '/assets/portal-v12.css', '/assets/portal-v13.css'].includes(url.pathname)) {
    return new Response(portalStyles + trainerStyles + dexStyles + providerStyles + languageStyles + helpStyles + darkStyles + mobileStyles + liveReactionStyles + portalControlStyles + '.platform-beta{background:#2c5d46;color:#d0ffe1;border-radius:99px;padding:2px 6px}' +
      (url.pathname === '/assets/portal-v13.css' ? sharedBackgroundStyles + navigationStyles : url.pathname === '/assets/portal-v12.css' ? sharedBackgroundStyles : ''), { headers: {
      'Content-Type': 'text/css; charset=utf-8', 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff'
    } })
  }
  if (request.method === 'GET' && ['/assets/dex-catalog-v2.html', '/assets/dex-catalog-v3.html'].includes(url.pathname)) {
    const language = url.searchParams.get('lang') === 'en' ? 'en' : 'es'
    if (!staticDexHtml.has(language)) staticDexHtml.set(language, staticDexCards(language === 'en'))
    return new Response(staticDexHtml.get(language), { headers: {
      'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=31536000, immutable',
      'Content-Security-Policy': "default-src 'none'; sandbox", 'X-Content-Type-Options': 'nosniff'
    } })
  }
  if (request.method === 'GET' && url.pathname === '/assets/portal-controls.js') return new Response(portalControls, { headers: { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } })
  if (request.method === 'GET' && url.pathname === '/assets/dex-search.js') {
    return new Response(`
      const form = document.querySelector('[data-dex-search]');
      const grid = document.querySelector('[data-dex-community]');
      function recoverSprite(img) {
        if (!(img instanceof HTMLImageElement) || img.matches('.bag-icon') || img.closest('.dex-ownership')) return;
        const id = img.closest('[data-dex-id]')?.dataset.dexId;
        if (!/^[0-9]+$/.test(id)) return;
        const base = '${staticPortalDirectory}faces/' + id;
        if (img.getAttribute('src') === base + '-s.png') {
          img.src = base + '.png';
          return;
        }
        const local = img.getAttribute('src');
        if (local === '${staticPortalDirectory}pokemon-v1/' + id + '.png' || local === '${staticPortalDirectory}pokemon-v1/' + id + '-s.png') {
          img.src = base + (local.endsWith('-s.png') ? '-s' : '') + '.png';
          return;
        }
        if (!img.src.startsWith('https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/') && !img.src.startsWith('https://raw.githubusercontent.com/PMDCollab/SpriteCollab/')) return;
        const shiny = img.src.includes('/shiny/') || img.src.includes('/0001/0001/');
        img.src = base + (shiny ? '-s' : '') + '.png';
      }
      grid.addEventListener('error', event => recoverSprite(event.target), true);
      for (const img of grid.querySelectorAll('img[src]')) {
        if (img.complete && !img.naturalWidth) recoverSprite(img);
      }
      const feedback = document.querySelector('[data-dex-search-status]');
      let family = '';
      function highlight(target) {
        const next = target?.closest('[data-family]')?.dataset.family || '';
        if (family === next) return;
        if (family) for (const card of grid.querySelectorAll('[data-family-highlight]')) card.removeAttribute('data-family-highlight');
        family = next;
        if (family) for (const card of grid.querySelectorAll('[data-family="' + family + '"]')) card.setAttribute('data-family-highlight', '');
      }
      grid.addEventListener('pointerover', event => highlight(event.target));
      grid.addEventListener('pointerleave', () => highlight(document.activeElement));
      grid.addEventListener('focusin', event => highlight(event.target));
      grid.addEventListener('focusout', event => highlight(event.relatedTarget));
      let timer;
      let cards = Array.from(grid.children);
      const patches = document.querySelector('[data-dex-patches]');
      const language = document.documentElement.lang === 'en' ? 'en' : 'es';
      const asset = '${staticPortalDirectory}dex-' + language + '.html?v=11';
      const remember = () => {
        document.cookie = 'sc_dex_catalog=1; Path=/; Max-Age=31536000; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : '');
      };
      if (patches) {
        grid.setAttribute('aria-busy', 'true');
        fetch(asset).then(response => {
          if (!response.ok) throw Error('Catalog unavailable');
          return response.text();
        }).then(html => {
          const template = document.createElement('template');
          template.innerHTML = html;
          const changes = new Map(Array.from(patches.content.children, card => [card.dataset.dexId, card]));
          const roles = JSON.parse(patches.dataset.dexRoles);
          cards = Array.from(template.content.children, card => {
            const current = changes.get(card.dataset.dexId) || card;
            if (Object.hasOwn(roles, current.dataset.dexId)) current.dataset.dexRoles = roles[current.dataset.dexId];
            return current;
          });
          cards.push(...grid.querySelectorAll('[data-secret-id]'));
          update(desired, false);
          grid.replaceChildren(...cards);
        }).catch(() => {
          feedback.textContent = feedback.dataset.error + ' ';
          const retry = new URL(location.href);
          retry.searchParams.set('dexFull', '1');
          const link = document.createElement('a');
          link.href = retry.href;
          link.textContent = language === 'en' ? 'Open Pokédex' : 'Abrir Pokédex';
          feedback.append(link);
        }).finally(() => grid.removeAttribute('aria-busy'));
      } else if (!new URL(location.href).searchParams.has('dexFull')) {
        const warm = () => fetch(asset).then(response => {
          if (response.ok) return response.arrayBuffer().then(remember);
        }).catch(() => {});
        if (typeof requestIdleCallback === 'function') requestIdleCallback(warm, {timeout: 2500});
        else setTimeout(warm, 700);
      }
      function dexUrl() {
        const url = new URL(location.href);
        if (!url.searchParams.has('region')) url.searchParams.set('region', form.elements.region.value);
        url.searchParams.set('tab', 'dex');
        return url;
      }
      let desired = dexUrl();
      const links = () => document.querySelectorAll('[data-dex-control] a, a[data-dex-control]');
      function navigation(url) {
        const current = url.searchParams;
        for (const link of links()) {
          const target = new URL(link.href);
          const dimension = link.dataset.dexControl || link.closest('[data-dex-control]').dataset.dexControl;
          for (const key of ['region', 'role', 'caught', 'q', 'minLevel', 'maxLevel']) {
            if (key === dimension) continue;
            if (current.has(key)) target.searchParams.set(key, current.get(key));
            else target.searchParams.delete(key);
          }
          const selected = (target.searchParams.get(dimension) || '') === (current.get(dimension) || '');
          if (dimension === 'caught') {
            if (current.has('caught')) target.searchParams.delete('caught');
            else target.searchParams.set('caught', '1');
            if (current.has('caught')) link.setAttribute('aria-current', 'true');
            else link.removeAttribute('aria-current');
          } else if (selected) link.setAttribute('aria-current', 'page');
          else link.removeAttribute('aria-current');
          link.href = target.href;
        }
      }
      function update(url, push) {
        const current = url.searchParams;
        if(current.get('region')==='secret'&&!cards.some(c=>c.dataset.secretId))current.set('region','kanto');
        navigation(url);
        if (push) history.pushState(null, '', url);
        else if (location.href !== url.href) history.replaceState(null, '', url);
        const terms = (current.get('q') || '').normalize('NFKD').replace(/\\p{M}/gu, '').toLowerCase().trim().split(/\\s+/).filter(Boolean);
        const region = current.get('region');
        const role = current.get('role');
        const min = Number(current.get('minLevel')) || 1;
        const max = Number(current.get('maxLevel')) || ${maxLevel};
        const ranged = current.has('minLevel') || current.has('maxLevel');
        let matches = 0;
        highlight(null);
        for (const card of cards) {
          const visible = (region==='secret')===Boolean(card.dataset.secretId) &&
            (terms.length ? terms.every(term => card.dataset.dexSearch.includes(term)) : region === 'all' || card.dataset.dexRegion === region) &&
            (!role || card.dataset.dexRoles.split(' ').includes(role)) &&
            (!current.has('caught') || card.classList.contains('owned')) &&
            (!ranged || (card.dataset.dexLevels || '').split(' ').some(value => Number(value) >= min && Number(value) <= max));
          card.toggleAttribute('data-dex-hidden', !visible);
          if (visible) matches++;
        }
        feedback.textContent = terms.length || ranged ? (matches ? matches + ' ' + feedback.dataset.results : feedback.dataset.empty) : '';
      }
      function schedule() {
        clearTimeout(timer);
        const url = new URL(desired);
        const query = form.elements.q.value.trim();
        if (query) url.searchParams.set('q', query);
        else url.searchParams.delete('q');
        for (const key of ['minLevel', 'maxLevel']) {
          const input = form.elements[key];
          if (input.value && input.validity.valid) url.searchParams.set(key, input.value);
          else url.searchParams.delete(key);
        }
        desired = url;
        timer = setTimeout(() => update(url, false), 60);
      }
      document.addEventListener('click', event => {
        const link = event.target.closest('[data-dex-control] a, a[data-dex-control]');
        if (!link && event.button === 0) {
          const cardLink = event.target.closest('[data-dex-community] a[href]');
          if (cardLink) {
            const target = new URL(cardLink.href);
            target.searchParams.set('region', desired.searchParams.get('region'));
            cardLink.href = target.href;
          }
        }
        if (!link || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        clearTimeout(timer);
        const target = new URL(link.href);
        const dimension = link.dataset.dexControl || link.closest('[data-dex-control]').dataset.dexControl;
        const url = new URL(desired);
        if (dimension === 'caught' ? !url.searchParams.has('caught') : target.searchParams.has(dimension)) {
          url.searchParams.set(dimension, dimension === 'caught' ? '1' : target.searchParams.get(dimension));
        } else url.searchParams.delete(dimension);
        if (dimension === 'region') {
          url.searchParams.delete('q');
          form.elements.q.value = '';
        }
        url.searchParams.set('tab', 'dex');
        desired = url;
        void update(url, true);
      });
      window.addEventListener('popstate', () => {
        clearTimeout(timer);
        desired = dexUrl();
        for (const key of ['q', 'minLevel', 'maxLevel']) form.elements[key].value = desired.searchParams.get(key) || '';
        void update(desired, false);
      });
      for (const key of ['q', 'minLevel', 'maxLevel']) form.elements[key].addEventListener('input', schedule);
      form.addEventListener('submit', event => { event.preventDefault(); schedule(); });
    `, { headers: { 'Content-Type': 'text/javascript; charset=utf-8' } })
  }
  if (request.method === 'GET' && url.pathname === '/assets/dex-new.js') {
    return new Response(`function dismiss(event) {
      const card = event.target.closest('[data-dex-new]');
      if (!card) return;
      const query = new URLSearchParams({ community: card.closest('[data-dex-community]').dataset.dexCommunity, species: card.dataset.dexNew, at: card.dataset.acquired });
      delete card.dataset.dexNew;
      card.querySelector('.dex-new').hidden = true;
      fetch('/dex/seen?' + query, {method: 'POST', keepalive: true}).catch(() => {});
    }
    document.addEventListener('pointerover', dismiss);
    document.addEventListener('click', dismiss);
    document.addEventListener('focusin', dismiss);`, { headers: { 'Content-Type': 'text/javascript; charset=utf-8' } })
  }
  if (request.method === 'GET' && url.pathname === '/assets/shop-status.js') {
    return new Response(browserModule(createPokemonCry, bindCryToggle) + `\nfor (const input of document.querySelectorAll('[data-shop-quantity]')) {
        const total = input.form.querySelector('output');
        input.addEventListener('input', () => {
          total.value = input.validity.valid ? '$' + (input.valueAsNumber * Number(input.dataset.shopQuantity)) : '—';
        });
      }
      const submitting = document.querySelector('[data-shop-submitting]');
      const cryButton = document.querySelector('[data-egg-cry] [data-cry-toggle]');
      const cry = cryButton ? bindCryToggle(cryButton, createPokemonCry()) : null;
      let dialog = document.querySelector('[data-hatch]');
      const dialogTemplate = dialog?.cloneNode(true);
      const receipt = document.querySelector('[data-order-pending], [data-order-receipt]');
      const query = new URLSearchParams(location.search);
      const status = new URL('/shop/status', location.origin);
      status.searchParams.set('community', query.get('community'));
      if (query.has('purchase')) status.searchParams.set('purchase', query.get('purchase'));
      if (query.has('pokemon')) status.searchParams.set('pokemon', query.get('pokemon'));
      let refresh, expiryTimer, reconnectTimer, recoveryTimer, socket;
      const stopWatching = () => {
        clearTimeout(expiryTimer);
        clearTimeout(recoveryTimer);
        clearTimeout(reconnectTimer);
        const previous = socket;
        socket = undefined;
        previous?.close();
      };
      function watchReceipt() {
        if (socket || document.hidden || !status.searchParams.has('purchase')) return;
        const endpoint = new URL('/shop/events', location.origin);
        endpoint.protocol = endpoint.protocol === 'https:' ? 'wss:' : 'ws:';
        endpoint.search = status.search;
        endpoint.searchParams.set('initial', '1');
        let waiting = true;
        const connection = socket = new WebSocket(endpoint);
        connection.addEventListener('open', () => {
          if (socket !== connection) return;
          recoveryTimer = setTimeout(() => {
            waiting = false;
            if (socket === connection) void refresh();
          }, 3000);
        });
        connection.addEventListener('message', event => {
          const message = JSON.parse(event.data);
          if (socket === connection && waiting && message.type === 'initial-state') {
            waiting = false;
            clearTimeout(recoveryTimer);
            void refresh(message.state);
            return;
          }
          if (socket === connection && (message.type === 'progress-updated' ||
              message.type === 'shop-receipt' && message.id === status.searchParams.get('purchase'))) {
            waiting = false;
            clearTimeout(recoveryTimer);
            void refresh();
          }
        });
        connection.addEventListener('close', () => {
          if (socket !== connection) return;
          socket = undefined;
          if (!document.hidden && status.searchParams.has('purchase')) reconnectTimer = setTimeout(watchReceipt, 15000);
        });
      }
      let submitted = false;
      for (const form of document.querySelectorAll('[data-shop-buy], [data-lucky-egg]')) {
        form.addEventListener('submit', async event => {
          if (submitted) {
            event.preventDefault();
            return;
          }
          const lucky = form.closest('[data-lucky-ball]');
          if (lucky?.dataset.playing) { event.preventDefault(); return; }
          if (lucky?.querySelector('[data-lucky-sound]')?.checked && window.AudioContext) {
            try {
              const audio = lucky.luckyAudio ??= new AudioContext();
              void audio.resume().catch(() => {});
              lucky.luckyReward ??= fetch('/assets/lucky-reward-v1.mp3')
                .then(response => response.arrayBuffer()).then(bytes => audio.decodeAudioData(bytes)).catch(() => null);
            } catch {}
          }
          submitted = true;
          for (const button of document.querySelectorAll('[data-shop-buy] button, [data-lucky-egg] button')) button.disabled = true;
          for (const input of document.querySelectorAll('[data-shop-quantity]')) input.readOnly = true;
          if (submitting) submitting.hidden = false;
          if (!receipt || !wallet) return;
          event.preventDefault();
          void cry?.enable();
          const action = new URL(form.action);
          try {
            const response = await fetch(action, { method: 'POST', headers: { Accept: 'application/json' }, body: new URLSearchParams(new FormData(form)) });
            const destination = new URL(response.headers.get('Content-Type')?.startsWith('application/json') ? (await response.json()).location : response.url, location.origin);
            const purchase = destination.searchParams.get('purchase');
            if (!response.ok) throw Error('Shop order rejected');
            if (!purchase) { location.assign(destination); return; }
            history.replaceState(null, '', destination);
            status.searchParams.set('purchase', purchase);
            receipt.hidden = false;
            receipt.setAttribute('data-order-pending', '');
            receipt.textContent = submitting?.textContent.trim() || '';
            if (submitting) submitting.hidden = true;
            action.searchParams.set('order', crypto.randomUUID());
            form.action = action.href;
            watchReceipt();
          } catch {
            HTMLFormElement.prototype.submit.call(form);
          }
        });
      }
      let lastHatch;
      async function revealHatch(hatches) {
        const purchase = status.searchParams.get('purchase');
        if (!dialog || !purchase || lastHatch === purchase) return;
        lastHatch = purchase;
        try {
          const { revealHatches } = await import('/assets/hatch-player.js');
          const next = dialogTemplate.cloneNode(true);
          dialog.replaceWith(next);
          dialog = next;
          await revealHatches(dialog, hatches, undefined, cry);
        } catch {
          lastHatch = undefined;
        }
      }
      const wallet = document.querySelector('[data-shop-wallet]');
      const controls = [...document.querySelectorAll('[data-shop-product]')];
      const availability = document.querySelector('[data-shop-availability]');
      let latestState;
      function updateControl(form, state) {
        const {shopProduct, shopPrice, shopBall, eggQuantity} = form.dataset;
        const dna = shopProduct === 'dna-booster';
        const owned = state.heldItems.includes(shopProduct);
        const cap = shopBall ? Math.floor(Number.MAX_SAFE_INTEGER / Number(shopPrice)) : dna ? (state.dna ? ${maxDnaBoosters} - state.dnaCount : 0) : ${maxShopQuantity};
        const limit = wallet?.hasAttribute('data-shop-local-balance') ? cap : Math.min(cap, Math.floor(state.balance / Number(shopPrice)));
        const input = form.querySelector('[data-shop-quantity]');
        if (input) { input.max = Math.max(1, limit); input.readOnly = submitted || state.pending; }
        const button = form.querySelector('button');
        button.disabled = submitted || !state.online || state.pending || owned || limit < 1 ||
          Boolean(eggQuantity && (limit < Number(eggQuantity) || Number(eggQuantity) > 1 && !state.eggBulk)) ||
          (shopProduct === 'master-ball' && !state.master) ||
          (form.hasAttribute('data-shop-feature') && !state.featured?.includes(shopProduct)) ||
          Boolean(input && (!input.validity.valid || (!(form.hasAttribute('data-shop-key-bulk') ? state.keyBulk : state.bulk) && input.valueAsNumber > 1)));
        button.textContent = owned ? button.dataset.owned : button.dataset.buy;
        const feature = form.parentElement.querySelector('[data-feature-upgrade]');
        if (feature) feature.hidden = !state.online || Boolean(state.featured?.includes(shopProduct));
        const upgrade = form.parentElement.querySelector('[data-shop-master-upgrade]');
        if (upgrade) upgrade.hidden = !state.online || Boolean(state.master);
        const count = form.querySelector('[data-shop-count]');
        if (count) count.textContent = '×' + (state.balls[shopBall] ?? 0);
      }
      for (const form of controls) form.addEventListener('input', () => {
        if (latestState) updateControl(form, latestState);
      });
      if (receipt || wallet) {
        if (receipt?.hasAttribute('data-shop-completed')) {
          const purchase = status.searchParams.get('purchase');
          try {
            const saved = JSON.parse(receipt.dataset.shopCompleted);
            if (saved?.spins && purchase) {
              lastHatch = purchase;
              import('/assets/lucky-ball-player.js').then(module => module.playLuckyBallReceipt(saved));
            } else if (saved) void revealHatch(saved);
          } catch {}
          status.searchParams.delete('purchase');
        }
        const dnaCount = document.querySelector('[data-shop-dna-count]');
        let balance = wallet ? Number(wallet.dataset.shopWallet) : null;
        let refreshGeneration = 0;
        refresh = async function (initial) {
          if (!status.searchParams.has('purchase')) return;
          const generation = ++refreshGeneration;
          try {
            if (document.hidden) return;
            const purchase = status.searchParams.get('purchase');
            let state = initial;
            if (!state) {
              const response = await fetch(status, {cache: 'no-store'});
              if (response.status === 401 || response.status === 404) return;
              if (!response.ok) throw new Error('HTTP ' + response.status);
              state = await response.json();
            }
            if (generation !== refreshGeneration || purchase !== status.searchParams.get('purchase')) return;
            clearTimeout(expiryTimer);
            if (state.pending && state.expiresAt > Date.now()) expiryTimer = setTimeout(refresh, state.expiresAt - Date.now() + 250);
            if (dnaCount && Number.isInteger(state.dnaCount)) {
              dnaCount.textContent = state.dnaCount >= ${maxDnaBoosters} ? 'MAX' : state.dnaCount + '/${maxDnaBoosters}';
            }
            if (wallet && Number.isSafeInteger(state.balance)) {
              if (state.balance !== balance) {
                balance = state.balance;
                wallet.textContent = '$' + balance;
              }
              latestState = state;
              if (availability) {
                availability.hidden = state.online && state.bulk;
                availability.textContent = state.online ? availability.dataset.upgrade : availability.dataset.offline;
              }
              for (const form of controls) updateControl(form, state);
            }
            if (state.luckyBall && purchase && lastHatch !== purchase) {
              lastHatch = purchase;
              import('/assets/lucky-ball-player.js').then(module => module.playLuckyBallReceipt(state.luckyBall));
            }
            if (state.luckyInventory) {
              const luckyPanel = document.querySelector('[data-lucky-ball]');
              for (const count of luckyPanel?.querySelectorAll('[data-lucky-count]') || []) {
                count.textContent = state.luckyInventory.eggs[count.dataset.luckyCount] ?? 0;
              }
              for (const form of luckyPanel?.querySelectorAll('[data-lucky-egg]') || []) {
                form.querySelector('button').disabled = state.pending || !state.online ||
                  (state.luckyInventory.eggs[form.dataset.luckyEgg] ?? 0) < Number(form.dataset.luckyQuantity);
              }
            }
            if (state.hatch) revealHatch(state.hatch);
            if (receipt && purchase && (state.message || !state.pending)) {
              if (state.message) receipt.textContent = state.message;
              if (!state.pending) {
                stopWatching();
                if (receipt.hasAttribute('data-craft-receipt')) { location.reload(); return; }
                submitted = false;
                if (submitting) submitting.hidden = true;
                if (latestState) for (const form of controls) updateControl(form, latestState);
                receipt.removeAttribute('data-order-pending');
                status.searchParams.delete('purchase');
                if (!wallet) return;
              }
            }
          } catch {
            if (generation === refreshGeneration && receipt?.hasAttribute('data-order-pending')) {
              receipt.textContent = receipt.dataset.waiting;
            }
          }
        };
        watchReceipt();
        document.addEventListener('visibilitychange', () => {
          if (document.hidden) stopWatching();
          else watchReceipt();
        });
      }`, { headers: { 'Content-Type': 'text/javascript; charset=utf-8', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'public, max-age=300' } })
  }
  if (request.method === 'GET' && url.pathname === '/assets/moveset.js') {
    return new Response(moveFilterScript + `const form = document.querySelector('.moveset-form');
      const choices = [...form.querySelectorAll('input[name=move]')];
      const save = form.querySelector('[data-save-moves]');
      const status = form.querySelector('[data-move-status]');
      let saving=false,revision=0;
      if(status&&save){
        const en=document.documentElement.lang.startsWith('en');
        const pending=en?'Unsaved moves.':'Movimientos sin guardar.';
        form.addEventListener('change',()=>{revision++;status.textContent=pending});
        form.addEventListener('submit',async event=>{
          event.preventDefault();
          if(saving||save.disabled)return;
          const current=revision;
          saving=true;
          update();
          status.textContent=en?'Saving…':'Guardando…';
          try{
            const response=await fetch(form.action,{method:'POST',body:new URLSearchParams(new FormData(form)),
              headers:{Accept:'application/json'},signal:AbortSignal.timeout(8000)});
            if(response.status===409){
              status.textContent=en?'Not saved. Retry after the battle.':'Sin guardar. Reintenta al terminar el combate.';
            }else if(response.status===204){
              status.textContent=current!==revision?pending:(en?'Moves saved.':'Ataques guardados.');
            }else throw Error('Moves');
          }catch{
            status.textContent=en?'Save not confirmed. Check your connection and retry.':'Guardado sin confirmar. Revisa tu conexión y reintenta.';
          }finally{saving=false;update()}
        });
      }
      function update() {
        const selected = choices.filter(choice => choice.checked).length;
        for (const choice of choices) choice.disabled = selected >= 4 && !choice.checked;
        if(save)save.disabled = saving || selected === 0;
        form.querySelector('output').textContent = selected + ' / 4';
      }
      form.addEventListener('change', update);
      update();`, { headers: { 'Content-Type': 'text/javascript; charset=utf-8', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'public, max-age=300' } })
  }
  if (request.method === 'GET' && url.pathname === '/assets/announcements.js') return new Response('', {headers:{'Content-Type':'text/javascript'}})
  if (request.method === 'GET' && url.pathname === '/live/announcements') return Response.json({events:[]})
  if (request.method === 'GET' && url.pathname === '/assets/web-game.js') return new Response(webGameScript, {
    headers: { 'Content-Type': 'text/javascript; charset=utf-8', 'X-Content-Type-Options': 'nosniff' }
  })
  if (request.method === 'GET' && url.pathname === '/assets/live-player.js') return new Response(`
const frame = document.querySelector('[data-fit-player]');
if (frame) {
  const fit = () => {
    const width = frame.clientWidth;
    if (!width) return;
    frame.style.setProperty('--player-scale', Math.min(1, width / 534));
    frame.toggleAttribute('data-scaled', width < 534);
  };
  fit();
  if (globalThis.ResizeObserver) new ResizeObserver(fit).observe(frame);
  else addEventListener('resize', fit);
}`, { headers: { 'Content-Type': 'text/javascript; charset=utf-8', 'X-Content-Type-Options': 'nosniff' } })
  if (request.method === 'GET' && url.pathname === '/assets/training.js') return new Response(`
const editor = document.querySelector('[data-training-editor]');
function waitForTraining(url) {
  const events = new URL('/live/events', url);
  events.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  for (const key of ['community', 'platform']) events.searchParams.set(key, url.searchParams.get(key));
  const id = url.searchParams.get('game');
  return new Promise((resolve, reject) => {
    let socket, retry, busy, followup, finished, expired;
    let canReconnect = true;
    const deadline = setTimeout(() => { expired = true; void refresh(); }, 16000);
    function finish(state) {
      finished = true;
      clearTimeout(deadline);
      clearTimeout(retry);
      socket?.close();
      if (state) resolve(state);
      else reject(Error('Training receipt expired'));
    }
    async function refresh() {
      if (finished) return;
      if (busy) { followup = true; return; }
      busy = true;
      try {
        const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(2000) });
        if (response.ok) {
          const state = await response.json();
          if (!state.pending) finish(state);
        }
      } catch {} finally {
        busy = false;
        if (!finished && followup) { followup = false; void refresh(); }
        else if (!finished && expired) finish();
      }
    }
    function connect() {
      if (finished) return;
      socket = new WebSocket(events);
      socket.addEventListener('open', refresh);
      socket.addEventListener('message', event => {
        const message = JSON.parse(event.data);
        if (message.type === 'web-receipt' && message.id === id) void refresh();
      });
      socket.addEventListener('close', () => {
        if (finished || !canReconnect) return;
        canReconnect = false;
        retry = setTimeout(connect, 1000);
      });
    }
    connect();
  });
}

if (editor) {
  const allocation = editor.elements.allocation;
  const cap = Number(editor.dataset.cap);
  const cards = Array.from(editor.querySelectorAll('[data-training-stat]'));
  const available = document.querySelector('[data-training-available]');
  const total = document.querySelector('[data-training-total]');
  const inventory = document.querySelector('[data-vitamin-count]');
  const feedback = document.querySelector('[data-training-feedback]');
  const apply = document.querySelector('[data-vitamin-apply]');
  const quantity = apply.form.elements.quantity;
  let original = allocation.value;
  let points = Number(editor.dataset.points);
  let vitamins = Number(inventory.textContent);
  let values = original.split(',').map(Number);
  let busy = editor.querySelector('fieldset').disabled;

  function render() {
    const free = points - values.reduce((sum, value) => sum + value, 0);
    const maximum = Math.min(vitamins, Number(editor.dataset.max) - points);
    allocation.value = values.join(',');
    const dirty = allocation.value !== original;
    available.textContent = free;
    total.textContent = points;
    inventory.textContent = vitamins;
    editor.elements.save.disabled = busy || !dirty;
    editor.querySelector('[data-reset-training]').disabled = busy || !values.some(Boolean);
    quantity.max = Math.max(1, maximum);
    quantity.disabled = busy || !maximum || dirty;
    if (Number(quantity.value) > quantity.max) quantity.value = quantity.max;
    apply.disabled = quantity.disabled;
    cards.forEach((card, i) => {
      card.querySelector('output').textContent = values[i] + '/' + cap;
      card.querySelector('[data-step="1"]').disabled = busy || !free || values[i] >= cap;
      card.querySelector('[data-step="-1"]').disabled = busy || values[i] === 0;
    });
  }

  editor.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (busy || !button || button.disabled) return;
    if (button.hasAttribute('data-reset-training')) {
      values.fill(0);
      render();
    } else if (button.dataset.step) {
      const index = cards.indexOf(button.closest('[data-training-stat]'));
      values[index] += Number(button.dataset.step);
      render();
    }
  });

  for (const form of [editor, apply.form]) form.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy || (form === editor ? editor.elements.save.disabled : apply.disabled)) return;
    const data = new URLSearchParams(new FormData(form));
    const url = new URL(form.getAttribute('action'), location.href);
    busy = true;
    feedback.textContent = feedback.dataset.waiting;
    render();
    try {
      const response = await fetch(url, { method: 'POST', body: data,
        headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(8000) });
      if (!response.ok) throw Error('Training rejected');
      const queued = await response.json();
      if (!queued.id) { feedback.textContent = queued.message || feedback.dataset.failed; return; }
      url.pathname = '/live/status';
      url.searchParams.set('game', queued.id);
      url.searchParams.set('trainingPokemon', data.get('pokemon'));
      const state = await waitForTraining(url);
      if (state.result === 'trainingUpdated') {
        if (!state.training) throw Error('Missing training progress');
        points = state.training.points;
        vitamins = state.training.vitamins;
        values = state.training.allocation.slice(0, cards.length);
        original = values.join(',');
        for (const node of document.querySelectorAll('[data-trained-stat]')) {
          node.textContent = state.training.battleStats[node.dataset.trainedStat];
        }
        quantity.value = 1;
      }
      feedback.textContent = state.message || feedback.dataset.failed;
    } catch {
      feedback.textContent = feedback.dataset.failed;
    } finally {
      form.elements.id.value = crypto.randomUUID();
      busy = false;
      render();
    }
  });
  render();
}
const receipt = document.querySelector('[data-training-receipt]');
if (receipt) void waitForTraining(new URL(receipt.dataset.trainingReceipt, location.href)).finally(() => location.reload()).catch(() => {});
`, {headers:{'Content-Type':'text/javascript; charset=utf-8'}})
  if (request.method === 'GET' && url.pathname === '/assets/descriptions.js') return new Response(`
let active;
function setExpanded(trigger, expanded) {
  trigger.setAttribute('aria-expanded', String(expanded));
  trigger.nextElementSibling.hidden = !expanded;
}
document.addEventListener('click', event => {
  const trigger = event.target.closest('.description-trigger');
  const next = trigger === active ? undefined : trigger;
  if (active) setExpanded(active, false);
  active = next;
  if (active) setExpanded(active, true);
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !active) return;
  setExpanded(active, false);
  active.focus();
  active = undefined;
});
`, { headers: { 'Content-Type': 'text/javascript; charset=utf-8' } })
  if (request.method === 'GET' && url.pathname === '/assets/battle-team.js') return new Response(moveFilterScript + `
const teamForm = document.querySelector('#save-battle-team');
const teamSave = document.querySelector('[data-save-team]');
const teamStatus = document.querySelector('[data-team-save-status]');
function refreshTeamSave() {
  const waiting = Boolean(document.querySelector('[data-team-behaviour][aria-busy="true"]'));
  teamSave.disabled = saving || waiting;
  if (waiting) teamStatus.textContent = teamStatus.dataset.waiting;
  else if (teamStatus.textContent === teamStatus.dataset.waiting) teamStatus.textContent = '';
}
const catalog = document.querySelector('#team-pokemon-catalog');
const teamForms=JSON.parse(catalog?.dataset.forms||'{}');
if (catalog) for (const select of document.querySelectorAll('[data-team-card] select[data-picker="pokemon"]')) {
  const selected = select.value;
  select.length = 1;
  const options = catalog.content.querySelector('select').cloneNode(true);
  while (options.firstChild) select.append(options.firstChild);
  select.value = selected;
}
const tabs = [...document.querySelectorAll('[data-team-slot]')];
const panels = [...document.querySelectorAll('[data-team-card]')];
tabs.forEach((tab, index) => tab.addEventListener('click', () => {
  panels.forEach((panel, slot) => {
    panel.hidden = slot !== index;
    tabs[slot].setAttribute('aria-pressed', String(slot === index));
  });
  panels[index].dispatchEvent(new Event('team-slot-open'));
}));
let saving = false;
let draftRevision = 0;
document.querySelector('.team-grid').addEventListener('change', () => {
  draftRevision++;
  if (teamStatus.textContent !== teamStatus.dataset.waiting) teamStatus.textContent = teamStatus.dataset.pending;
});
teamForm?.addEventListener('submit', async event => {
  event.preventDefault();
  if (saving || teamSave.disabled) return;
  const body = new URLSearchParams(new FormData(teamForm));
  const revision = draftRevision;
  saving = true;
  teamSave.disabled = true;
  try {
    const response = await fetch(teamForm.action, {
      method: 'POST', headers: { Accept: 'application/json' }, body, signal: AbortSignal.timeout(8000)
    });
    const { result,version } = await response.json();
    if(result==='saved'&&body.has('preset')){
      if(version&&teamForm.elements.teamVersion)teamForm.elements.teamVersion.value=version;
      for(const a of document.querySelectorAll('[data-presets] a'))a.textContent=a.textContent.replace(' ✓','')+(a.getAttribute('aria-current')?' ✓':'');
    }
    teamStatus.textContent = result === 'saved' && revision !== draftRevision
      ? teamStatus.dataset.pending : teamStatus.dataset[result] ?? teamStatus.dataset.failed;
  } catch {
    teamStatus.textContent = teamStatus.dataset.failed;
  } finally {
    saving = false;
    teamSave.disabled = Boolean(document.querySelector('[data-team-behaviour][aria-busy="true"]'));
  }
});
for (const [index, card] of panels.entries()) {
  const select = card.querySelector('select');
  const portrait = card.querySelector('[data-team-portrait]');
  const itemArt = card.querySelector('[data-team-item]');
  const empty = card.querySelector('[data-team-empty]');
  const details = card.querySelector('details');
  const equipment = card.querySelector('[data-team-equipment]');
  const editor = card.querySelector('[data-team-moves]');
  const behaviour = card.querySelector('[data-team-behaviour]');
  const picker=card.querySelector('[data-slot-form]');
  function forms(saved){
    if(!picker)return;
    const group=teamForms[select.selectedOptions[0]?.dataset.species];
    picker.replaceChildren();
    picker.disabled=!group;
    picker.parentElement.hidden=!group;
    if(!group)return;
    for(const o of group.choices)picker.add(new Option(o.label,o.value));
    picker.value=saved==null||saved===''?group.initial:saved;
    if(picker.selectedIndex<0)picker.selectedIndex=0;
  }
  forms(picker?.dataset.saved);
  const key=()=>select.value+'|'+(picker?.value||'');
  const drafts = new Map();
  const loadout = JSON.parse(card.dataset.loadout);
  if (loadout) drafts.set(key(), loadout);
  teamForm.addEventListener('formdata', event => {
    const draft = drafts.get(key());
    if (!draft) return;
    event.formData.set('movesEdited' + index, '1');
    for (const move of draft.moves) event.formData.append('move' + index, move);
    if (draft.ultimate) event.formData.set('ultimate' + index, draft.ultimate);
  });
  let roleRequest;
  let checkedRoles;
  async function updateRoles() {
    roleRequest?.abort();
    const request = roleRequest = new AbortController();
    const pokemon = select.value;
    const wanted = behaviour.value || 'auto';
    function show(roles) {
      for (const option of behaviour.options) option.disabled = !roles.includes(option.value);
      behaviour.value = roles.includes(wanted) ? wanted : 'auto';
    }
    behaviour.disabled = true;
    if (!pokemon) {
      behaviour.removeAttribute('aria-busy');
      refreshTeamSave();
      show(['auto']);
      return;
    }
    behaviour.setAttribute('aria-busy', 'true');
    refreshTeamSave();
    const url = new URL('/', location.origin);
    url.search = new URLSearchParams({community: card.dataset.community, pokemon, roles: '1'});
    if(picker?.value)url.searchParams.set('form',picker.value);
    try {
      const response = await fetch(url, {signal: AbortSignal.any([request.signal, AbortSignal.timeout(8000)])});
      if (!response.ok) throw Error('Roles unavailable');
      const { roles } = await response.json();
      if (!request.signal.aborted) {
        checkedRoles = key();
        show(drafts.has(key()) ? Array.from(behaviour.options, option => option.value) : roles);
      }
    } catch {
      // Keep the selected role on a network error. The POST validates it against the saved attacks.
    } finally {
      if (!request.signal.aborted) {
        behaviour.removeAttribute('aria-busy');
        behaviour.disabled = false;
        refreshTeamSave();
      }
    }
  }
  let loaded;
  let editorRequest;
  details.addEventListener('toggle', async () => {
    if (!details.open || loaded === select.value || editorRequest) return;
    const pokemon = select.value;
    const request = editorRequest = new AbortController();
    const url = new URL('/', location.origin);
    url.search = new URLSearchParams({community: card.dataset.community, pokemon, from: 'team'});
    if(picker?.value)url.searchParams.set('form',picker.value);
    editor.textContent = editor.dataset.loading;
    try {
      const response = await fetch(url, {signal: AbortSignal.any([request.signal, AbortSignal.timeout(8000)])});
      if (!response.ok) throw Error('Moveset unavailable');
      const html = new DOMParser().parseFromString(await response.text(), 'text/html');
      const form = html.querySelector('.moveset-form');
      if (!form) throw Error('Missing moveset');
      if (request.signal.aborted || select.value !== pokemon) return;
      const tmForms = html.querySelector('[data-tm-forms]');
      const inputs = Array.from(form.querySelectorAll('input[name="move"]'));
      const draft = drafts.get(key());
      if (draft) {
        for (const input of inputs) input.checked = draft.moves.includes(input.value);
        form.querySelector('.move-options').dataset.activeMoves = draft.moves.join(' ');
        const ultimate = form.querySelector('[name="ultimate"]');
        if (ultimate && draft.ultimate) ultimate.value = draft.ultimate;
      }
      function updateMoves() {
        const count = inputs.filter(input => input.checked).length;
        for (const input of inputs) input.disabled = count >= 4 && !input.checked;
        form.querySelector('output').textContent = count + ' / 4';
      }
      form.addEventListener('submit', event => event.preventDefault());
      form.addEventListener('change', () => {
        updateMoves();
        const fields = new FormData(form);
        drafts.set(key(), { moves: fields.getAll('move'), ultimate: fields.get('ultimate') });
        for (const option of behaviour.options) option.disabled = false;
      });
      updateMoves();
      editor.replaceChildren(form, ...(tmForms ? [tmForms] : []));
      loaded = pokemon;
    } catch {
      if (!request.signal.aborted && select.value === pokemon) editor.textContent = editor.dataset.failed;
    } finally {
      if (editorRequest === request) editorRequest = undefined;
    }
  });
  function update(refreshRoles = true) {
    const option = select.selectedOptions[0];
    const src = option?.dataset.sprite;
    const code=option?.dataset.species==='201'?'ABCDEFGHIJKLMNOPQRSTUVWXYZ!?'.indexOf(picker?.value):Number(picker?.value);
    const face=code>0?'/assets/portal-static-v4/faces/'+option.dataset.species+'-alt'+code+(option.value.endsWith(' ✦')?'-s':'')+'.png':null;
    portrait.hidden = !src;
    details.hidden = !src;
    empty.hidden = Boolean(src);
    if (src) { portrait.src = face||src; portrait.alt = option.value; }
    else { portrait.removeAttribute('src'); portrait.alt = ''; }
    for (const item of equipment.options) {
      item.disabled = Boolean(item.dataset.requiresSpecies && item.dataset.requiresSpecies !== option?.dataset.species);
    }
    if (equipment.selectedOptions[0]?.disabled) {
      equipment.value = '';
      equipment.dispatchEvent(new Event('change', { bubbles: true }));
    }
    showItem();
    if (refreshRoles) void updateRoles();
  }
  function showItem() {
    const src = equipment.selectedOptions[0]?.dataset.icon;
    itemArt.hidden = !src;
    if (src) itemArt.src = src; else itemArt.removeAttribute('src');
  }
  equipment.addEventListener('change', showItem);
  select.addEventListener('change',()=>{forms();resetSlot()});
  picker?.addEventListener('change',resetSlot);
  function resetSlot(){
    editorRequest?.abort();
    editorRequest = undefined;
    details.open = false;
    editor.replaceChildren();
    loaded = undefined;
    behaviour.value = 'auto';
    update();
  }
  card.addEventListener('team-slot-open', () => {
    if (checkedRoles !== key() && behaviour.getAttribute('aria-busy') !== 'true') void updateRoles();
  });
  if (card.hidden) {
    for (const option of behaviour.options) option.disabled = option.value !== 'auto' && !option.selected;
    behaviour.disabled = !select.value;
  }
  update(!card.hidden);
}
`, { headers: { 'Content-Type': 'text/javascript; charset=utf-8' } })
  const data = url.pathname === '/data/training.json' ? trainingRules : url.pathname === '/data/base-stats.json' ? baseStatsData : url.pathname === '/data/learnsets.json' ? learnsetData : url.pathname === '/data/pokemon-abilities.json' ? abilitiesData : url.pathname === '/data/egg-pool.json' ? eggPool : url.pathname === '/data/catch-rates.json' ? catchRates : url.pathname === '/data/encounter-rarities.json' ? encounterRarities : null
  const dataName = url.pathname.startsWith('/data/') ? url.pathname.slice(6, -5) : ''
  const dataCommunity = url.searchParams.get('community')
  if (request.method === 'GET' && dataCommunity && gameDataNames.has(dataName)) {
    const override = (await readCommunityGameData(env.DB, dataCommunity))?.[dataName]
    if (override) return Response.json(override)
  }
  if (request.method === 'GET' && dataCommunity && dataName === 'pokemon-abilities') {
    const roster = await readAbilityRoster(env.DB, dataCommunity)
    if (roster) return Response.json({ ...abilitiesData, species: Object.fromEntries(Object.entries(abilitiesData.species)
      .map(([id, entry]) => [id, { ...entry, ...roster[id] }])) })
  }
  if (request.method === 'GET' && url.pathname === '/data/tmlearn.json') return Response.json(tmLearn)
  if (request.method === 'GET' && url.pathname === '/data/moves.json') return Response.json(moveCatalog)
  if (request.method === 'GET' && url.pathname === '/data/mega-balance.json') return Response.json(activeMegaBalance())
  if (request.method === 'GET' && url.pathname === '/data/statusmoves.json') return Response.json(statusMoves)
  if (request.method === 'GET' && url.pathname === '/data/raid-bosses.json') return Response.json(raidBossData)
  if (request.method === 'GET' && data) return Response.json(data)
  const requested = url.searchParams.get('lang') ?? getCookie(request, 'sc_lang')
  const language = requested === 'en' ? 'en' : 'es'
  const t = text => language === 'en' ? webEnglish[text] ?? text : text
  const theme = (url.searchParams.get('theme') ?? getCookie(request, 'sc_theme_preference') ?? getCookie(request, 'sc_theme')) === 'light' ? 'light' : 'dark'
  const { session, key, identity } = await viewerSession(request, env.DB)
  const holidayAllowed = url.searchParams.get('tab') !== 'about'
  let winter = holidayAllowed && christmasSeason()
  const applyWinter = until => { winter = holidayAllowed && (!Number(until) ? christmasSeason() : Number(until) > Date.now()) }
  const page = (body, status = 200) => renderPage(body, status, language, theme, url, Boolean(identity), winter)
  if (request.method === 'GET' && (['/wiki', '/wiki/movimientos'].includes(url.pathname) ||
      url.pathname === '/' && url.searchParams.get('tab') === 'wiki')) {
    const community = url.searchParams.get('community')
    const region = url.searchParams.get('region') ?? 'kanto'
    if (!community) return redirect('/?tab=help', [])
    if (!identity) return redirect('/', [])
    let communityName = community
    const rules = await readCommunityGameData(env.DB, community, (until, name) => {
      applyWinter(until)
      communityName = name ?? community
    })
    return page(communityHeader(language, identity.login, communityName) + communityTabs(community, language, 'wiki', region,env.SC_TRAINER_DEV==='1') +
      withBattleData(rules, () => renderMovesWiki(url, language, escape,env.SC_TRAINER_DEV==='1')))
  }
  if (request.method === 'GET' && url.pathname === '/' && url.searchParams.get('tab') === 'live') {
    if (!identity) return redirect('/', [])
    const community = url.searchParams.get('community')
    const { results } = await (community
      ? env.DB.prepare("SELECT r.community_id, r.seen_at, r.platforms, r.event_presence, r.disconnected, s.winter_until, k.login AS community_name FROM community_stream_status r LEFT JOIN shop_online s ON s.community_id = r.community_id LEFT JOIN kick_channels k ON k.community_id = r.community_id AND r.community_id LIKE 'kick-%' WHERE r.community_id = ?").bind(community)
      : env.DB.prepare('SELECT community_id, seen_at, platforms, event_presence, disconnected FROM community_stream_status WHERE disconnected = 0 ORDER BY seen_at DESC LIMIT 100')).all()
    const selectedStream = community ? results[0] : null
    if (community) applyWinter(selectedStream?.winter_until)
    const en = language === 'en'
    const title = community ? (en ? 'Play on the web' : 'Jugar en web')
      : (en ? 'Streaming communities' : 'Comunidades de streaming')
    const platform = url.searchParams.get('platform')
    const validChannel = channel => Object.hasOwn(providers, channel.provider) && /^[a-z0-9_.-]{1,30}$/i.test(channel.login)
    const channels = selectedStream ? JSON.parse(selectedStream.platforms).filter(validChannel) : []
    const streamOnline = row => row && (row.event_presence ? !row.disconnected : row.seen_at > Date.now() - 90_000)
    const active = streamOnline(selectedStream)
    if (channels.length && !channels.some(channel => channel.provider === platform)) {
      const available = channels.find(channel => active && channel.live) ?? channels[0]
      url.searchParams.set('platform', available.provider)
      return redirect(url.pathname + url.search, [])
    }
    const stream = active && channels.find(channel => channel.provider === platform && channel.live)
    const player = stream && platform !== 'tiktok' && url.protocol === 'https:' && (platform === 'twitch'
      ? 'https://player.twitch.tv/?' + new URLSearchParams({ channel: stream.login, parent: url.hostname, autoplay: 'false' })
      : 'https://player.kick.com/' + encodeURIComponent(stream.login) + '?autoplay=false')
    const liveUrl = (community, provider) => '/?' + new URLSearchParams({ tab: 'live', community, platform: provider })
    const liveChannels = row => streamOnline(row)
      ? JSON.parse(row.platforms).filter(channel => channel.live && validChannel(channel)) : []
    const communities = community ? [] : results.map(row => ({ row, channels: liveChannels(row) })).filter(({ channels }) => channels.length)
    const channelTabs = channels.length ? '<nav class="tabs live-platforms" aria-label="' + (en ? 'Streaming platform' : 'Plataforma de streaming') + '">' +
      channels.map(({ provider }) => '<a href="' + escape(liveUrl(community, provider)) + '"' +
        (provider === platform ? ' aria-current="page"' : '') + '>' + providers[provider] + '</a>').join('') + '</nav>' : ''
    const tikTokSelected = platform === 'tiktok' && channels.some(channel => channel.provider === 'tiktok')
    const tikTokInstructions = '<p>' + (en ? 'Play in the TikTok LIVE chat with <code>!catch</code> and <code>!summon Pokémon</code>.' :
      'Juega en el chat del LIVE de TikTok con <code>!catch</code> y <code>!summon Pokémon</code>.') + '</p><p class="meta">' +
      (en ? 'Use the portal tabs to manage your team and shop.' : 'Usa las pestañas del portal para preparar tu equipo y comprar en la tienda.') + '</p>'
    const cards = communities.map(({ row, channels }) =>
      '<li><a class="button" href="' + escape(liveUrl(row.community_id, channels[0].provider)) + '">' +
      escape(channels[0].login) + '</a>' + channels.filter(channel => channel.provider === 'tiktok').map(channel => '<a class="button" href="' + escape(tikTokLiveUrl(channel.login)) + '" target="_blank" rel="noopener">' + (en ? 'Watch on TikTok' : 'Ver en TikTok') + '</a>').join('') + '</li>').join('')
    const channelUrl = stream && (platform === 'twitch' ? 'https://www.twitch.tv/' : 'https://kick.com/') + encodeURIComponent(stream.login)
    const watch = '<section class="sheet live-watch" id="watch-live"><h1>' + title + '</h1>' + channelTabs +
      (stream && !tikTokSelected ? '<div class="live-reaction" data-live-reaction aria-hidden="true"></div>' : '') +
      (stream && platform === 'tiktok' ? '<p><a class="button" href="' + escape(tikTokLiveUrl(stream.login)) +
        '" target="_blank" rel="noopener">' + (en ? 'Watch LIVE on TikTok' : 'Ver LIVE en TikTok') + '</a></p>' :
        player ? '<div class="live-player"' + (platform === 'twitch' ? ' data-fit-player' : '') + '><iframe title="' + escape(stream.login) + '" src="' + escape(player) +
        '" width="960" height="540" allow="fullscreen; picture-in-picture" allowfullscreen></iframe></div><script src="/assets/live-player.js" defer></script>' +
        '<a class="live-mobile-channel" href="' + escape(channelUrl) + '">' +
        (en ? 'Open on ' : 'Abrir en ') + (platform === 'twitch' ? 'Twitch' : 'Kick') + '</a>' :
        '<p class="meta">' + (community ? channels.length ? (en ? 'This channel is offline.' : 'Este canal está fuera de directo.') :
          (en ? 'No streaming platform is available for this community yet.' : 'Esta comunidad aún no tiene una plataforma de streaming disponible.') : communities.length
          ? (en ? 'Choose a live channel to watch and play here.' : 'Elige un canal en directo para ver el stream y jugar aquí.')
          : (en ? 'No channels are live right now.' : 'No hay canales en directo en este momento.')) + '</p>') +
      (tikTokSelected ? tikTokInstructions : '') +
      (community ? '' : '<ul class="community-list live-communities">' + cards + '</ul>') + '</section>'
    const game = channels.some(channel => channel.provider === platform) && !tikTokSelected
      ? await renderLiveGame(request, env.DB, url, language, env.ENCOUNTER_EVENTS) : ''
    return page((community ? communityHeader(language, identity.login, selectedStream?.community_name ?? community) + communityTabs(community, language, 'live', url.searchParams.get('region') ?? 'kanto',env.SC_TRAINER_DEV==='1') : '') +
      (game ? '<div class="live-layout">' + watch + game + '</div>' : watch) )
  }
  if (request.method === 'GET' && ['/privacy', '/terms'].includes(url.pathname)) {
    return page(policies(url.pathname, language === 'en'))
  }
  if (request.method === 'GET' && url.pathname === '/' && url.searchParams.get('tab') === 'about') {
    if (!identity) return redirect('/', [])
    const about = aboutCopy[language]
    return page('<section class="sheet"><h1>' + about.about + '</h1><p><strong>Stream Companions</strong> · ' + about.version + ' ' + escape(appPackage.version) +
      '</p><p>' + about.by + ' <a href="' + projectLinks.author + '">Only4Dev</a></p><p>' + about.project + '</p><p>' + about.rights +
      '</p><p>' + about.credits + '</p><ul><li><a href="' + projectLinks.sprites + '">PMDCollab / SpriteCollab</a></li><li><a href="' +
      projectLinks.spriteLicense + '">' + about.license + '</a></li><li><a href="' + projectLinks.pokeapi + '">PokéAPI Sprites</a></li></ul></section>')
  }
  if (request.method === 'GET' && url.pathname === '/' && url.searchParams.get('tab') === 'help') {
    const nav = '<nav class="tabs help-public-nav"><a href="/">' + (language === 'en' ? 'Back to portal' : 'Volver al portal') +
      '</a><a href="/?tab=help&amp;lang=es" lang="es">ES</a><a href="/?tab=help&amp;lang=en" lang="en">EN</a></nav>'
    return page(helpPage(language, nav,env.SC_TRAINER_DEV==='1'))
  }
  const route = url.pathname.match(/^\/auth\/(twitch|kick|tiktok)(?:\/(callback|link))?$/)
  if (url.pathname === '/admin') return adminPortal(request, url, env.DB, identity, language === 'en', escape, page, notifyDevice)

  if (request.method === 'POST' && url.pathname === '/dex/seen') {
    if (!identity || request.headers.get('Origin') !== url.origin) return new Response(null, { status: 403 })
    const community = url.searchParams.get('community') ?? ''
    const dex = Number(url.searchParams.get('species'))
    const at = Number(url.searchParams.get('at'))
    if (!/^[a-z0-9_-]{1,64}$/.test(community) || !Number.isInteger(dex) || !speciesName(dex) ||
        !Number.isSafeInteger(at) || at < 1 || at > Date.now() + 60_000) return new Response(null, { status: 400 })
    const name = speciesName(dex)
    const { results } = await env.DB.prepare('SELECT p.payload FROM account_identities i CROSS JOIN viewer_public_progress p ON p.viewer_id = i.viewer_id WHERE p.community_id = ? AND i.account_id = ? AND i.detached_at IS NULL')
      .bind(community, identity.account_id).all()
    if (!results.some(row => {
      const { collection = {} } = JSON.parse(row.payload)
      return Object.hasOwn(collection, name) || Object.hasOwn(collection, name + ' ✦')
    })) return new Response(null, { status: 404 })
    await env.DB.prepare('INSERT INTO dex_seen VALUES (?, ?, ?, ?) ON CONFLICT (account_id, community_id, species_id) DO UPDATE SET seen_at = excluded.seen_at WHERE excluded.seen_at > dex_seen.seen_at')
      .bind(identity.account_id, community, dex, at).run()
    return new Response(null, { status: 204 })
  }

  if (request.method === 'GET' && url.pathname === '/shop/status') {
    return shopStatus(env, identity, url, language)

  }

  if (url.pathname === '/live/events' || url.pathname === '/shop/events') {
    if (request.headers.get('Origin') !== url.origin) return new Response(null, { status: 403 })
    if (!identity) return new Response(null, { status: 401 })
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return new Response(null, { status: 426 })
    const community = url.searchParams.get('community')
    const platform = url.pathname === '/shop/events' ? 'twitch' : url.searchParams.get('platform')
    if (!await webGameAccess(env.DB, identity.account_id, community, platform)) return new Response(null, { status: 404 })
    const channel = url.pathname === '/shop/events' ? shopReceiptChannel(community) : community
    const headers = { Upgrade: 'websocket', 'X-Receipt-Audience': receiptAudience(identity.account_id) }
    if (url.searchParams.get('initial') === '1') {
      const initial = new URL('https://events.internal' + url.pathname)
      initial.searchParams.set('community', community)
      initial.searchParams.set('platform', platform)
      initial.searchParams.set('lang', language)
      for (const key of ['purchase', 'pokemon']) {
        const value = url.searchParams.get(key)
        if (value && value.length <= 128) initial.searchParams.set(key, value)
      }
      headers['X-Initial-State'] = initial.href
    }
    return env.ENCOUNTER_EVENTS ? env.ENCOUNTER_EVENTS.getByName(channel).fetch('https://events.internal/viewer', {
      headers
    }) : new Response(null, { status: 503 })
  }

  if (url.pathname === '/live/action' || url.pathname === '/live/status') {
    if (!identity) return new Response(null, { status: 401 })
    const community = url.searchParams.get('community')
    const platform = url.searchParams.get('platform')
    if (request.method === 'POST' && url.pathname === '/live/action') {
      if (request.headers.get('Origin') !== url.origin) return new Response(null, { status: 403 })
      let form
      try {
        form = await readPortalForm(request, 2048)
        if (!form) return new Response(null, { status: 413 })
      } catch { return new Response(null, { status: 400 }) }
      const result = await enqueueWebGame(env.DB, identity.account_id, community, platform, form, notifyDevice, env.ENCOUNTER_EVENTS, env.SC_TRAINER_DEV === '1')
      if (!result) return new Response(null, { status: 400 })
      if (request.headers.get('Accept') === 'application/json') {
        const id = /^[a-f0-9-]{36}$/.test(result) ? result : null
        const state = webGameState(null, id ? { created_at: Date.now() } : { result }, language)
        return Response.json({ id, message: state.message, ...(state.result ? { result: state.result } : {}) }, { headers: { 'Cache-Control': 'private, no-store' } })
      }
      if (form.get('action') === 'trainer') return redirect('/?' + new URLSearchParams({community,tab:'ornaments',receipt:result}),[])
      if (form.get('action') === 'train') return redirect('/?' + new URLSearchParams({ community, pokemon: form.get('pokemon'), training: result }), [])
      if (form.get('action') === 'learnTm') return redirect('/?' + new URLSearchParams({ community, pokemon: form.get('pokemon'), tm: result }), [])
      if (form.get('action') === 'changeAbility') return redirect('/?' + new URLSearchParams({ community, pokemon: form.get('pokemon'), ability: result }), [])
      return redirect('/?' + new URLSearchParams({ tab: 'live', community, platform, game: result }) + '#play-web', [])
    }
    if (request.method !== 'GET' || url.pathname !== '/live/status') return new Response(null, { status: 405 })
    const row = await webGameStatus(env.DB, identity.account_id, community, url.searchParams.get('game'))
    if(env.SC_TRAINER_DEV==='1'&&url.searchParams.get('receiptOnly')==='1'){
      // webGameStatus already scopes the receipt to the authenticated account and community.
      return Response.json({found:!!row,pending:!!row&&!row.result,result:row?.result??null},
        {headers:{'Cache-Control':'private, no-store'}})
    }
    return liveStatus(env, identity, url, language, community, platform, row)
  }

  if (route) {
    const [, provider, action] = route
    const config = providerConfig(env, provider)
    if (!config) return page('<p>' + t('El acceso con ') + providers[provider] + t(' todavía no está disponible.') + ' <a href="/">' + t("Volver") + '</a></p>', 503)
    const callback = url.origin + '/auth/' + provider + '/callback'
    const cookieName = 'sc_flow_' + provider
    if (action === 'callback' && request.method === 'GET') {
      const returnedState = url.searchParams.get('state') ?? ''
      const flowCookie = /^[a-f0-9]{64}$/.test(returnedState) ? cookieName + '_' + returnedState : cookieName
      const [state, verifier, linkSession] = (getCookie(request, flowCookie) || getCookie(request, cookieName) || '').split('.')
      const code = url.searchParams.get('code')
      if (!code || !state || state !== url.searchParams.get('state') ||
          (linkSession && (!identity || linkSession !== session))) {
        console.warn(JSON.stringify({ event: 'viewer_oauth_failure', provider, stage: !code ? 'cancelled_or_missing_code' : 'flow_cookie' }))
        return page('<p>' + t("La autorización venció o fue cancelada.") + ' <a href="/auth/' + provider + '">' + (language === 'en' ? 'Try sign-in again' : 'Volver a iniciar sesión') + '</a></p>', 400)
      }
      let diagnostic
      const verified = await platformIdentity(provider, config, code, callback, verifier, false, value => { diagnostic = value })
      if (!verified) return page('<p>' + t("No se pudo verificar la cuenta.") +
        (provider === 'tiktok' && diagnostic ? ' <code>TikTok: ' + escape(diagnostic) + '</code>' : '') +
        ' <a href="/">' + t("Volver") + '</a></p>', 502)
      const newSession = await signIn(env.DB, verified, linkSession ? identity.account_id : null)
      if (!newSession && !linkSession) return page('<p>' + (language === 'en'
        ? 'This sign-in was unlinked. Sign in with your other platform to reconnect it.'
        : 'Este acceso está desvinculado. Entra con tu otra plataforma para volver a conectarlo.') +
        ' <a href="/">' + t('Volver') + '</a></p>', 409)
      if (!newSession) return page('<p>' + (language === 'en'
        ? 'This identity is already linked elsewhere, or your account already has a different identity from this platform.'
        : 'Esta identidad ya está vinculada a otra cuenta o tu cuenta ya tiene otra identidad de esta plataforma.') +
        ' <a href="/">' + t("Volver") + '</a></p>', 409)
      if (linkSession) notifyIdentity(await communitiesForAccount(identity.account_id))
      return redirect(linkSession ? '/?account=1' : '/', [
        cookie(flowCookie, '', 0), cookie('sc_session', newSession, 86_400)
      ])
    }
    const linking = action === 'link'
    if (!action && request.method === 'GET' && identity) return redirect('/?account=1', [])
    if ((!action && request.method === 'GET') ||
        (linking && request.method === 'POST' && identity && request.headers.get('Origin') === url.origin)) {
      const state = randomId()
      const verifier = randomId()
      const destination = await authorizeUrl(provider, config, callback, state, verifier)
      return redirect(destination, [cookie(cookieName + '_' + state, [state, verifier, linking ? session : ''].join('.'), 600)])
    }
    return page('<p>' + t("Solicitud inválida.") + '</p>', 403)
  }

  if (request.method === 'POST' && url.pathname === '/auth/unlink') {
    if (!identity || request.headers.get('Origin') !== url.origin) return new Response(null, { status: 403 })
    const viewerId = url.searchParams.get('identity')
    if (!viewerPattern.test(viewerId ?? '') || viewerId.startsWith('tiktok-chat:')) return new Response(null, { status: 400 })
    const changed = await unlinkIdentity(env.DB, identity.account_id, viewerId)
    if (changed) notifyIdentity(await communitiesForAccount(identity.account_id))
    if (changed && viewerId === identity.viewer_id) return redirect('/?unlinked=1', [cookie('sc_session', '', 0)])
    return redirect(changed ? '/?account=1&unlinked=1' : '/?account=1&unlinkError=1', [])
  }

  const en = language === 'en'
  const deleteLabel = en ? 'Delete my data' : 'Eliminar mis datos'
  const confirmation = en ? 'DELETE' : 'ELIMINAR'
  if (url.pathname === '/auth/delete') {
    if (!identity) return new Response(null, { status: 403 })
    const label = en ? 'Type DELETE to confirm' : 'Escribe ELIMINAR para confirmar'
    if (request.method === 'GET') {
      const nonce = randomId()
      const response = page('<section class="sheet"><h1>' + deleteLabel + '</h1><p>' + (en ?
        'This permanently deletes your profile, collection, inventory and progress, and signs out all linked accounts. The desktop app deletes its local copy when it reconnects. You can sign in or link again without restoring deleted progress.' :
        'Esto elimina de forma permanente tu perfil, colección, inventario y progreso, y cierra todas las sesiones vinculadas. La app de escritorio borrará su copia local cuando vuelva a conectarse. Puedes iniciar sesión o vincular de nuevo sin restaurar el progreso borrado.') +
        '</p><form method="post" action="/auth/delete"><input type="hidden" name="nonce" value="' + nonce + '">' +
        '<label>' + label + ' <input required name="confirm" autocomplete="off" maxlength="8" pattern="' + confirmation + '"></label> ' +
        '<button class="danger-action">' + deleteLabel + '</button></form><p><a href="/?account=1">' + (en ? 'Cancel' : 'Cancelar') + '</a></p></section>')
      response.headers.append('Set-Cookie', cookie('sc_delete', nonce + '.' + key, 300))
      return response
    }
    if (request.method !== 'POST' || request.headers.get('Origin') !== url.origin) return new Response(null, { status: 403 })
    const [nonce, owner] = (getCookie(request, 'sc_delete') ?? '').split('.')
    if (!nonce || owner !== key) return new Response(null, { status: 403 })
    const fields = await readPortalForm(request, 2048)
    if (!fields) return new Response(null, { status: 413 })
    if (fields.get('nonce') !== nonce || !['DELETE', 'ELIMINAR'].includes(fields.get('confirm'))) {
      return redirect('/auth/delete', [])
    }
    const communities = await communitiesForAccount(identity.account_id)
    await eraseAccount(env.DB, identity.account_id)
    notifyIdentity(communities)
    return redirect('/?deleted=1', [cookie('sc_delete', '', 0), cookie('sc_session', '', 0)])
  }

  if (request.method === 'POST' && url.pathname === '/auth/logout') {
    if (request.headers.get('Origin') !== url.origin) return page('<p>' + t("Solicitud inválida.") + '</p>', 403)
    if (identity) await env.DB.prepare('DELETE FROM web_sessions WHERE id IN (?, ?)').bind(session, key).run()
    return redirect('/', [cookie('sc_session', '', 0)])
  }
  if (url.pathname === '/auth/tiktok/chat-link') {
    if (!identity) return new Response(null, { status: 403 })
    const result = await tiktokAccountLink(request, url, env, identity.account_id)
    if (result instanceof Response) {
      if (result.status === 303 && result.headers.get('Location') === url.origin + '/?account=1') {
        notifyIdentity(await communitiesForAccount(identity.account_id))
      }
      return result
    }
    return page('<section class="sheet"><h1>TikTok Beta</h1><p>' +
      (en ? 'Send this command in the LIVE chat, then return to Linked accounts to confirm.' :
        'Envía este comando en el chat del LIVE y vuelve a Cuentas vinculadas para confirmar.') +
      '</p><p><code>!poke link ' + result.code + '</code></p><p><a class="button" href="' + escape(tikTokLiveUrl(result.login)) +
      '" target="_blank" rel="noopener">' + (en ? 'Open LIVE' : 'Abrir LIVE') + '</a> <a class="button" href="/?account=1">' +
      (en ? 'Linked accounts' : 'Cuentas vinculadas') + '</a></p></section>')
  }
  const buying = request.method === 'POST' && url.pathname === '/shop/buy'
  const editingTeam = request.method === 'POST' && url.pathname === '/battle-team'
  const editing = editingTeam || buying || request.method === 'POST' && url.pathname === '/moveset'
  if (!editing && (request.method !== 'GET' || url.pathname !== '/')) return null
  if (editing && (!identity || request.headers.get('Origin') !== url.origin)) return new Response(null, { status: 403 })
  if (!identity) return page(
    (url.searchParams.has('deleted') ? '<p role="status">' + (en ? 'Your profile was deleted.' : 'Tu perfil se eliminó.') + '</p>' : '') +
    (url.searchParams.has('unlinked') ? '<p role="status">' + (language === 'en' ? 'Sign in with your other platform. Your progress is still saved.' : 'Entra con tu otra plataforma. Tu progreso sigue guardado.') + '</p>' : '') +
    '<section class="hero"><div><h1>' + t("Tu álbum de compañeros") + '</h1><p>' + t("Consulta tus capturas, sus variantes y las Poké Balls de cada comunidad.") + '</p>' +
    '<div class="providers">' + platformButton('twitch', providerConfig(env, 'twitch'), t, language) + platformButton('kick', providerConfig(env, 'kick'), t, language) + platformButton('tiktok', providerConfig(env, 'tiktok'), t, language) +
    '</div>' + (env.SC_TRAINER_DEV==='1'?welcome('guest',en):'<p class="provider-hint">' + (en ? 'First, type <code>!poke join</code> in the streamer’s chat. Then sign in here with the same account to see your community.' :
      'Primero escribe <code>!poke join</code> en el chat del streamer. Luego entra aquí con esa misma cuenta para ver tu comunidad.') + '</p>') +
    '<p class="provider-hint">' + (en ? 'Does the streamer go live on Twitch and Kick? Link your other account after signing in to play in either chat with shared progress.' :
      '¿El streamer transmite en Twitch y Kick? Después de entrar, vincula tu otra cuenta para jugar en ambos chats con el mismo progreso.') + '</p>' +
    '<a class="guest-help" href="/?tab=help">' + (en ? 'How to play' : 'Cómo jugar') + '</a></div><div class="art" aria-hidden="true"><div class="stars"><span>✦</span><span>✧</span></div><div class="mascot">••' + (winter ? '<span class="winter-hat"></span>' : '') + '</div></div></section>'
  )

  if (url.searchParams.has('account')) {
    const { results: linked } = await env.DB.prepare(
      'SELECT viewer_id, login FROM account_identities WHERE account_id = ? AND detached_at IS NULL ORDER BY viewer_id'
    ).bind(identity.account_id).all()
    let tikTokLink = ''
    if (linked.some(item => item.viewer_id.startsWith('tiktok:') && item.login) &&
        !linked.some(item => item.viewer_id.startsWith('tiktok-chat:'))) {
      const candidate = await env.DB.prepare('SELECT chat_login FROM tiktok_chat_links WHERE account_id = ? AND expires_at > ? AND chat_id IS NOT NULL')
        .bind(identity.account_id, Date.now()).first()
      const { results: connected } = await env.DB.prepare('SELECT community_id, login FROM tiktok_channels ORDER BY login LIMIT 100').all()
      const channels = connected.filter(channel => trustedTikTokCommunity(env, channel.community_id))
      tikTokLink = '<section><h2>' + (en ? 'Link TikTok LIVE progress' : 'Vincular progreso de TikTok LIVE') + '</h2>' +
        (url.searchParams.has('tiktokLinkError') ? '<p role="alert">' + (en ? 'The link expired or belongs to another account.' : 'La vinculación venció o pertenece a otra cuenta.') + '</p>' : '') +
        (candidate ? '<form method="post" action="/auth/tiktok/chat-link"><button name="confirm" value="1">' +
          (en ? 'Confirm ' : 'Confirmar ') + '@' + escape(candidate.chat_login) + '</button></form>' :
          channels.length ? '<form method="post" action="/auth/tiktok/chat-link"><label>' + (en ? 'Channel ' : 'Canal ') +
          '<select name="community">' + channels.map(channel => '<option value="' + escape(channel.community_id) + '">@' +
          escape(channel.login) + '</option>').join('') + '</select></label> <button>' +
          (en ? 'Generate command' : 'Generar comando') + '</button></form>' :
          '<p>' + (en ? 'No TikTok channels are connected yet.' : 'Todavía no hay canales de TikTok conectados.') + '</p>') + '</section>'
    }
    const rows = Object.entries(providers).map(([provider, name]) => {
      const accounts = linked.filter(item => item.viewer_id.startsWith(provider + ':'))
      const info = accounts.length ? accounts.map(item => '<span class="account-handle">@' + escape(item.login || name) + '</span>' +
        (linked.filter(entry => !entry.viewer_id.startsWith('tiktok-chat:')).length > 1 ? '<form method="post" action="/auth/unlink?' + escape(new URLSearchParams({ identity: item.viewer_id })) + '"><button>' +
          (language === 'en' ? 'Unlink sign-in' : 'Desvincular acceso') + '</button></form>' : '')).join('') :
        providerConfig(env, provider)
          ? '<form method="post" action="/auth/' + provider + '/link"><button>' + t('Vincular ') + name + '</button></form>'
          : provider === 'tiktok' ? (en ? 'Awaiting authorization' : 'Pendiente de autorización') : t('Próximamente')
      return '<li class="account-card"><strong class="account-provider">' + platformLogo(provider) + name +
        (provider === 'tiktok' ? ' <small class="platform-beta">Beta</small>' : '') + '</strong><div class="account-provider-actions">' + info + '</div></li>'
    }).join('')
    const message = url.searchParams.has('unlinked') ? (language === 'en' ? 'Sign-in unlinked. The shared album stays with your remaining login.' : 'Acceso desvinculado. El álbum compartido se conserva con el acceso restante.') :
      url.searchParams.has('unlinkError') ? (language === 'en' ? 'Keep at least one sign-in method active.' : 'Mantén al menos una forma de iniciar sesión.') : ''

    return page('<section class="sheet"><h1>' + t("Cuentas vinculadas") + '</h1>' + (message ? '<p role="status">' + message + '</p>' : '') + '<p>' + (en ? 'Use !poke join in the streamer’s chat, then sign in here with that same account to see the community.' : 'Usa !poke join en el chat del streamer. Después, entra aquí con esa misma cuenta para ver su comunidad.') + '</p><div class="meta account-rule">' + (en ? 'Playing on Twitch and Kick?' : '¿Juegas en Twitch y Kick?') + ' ' + helpHint('Multistream', en ? 'Link Twitch and Kick here to use either chat with shared progress. If you already joined from both chats, sign in with either account and link the other here. The app combines the collection and keeps the higher amount of each balance and item count.' : 'Vincula Twitch y Kick aquí para jugar desde ambos chats con el mismo progreso. Si ya usaste !poke join en ambos, entra con una cuenta y vincula la otra aquí. La app combina la colección y conserva la mayor cantidad de cada saldo y objeto.') + '</div><ul class="community-list">' + rows +
      '</ul>' + tikTokLink + '<p class="account-back"><a class="button" href="/">' + t("Volver a comunidades") + '</a></p><hr><p><a class="danger-action" href="/auth/delete">' + deleteLabel + '</a></p></section>')
  }
  const communityId = url.searchParams.get('community')
  const gymView = request.method === 'GET' && url.searchParams.get('tab') === 'gyms' && env.SC_TRAINER_DEV === '1'
  const checkDevice=gymView||env.SC_TRAINER_DEV==='1'&&['ornaments','wardrobe'].includes(url.searchParams.get('tab'))
  const selected = communityId ? await env.DB.prepare(
    "SELECT p.community_id, p.viewer_id, p.payload, p.updated_at, COALESCE(k.login, p.community_id) AS community_name, s.winter_until " +
    (checkDevice?', runtime.seen_at, runtime.event_presence ':'') +
    (gymView ? ', teams.slots AS gym_slots ' : '') +
    'FROM account_identities i CROSS JOIN viewer_public_progress p ON p.viewer_id = i.viewer_id ' +
    "LEFT JOIN kick_channels k ON k.community_id = p.community_id AND p.community_id LIKE 'kick-%' " +
    'LEFT JOIN shop_online s ON s.community_id = p.community_id ' +
    (checkDevice?'LEFT JOIN web_game_runtime runtime ON runtime.community_id=p.community_id ':'') +
    (gymView ? 'LEFT JOIN viewer_battle_teams teams ON teams.community_id=p.community_id AND teams.account_id=i.account_id ' : '') +
    'WHERE i.account_id = ? AND i.detached_at IS NULL AND p.community_id = ? ' +
    "ORDER BY CASE WHEN p.viewer_id LIKE 'twitch:%' THEN 0 ELSE 1 END, p.updated_at DESC, p.viewer_id LIMIT 1"
  ).bind(identity.account_id, communityId).first() : null
  if (editing && !selected) return new Response(null, { status: 404 })
  const logout = '<form class="logout" method="post" action="/auth/logout"><button>' + t("Cerrar sesión") + '</button></form>'
  if (!selected) {
    const { results } = await env.DB.prepare(
      'SELECT DISTINCT p.community_id, COALESCE(k.login, p.community_id) AS community_name ' +
      'FROM account_identities i JOIN viewer_progress p ON p.viewer_id = i.viewer_id ' +
      "LEFT JOIN kick_channels k ON k.community_id = p.community_id AND p.community_id LIKE 'kick-%' " +
      'WHERE i.account_id = ? AND i.detached_at IS NULL ORDER BY p.community_id'
    ).bind(identity.account_id).all()
    const communities = results.map(row => '<li><a class="button" href="?' +
      escape(new URLSearchParams({ community: row.community_id })) + '">' + escape(row.community_name ?? row.community_id) + '</a></li>').join('')
    return page('<div class="toolbar"><p class="meta">Viewer · ' + escape(identity.login || 'Viewer') + '</p>' + '<div class="album-actions"><a class="button" href="/?account=1">' + t("Cuentas vinculadas") + '</a>' + logout + '</div>' +
      '</div><section class="sheet"><h1>' + t("Elige un streamer") + '</h1><p class="meta community-intro">' + (en ? 'This list shows the streamers whose communities you joined with !poke join.' : 'Aquí aparecen los streamers en los que te registraste con !poke join.') + '</p>' +
      (env.SC_TRAINER_DEV==='1'?welcome(communities?'choose':'pending',en):'')+
      (communities ? '<ul class="community-list" style="margin-top:16px">' + communities + '</ul>' :
        '<p class="empty">' + t("Aún no tienes comunidades sincronizadas. Usa !poke join en el chat de un streamer participante.") + '</p>') +
      '</section>')
  }
  applyWinter(selected.winter_until)
  const profileData = JSON.parse(selected.payload)
  const { displayName, balls, collection, metrics = {}, heldItems: ownedItems = [], rareCandies = 0, legendaryTrackers = 0, shinyDust = 0, vitamins = 0, training = {}, pokeDollars = 0, dnaBoosters = {}, log = [], dexAcquired = {}, shinyCaptures = {}, tmDisks = 0, tmFragments = 0, tmMoves = {}, abilityCapsules = 0, challengeTickets = 0, selectedAbilities = {}, materials = {}, expShare = false, megaBracelet: ownsMegaBracelet = false, luckyBall: luckyInventory } = profileData
  const teamUrl = '/?' + new URLSearchParams({ community: selected.community_id, tab: 'team' })
  if (editingTeam) {
    const result = (code,version) => request.headers.get('Accept') === 'application/json'
      ? Response.json({ result: code,version }, { status: code === 'saved' ? 200 : code==='conflict'?409:400, headers: { 'Cache-Control': 'no-store' } })
      : redirect(teamUrl + '&team=' + code, [])
    const form = await readPortalForm(request, 4096)
    if (!form) return new Response(null, { status: 413 })
    const slots = Array.from({ length: battleTeamSize }, (_, index) => ({ pokemon: form.get('pokemon' + index) ?? '',
      ...(form.has('behaviour' + index) && form.get('behaviour' + index) !== 'auto' ? { behaviour: form.get('behaviour' + index) } : {}),
      ...(form.has('item' + index) ? { heldItem: form.get('item' + index) } : {}) }))
    const trainer=env.SC_TRAINER_DEV==='1'?profileData.trainer:undefined
    if(env.SC_TRAINER_DEV==='1')for(const [i,slot] of slots.entries()){
      const value=form.get('form'+i)
      if(value===null||value==='')continue
      const id=dexByName.get(slot.pokemon.replace(/ ✦$/,''))
      const selected=slotOptions(trainer,id).find(o=>String(o.value)===value)
      if(!selected)return result('invalid')
      slot.form=selected.value
    }
    const team = slots.filter(slot => slot.pokemon)
    if (team.some(({pokemon}) => !dexByName.has(pokemon.replace(/ ✦$/, '')) ||
      !Object.hasOwn(collection, pokemon))) return result('invalid')
    if (slots.some(({ heldItem, pokemon }) => heldItem && (!Object.hasOwn(heldItems, heldItem) || !ownedItems.includes(heldItem) ||
      (Object.hasOwn(megaForms, heldItem) && megaForms[heldItem].id !== dexByName.get(pokemon.replace(/ ✦$/, '')))))) {
      return result('item')
    }
    const edited = slots.flatMap((slot, index) => slot.pokemon && form.has('movesEdited' + index) ? [{
      slot, selection: form.getAll('move' + index), ultimate: form.getAll('ultimate' + index)
    }] : [])
    const configured = team.filter(slot => slot.behaviour)
    if (configured.some(slot => !Object.hasOwn(battleBehaviours, slot.behaviour))) return result('behaviour')
    const roleData = edited.length || configured.length ? await readCommunityGameData(env.DB, selected.community_id) : undefined
    const validEdits = withBattleData(roleData, () => edited.every(({ slot, selection, ultimate }) => {
      const detail = creatureMoves(slot.pokemon, collection[slot.pokemon], 0, undefined, tmMoves,
        env.SC_TRAINER_DEV==='1'?slotVariant(trainer,dexByName.get(slot.pokemon.replace(/ ✦$/,'')),slot.form):undefined)
      if (!validMoveset(selection, detail.options) || ultimate.length > 1 ||
        (ultimate.length && !detail.ultimates.includes(ultimate[0]))) return false
      slot.loadout = { moves: selection, ultimate: ultimate[0], selectedAt: detail.rank }
      return true
    }))
    if (!validEdits) return result('moves')
    if (configured.length) {
      const loadouts = await Promise.all(configured.map(async ({ pokemon, loadout }) => {
        if (loadout) return loadout
        const row = await env.DB.prepare('SELECT moves FROM viewer_movesets WHERE community_id = ? AND viewer_id = ? AND species_key = ?')
          .bind(selected.community_id, selected.viewer_id, pokemon).first()
        return parseLoadout(row?.moves)
      }))
      const valid = withBattleData(roleData, () => configured.every(({ pokemon, behaviour, form:code }, index) => {
        const id = dexByName.get(pokemon.replace(/ ✦$/, ''))
        const [form, , baseTypes, final] = battleSpecies(id)
        const types=slotVariant(trainer,id,code)?.types??baseTypes
        const { moves: selectedMoves, selectedAt } = loadouts[index]
        return validBattleBehaviour(behaviour, equippedMoves(form, types, final, level(collection[pokemon]),
          selectedMoves, selectedAt, learnedTmMoves(id, tmMoves, moves)))
      }))
      if (!valid) return result('behaviour')
    }
    while (slots.length && !slots.at(-1).pokemon && !slots.at(-1).heldItem) slots.pop()
    const preset=env.SC_TRAINER_DEV==='1'?form.get('preset'):null
    if(preset!==null&&!presets.includes(preset))return result('invalid')
    const previous=env.SC_TRAINER_DEV==='1'?await env.DB.prepare('SELECT slots FROM viewer_battle_teams WHERE community_id = ? AND account_id = ?')
      .bind(selected.community_id,identity.account_id).first():null
    const book=teamBook(previous?JSON.parse(previous.slots):[])
    const activePreset=preset??book.active
    if(env.SC_TRAINER_DEV==='1'){
      const ids=form.has('medals')?form.getAll('medals').filter(x=>x!=='').map(Number):book[activePreset][0]?.medals??[]
      if(equippedMedals(ids,trainer?.badges??0).length!==ids.length)return result('invalid')
      if(ids.length){slots[0]??={pokemon:''};slots[0].medals=ids}
    }
    const serialized = JSON.stringify(env.SC_TRAINER_DEV==='1'?{...book,active:activePreset,[activePreset]:slots}:slots)
    const devTeam=env.SC_TRAINER_DEV==='1'
    if(devTeam&&form.has('teamVersion')&&previous?.slots!==serialized&&
       form.get('teamVersion')!==await teamVersion(previous?.slots))return result('conflict')
    // Check in the write itself. The app resolves the active preset when it drains the queue.
    const gymGuard=devTeam?" AND NOT EXISTS (SELECT 1 FROM account_identities i CROSS JOIN web_game_actions a ON a.viewer_id=i.viewer_id WHERE i.account_id=? AND i.detached_at IS NULL AND a.community_id=? AND a.result IS NULL AND a.created_at>? AND a.command LIKE '!tp1 % gym %') ":''
    const sessionAt = Date.now()
    const write = await env.DB.prepare('INSERT INTO viewer_battle_teams (community_id, account_id, slots) SELECT ?, ?, ? ' +
      'WHERE EXISTS (SELECT 1 FROM web_sessions s JOIN account_identities i ON i.viewer_id = s.viewer_id ' +
      'WHERE s.id IN (?, ?) AND s.expires_at > ? AND i.account_id = ? AND i.detached_at IS NULL) ' +
      gymGuard+(devTeam?rosterGuard:'')+'ON CONFLICT (community_id, account_id) DO UPDATE SET slots = excluded.slots WHERE viewer_battle_teams.slots <> excluded.slots'+(env.SC_TRAINER_DEV==='1'?' AND viewer_battle_teams.slots = ?':''))
      .bind(selected.community_id, identity.account_id, serialized, session, key, sessionAt, identity.account_id,...(env.SC_TRAINER_DEV==='1'?[identity.account_id,selected.community_id,sessionAt-actionPendingMs,selected.community_id,sessionAt,identity.account_id,previous?.slots??'']:[])).run()
    if (!write.meta.changes) {
      const unchanged = await env.DB.prepare('SELECT 1 FROM viewer_battle_teams t WHERE t.community_id = ? AND t.account_id = ? AND t.slots = ? ' +
        'AND EXISTS (SELECT 1 FROM web_sessions s JOIN account_identities i ON i.viewer_id = s.viewer_id ' +
        'WHERE s.id IN (?, ?) AND s.expires_at > ? AND i.account_id = t.account_id AND i.detached_at IS NULL)')
        .bind(selected.community_id, identity.account_id, serialized, session, key, sessionAt).first()
      if (!unchanged) return devTeam?result('conflict'):new Response(null, { status: 409 })
    }
    return result('saved',devTeam?await teamVersion(serialized):undefined)
  }
  const requestedTab = url.searchParams.get('tab')
  const deviceReady=checkDevice&&!!selected?.seen_at&&await deviceAvailable(env.ENCOUNTER_EVENTS,communityId,selected,20_000)
  const syncInfo=()=>{
    const stamp=Number(selected.updated_at)
    const when=stamp?new Intl.DateTimeFormat(en?'en-GB':'es-PE',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Lima'}).format(stamp):'—'
    return '<p class="meta profile-sync">'+(en?'Last profile sync':'Última sincronización del perfil')+' · '+when+' (Lima)'+(!profileData.trainer?(en?' · Waiting for the streamer to open the updated app.':' · Pendiente de que el streamer abra la app actualizada.'):'')+'</p>'
  }
  if(gymView){
    const gym=gymPage(communityId,selected.gym_slots?JSON.parse(selected.gym_slots):[],en,escape,profileData,selected.viewer_id,url.searchParams.get('league'),deviceReady)
    if(request.headers.get('X-Gym-Panel')==='1')return Response.json({gym},{headers:{'Cache-Control':'private, no-store'}})
    return page(communityHeader(language,identity.login||displayName,selected.community_name??communityId)+
      communityTabs(communityId,language,'gyms',url.searchParams.get('region')??'kanto',true)+
      gym)
  }
  if(request.method==='GET' && requestedTab==='ranking' && env.SC_TRAINER_DEV==='1'){
    return page(communityHeader(language,identity.login || displayName,selected.community_name ?? communityId)+
      communityTabs(communityId,language,'ranking',url.searchParams.get('region')??'kanto',true)+
      syncInfo()+await leaderboard(env.DB,communityId,selected.viewer_id,url.searchParams.get('p'),en,escape,url.searchParams.get('metric')))
  }
  if (request.method === 'GET' && ['ornaments','wardrobe'].includes(requestedTab) && env.SC_TRAINER_DEV === '1') {
    const wardrobe=requestedTab==='wardrobe'
    const id = url.searchParams.get('receipt')
    const receipt = !id ? null : ['offline','pending','cooldown','tpChanged'].includes(id) ?
      {result:id} : await webGameStatus(env.DB,identity.account_id,communityId,id)
    const platform=selected.viewer_id.startsWith('kick:')?'kick':selected.viewer_id.startsWith('tiktok-chat:')?'tiktok':'twitch'
    const content=ornamentPage({...profileData,platform,deviceReady,pokemonOption},communityId,en,escape,receipt,wardrobe)
    if(request.headers.get('X-Ornament-Fragment')==='1')
      return new Response(content,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store'}})
    return page(communityHeader(language,identity.login || displayName,selected.community_name ?? communityId) +
      communityTabs(communityId,language,wardrobe?'inventory':'shop',url.searchParams.get('region') ?? 'kanto',true,requestedTab) +
      content)
  }
  if(request.method==='GET'&&requestedTab==='medals'&&env.SC_TRAINER_DEV==='1'){
    return page(communityHeader(language,identity.login||displayName,selected.community_name??selected.community_id)+
      communityTabs(selected.community_id,language,'medals','kanto',true)+medalPage(profileData.trainer,en))
  }
  if (request.method === 'GET' && (requestedTab === 'achievements' || (['goals','overview'].includes(requestedTab) && env.SC_TRAINER_DEV==='1'))) {
    const region = url.searchParams.get('region') ?? 'kanto'
    return page(communityHeader(language, identity.login || displayName, selected.community_name ?? selected.community_id) +
      communityTabs(selected.community_id,language,requestedTab==='goals'?'goals':'achievements',region,env.SC_TRAINER_DEV==='1') +
      '<span hidden data-progress-community="' + escape(selected.community_id) + '"></span>' +
      syncInfo()+trainerPage(profileData,en,escape,selected.community_id,requestedTab==='goals',selected.viewer_id,env.SC_TRAINER_DEV==='1',pokemonOption))
  }
  const tab = ['inventory', 'overview', 'shop', 'team', 'craft'].includes(requestedTab) ? requestedTab : 'dex'
  const speciesKey = url.searchParams.get('pokemon')
  if (request.method === 'GET' && url.searchParams.has('roles')) {
    const id = speciesKey && dexByName.get(speciesKey.replace(/ ✦$/, ''))
    if (!id || !selected.viewer_id || !Object.hasOwn(collection, speciesKey)) return new Response(null, { status: 404 })
    const [rules, saved] = await Promise.all([
      readCommunityGameData(env.DB, selected.community_id),
      env.DB.prepare('SELECT moves FROM viewer_movesets WHERE community_id = ? AND viewer_id = ? AND species_key = ?')
        .bind(selected.community_id, selected.viewer_id, speciesKey).first()
    ])
    const choices = parseLoadout(saved?.moves)
    const roles = withBattleData(rules, () => {
      const [form, , baseTypes, final] = battleSpecies(id)
      const types=env.SC_TRAINER_DEV==='1'?slotVariant(profileData.trainer,id,
        url.searchParams.has('form')?Number(url.searchParams.get('form')):undefined)?.types??baseTypes:baseTypes
      const kit = equippedMoves(form, types, final, level(collection[speciesKey]), choices.moves, choices.selectedAt, learnedTmMoves(id, tmMoves, moves))
      return Object.keys(battleBehaviours).filter(role => validBattleBehaviour(role, kit))
    })
    return Response.json({ roles }, { headers: { 'Cache-Control': 'no-store' } })
  }
  const dexView = request.method === 'GET' && tab === 'dex' && !speciesKey
  const [online, abilityRoster, gameData, dexHistory] = await Promise.all([
    buying || tab === 'shop' || tab === 'craft' || !editing && speciesKey
      ? env.DB.prepare('SELECT seen_at, prices, supports_dna, supports_quantity, event_presence FROM shop_online WHERE community_id = ?')
        .bind(selected.community_id).first() : null,
    request.method === 'GET' && (speciesKey || dexView) ? readAbilityRoster(env.DB, selected.community_id) : undefined,
    speciesKey || dexView || tab === 'shop' ? readCommunityGameData(env.DB, selected.community_id) : undefined,
    dexView && selected.viewer_id && Object.keys(collection).length ? env.DB.batch([
      env.DB.prepare('SELECT species_id, seen_at FROM dex_seen WHERE account_id = ? AND community_id = ?').bind(identity.account_id, selected.community_id),
      env.DB.prepare("SELECT CAST(json_extract(h.value, '$.id') AS INTEGER) AS dex, MAX(o.created_at) AS acquired " +
        "FROM account_identities i CROSS JOIN shop_orders o ON o.viewer_id = i.viewer_id " +
        "CROSS JOIN json_each(CASE json_type(o.hatch) WHEN 'array' THEN o.hatch ELSE json_array(json(o.hatch)) END) h " +
        "WHERE o.community_id = ? AND i.account_id = ? AND i.detached_at IS NULL AND o.result = 'purchased' " +
        "AND o.hatch IS NOT NULL AND json_extract(h.value, '$.duplicate') = 0 GROUP BY dex").bind(selected.community_id, identity.account_id)
    ]) : undefined
  ])
  const published = online?.prices ? JSON.parse(online.prices) : null
  const shopOpen = await deviceAvailable(env.ENCOUNTER_EVENTS, selected.community_id, online, 70_000)
  const shopUsesLocalBalance = Boolean(online?.event_presence)
  const insufficientPublishedBalance = price => !shopUsesLocalBalance && pokeDollars < price
  const walletText = (en ? 'Current balance: ' : 'Saldo actual: ') + '$' + pokeDollars
  const offlineText = en ? 'Purchases are available when the streamer’s app is connected and the game is running.' :
    'Puedes comprar cuando la app del streamer esté conectada y el juego activo.'
  const fundsText = (en ? 'Not enough Pokédollars. ' : 'No tienes suficientes Pokédólares. ') + walletText
  const upgradeText = en ? 'The streamer’s app does not support DNA Booster purchases yet.' :
    'La app del streamer aún no admite compras de DNA Booster.'
  const reasons = { offline: offlineText, funds: fundsText, upgrade: upgradeText,
    master: en ? 'The streamer’s app must be updated to sell Master Balls.' : 'La app del streamer debe actualizarse para vender Master Balls.',
    feature: en ? 'The streamer’s app must be updated for this item.' : 'La app del streamer debe actualizarse para vender este objeto.',
    quantity: en ? 'The streamer’s app does not support buying multiple items yet.' : 'La app del streamer aún no permite comprar varias unidades.' }
  const reason = url.searchParams.get('reason')
  const purchaseWarning = Object.hasOwn(reasons, reason ?? '') ? reasons[reason] : url.searchParams.has('retry') ?
    (en ? 'A purchase is pending or you have reached the purchase limit. Wait a moment and try again.' : 'Hay una compra pendiente o alcanzaste el límite. Espera un momento y vuelve a intentar.') : ''
  if (buying) {
    const item = url.searchParams.get('item')
    const orderId = url.searchParams.get('order')
    const craft = Object.hasOwn(megaRecipes, item ?? '')
    if (item === 'tm-disk' || shopItems[item]?.priceOnly && item !== 'lucky-ball') return new Response(null, { status: 400 })
    if ((!craft && !Object.hasOwn(shopItems, item ?? '')) || !/^[a-f0-9-]{36}$/.test(orderId ?? '')) return new Response(null, { status: 400 })
    const product = craft ? { price: 0 } : shopItems[item]
    const form = request.headers.get('Content-Type')?.startsWith('application/x-www-form-urlencoded')
      ? await readPortalForm(request, 1024) : undefined
    if (form === null) return new Response(null, { status: 413 })
    const quantity = Number(form?.get('quantity') ?? 1)
    if (!validShopQuantity(product, quantity)) return new Response(null, { status: 400 })
    const lucky = item === 'lucky-ball'
    const eggType = lucky ? url.searchParams.get('egg') : null
    if (eggType !== null && (!['normal', 'legendary'].includes(eggType) ||
        eggType === 'legendary' && quantity !== 1)) return new Response(null, { status: 400 })
    const target = product.dna ? url.searchParams.get('pokemon') : eggType
    if (product.dna && (!Object.hasOwn(collection, target ?? '') || sharedDna(dnaBoosters, target) + quantity > maxDnaBoosters)) {
      return new Response(null, { status: 409 })
    }
    const destination = craft ? { tab: 'craft', section: 'keystones' } :
      lucky ? { tab: 'shop', section: 'lucky' } : target ? { pokemon: target } : { tab: 'shop', ...(product.held || product.section ? { section: product.section ?? 'held' } : {}) }
    const purchaseResponse = query => {
      const location = '/?' + new URLSearchParams({ community: selected.community_id, ...destination, ...query })
      return request.headers.get('Accept') === 'application/json'
        ? Response.json({ location }, { headers: { 'Cache-Control': 'private, no-store' } }) : redirect(location, [])
    }
    const existingOrder = env.DB.prepare('SELECT item FROM shop_orders WHERE id = ? AND community_id = ? AND viewer_id = ?')
      .bind(orderId, selected.community_id, selected.viewer_id)
    if ((await existingOrder.first())?.item === item) return purchaseResponse({ purchase: orderId })
    const blocked = !shopOpen ? 'offline' : product.dna && !(online?.supports_dna >= 3) ? 'upgrade' : null
    const returnBlocked = reason => redirect('/?' + new URLSearchParams({ community: selected.community_id, ...destination, reason }), [])
    const quantitySupport = lucky ? 3 : quantity === 1 ? 0 : product.quantities ? 2 : stackableKeyItems.includes(item) ? 3 : 1
    if (blocked || (online?.supports_quantity ?? 0) < quantitySupport) return returnBlocked(blocked ?? 'quantity')
    if ((craft || product.material || item === megaBracelet) && !Object.hasOwn(published ?? {}, megaBracelet)) return returnBlocked('feature')
    if (craft && !canCraftMega(item, materials, ownedItems) || item === 'exp-share' && expShare || item === megaBracelet && ownsMegaBracelet) return new Response(null, { status: 409 })
    if (item === 'master-ball' && !Object.hasOwn(published ?? {}, item)) return returnBlocked('master')
    if ((arenaShopItems.includes(item) || featuredShopItems.includes(item)) && !Object.hasOwn(published ?? {}, item)) return returnBlocked('feature')
    const price = published?.[item] ?? product.price
    if (lucky && !published?.luckyBallSkin) return returnBlocked('feature')
    const quote = url.searchParams.get('price')
    if ((!published && quote === null) || quote === String(price)) {
      if (!Number.isSafeInteger(price * quantity) || (!eggType && insufficientPublishedBalance(price * quantity))) return returnBlocked('funds')
      if (product.held && ownedItems.includes(item)) return new Response(null, { status: 409 })
    } else return redirect('/?' + new URLSearchParams({ community: selected.community_id, ...destination, repriced: '1' }), [])
    const now = Date.now()
    const [, queued] = await env.DB.batch([expireShopOrders(env.DB, selected.community_id, now, undefined, identity.account_id, env.SC_BATCH_DISPATCH === '1'), env.DB.prepare('INSERT OR IGNORE INTO shop_orders (id, community_id, viewer_id, item, created_at, price, species_key, quantity) ' +
      'SELECT ?, ?, ?, ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM shop_online WHERE community_id = ? AND (event_presence = 1 OR seen_at > ?) AND prices IS ? AND (? IS NULL OR supports_dna >= 3) AND supports_quantity >= ?) ' +
      'AND EXISTS (SELECT 1 FROM account_identities WHERE viewer_id = ? AND account_id = ? AND detached_at IS NULL) AND EXISTS (SELECT 1 FROM web_sessions WHERE id IN (?, ?) AND expires_at > ?) ' +
      'AND NOT EXISTS (SELECT 1 FROM account_identities i CROSS JOIN shop_orders o ON i.viewer_id = o.viewer_id WHERE o.community_id = ? AND i.account_id = ? AND i.detached_at IS NULL AND o.result IS NULL) ' +
      'AND (SELECT COUNT(*) FROM account_identities i CROSS JOIN shop_orders o ON i.viewer_id = o.viewer_id WHERE o.community_id = ? AND i.account_id = ? AND i.detached_at IS NULL AND o.created_at > ?) < 8 ' +
      "AND NOT EXISTS (SELECT 1 FROM account_identities i CROSS JOIN shop_orders o ON i.viewer_id = o.viewer_id WHERE o.community_id = ? AND i.account_id = ? AND i.detached_at IS NULL AND o.item = ? AND o.price IS ? AND o.species_key IS ? AND o.quantity = ? AND o.result = 'purchased' AND o.created_at > ?)")
      .bind(orderId, selected.community_id, selected.viewer_id, item, now, published ? price : null, target, quantity,
        selected.community_id, now - 70_000, online?.prices ?? null, target, quantitySupport, selected.viewer_id, identity.account_id, session, key, now, selected.community_id, identity.account_id, selected.community_id, identity.account_id, now - 30_000,
        selected.community_id, identity.account_id, item, published ? price : null, target, quantity, now - 3000)])
    if (queued.meta.changes) notifyDevice(selected.community_id)
    const accepted = queued.meta.changes || (await existingOrder.first())?.item === item
    return purchaseResponse(accepted ? { purchase: orderId } : { retry: '1' })
  }
  const availableItems = [...new Set(ownedItems)].filter(item => Object.hasOwn(heldItems, item))
  const itemName = item => escape(heldItems[item][Number(language === 'en')])
  const regionQuery = url.searchParams.get('region')
  const locationParams = { community: selected.community_id, ...(regionQuery ? { region: regionQuery } : {}) }
  const dna = speciesKey ? sharedDna(dnaBoosters, speciesKey) : 0
  const speciesId = speciesKey && dexByName.get(speciesKey.replace(/ ✦$/, ''))
  const trainerData=env.SC_TRAINER_DEV==='1'?profileData.trainer:undefined
  const secret=hiddenSpecies.find(s=>s.name===speciesKey?.replace(/ ✦$/,''))
  const teamCode=env.SC_TRAINER_DEV==='1'&&url.searchParams.get('from')==='team'&&url.searchParams.has('form')?Number(url.searchParams.get('form')):undefined
  const variant=secret??slotVariant(trainerData,speciesId,teamCode)
  const formField=env.SC_TRAINER_DEV==='1'&&variants[speciesId]?'<input type="hidden" name="variant" value="'+(variant?.code??0)+'">':''
  const learned = speciesId ? normalizeTraining(training[variant?.training??trainingKey(speciesId)], variant?.training?0:dna, speciesId) : null
  const supportsVitamins = Object.hasOwn(published ?? {}, 'vitamin-complex')
  const detail = speciesKey && Object.hasOwn(collection, speciesKey) ? withBattleData(gameData, () =>
    creatureMoves(speciesKey, collection[speciesKey], variant?.training?0:dna, supportsVitamins ? learned?.stats : undefined, tmMoves,variant)) : null
  if (editing) {
    if (!detail || !selected.viewer_id) return new Response(null, { status: 404 })
    const fields = await readPortalForm(request, 700)
    if (!fields) return new Response(null, { status: 413 })
    const selection = fields.getAll('move')
    const equipped = fields.getAll('ultimate')
    if (!validMoveset(selection, detail.options) ||
        equipped.length > 1 || (equipped.length && !detail.ultimates.includes(equipped[0]))) {
      return page('<p>' + (language === 'en' ? 'Choose up to four unlocked moves and one available ultimate.' :
        'Elige hasta cuatro ataques aprendidos y una ulti disponible.') +
        ' <a href="/?' + escape(new URLSearchParams({ ...locationParams, pokemon: speciesKey })) + '">' + t('Volver') + '</a></p>', 400)
    }
    const write = await env.DB.prepare('INSERT INTO viewer_movesets (community_id, viewer_id, species_key, moves) SELECT ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM account_identities WHERE viewer_id = ? AND account_id = ? AND detached_at IS NULL) AND EXISTS (SELECT 1 FROM web_sessions WHERE id IN (?, ?) AND expires_at > ?) ' +
      (env.SC_TRAINER_DEV==='1'?rosterGuard:'')+'ON CONFLICT (community_id, viewer_id, species_key) DO UPDATE SET moves = excluded.moves')
      .bind(selected.community_id, selected.viewer_id, speciesKey,
        JSON.stringify({ moves: selection, ultimate: equipped[0], selectedAt: detail.rank }), selected.viewer_id, identity.account_id, session, key, Date.now(),
        ...(env.SC_TRAINER_DEV==='1'?[selected.community_id,Date.now(),identity.account_id]:[])).run()
    if (!write.meta.changes && env.SC_TRAINER_DEV==='1')return page('<p>'+(language==='en'?'Moves not saved. Retry after the battle.':'Movimientos sin guardar. Reintenta al terminar el combate.')+'</p>',409)
    if (!write.meta.changes) return new Response(null, { status: 409 })
    if (request.headers.get('Accept') === 'application/json') {
      return new Response(null, { status: 204, headers: { 'Cache-Control': 'private, no-store' } })
    }
    return redirect('/?' + new URLSearchParams({ ...locationParams, ...(url.searchParams.get('from') === 'team'
      ? { tab: 'team', movesSaved: '1' } : { pokemon: speciesKey, saved: '1' }) }), [])
  }
  if (detail) {
    const en = language === 'en'
    const dnaPrice = published?.['dna-booster'] ?? shopItems['dna-booster'].price
    const dnaAction = '/shop/buy?' + new URLSearchParams({ community: selected.community_id, pokemon: speciesKey,
      item: 'dna-booster', price: dnaPrice, order: crypto.randomUUID() })
    const purchase = url.searchParams.get('purchase')
    const dnaOrder = /^[a-f0-9-]{36}$/.test(purchase ?? '') ? await env.DB.prepare(
      "SELECT result FROM shop_orders WHERE id = ? AND community_id = ? AND viewer_id = ? AND item = 'dna-booster'"
    ).bind(purchase, selected.community_id, selected.viewer_id).first() : null
    const dnaBlocked = !shopOpen ? offlineText : !(online?.supports_dna >= 3) ? upgradeText : insufficientPublishedBalance(dnaPrice) ? fundsText : ''
    const dnaMessage = purchaseWarning || (url.searchParams.has('repriced') ? (en ? 'The price changed.' : 'El precio cambió.') :
      url.searchParams.has('retry') ? (en ? 'Purchase unavailable. Check for a pending order.' : 'Compra no disponible. Revisa si hay un pedido pendiente.') :
      dnaOrder ? (dnaOrder.result === 'battleLocked' ? botCopy[language].battleLocked : dnaOrder.result === 'purchased' ? (en ? 'Purchase complete.' : 'Compra realizada.') :
        dnaOrder.result === 'funds' ? fundsText : dnaOrder.result === 'repriced' ? (en ? 'The price changed.' : 'El precio cambió.') : dnaOrder.result ? (en ? 'Purchase could not be completed.' : 'No se pudo completar la compra.') :
          (en ? 'Order sent. Waiting for the streamer’s app to confirm…' : 'Pedido enviado. Esperando confirmación de la app del streamer…')) : '')
    const dnaQuantity = quantityField(en, dnaPrice, Math.min(online?.supports_quantity ? maxDnaBoosters - dna : 1, (shopUsesLocalBalance ? maxDnaBoosters : Math.floor(pokeDollars / dnaPrice))))
    const dnaSection = '<div class="held-frame"><strong>DNA Booster <span data-shop-dna-count>' + (dna >= maxDnaBoosters ? 'MAX' : dna + '/' + maxDnaBoosters) + '</span></strong>' +
      '<span>' + (en ? 'Shared across this evolution line' : 'Compartido en esta línea evolutiva') + '</span>' +
      helpHint(en ? 'About DNA Booster' : 'Sobre DNA Booster', en ?
        'Boosts the battle stats of the whole evolution line, including shiny Pokémon. Max 10.' :
        'Mejora las estadísticas de toda la línea evolutiva, incluidas las variantes shiny. Máximo 10.') +
      '<span>' + (en ? 'Current balance: ' : 'Saldo actual: ') + '<strong data-shop-wallet="' + escape(pokeDollars) + '"' + (shopUsesLocalBalance ? ' data-shop-local-balance' : '') + '>$' + escape(pokeDollars) + '</strong></span>' + submittingPurchase(en) +
      (dnaMessage || dnaBlocked ? '<span role="status" data-order-receipt' + (dnaOrder && !dnaOrder.result ? pendingPurchase(en) : '') + '>' + escape(dnaMessage || dnaBlocked) + '</span>' : '') +
      (dna < maxDnaBoosters ? '<form method="post" data-shop-buy data-shop-product="dna-booster" data-shop-price="' + dnaPrice + '" action="' + escape(dnaAction) + '">' + dnaQuantity +
        '<button data-buy="' + (en ? 'Buy · $' : 'Comprar · $') + dnaPrice + '"' +
        (dnaBlocked || (dnaOrder && !dnaOrder.result) ? ' disabled' : '') + '>' +
        (en ? 'Buy · $' : 'Comprar · $') + dnaPrice + '</button></form>' : '') + '</div>'
    const saved = await env.DB.prepare('SELECT moves FROM viewer_movesets WHERE community_id = ? AND viewer_id = ? AND species_key = ?')
      .bind(selected.community_id, selected.viewer_id, speciesKey).first()
    const choices = parseLoadout(saved?.moves)
    const active = withBattleData(gameData, () => equippedMoves(detail.form, detail.types, detail.final, detail.rank, choices.moves, choices.selectedAt, detail.learned))
    const ultimate = detail.ultimates.includes(choices.ultimate) ? choices.ultimate : detail.ultimates[0]
    const descriptions = {
      1: en ? 'The bulb on its back stores energy as it grows.' : 'El bulbo de su lomo acumula energía a medida que crece.',
      19: en ? 'An agile rodent with incisors that never stop growing.' : 'Un roedor ágil con incisivos que nunca dejan de crecer.',
      123: en ? 'Its forearms end in blades that slice through tall grass.' : 'Sus antebrazos terminan en cuchillas capaces de cortar hierba alta.'
    }
    const description = descriptions[detail.id]
    const role = withBattleData(gameData, () => recommendedBattleRole(detail.form, tmOptions(detail.id, gameData?.tmlearn)))
    const recommendation = { ranged: ['🏹', 'DPS a distancia', 'Ranged DPS'], melee: ['⚔', 'DPS cuerpo a cuerpo', 'Melee DPS'],
      support: ['✚', 'Apoyo', 'Support'], bulky: ['🛡', 'Tanque', 'Tank'], control: ['◈', 'Control', 'Control'] }[role]
    let trainingSection = ''
    if (supportsVitamins) {
      const free = learned.points - Object.values(learned.stats).reduce((a,b)=>a+b,0)
      const platform = selected.viewer_id.startsWith('tiktok-chat:') ? 'tiktok' : selected.viewer_id.startsWith('kick:') ? 'kick' : 'twitch'
      const trainingAction = '/live/action?' + new URLSearchParams({community:selected.community_id,platform})
      const trainingId = url.searchParams.get('training')
      const row = trainingId && await webGameStatus(env.DB, identity.account_id, selected.community_id, trainingId)
      const pending = Boolean(row && !row.result && row.created_at > Date.now() - 15000)
      const form = (operation, label, disabled, stat = '') => '<form method="post" action="' + escape(trainingAction) + '">' +
        '<input type="hidden" name="id" value="' + crypto.randomUUID() + '"><input type="hidden" name="action" value="train">' + formField +
        '<input type="hidden" name="pokemon" value="' + escape(speciesKey) + '"><input type="hidden" name="operation" value="' + operation +
        '">' + (stat ? '<input type="hidden" name="stat" value="' + stat + '">' : '') +
        '<button' + (disabled || pending ? ' disabled' : '') + ' aria-label="' + escape(operation === 'plus' || operation === 'minus' ? label + ' ' + stat : label) + '">' + label + '</button></form>'
      const message = pending ? (en ? 'Applying…' : 'Aplicando…') : row?.result ? botCopy[language][row.result] :
        trainingId ? webGameState(null, { result: row ? 'expired' : trainingId }, language).message : ''
      const receiptUrl = '/live/status?' + new URLSearchParams({community:selected.community_id,platform,game:trainingId ?? ''})
      const stats = trainingRules.stats.filter(stat => stat !== 'supportPower' || online?.supports_dna >= 5).map((stat, index) => ({
        label: [en ? 'HP' : 'PS','ATK','DEF','SPA','SPD','SPE',en ? 'Support' : 'Apoyo'][index], key: stat, value: learned.stats[stat] ?? 0
      }))
      const batch = online?.supports_dna >= 4
      const maxVitamins = Math.min(vitamins, trainingRules.maxPoints - learned.points)
      const batchForm = (operation) => '<form method="post" action="' + escape(trainingAction) + '">' +
        '<input type="hidden" name="id" value="' + crypto.randomUUID() + '"><input type="hidden" name="action" value="train">' + formField +
        '<input type="hidden" name="pokemon" value="' + escape(speciesKey) + '"><input type="hidden" name="operation" value="' + operation + '">'
      const quantity = batchForm('apply') + '<fieldset class="training-actions"' + (pending || !maxVitamins ? ' disabled' : '') +
        '><label>' + (en ? 'Vitamins' : 'Vitaminas') + ' × <input type="number" inputmode="numeric" name="quantity" min="1" max="' +
        Math.max(1, maxVitamins) + '" value="1" required></label><button data-vitamin-apply' + (pending || !maxVitamins ? ' disabled' : '') + '>' +
        (en ? 'Use vitamins' : 'Usar vitaminas') + '</button></fieldset></form>'
      const editor = batchForm('save').replace('<form ', '<form data-training-editor data-points="' + learned.points + '" data-cap="' +
        trainingRules.maxPerStat + '" data-max="' + trainingRules.maxPoints + '" ') + '<input type="hidden" name="allocation" value="' + stats.map(stat => stat.value).join(',') +
        '"><fieldset' + (pending ? ' disabled' : '') + '><ul>' + stats.map(stat =>
          '<li data-training-stat><div><strong>' + stat.label + '</strong> <output>' + stat.value + '/' + trainingRules.maxPerStat +
          '</output></div><div class="training-actions"><button type="button" data-step="1" aria-label="+ ' + stat.label +
          '" disabled>+</button><button type="button" data-step="-1" aria-label="− ' + stat.label + '" disabled>−</button></div></li>').join('') +
        '</ul><div class="training-actions"><button type="submit" name="save" disabled>' + (en ? 'Save' : 'Guardar') +
        '</button><button type="button" data-reset-training>' + (en ? 'Reset free' : 'Restablecer gratis') + '</button></div></fieldset></form>'
      const legacy = '<div class="training-actions">' + form('apply', en ? 'Use vitamin' : 'Usar vitamina', !maxVitamins) +
        form('reset', en ? 'Reset free' : 'Reiniciar gratis', free === learned.points) + '</div><ul>' +
        stats.map(stat => '<li><div><strong>' + stat.label + '</strong> ' + stat.value + '/' + trainingRules.maxPerStat + '</div><div class="training-actions">' +
          form('plus','+',!free || stat.value >= trainingRules.maxPerStat,stat.key) + form('minus','−',!stat.value,stat.key) + '</div></li>').join('') + '</ul>'
      trainingSection = '<section class="training"><h2>' + (en ? 'Training points' : 'Puntos de entrenamiento') + '</h2><p aria-live="polite">' +
        (en ? 'Available ' : 'Disponibles ') + '<span data-training-available>' + free + '</span> · <span data-training-total>' + learned.points + '</span>/' + trainingRules.maxPoints + ' · ' +
        (en ? 'Vitamin Complexes ' : 'Complejos de Vitaminas ') + '<span data-vitamin-count>' + vitamins + '</span></p>' +
        (online?.supports_dna >= 5 ? '<p class="meta">' + (en ? 'Each point in Support adds 1 point to the Support stat.' :
          'Cada punto asignado a Apoyo sube 1 punto ese stat.') + '</p>' : '') +
        '<p role="status" data-training-feedback data-waiting="' + (en ? 'Applying…' : 'Aplicando…') +
        '" data-failed="' + (en ? 'Could not confirm the change. Reload to check training.' : 'No se pudo confirmar el cambio. Recarga para revisar el entrenamiento.') +
        '"' + (pending ? ' data-training-receipt="' + escape(receiptUrl) + '"' : '') + '>' + escape(message) + '</p>' +
        (batch ? quantity + editor : legacy) + '</section>' + (batch || pending ? '<script src="/assets/training.js?v=4" defer></script>' : '')
    }
    const stats = [['PS', 'HP', 'maxHp'], ['ATK', 'ATK', 'attack'], ['SPA', 'SPA', 'specialAttack'],
      ['DEF', 'DEF', 'defense'], ['SPD', 'SPD', 'specialDefense'], ['SPE', 'SPE', 'speed'], ['Apoyo', 'Support', 'supportPower']]
    const returnToDex = '/?' + new URLSearchParams(locationParams)
    const suffix = speciesKey.endsWith(' ✦') ? ' ✦' : ''
    const members = familyLinks(detail.id)
    const familyNav = members.length > 1 ? '<nav class="family-forms" aria-label="' + (en ? 'Evolution family' : 'Línea evolutiva') + '">' +
      members.map(([id]) => {
        const key = speciesName(id) + suffix
        const formName = escape(speciesName(id))
        if (!Object.hasOwn(collection, key)) return '<span class="family-form locked" title="' + (en ? 'Locked' : 'Sin desbloquear') + '">' + formName + '</span>'
        const url = '/?' + new URLSearchParams({ ...locationParams, pokemon: key })
        return '<a class="family-form" href="' + escape(url) + '"' + (key === speciesKey ? ' aria-current="page"' : '') + '>' + formName + '</a>'
      }).join('') + '</nav><p class="meta">' + (en ? 'Shared family level · Lv. ' : 'Nivel compartido de la línea · Nv. ') + detail.rank +
      (suffix ? ' ✦' : '') + '</p>' : ''
    const action = '/moveset?' + new URLSearchParams({ ...locationParams, pokemon: speciesKey })
    const tmPlatform = selected.viewer_id.startsWith('tiktok-chat:') ? 'tiktok' : selected.viewer_id.startsWith('kick:') ? 'kick' : 'twitch'
    const tmAction = '/live/action?' + new URLSearchParams({community:selected.community_id, platform:tmPlatform})
    const tmReceipt = url.searchParams.get('tm')
    const tmRow = tmReceipt && await webGameStatus(env.DB, identity.account_id, selected.community_id, tmReceipt)
    const tmState = webGameState(null, tmRow || (tmReceipt ? { result: /^[a-f0-9-]{36}$/.test(tmReceipt) ? 'expired' : tmReceipt } : null), language)
    const tmStatus = '/live/status?' + new URLSearchParams({community:selected.community_id, platform:tmPlatform, game:tmReceipt ?? ''})
    const teamEditor = url.searchParams.get('from') === 'team'
    const tmForms = []
    const movePrice = published?.['move-unlock']
    const tmSupported = movePrice !== undefined || Object.hasOwn(published ?? {}, 'tm-disk')
    const tmBalance = '<p class="tm-balance meta" data-tm-balance>' +
      (en ? 'TM Disks' : 'Discos TM') + ' · ' + tmDisks + ' | ' +
      (en ? 'Ancestral fragments' : 'Fragmentos ancestrales') + ' · ' + tmFragments + '</p>'
    const tabs = { all: en ? 'All' : 'Todos', melee: en ? 'Melee' : 'Cuerpo a cuerpo', ranged: en ? 'Long range' : 'Larga distancia',
      support: en ? 'Support' : 'Apoyo', buff: 'Buff', debuff: 'Debuff', status: en ? 'Status' : 'Estado', area: en ? 'Area' : 'Área' }
    const tile = (key, markup) => {
      const move = moves[key], range = attackRangeClass(move), tags = move.tags ?? []
      const category = [range === 'melee' && 'melee', ['medium', 'long'].includes(range) && 'ranged',
        ...['support', 'buff', 'debuff'].filter(tag => tags.includes(tag)),
        (move.effect || move.tactical || moveDamageClass(move) === 'status') && 'status',
        ['area', 'pierce'].includes(move.kind) && 'area'].filter(Boolean)
      return '<article class="move-tile" data-move-tags="' + category.join(' ') + '" data-move-power="' + moves[key].power * (moves[key].count ?? 1) + '" data-move-cooldown="' + moveCooldown(moves[key]) + '">' + markup + '</article>'
    }
    const moveCards = withBattleData(gameData, () => {
      const natural = [...detail.unlockedAt].filter(([, rank]) => !teamEditor || rank <= detail.rank).map(([key, rank]) => tile(key, moveCard(key, active.includes(key), en, rank > detail.rank ? rank : 0)))
      if (teamEditor) return natural.join('')
      const locked = Object.entries(tmOptions(detail.id, gameData?.tmlearn)).flatMap(([kind, keys]) =>
        keys.filter(key => !detail.unlockedAt.has(key)).map(key => {
          const ancestral = kind === 'ancestral'
          const cost = ancestral ? tmFragments >= ancestralFragmentCost : tmDisks > 0 || movePrice !== undefined && pokeDollars >= movePrice
          const disabled = !cost || tmState.pending || !shopOpen || !tmSupported
          const missing = ancestralFragmentCost - tmFragments
          const reason = !cost ? (ancestral ?
            (en ? 'Missing fragments · ' : 'Fragmentos que faltan · ') + missing :
            (movePrice !== undefined ? fundsText : (en ? 'You have no TM Disks.' : 'No tienes discos TM.'))) :
            tmState.pending ? (en ? 'Another TM is being processed.' : 'Hay otra TM en proceso.') :
            !shopOpen || !tmSupported ?
              (en ? 'Streamer app unavailable for TM unlocks.' : 'La app del streamer no está disponible para desbloquear TM.') : ''
          const material = ancestral ? ancestralFragmentCost + (en ? ' ancestral fragments' : ' fragmentos ancestrales') : tmDisks > 0 || movePrice === undefined ? (en ? '1 TM Disk' : '1 Disco TM') : '$' + new Intl.NumberFormat(language).format(movePrice)
          const receipt = crypto.randomUUID(), id = 'learn-' + receipt
          tmForms.push('<form id="' + id + '" method="post" action="' + escape(tmAction) + '">' +
            '<input type="hidden" name="id" value="' + receipt + '"><input type="hidden" name="action" value="learnTm">' +
            '<input type="hidden" name="pokemon" value="' + escape(speciesKey) + '"><input type="hidden" name="move" value="' + escape(key) + '"></form>')
          return tile(key, moveCard(key, false, en, 0, true) + '<button type="submit" class="tm-unlock" form="' + id + '"' +
            (disabled ? ' disabled' : '') + '>' + itemIcon(ancestral ? 'shard-yellow' : 'tm-normal') +
            (en ? 'Unlock · ' : 'Desbloquear · ') + material + '</button>' +
            (reason ? '<small class="tm-lock-reason">' + reason + '</small>' : ''))
        }))
      return [...natural, ...locked].join('')
    })
    const moveTabs = '<nav class="move-tabs" aria-label="' + (en ? 'Move category' : 'Categoría de ataque') + '">' +
      Object.entries(tabs).map(([id, label]) => '<button type="button" data-move-filter="' + id + '" aria-pressed="' + (id === 'all') + '">' + label + '</button>').join('') + '</nav>'
    const tmSection = '<div data-tm-forms>' + tmForms.join('') + '</div>' +
      (tmState.message ? '<p role="status"' + (tmState.pending ? ' data-training-receipt="' + escape(tmStatus) + '"' : '') + '>' + escape(tmState.message) + '</p>' : '') +
      (tmState.pending && !trainingSection.includes('/assets/training.js') ? '<script src="/assets/training.js?v=4" defer></script>' : '')
    const abilityChoices = abilityDetails(detail.id, en, abilityRoster).filter(a=>env.SC_TRAINER_DEV!=='1'||Number(detail.id)!==351||a.innate)
    const selectedAbility = activeAbility(detail.id, selectedAbilities[speciesKey], abilityRoster)
    const alternatives = abilityChoices.filter(option => option.key && option.key !== selectedAbility)
    const abilityReceipt = url.searchParams.get('ability')
    const abilityRow = abilityReceipt && await webGameStatus(env.DB, identity.account_id, selected.community_id, abilityReceipt)
    const abilityState = webGameState(null, abilityRow || (abilityReceipt ?
      { result: /^[a-f0-9-]{36}$/.test(abilityReceipt) ? 'expired' : abilityReceipt } : null), language)
    const abilityStatus = '/live/status?' + new URLSearchParams({ community: selected.community_id, platform: tmPlatform, game: abilityReceipt ?? '' })
    const canChangeAbility = shopOpen && Object.hasOwn(published ?? {}, 'ability-capsule') && abilityCapsules > 0 && !abilityState.pending
    const abilityCost = en ? 'Change · 1 Ability Capsule' : 'Cambiar · 1 Cápsula Habilidad'
    const abilitySection = abilitySummary(abilityChoices, selectedAbility, en) + (alternatives.length ?
      '<p class="meta">' + (en ? 'Ability Capsules' : 'Cápsulas Habilidad') + ' ×' + abilityCapsules + '</p>' +
      '<form class="training-actions" method="post" action="' + escape(tmAction) + '"><input type="hidden" name="id" value="' + crypto.randomUUID() +
      '"><input type="hidden" name="action" value="changeAbility"><input type="hidden" name="pokemon" value="' + escape(speciesKey) +
      '"><select name="ability" aria-label="' + (en ? 'New ability' : 'Nueva habilidad') + '"' + (canChangeAbility ? '' : ' disabled') + '>' +
      alternatives.map(({ key, name }) => '<option value="' + escape(key) + '">' + escape(name) + '</option>').join('') +
      '</select><button' + (canChangeAbility ? '' : ' disabled') + '>' + abilityCost + '</button></form>' : '') +
      (abilityState.message ? '<p role="status"' + (abilityState.pending ? ' data-training-receipt="' + escape(abilityStatus) + '"' : '') +
        '>' + escape(abilityState.message) + '</p>' : '') +
      (abilityState.pending && !trainingSection.includes('/assets/training.js') && !tmSection.includes('/assets/training.js') ?
        '<script src="/assets/training.js?v=4" defer></script>' : '')
    const artCode=variant?.code??(detail.id===201?'ABCDEFGHIJKLMNOPQRSTUVWXYZ!?'.indexOf(trainerData?.letter??trainerData?.letters?.[0]??'A'):0)
    const sprite = artCode>0?formFace(detail.id,artCode,speciesKey.endsWith(' ✦')):encounterSprite(detail.id, speciesKey.endsWith(' ✦'))
    let megaBalance = activeMegaBalance()
    try { if (gameData?.['mega-balance']) megaBalance = validateMegaBalance(gameData['mega-balance']) } catch {}
    const megaVariants = Object.entries(megaForms).filter(([, form]) => form.id === detail.id)
    const megaPreview = !megaVariants.length ? '' : '<details class="held-frame"><summary class="button">' +
      (en ? 'View Mega stats' : 'Ver estadísticas Mega') + '</summary>' + megaVariants.map(([id, form]) => {
        const balance = megaBalance[id]
        const effective = { ...detail.stats, ...megaStats(detail.stats, balance, detail.rank) }
        const ability = abilitiesData.definitions[balance.ability]
        return '<h3>' + escape(megaName(form)) + form.types.map(type => typeIcon(type, en)).join('') + '</h3><dl class="battle-stats">' +
          stats.map(([es, english, key]) => '<div><dt>' + (en ? english : es) + '</dt><dd>' +
            Math.round(effective[key]) + '</dd></div>').join('') + '</dl><p><strong>' +
          escape(ability.names[Number(en)]) + '</strong> · ' + escape(ability.effects[Number(en)]) + '</p>'
      }).join('') + '</details>'
    return page(communityHeader(language, identity.login || displayName, selected.community_name ?? selected.community_id) + communityTabs(selected.community_id, language, 'dex', url.searchParams.get('region') ?? 'kanto',env.SC_TRAINER_DEV==='1') + '<section class="sheet creature-summary" data-progress-community="' + escape(selected.community_id) + '"><p><a href="' + escape(returnToDex) + '">' +
      (en ? 'Back to Pokédex' : 'Volver a la Pokédex') + '</a></p>' + familyNav +
      (env.SC_TRAINER_DEV==='1'&&detail?formPanel(speciesId,trainerData,selected.community_id,tmPlatform,en):'') + '<div class="summary-profile"><img alt="" width="120" height="120" src="' + sprite +
      '"><div><h1>' + escape(speciesKey) + '</h1><p class="summary-meta">#' + (secret?'???':String(regionalBase.get(detail.id)??detail.id).padStart(3, '0')) + ' · Lv. ' + detail.rank +
      detail.types.map(type => typeIcon(type, en)).join('') + '</p>' +
      (recommendation ? '<p class="recommended-role">' + (en ? 'Recommended role' : 'Rol recomendado') + ' · <span role="img" aria-label="' +
        recommendation[en ? 2 : 1] + '" title="' + recommendation[en ? 2 : 1] + '">' + recommendation[0] + '</span></p>' : '') + (description ? '<p>' + escape(description) + '</p>' : '') +
      (detail.form === detail.id ? '' : '<p>' + (en ? 'Battle form · ' : 'Forma en combate · ') + escape(speciesName(detail.form)) + '</p>') +
      abilitySection + '</div></div><dl class="battle-stats">' + stats.map(([es, english, key]) => '<div><dt>' + (en ? english : es) +
        '</dt><dd data-trained-stat="' + key + '">' + Math.round(detail.stats[key]) + '</dd></div>').join('') + '</dl>' + megaPreview + (supportsVitamins ? trainingSection : dnaSection) +
      '<div class="section-with-help"><h2>' + (en ? 'Moveset' : 'Ataques') + '</h2>' + helpHint(en ? 'About cooldowns and PP' : 'Sobre recarga y PP', en ? 'CD is the cooldown in seconds after the move finishes. PP is how many times the move can be used per battle. Ultimates use a charge meter.' : 'CD es la recarga en segundos después del ataque. PP indica cuántas veces puedes usarlo por batalla. Los ataques definitivos requieren carga.') + '</div><form class="moveset-form" method="post" action="' + escape(action) +
      '"><fieldset><legend>' + (en ? 'Choose up to four' : 'Elige hasta cuatro') + ' · <output>' + active.length + ' / 4</output></legend>' + (teamEditor ? '' : tmBalance) + moveTabs + '<div class="move-options classified-moves" data-active-moves="' + escape(active.join(' ')) + '">' + moveCards +
      '</div></fieldset><fieldset class="ultimate-slot"><legend>' + (en ? 'Ultimate' : 'Ataque definitivo') + '</legend>' +
      (ultimate ? (detail.ultimates.length > 1 ? '<select name="ultimate" aria-label="' + (en ? 'Ultimate' : 'Ataque definitivo') + '">' +
        detail.ultimates.map(key => '<option value="' + escape(key) + '"' + (key === ultimate ? ' selected' : '') + '>' + escape(moves[key].name) + '</option>').join('') + '</select>' :
        '<div class="move-options">' + withBattleData(gameData, () => moveCard(ultimate, true, en)) + '</div><input type="hidden" name="ultimate" value="' + escape(ultimate) + '">') :
        '<p class="meta">' + (en ? 'Unlocks at Lv. ' : 'Se aprende al Nv. ') + ultimateLevel + '</p>') + '</fieldset>' +
      (teamEditor ? '' : '<button type="submit" data-save-moves' + (active.length ? '' : ' disabled') + '>' + (en ? 'Save moves' : 'Guardar ataques') + '</button>') +
      (env.SC_TRAINER_DEV==='1'&&!teamEditor?'<p data-move-status role="status"></p>':'') + '</form>' +
      (url.searchParams.has('saved') ? '<p role="status">' + (en ? 'Moves saved.' : 'Ataques guardados.') + '</p>' : '') +
      tmSection +
      '</section><script src="/assets/moveset.js?v=5" defer></script><script type="module" src="/assets/shop-status.js?v=16"></script>')
  }
  const shopLabel = language === 'en' ? 'Shop' : 'Tienda'
  let shopPage = ''
  if (tab === 'shop') {
    const en = language === 'en'
    const available = shopOpen
    const requestedSection = url.searchParams.get('section')
    const shopSections = ['balls', 'held', 'eggs', ...(published?.luckyBallSkin ? ['lucky'] : []), 'keys', 'materials']
    const section = shopSections.includes(requestedSection) ? requestedSection : 'balls'
    const shopTabs = '<nav data-local-nav="section" data-default-panel="balls" class="tabs shop-sections" aria-label="' + shopLabel + '">' +
      [['balls', 'Poké Balls'], ['held', en ? 'Held items' : 'Objetos equipables'], ['eggs', 'Poké Egg'], ...(published?.luckyBallSkin ? [['lucky', 'Lucky Ball']] : []), ['keys', en ? 'Key Items' : 'Objetos clave'], ['materials', en ? 'Materials' : 'Materiales']].map(([id, label]) =>
        '<a data-panel="' + id + '" href="/?' + escape(new URLSearchParams({ community: selected.community_id, tab: 'shop', section: id })) + '"' +
        (section === id ? ' aria-current="page"' : '') + '>' + label + '</a>').join('') + '</nav>'
    const purchase = url.searchParams.get('purchase')
    const order = purchase && await env.DB.prepare('SELECT item, result, hatch FROM shop_orders WHERE community_id = ? AND viewer_id = ? AND id = ?')
      .bind(selected.community_id, selected.viewer_id, purchase).first()
    const status = { expired: en ? 'Order expired.' : 'El pedido caducó.', review: en ? 'Order unconfirmed. Check your balance.' : 'Pedido sin confirmar. Revisa tu saldo.', purchased: en ? 'Purchase complete' : 'Compra realizada', owned: en ? 'Already owned' : 'Ya tienes ese objeto',
      funds: fundsText, repriced: en ? 'The price changed.' : 'El precio cambió.', unavailable: en ? 'Purchase could not be completed' : 'No se pudo completar la compra',
      battleLocked: botCopy[language].battleLocked,
      maxed: en ? 'That Pokémon is at the DNA limit' : 'Ese Pokémon ya alcanzó el máximo de DNA' }
    const pending = order && !order.result
    const eggDialog = hatchDialog(en)
    const legendaryOdds = new Intl.NumberFormat(language, { style: 'percent', maximumFractionDigits: 8 }).format(
      gameData?.['egg-pool'] ? gameData['egg-pool'].tiers.legendary.percent / 100 : legendaryEggChance)
    const eggOdds = '<p class="meta">' + (en
      ? 'First-stage Pokémon only. Base legendary chance: ' + legendaryOdds + '. Increases after 100 misses and is guaranteed on egg 200.'
      : 'Solo Pokémon en primera etapa. Probabilidad legendaria base: ' + legendaryOdds + '. Aumenta tras 100 intentos sin legendario y se garantiza en el huevo 200.') + '</p>'
    const shopGroup = section => section === 'lucky' ? luckyBallPanel({ community: selected.community_id,
      price: published['lucky-ball'], skin: published.luckyBallSkin, inventory: luckyInventory, balance: shopUsesLocalBalance ? Infinity : pokeDollars,
      enabled: available && !pending, en }) : '<div data-local-panel="' + section + '">' +
      (section === 'eggs' ? '<div data-egg-cry>' + cryToggleHtml(en) + '</div>' + eggOdds : '') +
      (section === 'held' ? categoryTabs(en, Object.keys(shopItems).filter(id => shopItems[id].held &&
        (!arenaShopItems.includes(id) || Object.hasOwn(published ?? {}, id)))) : '') +
      '<ul class="held-grid shop-grid inventory-grid' + (section === 'eggs' ? ' egg-layout' : '') + '"' +
      (section === 'held' ? ' data-portal-page="6" data-groups="' + itemGroups(en) + '"' : '') + '>' + Object.entries(shopItems).filter(([id, product]) =>
        id !== 'tm-disk' && !product.priceOnly && (!arenaShopItems.includes(id) || Object.hasOwn(published ?? {}, id)) && (section === 'held' ? product.held : section === 'balls' ? product.ball : product.section === section)
      ).map(([id, product]) => {
        const owned = product.held && ownedItems.includes(id) || id === 'exp-share' && expShare || id === megaBracelet && ownsMegaBracelet
        const price = published?.[id] ?? product.price
        const featured = featuredShopItems.includes(id) || product.material || id === megaBracelet
        const needsUpdate = (id === 'master-ball' || featured) && !Object.hasOwn(published ?? {}, id)
        if (product.quantities) {
          const options = product.quantities.map(quantity => {
            const label = (en ? 'Buy ' : 'Comprar ') + quantity + ' · $' + price * quantity
            const action = '/shop/buy?' + new URLSearchParams({ community: selected.community_id, item: id, order: crypto.randomUUID(), price })
            const disabled = !available || pending || needsUpdate || insufficientPublishedBalance(price * quantity) ||
              quantity > 1 && !(online?.supports_quantity >= 2)
            return '<form method="post" data-shop-buy data-shop-feature data-shop-product="' + id + '" data-shop-price="' + price +
              '" data-egg-quantity="' + quantity + '" action="' + escape(action) + '"><input type="hidden" name="quantity" value="' +
              quantity + '"><button data-buy="' + label + '"' + (disabled ? ' disabled' : '') + '>' + label + '</button></form>'
          }).join('')
          const graphic = '<img class="bag-icon egg-shop-icon" src="' + shopIconUrl(id) + '" alt="" width="30" height="30">'
          return '<li data-group="' + itemGroup(id) + '">' + (section === 'held' ? graphic + '<strong>' + escape(product.names[Number(en)]) + '</strong><small>' + escape(itemEffect(id, en)) + '</small>' : itemDescription(id, en, graphic + '<strong>' + escape(product.names[Number(en)]) + '</strong>')) +
            '<div class="egg-purchase-options">' + options + '</div><small data-feature-upgrade' + (needsUpdate ? '' : ' hidden') +
            '>' + reasons.feature + '</small></li>'
        }
        const action = '/shop/buy?' + new URLSearchParams({ community: selected.community_id, item: id, order: crypto.randomUUID(), price })
        const button = '<button data-buy="' + (en ? 'Buy' : 'Comprar') + '" data-owned="' + (en ? 'Owned' : 'Ya lo tienes') + '"' + (!available || pending || owned || needsUpdate || insufficientPublishedBalance(price) ? ' disabled' : '') + '>' +
          (owned ? (en ? 'Owned' : 'Ya lo tienes') : (en ? 'Buy' : 'Comprar')) + '</button>'
        const quantityInput = product.ball || product.bulk
          ? quantityField(en, price, Math.min(stackableKeyItems.includes(id) && online?.supports_quantity < 3 ? 1 : product.ball ? Math.floor(Number.MAX_SAFE_INTEGER / price) : maxShopQuantity, shopUsesLocalBalance ? Number.MAX_SAFE_INTEGER : Math.floor(pokeDollars / price))) : ''
        const graphic = '<img class="bag-icon' + (id === 'poke-egg' ? ' egg-shop-icon' : '') + '" src="' + shopIconUrl(id) + '" alt="" width="30" height="30">'
        return '<li data-group="' + itemGroup(id) + '">' + (section === 'held' ? graphic + '<strong>' + escape(product.names[Number(en)]) +
          '</strong><small>' + escape(itemEffect(id, en)) + '</small>' : itemDescription(id, en, graphic + '<strong>' + escape(product.names[Number(en)]) + '</strong>')) + '<span>$' + price + '</span>' +
          '<form method="post" data-shop-buy data-shop-product="' + id + '" data-shop-price="' + price + '" action="' + escape(action) + '"' +
          (product.ball ? ' data-shop-ball="' + product.ball + '"' : '') + (featured ? ' data-shop-feature' : '') + (stackableKeyItems.includes(id) ? ' data-shop-key-bulk' : '') + '>' +
          (product.ball ? '<span class="shop-count">' + (en ? 'In bag' : 'En la bolsa') + ' <strong data-shop-count>×' + escape(balls[product.ball] ?? 0) + '</strong></span>' : '') + quantityInput + button + '</form>' + (featured ? '<small data-feature-upgrade' + (needsUpdate ? '' : ' hidden') + '>' + reasons.feature + '</small>' : '') + (id === 'master-ball' ? '<small data-shop-master-upgrade' + (available && needsUpdate ? '' : ' hidden') + '>' + escape(reasons.master) + '</small>' : '') +
          (available && !needsUpdate && !owned && insufficientPublishedBalance(price) ? '<small>' + escape(fundsText) + '</small>' : '') + '</li>'
      }).join('') + '</ul></div>'
    shopPage = '<section class="sheet"><header class="cry-section-heading"><h2>' + shopLabel + '</h2>' +
      '</header><p class="wallet-badge">Pokédólares <strong data-shop-wallet="' + escape(pokeDollars) + '"' + (shopUsesLocalBalance ? ' data-shop-local-balance' : '') + '>$' + escape(pokeDollars) + '</strong></p>' + shopTabs +
      (url.searchParams.has('repriced') ? '<p role="status">' + (en ? 'The price changed. Check it before buying again.' : 'El precio cambió. Revísalo antes de volver a comprar.') + '</p>' : '') +
      (purchaseWarning ? '<p role="status" class="empty">' + escape(purchaseWarning) + '</p>' : '') +
      '<p role="status" class="empty" data-shop-availability data-offline="' + escape(offlineText) + '" data-upgrade="' +
      escape(reasons.quantity) + '"' + (available && online?.supports_quantity ? ' hidden' : '') + '>' +
      escape(available ? reasons.quantity : offlineText) + '</p>' +
      submittingPurchase(en) + (pending ? '<p role="status" data-order-receipt' + pendingPurchase(en) + '>' + (en ? 'Order sent. Waiting for the streamer’s app to confirm…' : 'Pedido enviado. Esperando confirmación de la app del streamer…') + '</p>' :
        order && status[order.result] ? '<p role="status" data-order-receipt data-shop-completed="' + escape(order.hatch ?? 'null') + '">' + status[order.result] + '</p>' :
        '<p role="status" data-order-receipt' + pendingPurchase(en).replace(' data-order-pending', '') + ' hidden></p>') +
      shopSections.map(id =>
        '<div data-panel-slot="' + id + '"' + (id === section ? '' : ' hidden') + '>' + shopGroup(id) + '</div>').join('') +
      eggDialog + '</section><script type="module" src="/assets/shop-status.js?v=16"></script>'
  }
  let craftPage = ''
  if (tab === 'craft') {
    const purchase = url.searchParams.get('purchase')
    const order = purchase && await env.DB.prepare('SELECT result FROM shop_orders WHERE community_id = ? AND viewer_id = ? AND id = ?')
      .bind(selected.community_id, selected.viewer_id, purchase).first()
    const heading = en ? 'Craft' : 'Fabricar'
    const keyUrl = '/?' + new URLSearchParams({ community: selected.community_id, tab: 'craft', section: 'keystones' })
    const receipt = order && (order.result ? order.result === 'purchased' ?
      (en ? 'Mega Stone crafted.' : 'Megapiedra fabricada.') : (en ? 'Crafting could not be completed.' : 'No se pudo fabricar.') :
      (en ? 'Waiting for the app to confirm…' : 'Esperando confirmación de la app…'))
    craftPage = '<style>.craft-list,.craft-materials{list-style:none;padding:0;margin:0}.craft-list{display:grid;gap:12px}.craft-row{display:grid;grid-template-columns:minmax(145px,1fr) minmax(175px,2fr) auto;gap:16px;align-items:center;border:1px solid var(--line);border-radius:16px;padding:14px;background:var(--paper)}.craft-stone,.craft-materials li{display:flex;align-items:center;gap:8px}.craft-stone img{width:52px;height:52px;object-fit:contain;image-rendering:pixelated}.craft-stone small{display:block}.craft-materials{display:grid;gap:3px}.craft-materials img{width:25px;height:25px}.craft-materials strong{margin-inline-start:auto}.craft-row form{margin:0}@media(max-width:580px){.craft-row{grid-template-columns:1fr auto}.craft-materials{grid-row:2;grid-column:1/-1}.craft-stone img{width:40px;height:40px}}@media(max-width:430px){.craft-list,.craft-row{grid-template-columns:minmax(0,1fr)}.craft-row{padding:10px;gap:10px;overflow-wrap:anywhere}.craft-row button{width:100%}.craft-materials li{flex-wrap:wrap}}</style>' +
      '<section class="sheet"><h2>' + heading + '</h2><nav class="tabs" aria-label="' + heading +
      '"><a href="' + escape(keyUrl) + '" aria-current="page">Keystones</a></nav>' +
      '<p>' + (en ? 'Craft a Mega Stone, equip it in Team and use a Mega Bracelet to Mega Evolve.' :
        'Fabrica una megapiedra, equípala en Equipo y usa un Megabrazalete para megaevolucionar.') + '</p>' +
      (receipt ? '<p role="status" data-order-receipt data-craft-receipt' + (!order.result ? pendingPurchase(en) : '') + '>' + receipt + '</p>' : '') +
      '<ul class="craft-list">' + Object.entries(megaRecipes).map(([stone, recipe]) => {
        const owned = ownedItems.includes(stone)
        const available = shopOpen && !(order && !order.result) && Object.hasOwn(published ?? {}, megaBracelet) && canCraftMega(stone, materials, ownedItems)
        const action = '/shop/buy?' + new URLSearchParams({ community: selected.community_id, item: stone, price: 0, order: crypto.randomUUID() })
        const requirements = Object.entries(recipe).map(([item, count]) => {
          const info = item === rawMegaStone ? rawMegaStoneInfo : shopItems[item]
          return '<li>' + itemIcon(info.icon) + '<span>' + escape(info.names[Number(en)]) + '</span><strong>' +
            (materials[item] ?? 0) + '/' + count + '</strong></li>'
        }).join('')
        const form = megaForms[stone]
        return '<li class="craft-row"><div class="craft-stone">' + itemIcon(stone) + '<div><strong>' +
          escape(form.stoneNames[Number(en)]) + '</strong><small>' + escape(megaName(form)) + '</small></div></div>' +
          '<ul class="craft-materials">' + requirements + '</ul>' +
          '<form method="post" action="' + escape(action) + '"><button' + (available ? '' : ' disabled') + '>' +
          (owned ? en ? 'Unlocked' : 'Desbloqueada' : en ? 'Craft' : 'Fabricar') + '</button></form></li>'
      }).join('') + '</ul></section>' +
      (order && !order.result ? '<script type="module" src="/assets/shop-status.js?v=16"></script>' : '')
  }
  const overviewLabel = language === 'en' ? 'Overview' : 'Resumen'
  const minutes = metrics.summonMinutes ?? 0
  const overview = tab === 'overview' ? '<section class="sheet"><h2>' + overviewLabel + '</h2><dl class="overview-stats">' +
    [[language === 'en' ? 'Wins' : 'Victorias', metrics.wins ?? 0],
      [language === 'en' ? 'Losses' : 'Derrotas', metrics.losses ?? 0],
      [language === 'en' ? 'Time summoned' : 'Tiempo invocado', Math.floor(minutes / 60) + ' h ' + minutes % 60 + ' min']]
      .map(([label, value]) => '<div><dt>' + label + '</dt><dd>' + escape(value) + '</dd></div>').join('') + '</dl></section>' : ''
  const secretsOwned=hiddenSpecies.filter(s=>trainerData?.hidden?.includes(s.id)&&Object.hasOwn(collection,s.name))
  const regions = [
    ['kanto', 'Kanto', 1, 151], ['johto', 'Johto', 152, 251],
    ['hoenn', 'Hoenn', 252, 386], ['sinnoh', 'Sinnoh', 387, 493],
    ['unova', 'Unova', 494, 649], ['kalos', 'Kalos', 650, 721],
    ['alola', 'Alola', 722, 809], ['galar', 'Galar', 810, 898],
    ['hisui', 'Hisui', 899, 905], ['paldea', 'Paldea', 906, 1025],
    ...(secretsOwned.length?[['secret',en?'Secrets':'Secretos']]:[]), ['all', language === 'en' ? 'All' : 'Todas', 1, nationalDex.length]
  ]
  const region = regions.find(([id]) => id === url.searchParams.get('region')) ?? regions[0]
  const caughtOnly = url.searchParams.get('caught') === '1'
  const roleTabs = { all: en ? 'All roles' : 'Todos los roles', support: en ? 'Support' : 'Apoyo',
    dps: 'DPS', bulky: 'Bulky', control: 'Control' }
  const requestedRole = url.searchParams.get('role')
  const role = Object.hasOwn(roleTabs, requestedRole) ? requestedRole : 'all'
  const href = (name, regionId = region[0], only = caughtOnly, selectedRole = role) => '?' + new URLSearchParams({
    tab: name, community: selected.community_id, region: regionId, ...(name === 'dex' && only ? { caught: '1' } : {}),
    ...(name === 'dex' && selectedRole !== 'all' ? { role: selectedRole } : {})
  })
  let inventoryPage = ''
  if (tab === 'inventory') {
    const inventory = [
      ['normal', 'Poké Ball', 'poke-ball'], ['great', 'Great Ball', 'great-ball'],
      ['ultra', 'Ultra Ball', 'ultra-ball'], ['master', 'Master Ball', 'master-ball']
    ].filter(([id]) => balls[id] > 0)
      .map(([id, name, icon]) => '<li class="bag-slot">' + itemDescription(icon, en, itemIcon(icon), name) + '<span>' + name + '</span><strong>×' + escape(balls[id]) + '</strong></li>').join('')
    const pockets = [ ['balls', language === 'en' ? 'Poké Balls' : 'Poké Balls'],
      ['held', language === 'en' ? 'Held items' : 'Objetos equipables'], ['key', language === 'en' ? 'Consumables' : 'Consumibles'], ['key-items', en ? 'Key items' : 'Objetos clave'] ]
    const pocket = pockets.some(([id]) => id === url.searchParams.get('pocket')) ? url.searchParams.get('pocket') : 'balls'
    const wallet = '<p class="wallet-badge">Pokédólares <strong>$' + escape(new Intl.NumberFormat(language).format(pokeDollars)) + '</strong></p>'
    const consumables = [['rare-candy', language === 'en' ? 'Rare Candy' : 'Caramelo Raro', rareCandies],
      ['dowsing-machine', 'Legendary Tracker', legendaryTrackers], ['stardust', 'Shiny Dust', shinyDust], ['protein', en ? 'Vitamin Complex' : 'Complejo de Vitaminas', vitamins],
      ['tm-normal', en ? 'TM Disk' : 'Disco TM', tmDisks], ['ability-capsule', en ? 'Ability Capsule' : 'Cápsula Habilidad', abilityCapsules],
      ['challenge-ticket', 'Challenge Ticket', challengeTickets],
      [rawMegaStoneInfo.icon, rawMegaStoneInfo.names[Number(en)], materials[rawMegaStone] ?? 0],
      ['shard-yellow', en ? 'Ancestral TM Fragment' : 'Fragmento de TM ancestral', tmFragments]].map(([icon, label, amount]) =>
      '<li class="bag-slot">' + itemDescription(({ 'dowsing-machine': 'legendary-tracker', stardust: 'shiny-dust', protein: 'vitamin-complex' })[icon] ?? icon, en, itemIcon(icon), label) + '<span>' + label + '</span><strong>×' + escape(amount) + '</strong></li>').join('')
    const heldCards = Object.keys(heldItems).sort((a, b) => itemName(a).localeCompare(itemName(b), language)).map(item =>
      '<li class="bag-slot ' + (availableItems.includes(item) ? 'is-owned' : 'is-locked') + '" data-group="' + itemGroup(item) + '">' +
      itemIcon(item) + '<strong>' + itemName(item) + '</strong><small>' + escape(itemEffect(item, en)) + '</small></li>').join('')
    const inventoryPockets = {
      'key-items': '<ul class="bag inventory-grid"><li class="bag-slot">' + itemIcon('mega-bracelet') + '<span>' +
        (en ? 'Mega Bracelet' : 'Megabrazalete') + '</span><strong>×' + Number(ownsMegaBracelet) + '</strong></li><li class="bag-slot">' + itemDescription('exp-share',en,itemIcon('exp-share')+'<span>'+shopItems['exp-share'].names[Number(en)]+'</span>') + '<strong>×'+Number(expShare)+'</strong></li></ul>',
      key: '<ul class="bag inventory-grid">' + consumables + '</ul>',
      held: categoryTabs(en, Object.keys(heldItems)) + '<ul class="bag inventory-grid" data-portal-page="6" data-groups="' +
        itemGroups(en) + '">' + heldCards + '</ul>',
      balls: inventory ? '<ul class="bag">' + inventory + '</ul>' : '<p class="empty">' + t('Tu bolsa está vacía.') + '</p>'
    }
    inventoryPage = '<section class="sheet inventory-sheet"><div class="inventory-heading"><h2>' + (en ? 'Inventory' : 'Inventario') + '</h2>' + wallet + '</div>' +
      (env.SC_TRAINER_DEV==='1'?communityTabs(selected.community_id,language,'inventory',region[0],true,'inventory',true):'') +
      '<nav data-local-nav="pocket" data-default-panel="balls" class="tabs pockets" aria-label="' + (en ? 'Inventory' : 'Inventario') + '">' +
      pockets.map(([id, label]) => '<a data-panel="' + id + '" href="?' +
        escape(new URLSearchParams({ community: selected.community_id, tab: 'inventory', pocket: id })) + '"' +
        (id === pocket ? ' aria-current="page"' : '') + '>' + label + '</a>').join('') + '</nav>' +
      pockets.map(([id]) => '<div data-panel-slot="' + id + '"' + (id === pocket ? '' : ' hidden') + '>' + inventoryPockets[id] + '</div>').join('') + '</section>'
  }
  const seen = new Map()
  const eggAcquired = new Map()
  if (dexHistory) {
    const [seenRows, eggs] = dexHistory
    for (const row of seenRows.results) seen.set(row.species_id, row.seen_at)
    for (const row of eggs.results) eggAcquired.set(row.dex, row.acquired)
  }
  const compactDex = tab === 'dex' && getCookie(request, 'sc_dex_catalog') === '1' && !url.searchParams.has('dexFull')
  const dexLevel = key => {
    const value = Number(url.searchParams.get(key))
    return Number.isInteger(value) && value >= 1 && value <= maxLevel ? value : undefined
  }
  const minDexLevel = dexLevel('minLevel')
  const maxDexLevel = dexLevel('maxLevel')
  const filterDexLevels = minDexLevel !== undefined || maxDexLevel !== undefined
  const dexQuery = (url.searchParams.get('q') ?? '').trim().slice(0, 80)
  const terms = dexSearchText(dexQuery).split(/\s+/).filter(Boolean)
  let dexMatches = 0
  let collectedSpecies = 0
  const customDexRoles = {}
  if (tab === 'dex') for (const [dex, generation, label] of portalDexSpecies) dexBlueprint(dex, generation, label)
  let cachedRoles
  if (tab === 'dex' && gameData) {
    cachedRoles = communityDexRoles.get(gameData)
    if (!cachedRoles) communityDexRoles.set(gameData, cachedRoles = new Map())
  }
  const slots = tab === 'dex' ? withBattleData(gameData, () => portalDexSpecies.map(([dex, generation, label]) => {
    const blueprint = dexBlueprint(dex, generation, label)
    const { key, regionalForms, number, search } = blueprint
    const normal = collection[key]
    const shiny = collection[key + ' ✦']
    let roles = cachedRoles?.get(dex)
    if (roles === undefined) {
      roles = gameData ? [...new Set([dex, ...regionalForms.map(form => form.id)].flatMap(id =>
        dexBattleRoles(id, tmOptions(id, gameData.tmlearn))))].join(' ') : blueprint.roles
      cachedRoles?.set(dex, roles)
    }
    if (compactDex && roles !== blueprint.roles) customDexRoles[dex] = roles
    const owned = normal !== undefined || shiny !== undefined || regionalForms.some(form =>
      Object.hasOwn(collection, form.name) || Object.hasOwn(collection, form.name + ' ✦'))
    if (owned && dex <= nationalDex.length) collectedSpecies++
    const dexRegion = blueprint.region
    const ranks = [normal, shiny, ...regionalForms.flatMap(({ name }) => [collection[name], collection[name + ' ✦']])]
      .filter(xp => xp !== undefined).map(level)
    const visible = region[0]!=='secret' && (terms.length ? terms.every(term => search.includes(term)) : region[0] === 'all' || dexRegion === region[0]) &&
      (role === 'all' || roles.split(' ').includes(role)) && (!caughtOnly || owned) &&
      (!filterDexLevels || ranks.some(rank => rank >= (minDexLevel ?? 1) && rank <= (maxDexLevel ?? maxLevel)))
    if (visible) dexMatches++
    if (compactDex && !owned && !shinyCaptures[dex] && !regionalForms.some(form => shinyCaptures[form.id]) &&
      !familyLinks(dex).some(([id]) => Object.hasOwn(collection, speciesName(id)) || Object.hasOwn(collection, speciesName(id) + ' ✦'))) return ''
    const selectedArt=selectedVariant(trainerData,dex)
    const sprite = selectedArt?formFace(dex,selectedArt.code,normal===undefined):encounterSprite(dex, normal === undefined && shiny !== undefined)
    const summaryLink = (species, label, className = '', accessible = '') =>
      '<a class="' + className + '" href="?' + escape(new URLSearchParams({ community: selected.community_id, region: region[0], pokemon: species })) +
      '"' + (accessible ? ' aria-label="' + escape(accessible) + '"' : '') + '>' + label + '</a>'
    const memberLevel = normal ?? shiny
    const details = [
      memberLevel !== undefined ? '<b>' + (en ? 'Lv. ' : 'Nv. ') + level(memberLevel) + '</b>' : '',
      ...regionalForms.flatMap(({ name }) => [name, name + ' ✦'].filter(variant => Object.hasOwn(collection, variant))
        .map(variant => summaryLink(variant, escape(variant) + ' · Lv. ' + level(collection[variant]), variant.endsWith(' ✦') ? 'shiny-tag' : '')))
    ].join('')
    const member = normal !== undefined ? key : shiny !== undefined ? key + ' ✦' :
      familyLinks(dex).flatMap(([id]) => [speciesName(id), speciesName(id) + ' ✦'])
        .find(variant => Object.hasOwn(collection, variant))
    const profile = '<img src="' + sprite + '" width="96" height="96" loading="lazy" alt=""><strong>' + escape(label) + '</strong>'
    const acquired = Math.max(dexAcquired[key] ?? 0, dexAcquired[key + ' ✦'] ?? 0, eggAcquired.get(dex) ?? 0,
      ...regionalForms.flatMap(({ name }) => [dexAcquired[name] ?? 0, dexAcquired[name + ' ✦'] ?? 0]))
    const isNew = owned && acquired > (seen.get(dex) ?? 0)
    const countLabel = en ? 'Caught' : 'Capturado'
    const shinyProgress = [[dex, key], ...regionalForms.filter(form => shinyCaptures[form.id]).map(form => [form.id, form.name])]
      .filter(([, name]) => !Object.hasOwn(collection, name + ' ✦'))
      .map(([id, name]) => '<small class="dex-capture-progress"' + (id === dex ? '' : ' title="' + escape(name) + '"') +
        '>' + (id === dex ? countLabel : escape(name)) + ' ' + (shinyCaptures[id] ?? 0) + '/' + shinyCaptureGoal + '</small>').join('')
    const memberId = member ? dexByName.get(member.replace(/ ✦$/, '')) ?? dex : dex
    const memberAbility = owned ? activeAbility(memberId, selectedAbilities[member], abilityRoster) : null
    return '<li class="slot ' + (owned ? 'owned' : 'locked') + legendaryDexClass(dex) + '" data-dex-id="' + dex + '" data-family="' + familyRoot(dex) + '" data-group="' + blueprint.types + '"' +
      (' data-dex-region="' + dexRegion + '" data-dex-roles="' + roles + '" data-dex-search="' + escape(search) + '"' +
        (ranks.length ? ' data-dex-levels="' + [...new Set(ranks)].join(' ') + '"' : '') +
        (visible ? '' : ' data-dex-hidden')) +
      (isNew ? ' data-dex-new="' + dex + '" data-acquired="' + acquired + '"><span class="dex-new">' + (en ? 'NEW' : 'NUEVO') + '</span>' : '>') + '<span class="dex-number">#' +
      String(regionalBase.get(dex) ?? dex).padStart(3, '0') + '</span>' +
      (member ? summaryLink(member, profile, 'dex-entry') : profile) +
      (owned ? '<small class="dex-ability">' + escape(abilitiesData.definitions[memberAbility]?.names[Number(en)] ?? '') + '</small>' : '') +
      '<div class="dex-ownership">' + (normal !== undefined ? summaryLink(key, itemIcon('poke-ball'), 'owned-marker', key + ' · ' + (en ? 'Lv. ' : 'Nv. ') + level(normal)) : '<span class="locked-marker">' + itemIcon('poke-ball') + '</span>') +
      (shiny !== undefined ? summaryLink(key + ' ✦', '★', 'shiny-marker', key + ' shiny · ' + (en ? 'Lv. ' : 'Nv. ') + level(shiny)) : '<span class="locked-marker">★</span>') + '</div>' +
      shinyProgress + (shinyProgress ? helpHint(countLabel, en ? 'Catch ' + shinyCaptureGoal + ' to unlock the shiny variant.' : 'Captura ' + shinyCaptureGoal + ' para desbloquear la variante shiny.') : '') +
      '<div class="variants">' + (details || '<span>' + t("Sin capturar") + '</span>') + '</div></li>'
  }).join('')) : ''
  const secretCards=secretsOwned.map(s=>{
    const roles=dexBattleRoles(s.source,tmOptions(s.source,gameData?.tmlearn)).join(' ')
    const shinyName=s.name+' ✦'
    const shiny=Object.hasOwn(collection,shinyName)
    const shinyLink=escape(new URLSearchParams({community:selected.community_id,tab:'dex',region:'secret',pokemon:shinyName}))
    const rank=level(collection[s.name])
    const ranks=shiny?[rank,level(collection[shinyName])]:[rank]
    const search=s.name.toLowerCase()
    const visible=region[0]==='secret'&&terms.every(t=>search.includes(t))&&
      (role==='all'||roles.split(' ').includes(role))&&ranks.some(n=>n>=(minDexLevel??1)&&n<=(maxDexLevel??maxLevel))
    if(visible)dexMatches++
    const link=escape(new URLSearchParams({community:selected.community_id,tab:'dex',region:'secret',pokemon:s.name}))
    return `<li class="slot owned" data-secret-id="${s.id}" data-dex-id="${s.id}" data-family="${s.id}" data-group="${battleSpecies(s.source)[2].join(' ')}" data-dex-region="secret" data-dex-roles="${roles}" data-dex-search="${search}" data-dex-levels="${ranks.join(' ')}" ${visible?'':'data-dex-hidden'}>
      <span class="dex-number">#???</span><a class="dex-entry" href="?${link}"><img loading="lazy" width="96" height="96" src="${formFace(s.source,s.code)}" alt=""><strong>${s.name}</strong></a>
      <div class="variants"><b>${en?'Lv.':'Nv.'} ${rank}</b>${shiny?`<a class="shiny-tag" href="?${shinyLink}">★ Shiny · ${level(collection[shinyName])}</a>`:''}</div></li>`
  }).join('')
  const dexStatus = terms.length || filterDexLevels ? dexMatches ? dexMatches + (en ? ' results' : ' resultados') : (en ? 'No matches' : 'Sin coincidencias') : ''
  const updated = new Intl.DateTimeFormat(language === 'en' ? 'en-US' : 'es-PE', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Lima'
  }).format(selected.updated_at)
  const regionNav = regions.map(([id, label]) => '<a href="' + escape(href('dex', id)) + '"' +
    (id === region[0] ? ' aria-current="page"' : '') + '>' + label + '</a>').join('')
  const roleNav = Object.entries(roleTabs).map(([id, label]) => '<a href="' + escape(href('dex', region[0], caughtOnly, id) +
    (dexQuery ? '&' + new URLSearchParams({ q: dexQuery }) : '')) + '"' +
    (id === role ? ' aria-current="page"' : '') + '>' + label + '</a>').join('')
  let teamPage = ''
  if (tab === 'team') {
    const saved = await env.DB.prepare('SELECT slots FROM viewer_battle_teams WHERE community_id = ? AND account_id = ?')
      .bind(selected.community_id, identity.account_id).first()
    const book=teamBook(saved?JSON.parse(saved.slots):[])
    const preset=env.SC_TRAINER_DEV==='1'&&presets.includes(url.searchParams.get('preset'))?url.searchParams.get('preset'):book.active
    const slots = await teamSlotEquipment(env.DB, selected.community_id, selected.viewer_id,book[preset])
    const presetNav=env.SC_TRAINER_DEV==='1'?'<nav class="tabs" data-presets aria-label="Equipos">'+presets.map(k=>
      '<a href="'+escape(teamUrl+'&preset='+k)+'" '+(preset===k?'aria-current="page"':'')+'>'+(en?'Team ':'Equipo ')+k+(k===book.active?' ✓':'')+'</a>').join('')+'</nav><p class="meta">'+
      (en?'Saving activates this team for battles.':'Al guardar, este equipo queda activo para los combates.')+'</p><input type="hidden" name="preset" value="'+preset+'" form="save-battle-team"><input type="hidden" name="teamVersion" value="'+await teamVersion(saved?.slots)+'" form="save-battle-team">':''
    const mode = url.searchParams.get('team')
    const messages = {
      invalid: en ? 'Choose Pokémon from your collection.' : 'Elige Pokémon de tu colección.',
      item: en ? 'Choose a compatible item from your inventory.' : 'Elige un objeto compatible de tu inventario.',
      behaviour: en ? 'The selected role does not match the attacks in one or more slots.' : 'El comportamiento no coincide con los ataques en uno o más puestos.',
      moves: en ? 'Choose one to four unlocked attacks and an available ultimate.' : 'Elige de uno a cuatro ataques aprendidos y una ulti disponible.',
      failed: en ? 'Could not save the team. Your draft is still open.' : 'No se pudo guardar el equipo. Tus cambios siguen en el editor.',
      pending: en ? 'Unsaved changes.' : 'Cambios sin guardar.',
      conflict: en ? 'Team not saved. If a battle is pending, retry after it ends. If another tab saved changes, reload before editing.' : 'Equipo sin guardar. Si hay un combate en curso, reintenta al terminar. Si guardaste en otra pestaña, recarga antes de editar.',
      saved: en ? 'Team and attacks saved.' : 'Equipo y ataques guardados.'
    }
    const message = Object.hasOwn(messages, mode) ? messages[mode] : ''
    const teamSprites = new Map(Object.keys(collection).sort().flatMap(name => {
      const id = dexByName.get(name.replace(/ ✦$/, ''))
      return id ? [[name, encounterSprite(id, name.endsWith(' ✦'))]] : []
    }))
    const availableForms={}
    if(env.SC_TRAINER_DEV==='1')for(const name of teamSprites.keys()){
      const id=dexByName.get(name.replace(/ ✦$/,''))
      const choices=slotOptions(trainerData,id)
      if(choices.length)availableForms[id]={choices,initial:pinnedForm(trainerData,id)}
    }
    const teamOptions = [...teamSprites].map(([name, sprite]) => pokemonOption(name, sprite, false, collection[name])).join('')
    const slotNames = en ? ['Lead', 'Teammate', 'Third slot', 'Fourth slot'] : ['Líder', 'Compañero', 'Tercer puesto', 'Cuarto puesto']
    teamPage = '<section class="sheet">'+presetNav+'<h2>' + (en ? 'Battle team' : 'Equipo de batalla') + ' ' + helpHint('Battle team', en ? 'These Pokémon participate in battle events.' : 'Estos Pokémon participan en los eventos de batalla.') + '</h2><p>' +
      (en ? 'Choose up to four Pokémon. If your team is empty, your summoned Pokémon leads.' : 'Elige hasta cuatro Pokémon. Si dejas el equipo vacío, tu Pokémon invocado ocupa el primer puesto.') +
      '</p><p class="meta">' + (en ? 'Save the team to apply attacks and items across all slots.' :
        'Guarda el equipo para aplicar los ataques y objetos de todos los puestos.') + '</p>' +
      (url.searchParams.has('movesSaved') ? '<p role="status">' + (en ? 'Moves saved.' : 'Ataques guardados.') + '</p>' : '') + (message ? '<p role="status">' + escape(message) + '</p>' : '') +
      (env.SC_TRAINER_DEV==='1'?medalSlots(trainerData,slots[0]?.medals,en):'')+
      '<template id="team-pokemon-catalog" data-forms="'+escape(JSON.stringify(availableForms))+'"><select>' + teamOptions + '</select></template><form id="save-battle-team" method="post" action="' + escape('/battle-team?' + new URLSearchParams({community: selected.community_id})) + '"></form><nav class="move-tabs team-slots" aria-label="Slots">' + slotNames.map((_, index) => '<button type="button" data-team-slot aria-pressed="' + (index === 0) + '">Slot ' + (index + 1) + '</button>').join('') + '</nav><div class="team-grid">' +
      slotNames.map((slot, index) => {
        const name = slots[index]?.pokemon
        const sprite = teamSprites.get(name)
        const empty = index === 0 ? (en ? 'Summoned Pokémon if team is empty' : 'Pokémon invocado si el equipo está vacío') : (en ? 'Open slot' : 'Puesto libre')
        return '<section class="team-card" data-team-card' + (index ? ' hidden' : '') + ' data-community="' + escape(selected.community_id) +
          '" data-loadout="' + escape(JSON.stringify(slots[index]?.loadout ?? null)) + '"><span data-team-empty' + (sprite ? ' hidden' : '') + '>' + empty + '</span><details' + (sprite ? '' : ' hidden') +
          '><summary class="team-portrait"><img data-team-portrait width="96" height="96" alt="' +
          escape(sprite ? name : '') + '"' + (sprite ? ' src="' + sprite + '"' : ' hidden') + '><span>' + (en ? 'Edit moves' : 'Editar ataques') + '</span></summary><div data-team-moves data-loading="' +
          (en ? 'Loading…' : 'Cargando…') + '" data-failed="' + (en ? 'Could not load the moveset.' : 'No se pudieron cargar los ataques.') + '"></div></details>' +
          '<label>' + slot + '<select data-picker="pokemon" form="save-battle-team" name="pokemon' + index + '"><option value="">' + (en ? 'Choose Pokémon' : 'Elige un Pokémon') + '</option>' +
          (sprite ? pokemonOption(name, sprite, true, collection[name]) : '') + '</select></label>' +
          (env.SC_TRAINER_DEV==='1'?'<label hidden data-form-row>'+(en?'Form':'Forma')+'<select form="save-battle-team" name="form'+index+'" data-slot-form data-saved="'+escape(String(slots[index]?.form??''))+'" style="width:100%;min-width:0;max-width:100%"></select></label>':'')+
          '<label class="team-item"><span class="team-item-icon"><img data-team-item width="36" height="36" alt="" hidden></span>' + (en ? 'Held item' : 'Objeto equipable') + '<select data-picker="equipment" data-team-equipment form="save-battle-team" name="item' + index + '"><option value="">' +
          (en ? 'None' : 'Ninguno') + '</option>' + availableItems.map(item => '<option value="' + escape(item) + '" data-icon="' + escape(itemImage(item)) + '" data-group="' + itemGroup(item) + '"' +
            (Object.hasOwn(megaForms, item) ? ' data-requires-species="' + megaForms[item].id + '"' : '') +
            (slots[index]?.heldItem === item ? ' selected' : '') + '>' + itemName(item) + '</option>').join('') + '</select></label>' +
          '<label>' + (en ? 'Battle behaviour' : 'Comportamiento en batalla') +
          '<select data-team-behaviour disabled form="save-battle-team" name="behaviour' + index + '">' +
          Object.entries(battleBehaviours).map(([id, names]) => '<option value="' + id + '"' +
            (slots[index]?.behaviour === id ? ' selected' : '') + '>' + escape(names[Number(en)]) + '</option>').join('') +
          '</select></label></section>'
      }).join('') + '</div><button form="save-battle-team" data-save-team>' + (en ? 'Save team' : 'Guardar equipo') +
      '</button><p role="status" data-team-save-status data-waiting="' +
      (en ? 'Checking battle roles…' : 'Validando comportamientos de batalla…') +
      '"' + Object.entries(messages).map(([code, value]) => ' data-' + code + '="' + escape(value) + '"').join('') +
      '></p><script src="/assets/battle-team.js?v=13" defer></script></section>'
  }
  const nav = communityTabs(selected.community_id, language, tab, region[0],env.SC_TRAINER_DEV==='1')
  const dexSearch = '<form class="dex-search" method="get" data-dex-search><input type="hidden" name="tab" value="dex">' +
    (role !== 'all' ? '<input type="hidden" name="role" value="' + role + '">' : '') +
    '<input type="hidden" name="community" value="' + escape(selected.community_id) + '"><input type="hidden" name="region" value="' + escape(region[0]) + '">' +
    (caughtOnly ? '<input type="hidden" name="caught" value="1">' : '') +
    '<label>' + (en ? 'Search all regions' : 'Buscar en todas las regiones') + '<input type="search" name="q" maxlength="80" autocomplete="off" placeholder="' +
    (en ? 'Name or Pokédex number' : 'Nombre o número de Pokédex') + '" value="' + escape(dexQuery) + '"></label><div class="level-range" role="group" aria-label="' + (en ? 'Level range' : 'Rango de nivel') + '">' +
    [['minLevel', 'Lv. mín.', 'Lv. min', minDexLevel], ['maxLevel', 'Lv. máx.', 'Lv. max', maxDexLevel]].map(([name, es, english, value]) =>
      '<label>' + (en ? english : es) + '<input type="number" name="' + name + '" min="1" max="' + maxLevel +
      '" inputmode="numeric" value="' + (value ?? '') + '"></label>').join('') + '</div></form>' +
    '<p class="meta dex-search-status" data-dex-search-status role="status" data-results="' + (en ? 'results' : 'resultados') +
    '" data-empty="' + (en ? 'No matches' : 'Sin coincidencias') + '" data-error="' + (en ? 'Search unavailable' : 'No se pudo buscar') + '">' +
    dexStatus + '</p>'
  const response = page(communityHeader(language, identity.login || displayName, selected.community_name ?? selected.community_id) + nav +
    (['dex', 'inventory', 'overview'].includes(tab) ? '<span hidden data-progress-community="' + escape(selected.community_id) + '"></span>' : '') +
    (tab === 'dex' ? '<section class="sheet"><div class="dex-heading"><div class="dex-title"><h2>Pokédex</h2>' +
      '<p class="dex-progress"><strong>' + collectedSpecies + '/<span>' + nationalDex.length + '</span></strong> ' +
      (en ? 'Species collected' : 'Especies conseguidas') + '</p></div><a class="button" data-dex-control="caught"' + (caughtOnly ? ' aria-current="true"' : '') + ' href="' + escape(href('dex', region[0], !caughtOnly)) + '">' +
      (en ? 'Unlocked' : 'Desbloqueados') + '</a></div>' + '<nav class="tabs generations" data-dex-control="role" aria-label="'+(en ? 'Battle role' : 'Rol de combate')+'">'+ roleNav + '</nav>' + dexSearch + '<nav class="tabs generations" data-dex-control="region" aria-label="' + t('Región') + '">' + regionNav + '</nav>' + dexTypeFilters(en) + '<ol class="dex-grid" data-type-selector data-dex-community="' + escape(selected.community_id) + '">' + (compactDex ? '' : slots) + secretCards + '</ol>' +
      (compactDex ? '<template data-dex-patches data-dex-roles="' + escape(JSON.stringify(customDexRoles)) + '">' + slots +
        '</template><noscript><a href="?' + escape(new URLSearchParams({community: selected.community_id, tab: 'dex', region: region[0], dexFull: '1'})) +
        '">' + (en ? 'Open Pokédex' : 'Abrir Pokédex') + '</a></noscript>' : '') +
      '</section><script src="/assets/dex-new.js" defer></script><script type="module" src="/assets/dex-search.js?v=11"></script>'
      : tab === 'team' ? teamPage : tab === 'overview' ? overview : tab === 'shop' ? shopPage : tab === 'craft' ? craftPage : inventoryPage) +
    '<div class="toolbar"><p class="meta">' + (updated ? t('Última sincronización · ') + escape(updated) + ' (Lima)' : t('Todavía no hay progreso sincronizado')) +
    '</p></div>')
  return response
}

async function shopStatus(env, identity, url, language) {
    const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })
    if (!identity) return json({ error: 'authentication required' }, 401)
    const community = url.searchParams.get('community')
    const viewer = await env.DB.prepare(
      'SELECT p.payload, s.seen_at, s.event_presence, s.supports_quantity, s.supports_dna, s.prices, o.id AS order_id, o.result, o.hatch, o.created_at, ' +
      (env.SC_BATCH_DISPATCH === '1' ? dispatched('o','s') : 'o.dispatched_at') + ' AS dispatched_at FROM account_identities i CROSS JOIN viewer_public_progress p ON p.viewer_id = i.viewer_id ' +
      'LEFT JOIN shop_online s ON s.community_id = p.community_id ' +
      'LEFT JOIN shop_orders o ON o.community_id = p.community_id AND o.viewer_id = p.viewer_id AND o.id = COALESCE(?, (SELECT pending.id FROM account_identities owner CROSS JOIN shop_orders pending ON owner.viewer_id = pending.viewer_id WHERE owner.account_id = i.account_id AND owner.detached_at IS NULL AND pending.community_id = p.community_id AND pending.result IS NULL ORDER BY pending.created_at LIMIT 1)) ' +
      'WHERE i.account_id = ? AND i.detached_at IS NULL AND p.community_id = ? ORDER BY o.id IS NOT NULL DESC, (p.viewer_id LIKE \'twitch:%\') DESC, p.updated_at DESC, p.viewer_id LIMIT 1'
    ).bind(url.searchParams.get('purchase'), identity.account_id, community).first()
    if (!viewer) return json({ error: 'community not found' }, 404)
    if (viewer.order_id && viewer.result === null && viewer.created_at <= Date.now() - 120_000 &&
        (!viewer.dispatched_at || viewer.dispatched_at <= Date.now() - 600_000)) {
      await expireShopOrders(env.DB, community, Date.now(), viewer.order_id, undefined, env.SC_BATCH_DISPATCH === '1').run()
      const row = await env.DB.prepare('SELECT result, hatch FROM shop_orders WHERE id = ? AND community_id = ?').bind(viewer.order_id, community).first()
      if (row) Object.assign(viewer, row)
    }
    const pending = Boolean(viewer.order_id && viewer.result === null)
    const expiresAt = pending ? Math.max(viewer.created_at + 120000, (viewer.dispatched_at ?? 0) + 600000) : null
    const online = await deviceAvailable(env.ENCOUNTER_EVENTS, community, viewer, 70_000)
    const { pokeDollars: balance = 0, balls = {}, heldItems = [], expShare = false, megaBracelet: ownsMegaBracelet = false, dnaBoosters = {}, collection = {}, luckyBall: luckyInventory } = JSON.parse(viewer.payload)
    const species = url.searchParams.get('pokemon')
    const dnaCount = species && Object.hasOwn(collection, species) ? sharedDna(dnaBoosters, species) : undefined
    const messages = {
      expired: language === 'en' ? 'The order expired before processing. You can retry.' : 'El pedido caducó antes de procesarse. Puedes volver a comprar.',
      review: language === 'en' ? 'The app did not confirm the order. Check your inventory and balance.' : 'La app no confirmó el pedido. Revisa tu inventario y saldo.',
      purchased: language === 'en' ? 'Purchase complete.' : 'Compra realizada.',
      owned: language === 'en' ? 'Already owned.' : 'Ya tienes ese objeto.',
      funds: language === 'en' ? 'Not enough Pokédollars.' : 'No tienes suficientes Pokédólares.',
      repriced: language === 'en' ? 'The price changed.' : 'El precio cambió.',
      battleLocked: botCopy[language].battleLocked,
      maxed: language === 'en' ? 'That Pokémon is at the DNA limit.' : 'Ese Pokémon ya alcanzó el máximo de DNA.',
      unavailable: language === 'en' ? 'Purchase could not be completed.' : 'No se pudo completar la compra.'
    }
    const message = pending && !online
      ? (language === 'en' ? 'Streamer app disconnected. Order still pending.' : 'App del streamer desconectada. El pedido sigue pendiente.')
      : (viewer.result && messages[viewer.result]) || ''
    const prices = viewer.prices ? JSON.parse(viewer.prices) : {}
    const master = Object.hasOwn(prices, 'master-ball')
    const featured = featuredShopItems.filter(id => Object.hasOwn(prices, id))
    const hatch = viewer.hatch ? JSON.parse(viewer.hatch) : null
    return json({ balance, balls, heldItems: [...heldItems,...(ownsMegaBracelet?[megaBracelet]:[]),...(expShare?['exp-share']:[])], pending, ...(expiresAt ? { expiresAt } : {}), online, ...(master ? { master: true } : {}), ...(featured.length ? { featured } : {}), ...(hatch?.spins ? { luckyBall: hatch } : hatch ? { hatch } : {}), ...(luckyInventory ? { luckyInventory: { eggs: luckyInventory.eggs, credits: luckyInventory.credits } } : {}), bulk: Boolean(viewer.supports_quantity), ...(viewer.supports_quantity >= 3 ? { keyBulk: true } : {}), ...(viewer.supports_quantity >= 2 ? { eggBulk: true } : {}), dnaCount, ...(dnaCount !== undefined ? { dna: viewer.supports_dna >= 3 } : {}), message })}

async function liveStatus(env, identity, url, language, community, platform, row) {
    const viewer = await webGameViewer(env.DB, identity.account_id, community, platform)
    if (!viewer) return new Response(null, { status: 404 })
    const runtime = await env.DB.prepare('SELECT * FROM web_game_runtime WHERE community_id = ?').bind(community).first()
    const progress = JSON.parse(viewer.payload)
    const trainingPokemon = url.searchParams.get('trainingPokemon')
    if (trainingPokemon && row?.result === 'trainingUpdated' && Object.hasOwn(progress.collection, trainingPokemon)) {
      const id = dexByName.get(trainingPokemon.replace(/ ✦$/, ''))
      if (id) {
        const variant=env.SC_TRAINER_DEV==='1'?(hiddenSpecies.find(s=>s.name===trainingPokemon?.replace(/ ✦$/,''))??selectedVariant(progress.trainer,id)):undefined
        const learned = normalizeTraining(progress.training?.[variant?.training??trainingKey(id)], variant?.training?0:sharedDna(progress.dnaBoosters, trainingPokemon), id)
        const rules = await readCommunityGameData(env.DB, community)
        const detail = withBattleData(rules, () => creatureMoves(trainingPokemon, progress.collection[trainingPokemon], 0, learned.stats,undefined,variant))
        return Response.json({ ...webGameState(null, row, language), training: {
          points: learned.points, vitamins: progress.vitamins ?? 0,
          allocation: trainingRules.stats.map(stat => learned.stats[stat] ?? 0),
          battleStats: Object.fromEntries(Object.entries(detail.stats).map(([stat, value]) => [stat, Math.round(value)]))
        } }, { headers: { 'Cache-Control': 'private, no-store' } })
      }
    }
    const { balls = {}, log = [], legendaryTrackers = 0, rareCandies = 0, shinyDust = 0 } = progress
    const activity = log.slice(-8).reverse().map(({ action, result }) => ({ action,
      message: webGameState(null, { result: result === 'caught' || result === 'duplicateReward' ? 'catchSuccess' : result }, language).message }))
    const lock = await webActionLock(env.DB, identity.account_id, community)
    const state = webGameState(runtime, row, language, await deviceAvailable(env.ENCOUNTER_EVENTS, community, runtime, 20_000))
    return Response.json({ ...state, owned: ownsEncounter(state, progress.collection), locked: lock.pending, cooldown: lock.cooldown, balls, activity, ...(shinyDust ? { shinyDust } : {}), ...(legendaryTrackers ? { legendaryTrackers } : {}), ...(rareCandies ? { rareCandies } : {}) }, { headers: { 'Cache-Control': 'private, no-store' } })
}

// Only the authenticated Worker builds these internal headers. Never broadcast a profile.
export async function sendInitialState(env, headers, socket) {
  const url = new URL(headers.get('X-Initial-State'))
  const identity = { account_id: headers.get('X-Receipt-Audience').slice(receiptAudience('').length) }
  const language = url.searchParams.get('lang')
  const response = url.pathname === '/shop/events'
    ? await shopStatus(env, identity, url, language)
    : await liveStatus(env, identity, url, language, url.searchParams.get('community'), url.searchParams.get('platform'), null)
  if (response.ok) socket.send(JSON.stringify({type:'initial-state', state:await response.json()}))
}
