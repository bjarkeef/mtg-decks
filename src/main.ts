import './style.css'
import { decks, deckById, type Deck, type DeckCard } from './decks'
import { loadCards, getCard, symbols, keyOf, type Card } from './scryfall'
import { site, price, money as fmt, editUrl, newDeckUrl, type Currency } from './config'
import { toManabox } from './manabox'

const app = document.getElementById('app')!
const $ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector(sel) as T
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches

// ---------- preferences ----------
const pref = {
  get<T>(k: string, d: T): T { try { const v = localStorage.getItem('pref:' + k); return v == null ? d : JSON.parse(v) } catch { return d } },
  set(k: string, v: unknown) { try { localStorage.setItem('pref:' + k, JSON.stringify(v)) } catch { /* ignore */ } },
}
let currency: Currency = pref.get('currency', site.currencies[0])
if (!site.currencies.includes(currency)) currency = site.currencies[0]
const money = (v: number) => fmt(v, currency)
const priceOf = (c: Card | undefined, foil = false) => price(c, currency, foil)

// ---------- colours ----------
const WUBRG = ['W', 'U', 'B', 'R', 'G']
const HUE: Record<string, string> = { W: '#e8dcb0', U: '#4a90d9', B: '#8b6fa8', R: '#e0603f', G: '#4caf6e', C: '#a9a9b8' }
const NAME: Record<string, string> = { W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green', C: 'Colorless' }
function identity(d: Deck): string[] {
  const set = new Set<string>()
  d.commanders.forEach(c => getCard(c)?.color_identity.forEach(x => set.add(x)))
  const out = WUBRG.filter(c => set.has(c))
  return out.length ? out : ['C']
}
function themeVars(cols: string[]) {
  const a = HUE[cols[0]], b = HUE[cols[cols.length - 1]], c = HUE[cols[Math.floor(cols.length / 2)]]
  return `--c1:${a};--c2:${c};--c3:${b}`
}
const pips = (cols: string[]) => cols.map(c => `<img class="ms" src="https://svgs.scryfall.io/card-symbols/${c}.svg" alt="${NAME[c]}" title="${NAME[c]}">`).join('')

// ---------- deck maths ----------
const isLand = (c?: Card) => !!c && /\bLand\b/.test(c.faces[0].type_line)
function deckStats(d: Deck) {
  let value = 0, need = 0, priced = 0, have = 0, ordered = 0, cmcSum = 0, nonLand = 0
  const curve = new Array(8).fill(0)
  const types: Record<string, number> = {}
  const colorPips: Record<string, number> = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 }
  for (const dc of d.cards) {
    const c = getCard(dc)
    if (dc.status === 'have') have += dc.qty
    if (dc.status === 'ordered') ordered += dc.qty
    if (!c) continue
    const p = priceOf(c)
    if (p != null) { value += p * dc.qty; priced++; if (dc.status !== 'have') need += p * dc.qty }
    const t = primaryType(c)
    types[t] = (types[t] || 0) + dc.qty
    if (!isLand(c)) {
      curve[Math.min(7, Math.floor(c.cmc))] += dc.qty
      cmcSum += c.cmc * dc.qty; nonLand += dc.qty
      for (const m of (c.mana_cost.match(/\{[^}]+\}/g) || [])) {
        for (const col of [...'WUBRGC']) if (m.includes(col)) colorPips[col] += dc.qty
      }
    }
  }
  return { value, need, priced, have, ordered, curve, types, colorPips, avg: nonLand ? cmcSum / nonLand : 0 }
}
const TYPES = ['Creature', 'Planeswalker', 'Battle', 'Instant', 'Sorcery', 'Artifact', 'Enchantment', 'Land']
function primaryType(c: Card) {
  const t = c.faces[0].type_line.split('—')[0]
  return TYPES.find(x => t.includes(x)) || 'Other'
}

// ---------- router ----------
type Route = { page: 'home' } | { page: 'deck'; id: string } | { page: 'about' } | { page: 'banner' }
function route(): Route {
  const h = location.hash.replace(/^#\/?/, '')
  const [p, id] = h.split('/')
  if (p === 'deck' && id && deckById(decodeURIComponent(id))) return { page: 'deck', id: decodeURIComponent(id) }
  if (p === 'about') return { page: 'about' }
  if (p === 'banner') return { page: 'banner' }
  return { page: 'home' }
}
let renderToken = 0
let firstRender = true
function navigate() {
  const go = () => { renderToken++; document.querySelector('.hover-preview')?.remove(); if (dlg.open) dlg.close(); const r = route(); r.page === 'deck' ? renderDeck(deckById(r.id)!) : r.page === 'about' ? renderAbout() : r.page === 'banner' ? renderBanner() : renderHome(); window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior }) }
  const vt = (document as any).startViewTransition
  if (!vt || reduced || firstRender) { firstRender = false; return go() }
  const t = vt.call(document, go)
  // A transition can be skipped (e.g. tab hidden); the page still renders, so ignore that.
  ;[t.ready, t.finished, t.updateCallbackDone].forEach((p: Promise<void> | undefined) => p?.catch(() => {}))
}
addEventListener('hashchange', navigate)

// ---------- shared UI ----------
function topbar(extra = '') {
  return `<header class="topbar"><a class="brand" href="#/"><span class="sigil" aria-hidden="true"></span>${esc(site.title)}</a>
  <nav>${extra}${site.currencies.length > 1 ? `<button class="chip" id="cur" title="Switch currency">${currency}</button>` : ''}<a class="chip" href="#/about">Add a deck</a></nav></header>`
}
function wireTopbar(rerender: () => void) {
  $('#cur')?.addEventListener('click', () => { currency = site.currencies[(site.currencies.indexOf(currency) + 1) % site.currencies.length]; pref.set('currency', currency); rerender() })
}
function reveal(root: ParentNode = document) {
  if (reduced || !('IntersectionObserver' in window)) { root.querySelectorAll('.rv').forEach(e => e.classList.add('in')); return }
  // Stagger only within each batch that scrolls into view, so late items never lag.
  const io = new IntersectionObserver(es => es.filter(e => e.isIntersecting).forEach((e, k) => {
    const el = e.target as HTMLElement
    el.style.setProperty('--i', String(Math.min(k, 12)))
    el.classList.add('in'); io.unobserve(el)
  }), { rootMargin: '0px 0px -40px 0px' })
  root.querySelectorAll('.rv:not(.in)').forEach(e => io.observe(e))
}
function tilt(root: ParentNode) {
  if (reduced || matchMedia('(hover: none)').matches) return
  root.querySelectorAll<HTMLElement>('[data-tilt]').forEach(el => {
    el.addEventListener('pointermove', e => {
      const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height
      el.style.setProperty('--rx', `${(0.5 - y) * 14}deg`); el.style.setProperty('--ry', `${(x - 0.5) * 16}deg`)
      el.style.setProperty('--mx', `${x * 100}%`); el.style.setProperty('--my', `${y * 100}%`)
    })
    el.addEventListener('pointerleave', () => { el.style.removeProperty('--rx'); el.style.removeProperty('--ry') })
  })
}
let toastT = 0
function toast(msg: string) {
  let t = $('#toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.append(t) }
  t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = window.setTimeout(() => t.classList.remove('on'), 2200)
}

// ---------- home ----------
// The page is built once. Data that arrives later (prices) is patched into the
// existing tiles, so the entrance animation runs exactly once.
function renderHome() {
  const token = renderToken
  const live = () => token === renderToken
  const totalCards = decks.reduce((a, d) => a + d.size, 0)
  app.innerHTML = `${topbar()}
  <section class="hero-home">
    ${site.eyebrow ? `<p class="eyebrow">${esc(site.eyebrow)}</p>` : ''}
    <h1>${esc(site.title)}</h1>
    <p class="lede">${decks.length} ${decks.length === 1 ? 'deck' : 'decks'} · ${totalCards.toLocaleString('en-US')} cards. ${esc(site.intro)}</p>
    <div class="totals" id="totals"></div>
  </section>
  <main class="deck-grid" id="grid">${decks.length ? decks.map(() => '<div class="deck-tile skeleton" aria-hidden="true"></div>').join('') : `<p class="empty">No decks yet. <a href="#/about">Add your first one.</a></p>`}</main>
  <footer class="foot">Card images and prices from <a href="https://scryfall.com" target="_blank" rel="noopener">Scryfall</a>. Not affiliated with Wizards of the Coast.</footer>`
  const patchMeta = () => {
    decks.forEach(d => {
      const m = app.querySelector(`.deck-tile[data-id="${CSS.escape(d.id)}"] .meta`)
      if (m) m.innerHTML = tileMeta(d)
    })
    if (!decks.length || !decks.every(d => d.cards.every(c => getCard(c)))) return
    const all = decks.map(deckStats)
    const value = all.reduce((a, s) => a + s.value, 0), need = all.reduce((a, s) => a + s.need, 0)
    const have = all.reduce((a, s) => a + s.have, 0)
    const t = $('#totals')
    t.innerHTML = `<div><b>${money(value)}</b><span>total value</span></div><div><b>${have.toLocaleString('en-US')}<small>/${totalCards.toLocaleString('en-US')}</small></b><span>cards owned</span></div><div><b>${money(need)}</b><span>left to buy</span></div>`
    t.classList.add('in')
  }
  wireTopbar(patchMeta)
  if (!decks.length) return
  const paint = () => {
    const grid = $('#grid')
    grid.innerHTML = decks.map((d, i) => deckTile(d, i)).join('')
    reveal(grid); tilt(grid)
  }
  const commanders = decks.flatMap(d => d.commanders)
  const ready = commanders.every(c => getCard(c))
  if (ready) paint()
  loadCards(commanders)
    .then(() => { if (live() && !ready) paint() })
    .then(() => loadCards(decks.flatMap(d => d.cards), () => live() && patchMeta()))
    .then(() => live() && patchMeta())
}
function tileMeta(d: Deck) {
  const s = deckStats(d)
  const priced = d.cards.every(c => getCard(c))
  return `<span>${d.size} cards</span><span class="price ${priced ? 'in' : ''}">${priced ? money(s.value) : '&nbsp;'}</span><span>${s.have}/${d.size} owned</span>`
}
function deckTile(d: Deck, i: number) {
  const cmd = getCard(d.commanders[0])
  const art = cmd?.faces[0].art
  const cols = identity(d)
  return `<a class="deck-tile rv" data-id="${esc(d.id)}" href="#/deck/${encodeURIComponent(d.id)}" style="--i:${i};${themeVars(cols)}" data-tilt>
    <div class="clip">
      <div class="art">${art ? `<img src="${esc(art)}" alt="" decoding="async">` : ''}</div>
      <div class="shade"></div><div class="sheen"></div>
    </div>
    <div class="body">
      <div class="pips">${cmd ? pips(cols) : ''}</div>
      <h2>${esc(d.name)}</h2>
      ${d.commanders.length > 1 || d.commanders[0]?.name !== d.name ? `<p class="cmdr">${esc(d.commanders.map(c => c.name).join(' + '))}</p>` : ''}
      ${d.tagline ? `<p class="tag">${esc(d.tagline)}</p>` : ''}
      <div class="meta">${tileMeta(d)}</div>
    </div></a>`
}

// ---------- deck ----------
type Group = 'section' | 'type' | 'cmc'
type View = 'grid' | 'list'
type Own = 'all' | 'need' | 'ordered' | 'have'
const state = {
  group: pref.get<Group>('group', 'section'),
  view: pref.get<View>('view', 'grid'),
  own: 'all' as Own,
  showOwnership: pref.get('ownership', false),
  q: '',
}

// Built in three steps, each run once: the hero (needs only the commander), then
// stats, charts and cards once the whole list has loaded. Filters, search and
// currency changes only redraw the part they affect.
function renderDeck(d: Deck) {
  const token = renderToken
  const live = () => token === renderToken
  let order: DeckCard[] = []
  let loaded = d.cards.every(c => getCard(c))
  let root: HTMLElement

  const shell = () => {
    const cmd = getCard(d.commanders[0])
    const cols = cmd ? identity(d) : ['C']
    app.innerHTML = `${topbar('<a class="chip" href="#/">← All decks</a>')}
    <div class="deck" id="deck" style="${themeVars(cols)}">
      <section class="deck-hero">
        <div class="hero-art">${cmd?.faces[0].art ? `<img src="${esc(cmd.faces[0].art)}" alt="">` : ''}</div>
        <div class="hero-inner">
          <div class="hero-cards">${d.commanders.map((c, i) => { const cc = getCard(c); return `<button class="cmd-card" data-tilt data-key="${esc(keyOf(c))}" style="--i:${i}" aria-label="Open ${esc(c.name)}"><span class="clip">${cc?.faces[0].img ? `<img src="${esc(cc.faces[0].large)}" alt="${esc(c.name)}">` : `<span class="ph">${esc(c.name)}</span>`}<span class="sheen"></span></span></button>` }).join('')}</div>
          <div class="hero-text">
            <p class="eyebrow">${cmd ? pips(cols) : ''} Commander deck</p>
            <h1>${esc(d.name)}</h1>
            ${d.tagline ? `<p class="lede">${esc(d.tagline)}</p>` : ''}
            <div class="stats" id="stats"></div>
          </div>
        </div>
      </section>
      <section class="analytics" id="analytics">${'<div class="panel skeleton"></div>'.repeat(3)}</section>
      <div class="toolbar" id="toolbar">
        <input type="search" id="q" placeholder="Search cards, types, rules text…" value="${esc(state.q)}" aria-label="Search this deck">
        <div class="seg" data-k="group" role="group" aria-label="Group by">${seg([['section', 'Sections'], ['type', 'Type'], ['cmc', 'Mana value']], state.group)}</div>
        <div class="seg" data-k="view" role="group" aria-label="View">${seg([['grid', 'Cards'], ['list', 'List']], state.view)}</div>
        <button class="chip ${state.showOwnership ? 'on' : ''}" id="ownT" aria-pressed="${state.showOwnership}">Collection mode</button>
        <div class="seg ${state.showOwnership ? '' : 'hide'}" data-k="own" role="group" aria-label="Ownership">${seg([['all', 'All'], ['need', 'Need'], ['ordered', 'Ordered'], ['have', 'Have']], state.own)}</div>
        <div class="spacer"></div>
        <details class="menu" id="copyMenu">
          <summary class="chip">Copy <span aria-hidden="true">▾</span></summary>
          <div class="menu-list" role="menu">
            <button role="menuitem" data-copy="all">Deck list<small>Every card, one per line</small></button>
            <button role="menuitem" data-copy="need">Shopping list<small>Cards you don't have yet</small></button>
            <button role="menuitem" data-copy="manabox">For ManaBox<small>Import it in the app as text</small></button>
          </div>
        </details>
        ${editUrl(d.id) ? `<a class="chip" href="${esc(editUrl(d.id))}" target="_blank" rel="noopener">Edit deck ↗</a>` : ''}
      </div>
      <main id="cards" class="cards">${loaded ? '' : `<div class="grid">${'<div class="card skeleton"></div>'.repeat(Math.min(12, d.cards.length))}</div>`}</main>
    </div>`
    root = $('#deck')
    wireTopbar(() => { drawStats(); drawCards(false) })
    wireDeck()
    tilt(root.querySelector('.hero-cards')!)
    drawStats()
  }

  const drawStats = () => {
    const s = deckStats(d)
    const pct = Math.round(s.have / d.size * 100)
    $('#stats').innerHTML = `
      <div><b>${d.size}</b><span>cards</span></div>
      <div><b>${loaded ? money(s.value) : '<i class="dots"></i>'}</b><span>deck value</span></div>
      <div><b>${loaded ? s.avg.toFixed(2) : '<i class="dots"></i>'}</b><span>avg mana value</span></div>
      <div class="own"><b>${s.have}<small>/${d.size}</small></b><span>owned${s.ordered ? ` · ${s.ordered} ordered` : ''}</span><i style="--p:${pct}%"></i></div>
      ${loaded && s.need > 0 ? `<div><b>${money(s.need)}</b><span>left to buy</span></div>` : ''}`
  }

  const drawAnalytics = () => {
    const s = deckStats(d)
    const mx = Math.max(1, ...s.curve)
    const pipTotal = Object.values(s.colorPips).reduce((a, b) => a + b, 0) || 1
    const typeMax = Math.max(1, ...Object.values(s.types))
    const el = $('#analytics')
    el.innerHTML = `
      <div class="panel"><h3>Mana curve</h3><div class="curve">${s.curve.map((v, i) => `<div class="bar" title="${v} cards at ${i}${i === 7 ? '+' : ''}"><em>${v || ''}</em><i style="--h:${v / mx * 100}%;--d:${i * 60}ms"></i><span>${i}${i === 7 ? '+' : ''}</span></div>`).join('')}</div></div>
      <div class="panel"><h3>Types</h3><div class="types">${TYPES.concat('Other').filter(t => s.types[t]).map((t, i) => `<div class="trow"><span>${t}</span><i style="--w:${s.types[t] / typeMax * 100}%;--d:${i * 50}ms"></i><b>${s.types[t]}</b></div>`).join('')}</div></div>
      <div class="panel"><h3>Colour pips</h3><div class="pie-wrap">${donut(s.colorPips, pipTotal)}
        <div class="piplegend">${Object.entries(s.colorPips).filter(([, v]) => v).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<span><img class="ms" src="https://svgs.scryfall.io/card-symbols/${k}.svg" alt="${NAME[k]}"> <b>${Math.round(v / pipTotal * 100)}%</b> <small>${v} pips</small></span>`).join('')}</div></div></div>`
    // Two frames so the zero-height state paints before the bars grow.
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('go')))
  }

  const drawCards = (animate: boolean) => {
    if (!loaded) return
    const q = state.q.trim().toLowerCase()
    const match = (dc: DeckCard) => {
      if (state.showOwnership && state.own !== 'all' && dc.status !== state.own) return false
      if (!q) return true
      const c = getCard(dc)
      const hay = [dc.name, dc.section, c?.type_line, ...(c?.faces.map(f => f.oracle_text) || [])].join(' ').toLowerCase()
      return hay.includes(q)
    }
    const shown = d.cards.filter(match)
    const groups = new Map<string, DeckCard[]>()
    const keyFor = (dc: DeckCard) => {
      const c = getCard(dc)
      if (state.group === 'section') return dc.section
      if (!c) return 'Other'
      if (state.group === 'type') return /^commanders?$/i.test(dc.section) ? 'Commander' : primaryType(c)
      return isLand(c) ? 'Lands' : `${Math.min(7, Math.floor(c.cmc))}${c.cmc >= 7 ? '+' : ''} mana`
    }
    const groupOrder = state.group === 'section' ? d.sections
      : state.group === 'type' ? ['Commander', ...TYPES.slice(0, -1), 'Other', 'Land']
      : [...Array(8)].map((_, i) => `${i}${i === 7 ? '+' : ''} mana`).concat('Lands')
    for (const g of groupOrder) groups.set(g, [])
    for (const dc of shown) { const k = keyFor(dc); if (!groups.has(k)) groups.set(k, []); groups.get(k)!.push(dc) }
    const sortFn = (a: DeckCard, b: DeckCard) => {
      const ca = getCard(a), cb = getCard(b)
      return (ca?.cmc ?? 99) - (cb?.cmc ?? 99) || a.name.localeCompare(b.name)
    }
    order = []
    let i = 0
    const html = [...groups].filter(([, cs]) => cs.length).map(([g, cs]) => {
      cs.sort(sortFn); order.push(...cs)
      const n = cs.reduce((a, c) => a + c.qty, 0)
      const val = cs.reduce((a, c) => a + (priceOf(getCard(c)) ?? 0) * c.qty, 0)
      return `<section class="group"><h2>${esc(g)}<span>${n} · ${money(val)}</span></h2>
        ${state.view === 'grid'
          ? `<div class="grid">${cs.map(dc => tile(dc, i++)).join('')}</div>`
          : `<div class="list">${cs.map(dc => row(dc, i++)).join('')}</div>`}</section>`
    }).join('')
    const box = $('#cards')
    box.classList.toggle('animate', animate)
    box.innerHTML = html || `<p class="empty">No cards match${q ? ` “${esc(state.q.trim())}”` : ''}.</p>`
    if (animate) reveal(box)
    tilt(box)
  }

  const tile = (dc: DeckCard, i: number) => {
    const c = getCard(dc)
    const own = state.showOwnership ? ` own-${dc.status}` : ''
    return `<button class="card rv${own}" style="--i:${i % 18}" data-key="${esc(keyOf(dc))}" data-tilt aria-label="${esc(dc.name)}">
      <span class="clip">${c?.faces[0].img ? `<img src="${esc(c.faces[0].img)}" alt="" loading="lazy" decoding="async">` : `<span class="ph">${esc(dc.name)}</span>`}<span class="sheen"></span></span>
      ${dc.qty > 1 ? `<span class="qty">×${dc.qty}</span>` : ''}
      ${state.showOwnership && dc.status !== 'have' ? `<span class="badge ${dc.status}">${dc.status === 'need' ? 'Need' : 'Ordered'}</span>` : ''}
    </button>`
  }
  const row = (dc: DeckCard, i: number) => {
    const c = getCard(dc)
    const own = state.showOwnership ? ` own-${dc.status}` : ''
    return `<button class="row rv${own}" style="--i:${i % 24}" data-key="${esc(keyOf(dc))}">
      <span class="q">${dc.qty}</span>
      <span class="n">${esc(dc.name)}${state.showOwnership && dc.status !== 'have' ? ` <em class="badge ${dc.status}">${dc.status}</em>` : ''}</span>
      <span class="t">${esc(c?.type_line ?? '')}</span>
      <span class="m">${symbols(c?.mana_cost ?? '')}</span>
      <span class="p">${priceOf(c) != null ? money(priceOf(c)! * dc.qty) : '–'}</span>
    </button>`
  }

  const wireDeck = () => {
    let qt = 0
    $('#q').addEventListener('input', e => { state.q = (e.target as HTMLInputElement).value; clearTimeout(qt); qt = window.setTimeout(() => drawCards(false), 120) })
    root.querySelectorAll<HTMLElement>('.seg').forEach(sg => sg.addEventListener('click', e => {
      const b = (e.target as HTMLElement).closest('button'); if (!b || b.getAttribute('aria-pressed') === 'true') return
      const k = sg.dataset.k as 'group' | 'view' | 'own'
      ;(state as any)[k] = b.dataset.v
      if (k !== 'own') pref.set(k, b.dataset.v)
      sg.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b)))
      drawCards(false)
    }))
    $('#ownT').addEventListener('click', () => {
      state.showOwnership = !state.showOwnership; pref.set('ownership', state.showOwnership)
      if (!state.showOwnership) state.own = 'all'
      $('#ownT').classList.toggle('on', state.showOwnership); $('#ownT').setAttribute('aria-pressed', String(state.showOwnership))
      const own = root.querySelector('.seg[data-k=own]')!
      own.classList.toggle('hide', !state.showOwnership)
      own.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String((x as HTMLElement).dataset.v === state.own)))
      drawCards(false)
    })
    const copy = (needOnly: boolean) => {
      const lines = d.cards.filter(c => !needOnly || c.status !== 'have').map(c => `${c.qty} ${c.name}`)
      navigator.clipboard.writeText(lines.join('\n')).then(() => toast(`Copied ${lines.length} lines`), () => toast('Copy was blocked by the browser'))
    }
    const menu = $('#copyMenu') as HTMLDetailsElement
    menu.addEventListener('click', e => {
      const kind = (e.target as HTMLElement).closest<HTMLElement>('[data-copy]')?.dataset.copy; if (!kind) return
      menu.open = false
      if (kind === 'manabox') navigator.clipboard.writeText(toManabox(d)).then(() => toast('Copied. In ManaBox, import it as text'), () => toast('Copy was blocked by the browser'))
      else copy(kind === 'need')
    })
    const closeMenu = (e: Event) => {
      if (!menu.isConnected) return document.removeEventListener('click', closeMenu)
      if (menu.open && !menu.contains(e.target as Node)) menu.open = false
    }
    document.addEventListener('click', closeMenu)
    menu.addEventListener('keydown', e => { if (e.key === 'Escape' && menu.open) { menu.open = false; menu.querySelector('summary')!.focus() } })
    root.addEventListener('click', e => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-key]'); if (!b || !loaded && !b.classList.contains('cmd-card')) return
      const list = b.classList.contains('cmd-card') ? d.commanders : order
      openCard(list, Math.max(0, list.findIndex(c => keyOf(c) === b.dataset.key)))
    })
    // Floating card preview in list view
    document.querySelector('.hover-preview')?.remove()
    const pv = document.createElement('img'); pv.className = 'hover-preview'; pv.alt = ''; document.body.append(pv)
    const cards = $('#cards')
    cards.addEventListener('pointermove', e => {
      const r = (e.target as HTMLElement).closest<HTMLElement>('.row')
      if (!r || matchMedia('(hover: none)').matches) { pv.classList.remove('on'); return }
      const dc = d.cards.find(c => keyOf(c) === r.dataset.key); const c = dc && getCard(dc)
      if (!c?.faces[0].img) { pv.classList.remove('on'); return }
      if (pv.getAttribute('src') !== c.faces[0].img) pv.src = c.faces[0].img
      const x = Math.min(e.clientX + 24, innerWidth - 270), y = Math.min(Math.max(10, e.clientY - 170), innerHeight - 360)
      pv.style.transform = `translate(${x}px,${y}px)`; pv.classList.add('on')
    })
    cards.addEventListener('pointerleave', () => pv.classList.remove('on'))
  }

  const finish = () => { drawStats(); drawAnalytics(); drawCards(true) }

  const start = () => {
    shell()
    if (loaded) return finish()
    loadCards(d.cards).then(() => { if (!live()) return; loaded = true; finish() })
  }
  // The hero needs the commander's art and colours, so fetch that first (one small request).
  if (d.commanders.every(c => getCard(c))) start()
  else {
    app.innerHTML = `${topbar('<a class="chip" href="#/">← All decks</a>')}<div class="page-loader"><span></span></div>`
    loadCards(d.commanders).then(() => live() && start())
  }
}

// Colour split as a donut. Each slice is a stroked circle offset around the ring; they sweep in when .go is set.
function donut(parts: Record<string, number>, total: number) {
  const C = 2 * Math.PI * 42
  let at = 0
  const slices = Object.entries(parts).filter(([, v]) => v).map(([k, v], i) => {
    const len = v / total * C
    const el = `<circle r="42" cx="60" cy="60" style="--len:${len.toFixed(2)};--gap:${(C - len).toFixed(2)};--off:${(-at).toFixed(2)};--d:${i * 120}ms;stroke:${HUE[k]}"><title>${NAME[k]}: ${v}</title></circle>`
    at += len
    return el
  }).join('')
  return `<svg class="donut" viewBox="0 0 120 120" role="img" aria-label="Colour split">${slices}</svg>`
}

function seg(opts: [string, string][], cur: string) {
  return opts.map(([v, l]) => `<button data-v="${v}" aria-pressed="${v === cur}">${l}</button>`).join('')
}

// ---------- card viewer ----------
const dlg = document.createElement('dialog')
dlg.className = 'viewer'
document.body.append(dlg)
let vList: DeckCard[] = [], vIdx = 0, vFace = 0
function openCard(list: DeckCard[], idx: number) {
  vList = list; vIdx = idx; vFace = 0
  drawViewer()
  if (!dlg.open) dlg.showModal()
}
function drawViewer() {
  const dc = vList[vIdx]; const c = getCard(dc)
  const f = c?.faces[vFace] ?? c?.faces[0]
  const img = c?.flips ? c.faces[vFace].large : c?.faces[0].large
  dlg.innerHTML = `<div class="v-wrap">
    <button class="v-x" aria-label="Close">✕</button>
    <div class="v-art"><div class="v-card" data-tilt><span class="clip">${img ? `<img src="${esc(img)}" alt="${esc(f?.name ?? dc.name)}">` : `<span class="ph">${esc(dc.name)}</span>`}<span class="sheen"></span></span></div>
      ${c && c.faces.length > 1 ? `<button class="chip v-flip">↻ ${c.flips ? 'Flip card' : 'Other half'}</button>` : ''}</div>
    <div class="v-info">
      <p class="eyebrow">${esc(dc.section)}${dc.qty > 1 ? ` · ×${dc.qty}` : ''}</p>
      <h2>${esc(f?.name ?? dc.name)} <span class="cost">${symbols(f?.mana_cost ?? '')}</span></h2>
      <p class="type">${esc(f?.type_line ?? '')}</p>
      <div class="oracle">${(f?.oracle_text ?? '').split('\n').map(p => `<p>${symbols(esc(p).replace(/\(([^)]+)\)/g, '<i>($1)</i>'), 'ms sm')}</p>`).join('')}</div>
      ${f?.power ? `<p class="pt">${esc(f.power)}/${esc(f.toughness)}</p>` : f?.loyalty ? `<p class="pt">Loyalty ${esc(f.loyalty)}</p>` : ''}
      <dl class="facts">
        <div><dt>Price</dt><dd>${priceOf(c) != null ? money(priceOf(c)!) : '–'}${priceOf(c, true) != null ? ` <small>· foil ${money(priceOf(c, true)!)}</small>` : ''}</dd></div>
        <div><dt>Printing</dt><dd>${esc(c?.set_name ?? '')} <small>#${esc(c?.cn ?? '')} · ${esc(c?.rarity ?? '')}</small></dd></div>
        <div><dt>Status</dt><dd class="st ${dc.status}">${dc.status === 'have' ? 'In collection' : dc.status === 'ordered' ? 'Ordered' : 'Need to buy'}</dd></div>
      </dl>
      <div class="links">${c?.uri ? `<a class="chip" href="${esc(c.uri)}" target="_blank" rel="noopener">Scryfall ↗</a>` : ''}${c?.cardmarket ? `<a class="chip" href="${esc(c.cardmarket)}" target="_blank" rel="noopener">Cardmarket ↗</a>` : ''}</div>
      <div class="v-nav"><button class="chip" data-step="-1" ${vIdx <= 0 ? 'disabled' : ''}>← Prev</button><span>${vIdx + 1} / ${vList.length}</span><button class="chip" data-step="1" ${vIdx >= vList.length - 1 ? 'disabled' : ''}>Next →</button></div>
    </div></div>`
  tilt(dlg)
}
dlg.addEventListener('click', e => {
  const t = e.target as HTMLElement
  if (t === dlg || t.closest('.v-x')) return dlg.close()
  const s = t.closest<HTMLElement>('[data-step]'); if (s) return step(Number(s.dataset.step))
  if (t.closest('.v-flip')) { vFace = vFace ? 0 : 1; drawViewer() }
})
dlg.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') step(-1); if (e.key === 'ArrowRight') step(1) })
function step(n: number) { const j = vIdx + n; if (j >= 0 && j < vList.length) { vIdx = j; vFace = 0; drawViewer() } }

// ---------- social preview ----------
// An unlinked 1280×640 page that the live-check workflow screenshots into
// docs/social-preview.png, so the repo's link preview always shows the current decks.
function renderBanner() {
  const cmds = decks.flatMap(d => d.commanders).slice(0, 5)
  const draw = () => {
    const n = cmds.length
    app.innerHTML = `<div class="banner">
      <div class="b-bg">${cmds.map(c => getCard(c)?.faces[0].art).filter(Boolean).slice(0, 3).map(a => `<img src="${esc(a)}" alt="">`).join('')}</div>
      <div class="b-text">
        <p class="eyebrow">${esc(site.eyebrow || 'Magic: The Gathering')}</p>
        <h1>${esc(site.title)}</h1>
        <p>Commander decks as plain text files.<br>Card art, prices and stats, live from Scryfall.</p>
        <div class="b-tags"><span>${decks.length} decks</span><span>TypeScript</span><span>GitHub Pages</span><span>No backend</span></div>
      </div>
      <div class="b-fan">${cmds.map((c, i) => { const cc = getCard(c); const mid = (n - 1) / 2; return cc?.faces[0].img ? `<img src="${esc(cc.faces[0].large)}" alt="" style="--r:${(i - mid) * 9}deg;--x:${(i - mid) * 92}px;--y:${Math.abs(i - mid) * 22}px;z-index:${10 - Math.round(Math.abs(i - mid))}">` : '' }).join('')}</div>
    </div>`
    document.body.classList.add('banner-ready')
  }
  loadCards(cmds).then(draw)
}

// ---------- about ----------
function renderAbout() {
  app.innerHTML = `${topbar('<a class="chip" href="#/">← All decks</a>')}
  <main class="about">
    <h1>Adding a deck</h1>
    <p>Every deck is one small text file in the <code>decks/</code> folder of the repository. Add a file, commit it, and the site rebuilds itself in about a minute. Card images, rules text and prices load live from Scryfall, so there are no images to store.</p>
    <pre><code>---
name: Thranduil, the Elvenking
tagline: The Woodland Realm goes wide.
order: 1
---

## Commander
1 Thranduil, the Elvenking (hob) 167 *have

## Ramp
1 Sol Ring
1 Arcane Signet (trc) 485 *ordered
8 Forest</code></pre>
    <ul>
      <li><b>## Headings</b> become the sections of the deck. A section named <b>Commander</b> sets the commander and the deck's colours.</li>
      <li><b>(set) 123</b> picks a specific printing. Leave it off to use the default art.</li>
      <li><b>*have</b> and <b>*ordered</b> track your collection. Cards without a mark count as still needed.</li>
      <li>A list exported from Moxfield or Archidekt in "1 Card Name (SET) 123" format pastes straight in.</li>
    </ul>
    <p>Using <a href="https://manabox.app" target="_blank" rel="noopener">ManaBox</a>? <b>Copy → For ManaBox</b> on each deck page copies the deck in a format the app imports. The repo also has scripts that import ManaBox decks and mark your ManaBox collection as collected.</p>
    <p>To mark a card as collected, change its line to end in <code>*have</code>. The <b>Edit deck</b> button on each deck page opens its file in GitHub's editor.</p>
    ${newDeckUrl() ? `<p><a class="chip on" href="${esc(newDeckUrl())}" target="_blank" rel="noopener">Create a new deck file on GitHub ↗</a></p>` : ''}
  </main>`
  wireTopbar(renderAbout)
}

navigate()
