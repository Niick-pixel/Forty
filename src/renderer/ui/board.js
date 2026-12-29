// A page made of cards you can move, resize, hide and add. Each card is a function of the page's
// data; it's only redrawn when its own part changed, and what you're typing stays where it is.
//   cards: { id: { name, part(d), draw(d, keep), actions?(d), w, h, bare?, whole?, must? } }
//   size(c): its own size now. sized: draw(d, keep, 'S' | 'M' | 'L') makes three drawings, and it's drawn again when the size changes.
//   group: where it is in the shelf of all cards.
//   w is in twentieths of the page, h in rows. whole: always full width, and as tall as it says.
// The page never scrolls and never has a bare corner: rows stretch, cards grow into the room that's left, and
// what doesn't fit is on the next page.
import { h, fill } from './dom.js';
import { iconButton, segmented } from './kit.js';
import { icon } from './icons.js';
import { motion } from './motion.js';
import { state } from '../state.js';
import { COLS, moveCard, sizeCard, pageOut, bestPages } from '../../shared/look.js';
import { pager } from './pages.js';
import { floatGlass } from './liquid/use.js';

const ROW = [36, 58]; // the smallest and tallest a row gets, gap included, in px
/** Small, medium or large, from the room a card has. A card may have its own edges: { S: [w, h], L: [w, h] }. */
const sizeOf = (T, w, hh) => { const S = T.sized?.S || [215, 135]; const L = T.sized?.L || [400, 330]; return w >= L[0] && hh >= L[1] ? 'L' : w < S[0] || hh < S[1] ? 'S' : 'M'; };
const narrow = (w) => (w <= 7 ? 10 : COLS);

/** Replaces a card's content but keeps what's being typed, and the cursor. */
function swap(el, content) {
  const typed = new Map([...el.querySelectorAll('[data-keep]')].filter((i) => i === document.activeElement || (i.value !== i.defaultValue && i.closest('form'))).map((i) => [i.dataset.keep, { v: i.value, on: i === document.activeElement, at: i.type === 'text' ? i.selectionStart : null }]));
  const focused = el.contains(document.activeElement) ? document.activeElement.getAttribute('aria-label') : null;
  const rolls = [...el.querySelectorAll('[data-roll]')].map((x) => x.textContent); const down = [...el.querySelectorAll('.scroll-in')].map((x) => x.scrollTop);
  fill(el, content);
  el.querySelectorAll('.scroll-in').forEach((x, i) => { if (down[i]) x.scrollTop = down[i]; });
  el.querySelectorAll('[data-roll]').forEach((x, i) => { const was = rolls[i]; if (was !== undefined && was !== x.textContent) motion.run([x], { translateY: [parseFloat(x.textContent) < parseFloat(was) ? -12 : 12, 0], opacity: [0.2, 1], duration: 180 }); });
  for (const i of el.querySelectorAll('[data-keep]')) { const k = typed.get(i.dataset.keep); if (k) { i.value = k.v; if (k.on) { i.focus(); if (k.at !== null) i.setSelectionRange(k.at, k.at); } } }
  if (focused && !el.contains(document.activeElement)) [...el.querySelectorAll('[aria-label]')].find((x) => x.getAttribute('aria-label') === focused)?.focus({ preventScroll: true });
}

/** Where a page's cards are, from settings. Pages with another home (Today) pass their own load and save. */
const stored = (id, first) => ({
  load: () => state.settings.boards[id] || first,
  save: async (list) => { state.settings = await window.api.setSettings({ boards: { [id]: list } }); },
});

export function makeBoard({ id, cards, first, load, save, surface = 'lg-card', least = ROW[0], groups = null, extra = null }) { // least: the smallest row its cards still fit in
  const own = stored(id, first); const read = load || own.load; const write = save || own.save;
  const grid = h('div', { class: 'tiles', 'data-board': id }); const panel = h('div', { class: 'board-panel' });
  const el = h('div', { class: 'board' }, panel, grid);
  const boxes = new Map(); let data = null; let editing = false; let arrived = false; let list = [];
  const done = h('button', { class: 'btn small customize', type: 'button', 'aria-pressed': 'false', onclick: () => edit(!editing) }, icon('sliders'), h('span', {}, 'Customize'));

  let shelf = false; let group = ''; let find = ''; let previews = []; const calm = () => { previews.forEach((k) => k.stop?.()); previews = []; };
  let pages = []; let at = 0; let row = ROW[0]; const me = {};
  const spanOf = (o) => { const T = cards[o.id]; const c = T.size ? { ...o, ...T.size(o) } : o; const W = grid.clientWidth; const whole = c.whole ?? T.whole; return { id: c.id, w: whole || W <= 560 ? COLS : W <= 1080 ? narrow(c.w) : c.w, h: T.whole ? T.h : c.h || T.h, min: T.min, lead: c.lead }; };
  const spans = () => {
    const order = [...list]; for (const c of list) { const heir = cards[c.id].heir?.(c); const i = order.findIndex((x) => x.id === heir); if (i >= 0) { const [x] = order.splice(i, 1); order.splice(order.indexOf(c), 0, x); } } // who takes its place when it isn't in it
    const all = order.filter((c) => !box(c.id).el.hidden).map(spanOf); return [...all.filter((c) => c.lead), ...all.filter((c) => !c.lead)]; }; // a card that needs the full width goes first
  /** Puts every card on its page and in its place. The page you're on stays, if it still exists. */
  function layout(move = false) {
    const H = el.clientHeight - (panel.childElementCount ? panel.offsetHeight + gap() : 0); if (!grid.clientWidth || H < 60) return;
    // while you arrange, a card is as big as you make it; otherwise the cards also take the room that's left
    pages = editing ? pageOut(spans(), Math.max(5, Math.floor((H + gap()) / least))) : bestPages(spans(), H + gap(), { least, most: ROW[1] });
    at = Math.max(0, Math.min(at, pages.length - 1));
    const now = pages[at] || { rows: 1, cards: [] }; row = editing ? Math.min(ROW[1], (H + gap()) / now.rows) : (H + gap()) / now.rows;
    grid.style.gridTemplateRows = `repeat(${now.rows}, ${row}px)`;
    for (const c of list) box(c.id).el.classList.add('away');
    for (const c of now.cards) { const x = box(c.id).el; x.classList.remove('away'); x.style.gridArea = `${c.y + 1} / ${c.x + 1} / span ${c.h} / span ${c.w}`; }
    const col = (grid.clientWidth + gap()) / COLS; for (const c of now.cards) { const T = cards[c.id]; if (!T.sized) continue; const b = box(c.id); const size = sizeOf(T, c.w * col - gap(), c.h * row - gap()); if (b.size !== size) { b.size = size; paint(c.id); } }
    pager.set(me, { count: pages.length, at, go: (n) => { at = n; layout(true); } });
    requestAnimationFrame(() => { for (const c of now.cards) { for (const b of box(c.id).el.querySelectorAll('.body, .scroll-in')) if (b.scrollHeight > b.clientHeight + 1 && getComputedStyle(b).overflowY === 'auto') b.tabIndex = 0; else b.removeAttribute('tabindex'); } }); // the keyboard can scroll a list too
    if (move) motion.settle(now.cards.map((c) => box(c.id).el));
  }
  const pageOf = (cid) => pages.findIndex((p) => p.cards.some((c) => c.id === cid));
  const spot = (cid) => pages[pageOf(cid)]?.cards.find((c) => c.id === cid);
  const tall = new ResizeObserver(() => layout()); tall.observe(el);
  const shown = new MutationObserver(() => layout()); // medicine hides itself when there's nothing to take
  const gap = () => parseFloat(getComputedStyle(grid).columnGap) || 0;

  function box(cid) {
    if (!boxes.has(cid)) {
      const T = cards[cid]; const body = h('div', { class: 'body' }); const side = h('span', { class: 'row side-actions' }); const fact = h('span', { class: 'fact label' });
      const s = T.el || h('section', { class: T.bare ? 'slab bare' : `${surface} slab`, 'aria-label': T.name }, T.bare || T.quiet ? null : h('header', {}, h('h2', {}, T.icon ? icon(T.icon) : null, T.name), T.fact ? fact : null, side), body);
      s.dataset.tile = cid;
      boxes.set(cid, { el: s, body: T.el ? null : body, side, fact, keep: {}, sig: null, size: 'M' });
      if (T.el) shown.observe(s, { attributes: true, attributeFilter: ['hidden', 'data-n'] });
    }
    return boxes.get(cid);
  }

  /** Draws a card again if its part of the data changed, or its size did. */
  function paint(cid) {
    const T = cards[cid]; const b = box(cid); if (!T.draw || data === null) return;
    const sig = JSON.stringify([T.part ? T.part(data) : 0, T.sized ? b.size : 0]); if (sig === b.sig) return;
    b.sig = sig; if (T.sized) b.el.dataset.size = b.size; swap(b.body, [T.draw(data, b.keep, b.size)].flat(Infinity).filter(Boolean)); if (T.actions) fill(b.side, T.actions(data)); if (T.href || T.open) way(T, b);
  }

  /** A card that leads somewhere: its name is the link, and so is the empty room in it. */
  function way(T, b) {
    const h2 = b.el.querySelector('h2'); if (!h2 || h2.querySelector('.card-link')) return; const word = [...h2.childNodes].filter((x) => x.nodeType === 3).at(-1); if (!word) return;
    const link = T.href ? h('a', { class: 'card-link', href: T.href }) : h('button', { class: 'card-link', type: 'button', onclick: () => T.open(data) }); word.replaceWith(link); link.append(word);
    if (!b.way) { b.way = true; b.el.classList.add('leads'); b.el.addEventListener('click', (e) => { if (!editing && !e.target.closest('a, button, input, select, textarea, label, summary, svg[tabindex], [role="slider"], .chart, .vessel, .scroll-in, .items')) b.el.querySelector('.card-link')?.click(); }); }
  }

  /** Every card there is, drawn with your own data. Drag one in, or press Add. */
  function shelfOf() {
    calm(); const all = Object.keys(cards).filter((x) => !cards[x].must); const has = (x) => list.some((c) => c.id === x); const row_ = h('div', { class: 'shelf-row', 'data-board': id });
    const show = () => { calm(); const mine = all.filter((x) => (!group || cards[x].group === group) && cards[x].name.toLowerCase().includes(find.trim().toLowerCase())).sort((a, b) => has(a) - has(b));
      fill(row_, mine.length ? mine.map((x) => { const T = cards[x]; const keep = {}; previews.push(keep); let body; try { body = [T.draw(data, keep, 'M')].flat(Infinity).filter(Boolean); } catch { body = null; }
        return h('div', { class: `shelf-card ${has(x) ? 'on' : ''}`, 'data-card': x, onpointerdown: (e) => { if (!has(x)) bring(e, x); } }, h('div', { class: 'shelf-view', 'aria-hidden': 'true', inert: true }, h('div', { class: `${surface} slab` }, T.bare || T.quiet ? null : h('header', {}, h('h2', {}, T.icon ? icon(T.icon) : null, T.name)), h('div', { class: 'body' }, body))),
          h('div', { class: 'row' }, h('b', { class: 'grow' }, T.name), has(x) ? h('span', { class: 'label' }, 'On this page') : h('button', { class: 'btn small', type: 'button', 'aria-label': `Add ${T.name}`, onclick: () => add(x) }, icon('plus'), 'Add'))); }) : h('p', { class: 'muted' }, 'No card with that name.')); };
    show(); const names = groups ? groups.filter((g) => all.some((x) => cards[x].group === g)) : [];
    return h('div', { class: `${surface} shelf` }, h('div', { class: 'row shelf-head' }, names.length > 1 ? segmented({ label: 'Kind of card', options: [['', 'All'], ...names.map((g) => [g, g])], value: group, onChange: (v) => { group = v; show(); } }) : null, h('input', { type: 'search', value: find, placeholder: 'Find a card', 'aria-label': 'Find a card', oninput: (e) => { find = e.target.value; show(); } })), row_);
  }
  const add = (x) => { at = 99; put([...list, { id: x, w: cards[x].w, h: cards[x].h }], x); };

  /** From the shelf onto the page: it lands in front of the card it's dropped on. */
  function bring(e, cid) {
    if (e.button || e.target.closest('button')) return; e.preventDefault(); const [x0, y0] = [e.clientX, e.clientY]; let ghost = null; let over = null;
    const move = (ev) => { if (!ghost) { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 7) return; ghost = h('div', { class: 'row-ghost' }, cards[cid].name); document.body.append(ghost); } ghost.style.translate = `${ev.clientX + 12}px ${ev.clientY + 8}px`;
      const next = document.elementsFromPoint(ev.clientX, ev.clientY).map((x) => x.closest?.('.slab')).find((x) => x && grid.contains(x)) || null; if (next !== over) { over?.classList.remove('drop-here'); over = next; over?.classList.add('drop-here'); } };
    const stop = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', stop); ghost?.remove(); over?.classList.remove('drop-here'); };
    const up = (ev) => { const inGrid = ghost && document.elementsFromPoint(ev.clientX, ev.clientY).includes(grid); const before = over?.dataset.tile; stop(); if (!inGrid) return; const i = list.findIndex((c) => c.id === before); const next = [...list]; next.splice(i < 0 ? next.length : i, 0, { id: cid, w: cards[cid].w, h: cards[cid].h }); put(next, cid); };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', stop);
  }

  async function put(next, follow = null) { list = next; draw(); const p = follow ? pageOf(follow) : -1; if (p >= 0 && p !== at) { at = p; layout(); } await write(next); }

  const usual = (cid) => { const c = first.find((x) => x.id === cid) || cards[cid]; return { w: c.w, h: c.h }; };
  function handles(c, i) {
    const T = cards[c.id]; const at = document.activeElement?.getAttribute('aria-label');
    const bar = h('div', { class: 'handles' }, h('span', { class: 'grip', title: 'Drag to move' }, icon('grip')), h('b', { class: 'grow' }, T.name),
      iconButton('left', `Move ${T.name} earlier`, () => put(moveCard(list, c.id, i - 1), c.id), { class: 'icon-btn mini' }), iconButton('right', `Move ${T.name} later`, () => put(moveCard(list, c.id, i + 1), c.id), { class: 'icon-btn mini' }),
      T.whole || (c.w === usual(c.id).w && c.h === usual(c.id).h) ? null : iconButton('undo', `${T.name}: its usual size`, () => put(list.map((x) => (x.id === c.id ? { ...x, ...usual(c.id) } : x)), c.id), { class: 'icon-btn mini' }),
      T.must ? null : iconButton('eyeoff', `Hide ${T.name}`, () => put(list.filter((x) => x.id !== c.id)), { class: 'icon-btn mini' }));
    const sizer = T.whole ? null : h('button', { class: 'sizer', type: 'button', 'aria-label': `Size of ${T.name}. Drag, or use the arrow keys.`, title: 'Drag to resize', onpointerdown: (e) => resize(e, c.id),
      onkeydown: (e) => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return; e.preventDefault(); const now = list.find((x) => x.id === c.id); put(sizeCard(list, c.id, { w: now.w + d[0], h: Math.max(3, spot(c.id).h + d[1]) })); } });
    const back = [...bar.querySelectorAll('button'), sizer].find((b) => b && b.getAttribute('aria-label') === at);
    return { bar, sizer, back };
  }

  function resize(e, cid) {
    e.preventDefault(); e.stopPropagation();
    const slab = box(cid).el; const r = slab.getBoundingClientRect(); const c = list.find((x) => x.id === cid); const col = (grid.clientWidth + gap()) / COLS; const start = spot(cid).h;
    const wide = grid.clientWidth > 1080; const tick = row;
    const move = (ev) => {
      const w = wide ? Math.round((r.width + ev.clientX - e.clientX + gap()) / col) : c.w; const hh = Math.max(3, Math.round(start + (ev.clientY - e.clientY) / tick));
      const now = list.find((x) => x.id === cid); const next = sizeCard(list, cid, { w, h: hh }); const n = next.find((x) => x.id === cid);
      if (n.w !== now.w || n.h !== now.h) { list = next; layout(); }
    };
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); put(list); };
    addEventListener('pointermove', move); addEventListener('pointerup', up);
  }

  // dragging: the card follows the pointer and the others make room at once
  grid.addEventListener('pointerdown', (e) => {
    const slab = e.target.closest('.slab');
    if (!editing || !slab || e.button || e.target.closest('button')) return;
    e.preventDefault();
    const cid = slab.dataset.tile; const r = slab.getBoundingClientRect(); const [ox, oy] = [e.clientX - r.left, e.clientY - r.top]; let last = 0;
    slab.classList.add('lifted');
    const follow = (ev) => { slab.style.translate = '0 0'; const q = slab.getBoundingClientRect(); slab.style.translate = `${ev.clientX - ox - q.left}px ${ev.clientY - oy - q.top}px`; };
    const move = (ev) => {
      const over = document.elementsFromPoint(ev.clientX, ev.clientY).map((x) => x.closest?.('.slab')).find((x) => x && x !== slab && grid.contains(x));
      if (over && performance.now() - last > 140) { // not back and forth while they pass each other
        last = performance.now();
        const [from, to] = [cid, over.dataset.tile].map((x) => list.findIndex((c) => c.id === x));
        list = moveCard(list, cid, to); if (from < to) over.after(slab); else over.before(slab); layout();
      }
      const side = ev.clientX > innerWidth - 40 ? 1 : ev.clientX < 40 ? -1 : 0; if (side && performance.now() - last > 900) { last = performance.now(); carry(cid, side); } // hold it at the edge to change page
      follow(ev);
    };
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); slab.classList.remove('lifted'); slab.style.translate = ''; put(list); };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  });

  /** Moves a card along until it's on the page before or after. */
  function carry(cid, by) {
    const from = pageOf(cid); let i = list.findIndex((c) => c.id === cid);
    while (pageOf(cid) === from && list[i + by]) { i += by; list = moveCard(list, cid, i); pages = pageOut(spans(), Math.max(5, Math.floor((el.clientHeight + gap()) / least))); }
    at = Math.max(0, pageOf(cid)); layout();
  }

  function draw() {
    if (data === null) return;
    const order = list.map((c, i) => {
      const T = cards[c.id]; const b = box(c.id);
      paint(c.id);
      if (T.fact) { const now = T.fact(data) || ''; if (b.fact.textContent !== now) b.fact.textContent = now; }
      const hs = editing ? handles(c, i) : null;
      b.el.querySelectorAll(':scope > :is(.handles, .sizer)').forEach((x) => x.remove());
      b.el.querySelectorAll(':scope > :is(.body, header)').forEach((x) => { x.inert = editing; });
      if (hs) { b.el.prepend(hs.bar); if (hs.sizer) b.el.append(hs.sizer); hs.back?.focus({ preventScroll: true }); }
      return b.el;
    });
    const label = document.activeElement?.getAttribute('aria-label');
    if (order.length !== grid.childElementCount || order.some((x, i) => grid.children[i] !== x)) grid.replaceChildren(...order);
    if (label && document.activeElement === document.body) [...grid.querySelectorAll('[aria-label]')].find((x) => x.getAttribute('aria-label') === label)?.focus({ preventScroll: true });
    grid.classList.toggle('editing', editing);
    const down = panel.querySelector('.shelf-row')?.scrollLeft || 0; const typing = document.activeElement?.matches?.('.shelf input'); if (!editing) { shelf = false; calm(); }
    fill(panel, editing ? h('div', { class: `${surface} ask-card` }, h('div', { class: 'grow' }, h('b', {}, 'Make this page yours'), h('div', { class: 'small muted' }, 'Drag a card to move it and its corner to resize it. Hold it at the side of the window to change page. The arrows and arrow keys work too.')),
      extra?.(data), h('button', { class: 'btn small', type: 'button', 'aria-expanded': String(shelf), onclick: () => { shelf = !shelf; if (!shelf) calm(); draw(); } }, icon(shelf ? 'close' : 'plus'), shelf ? 'Close the shelf' : 'All cards'),
      h('button', { class: 'btn small', type: 'button', onclick: () => put(first) }, 'Start over'), h('button', { class: 'btn small primary', type: 'button', onclick: () => edit(false) }, 'Done')) : null, editing && shelf ? shelfOf() : null);
    if (shelf) { panel.querySelector('.shelf-row').scrollLeft = down; if (typing) panel.querySelector('.shelf input').focus(); }
    layout();
    if (!arrived) { arrived = true; motion.settle(order.filter((x) => !x.classList.contains('away'))); }
  }

  function edit(on) { editing = on; done.setAttribute('aria-pressed', String(on)); draw(); }
  const clean = (l) => l.filter((c) => cards[c.id]);
  return {
    el, button: done, fit: () => layout(),
    update(d, layout) { const still = editing && data !== null; data = d; if (still && shelf) { const next = clean(layout || read()); if (JSON.stringify(next) === JSON.stringify(list)) return; } // the shelf stays quiet while you choose
      const next = clean(layout || read()); if (!grid.querySelector('.lifted')) list = next; draw(); },
    get editing() { return editing; },
    stop() { calm(); tall.disconnect(); shown.disconnect(); pager.clear(me); boxes.forEach((b) => b.keep.stop?.()); },
  };
}

const bars = new Map(); // toolbars and their glass; those of pages you left are cleared when the next one is made
export function clearBars() { for (const [el, g] of bars) if (!el.isConnected) { g.destroy(); bars.delete(el); } }
/** What a page can do, as one floating bar. */
export function toolbar(...buttons) {
  clearBars();
  const el = h('div', { class: 'toolbar' }, buttons);
  requestAnimationFrame(() => { if (el.isConnected) bars.set(el, floatGlass(el)); }); // the kit measures it, so it has to be on the page
  return el;
}

/** The top of a page: its name, a line about it, and what you can do. */
export function pageHead(title, sub, ...actions) {
  const all = actions.flat().filter(Boolean); const plain = all.length && all.every((x) => x.matches('.toolbar, .btn:not(.primary, .ghost), .icon-btn, .segmented'));
  return h('header', { class: 'top' }, h('div', { class: 'grow' }, h('h1', {}, title), sub ? h('p', { class: 'muted' }, sub) : null), plain ? (all[0].matches('.toolbar') ? all : toolbar(all)) : h('div', { class: 'row pills' }, all));
}

/** A key number: its name, the figure, a line below, and something to look at. */
export const kpi = (label, value, sub, viz = null) => h('div', { class: 'kpi' }, h('h2', {}, label), h('div', { class: 'kpi-in' }, h('div', {}, h('div', { class: 'figure' }, value), h('div', { class: 'small muted' }, sub)), viz ? h('div', { class: 'kpi-viz' }, viz) : null));
