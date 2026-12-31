import { meta, generate, wrong, solved } from './logic.js';
import { puzzleGame } from '../_engine/puzzle.js';
import { put } from '../_engine/grid.js';

export { meta };
const free = (p, s, i, v) => (p.clue[i] ? s : put(s, i, v));
export const game = puzzleGame({
  meta, make: generate, wrong, solved, cls: 'nuri', size: (p) => [p.n, p.n], init: (p) => new Array(p.n * p.n).fill(0), par: (p) => p.n * p.n * 4,
  cell: (p, s, i) => ({ cls: `${['', 'shade', 'keep'][s[i]]}${p.clue[i] ? ' clue' : ''}`, text: p.clue[i] ? String(p.clue[i]) : null, label: p.clue[i] ? `island of ${p.clue[i]}` : ['empty', 'sea', 'island'][s[i]] }),
  hud: (p, s) => [['Sea', `${s.filter((v) => v === 1).length} of ${p.sea.filter((v) => v === 1).length}`]], sound: (p, a, b) => (b.some((v, i) => v === 1 && a[i] !== 1) ? ['splash', { gain: 0.35 }] : 'pencil'), note: () => 'Each number is an island of that size. The sea is one piece, and never two by two.',
  tap: (p, s, i) => free(p, s, i, (s[i] + 1) % 3), alt: (p, s, i) => free(p, s, i, s[i] === 2 ? 0 : 2), answer: (p) => p.sea.slice(),
});
export const start = game.start;
