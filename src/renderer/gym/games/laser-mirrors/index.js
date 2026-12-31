import { meta, generate, beam, lit, solved } from './logic.js';
import { puzzleGame } from '../_engine/puzzle.js';
import { put } from '../_engine/grid.js';
import { node } from '../_engine/draw.js';
import { h } from '../../../ui/dom.js';
import { still } from '../../stage/pieces.js';

export { meta };
const V = [[0, -1], [1, 0], [0, 1], [-1, 0]];
/** The way of the light as one line, from the lamp to the wall. */
export function ray(p, s) { const pts = [[-0.42, p.from[1] + 0.5]]; for (const b of beam(p, s)) { const x = (b.i % p.n) + 0.5; const y = Math.floor(b.i / p.n) + 0.5; if (b.from !== b.to) pts.push([x, y]); pts.end = [x + V[b.to][0] * 0.5, y + V[b.to][1] * 0.5]; } pts.push(pts.end || [0, p.from[1] + 0.5]); return `M${pts.map((q) => q.join(' ')).join('L')}`; }
/** A dark optical table: mirrors that turn, gems that light up, and a beam that runs along its whole way again after every turn. */
function mount(board, { p, sound }) {
  const pic = node('svg', { viewBox: `0 0 ${p.n} ${p.n}`, class: 'lz-pic', 'aria-hidden': 'true' }); const lines = ['glow', 'body', 'core'].map((c) => node('path', { class: `lz-${c}`, pathLength: 1 })); pic.append(...lines); const at = (i) => ({ '--x': i % p.n, '--y': Math.floor(i / p.n) }); const mirrors = p.start.map((v, i) => (v ? h('div', { class: 'lz-mirror', style: at(i) }, h('i')) : null)); const gems = new Map(p.gems.map((g) => [g, h('div', { class: 'lz-gem', style: at(g) }, h('i'))])); const lamp = h('div', { class: 'lz-lamp', style: { '--y': p.from[1] } }); board.append(pic, lamp, ...mirrors.filter(Boolean), ...gems.values()); let old = ''; let had = 0;
  return { draw(s, before) { s.forEach((v, i) => { if (v) mirrors[i].style.setProperty('--turn', v === 1 ? '-45deg' : '45deg'); }); const d = ray(p, s); if (d !== old) { old = d; for (const l of lines) { l.setAttribute('d', d); if (before && !still()) l.animate([{ strokeDasharray: '0 1' }, { strokeDasharray: '1 0' }], { duration: 420, delay: 110, easing: 'ease-out', fill: 'backwards' }); } } const on = new Set(lit(p, s)); gems.forEach((el, g) => el.classList.toggle('on', on.has(g))); if (before && on.size > had) sound('note', { note: on.size + 1, after: 0.3 }); had = on.size; } };
}
export const game = puzzleGame({
  meta, make: generate, solved, mount, cls: 'laser', skin: 'plain', cap: 150, frame: 40, size: (p) => [p.n, p.n], init: (p) => p.start.slice(), par: (p) => p.start.filter(Boolean).length * 8, answer: (p) => p.answer.slice(), sound: () => 'lamp',
  tap: (p, s, i) => (s[i] ? put(s, i, 3 - s[i]) : null), hud: (p, s) => [['Gems lit', `${lit(p, s).length} of ${p.gems.length}`]], note: () => 'Click a mirror to turn it.',
  cell: (p, s, i) => { const on = beam(p, s).some((b) => b.i === i); return { cls: s[i] ? 'has' : '', label: `${s[i] ? `mirror ${s[i] === 1 ? 'rising' : 'falling'}` : p.gems.includes(i) ? 'gem' : 'empty'}${on ? ', lit' : ''}` }; },
});
export const start = game.start;
