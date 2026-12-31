import { meta, initial, legal, play, isOver, aiMove, scoreGame, STORE, PITS } from './logic.js';
import { versusGame } from '../_engine/versus.js';
import { sides } from '../_engine/men.js';
import { h } from '../../../ui/dom.js';
import { layer, pieces } from '../../stage/pieces.js';

export { meta };
const STEP = 90; const HUE = ['#3f86cf', '#d9573f', '#e7ab33', '#4fa36f', '#9768c4', '#e9e2d2'];
// where a pit lies, in cells: yours below from left to right, the computer's above from right to left, a store at each end
const at = (i) => (i === 6 ? [7, 0.5] : i === 13 ? [0, 0.5] : i < 6 ? [i + 1, 1] : [13 - i, 0]);
/** Where seed k of n lies in its pit: a loose heap, always the same for the same place. */
export function heap(i, k, n) { const store = i === 6 || i === 13; const a = k * 2.39996 + i; const r = Math.sqrt((k + 0.5) / Math.max(n, store ? 14 : 7)) * (store ? 0.27 : 0.25); return [Math.cos(a) * r, Math.sin(a) * r * (store ? 2.6 : 1)]; }
/** Which seeds go where in one move, and in which order: the state only knows how many there are. */
export function sow(pits, s, m, after) {
  const now = pits.map((x) => x.slice()); const order = new Map(); const hand = now[m].splice(0); let i = m; let k = 0; while (hand.length) { i = (i + 1) % 14; if (i === STORE[3 - s.p]) continue; const x = hand.shift(); now[i].push(x); order.set(x, k++); }
  const late = []; now.forEach((x, j) => { while (x.length > after[j]) late.push(x.pop()); }); now.forEach((x, j) => { while (x.length < after[j]) { const q = late.shift(); x.push(q); order.set(q, k + 2); } }); return { now, order, steps: k };
}
/** A carved board and 48 glass seeds. Every seed is sown on its own, one place further each time. */
function mount(board, { sound }) {
  let act = null; let pits = null; let order = new Map(); const pit = (i) => { const [x, y] = at(i); const store = i === 6 || i === 13; return h(store ? 'div' : 'button', { ...(store ? { role: 'img' } : { type: 'button', 'data-k': i, onclick: () => act(i) }), class: `ma-pit${store ? ' store' : ''}`, style: { '--x': x, '--y': y } }); }; const els = Array.from({ length: 14 }, (_, i) => pit(i)); const nums = els.map((_, i) => { const [x, y] = at(i); return h('b', { class: `ma-n${i === 6 || i === 13 ? ' store' : i > 6 ? ' up' : ''}`, 'aria-hidden': 'true', style: { '--x': x, '--y': y } }); });
  const top = layer(8, 2, 'ma-seeds'); board.append(h('div', { class: 'mab m-wood' }, els, top, nums)); const p = pieces(top, { make: ({ key }) => h('div', { class: 'ma-s', style: { '--c': HUE[key % HUE.length], '--r': `${(key * 47) % 360}deg` } }, h('i')), move: (el, a, b, x) => { const d = (order.get(x.key) ?? 0) * STEP; const hi = order.has(x.key) ? 0.5 : 0; const go = (q, up) => `calc(${q.x} * var(--cell)) calc(${q.y - up} * var(--cell))`; return el.animate([{ translate: go(a, 0) }, { translate: go({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, hi), scale: hi ? '1.2' : '1' }, { translate: go(b, 0) }], { duration: hi ? 260 : 180, delay: d, easing: 'ease-in-out', fill: 'backwards' }); } });
  return { draw(s, ui, before) {
    act = ui.act; order = new Map(); if (!pits) { let k = 0; pits = s.b.map((n) => Array.from({ length: n }, () => k++)); } else if (before && before.b !== s.b && typeof ui.last === 'number') { const r = sow(pits, before, ui.last, s.b); pits = r.now; order = r.order; for (let k = 0; k < r.steps; k++) sound('bead', { note: k % 8, after: (k * STEP + 220) / 1000, gain: 0.55 }); }
    p.show(pits.flatMap((x, i) => x.map((key, k) => { const [a, b] = at(i); const [dx, dy] = heap(i, k, x.length); return { key, x: a + dx, y: b + dy, z: k }; })), { quick: !before }); const wait = order.size ? Math.max(...order.values()) * STEP : 0; board.style.setProperty('--wait', `${wait}ms`);
    els.forEach((el, i) => { const ok = ui.moves.includes(i); el.classList.toggle('can', ok); el.classList.toggle('last', !ui.over && s.last === i && ui.last != null); if (el.tagName === 'BUTTON') el.disabled = !ok; el.setAttribute('aria-label', el.tagName === 'BUTTON' ? `${PITS[1].includes(i) ? `Your pit ${i + 1}` : 'Computer pit'}: ${s.b[i]} seeds` : `${i === 6 ? 'Your' : 'Computer'} store: ${s.b[i]}`); nums[i].textContent = s.b[i]; });
  } };
}
const own = (s) => [s.b[STORE[1]], s.b[STORE[2]]];
export const game = versusGame({ meta, mount, cls: 'mc', grid: [8.6, 2.9, { cap: 250 }], delay: 1500, colors: HUE, initial: () => initial(), moves: legal, play, ai: aiMove, sound: () => 'slide', winner: (s) => { if (!isOver(s)) return null; const [a, b] = own(s); return a > b ? 1 : a < b ? 2 : 0; },
  key: (s, k) => (/^[1-6]$/.test(k) && s.b[k - 1] ? Number(k) - 1 : null), note: (s, ui) => (ui.mine ? (ui.last != null && ui.last < 6 ? 'The last seed fell in your store: go again!' : 'Your turn: pick one of your lower pits. Keys 1 to 6.') : ui.last > 6 ? 'The computer goes again…' : 'The computer is thinking…'),
  side: (s, ui) => sides(ui, { you: h('i', { class: 'ma-s', style: { '--c': HUE[0] } }, h('i')), pc: h('i', { class: 'ma-s', style: { '--c': HUE[1] } }, h('i')), a: own(s)[0], b: own(s)[1], text: 'seeds home, of 48. Your store is on the right.' }), end: (s, won) => { const [a, b] = own(s); return won === 1 ? `You win, ${a} to ${b}!` : won === 2 ? `The computer wins, ${b} to ${a}.` : `A draw, ${a} all.`; },
  share: (s) => own(s)[0] * 100 + own(s)[1], score: (_w, x, d) => scoreGame({ you: Math.floor(x / 100), them: x % 100, d }) });
export const start = game.start;
