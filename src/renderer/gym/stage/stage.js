// The stage every game is played on: one sheet of glass with the board as large as it can be, tools on the left, and on the
// right first the start, then what the round needs, then how it went. The board never leaves when the round is over.
//   ctx.stage.grid(cols, rows, { cap, frame, across })   this game draws in cells: --cell is the size of one
//   ctx.stage.wide()                                     no rails: a long picture gets the whole width
//   ctx.stage.tools / note / msg / hud / side            places for buttons, the line above, messages, numbers, and lists
//   ctx.stage.fx, ctx.stage.sound(name, …)
import { h, fill } from '../../ui/dom.js';
import { icon } from '../../ui/icons.js';
import { effects } from './fx.js';
import { say } from './voice.js';
import { still } from './pieces.js';

/** The biggest cell for so many across: a sudoku over the whole window makes the eyes travel too far. */
export const capFor = (n) => (n <= 4 ? 200 : n <= 6 ? 150 : n <= 8 ? 132 : n <= 10 ? 104 : 88);

/** Pure: the size of a cell. room: { w, h }, frame: the border around the cells in px on each side. */
export function cellFor(room, cols, rows, { cap = capFor(Math.max(cols, rows)), frame = 0, least = 26 } = {}) {
  return Math.max(least, Math.min(cap, Math.floor(Math.min((room.w - 2 * frame) / cols, (room.h - 2 * frame) / rows))));
}

export function createStage({ label = '', before = null } = {}) {
  const hud = h('div', { class: 'stg-hud arc-hud' }); const note = h('div', { class: 'pz-note', 'aria-live': 'polite' }); const msg = h('div', { class: 'g-msg', 'aria-live': 'polite' });
  const status = h('div', { class: 'stg-status' }, note, msg); const tools = h('div', { class: 'stg-tools' }); const more = h('div', { class: 'stg-more' }); const left = h('aside', { class: 'stg-left' }, before, tools, more); const side = h('div', { class: 'stg-side' });
  const right = h('aside', { class: 'stg-right' }, side); const board = h('div', { class: 'stg-board' }); const room = h('div', { class: 'stg-room' }, board); const strip = h('header', { class: 'stg-top' }, h('div', { class: 'stg-name' }), status, hud);
  const probe = h('i', { class: 'stg-probe', 'aria-hidden': 'true' }); const body = h('div', { class: 'stg-body' }, left, room, right, probe); const el = h('div', { class: 'stg play-stage lg-card', 'aria-label': label || null, role: label ? 'region' : null }, strip, body);
  let plan = null; let was = ''; let frame = 0; let fxs = null; let gone = false; let zoom = 0;

  /** Older games draw in fixed pixels: they are enlarged or made smaller until they fill the room. */
  function scale(shrinkOnly = false) {
    const root = board.firstElementChild; if (!root) return; const w = room.clientWidth; const hh = room.clientHeight; if (!w || !hh || root.matches('.stg-cover')) return; // the picture fits itself
    if (root.querySelector('iframe')) { board.classList.add('full'); root.style.zoom = ''; return; }
    const fits = (z) => { root.style.zoom = z; root.style.width = 'max-content'; root.style.maxWidth = `${Math.floor(w / z)}px`; return root.offsetHeight * z <= hh + 1 && root.offsetWidth * z <= w + 1 && root.scrollWidth <= root.offsetWidth + 1 && root.scrollHeight <= root.offsetHeight + 1; };
    if (shrinkOnly && zoom && fits(zoom)) return;
    const cap = plan?.most ?? 2.1; let lo = 0.55; let hi = shrinkOnly ? zoom || cap : cap; if (fits(hi)) lo = hi; else for (let i = 0; i < 7; i++) { const m = (lo + hi) / 2; if (fits(m)) lo = m; else hi = m; }
    zoom = Math.floor(lo * 100) / 100; if (!fits(zoom) && zoom <= 0.56) board.classList.add('scrolls');
  }
  /** A long picture on a tall screen would be a narrow band between the rails. There the rails go under it, and it gets the whole width. */
  function lay() {
    const ratio = plan?.cols ? null : plan?.ratio; let low = Boolean(plan?.low);
    if ((ratio || plan?.cols) && !el.classList.contains('wide')) { const W = body.clientWidth; const H = body.clientHeight; const css = getComputedStyle(body); const gap = parseFloat(css.columnGap) || 0; const rail = parseFloat(getComputedStyle(probe).width) || 210; const foot = parseFloat(getComputedStyle(probe).height) || 110; const size = (w, hh) => (ratio ? Math.min(w, hh * ratio) : cellFor({ w, h: hh - (plan.under || 0) }, plan.cols, plan.rows, plan)); low = size(W, H - foot - gap) > size(W - 2 * (rail + gap), H) * 1.18; }
    el.classList.toggle('low', low);
  }
  function measure() {
    frame = 0; if (gone || !el.isConnected) return; lay(); const key = `${room.clientWidth}x${room.clientHeight}`;
    if (plan?.cols) { if (key !== was) { const c = cellFor({ w: room.clientWidth, h: room.clientHeight - (plan.under || 0) }, plan.cols, plan.rows, plan); room.style.setProperty('--cell', `${c}px`); plan.size?.(c); } }
    else if (!plan?.own) scale(key === was);
    was = key;
  }
  const later = () => { frame ||= requestAnimationFrame(measure); };
  const sizes = new ResizeObserver(later); sizes.observe(room); sizes.observe(body);
  let tall = 0; const changes = new MutationObserver((list) => {
    for (const m of list) if (m.type === 'attributes' && m.attributeName === 'class' && m.target.matches?.('.g-msg') && !m.target.closest('.stg-status')) { const c = m.target.classList; if (c.contains('ok') && !/\bok\b/.test(m.oldValue || '')) say('bead', { note: 2 }); else if (c.contains('bad') && !/\bbad\b/.test(m.oldValue || '')) say('no'); }
    if (plan?.cols || plan?.own) return; const root = board.firstElementChild; const now = root ? root.scrollHeight : 0; if (Math.abs(now - tall) > 3) { tall = now; later(); }
  });
  changes.observe(board, { childList: true, subtree: true, attributes: true, attributeOldValue: true, attributeFilter: ['class', 'hidden', 'open'] });
  board.addEventListener('load', later, true);
  board.addEventListener('click', (e) => { if (!plan?.voiced && e.target.closest?.('button')) say('tap'); });

  const unscale = () => { const r = board.firstElementChild; if (r) r.style.zoom = r.style.width = r.style.maxWidth = ''; zoom = 0; };

  const api = {
    el, room, board, left, right, side, tools, more, hud, note, msg, strip,
    grid(cols, rows, o = {}) { unscale(); plan = { cols, rows, voiced: true, ...o }; was = ''; el.classList.add('cells'); measure(); return api; },
    /** This game sizes itself (a canvas, a frame): it only wants to know the room. */
    own(o = {}) { unscale(); plan = { own: true, voiced: true, ...o }; el.classList.add('own'); later(); return api; },
    /** It may be enlarged this much and no more: for text. */
    low(z = 2.6) { plan = { ...plan, low: true, most: z }; was = ''; later(); return api; }, // the rails always lie underneath
    most(z) { plan = { ...plan, most: z }; later(); return api; },
    wide() { el.classList.add('wide'); was = ''; later(); return api; },
    size: () => ({ w: room.clientWidth, h: room.clientHeight }),
    get cell() { return parseFloat(room.style.getPropertyValue('--cell')) || 50; },
    get fx() { fxs ||= effects(room); return fxs; },
    sound(name, o = {}) { if (o.at) { const r = o.at.getBoundingClientRect(); o.pan = ((r.x + r.width / 2) / innerWidth) * 2 - 1; } say(name, o); },
    /** The picture of a won or lost round: a wave from the last move, or the colour going out of the board. */
    celebrate(ok, { cells = [], from = null, colors = null } = {}) {
      say(ok ? 'win' : 'loss'); board.classList.toggle('lost', !ok); if (!ok || still()) return;
      if (cells.length) { const o = (from || cells[0]).getBoundingClientRect(); const c = api.cell; for (const x of cells) { const r = x.getBoundingClientRect(); const d = Math.hypot(r.x - o.x, r.y - o.y) / c; x.animate([{ transform: 'none' }, { transform: 'translateY(-8px) scale(1.04)' }, { transform: 'none' }], { duration: 260, delay: 120 + d * 26, easing: 'ease-in-out' }); } }
      const css = getComputedStyle(document.body); api.fx.confetti(colors || [css.getPropertyValue('--accent').trim() || '#8af', '#f4b740', '#5fc29b', '#e8746a', '#7aa7ff'], 110);
    },
    clear() { plan = null; was = ''; zoom = 0; tall = 0; fxs?.stop(); fxs = null; el.classList.remove('cells', 'own', 'wide', 'low'); board.className = 'stg-board'; board.replaceChildren(); for (const x of [tools, more, hud, note, msg, side]) x.replaceChildren(); msg.className = 'g-msg'; room.style.removeProperty('--cell'); },
    freeze(on) { for (const a of room.getAnimations({ subtree: true })) { if (on) a.pause(); else if (a.playState === 'paused') a.play(); } if (on) fxs?.pause(); else fxs?.resume(); },
    stop() { gone = true; cancelAnimationFrame(frame); sizes.disconnect(); changes.disconnect(); fxs?.stop(); }, later,
  };
  return api;
}

/** A tool in the left rail: big enough to hit without looking. */
export const tool = (name, label, onclick, attrs = {}) => h('button', { type: 'button', class: 'stg-tool', onclick, ...attrs }, icon(name), h('span', {}, label), attrs.key ? h('kbd', {}, attrs.key) : null);

/**
 * The places a game puts its parts in. On the stage they are around the board; without one (tests, pictures of the board) they
 * sit under each other as before.
 */
export function places(root, ctx, cls = '') {
  const s = ctx.stage;
  if (s) return { s, board: root, note: s.note, msg: s.msg, hud: s.hud, tools: s.tools, extra: s.more, side: s.side, sound: s.sound, native: true };
  const p = Object.fromEntries(['note', 'hud', 'board', 'extra', 'tools', 'msg', 'side'].map((k) => [k, h('div', { class: { note: 'pz-note', hud: 'arc-hud', extra: 'row pz-extra', tools: 'row pz-tools', msg: 'g-msg' }[k] || k, 'aria-live': k === 'msg' ? 'polite' : null })]));
  root.append(h('div', { class: `g-center ${cls}` }, p.hud, p.note, p.board, p.extra, p.tools, p.msg, p.side)); return { s: null, ...p, sound() {}, native: false };
}
/** Words in the empty room while a list or a pack loads; they only show if it takes a moment. Call what it returns when it's there. */
export function waiting(at) { const el = h('p', { class: 'stg-wait' }, 'Loading…'); at.board.append(el); return () => el.remove(); }
/** Sets the numbers in the strip, and counts the ones that changed up. */
export function showHud(el, list) { const old = [...el.children].map((x) => x.lastChild.textContent); fill(el, list.map(([a, b]) => h('span', {}, h('small', {}, a), h('b', {}, String(b))))); if (!still()) [...el.children].forEach((x, i) => { if (old[i] !== undefined && old[i] !== x.lastChild.textContent) x.lastChild.animate([{ scale: '1' }, { scale: '1.22' }, { scale: '1' }], { duration: 260, easing: 'ease-out' }); }); }
