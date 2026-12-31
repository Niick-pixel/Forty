import { meta, shape, initial, moves, play, winner, boxes, ai } from './logic.js';
import { versusGame } from '../_engine/versus.js';
import { sides } from '../_engine/men.js';
import { node } from '../_engine/draw.js';
import { h } from '../../../ui/dom.js';

export { meta };
const wob = (k) => Math.sin(k * 12.9898) * 0.035;
/** A line as a hand draws it: nearly straight. */
const stroke = (x, y, across, k) => { const [a, b, c, d] = [wob(k), wob(k + 9), wob(k + 5), wob(k + 3)]; return across ? `M${x + 0.03} ${y + a}C${x + 0.35} ${y + b} ${x + 0.65} ${y + c} ${x + 0.97} ${y + d}` : `M${x + a} ${y + 0.03}C${x + b} ${y + 0.35} ${x + c} ${y + 0.65} ${x + d} ${y + 0.97}`; };
/** Squared paper and two pens. A line is drawn where you click, a closed box is hatched in its owner's colour. */
function mount(board, { stage, sound }) {
  let pic = null; let lines = []; let fills = []; let hits = []; let act = null;
  const build = (s) => {
    const { n } = s; const { flat, lines: all } = shape(n); pic = node('svg', { viewBox: `-.28 -.28 ${n + 0.56} ${n + 0.56}`, class: 'db-pic', 'aria-hidden': 'true' });
    fills = s.own.map((_, i) => { const x = i % n; const y = Math.floor(i / n); const g = node('g', { class: 'db-box' }); let d = ''; for (let k = 1; k < 10; k++) { const t = k * 0.2; const a = [x + Math.min(1, t), y + Math.max(0, t - 1)]; const b = [x + Math.max(0, t - 1), y + Math.min(1, t)]; d += k % 2 ? `M${a}L${b}` : `M${b}L${a}`; } g.append(node('path', { d, pathLength: 1, 'clip-path': 'inset(0)' })); pic.append(g); return g; });
    const place = (i) => { const across = i < flat; const k = across ? i : i - flat; return { across, x: across ? k % n : k % (n + 1), y: across ? Math.floor(k / n) : Math.floor(k / (n + 1)) }; };
    lines = Array.from({ length: all }, (_, i) => { const q = place(i); const e = node('path', { d: stroke(q.x, q.y, q.across, i), pathLength: 1, class: 'db-line' }); pic.append(e); return e; });
    for (let i = 0; i < (n + 1) ** 2; i++) pic.append(node('circle', { cx: i % (n + 1), cy: Math.floor(i / (n + 1)), r: 0.055, class: 'db-dot' }));
    hits = Array.from({ length: all }, (_, i) => { const q = place(i); return h('button', { type: 'button', 'data-k': i, class: `db-l ${q.across ? 'a' : 'u'}`, style: { '--x': q.x, '--y': q.y }, 'aria-label': '', onclick: () => act(i), onpointerenter: () => lines[i].classList.add('hint'), onpointerleave: () => lines[i].classList.remove('hint'), onfocus: () => lines[i].classList.add('hint'), onblur: () => lines[i].classList.remove('hint') }); });
    board.append(h('div', { class: 'dbb m-paper', style: { '--n': n } }, pic, hits)); stage?.grid(n + 0.7, n + 0.7, { cap: 270 });
  };
  return { draw(s, ui, before) {
    if (!pic) build(s); act = ui.act; const { flat } = shape(s.n);
    s.e.forEach((v, i) => { const e = lines[i]; if (v && !e.dataset.p) { e.dataset.p = v; e.classList.remove('hint'); } e.classList.toggle('last', ui.last === i); const across = i < flat; const k = across ? i : i - flat; const w = across ? s.n : s.n + 1; const b = hits[i]; b.disabled = !ui.mine || Boolean(v); b.setAttribute('aria-label', `${across ? 'Flat' : 'Upright'} line, row ${Math.floor(k / w) + 1}, column ${(k % w) + 1}${v ? ', drawn' : ''}`); });
    let c = 0; s.own.forEach((o, i) => { if (o && !fills[i].dataset.p) { fills[i].dataset.p = o; if (before) sound('note', { note: o === 1 ? 4 + c * 2 : 1, after: 0.2 + c++ * 0.12, gain: 0.7 }); } });
  } };
}
const pen = (p) => h('i', { class: `db-pen p${p}` });
export const game = versusGame({ meta, mount, initial, moves, play, winner, ai, cls: 'dbx', delay: 560, colors: ['#2f6fc4', '#d9622b', '#5fc29b'], sound: () => 'pencil', share: (s) => (boxes(s, 1) / s.own.length) * 2, note: (s, ui) => (ui.mine ? (ui.last != null && s.own.some(Boolean) ? 'Your turn.' : 'Your turn: draw a line between two dots.') : 'The computer is thinking…'),
  side: (s, ui) => sides(ui, { you: pen(1), pc: pen(2), a: boxes(s, 1), b: boxes(s, 2), text: `boxes, of ${s.own.length}. A closed box means another turn.` }) });
export const start = game.start;
