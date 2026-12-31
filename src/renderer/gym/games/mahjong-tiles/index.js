import { meta, make, over, tap, undo, help, pairs, free, left, LAYOUTS } from './logic.js';
import { tableGame } from '../_engine/table.js';
import { h } from '../../../ui/dom.js';
import { tool } from '../../stage/stage.js';
import { refuse, still } from '../../stage/pieces.js';

export { meta };
const NAMES = { d: 'dots', b: 'bamboo', c: 'characters' }; const WIND = { E: ['東', 'east wind'], S: ['南', 'south wind'], W: ['西', 'west wind'], N: ['北', 'north wind'] }; const DRAGON = { R: ['中', 'red dragon'], G: ['發', 'green dragon'], B: ['▢', 'white dragon'] }; const HAN = '一二三四五六七八九';
const GRID = [[4], [1, 7], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8], [0, 2, 3, 4, 5, 6, 8], [0, 1, 2, 3, 5, 6, 7, 8], [0, 1, 2, 3, 4, 5, 6, 7, 8]];
export const nameOf = (f) => (f[0] === 'w' ? WIND[f[1]][1] : f[0] === 'r' ? DRAGON[f[1]][1] : `${f[1]} of ${NAMES[f[0]]}`);
const picture = (f) => { const n = Number(f[1]); if (f[0] === 'd' || f[0] === 'b') return h('span', { class: `mj-dots ${f[0]}` }, Array.from({ length: 9 }, (_, i) => h('i', { class: GRID[n - 1].includes(i) ? 'p' : '' })), h('small', {}, f[1])); if (f[0] === 'c') return h('span', { class: 'mj-han' }, h('b', {}, HAN[n - 1]), h('b', { class: 'r' }, '萬'), h('small', {}, f[1])); const [c] = (f[0] === 'w' ? WIND : DRAGON)[f[1]]; return h('span', { class: `mj-big ${f}` }, c, f[0] === 'w' ? h('small', {}, f[1]) : null); };
const size = (s) => [Math.max(...s.at.map((p) => p[0])) / 2 + 1, Math.max(...s.at.map((p) => p[1])) / 2 + 1]; const T = 1.32;
/** The pile. Every tile stays the same thing from the deal to the end: a pair meets in the middle and is gone. */
function mount(board, ui) {
  const { stage, sound } = ui; const pile = h('div', { class: 'mj-pile' }); board.append(pile); const make = (name, label, fn, k) => (stage ? tool(name, label, fn, { 'data-k': k }) : h('button', { type: 'button', class: 'btn small', 'data-k': k, onclick: fn }, label)); let s = null; let els = null; let was = null; let open = null;
  const back = make('undo', 'Undo', () => { if (undo(s)) sound('drop', { note: 1 }); ui.say(''); ui.act(null, null); }, 'undo'); const show = make('search', 'Show a pair', () => { help(s); ui.act(null, 'bead'); }, 'help'); if (stage) stage.tools.prepend(back, show); else board.append(h('div', { class: 'row pz-tools' }, back, show));
  const spot = (i) => { const [x, y, z] = s.at[i]; return [x / 2 - z * 0.085 + 0.36, (y / 2) * T - z * 0.12 + 0.5]; }; const at = ([x, y]) => `calc(${x} * var(--cell, 50px)) calc(${y} * var(--cell, 50px))`;
  function press(i) { if (ui.over) return; const other = s.sel; const got = tap(s, i); ui.say(got === 'shut' ? 'That one isn’t free yet.' : ''); if (got === 'shut') { refuse(els[i].firstChild); sound('no', { gain: 0.6 }); return; } if (got === 'pair') meet(other, i); ui.act(null, got === 'pair' ? ['stone', { after: 0.17 }] : 'tap'); }
  function meet(a, b) { const [p, q] = [spot(a), spot(b)]; const mid = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; for (const [i, from, dx] of [[a, p, p[0] <= q[0] ? -0.5 : 0.5], [b, q, p[0] <= q[0] ? 0.5 : -0.5]]) { const el = els[i]; el.classList.add('gone'); if (still()) continue; el.style.zIndex = 900; el.animate([{ translate: at(from), scale: '1', opacity: 1 }, { translate: at([mid[0] + dx * 1.5, mid[1]]), scale: '1.12', opacity: 1, offset: 0.4, easing: 'ease-in' }, { translate: at([mid[0] + dx, mid[1]]), scale: '1.08', opacity: 1, offset: 0.6 }, { translate: at([mid[0] + dx, mid[1]]), scale: '1.3', opacity: 0 }], { duration: 440, easing: 'cubic-bezier(.3, .7, .3, 1)' }); } }
  function draw(next) {
    s = next; if (!els) { els = s.at.map(([, , z], i) => h('button', { type: 'button', 'data-k': `t${i}`, class: 'mj', style: { translate: at(spot(i)), zIndex: String(z * 200 + s.at[i][0] + s.at[i][1] * 3), '--z': z }, onclick: () => press(i) }, h('span', { class: 'mj-in' }, picture(s.face[i])))); pile.append(...els); if (!still()) els.forEach((el, i) => el.animate([{ opacity: 0, scale: '1.2' }, { opacity: 1, scale: '1' }], { duration: 200, delay: s.at[i][2] * 170 + s.at[i][1] * 14, fill: 'backwards' })); }
    const now = s.at.map((_, i) => free(s, i)); const stuck = left(s) && !pairs(s).length; if (stuck && !ui.over) ui.say('No free pair is left. Undo a few and try another order.', 'bad');
    els.forEach((el, i) => { const gone = !s.on[i]; if (!gone && was && !was[i]) { el.classList.remove('gone'); el.style.zIndex = String(s.at[i][2] * 200 + s.at[i][0] + s.at[i][1] * 3); if (!still()) el.animate([{ opacity: 0, scale: '1.25' }, { opacity: 1, scale: '1' }], { duration: 220, easing: 'ease-out' }); } el.classList.toggle('gone', gone); el.classList.toggle('shut', !gone && !now[i]); el.classList.toggle('sel', s.sel === i); el.classList.toggle('hint', Boolean(s.hint?.includes(i))); el.tabIndex = now[i] ? 0 : -1; el.setAttribute('aria-label', `${nameOf(s.face[i])}${now[i] ? '' : ', not free'}`); if (open && now[i] && !open[i] && was[i] && !still()) el.firstChild.animate([{ scale: '1' }, { scale: '1.07', filter: 'brightness(1.12)' }, { scale: '1' }], { duration: 420, delay: 380 }); });
    was = s.on.slice(); open = now; back.disabled = ui.over || !s.past.length; show.disabled = ui.over || !pairs(s).length;
  }
  return { draw };
}
export const game = tableGame({ meta, make, over, mount, cls: 'mahjong', giveUp: (s) => over(s, true), hud: (s) => [['Layout', LAYOUTS[s.layout].name], ['Tiles left', left(s)], ['Free pairs', pairs(s).length]], sound: null,
  stage(stage, s) { const [w, hh] = size(s); stage.room.style.setProperty('--w', w + 0.5); stage.room.style.setProperty('--h', hh * T + 0.7); stage.grid(w + 0.5, hh * T + 0.7, { cap: 104, frame: 4 }); },
  key(s, n, ui) { if (n === 'u' || n === 'Backspace') { ui.act(() => undo(s)); return true; } return false; } });
export const start = game.start;
