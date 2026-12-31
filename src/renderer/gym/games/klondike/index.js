import { meta, generate, move, turn, won, open } from './logic.js';
import { puzzleGame } from '../_engine/puzzle.js';
import { cardTable, CARD_H } from '../_engine/patience.js';
import { h } from '../../../ui/dom.js';

export { meta };
const G = 1.16; const W = 6 * G + 1; const H = 6.1; const TOP = 1.68; const NAMES = ['spades', 'hearts', 'diamonds', 'clubs'];
const rest = (s) => s.home.reduce((a, b) => a + b, 0);
export function places(s, p) {
  const deal = (act) => { const t = turn(s, p.by); if (t) act(t); }; const cards = []; const add = (c, x, y, up, more = {}) => cards.push({ c, x, y, z: cards.length, up, ...more });
  s.stock.forEach((c, i) => add(c, Math.floor(i / 8) * 0.012, -Math.floor(i / 8) * 0.012, false, { on: 'stock' })); const fan = Math.min(3, p.by); s.waste.forEach((c, i) => { const k = Math.max(0, i - (s.waste.length - Math.min(fan, s.waste.length))); add(c, G + k * 0.28, 0, true, i === s.waste.length - 1 ? { from: 'w' } : {}); });
  s.home.forEach((n, q) => { for (let r = 0; r < n; r++) add(r * 4 + q, (3 + q) * G, 0, true, r === n - 1 ? { from: `h${q}`, on: 'h' } : { on: 'h' }); });
  const piles = [{ id: 'stock', x: 0, y: 0, text: s.stock.length ? '' : '↻', label: s.stock.length ? `Stock: turn ${p.by} ${p.by === 1 ? 'card' : 'cards'}` : 'Turn the waste over', tap: deal }, ...s.home.map((_, q) => ({ id: `h${q}`, x: (3 + q) * G, y: 0, suit: q, label: `Home of ${NAMES[q]}` }))];
  s.cols.forEach((col, i) => { const room = H - TOP - CARD_H; let a = 0.13; let b = 0.36; const need = col.down.length * a + Math.max(0, col.up.length - 1) * b; if (need > room) { a *= room / need; b *= room / need; } col.down.forEach((c, k) => add(c, i * G, TOP + k * a, false, { on: `c${i}` })); col.up.forEach((c, k) => add(c, i * G, TOP + col.down.length * a + k * b, true, { from: `c${i}:${k}`, on: `c${i}` })); piles.push({ id: `c${i}`, x: i * G, y: TOP, h: Math.min(need, room) + CARD_H, label: `Column ${i + 1}, empty` }); });
  return { cards, piles };
}
const go = (s, from, to) => move(s, from, to[0] === 'h' ? 'h' : to);
export const take = (s, from) => (from === 'w' ? s.waste.slice(-1) : from[0] === 'h' ? [(s.home[from[1]] - 1) * 4 + Number(from[1])] : s.cols[from[1]].up.slice(Number(from.slice(3))));
const auto = (s, from) => move(s, from, 'h') || s.cols.reduce((a, _, j) => a || move(s, from, `c${j}`), null);
const allHome = (s) => { let t = s; for (let on = true; on;) { on = false; for (const f of ['w', ...t.cols.map((c, i) => `c${i}:${c.up.length - 1}`)]) { const n = f.endsWith('-1') ? null : move(t, f, 'h'); if (n) { t = n; on = true; break; } } } return t; };
export const game = puzzleGame({
  meta, make: generate, init: (p) => p.start, solved: (p, s) => won(s), par: () => 420, cls: 'ca-game', quiet: true, ending: 5200, sound: () => null, key: () => null,
  hud: (p, s) => [['Home', `${rest(s)} of 52`], ['In the stock', s.stock.length]], note: () => 'Drag a card, or click it twice to send it off. A click on the stock turns cards.', mount: cardTable({ size: [W, H], places, take, move: go, auto, pace: 60, dealt: { x: 0, y: 0 }, order: (a, b, first) => (first ? a.y - b.y || a.x - b.x : a.c - b.c) }),
  extra(p, s, act) { if (won(s) || !open(s)) return null; return h('button', { type: 'button', class: 'btn primary', onclick: () => act(allHome(s)) }, 'Send everything home'); },
});
export const start = game.start;
