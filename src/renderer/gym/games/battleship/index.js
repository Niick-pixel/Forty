import { meta, N, FLEET, initial, moves, play, winner, ai, sunk, mine } from './logic.js';
import { versusGame } from '../_engine/versus.js';
import { node } from '../_engine/draw.js';
import { h } from '../../../ui/dom.js';
import { layer, put, still } from '../../stage/pieces.js';

export { meta };
const spot = (i) => `${'ABCDEFGHI'[i % N]}${Math.floor(i / N) + 1}`; const xy = (i) => [i % N, Math.floor(i / N)];
/** A ship seen from above, as long as its cells: bow, deck, bridge and guns. */
function hull(cells, cls = '') {
  const L = cells.length; const s = [...cells].sort((a, b) => a - b); const down = s[1] - s[0] === N; const pic = node('svg', { viewBox: `0 0 ${L * 40} 40`, class: 'bt-hull', 'aria-hidden': 'true' }); const W = L * 40;
  pic.append(node('path', { d: `M5 12Q8 8 16 8H${W - 26}Q${W - 10} 10 ${W - 3} 20Q${W - 10} 30 ${W - 26} 32H16Q8 32 5 28Z`, class: 'b1' }), node('path', { d: `M11 14H${W - 28}Q${W - 18} 15 ${W - 12} 20Q${W - 18} 25 ${W - 28} 26H11Z`, class: 'b2' }));
  pic.append(node('rect', { x: W / 2 - 14, y: 12, width: 24, height: 16, rx: 4, class: 'b3' }), node('rect', { x: W / 2 - 6, y: 16, width: 8, height: 8, rx: 2, class: 'b4' })); const guns = L > 2 ? [24, W - 40] : [W - 34]; for (const x of guns) pic.append(node('circle', { cx: x, cy: 20, r: 5.5, class: 'b3' }), node('path', { d: `M${x} 20H${x + 13}`, class: 'gun' })); if (L > 3) pic.append(node('circle', { cx: W / 2 + 22, cy: 20, r: 3.6, class: 'b4' }));
  const [x, y] = xy(s[0]); const el = put(h('div', { class: `bt-ship ${down ? 'down' : ''} ${cls}`, style: { '--l': L } }, pic), x, y); el.dataset.at = s.join(); return el;
}
/** One of the two seas. What happened on it stays: rings where it was water, fire where it was not. */
function sea(title, hits) {
  const top = layer(N, N, 'bt-top'); const count = h('span'); const el = h('figure', { class: 'bt' }, h('figcaption', {}, h('b', {}, title), count), h('div', { class: 'bt-sea' }, hits ? h('div', { class: 'bt-hits' }, hits) : null, top)); const marks = new Map(); const ships = new Map();
  return { el, count,
    ships(list, cls = () => '') { const keep = new Set(list.map((c) => c.join())); for (const [k, x] of ships) if (!keep.has(k)) { x.remove(); ships.delete(k); } for (const c of list) { const k = c.join(); let x = ships.get(k); if (!x) { x = hull(c); ships.set(k, x); top.prepend(x); if (!still()) x.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: 'ease-out' }); } x.dataset.is = cls(c); } },
    shots(list, isHit, quick, sound) { for (const i of list) if (!marks.has(i)) { const hit = isHit(i); const m = put(h('div', { class: `bt-mark ${hit ? 'fire' : 'ring'}` }, h('i'), h('i'), h('i')), ...xy(i)); if (quick) m.classList.add('old'); marks.set(i, m); top.append(m); if (!quick) sound(hit ? 'boom' : 'splash', { at: m }); } marks.forEach((m, i) => m.classList.toggle('last', i === list.at(-1))); },
  };
}
function mount(board, { sound }) {
  let act = null; const hits = Array.from({ length: N * N }, (_, i) => h('button', { type: 'button', 'data-k': i, class: 'bt-hit', onclick: () => act(i) })); const them = sea('Computer’s waters', hits); const us = sea('Your fleet'); board.append(h('div', { class: 'btb' }, them.el, us.el));
  return { draw(s, ui, before) {
    act = ui.act; const theirs = s.fleet[2]; const down = s.fleet[1] ? sunk(s, 1) : []; const lost = s.fleet[1] ? sunk(s, 2) : []; us.ships(mine(s), (c) => (lost.some((x) => x.join() === c.join()) ? 'sunk' : '')); them.ships(ui.over ? theirs : down, (c) => (down.includes(c) ? 'sunk' : 'found'));
    them.shots(s.shot[1], (i) => theirs.some((c) => c.includes(i)), !before, sound); us.shots(s.shot[2], (i) => s.fleet[1].some((c) => c.includes(i)), !before, sound); us.el.classList.toggle('on', !ui.mine && !ui.over && Boolean(s.fleet[1])); them.el.classList.toggle('on', ui.mine && Boolean(s.fleet[1]));
    them.count.textContent = s.fleet[1] ? `${down.length} of ${FLEET.length} sunk` : 'hidden'; us.count.textContent = s.fleet[1] ? `${FLEET.length - lost.length} of ${FLEET.length} afloat` : 'ready';
    hits.forEach((b, i) => { const shot = s.shot[1].includes(i); b.disabled = !ui.mine || !s.fleet[1] || shot; b.setAttribute('aria-label', `${spot(i)}: ${shot ? (theirs.some((c) => c.includes(i)) ? 'hit' : 'miss') : 'unknown'}`); });
  } };
}
export const game = versusGame({ meta, mount, initial, moves, play, winner, ai, cls: 'bsg', grid: [19.4, 10.3, { cap: 110 }], delay: 900, colors: ['#4aa3e0', '#ffffff', '#ffb03a'], sound: (_a, _b, m) => (typeof m === 'number' ? null : m === 'start' ? 'drop' : 'slide'), share: (s) => (s.fleet[1] ? s.fleet[2].flat().filter((c) => s.shot[1].includes(c)).length / 17 : 0),
  note: (s, ui) => (!s.fleet[1] ? 'This is your fleet. Shuffle it, or start.' : ui.mine ? 'Your shot.' : 'The computer aims…'),
  extra: (s, ui) => (s.fleet[1] ? null : h('div', { class: 'bt-ready' }, h('button', { type: 'button', class: 'btn primary', onclick: () => ui.act('start') }, 'Start the battle'), h('button', { type: 'button', class: 'btn', onclick: () => ui.act('shuffle') }, 'Shuffle the fleet'))) });
export const start = game.start;
