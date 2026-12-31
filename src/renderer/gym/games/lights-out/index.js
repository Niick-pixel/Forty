import { meta, generate, press, solved } from './logic.js';
import { puzzleGame } from '../_engine/puzzle.js';
import { h } from '../../../ui/dom.js';
import { still } from '../../stage/pieces.js';

export { meta };
/** A house at dusk. Every cell is a window; the light goes on in the one you touched first, then at its neighbours. */
function mount(board, { p }) {
  const sky = h('div', { class: 'lo-sky', 'aria-hidden': 'true' }, Array.from({ length: 34 }, (_, i) => h('i', { style: { left: `${(i * 37.7 + 5) % 100}%`, top: `${(i * i * 7.3) % 62}%`, '--s': 0.5 + ((i * 13) % 10) / 9 } })), h('b')); board.prepend(sky, h('div', { class: 'lo-roof', 'aria-hidden': 'true' }, h('i'), h('i')), h('div', { class: 'lo-ground', 'aria-hidden': 'true' }));
  const cells = [...board.querySelectorAll('.pz-cell')]; const lights = () => board.style.setProperty('--on', String(cells.filter((c) => c.classList.contains('lit')).length / cells.length));
  return { draw(s, before) { if (before) { const changed = s.map((v, i) => (v !== before[i] ? i : -1)).filter((i) => i >= 0); const mid = changed.find((i) => changed.every((j) => Math.abs((i % p.n) - (j % p.n)) + Math.abs(Math.floor(i / p.n) - Math.floor(j / p.n)) <= 1)); cells.forEach((c, i) => c.style.setProperty('--late', `${mid !== undefined && i !== mid && changed.includes(i) ? 60 : 0}ms`)); } lights(); },
    end(ok) { if (ok && !still()) board.classList.add('asleep'); } };
}
export const game = puzzleGame({
  meta, make: generate, solved, mount, cls: 'lo', skin: 'plain', cap: 176, frame: 30, under: 96, size: (p) => [p.n, p.n], init: (p) => p.lights.slice(), best: (p) => p.best, colors: ['#ffd98a', '#8ea6ff', '#ffffff'],
  note: () => 'A click switches a window and the ones beside it. Put every light out.', won: () => 'All dark. Good night.', sound: (_p, a, b) => [b.reduce((x, y) => x + y, 0) < a.reduce((x, y) => x + y, 0) ? 'tap' : 'lamp', { note: 2 }],
  cell: (p, s, i) => ({ cls: s[i] ? 'lit' : '', text: h('i', { class: 'lo-win' }), label: s[i] ? 'on' : 'off' }), tap: (p, s, i) => press(p.n, s, i),
});
export const start = game.start;
