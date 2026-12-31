import { meta, generate, init, cross, solved } from './logic.js';
import { puzzleGame, scorePuzzle } from '../_engine/puzzle.js';
import { who } from '../_engine/art.js';
import { node } from '../_engine/draw.js';
import { h } from '../../../ui/dom.js';
import { pieces, layer, refuse } from '../../stage/pieces.js';

export { meta };
const W = 11.6; const H = 5; const DOCK = [3.55, 5.55]; const TRIP = 900;
const picture = () => { const s = node('svg', { viewBox: `0 0 ${W} ${H}`, class: 'rv-pic', 'aria-hidden': 'true', preserveAspectRatio: 'none' }); const path = (d, cls) => s.append(node('path', { d, class: cls }));
  path(`M0 0H${W}V${H}H0Z`, 'water'); for (let y = 0.35; y < H; y += 0.5) { const o = (y * 7) % 1.3; path(`M${3.3 + o} ${y}q.22 -.12 .44 0t.44 0M${5.6 + o * 0.8} ${y + 0.2}q.22 -.12 .44 0t.44 0`, 'wave'); }
  path(`M0 0H3.25Q3.6 .8 3.3 1.6T3.45 3.2T3.3 ${H}H0Z`, 'sand'); path(`M0 0H3Q3.35 .8 3.05 1.6T3.2 3.2T3.05 ${H}H0Z`, 'grass'); path(`M${W} 0H8.35Q8 .9 8.3 1.7T8.15 3.3T8.35 ${H}H${W}Z`, 'sand'); path(`M${W} 0H8.6Q8.25 .9 8.55 1.7T8.4 3.3T8.6 ${H}H${W}Z`, 'grass');
  for (const [x, y] of [[0.25, 0.4], [2.7, 0.25], [2.75, 4.75], [0.2, 4.7], [8.95, 0.3], [11.35, 0.45], [11.3, 4.75], [8.9, 4.8]]) path(`M${x} ${y}l-.08 -.2M${x} ${y}v-.26M${x} ${y}l.08 -.2`, 'blade'); return s; };
/** The river from above. The boat really crosses, with everyone who sits in it. */
function mount(board, { p, act, say, sound, ctx }) {
  const boat = h('div', { class: 'rv-boat', 'aria-hidden': 'true' }, h('i')); const top = layer(W, H, 'rv-who'); const go = h('button', { type: 'button', class: 'btn primary rv-go', 'data-k': 'go' }); board.append(h('div', { class: 'riv' }, picture(), boat, top, go)); let s = null; let busy = 0; void ctx;
  const men = pieces(top, { make: ({ key }) => h('button', { type: 'button', class: 'rv-one', 'data-k': key, onclick: () => { if (performance.now() < busy) return; if (s.at[key] !== s.boat) { refuse(men.el(key)); say('The boat is on the other bank.', 'bad'); return; } act({ ...s, on: s.on.includes(key) ? s.on.filter((x) => x !== key) : [...s.on, key] }); } }, who(p.who[key][0], p.who.slice(0, key).filter((x) => x[0] === p.who[key][0]).length), h('span', {}, p.who[key][0])), move: (el, a, b, x) => { const at = (q, up = 0) => `calc(${q.x} * var(--cell)) calc(${q.y - up} * var(--cell))`; return x.trip ? el.animate([{ translate: at(a) }, { translate: at(b) }], { duration: TRIP, easing: 'cubic-bezier(.45, 0, .3, 1)' }) : el.animate([{ translate: at(a) }, { translate: at({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, 0.4), scale: '1.08' }, { translate: at(b) }], { duration: 280, delay: x.wait || 0, easing: 'ease-in-out', fill: 'backwards' }); } });
  go.onclick = () => { if (performance.now() < busy) return; const r = cross(p, s); if (r.why) { say(r.why, 'bad'); refuse(boat); sound('no'); } else act(r.state); };
  const bank = (k, side) => ({ x: (side ? 8.62 : 0.12) + (k % 3) * 0.96, y: (p.who.length > 3 ? 0.95 : 1.75) + Math.floor(k / 3) * 1.55 }); const seat = (k, n, side) => ({ x: DOCK[side] + 1.22 - n * 0.42 + k * 0.84 - 0.08, y: 1.72 });
  return { fit: (stage) => stage.grid(W, H, { cap: 210 }), draw(n, before) {
    s = n; const trip = before && before.boat !== s.boat; const lands = trip && !s.on.length; const place = (i) => { const k = p.who.map((_, j) => j).filter((j) => s.at[j] === s.at[i]).indexOf(i); return s.on.includes(i) ? seat(s.on.indexOf(i), s.on.length, s.boat) : bank(p.who.length > 3 ? i : k, s.at[i]); };
    const list = (over) => p.who.map((_, i) => ({ key: i, z: 3, ...over(i) })); if (lands) { const crew = before.on; busy = performance.now() + TRIP; men.show(list((i) => (crew.includes(i) ? { ...seat(crew.indexOf(i), crew.length, s.boat), trip: true } : place(i)))); setTimeout(() => { if (s === n) men.show(list(place)); }, TRIP); } else men.show(list(place), { quick: !before }); if (trip) sound('splash', { gain: 0.6 });
    boat.style.setProperty('--x', DOCK[s.boat]); boat.classList.toggle('back', Boolean(s.boat)); go.textContent = s.boat ? '← Row back' : 'Row across →'; go.disabled = !s.on.length || solved(p, s); for (const [i, { el }] of men.now) { el.classList.toggle('rv-there', s.at[i] !== s.boat); el.setAttribute('aria-label', `${p.who[i][0]}, ${s.on.includes(i) ? 'in the boat' : s.at[i] ? 'far bank' : 'near bank'}`); }
  } };
}
export const game = puzzleGame({
  meta, make: generate, init, solved, mount, cls: 'river', sound: (p, a, b) => (a.boat !== b.boat ? null : 'wood'), hud: (p, s) => [['Crossings', s.trips], ['Fewest', p.best]], note: (p) => p.name,
  score: ({ p, s, d, solved: ok, seconds }) => scorePuzzle({ solved: ok, d, seconds, moves: s.trips, best: p.best }), beside: (p) => h('ul', { class: 'rv-rules' }, p.rules.map((r) => h('li', {}, r))),
});
export const start = game.start;
