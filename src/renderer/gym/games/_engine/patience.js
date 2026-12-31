// The table for patience games. The 52 cards stay where they are in the page and glide to their new places.
//   places(s, p) → { cards: [{ c, x, y, z, up, from?, on? }], piles: [{ id, x, y, h?, text?, suit?, label, tap? }] }   x and y in card widths
//   take(s, from) → the cards that would come along, or null     move(s, from, to) → state or null     auto(s, from) → state or null (a double click)
//   from, to: names of places, like 'w', 'h', 'c3', 'c3:5'
import { h } from '../../../ui/dom.js';
import { cardName, front, sign, rank, suit, RANKS, SUITS, red } from './cards.js';
import { jump } from './versus.js';
import { still, refuse } from '../../stage/pieces.js';

export const CARD_H = 1.42;
export const cardTable = (G) => (board, ui) => {
  const { p, act, sound, stage } = ui; const [W, H] = G.size; let s = null; let at = null; let sel = null; let drag = null; let lastTap = { c: -1, t: 0 }; let film = 0;
  const table = h('div', { class: 'ca-table', style: { '--w': W, '--h': H } }); const felt = h('div', { class: 'ca-felt m-felt' }, table); board.append(felt); const slots = new Map(); const now = new Map();
  const cards = Array.from({ length: 52 }, (_, c) => { const el = h('button', { type: 'button', class: 'ca', hidden: true }, h('span', { class: 'ca-in' }, h('i', { class: 'ca-back' }), h('i', { class: 'ca-front' }, front(c)))); el.card = c; table.append(el); return el; });
  const unit = () => cards.find((x) => !x.hidden)?.offsetWidth || 60; const to = (x, y) => `calc(${x} * var(--cell, 60px)) calc(${y} * var(--cell, 60px))`; const info = (c) => at.cards.find((x) => x.c === c);
  const mark = () => { const run = sel ? G.take(s, sel) || [] : []; for (const el of cards) el.classList.toggle('sel', run.includes(el.card)); };
  const go = (from, pile) => { const t = G.move(s, from, pile); sel = null; if (t) act(t); mark(); return Boolean(t); };
  function tapCard(c) {
    const x = info(c); if (!x || ui.done) return; const pile = at.piles.find((q) => q.id === x.on); if (pile?.tap && !x.from) { pile.tap(act); return; } const twice = lastTap.c === c && performance.now() - lastTap.t < 420; lastTap = { c, t: performance.now() };
    if (sel && !(x.from && sel === x.from) && x.on && G.move(s, sel, x.on)) { go(sel, x.on); return; } if (twice && x.from) { const t = G.auto(s, x.from); sel = null; if (t) { act(t); return; } } if (!x.from || !G.take(s, x.from)) { sel = null; mark(); refuse(cards[c].firstChild); return; } sel = sel === x.from ? null : x.from; sound('paper'); mark();
  }
  table.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('.ca'); if (!el || e.button || ui.done) return; const x = info(el.card); const run = x?.from ? G.take(s, x.from) : null; drag = { el, run, from: x?.from, x: e.clientX, y: e.clientY, on: false, k: unit() };
    const step = (ev) => { if (!drag?.run) return; const dx = ev.clientX - drag.x; const dy = ev.clientY - drag.y; if (!drag.on && Math.hypot(dx, dy) < 6) return; if (!drag.on) { drag.on = true; sel = null; mark(); sound('card'); } drag.run.forEach((c, i) => { const q = info(c); const card = cards[c]; card.classList.add('held'); card.style.zIndex = 200 + i; card.style.transitionDuration = `${i * 26}ms`; card.style.translate = to(q.x + dx / drag.k, q.y + dy / drag.k); }); drag.dx = dx / drag.k; drag.dy = dy / drag.k; };
    const stop = (ev) => { document.removeEventListener('pointermove', step); document.removeEventListener('pointerup', stop); document.removeEventListener('pointercancel', stop); const d = drag; drag = null; if (!d?.on) return; d.el.dataset.moved = '1'; setTimeout(() => { delete d.el.dataset.moved; }, 0); for (const c of d.run) { cards[c].classList.remove('held'); cards[c].style.transitionDuration = ''; }
      const a = info(d.run[0]); const mx = a.x + d.dx; const my = a.y + d.dy; let best = null; for (const q of at.piles) { const w = 1 - Math.abs(mx - q.x); const v = Math.min(my + CARD_H, q.y + (q.h || CARD_H)) - Math.max(my, q.y); const area = w > 0 && v > 0 ? w * v : 0; if (area > 0.12 && G.move(s, d.from, q.id) && (!best || area > best.area)) best = { id: q.id, area }; } for (const c of d.run) now.set(c, { ...now.get(c), x: info(c).x + d.dx, y: info(c).y + d.dy }); if (ev.type === 'pointerup' && best && go(d.from, best.id)) return; draw(s, s); };
    document.addEventListener('pointermove', step); document.addEventListener('pointerup', stop); document.addEventListener('pointercancel', stop);
  });
  for (const el of cards) { el.addEventListener('click', () => { if (el.dataset.moved) return; tapCard(el.card); }); el.addEventListener('contextmenu', (e) => { e.preventDefault(); const x = info(el.card); const t = x?.from && !ui.done && G.auto(s, x.from); if (t) act(t); }); }

  function draw(next, before) {
    s = next; at = G.places(s, p); if (before !== s) sel = null; const first = !now.size;
    for (const q of at.piles) { let el = slots.get(q.id); if (!el) { el = h('button', { type: 'button', class: 'ca-slot', style: { translate: to(q.x, q.y) }, onclick: () => { const now_ = at.piles.find((x) => x.id === q.id); if (ui.done) return; if (sel) { if (!go(sel, q.id)) refuse(el); } else if (now_.tap) now_.tap(act); } }, q.suit != null ? sign(q.suit) : q.text || null); slots.set(q.id, el); table.prepend(el); } el.setAttribute('aria-label', q.label); }
    const seen = new Set(); let k = 0; const moved = at.cards.filter((x) => { const o = now.get(x.c); return !o || o.x !== x.x || o.y !== x.y; }); const all = moved.length; const pace = first ? 16 : all > 6 ? G.pace ?? 34 : 0; const order = G.order ? (a, b) => G.order(a, b, first) : () => 0;
    for (const x of [...at.cards].sort(order)) {
      const el = cards[x.c]; seen.add(x.c); const o = now.get(x.c); const was = o || { ...(G.dealt || { x: 0, y: 0 }), up: false }; el.hidden = false; const same = was.x === x.x && was.y === x.y; const wait = same ? 0 : k++ * pace; el.classList.toggle('mine', Boolean(x.from)); el.tabIndex = x.from || at.piles.find((q) => q.id === x.on)?.tap ? 0 : -1; el.setAttribute('aria-label', x.up ? cardName(x.c) : 'face down');
      if (o?.up !== x.up) { if (wait && !still()) setTimeout(() => { if (now.get(x.c)?.up === x.up) el.classList.toggle('up', x.up); }, wait + 90); else el.classList.toggle('up', x.up); } el.style.translate = to(x.x, x.y); now.set(x.c, x);
      if (same || still()) { el.style.zIndex = x.z; continue; } const ms = 210 + Math.min(130, Math.hypot(x.x - was.x, x.y - was.y) * 34); el.style.zIndex = 100 + x.z + k; const a = el.animate([{ translate: to(was.x, was.y) }, { translate: to(x.x, x.y) }], { duration: ms, delay: wait, easing: 'cubic-bezier(.25, .8, .3, 1)', fill: 'backwards' }); a.finished.catch(() => {}).then(() => { if (now.get(x.c) === x && !drag?.on) el.style.zIndex = x.z; });
      if (k % (all > 14 ? 3 : 1) === 0 && k < 40) sound('card', { after: wait / 1000, gain: 0.8 });
    }
    for (const el of cards) if (!seen.has(el.card)) { el.hidden = true; now.delete(el.card); } mark();
  }
  /** The old and loved end: every card leaps off its pile and leaves its picture behind. */
  function cascade() {
    if (still() || !stage) return; const box = stage.room; const cv = h('canvas', { class: 'ca-film' }); const z = Math.min(1.5, devicePixelRatio || 1); const w = box.clientWidth; const hh = box.clientHeight; cv.width = w * z; cv.height = hh * z; box.append(cv); const g = cv.getContext('2d'); g.scale(z, z); const k = unit(); const base = table.getBoundingClientRect(); const o = box.getBoundingClientRect(); const pics = new Map();
    const picture = (c) => { if (!pics.has(c)) { const t = document.createElement('canvas'); t.width = k * z; t.height = k * CARD_H * z; const q = t.getContext('2d'); q.scale(z, z); q.fillStyle = '#fffdf7'; q.strokeStyle = 'rgb(0 0 0 / .4)'; q.beginPath(); q.roundRect(0.5, 0.5, k - 1, k * CARD_H - 1, k * 0.07); q.fill(); q.stroke(); q.fillStyle = red(c) ? '#cf3535' : '#1d2230'; q.font = `700 ${k * 0.27}px sans-serif`; q.fillText(RANKS[rank(c)], k * 0.07, k * 0.28); q.font = `${k * 0.7}px sans-serif`; q.textAlign = 'center'; q.fillText(SUITS[suit(c)], k / 2, k * 0.98); pics.set(c, t); } return pics.get(c); };
    const fly = []; let n = 0; const list = at.cards.map((x) => x.c).sort((a, b) => b - a); let last = performance.now(); const t0 = last; const add = () => { const c = list[n]; if (c === undefined) return; const x = info(c); cards[c].style.visibility = 'hidden'; fly.push({ c, x: base.x - o.x + x.x * k, y: base.y - o.y + x.y * k, vx: (Math.random() < 0.72 ? -1 : 1) * (150 + Math.random() * 330), vy: -Math.random() * 260 }); n++; };
    const frame = (t) => { if (!cv.isConnected) return; const dt = Math.min(0.03, (t - last) / 1000); last = t; if (t - t0 > n * 62) add(); for (const f of fly) { f.vy += 1500 * dt; f.x += f.vx * dt; f.y += f.vy * dt; if (f.y > hh - k * CARD_H) { f.y = hh - k * CARD_H; f.vy *= -0.8; } if (f.x > -k && f.x < w) g.drawImage(picture(f.c), f.x, f.y, k, k * CARD_H); } if (t - t0 < 4300) film = requestAnimationFrame(frame); else cv.classList.add('out'); }; film = requestAnimationFrame(frame); cv.addEventListener('pointerdown', () => cv.remove());
  }
  return {
    draw, fit: (st) => st.grid(W, H, { cap: 170, frame: 22 }), refuse: (dir) => { const e = document.activeElement; const from = table.contains(e) ? e : table.querySelector('.ca.mine'); if (from === e) jump(table, e, `Arrow${dir[0].toUpperCase()}${dir.slice(1)}`); else from?.focus(); },
    end(ok) { if (ok) { sound('win'); setTimeout(cascade, 700); } else stage?.celebrate(false); }, stop() { cancelAnimationFrame(film); },
  };
};
