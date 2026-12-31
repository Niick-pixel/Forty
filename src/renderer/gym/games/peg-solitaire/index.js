import { meta, N, isHole, generate, jumps, play, left, solved, scoreRound } from './logic.js';
import { puzzleGame } from '../_engine/puzzle.js';
import { h } from '../../../ui/dom.js';

export { meta };
const xy = (i) => ({ x: i % N, y: Math.floor(i / N) });
/** Turned pegs on a wooden board. A peg jumps in an arc, and the one below it is lifted out. */
export const game = puzzleGame({
  meta, make: generate, solved, cls: 'pegs m-wood', skin: 'plain', cap: 170, frame: 40, size: () => [N, N], init: (p) => ({ b: p.pegs.slice(), id: p.pegs.map((v, i) => (v ? i + 1 : 0)), sel: -1 }),
  cell: (p, s, i) => (isHole(i) ? { cls: `hole${s.sel >= 0 && jumps(s.b).some((j) => j[0] === s.sel && j[2] === i) ? ' to' : ''}`, label: `${s.b[i] ? 'peg' : 'hole'}${s.sel === i ? ', chosen' : ''}` } : { cls: 'blank', label: 'outside' }),
  tap: (p, s, i) => { if (s.b[i]) return { ...s, sel: s.sel === i ? -1 : i }; const j = jumps(s.b).find((x) => x[0] === s.sel && x[2] === i); if (!j) return null; const b = play(s.b, j); const id = s.id.slice(); id[i] = id[j[0]]; id[j[0]] = 0; id[j[1]] = 0; return { b, id, sel: jumps(b).some((x) => x[0] === i) ? i : -1 }; },
  pieces: { make: () => h('div', { class: 'ps-peg' }, h('i')), face: (el, x) => el.classList.toggle('sel', x.face), move: 'hop', exit: (el) => el.animate([{ scale: '1', opacity: 1 }, { scale: '1.25', translate: el.style.translate, opacity: 1, offset: 0.4 }, { scale: '.4', opacity: 0 }], { duration: 320, delay: 90, easing: 'ease-in', fill: 'both' }), list: (p, s) => s.id.flatMap((k, i) => (k ? [{ key: k, ...xy(i), face: s.sel === i }] : [])) },
  sound: (p, a, b) => (left(a.b) !== left(b.b) ? ['wood', { note: 8 - (left(b.b) % 8) }] : ['tap', { gain: 0.5 }]), over: (p, s) => (jumps(s.b).length ? null : `No jumps left, ${left(s.b)} pegs. Undo, or start over.`), hud: (p, s) => [['Pegs', left(s.b)]], note: () => 'Click a peg, then the hole behind its neighbour.',
  score: ({ p, s, d, solved: ok }) => scoreRound({ d, left: left(s.b), start: left(p.pegs), solved: ok }),
});
export const start = game.start;
