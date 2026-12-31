import { meta, generate, init, move, solved, stuck } from './logic.js';
import { puzzleGame, scorePuzzle } from '../_engine/puzzle.js';
import { h } from '../../../ui/dom.js';

export { meta };
const xy = (p, i) => ({ x: i % p.w, y: Math.floor(i / p.w) }); const inside = (p, i) => !p.wall[i]; const edge = (p, i) => [1, -1, p.w, -p.w, p.w + 1, p.w - 1, -p.w - 1, 1 - p.w].some((v) => { const j = i + v; return j >= 0 && j < p.wall.length && Math.abs((j % p.w) - (i % p.w)) < 2 && inside(p, j); });
/** A warehouse seen from above: stone walls with a front, wooden crates that slide, and a keeper who looks where they walk. */
export const game = puzzleGame({
  meta, make: generate, init, solved, cls: 'soko', skin: 'plain', cap: 150, size: (p) => [p.w, p.hh], key: (p, s, dir) => step(p, s, dir),
  cell: (p, s, i) => { const goal = p.goals.includes(i); const box = s.boxes.includes(i); const wall = p.wall[i]; return { cls: wall ? (edge(p, i) ? `wall${p.wall[i + p.w] || i + p.w >= p.wall.length ? '' : ' front'}` : 'void') : `floor f${(i % p.w + Math.floor(i / p.w)) % 2}${goal ? ' sk-goal' : ''}`, label: wall ? 'wall' : `${box ? 'box' : s.me === i ? 'you' : 'floor'}${goal ? ' on a goal' : ''}` }; },
  pieces: { make: (x) => (x.key === 'me' ? h('div', { class: 'sk-me' }, h('i', {}, h('b'), h('b'))) : h('div', { class: 'sk-box' }, h('i'))), face: (el, x) => { if (x.key === 'me') el.style.setProperty('--turn', `${x.face}deg`); else el.classList.toggle('in', x.face); }, move: (el, a, b) => { const go = (q) => `calc(${q.x} * var(--cell)) calc(${q.y} * var(--cell))`; return el.animate([{ translate: go(a) }, { translate: go(b) }], { duration: 130, easing: 'ease-out' }); },
    list: (p, s) => [...s.boxes.map((b, k) => ({ key: `b${k}`, ...xy(p, b), z: 2, face: p.goals.includes(b) })), { key: 'me', ...xy(p, s.me), z: 3, face: s.turn ?? 180 }] },
  tap: (p, s, i) => { const dir = { [-1]: 'left', 1: 'right', [-p.w]: 'up', [p.w]: 'down' }[i - s.me]; return dir ? step(p, s, dir) : null; },
  sound: (p, a, b) => (a.pushes === b.pushes ? ['tap', { gain: 0.35 }] : b.boxes.some((x) => p.goals.includes(x) && !a.boxes.includes(x)) ? ['bead', { note: b.boxes.filter((x) => p.goals.includes(x)).length + 2 }] : ['slide', { gain: 0.7 }]),
  over: (p, s) => (stuck(p, s) ? 'A box is stuck in a corner. Undo, or start over.' : null), hud: (p, s) => [['Pushes', s.pushes], ['Fewest', p.pushes], ['Home', `${s.boxes.filter((b) => p.goals.includes(b)).length} of ${p.goals.length}`]], note: () => 'Arrow keys, or click next to yourself.',
  score: ({ p, s, d, solved: ok, seconds }) => scorePuzzle({ solved: ok, d, seconds, moves: s.pushes, best: p.pushes }),
});
/** A step, and which way the keeper looks then: the shorter way round. */
function step(p, s, dir) { const n = move(p, s, dir); if (!n) return null; const want = { up: 0, right: 90, down: 180, left: 270 }[dir]; const was = s.turn ?? 180; return { ...n, turn: was + ((((want - was) % 360) + 540) % 360) - 180 }; }
export const start = game.start;
