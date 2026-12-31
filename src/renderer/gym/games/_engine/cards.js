// Playing cards, drawn with plain shapes so no pictures are needed. A card is a number: rank × 4 + suit.
import { svg, node } from './draw.js';
export const SUITS = ['♠', '♥', '♦', '♣']; export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']; const NAMES = ['spades', 'hearts', 'diamonds', 'clubs']; const LONG = { A: 'ace', J: 'jack', Q: 'queen', K: 'king' };
export const suit = (c) => c % 4; export const rank = (c) => Math.floor(c / 4); export const red = (c) => c % 4 === 1 || c % 4 === 2; export const cardName = (c) => `${LONG[RANKS[rank(c)]] || RANKS[rank(c)]} of ${NAMES[suit(c)]}`;
/** Can c lie on top of `on` in a column: one lower, other colour? */
export const fits = (c, on) => rank(on) === rank(c) + 1 && red(on) !== red(c);

const SHAPE = ['M0 -10C3 -5 9 -2 9 4C9 9 3 10 1.2 6.4L3.4 11H-3.4L-1.2 6.4C-3 10 -9 9 -9 4C-9 -2 -3 -5 0 -10Z', 'M0 10.5C-4 5 -10 1.6 -10 -4C-10 -10.5 -2 -11 0 -5C2 -11 10 -10.5 10 -4C10 1.6 4 5 0 10.5Z', 'M0 -11.5L8 0L0 11.5L-8 0Z', 'M0 -10.5A4.7 4.7 0 0 1 4.2 -3.6A4.7 4.7 0 1 1 1.3 5L3.4 11H-3.4L-1.3 5A4.7 4.7 0 1 1 -4.2 -3.6A4.7 4.7 0 0 1 0 -10.5Z'];
const INK = ['#1d2230', '#cf3535', '#cf3535', '#1d2230'];
const pip = (q, x, y, k = 1, turn = 0) => ['path', { d: SHAPE[q], transform: `translate(${x} ${y})${turn ? ' rotate(180)' : ''} scale(${k})` }];
const [L, M, R] = [31, 50, 69]; const PIPS = { 2: [[M, 30], [M, 112]], 3: [[M, 30], [M, 71], [M, 112]], 4: [[L, 30], [R, 30], [L, 112], [R, 112]], 5: [[L, 30], [R, 30], [M, 71], [L, 112], [R, 112]], 6: [[L, 30], [R, 30], [L, 71], [R, 71], [L, 112], [R, 112]], 7: [[L, 30], [R, 30], [M, 50], [L, 71], [R, 71], [L, 112], [R, 112]], 8: [[L, 30], [R, 30], [M, 50], [L, 71], [R, 71], [M, 92], [L, 112], [R, 112]], 9: [[L, 28], [R, 28], [L, 57], [R, 57], [M, 71], [L, 85], [R, 85], [L, 114], [R, 114]], 10: [[L, 28], [R, 28], [M, 42], [L, 57], [R, 57], [L, 85], [R, 85], [M, 100], [L, 114], [R, 114]] };
/** Jack, queen and king from a few plain shapes: half a figure, and the same half turned round. */
function court(r, q) {
  const a = red(q) ? '#c93a3a' : '#2c4a86'; const gold = '#e2ae42'; const skin = '#f3d6b8'; const ink = '#262a36'; const robe = [['path', { d: 'M24 71V66Q26 53 41 50L50 60L59 50Q74 53 76 66V71Z', fill: a }], ['path', { d: 'M41 50L50 60L59 50L56 71H44Z', fill: gold }], ['path', { d: 'M50 60V71', stroke: ink, 'stroke-width': 1.6 }], ...[31, 69].map((x) => ['circle', { cx: x, cy: 63, r: 3, fill: gold }])];
  const hair = ['#7a4a2a', '#c98c3a', '#5a4638'][r - 10]; const head = [['path', { d: r === 11 ? 'M37 36Q34 52 40 54H60Q66 52 63 36Z' : 'M38 36Q36 48 41 48H59Q64 48 62 36Z', fill: hair }], ['ellipse', { cx: 50, cy: 40, rx: 9.5, ry: 11.5, fill: skin }], ['path', { d: 'M46.5 39H46.6M53.5 39H53.6', stroke: ink, 'stroke-width': 2.4, 'stroke-linecap': 'round' }], ['path', { d: r === 12 ? 'M41 42Q50 48 59 42Q60 56 50 57Q40 56 41 42Z' : 'M47.5 45.5Q50 47.5 52.5 45.5', fill: r === 12 ? hair : 'none', stroke: r === 12 ? 'none' : ink, 'stroke-width': 1.4 }]];
  const hat = r === 10 ? [['path', { d: 'M36 33Q40 20 56 22Q66 24 64 33Z', fill: a }], ['path', { d: 'M36 33H64V36H36Z', fill: gold }], ['path', { d: 'M60 25Q70 12 74 22Q70 26 62 28Z', fill: gold }]] : r === 11 ? [['path', { d: 'M37 33L35 21L43 27L50 17L57 27L65 21L63 33Z', fill: gold }], ...[[35, 20], [50, 16], [65, 20]].map(([x, y]) => ['circle', { cx: x, cy: y, r: 2.6, fill: a }])] : [['path', { d: 'M36 33V18L43 25L50 14L57 25L64 18V33Z', fill: gold }], ['path', { d: 'M36 29H64V33H36Z', fill: a }]];
  const half = [...robe, ...head, ...hat, pip(q, 29, 32, 0.62)]; const g = (turn) => { const e = node('g', turn ? { transform: 'rotate(180 50 71)' } : {}); for (const [t, x] of half) e.append(node(t, t === 'path' && x.transform ? { ...x, fill: INK[q] } : x)); return e; };
  return [['rect', { x: 20, y: 11, width: 60, height: 120, rx: 4, fill: '#fbf3df', stroke: a, 'stroke-width': 1.4 }], g(false), g(true), ['path', { d: 'M20.5 71H79.5', stroke: gold, 'stroke-width': 2 }]];
}
/** The front of a card as a picture of 100 by 142. */
export function front(c) {
  const q = suit(c); const r = rank(c); const col = INK[q]; const corner = (turn) => { const g = node('g', { fill: col, ...(turn ? { transform: 'rotate(180 50 71)' } : {}) }); g.append(node('text', { x: 10.5, y: 20, 'text-anchor': 'middle', 'font-size': r === 9 ? 17 : 20, 'font-weight': 750, 'letter-spacing': r === 9 ? -2 : 0 }, RANKS[r]), node(...pip(q, 10.5, 32, 0.62))); return g; };
  const body = r > 9 ? court(r, q) : r === 0 ? [['path', { ...pip(q, 50, 71, 2.6)[1], fill: col }]] : PIPS[r + 1].map(([x, y]) => ['path', { ...pip(q, x, y, r > 6 ? 0.84 : 0.95, y > 71)[1], fill: col }]);
  return svg([100, 142], [...body, corner(false), corner(true)], cardName(c), { class: 'ca-svg', 'aria-hidden': 'true' });
}
/** Only the sign of a suit, for the empty places. */
export const sign = (q) => svg([24, 24], [['path', { d: SHAPE[q], transform: 'translate(12 12)', fill: 'currentColor' }]], NAMES[q], { 'aria-hidden': 'true' });
