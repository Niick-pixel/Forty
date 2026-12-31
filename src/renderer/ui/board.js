// A page made of cards you can move, resize, hide and add. Each card is a function of the page's
// data; it's only redrawn when its own part changed, and what you're typing stays where it is.
//   cards: { id: { name, part(d), draw(d, keep), actions?(d), w, h, bare?, whole?, must? } }
//   size(c): its own size now. sized: draw(d, keep, 'S' | 'M' | 'L') makes three drawings, and it's drawn again when the size changes.
//   group: where it is in the shelf of all cards.
//   tall: how many px it wants at most; only when nothing else can take the room does it get more.
//   w is in twentieths of the page (thirds of one are fine), h in rows. whole: always full width, and as tall as it says.
//   under: the ids it likes to be below. must: always in the open, never in a stack. stay: only you can put it in one.
// The page never scrolls and never has a bare corner: rows stretch, and cards grow into the room that's left.
// There is one page. Cards can lie on top of each other: point at them and turn the wheel, and the next one slides
// in. What doesn't fit in this window goes below another card by itself, until the window is big enough again.
import { h, fill } from './dom.js';
import { iconButton, segmented } from './kit.js';
import { icon } from './icons.js';
import { motion } from './motion.js';
import { state } from '../state.js';
import { COLS, FINE, fine, moveCard, sizeCard, pageOut, bestPages, stackOf, knownCards, dropCard, stackCard, unstackCard, onePage } from '../../shared/look.js';
import { pager } from './pages.js';
import { floatGlass } from './liquid/use.js';
import { calm } from './glass/quality.js';
import { drawCharts } from './moves.js';

const ROW = [36, 84]; // the smallest and tallest a row gets, gap included, in px
/** Small, medium or large, from the room a card has. A card may have its own edges: { S: [w, h], L: [w, h] }. */
const sizeOf = (T, w, hh) => { const S = T.sized?.S || [215, 135]; const L = T.sized?.L || [400, 330]; return w >= L[0] && hh >= L[1] ? 'L' : w < S[0] || hh < S[1] ? 'S' : 'M'; };
const STOPS = [...new Set([3, 4, 5, 6, 7, 8, 9, 10, 12].map((n) => Math.round((n * COLS * 3) / 12) / 3).concat([4, 8, 12, 16]))].sort((a, b) => a - b); // twelfths and fifths of the page
const snap = (w) => STOPS.reduce((a, b) => (Math.abs(b - w) < Math.abs(a - w) ? b : a));
const step = (w, by) => (by > 0 ? STOPS.find((x) => x > w + 0.01) : STOPS.findLast((x) => x < w - 0.01)) ?? w;
const narrow = (w) => (w <= 7 ? 10 : COLS);

/** Replaces a card's content but keeps what's being typed, and the cursor. */
function swap(el, content) {
  const typed = new Map([...el.querySelectorAll('[data-keep]')].filter((i) => i === document.activeElement || (i.value !== i.defaultValue && i.closest('form'))).map((i) => [i.dataset.keep, { v: i.value, on: i === document.activeElement, at: i.type === 'text' ? i.selectionStart : null }]));
  const focused = el.contains(document.activeElement) ? document.activeElement.getAttribute('aria-label') : null;
  const rolls = [...el.querySelectorAll('[data-roll]')].map((x) => x.textContent); const down = [...el.querySelectorAll('.scroll-in')].map((x) => x.scrollTop);
  fill(el, content);
  el.querySelectorAll('.scroll-in').forEach((x, i) => { if (down[i]) x.scrollTop = down[i]; });
  el.querySelectorAll('[data-roll]').forEach((x, i) => { const was = rolls[i]; if (was !== undefined && was !== x.textContent) motion.run([x], { translateY: [parseFloat(x.textContent) < parseFloat(was) ? -12 : 12, 0], opacity: [0.2, 1], duration: 220 }); });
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
  const say = h('p', { class: 'only-read', role: 'status' }); const grid = h('div', { class: 'tiles', 'data-board': id }); const panel = h('div', { class: 'board-panel' });
  const el = h('div', { class: 'board' }, panel, grid, say);
  const boxes = new Map(); let data = null; let editing = false; let arrived = false; let list = [];
  const done = h('button', { class: 'btn small customize', type: 'button', 'aria-pressed': 'false', onclick: () => edit(!editing) }, icon('sliders'), h('span', {}, 'Customize'));

  let shelf = false; let group = ''; let find = ''; let previews = []; const calm = () => { previews.forEach((k) => k.stop?.()); previews = []; };
  let pages = []; let at = 0; let row = ROW[0]; const me = {};
  const spanOf = (o) => { const T = cards[o.id]; const low = Math.max(0, ...stackOf(o).map((x) => cards[x].min || 0)) || undefined; const c = T.size ? { ...o, ...T.size(o) } : o; const W = wide(); const whole = c.whole ?? T.whole; return { id: c.id, w: fine(whole || W <= 560 ? COLS : W <= 1080 ? narrow(c.w) : c.w), h: T.whole ? T.h : c.h || T.h, min: low, lead: c.lead }; };
  // slots: the cards as they are in this window. Each is a place on the page, with one card or a stack.
  let slots = []; const top = new Map(); // the place → the card of it that's in front
  const front = (c) => { const x = top.get(c.id); return stackOf(c).includes(x) ? x : c.id; }; const placeOf = (cid) => slots.find((c) => stackOf(c).includes(cid));
  const host = (cid) => !cards[cid].must && !cards[cid].whole; const most = () => Math.max(5, Math.floor((room() + gap()) / least));
  const room = () => el.clientHeight - (panel.childElementCount ? panel.offsetHeight + gap() : 0);
  /** The place that suits a card best: the one it asks for, else the same kind, big enough, and with few cards in it. */
  const best = (cid, hosts) => { const T = cards[cid]; const c = list.find((x) => x.id === cid) || T; const like = (T.under || []).map((x) => hosts.find((y) => stackOf(y).includes(x))).find(Boolean); if (like) return like.id;
    const cost = (y) => (cards[y.id].stay ? 40 : 0) + stackOf(y).length * 3 + Math.max(0, (T.min || 5) - y.h) * 1.5 + Math.max(0, Math.min(c.w, 10) - y.w) - (T.group && T.group === cards[y.id].group ? 2 : 0); return hosts.reduce((a, b) => (cost(b) < cost(a) ? b : a)).id; };
  const arrange = () => { slots = onePage(list, { fits: (l) => pageOut(spans(l), most(), FINE).length < 2, stay: (x) => cards[x].must || cards[x].stay || box(x).el.hidden, host, best }); };
  const spans = (list) => {
    const all = list.filter((c) => c.under || !box(c.id).el.hidden).map(spanOf); return [...all.filter((c) => c.lead), ...all.filter((c) => !c.lead)]; }; // a card that needs the full width goes first
  /** Puts every card on its page and in its place. The page you're on stays, if it still exists. */
  function layout(move = false) {
    const H = room(); if (!grid.clientWidth || H < 60) return; arrange();
    // while you arrange, a card is as big as you make it; otherwise the cards also take the room that's left
    pages = editing ? pageOut(spans(slots), most(), FINE) : bestPages(spans(slots), H + gap(), { least, most: ROW[1], cols: FINE, top: (x, row) => { const T = Math.max(0, ...stackOf(slots.find((c) => c.id === x)).map((k) => cards[k].tall || Infinity)); return T === Infinity ? T : Math.max(1, Math.round((T + gap()) / row)); } });
    at = Math.max(0, Math.min(at, pages.length - 1));
    const now = pages[at] || { rows: 1, cards: [] }; row = editing ? Math.min(ROW[1], (H + gap()) / now.rows) : (H + gap()) / now.rows;
    grid.style.gridTemplateRows = `repeat(${now.rows}, ${row}px)`;
    for (const [k, r] of rows) if (!slots.some((c) => c.id === k && c.under)) { r.el.remove(); rows.delete(k); }
    for (const c of slots) for (const x of stackOf(c)) { box(x).el.classList.add('away'); if (!c.under) box(x).el.classList.remove('stacked'); }
    now.cards = now.cards.map((c) => { const s = slots.find((x) => x.id === c.id); return { ...c, slot: s, id: front(s) }; });
    for (const c of now.cards) { const x = box(c.id).el; x.classList.remove('away'); dots(c.slot); x.style.gridArea = `${c.y + 1} / ${c.x + 1} / span ${c.h} / span ${c.w}`; }
    const col = grid.clientWidth / FINE; for (const c of now.cards) { const T = cards[c.id]; if (!T.sized) continue; const b = box(c.id); const size = sizeOf(T, c.w * col - gap(), c.h * row - gap()); if (b.size !== size) { b.size = size; paint(c.id); } }
    pager.set(me, { count: pages.length, at, go: (n) => { at = n; layout(true); } });
    requestAnimationFrame(() => { for (const c of now.cards) { for (const b of box(c.id).el.querySelectorAll('.body, .scroll-in')) if (b.scrollHeight > b.clientHeight + 1 && getComputedStyle(b).overflowY === 'auto') b.tabIndex = 0; else b.removeAttribute('tabindex'); } }); // the keyboard can scroll a list too
    if (move) motion.settle(now.cards.map((c) => box(c.id).el));
  }
  const inPlace = (cid) => (c) => (c.slot ? stackOf(c.slot).includes(cid) : c.id === cid);
  const pageOf = (cid) => pages.findIndex((p) => p.cards.some(inPlace(cid)));
  const spot = (cid) => pages[pageOf(cid)]?.cards.find(inPlace(cid));

  // --- stacks
  // the card you turn away from goes out as a picture of itself, so the new one can already be used
  const ghost = (el) => { if (calm.matches || document.hidden || !el.offsetWidth) return null; const r = el.getBoundingClientRect(); const c = el.cloneNode(true); c.className = `${el.className} leaving`; c.removeAttribute('data-tile'); c.inert = true; c.setAttribute('aria-hidden', 'true'); c.querySelectorAll('[id]').forEach((x) => x.removeAttribute('id')); Object.assign(c.style, { position: 'fixed', left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, margin: 0, translate: 'none', transform: 'none', zIndex: 5, pointerEvents: 'none' }); return c; };
  const leave = (c, by) => { if (!c) return; document.body.append(c); c.animate([{ opacity: .9 }, { opacity: 0, transform: `translateY(${by * 46}px) scale(.96)` }], { duration: 220, easing: 'ease-in' }).finished.catch(() => {}).then(() => c.remove()); };
  const rows = new Map(); // the dots of a place, one for each card in it
  function dots(c) {
    const ids = stackOf(c); const now = front(c); let r = rows.get(c.id); if (ids.length < 2) { r?.el.remove(); rows.delete(c.id); return; }
    const sig = ids.join(); if (r?.sig !== sig) {
      r?.el.remove(); r = { sig, el: h('div', { class: 'stack-dots', role: 'group', onkeydown: (e) => { const by = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (by) { e.preventDefault(); e.stopPropagation(); turn(c.id, by, true); } } },
        ids.map((x) => h('button', { type: 'button', 'data-show': x, 'aria-label': `Show ${cards[x].name}`, title: cards[x].name, onclick: () => show(c.id, x, true) }, h('i', {})))) }; rows.set(c.id, r);
    }
    r.el.setAttribute('aria-label', `${ids.length} cards here. Now: ${cards[now].name}`);
    [...r.el.children].forEach((b, i) => { const on = ids[i] === now; b.tabIndex = on ? 0 : -1; if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    const slab = box(now).el; ids.forEach((x) => box(x).el.classList.add('stacked')); if (r.el.parentElement !== slab) slab.append(r.el);
  }
  /** Brings one card of a stack to the front. */
  function show(sid, cid, focus = false) {
    const c = slots.find((x) => x.id === sid); if (!c) return; const ids = stackOf(c); const was = front(c); if (was === cid || !ids.includes(cid)) return;
    const old = ghost(box(was).el); top.set(sid, cid); const slab = box(cid).el; if (editing) draw(); else layout();
    motion.run([slab], { translateY: [ids.indexOf(cid) > ids.indexOf(was) ? 40 : -40, 0], scale: [0.95, 1], opacity: [0.1, 1], duration: 260 }); leave(old, ids.indexOf(cid) > ids.indexOf(was) ? -1 : 1);
    if (focus) rows.get(sid)?.el.querySelector('[aria-current]')?.focus({ preventScroll: true });
  }
  function turn(sid, by, focus) { const c = slots.find((x) => x.id === sid); const ids = c ? stackOf(c) : []; const to = ids[ids.indexOf(front(c)) + by]; if (to) show(sid, to, focus); return Boolean(to); }
  // the wheel: a list inside the card scrolls first; at its end, after a short rest, the stack turns
  let sum = 0; let still = 0;
  grid.addEventListener('wheel', (e) => {
    if (e.ctrlKey || e.shiftKey || !e.deltaY) return; const slab = e.target.closest('.slab'); const c = slab && placeOf(slab.dataset.tile); if (!c?.under) return;
    e.stopPropagation(); const t = performance.now(); const by = Math.sign(e.deltaY);
    for (let x = e.target; x && x !== slab; x = x.parentElement) if (x.scrollHeight > x.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(x).overflowY) && (by > 0 ? x.scrollTop + x.clientHeight < x.scrollHeight - 1 : x.scrollTop > 0)) { still = t; sum = 0; return; }
    if (t - still < 300) return; // one push of the wheel is one card
    sum = by === Math.sign(sum) ? sum + e.deltaY : e.deltaY; if (Math.abs(sum) > 40) { sum = 0; still = t; turn(c.id, by); }
  }, { passive: true });
  let frame = 0; const tall = new ResizeObserver(() => { cancelAnimationFrame(frame); frame = requestAnimationFrame(() => layout()); }); /* the next frame: laying out here would resize what's being measured */ tall.observe(el);
  const shown = new MutationObserver(() => layout()); // medicine hides itself when there's nothing to take
  const gap = () => parseFloat(getComputedStyle(grid).getPropertyValue('--gap')) || 0; const wide = () => grid.clientWidth - gap(); // every card brings the gap at its right and below it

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
    calm(); const all = Object.keys(cards).filter((x) => !cards[x].must); const has = (x) => Boolean(placeOf(x)); const row_ = h('div', { class: 'shelf-row', 'data-board': id });
    const show = () => { calm(); const mine = all.filter((x) => (!group || cards[x].group === group) && cards[x].name.toLowerCase().includes(find.trim().toLowerCase())).sort((a, b) => has(a) - has(b));
      fill(row_, mine.length ? mine.map((x) => { const T = cards[x]; const keep = {}; previews.push(keep); let body; try { body = [T.draw(data, keep, 'M')].flat(Infinity).filter(Boolean); } catch { body = null; }
        return h('div', { class: `shelf-card ${has(x) ? 'on' : ''}`, 'data-card': x, onpointerdown: (e) => { if (!has(x)) bring(e, x); } }, h('div', { class: 'shelf-view', 'aria-hidden': 'true', inert: true }, h('div', { class: `${surface} slab` }, T.bare || T.quiet ? null : h('header', {}, h('h2', {}, T.icon ? icon(T.icon) : null, T.name)), h('div', { class: 'body' }, body))),
          h('div', { class: 'row' }, h('b', { class: 'grow' }, T.name), has(x) ? h('span', { class: 'label' }, 'On this page') : h('button', { class: 'btn small', type: 'button', 'aria-label': `Add ${T.name}`, onclick: () => add(x) }, icon('plus'), 'Add'))); }) : h('p', { class: 'muted' }, 'No card with that name.')); };
    show(); const names = groups ? groups.filter((g) => all.some((x) => cards[x].group === g)) : [];
    return h('div', { class: `${surface} shelf` }, h('div', { class: 'row shelf-head' }, names.length > 1 ? segmented({ label: 'Kind of card', options: [['', 'All'], ...names.map((g) => [g, g])], value: group, onChange: (v) => { group = v; show(); } }) : null, h('input', { type: 'search', value: find, placeholder: 'Find a card', 'aria-label': 'Find a card', oninput: (e) => { find = e.target.value; show(); } })), row_);
  }
  const add = (x) => put([...slots, { id: x, w: cards[x].w, h: cards[x].h }], x);

  /** From the shelf onto the page: it lands in front of the card it's dropped on. */
  function bring(e, cid) {
    if (e.button || e.target.closest('button')) return; e.preventDefault(); const [x0, y0] = [e.clientX, e.clientY]; let ghost = null; let over = null;
    const move = (ev) => { if (!ghost) { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 7) return; ghost = h('div', { class: 'row-ghost' }, cards[cid].name); document.body.append(ghost); } ghost.style.translate = `${ev.clientX + 12}px ${ev.clientY + 8}px`;
      const next = document.elementsFromPoint(ev.clientX, ev.clientY).map((x) => x.closest?.('.slab')).find((x) => x && grid.contains(x)) || null; if (next !== over) { over?.classList.remove('drop-here'); over = next; over?.classList.add('drop-here'); } };
    const stop = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', stop); ghost?.remove(); over?.classList.remove('drop-here'); };
    const up = (ev) => { const inGrid = ghost && document.elementsFromPoint(ev.clientX, ev.clientY).includes(grid); const before = over && placeOf(over.dataset.tile)?.id; stop(); if (!inGrid) return; const i = slots.findIndex((c) => c.id === before); const next = [...slots]; next.splice(i < 0 ? next.length : i, 0, { id: cid, w: cards[cid].w, h: cards[cid].h }); put(next, cid); };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', stop);
  }

  async function put(next, follow = null) { list = next; draw(); if (follow) { const c = placeOf(follow); if (c && front(c) !== follow) { top.set(c.id, follow); draw(); } } await write(next); }

  const usual = (cid) => { const c = first.find((x) => x.id === cid) || cards[cid]; return { w: c.w, h: c.h }; };
  function handles(c, i) {
    const cid = front(c); const T = cards[cid]; const at = document.activeElement?.getAttribute('aria-label'); const many = stackOf(c).length; const size = usual(cid);
    const near = T.must || T.whole ? null : [...slots.slice(0, i).reverse(), ...slots.slice(i + 1)].find((x) => host(x.id));
    const bar = h('div', { class: 'handles' }, h('span', { class: 'grip', title: 'Drag to move' }, icon('grip')), h('b', { class: 'grow' }, T.name),
      iconButton('left', `Move ${T.name} earlier`, () => put(moveCard(slots, c.id, i - 1), cid), { class: 'icon-btn mini' }), iconButton('right', `Move ${T.name} later`, () => put(moveCard(slots, c.id, i + 1), cid), { class: 'icon-btn mini' }),
      many > 1 ? iconButton('unstack', `Take ${T.name} out of the stack`, () => put(unstackCard(slots, cid, size), cid), { class: 'icon-btn mini' }) : near ? iconButton('stack', `Put ${T.name} under ${cards[near.id].name}`, () => put(stackCard(slots, c.id, near.id), cid), { class: 'icon-btn mini' }) : null,
      T.whole || many > 1 || (c.w === size.w && c.h === size.h) ? null : iconButton('undo', `${T.name}: its usual size`, () => put(slots.map((x) => (x.id === c.id ? { ...x, w: size.w, h: size.h } : x)), cid), { class: 'icon-btn mini' }),
      T.must ? null : iconButton('eyeoff', `Hide ${T.name}`, () => put(dropCard(slots, cid)), { class: 'icon-btn mini' }));
    const sizer = T.whole ? null : h('button', { class: 'sizer', type: 'button', 'aria-label': `Size of ${T.name}. Drag, or use the arrow keys.`, title: 'Drag to resize', onpointerdown: (e) => resize(e, c.id, cid),
      onkeydown: (e) => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return; e.preventDefault(); put(sizeCard(list.some((x) => x.id === c.id) ? list : slots, c.id, { w: d[0] ? step(c.w, d[0]) : c.w, h: Math.max(3, spot(c.id).h + d[1]) }), cid); } });
    const back = [...bar.querySelectorAll('button'), sizer].find((b) => b && b.getAttribute('aria-label') === at);
    return { bar, sizer, back };
  }

  function resize(e, cid, seen) {
    e.preventDefault(); e.stopPropagation(); if (!list.some((x) => x.id === cid)) list = slots;
    const slab = box(seen).el; const r = slab.getBoundingClientRect(); const c = list.find((x) => x.id === cid); const col = grid.clientWidth / COLS; const start = spot(cid).h;
    const free = wide() > 1080; const tick = row;
    const move = (ev) => {
      const w = free ? snap((r.width + ev.clientX - e.clientX + gap()) / col) : c.w; const hh = Math.max(3, Math.round(start + (ev.clientY - e.clientY) / tick));
      const now = list.find((x) => x.id === cid); const next = sizeCard(list, cid, { w, h: hh }); const n = next.find((x) => x.id === cid);
      if (n.w !== now.w || n.h !== now.h) { list = next; layout(); }
    };
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); put(list, seen); }; // what had to go below another card comes back when you make this one smaller again
    addEventListener('pointermove', move); addEventListener('pointerup', up);
  }

  // dragging: the card follows the pointer and the others make room at once
  grid.addEventListener('pointerdown', (e) => {
    const slab = e.target.closest('.slab');
    if (!editing || !slab || e.button || e.target.closest('button')) return;
    e.preventDefault();
    const seen = slab.dataset.tile; const cid = placeOf(seen)?.id; if (!cid) return; list = slots; const r = slab.getBoundingClientRect(); const [ox, oy] = [e.clientX - r.left, e.clientY - r.top];
    let last = 0; let onto = null; let wait = 0; let edge = null; const can = !cards[seen].must && !cards[seen].whole;
    slab.classList.add('lifted');
    const follow = (ev) => { slab.style.translate = '0 0'; const q = slab.getBoundingClientRect(); slab.style.translate = `${ev.clientX - ox - q.left}px ${ev.clientY - oy - q.top}px`; };
    const mark = (x) => { if (x === onto) return; onto?.classList.remove('stack-here'); onto = x; onto?.classList.add('stack-here'); };
    const swapWith = (over, ev) => {
      last = performance.now(); const [from, to] = [cid, placeOf(over.dataset.tile)?.id].map((x) => list.findIndex((c) => c.id === x)); if (to < 0) return;
      list = moveCard(list, cid, to); if (from < to) over.after(slab); else over.before(slab); layout(); follow(ev);
    };
    const move = (ev) => {
      const over = document.elementsFromPoint(ev.clientX, ev.clientY).map((x) => x.closest?.('.slab')).find((x) => x && x !== slab && grid.contains(x)) || null;
      const q = over?.getBoundingClientRect(); const [x, y] = q ? [(ev.clientX - q.left) / q.width, (ev.clientY - q.top) / q.height] : [];
      const middle = over && can && host(over.dataset.tile) && x > 0.25 && x < 0.75 && y > 0.22 && y < 0.78; mark(middle ? over : null); // on the middle of a card: under it. On its side: in its place
      if (middle || over !== edge) { clearTimeout(wait); edge = null; }
      if (over && !middle && !edge) { edge = over; wait = setTimeout(() => { edge = null; if (performance.now() - last > 140 && slab.isConnected) swapWith(over, ev); }, 160); } // a moment, so you can pass over its side
      follow(ev);
    };
    const up = (ev) => { if (ev.type === 'pointerup') move(ev); clearTimeout(wait); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); const to = onto && placeOf(onto.dataset.tile)?.id; mark(null); slab.classList.remove('lifted'); slab.style.translate = '';
      if (ev.type === 'pointerup' && edge) swapWith(edge, ev); slab.style.translate = ''; if (to && ev.type === 'pointerup') { const below = cards[seen].name; put(stackCard(list, cid, to), seen); say.textContent = `${below} is in a stack with ${cards[to].name} now.`; } else put(list, seen); };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  });

  function draw() {
    if (data === null) return; if (grid.clientWidth && room() >= 60) arrange(); else slots = list;
    const order = slots.flatMap((c, i) => stackOf(c).map((cid) => {
      const T = cards[cid]; const b = box(cid); const ahead = front(c) === cid;
      paint(cid);
      if (T.fact) { const now = T.fact(data) || ''; if (b.fact.textContent !== now) b.fact.textContent = now; }
      const hs = editing && ahead ? handles(c, i) : null;
      b.el.querySelectorAll(':scope > :is(.handles, .sizer)').forEach((x) => x.remove());
      b.el.querySelectorAll(':scope > :is(.body, header)').forEach((x) => { x.inert = editing; });
      if (hs) { b.el.prepend(hs.bar); if (hs.sizer) b.el.append(hs.sizer); hs.back?.focus({ preventScroll: true }); }
      return b.el;
    }));
    const label = document.activeElement?.getAttribute('aria-label');
    if (order.length !== grid.childElementCount || order.some((x, i) => grid.children[i] !== x)) grid.replaceChildren(...order);
    if (label && document.activeElement === document.body) [...grid.querySelectorAll('[aria-label]')].find((x) => x.getAttribute('aria-label') === label)?.focus({ preventScroll: true });
    grid.classList.toggle('editing', editing);
    const down = panel.querySelector('.shelf-row')?.scrollLeft || 0; const typing = document.activeElement?.matches?.('.shelf input'); if (!editing) { shelf = false; calm(); }
    fill(panel, editing ? h('div', { class: `${surface} ask-card` }, h('div', { class: 'grow' }, h('b', {}, 'Make this page yours'), h('div', { class: 'small muted' }, 'Drag a card to move it, and its corner to resize it. Drop it on the middle of another card to stack them: then the wheel turns from one to the next. What doesn’t fit goes into a stack by itself.')),
      extra?.(data), h('button', { class: 'btn small', type: 'button', 'aria-expanded': String(shelf), onclick: () => { shelf = !shelf; if (!shelf) calm(); draw(); } }, icon(shelf ? 'close' : 'plus'), shelf ? 'Close the shelf' : 'All cards'),
      h('button', { class: 'btn small', type: 'button', onclick: () => put(first) }, 'Start over'), h('button', { class: 'btn small primary', type: 'button', onclick: () => edit(false) }, 'Done')) : null, editing && shelf ? shelfOf() : null);
    if (shelf) { panel.querySelector('.shelf-row').scrollLeft = down; if (typing) panel.querySelector('.shelf input').focus(); }
    layout();
    if (!arrived) { arrived = true; drawCharts(el); motion.settle(order.filter((x) => !x.classList.contains('away'))); }
  }

  function edit(on) { editing = on; if (on) list = slots; done.setAttribute('aria-pressed', String(on)); draw(); }
  const clean = (l) => knownCards(l, (x) => Boolean(cards[x]));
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
