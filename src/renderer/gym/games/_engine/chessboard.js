// The chessboard for every chess page: drawn pieces that stay where they are and glide, click a piece and then a square,
// drag it, or use the keyboard (arrows to move the cursor, Enter to pick up or drop).
// It knows nothing about rules; the game passes in legal moves from chess.js.
import { h } from '../../../ui/dom.js';
import { svg } from './draw.js';
import { still, refuse } from '../../stage/pieces.js';
import { say } from '../../stage/voice.js';

const FOOT = 'M25 88V83Q25 77 32 76H68Q75 77 75 83V88Z';
/** Each piece from a few plain shapes: [body, …], then the lines on it. */
const SHAPE = {
  p: [['M42 45Q44 63 32 76H68Q56 63 58 45Z', 'M36 46Q50 38 64 46Q50 53 36 46Z', 'M50 16A14 14 0 1 1 49.9 16Z'], ''],
  r: [['M37 47L34 76H66L63 47Z', 'M29 20H39V27H46V20H54V27H61V20H71V38L63 47H37L29 38Z'], 'M31 38H69M36 68H64'],
  b: [['M43 60Q44 70 33 76H67Q56 70 57 60Z', 'M50 17Q70 32 63 49Q58 56 50 56Q42 56 37 49Q30 32 50 17Z', 'M36 55H64V61H36Z', 'M50 9A5 5 0 1 1 49.9 9Z'], 'M54 25L47 38'],
  n: [['M33 76Q33 62 49 51Q40 51 34 55Q25 58 22 50Q31 40 35 28L35 14L44 21Q68 21 73 47Q75 62 72 76Z'], 'M52 28Q64 35 64 60M27 50L30 49'],
  q: [['M34 58L32 76H68L66 58Z', 'M22 28L35 58H65L78 28L63 43L50 20L37 43Z', 'M22 21A5 5 0 1 1 21.9 21Z', 'M78 21A5 5 0 1 1 77.9 21Z', 'M50 11A5.5 5.5 0 1 1 49.9 11Z'], 'M35 58H65M34 66H66'],
  k: [['M35 60L32 76H68L65 60Z', 'M46.5 6H53.5V12H60V18.5H53.5V28H46.5V18.5H40V12H46.5Z', 'M50 32Q55 24 66 25Q81 29 74 45L65 60H35L26 45Q19 29 34 25Q45 24 50 32Z'], 'M50 32V58M35 60H65M34 68H66'],
};
/** One piece as a picture. code: 'wk', 'bp'… */
export function man(code) {
  const [body, lines] = SHAPE[code[1]]; const w = code[0] === 'w'; const o = { fill: w ? '#fdf8ea' : '#33373f', stroke: w ? '#3b3024' : '#0e1014', 'stroke-width': 3, 'stroke-linejoin': 'round' };
  return svg([100, 100], [['ellipse', { cx: 52, cy: 90, rx: 29, ry: 6, fill: 'rgb(0 0 0 / .32)' }], ...[...body.slice(0, 1), FOOT, ...body.slice(1)].map((d) => ['path', { d, ...o }]), ['path', { d: lines, fill: 'none', stroke: w ? '#8a7a62' : '#8f96a4', 'stroke-width': 2.4, 'stroke-linecap': 'round' }], code[1] === 'n' ? ['circle', { cx: 42, cy: 33, r: 2.7, fill: w ? '#3b3024' : '#e9ecf2' }] : null, ['path', { d: 'M31 82H69', stroke: w ? '#fff' : '#5b616e', 'stroke-width': 2, 'stroke-linecap': 'round' }]], '', { 'aria-hidden': 'true', width: null, height: null, class: 'cb-svg' });
}
const LOOK = 'chess.board'; const lookNow = () => { try { return localStorage.getItem(LOOK) === 'slate' ? 'slate' : 'walnut'; } catch { return 'walnut'; } };
/** The other board: walnut or slate. It stays the way you left it. */
export function changeLook() { const n = lookNow() === 'slate' ? 'walnut' : 'slate'; try { localStorage.setItem(LOOK, n); } catch { /* for this time only */ } document.querySelectorAll('.cb-board').forEach((b) => b.classList.toggle('slate', n === 'slate')); return n; }
const WORTH = { q: 9, r: 5, b: 3, n: 3, p: 1 }; const FULL = { q: 1, r: 2, b: 2, n: 2, p: 8 };
/** What side has lost, and by how many points the other is ahead. */
export function taken(board, side) { const n = { w: {}, b: {} }; for (const row of board) for (const x of row) if (x) n[x.color][x.type] = (n[x.color][x.type] || 0) + 1; const gone = Object.keys(WORTH).flatMap((t) => Array(Math.max(0, FULL[t] - (n[side][t] || 0))).fill(side + t)); const sum = (c) => Object.keys(WORTH).reduce((a, t) => a + WORTH[t] * (n[c][t] || 0), 0); return { gone, ahead: sum(side === 'w' ? 'b' : 'w') - sum(side) }; }
export const tray = (board, side, name) => { const { gone, ahead } = taken(board, side); return h('div', { class: 'cb-tray' }, h('small', {}, name, ahead > 0 ? h('b', {}, ` +${ahead}`) : null), h('div', {}, gone.length ? gone.map(man) : h('span', { class: 'muted' }, 'nothing yet'))); };
const NAME = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' };
const FILES = 'abcdefgh';

/**
 * @param {{ orientation: 'w'|'b', legalFrom: (sq) => {to, promotion?}[], onMove: (from, to, promotion?) => void }} opts
 */
export function chessBoard({ orientation = 'w', legalFrom, onMove }) {
  let selected = null;
  let cursor = orientation === 'w' ? 'e2' : 'e7';
  let locked = false;
  let pendingPromo = null;
  const squares = new Map();
  const men = h('div', { class: 'cb-men', 'aria-hidden': 'true' }); let list = []; let drag = null; // list: { code, sq, el, x, y }, x and y in squares
  const grid = h('div', { class: `cb-board ${lookNow()}`, role: 'group', 'aria-label': 'Chessboard' });
  const promo = h('div', { class: 'cb-promo', hidden: true });
  const el = h('div', { class: 'cb-wrap' }, grid, promo);

  const order = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const rank = orientation === 'w' ? 8 - r : r + 1;
      const file = orientation === 'w' ? FILES[c] : FILES[7 - c];
      order.push(`${file}${rank}`);
    }
  }
  for (const sq of order) {
    const dark = (FILES.indexOf(sq[0]) + Number(sq[1])) % 2 === 0;
    const b = h('button', { class: `cb-sq ${dark ? 'dark' : 'light'}`, type: 'button', tabindex: '-1', 'data-sq': sq, onpointerdown: (e) => grab(e, sq), onclick: () => { if (!drag?.done) click(sq); } });
    squares.set(sq, b);
    grid.append(b);
  }
  // coordinates on the edge squares
  order.forEach((sq, i) => {
    if (i % 8 === 0) grid.append(h('span', { class: `cb-rank ${squares.get(sq).classList.contains('dark') ? 'on-dark' : ''}`, 'aria-hidden': 'true', style: { top: `calc(${i / 8} * 12.5% + 2px)` } }, sq[1]));
    if (i >= 56) grid.append(h('span', { class: `cb-file ${squares.get(sq).classList.contains('dark') ? 'on-dark' : ''}`, 'aria-hidden': 'true', style: { right: `calc(${63 - i} * 12.5% + 3px)` } }, sq[0]));
  });

  grid.append(men); const spot = (sq) => { const i = order.indexOf(sq); return [i % 8, Math.floor(i / 8)]; }; const at = (m, x, y) => { m.x = x; m.y = y; m.el.style.translate = `${x * 100}% ${y * 100}%`; };
  const glide = (m, x, y) => { const [a, b] = [m.x, m.y]; at(m, x, y); const far = Math.hypot(x - a, y - b); if (!far || still() || !el.isConnected) return; const ms = far < 0.8 ? 110 : Math.min(320, 150 + far * 28); m.el.style.zIndex = 5; m.el.animate([{ translate: `${a * 100}% ${b * 100}%`, scale: '1' }, { scale: '1.09', offset: 0.4 }, { translate: `${x * 100}% ${y * 100}%`, scale: '1' }], { duration: ms, easing: 'cubic-bezier(.22, 1, .36, 1)' }).finished.catch(() => {}).then(() => { m.el.style.zIndex = ''; }); };

  /** board: board() of chess.js, 8 rows from rank 8, each [{ type, color } | null] */
  function set(board) {
    const want = new Map(); for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { const p = board[r][c]; const sq = `${FILES[c]}${8 - r}`; const b = squares.get(sq); b.dataset.piece = p ? p.color + p.type : ''; if (p) want.set(sq, p.color + p.type); b.setAttribute('aria-label', `${sq}${p ? `, ${p.color === 'w' ? 'white' : 'black'} ${NAME[p.type]}` : ''}`); }
    clearMarks(); const free = list.filter((m) => want.get(m.sq) !== m.code); const open = [...want].filter(([sq, code]) => !list.some((m) => m.sq === sq && m.code === code)); const few = list.length && open.length <= 2 && free.length <= 4; const pairs = []; let took = false;
    for (const [sq, code] of open) { const k = few ? free.findIndex((m) => m.code === code) : -1; const m = k >= 0 ? free.splice(k, 1)[0] : few ? free.splice(free.findIndex((q) => q.code === `${code[0]}p`) >>> 0, 1)[0] : null; pairs.push([sq, code, m]); }
    for (const m of free) { list = list.filter((x) => x !== m); if (few && !still()) { took = true; m.el.animate([{ scale: '1', opacity: 1 }, { scale: '.7', opacity: 0 }], { duration: 220, delay: 90, easing: 'ease-in', fill: 'both' }).finished.catch(() => {}).then(() => m.el.remove()); } else m.el.remove(); }
    for (const [sq, code, old] of pairs) { let m = old; if (m && m.code !== code) { m.code = code; m.el.replaceChildren(man(code)); } if (!m) { m = { code, sq, el: h('span', { class: 'cb-man' }, man(code)) }; list.push(m); men.append(m.el); at(m, ...spot(sq)); } else { m.sq = sq; glide(m, ...spot(sq)); } }
    for (const m of list) if (!pairs.some((q) => q[2] === m)) glide(m, ...spot(m.sq)); if (few && open.length && el.isConnected) say(took ? 'drop' : 'wood', { note: 1, after: took ? 0.12 : 0.08 });
  }

  /** Dragging: the piece follows the pointer from the first few pixels on. A click still picks it up. */
  function grab(e, sq) {
    drag = null; if (locked || pendingPromo || e.button || !legalFrom(sq).length) return; const m = list.find((x) => x.sq === sq); if (!m) return; const size = grid.clientWidth / 8; const from = [e.clientX, e.clientY]; const [a, b] = spot(sq); drag = { on: false, done: false }; const me = drag;
    const move = (ev) => { const dx = ev.clientX - from[0]; const dy = ev.clientY - from[1]; if (!me.on) { if (Math.hypot(dx, dy) < 6) return; me.on = true; setCursor(sq); select(sq); m.el.classList.add('held'); } at(m, a + dx / size, b + dy / size); const [c, r] = [Math.round(m.x), Math.round(m.y)]; squares.forEach((q, name) => { const [x, y] = spot(name); q.classList.toggle('over', x === c && y === r); }); };
    const stop = (ev) => { document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', stop); document.removeEventListener('pointercancel', stop); squares.forEach((q) => q.classList.remove('over')); m.el.classList.remove('held'); if (!me.on) return; me.done = true; setTimeout(() => { if (drag === me) drag = null; }, 0); const to = order[Math.round(m.y) * 8 + Math.round(m.x)]; const inside = m.x > -0.5 && m.x < 7.5 && m.y > -0.5 && m.y < 7.5; if (ev.type === 'pointerup' && !locked && inside && to && to !== sq && legalFrom(sq).some((x) => x.to === to)) click(to); else clearMarks(); if (m.sq === sq) glide(m, a, b); };
    document.addEventListener('pointermove', move); document.addEventListener('pointerup', stop); document.addEventListener('pointercancel', stop);
  }

  function clearMarks() {
    selected = null;
    squares.forEach((b) => b.classList.remove('sel', 'target', 'capture'));
  }

  function select(sq) {
    clearMarks();
    const moves = legalFrom(sq);
    if (!moves.length) { if (!locked && squares.get(sq).dataset.piece) refuse(list.find((m) => m.sq === sq)?.el.firstChild); return; }
    selected = sq;
    squares.get(sq).classList.add('sel');
    for (const m of moves) squares.get(m.to).classList.add(squares.get(m.to).dataset.piece ? 'capture' : 'target');
  }

  function click(sq) {
    if (locked || pendingPromo) return;
    setCursor(sq);
    if (selected && sq !== selected) {
      const moves = legalFrom(selected).filter((m) => m.to === sq);
      if (moves.length) {
        const from = selected;
        clearMarks();
        if (moves.some((m) => m.promotion)) return askPromotion(from, sq);
        return onMove(from, sq);
      }
    }
    if (sq === selected) return clearMarks();
    select(sq);
  }

  function askPromotion(from, to) {
    pendingPromo = { from, to };
    const color = squares.get(from).dataset.piece[0];
    promo.replaceChildren(h('span', { class: 'muted small' }, 'Promote to:'), ...['q', 'r', 'b', 'n'].map((t) => h('button', {
      class: 'btn', type: 'button', 'aria-label': NAME[t],
      onclick: () => { promo.hidden = true; pendingPromo = null; onMove(from, to, t); },
    }, man(color + t))));
    promo.hidden = false;
    promo.querySelector('button').focus();
  }

  function setCursor(sq) {
    squares.get(cursor)?.classList.remove('cursor');
    cursor = sq;
    squares.get(cursor).classList.add('cursor');
  }

  function onKey(e) {
    if (locked || pendingPromo || !document.body.contains(el)) return;
    const f = FILES.indexOf(cursor[0]);
    const r = Number(cursor[1]);
    const flip = orientation === 'w' ? 1 : -1;
    const d = { ArrowUp: [0, flip], ArrowDown: [0, -flip], ArrowLeft: [-flip, 0], ArrowRight: [flip, 0] }[e.key];
    if (d) {
      e.preventDefault();
      const nf = Math.min(7, Math.max(0, f + d[0]));
      const nr = Math.min(8, Math.max(1, r + d[1]));
      setCursor(`${FILES[nf]}${nr}`);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      click(cursor);
    } else if (e.key === 'Escape') clearMarks();
  }
  document.addEventListener('keydown', onKey);
  setCursor(cursor);

  return {
    el,
    set,
    /** Marks the last move played. */
    last(from, to) {
      squares.forEach((b) => b.classList.remove('last'));
      if (from) squares.get(from).classList.add('last');
      if (to) squares.get(to).classList.add('last');
    },
    check(sq) {
      squares.forEach((b) => b.classList.remove('check'));
      if (sq) squares.get(sq).classList.add('check');
    },
    flash(sq, cls) {
      const b = squares.get(sq);
      b.classList.add(cls);
      setTimeout(() => b.classList.remove(cls), 700);
    },
    lock(on) { locked = on; if (on) clearMarks(); },
    /** Puts a class on exactly these squares (stars to collect, hint squares…). */
    mark(list, cls) {
      squares.forEach((b, sq) => b.classList.toggle(cls, list.includes(sq)));
    },
    destroy() { document.removeEventListener('keydown', onKey); },
  };
}

/** Square of the king of the side to move if it's in check (for highlighting). */
export function checkedKing(chess) {
  if (!chess.inCheck()) return null;
  const turn = chess.turn();
  const b = chess.board();
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if (b[r][c]?.type === 'k' && b[r][c].color === turn) return `${FILES[c]}${8 - r}`;
  return null;
}

/** UCI "e7e8q" → { from, to, promotion }. */
export const parseUci = (m) => ({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] || undefined });
