import { meta, generate, init, tap, mark, solved } from './logic.js';
import { puzzleGame } from '../_engine/puzzle.js';
import { h } from '../../../ui/dom.js';
import { node } from '../_engine/draw.js';
import { still } from '../../stage/pieces.js';

export { meta };
const INK = ['#ffd84d', '#8fd9b6', '#ffb0a0', '#a9c8ff', '#e6b8f0', '#ffc680'];
/** A stroke of a marker pen over every word that is found. */
export function strokes(board, p) {
  const pic = node('svg', { viewBox: `0 0 ${p.n} ${p.n}`, class: 'ws-ink', 'aria-hidden': 'true' }); board.append(pic); const seen = new Set();
  return (s) => { for (const w of s.found) if (!seen.has(w)) { seen.add(w); const c = p.at[w]; const [a, b] = [c[0], c.at(-1)].map((i) => [(i % p.n) + 0.5, Math.floor(i / p.n) + 0.5]); const len = Math.hypot(b[0] - a[0], b[1] - a[1]); const l = node('path', { d: `M${a}L${b}`, stroke: INK[(seen.size - 1) % INK.length], 'stroke-dasharray': `${len} ${len + 2}` }); pic.append(l); if (!still()) l.animate([{ strokeDashoffset: len }, { strokeDashoffset: 0 }], { duration: 160 + len * 45, easing: 'ease-out' }); } };
}
export const game = puzzleGame({
  mount: (board, ui) => ({ draw: strokes(board, ui.p) }), sound: (p, a, b) => (b.found.length > a.found.length ? ['bead', { note: b.found.length }] : 'pencil'),
  meta, make: generate, init, tap, rect: mark, tapOnly: () => true, solved, once: true, cls: 'wsrch', big: 42, room: 540, size: (p) => [p.n, p.n], par: (p) => Object.keys(p.at).length * (p.n + 3), answer: (p) => ({ found: Object.keys(p.at), from: -1 }),
  note: (p, s) => h('div', { class: 'ws-list' }, h('b', {}, p.theme), Object.keys(p.at).sort().map((w) => { const has = s.found.includes(w); return h('span', { class: has ? 'got' : '' }, p.blind && !has ? `${w.length} letters` : w); })),
  cell: (p, s, i) => { const w = s.found.findIndex((x) => p.at[x].includes(i)); return { text: p.grid[i].toUpperCase(), cls: `${w >= 0 ? 'hit' : ''}${s.from === i ? ' sel' : ''}`, label: `${p.grid[i]}${w >= 0 ? ', found' : ''}` }; },
});
export const start = game.start;
