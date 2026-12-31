import { meta, initial, moves, play, winner, ai } from './logic.js';
import { versusGame } from '../_engine/versus.js';
import { sides } from '../_engine/men.js';
import { node } from '../_engine/draw.js';
import { h } from '../../../ui/dom.js';

export { meta };
const GAP = 0.34; const SHAPE = { 1: ['M22 20Q50 48 79 81', 'M79 21Q52 47 20 80'], 2: ['M52 17Q18 20 19 51Q22 84 52 82Q83 80 81 48Q78 18 47 18'], 3: ['M22 50Q50 45 78 51'] };
/** A cross or a ring, written with a pen. */
const mark = (p, cls = '') => { const s = node('svg', { viewBox: '0 0 100 100', class: `ut-m p${p} ${cls}`, 'aria-hidden': 'true' }); (SHAPE[p] || []).forEach((d) => s.append(node('path', { d, pathLength: 1 }))); return s; };
/** Nine sheets of paper. A frame glides to the sheet where the next mark has to go. */
function mount(board, { sound }) {
  let act = null; const cell = (m) => h('button', { type: 'button', 'data-k': m, class: 'ut-c', onclick: () => act(m) }); const cells = Array.from({ length: 81 }, (_, m) => cell(m));
  const sheets = Array.from({ length: 9 }, (_, k) => h('div', { class: 'ut-b m-paper', style: { '--x': k % 3, '--y': Math.floor(k / 3) } }, cells.slice(k * 9, k * 9 + 9))); const frame = h('div', { class: 'ut-go', 'aria-hidden': 'true' }); board.append(h('div', { class: 'utb', style: { '--gap': GAP } }, frame, sheets));
  return { draw(s, ui) {
    act = ui.act; const where = ui.over ? null : s.go; frame.className = `ut-go${where == null ? ' off' : where < 0 ? ' all' : ''} p${s.p}`; if (where >= 0) { frame.style.setProperty('--x', where % 3); frame.style.setProperty('--y', Math.floor(where / 3)); }
    s.b.forEach((v, m) => { const el = cells[m]; if (v && !el.firstChild) el.append(mark(v)); el.disabled = !ui.moves.includes(m); el.classList.toggle('last', ui.last === m); el.setAttribute('aria-label', `Board ${Math.floor(m / 9) + 1}, square ${(m % 9) + 1}: ${['empty', 'you', 'computer'][v]}`); });
    s.w.forEach((w, k) => { if (w && !sheets[k].dataset.w) { sheets[k].dataset.w = w; sheets[k].append(mark(w, 'big')); sound(w === 1 ? 'win' : 'drop', { gain: 0.5, after: 0.15 }); } sheets[k].classList.toggle('dim', !w && !ui.over && s.go >= 0 && s.go !== k); });
  } };
}
const won = (s, p) => s.w.filter((w) => w === p).length;
export const game = versusGame({ meta, mount, initial, moves, play, winner, ai, cls: 'uttt', grid: [9 + 2 * GAP + 0.3, 9 + 2 * GAP + 0.3, { cap: 130 }], delay: 480, colors: ['#2f6fc4', '#d9622b', '#5fc29b'], sound: () => 'pencil', share: (s) => won(s, 1) / 3, note: (s, ui) => (ui.mine ? (s.go < 0 ? 'Play on any sheet.' : 'Play on the framed sheet.') : 'The computer is thinking…'),
  side: (s, ui) => sides(ui, { you: h('i', {}, mark(1)), pc: h('i', {}, mark(2)), a: won(s, 1), b: won(s, 2), text: 'sheets won. The square you choose decides the sheet the other plays on.' }) });
export const start = game.start;
