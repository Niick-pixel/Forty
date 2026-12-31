import { meta, generate, init, step, clearLine, solved, lineAt } from './logic.js';
import { puzzleGame, TONES } from '../_engine/puzzle.js';
import { node } from '../_engine/draw.js';
import { h } from '../../../ui/dom.js';

export { meta };
/** Pipes: each pair is joined by one shiny tube, and water shoots through it once it is whole. */
function mount(board, { p, sound }) {
  const pic = node('svg', { viewBox: `0 0 ${p.n} ${p.n}`, class: 'nk-pic', 'aria-hidden': 'true' }); const tubes = p.lines.map((_, k) => { const g = node('g', { style: `--tone: ${TONES[k % TONES.length]}` }); g.append(...['edge', 'tube', 'shine', 'flow'].map((c) => node('path', { class: `nk-${c}`, pathLength: 1 }))); pic.append(g); return g; }); board.append(pic); const was = p.lines.map(() => false);
  return { draw(s, before) { s.forEach((l, k) => { const d = l.length > 1 ? `M${l.map((i) => `${(i % p.n) + 0.5} ${Math.floor(i / p.n) + 0.5}`).join('L')}` : ''; for (const x of tubes[k].children) x.setAttribute('d', d); const full = l.length > 1 && p.ends[l[0]] === k && p.ends[l.at(-1)] === k; tubes[k].classList.toggle('full', full); if (full && !was[k] && before) sound('pour', { gain: 0.6 }); was[k] = full; }); } };
}
export const game = puzzleGame({
  meta, make: generate, init, step, solved, mount, cls: 'pipes', skin: 'plain', cap: 150, size: (p) => [p.n, p.n], par: (p) => p.n * p.n * 1.8, tap: clearLine, answer: (p) => p.lines.map((l) => l.slice()), sound: () => ['tap', { gain: 0.35 }],
  cell: (p, s, i) => { const k = lineAt(p, s, i); return { tone: k >= 0 ? k : null, cls: `${p.ends[i] >= 0 ? 'end' : ''}${k >= 0 && s[k].includes(i) ? ' wet' : ''}`, text: p.ends[i] >= 0 ? h('span', { class: 'nk-end' }, String(p.ends[i] + 1)) : null, label: `${p.ends[i] >= 0 ? `number ${p.ends[i] + 1}` : k >= 0 ? `line ${k + 1}` : 'empty'}` }; },
  hud: (p, s) => [['Filled', `${Math.round((s.reduce((a, l) => a + l.length, 0) / (p.n * p.n)) * 100)} %`], ['Joined', `${s.filter((l, k) => l.length > 1 && p.ends[l[0]] === k && p.ends[l.at(-1)] === k).length} of ${p.lines.length}`]], note: () => 'Drag from a number to its twin. Every square is used.',
});
export const start = game.start;
