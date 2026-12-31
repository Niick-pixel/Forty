import { meta, generate } from './logic.js';
import { puzzleGame } from '../_engine/puzzle.js';
import { put } from '../_engine/grid.js';
import { hand } from '../_engine/hand.js';
import { h } from '../../../ui/dom.js';

export { meta };
const rc = (p, i) => `${Math.floor(i / p.n)},${i % p.n}`;
/** The slanted squares hold the sums: for the row to the right, and for the column below. */
export const game = puzzleGame({
  meta, cls: 'kk', size: (p) => [p.n, p.n], digits: () => 9, par: (p) => 30 + p.free * 12, sound: () => 'pencil',
  make: (rng, d) => { const q = generate(rng, d); const n = q.white.length; const p = { ...q, n }; p.open = Array.from({ length: n * n }, (_, i) => Boolean(q.white[Math.floor(i / n)][i % n])); p.free = Object.keys(q.solution).length - Object.keys(q.givens).length; p.sum = p.open.map((o, i) => (o ? null : Object.fromEntries(q.runs.filter((r) => r.head[0] === Math.floor(i / n) && r.head[1] === i % n).map((r) => [r.dir, r.sum])))); return p; },
  init: (p) => p.open.map((o, i) => (o && p.givens[rc(p, i)]) || 0), solved: (p, s) => p.open.every((o, i) => !o || s[i] === p.solution[rc(p, i)]), answer: (p) => p.open.map((o, i) => (o ? p.solution[rc(p, i)] : 0)),
  wrong: (p, s) => s.flatMap((v, i) => (v && v !== p.solution[rc(p, i)] ? [i] : [])), tap: (p, s) => s, digit: (p, s, i, n) => (p.open[i] && !p.givens[rc(p, i)] ? put(s, i, n) : null),
  cell: (p, s, i) => { if (!p.open[i]) { const { across, down } = p.sum[i]; return { cls: `kk-block${across || down ? ' sums' : ''}`, text: across || down ? h('span', { class: 'kk-sums' }, down ? h('span', { class: 'dn' }, String(down)) : null, across ? h('span', { class: 'ac' }, String(across)) : null) : null, label: [across && `${across} to the right`, down && `${down} below`].filter(Boolean).join(', ') || 'black' }; } const given = p.givens[rc(p, i)]; return { cls: `kk-c v${s[i]}${given ? ' given' : ''}`, text: s[i] ? (given ? String(s[i]) : hand(s[i])) : null, label: s[i] ? `${s[i]}${given ? ', given' : ''}` : 'empty' }; },
  note: (p, s) => `${s.filter((v, i) => p.open[i] && !v).length} squares left. No digit twice in one sum.`,
  score: ({ solved, seconds, checks, p }) => { const performance = solved ? Math.max(0.3, 0.6 + 0.4 * Math.min(1, (30 + p.free * 12) / Math.max(1, seconds)) - checks * 0.08) : 0; return { score: Math.round(performance * p.free * 40), accuracy: solved ? 1 : 0, performance }; },
});
export const start = game.start;
