import { meta, generate, wrong, solved } from './logic.js';
import { puzzleGame } from '../_engine/puzzle.js';
import { svg } from '../_engine/draw.js';
import { borders, put } from '../_engine/grid.js';

export { meta };
const star = () => svg([40, 40], [['path', { d: 'M20 3L25.2 14.4L37.5 15.8L28.3 24.2L30.8 36.4L20 30.3L9.2 36.4L11.7 24.2L2.5 15.8L14.8 14.4Z' }]], '', { class: 'sb-star', 'aria-hidden': 'true' });
export const game = puzzleGame({
  meta, make: generate, wrong, solved, cls: 'areas tint sb', size: (p) => [p.n, p.n], init: (p) => new Array(p.n * p.n).fill(0), par: (p) => p.n * p.n * 3,
  cell: (p, s, i) => ({ cls: `a${p.area[i] % 9} m${s[i]}${borders(p.area, p.n, i)}`, text: s[i] === 1 ? star() : s[i] ? '·' : null, label: ['empty', 'star', 'no star'][s[i]] }),
  sound: (p, a, b) => { const n = (x) => x.filter((v) => v === 1).length; return n(b) > n(a) ? ['bead', { note: n(b) }] : ['pencil', { gain: 0.6 }]; }, hud: (p, s) => [['Stars', `${s.filter((v) => v === 1).length} of ${p.n}`]], note: () => 'One star in every row, column and colour. Stars never touch.',
  tap: (p, s, i) => put(s, i, (s[i] + 1) % 3), alt: (p, s, i) => put(s, i, s[i] === 2 ? 0 : 2), answer: (p) => { const s = new Array(p.n * p.n).fill(0); p.stars.forEach((i) => { s[i] = 1; }); return s; },
});
export const start = game.start;
