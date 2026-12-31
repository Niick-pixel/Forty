import { meta, generate, move, won, goesHome } from './logic.js';
import { puzzleGame } from '../_engine/puzzle.js';
import { cardTable, CARD_H } from '../_engine/patience.js';
import { h } from '../../../ui/dom.js';

export { meta };
const G = 1.13; const W = 7 * G + 1; const H = 6; const TOP = 1.66; const NAMES = ['spades', 'hearts', 'diamonds', 'clubs'];
const top = (s, i) => `c${i}:${s.cols[i].length - 1}`;
export function places(s) {
  const cards = []; const add = (c, x, y, more) => cards.push({ c, x, y, z: cards.length, up: true, ...more }); const piles = [];
  s.free.forEach((c, i) => { piles.push({ id: `f${i}`, x: i * G, y: 0, label: 'Free place' }); if (c >= 0) add(c, i * G, 0, { from: `f${i}`, on: `f${i}` }); }); s.home.forEach((n, q) => { piles.push({ id: `h${q}`, x: (4 + q) * G, y: 0, suit: q, label: `Home of ${NAMES[q]}` }); for (let r = 0; r < n; r++) add(r * 4 + q, (4 + q) * G, 0, { on: `h${q}` }); });
  s.cols.forEach((col, i) => { const room = H - TOP - CARD_H; const gap = Math.min(0.36, room / Math.max(1, col.length - 1)); piles.push({ id: `c${i}`, x: i * G, y: TOP, h: CARD_H + gap * Math.max(0, col.length - 1), label: `Column ${i + 1}, empty` }); col.forEach((c, k) => add(c, i * G, TOP + k * gap, { from: `c${i}:${k}`, on: `c${i}` })); }); return { cards, piles };
}
export const take = (s, from) => { if (from[0] === 'f') return [s.free[from[1]]]; const c = s.cols[from[1]].slice(Number(from.slice(3))); const t = c.every((_, i) => !i || move({ ...s, free: [-1, -1, -1, -1], cols: s.cols.map((x, k) => (k === Number(from[1]) ? c : [])) }, `c${from[1]}:0`, `c${(Number(from[1]) + 1) % 8}`)); return t ? c : null; };
const go = (s, from, to) => move(s, from, to[0] === 'h' ? 'h' : to);
const auto = (s, from) => { const k = s.free.indexOf(-1); return move(s, from, 'h') || s.cols.reduce((a, c, j) => a || (c.length ? move(s, from, `c${j}`) : null), null) || (from[0] === 'c' && k >= 0 && from === top(s, from[1]) ? move(s, from, `f${k}`) : null); };
const safe = (s) => { let t = s; for (let on = true; on;) { on = false; const low = Math.min(...t.home); for (const f of [...t.cols.flatMap((c, i) => (c.length ? [top(t, i)] : [])), ...t.free.flatMap((c, i) => (c >= 0 ? [`f${i}`] : []))]) { const c = f[0] === 'c' ? t.cols[f[1]].at(-1) : t.free[f[1]]; if (!goesHome(t, c) || Math.floor(c / 4) > low + 1) continue; t = move(t, f, 'h'); on = true; break; } } return t; };
export const game = puzzleGame({
  meta, make: generate, init: (p) => p.start, solved: (p, s) => won(s), par: (p) => p.ranks * 32, cls: 'ca-game', quiet: true, ending: 5200, sound: () => null, key: () => null,
  hud: (p, s) => [['Home', `${s.home.reduce((a, b) => a + b, 0)} of ${p.ranks * 4}`], ['Free places', s.free.filter((c) => c < 0).length]], note: () => 'Drag a card or a run, or click a card twice to send it off.', mount: cardTable({ size: [W, H], places, take, move: go, auto, pace: 60, dealt: { x: W / 2 - 0.5, y: 0 }, order: (a, b, first) => (first ? a.y - b.y || a.x - b.x : a.c - b.c) }),
  extra(p, s, act) { const t = safe(s); return h('button', { type: 'button', class: 'btn', disabled: t === s, onclick: () => act(t) }, 'Send home what is safe'); },
});
export const start = game.start;
