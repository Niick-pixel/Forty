import { meta, AT, MILLS, initial, moves, play, winner, ai, has } from './logic.js';
import { versusGame } from '../_engine/versus.js';
import { sides, names } from '../_engine/men.js';
import { node } from '../_engine/draw.js';
import { h } from '../../../ui/dom.js';
import { pieces, layer } from '../../stage/pieces.js';

export { meta };
const LINES = `${[0, 1, 2].map((r) => `M${r + 0.5} ${r + 0.5}H${6.5 - r}V${6.5 - r}H${r + 0.5}Z`).join('')}M3.5 .5V2.5M3.5 4.5V6.5M.5 3.5H2.5M4.5 3.5H6.5`;
/** Lines burnt into wood, stones that slide along them, and a glow along a finished mill. */
function mount(board, { sound }) {
  const pic = node('svg', { viewBox: '0 0 7 7', class: 'mo-pic', 'aria-hidden': 'true' }); pic.append(node('path', { d: LINES })); AT.forEach(([x, y]) => pic.append(node('circle', { cx: x + 0.5, cy: y + 0.5, r: 0.085 }))); const glow = node('path', { class: 'mo-mill', pathLength: 1 }); pic.append(glow);
  const top = layer(7, 7, 'mo-men'); let click = null; const hits = AT.map(([x, y], i) => h('button', { type: 'button', 'data-k': i, class: 'mo-hit', style: { '--x': x, '--y': y }, onclick: () => click(i) })); board.append(h('div', { class: 'mob m-wood' }, pic, top, hits));
  const id = names(); const p = pieces(top, { make: (x) => h('div', { class: `mo-m p${x.owner}` }, h('i')), enter: 'place', move: 'slide', exit: 'lift' }); let mill = '';
  return { draw(s, ui, before) {
    const sel = ui.sel || {}; const from = s.hand[1] ? -1 : sel.from; const b = s.b.slice(); if (sel.to !== undefined) { if (sel.from >= 0) b[sel.from] = 0; b[sel.to] = 1; }
    const can = (i) => (sel.to !== undefined ? ui.moves.some((m) => m.from === from && m.to === sel.to && m.take === i) : (from !== undefined && ui.moves.some((m) => m.from === from && m.to === i)) || (from !== -1 && ui.moves.some((m) => m.from === i)));
    click = (i) => { if (sel.to !== undefined) { ui.act(ui.moves.find((m) => m.from === from && m.to === sel.to && m.take === i)); return; } if (from !== -1 && s.b[i] === 1) { ui.select(ui.moves.some((m) => m.from === i) ? { from: i } : null); return; } const fit = ui.moves.filter((m) => m.from === from && m.to === i); if (!fit.length) return; if (fit[0].take < 0) ui.act(fit[0]); else { sound('stone'); ui.select({ from, to: i }); } };
    const ids = id(b); p.show(b.flatMap((v, i) => (v ? [{ key: ids[i], owner: v, x: AT[i][0], y: AT[i][1] }] : [])), { quick: !before });
    b.forEach((v, i) => { const el = v ? p.el(ids[i]) : null; el?.classList.toggle('up', sel.from === i && sel.to === undefined); el?.classList.toggle('take', sel.to !== undefined && can(i)); el?.classList.toggle('last', ui.last?.to === i && sel.to === undefined); });
    hits.forEach((el, i) => { el.disabled = !ui.mine || !can(i); el.classList.toggle('can', !b[i] && can(i)); el.setAttribute('aria-label', `Row ${AT[i][1] + 1}, column ${AT[i][0] + 1}: ${['empty', 'your piece', 'computer’s piece'][b[i]]}`); });
    const at = sel.to ?? ui.last?.to; const line = at !== undefined && b[at] ? MILLS.find((m) => m.includes(at) && m.every((c) => b[c] === b[at])) : null; const key = line && (sel.to !== undefined || ui.last?.take >= 0) ? line.join() : ''; if (key !== mill) { mill = key; if (key) { const [a, , c] = [...line].sort((x, y) => AT[x][0] - AT[y][0] || AT[x][1] - AT[y][1]); glow.setAttribute('d', `M${AT[a][0] + 0.5} ${AT[a][1] + 0.5}L${AT[c][0] + 0.5} ${AT[c][1] + 0.5}`); glow.setAttribute('class', `mo-mill on p${b[at]}`); sound('bead', { note: 5, after: 0.12 }); } else glow.setAttribute('class', 'mo-mill'); }
  } };
}
const man = (p) => h('i', { class: `mo-m p${p}` }, h('i')); const hand = (s, p) => h('div', { class: 'mo-hand', 'aria-label': `${s.hand[p]} still to place` }, Array.from({ length: s.hand[p] }, () => man(p)));
// sel: { from, to } while choosing: first a piece (or -1 when placing), then a point, then a piece to take
export const game = versusGame({ meta, mount, initial, moves, play, winner, ai, cls: 'mor', grid: [7, 7, { frame: 26, cap: 175 }], delay: 620, colors: ['#4aa3e0', '#e69f00', '#fff'], sound: () => 'stone', share: (s) => 1 - (has(s, 2) + s.hand[2]) / 9,
  note: (s, ui) => { if (!ui.mine) return 'The computer is thinking…'; if (ui.sel?.to !== undefined) return 'A mill! Click a piece of the computer to take it.'; return s.hand[1] ? 'Place a piece on a crossing.' : ui.sel ? 'Now click where it goes.' : `Move a piece${has(s, 1) === 3 ? ': you may jump anywhere' : ''}.`; },
  side: (s, ui) => h('div', { class: 'mo-side' }, sides(ui, { you: man(1), pc: man(2), a: has(s, 1) + s.hand[1], b: has(s, 2) + s.hand[2] }), s.hand[1] || s.hand[2] ? h('small', { class: 'muted' }, 'Still to place') : null, hand(s, 1), hand(s, 2)) });
export const start = game.start;
