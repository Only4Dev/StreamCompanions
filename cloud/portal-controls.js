export const portalControlStyles = `
@keyframes portal-fallback-reveal{to{visibility:visible}}
html:not([data-portal-ready]) :is(.move-options,[data-portal-page],select[data-picker]){visibility:hidden;animation:portal-fallback-reveal 0s 1s forwards}
.dex-grid [data-family-highlight]{outline:2px solid #6664ac;outline-offset:1px}
.portal-pagination>span:first-of-type{display:flex;align-items:center;gap:5px}.portal-pagination [aria-current="page"]{background:var(--mint)}.portal-hint svg{display:block;width:14px;height:14px}.portal-hint summary{border:0!important}
[data-theme="dark"] .wallet-badge{color:#fff;background:#24483f}
.egg-layout .egg-purchase-options{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));align-items:stretch;width:100%}.egg-layout .egg-purchase-options form{display:flex;min-width:0;margin:0}.egg-layout .egg-purchase-options button{min-height:48px;height:100%;padding-inline:5px}
.shop-grid>li{grid-template-rows:auto auto auto 1fr;align-content:stretch}.shop-grid>li>form,.shop-grid>li>.egg-purchase-options{align-self:end}.shop-grid>li:has(>form){display:flex;flex-direction:column;align-items:center}.shop-grid>li:has(>form)>form{margin-top:auto}.shop-grid>li:has(>form)>small{order:-1}
.portal-picker{box-sizing:border-box;inline-size:min(620px,calc(100vw - 24px));max-inline-size:none;overflow-y:auto;scrollbar-gutter:stable}.portal-picker .picker-grid{grid-template-rows:repeat(3,6.25rem);grid-auto-rows:6.25rem}.portal-picker .portal-pagination{min-height:42px;margin-bottom:0}.portal-picker .portal-pagination>span:first-of-type{display:grid;grid-template-columns:repeat(7,2rem);justify-items:center}.portal-picker .portal-pagination>span:first-of-type button{min-width:2rem}.portal-picker .portal-pagination>span:last-child{min-width:5ch}.portal-picker .portal-pagination[hidden]{display:flex!important;visibility:hidden}
[data-initial-item-tabs]:has(button[data-filter="boost"][aria-selected="true"])+[data-groups]>:not([data-group="boost"]),[data-initial-item-tabs]:has(button[data-filter="battle"][aria-selected="true"])+[data-groups]>:not([data-group="battle"]),[data-initial-item-tabs]:has(button[data-filter="berry"][aria-selected="true"])+[data-groups]>:not([data-group="berry"]),[data-initial-item-tabs]:has(button[data-filter="mega"][aria-selected="true"])+[data-groups]>:not([data-group="mega"]){display:none!important}
.portal-tabs{display:flex;flex-wrap:wrap;gap:7px;margin:12px 0}.portal-tabs button{background:var(--paper);color:var(--ink);box-shadow:none;padding:6px 12px}.portal-tabs button[aria-selected="true"]{background:var(--mint);color:#19332d}[data-theme="dark"] .portal-tabs button[aria-selected="true"],[data-theme="dark"] .portal-filters button[aria-pressed="true"]{color:#fff}.live-companion{display:grid;grid-template-columns:minmax(0,1fr) 80px;position:relative}.live-companion>form:nth-of-type(2){grid-column:1}.companion-portrait{grid-column:2;grid-row:1/3;width:80px;height:80px;object-fit:contain;image-rendering:pixelated;align-self:center}.portal-filters button[aria-pressed="false"]{background:var(--paper);color:var(--ink)}
a{text-decoration:none!important}a:hover{filter:brightness(1.13)}[hidden],[data-page-hidden],[data-type-hidden],[data-dex-hidden]{display:none!important}
.guest-help{display:inline-block;font-weight:750;margin-top:6px}.theme-toggle{position:relative;display:inline-grid!important;grid-template-columns:1fr 1fr;align-items:center;width:58px;height:29px;padding:0!important;text-align:center;border-radius:99px!important;isolation:isolate}
.theme-toggle:before{content:"";position:absolute;top:2px;left:2px;width:23px;height:23px;background:var(--mint);border-radius:50%;z-index:-1;transition:transform .2s}.theme-toggle[aria-checked="true"]:before{transform:translateX(29px)}.theme-toggle[aria-checked="false"] span:first-child,.theme-toggle[aria-checked="true"] span:last-child{color:#172b25}
.community-intro{margin-bottom:18px}.slot{position:relative}.dex-ownership{position:absolute;right:7px;top:8px;display:grid;justify-items:center;line-height:1;color:#ffce62}.dex-ownership img{width:17px;height:17px;object-fit:contain}.locked-marker{filter:grayscale(1);opacity:.35}.dex-ownership .shiny-marker{color:#ffd65c}.slot .portal-hint{vertical-align:middle}.slot .portal-hint p{z-index:12}
.wallet-badge{display:inline-flex;gap:12px;align-items:center;background:var(--mint);color:#172b25;font-weight:750;border:1px solid var(--line);border-radius:12px;padding:8px 12px}.wallet-badge strong{font-size:1.15em}
.inventory-grid,.wiki-grid,.picker-grid,.active-moves{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.inventory-grid{max-width:none!important;width:100%}.inventory-grid .bag-slot{display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:10px}.inventory-grid .is-owned{background:color-mix(in srgb,var(--mint) 35%,var(--paper))}
.inventory-grid .is-locked{filter:grayscale(1);opacity:.65}.inventory-grid.egg-layout{grid-template-columns:1fr}.egg-purchase-options{display:flex;gap:8px;flex-wrap:wrap}.egg-purchase-options form{flex:1 1 105px}.egg-purchase-options button{width:100%}
.inventory-grid li small{grid-column:2/-1}
.wiki-move.portal-card,.picker-grid button,.active-moves button{border:1px solid var(--line);border-radius:12px;background:var(--paper);padding:12px;color:var(--ink);box-shadow:none;text-align:left}.wiki-move.portal-card h3{display:flex;align-items:center;gap:8px}.wiki-move.portal-card dl{margin-bottom:8px}.wiki-move.portal-card ul{padding-left:18px}.portal-pagination,.portal-filters{display:flex;align-items:center;flex-wrap:wrap;gap:7px;margin:14px 0}.portal-pagination button,.portal-filters button{padding:5px 9px;box-shadow:none}.portal-filters button[aria-pressed="false"] img{filter:grayscale(1);opacity:.55}.portal-filters img{display:block}.danger-action{display:inline-block;border:1px solid currentColor;padding:7px 11px;border-radius:8px}.wallet-badge+.tabs{margin-top:3px}
.active-loadout{display:grid;grid-template-columns:2fr 1fr;gap:14px;margin:12px 0}.active-moves button[aria-pressed="true"],.portal-filters button[aria-pressed="true"],.picker-grid button[aria-pressed="true"]{background:var(--mint);color:#172b25}.active-moves .move-title{display:flex;align-items:center;gap:6px}.enhanced-moves .move-options{max-height:none;overflow:visible}.enhanced-moves input[name="move"]{position:absolute;opacity:0;pointer-events:none}.enhanced-moves .move-card:has(input:disabled){opacity:1;cursor:pointer}.enhanced-moves .move-card[role="button"]{cursor:pointer}
.portal-picker{width:min(620px,calc(100% - 24px));max-height:90vh;color:var(--ink);background:var(--paper);border:1px solid var(--line);border-radius:20px;padding:18px}.portal-picker::backdrop{background:#080612aa}.portal-picker header{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:12px}.portal-picker input{width:100%}.picker-grid{grid-template-columns:repeat(3,minmax(0,1fr))}.picker-grid button{display:grid;justify-items:center;text-align:center;overflow-wrap:anywhere}.picker-grid img{object-fit:contain;image-rendering:pixelated}.picker-launch{display:block;margin-top:6px}
.summary-profile{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center}.summary-profile h1{overflow-wrap:anywhere}
@media(max-width:570px){.wiki-grid,.inventory-grid,.active-loadout{grid-template-columns:1fr}.summary-profile{grid-template-columns:auto minmax(0,1fr)}.summary-equipment{grid-column:1/-1;margin:0}.picker-grid{grid-template-columns:repeat(3,minmax(0,1fr))}.portal-picker .picker-grid button{padding:5px;font-size:.8rem}}
`

export const portalControls = String.raw`(function mountPortalControls() {
  const en = document.documentElement.lang === 'en'
  const l = (es, english) => en ? english : es
  const themeToggle = document.querySelector('.theme-toggle')
  themeToggle?.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    const root = document.documentElement
    const theme = root.dataset.theme === 'dark' ? 'light' : 'dark'
    root.dataset.theme = theme
    themeToggle.setAttribute('aria-checked', String(theme === 'dark'))
    themeToggle.setAttribute('aria-label', theme === 'dark' ? l('Modo claro', 'Light mode') : l('Modo oscuro', 'Dark mode'))
    const target = new URL(themeToggle.href)
    target.searchParams.set('theme', theme === 'dark' ? 'light' : 'dark')
    themeToggle.href = target.href
    document.cookie = 'sc_theme_preference=' + theme + '; Path=/; Max-Age=31536000; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : '')
    const current = new URL(location.href)
    if (current.searchParams.has('theme')) {
      current.searchParams.delete('theme')
      history.replaceState(history.state, '', current)
    }
  })
  const normalized = value => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  const button = (label, action) => {
    const element = document.createElement('button')
    element.type = 'button'
    element.textContent = label
    element.addEventListener('click', action)
    return element
  }
  function pager(grid, size, placement = 'after') {
    const nav = document.createElement('nav')
    nav.className = 'portal-pagination'
    nav.setAttribute('aria-label', l('Páginas', 'Pages'))
    const counter = document.createElement('span')
    counter.setAttribute('aria-live', 'polite')
    let current = 0
    const previous = button('‹', () => { current--; refresh() })
    previous.setAttribute('aria-label', l('Anterior', 'Previous'))
    const next = button('›', () => { current++; refresh() })
    next.setAttribute('aria-label', l('Siguiente', 'Next'))
    const pageNumbers = document.createElement('span')
    nav.append(previous, pageNumbers, next, counter)
    if (placement === 'before') grid.before(nav)
    else grid.after(nav)
    function refresh(reset = false) {
      if (reset) current = 0
      const shown = Array.from(grid.children).filter(card => !card.hidden && !card.hasAttribute('data-type-hidden'))
      const pages = Math.max(1, Math.ceil(shown.length / size))
      current = Math.max(0, Math.min(pages - 1, current))
      for (const card of grid.children) card.removeAttribute('data-page-hidden')
      for (const [index, card] of shown.entries()) card.toggleAttribute('data-page-hidden', Math.floor(index / size) !== current)
      counter.textContent = (current + 1) + ' / ' + pages
      pageNumbers.replaceChildren()
      const available = new Set([0, current - 1, current, current + 1, pages - 1].filter(page => page >= 0 && page < pages))
      let last = -1
      for (const page of [...available].sort((a, b) => a - b)) {
        if (last >= 0 && page > last + 1) pageNumbers.append('…')
        const jump = button(String(page + 1), () => {
          current = page
          refresh()
          pageNumbers.querySelector('[aria-current="page"]')?.focus({ preventScroll: true })
        })
        jump.setAttribute('aria-label', l('Página ', 'Page ') + (page + 1))
        if (page === current) jump.setAttribute('aria-current', 'page')
        pageNumbers.append(jump)
        last = page
      }
      nav.hidden = pages === 1
      previous.disabled = current === 0
      next.disabled = current + 1 === pages
    }
    refresh()
    return refresh
  }
  function filterBar(container, entries, update, mode = 'include') {
    const existing = container.previousElementSibling
    const bar = (mode === 'exclude' && existing?.hasAttribute('data-initial-types')) ||
      (mode === 'tabs' && existing?.hasAttribute('data-initial-item-tabs')) ? existing : document.createElement('div')
    bar.className = mode === 'tabs' ? 'portal-tabs' : 'portal-filters'
    if (mode === 'tabs') {
      bar.setAttribute('role', 'tablist')
      if (!bar.childElementCount) for (const [id, label] of entries) {
        const tab = document.createElement('button')
        tab.type = 'button'
        tab.textContent = label
        tab.setAttribute('role', 'tab')
        tab.dataset.filter = id
        bar.append(tab)
      }
      bar.addEventListener('click', event => {
        const tab = event.target.closest('[role="tab"]')
        if (tab) select(tab.dataset.filter)
      })
      function select(id) {
        for (const tab of bar.children) {
          const selected = tab.dataset.filter === id
          tab.setAttribute('aria-selected', String(selected))
          tab.tabIndex = selected ? 0 : -1
        }
        update(id ? [id] : [])
      }
      bar.addEventListener('keydown', event => {
        const tabs = [...bar.children]
        const index = tabs.indexOf(event.target)
        if (index < 0 || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
        event.preventDefault()
        const target = tabs[event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length]
        target.click()
        target.focus()
      })
      if (bar !== existing) container.before(bar)
      select(entries[0]?.[0] ?? '')
      return
    }
    if (mode === 'exclude') {
      const sync = () => {
        const toggles = [...bar.querySelectorAll('[data-filter]')]
        const selected = toggles.filter(node => node.getAttribute('aria-pressed') === 'true').map(node => node.dataset.filter)
        bar.querySelector('[data-reset-types]').setAttribute('aria-pressed', String(selected.length === toggles.length))
        update(selected)
      }
      bar.addEventListener('click', event => {
        const toggle = event.target.closest('button')
        if (!toggle) return
        const toggles = [...bar.querySelectorAll('[data-filter]')]
        if (toggle.hasAttribute('data-reset-types')) {
          for (const node of toggles) node.setAttribute('aria-pressed', 'true')
        } else if (toggles.every(node => node.getAttribute('aria-pressed') === 'true')) {
          for (const node of toggles) node.setAttribute('aria-pressed', String(node === toggle))
        } else {
          toggle.setAttribute('aria-pressed', String(toggle.getAttribute('aria-pressed') !== 'true'))
          if (toggles.every(node => node.getAttribute('aria-pressed') === 'false')) {
            for (const node of toggles) node.setAttribute('aria-pressed', 'true')
          }
        }
        sync()
      })
      return
    }
    const all = button(l('Todos', 'All'), () => {
      for (const toggle of bar.querySelectorAll('[data-filter]')) toggle.setAttribute('aria-pressed', 'false')
      all.setAttribute('aria-pressed', 'true')
      update([])
    })
    all.setAttribute('aria-pressed', 'true')
    bar.append(all)
    for (const [id, label, image] of entries) {
      const toggle = button(label, () => {
        toggle.setAttribute('aria-pressed', String(toggle.getAttribute('aria-pressed') !== 'true'))
        const selected = Array.from(bar.querySelectorAll('[data-filter][aria-pressed=true]'), node => node.dataset.filter)
        all.setAttribute('aria-pressed', String(!selected.length))
        update(selected)
      })
      if (image) {
        const icon = document.createElement('img')
        icon.src = image
        icon.alt = ''
        icon.width = icon.height = 23
        toggle.setAttribute('aria-label', label)
        toggle.title = label
        toggle.replaceChildren(icon)
      }
      toggle.dataset.filter = id
      toggle.setAttribute('aria-pressed', 'false')
      bar.append(toggle)
    }
    container.before(bar)
  }
  function picker(select) {
    if (select.dataset.enhanced) return
    select.dataset.enhanced = '1'
    const isPokemon = select.dataset.picker === 'pokemon'
    const launch = button('', () => {
      const dialog = document.createElement('dialog')
      dialog.className = 'portal-picker'
      const header = document.createElement('header')
      const title = document.createElement('strong')
      title.textContent = isPokemon ? l('Seleccionar Pokémon', 'Choose Pokémon') : l('Elegir objeto', 'Choose held item')
      dialog.setAttribute('aria-label', title.textContent)
      header.append(title, button(l('Cerrar', 'Close'), () => dialog.close()))
      const search = document.createElement('input')
      search.type = 'search'
      search.placeholder = l('Buscar por nombre', 'Search by name')
      search.setAttribute('aria-label', search.placeholder)
      const grid = document.createElement('div')
      grid.className = 'picker-grid'
      const rows = Array.from(select.options).filter(option => !option.disabled && !option.hidden)
      if (isPokemon) rows.sort((a, b) => Number(a.dataset.species || 0) - Number(b.dataset.species || 0))
      for (const option of rows) {
        const choice = button(option.textContent, () => {
          select.value = option.value
          select.dispatchEvent(new Event('change', { bubbles: true }))
          dialog.close()
        })
        choice.dataset.group = option.dataset.group || ''
        choice.setAttribute('aria-pressed', String(option.selected))
        const source = option.dataset.portrait || option.dataset.sprite || option.dataset.icon
        if (source) {
          const image = document.createElement('img')
          image.addEventListener('error', () => {
            if (option.dataset.portraitFallback && image.getAttribute('src') !== option.dataset.portraitFallback) {
              image.src = option.dataset.portraitFallback
            } else if (!isPokemon && option.dataset.sprite && image.getAttribute('src') !== option.dataset.sprite) {
              image.src = option.dataset.sprite
            } else image.hidden = true
          })
          image.loading = 'lazy'
          image.src = source
          image.alt = ''
          image.width = image.height = isPokemon ? 52 : 32
          choice.prepend(image)
        }
        grid.append(choice)
      }
      dialog.append(header, search, grid)
      document.body.append(dialog)
      const refresh = pager(grid, 9)
      let active = []
      const update = () => {
        for (const card of grid.children) card.hidden = !normalized(card.textContent).includes(normalized(search.value.trim())) ||
          Boolean(active.length && !card.dataset.group.split(' ').some(group => active.includes(group)))
        refresh(true)
      }
      const groups = isPokemon ? [['dps', 'DPS'], ['support', l('Apoyo', 'Support')], ['bulky', l('Tanque', 'Tank')], ['control', 'Control']] :
        [['boost', l('Potenciadores', 'Boost items')], ['battle', l('Combate', 'Battle items')], ['berry', l('Bayas', 'Berries')], ['mega', l('Megapiedras', 'Mega Stones')]]
      filterBar(grid, [['', l('Todos', 'All')], ...groups.filter(([id]) => rows.some(option => option.dataset.group?.split(' ').includes(id)))], selected => { active = selected; update() }, 'tabs')
      search.addEventListener('input', update)
      dialog.addEventListener('close', () => { dialog.remove(); launch.focus() }, { once: true })
      dialog.showModal()
      search.focus()
    })
    launch.className = 'picker-launch'
    const update = () => {
      const option = select.selectedOptions[0]
      launch.textContent = select.value ? option?.textContent : (isPokemon ? l('Seleccionar Pokémon', 'Choose Pokémon') : l('Elegir objeto', 'Choose held item'))
      const portrait = select.closest('.live-companion')?.querySelector('.companion-portrait')
      if (portrait) {
        portrait.hidden = !option?.dataset.portrait
        portrait.alt = option?.textContent ?? ''
        if (option?.dataset.portrait) portrait.src = option.dataset.portrait
      }
    }
    select.hidden = true
    select.after(launch)
    select.addEventListener('change', update)
    const portrait = select.closest('.live-companion')?.querySelector('.companion-portrait')
    portrait?.addEventListener('error', () => {
      const fallback = select.selectedOptions[0]?.dataset.portraitFallback
      if (fallback && portrait.getAttribute('src') !== fallback) portrait.src = fallback
      else portrait.hidden = true
    })
    update()
  }
  function moves(grid) {
    const form = grid.closest('form')
    if (!form || grid.dataset.enhanced || grid.closest('.ultimate-slot')) return
    grid.dataset.enhanced = '1'
    form.classList.add('enhanced-moves')
    const tiles = [...grid.children]
    if (tiles.every(tile => tile.hasAttribute('data-move-power'))) grid.append(...tiles.sort((a, b) =>
      Number(b.dataset.movePower) - Number(a.dataset.movePower) || Number(a.dataset.moveCooldown) - Number(b.dataset.moveCooldown)))
    const refresh = pager(grid, 8, 'before')
    const choices = Array.from(grid.querySelectorAll('input[name="move"]'))
    if (!choices.length) return
    const ordered = (grid.dataset.activeMoves || '').split(' ').map(key => choices.find(input => input.value === key && input.checked)).filter(Boolean)
    const chosen = [...new Set([...ordered, ...choices.filter(input => input.checked)])].slice(0, 4)
    while (chosen.length < 4) chosen.push(null)
    const layout = document.createElement('section')
    layout.className = 'active-loadout'
    const left = document.createElement('div')
    const title = document.createElement('h3')
    title.textContent = l('Ataques activos', 'Active moves')
    const slots = document.createElement('div')
    slots.className = 'active-moves'
    let active = Math.max(0, chosen.indexOf(null))
    const remove = button(l('Quitar ataque', 'Remove move'), () => { chosen[active] = null; update(true) })
    left.append(title, slots, remove)
    layout.append(left)
    const ultimate = form.querySelector('[name="ultimate"]')
    if (ultimate?.tagName === 'SELECT') {
      const panel = document.createElement('div')
      const label = document.createElement('h3')
      label.textContent = l('Definitivo activo', 'Active ultimate')
      panel.append(label)
      const updateUltimate = () => {
        for (const option of panel.querySelectorAll('button')) option.setAttribute('aria-pressed', String(option.dataset.value === ultimate.value))
      }
      for (const option of ultimate.options) {
        const pick = button(option.textContent, () => {
          ultimate.value = option.value
          ultimate.dispatchEvent(new Event('change', { bubbles: true }))
          updateUltimate()
        })
        pick.dataset.value = option.value
        panel.append(pick)
      }
      ultimate.hidden = true
      ultimate.closest('.ultimate-slot, label')?.setAttribute('hidden', '')
      panel.className = 'active-ultimate portal-filters'
      updateUltimate()
      layout.append(panel)
    }
    if (ultimate?.tagName !== 'SELECT') {
      const existing = form.querySelector('.ultimate-slot')
      if (existing) layout.append(existing)
    }
    const available = document.createElement('h3')
    available.textContent = l('Ataques disponibles', 'Available moves')
    const filters = form.querySelector('.move-tabs')
    if (filters) filters.before(layout, available)
    else grid.before(layout, available)
    const slotButtons = chosen.map((_, index) => button('', () => { active = index; update() }))
    slots.append(...slotButtons)
    function update(notify = false) {
      for (const [index, target] of slotButtons.entries()) {
        const input = chosen[index]
        target.replaceChildren(input ? input.parentElement.querySelector('.move-title').cloneNode(true) :
          document.createTextNode(l('Puesto libre', 'Open slot') + ' ' + (index + 1)))
        target.setAttribute('aria-pressed', String(index === active))
      }
      remove.disabled = !chosen[active] || chosen.filter(Boolean).length <= 1
      if (!notify) return
      for (const input of choices) input.checked = chosen.includes(input)
      choices[0].dispatchEvent(new Event('change', { bubbles: true }))
    }
    for (const input of choices) {
      const card = input.parentElement
      card.setAttribute('role', 'button')
      card.tabIndex = 0
      input.tabIndex = -1
      const pick = event => {
        event.preventDefault()
        const existing = chosen.indexOf(input)
        if (existing >= 0) active = existing
        else chosen[active] = input
        update(true)
      }
      card.addEventListener('click', pick)
      card.addEventListener('keydown', event => { if (event.key === ' ' || event.key === 'Enter') pick(event) })
    }
    form.addEventListener('formdata', event => {
      event.formData.delete('move')
      for (const input of chosen) if (input) event.formData.append('move', input.value)
    })
    form.addEventListener('portal:move-filtered', () => refresh(true))
    update()
  }
  function initialize() {
    for (const select of document.querySelectorAll('select[data-picker]')) picker(select)
    for (const grid of document.querySelectorAll('.move-options')) moves(grid)
  }
  for (const nav of document.querySelectorAll('[data-local-nav]')) {
    const key = nav.dataset.localNav
    const links = [...nav.querySelectorAll('[data-panel]')]
    const panels = [...nav.parentElement.querySelectorAll('[data-panel-slot]')]
    function select(id) {
      if (!links.some(link => link.dataset.panel === id)) id = nav.dataset.defaultPanel
      for (const link of links) {
        if (link.dataset.panel === id) link.setAttribute('aria-current', 'page')
        else link.removeAttribute('aria-current')
      }
      for (const panel of panels) panel.hidden = panel.dataset.panelSlot !== id
    }
    nav.addEventListener('click', event => {
      const link = event.target.closest('[data-panel]')
      if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      event.preventDefault()
      if (link.hasAttribute('aria-current')) return
      const target = new URL(location.href)
      target.searchParams.set(key, link.dataset.panel)
      history.pushState(history.state, '', target)
      select(link.dataset.panel)
    })
    window.addEventListener('popstate', () => select(new URL(location.href).searchParams.get(key)))
  }
  const typeNames = l('Normal,Lucha,Volador,Veneno,Tierra,Roca,Bicho,Fantasma,Acero,Fuego,Agua,Planta,Eléctrico,Psíquico,Hielo,Dragón,Siniestro,Hada',
    'Normal,Fighting,Flying,Poison,Ground,Rock,Bug,Ghost,Steel,Fire,Water,Grass,Electric,Psychic,Ice,Dragon,Dark,Fairy').split(',')
  const types = 'normal fighting flying poison ground rock bug ghost steel fire water grass electric psychic ice dragon dark fairy'.split(' ')
  const typeEntries = types.map((id, index) => [id, typeNames[index],
    'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/types/generation-viii/sword-shield/small/' + (index + 1) + '.png'])
  for (const grid of document.querySelectorAll('[data-portal-page], [data-type-selector]')) {
    const refresh = grid.dataset.portalPage ? pager(grid, Number(grid.dataset.portalPage), grid.hasAttribute('data-wiki-categories') ? 'before' : 'after') : () => {}
    const groups = grid.dataset.groups?.split('|').map(entry => entry.split(':'))
    const wiki = grid.hasAttribute('data-wiki-categories')
    const filters = wiki ? grid.closest('.wiki')?.querySelector('.wiki-filters') : null
    const dex = grid.hasAttribute('data-dex-community')
    let active = dex ? types : [], categories = []
    const update = () => {
      const query = normalized(filters?.elements.q.value.trim() ?? '')
      const role = filters?.elements.funcion?.value
      const range = filters?.elements.alcance.value
      for (const card of grid.children) {
        const matches = (values, selected) => !selected.length || values?.split(' ').some(value => selected.includes(value))
        const typeMatches = dex ? (active.length === types.length || card.dataset.group.split(' ').some(type => active.includes(type))) : matches(card.dataset.group, active)
        card.toggleAttribute('data-type-hidden', !typeMatches || !matches(card.dataset.category, categories) ||
          Boolean(query && !normalized(card.dataset.search || '').includes(query)) ||
          Boolean(role && !matches(card.dataset.roles, [role])) || Boolean(range && card.dataset.range !== range))
      }
      refresh(true)
    }
    filterBar(grid, groups?.filter(([id]) => [...grid.children].some(card => card.dataset.group === id)) || typeEntries,
      selected => { active = selected; update() }, groups ? 'tabs' : dex ? 'exclude' : 'include')
    if (filters) {
      filters.querySelector('button').hidden = true
      filters.addEventListener('submit', event => { event.preventDefault(); update() })
      filters.addEventListener('input', update)
      filters.addEventListener('change', update)
      update()
    }
    if (wiki) filterBar(grid, [['', l('Todos', 'All')],
      ['physical', l('⚔ Físico', '⚔ Physical')], ['special', l('✦ Especial', '✦ Special')],
      ['status', l('◇ Estado', '◇ Status')], ['support', l('✚ Apoyo', '✚ Support')],
      ['adaptive', l('↔ Adaptativo', '↔ Adaptive')], ['ultimate', l('★ Definitivo', '★ Ultimate')]
    ], selected => { categories = selected; update() }, 'tabs')
    if (!grid.dataset.portalPage) new MutationObserver(update).observe(grid, { childList: true })
  }
  initialize()
  document.documentElement.setAttribute('data-portal-ready', '')
  const team = document.querySelector('.team-grid')
  if (team) new MutationObserver(initialize).observe(team, { subtree: true, childList: true })
})()`
