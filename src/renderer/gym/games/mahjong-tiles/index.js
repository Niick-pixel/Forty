import { meta, make, over, tap, undo, help, pairs, free, left, LAYOUTS } from './logic.js';
import { tableGame } from '../_engine/table.js';
import { h } from '../../../ui/dom.js';

export { meta };
const NAMES = { d: 'dots', b: 'bamboo', c: 'characters' }; const WIND = { E: ['東', 'east wind'], S: ['南', 'south wind'], W: ['西', 'west wind'], N: ['北', 'north wind'] }; const DRAGON = { R: ['中', 'red dragon'], G: ['發', 'green dragon'], B: ['▢', 'white dragon'] }; const HAN = '一二三四五六七八九';
const GRID = [[4], [1, 7], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8], [0, 2, 3, 4, 5, 6, 8], [0, 1, 2, 3, 5, 6, 7, 8], [0, 1, 2, 3, 4, 5, 6, 7, 8]];
export const nameOf = (f) => (f[0] === 'w' ? WIND[f[1]][1] : f[0] === 'r' ? DRAGON[f[1]][1] : `${f[1]} of ${NAMES[f[0]]}`);
const picture = (f) => { const n = Number(f[1]); if (f[0] === 'd' || f[0] === 'b') return h('span', { class: `mj-dots ${f[0]}` }, Array.from({ length: 9 }, (_, i) => h('i', { class: GRID[n - 1].includes(i) ? 'p' : '' })), h('small', {}, f[1])); if (f[0] === 'c') return h('span', { class: 'mj-han' }, h('b', {}, HAN[n - 1]), h('b', { class: 'r' }, '萬'), h('small', {}, f[1])); const [c] = (f[0] === 'w' ? WIND : DRAGON)[f[1]]; return h('span', { class: `mj-big ${f}` }, c, f[0] === 'w' ? h('small', {}, f[1]) : null); };
export const game = tableGame({ meta, make, over, cls: 'mahjong', giveUp: (s) => over(s, true), hud: (s) => [['Layout', LAYOUTS[s.layout].name], ['Tiles left', left(s)], ['Free pairs', pairs(s).length]],
  key(s, n, ui) { if (n === 'u' || n === 'Backspace') { ui.act(() => undo(s)); return true; } return false; },
  draw(s, ui) {
    const w = Math.max(...s.at.map((p) => p[0])) + 2; const hh = Math.max(...s.at.map((p) => p[1])) + 2; const stuck = left(s) && !pairs(s).length; if (stuck && !ui.over) ui.say('No free pair is left. Undo a few and try another order.', 'bad');
    const order = s.at.map((_, i) => i).filter((i) => s.on[i]).sort((a, b) => s.at[a][2] - s.at[b][2] || s.at[a][0] - s.at[b][0] || s.at[a][1] - s.at[b][1]);
    return [h('div', { class: 'mj-pile', style: { '--w': w / 2, '--h': hh / 2 } }, order.map((i) => { const [x, y, z] = s.at[i]; const can = free(s, i); return h('button', { type: 'button', 'data-k': `t${i}`, class: `mj${can ? '' : ' shut'}${s.sel === i ? ' sel' : ''}${s.hint?.includes(i) ? ' hint' : ''}`, tabindex: can ? '0' : '-1', 'aria-label': `${nameOf(s.face[i])}${can ? '' : ', not free'}`, style: { '--x': x / 2, '--y': y / 2, '--z': z }, onclick: () => ui.act(() => { const got = tap(s, i); ui.say(got === 'shut' ? 'That one isn’t free yet.' : ''); }) }, picture(s.face[i])); })),
      h('div', { class: 'row pz-tools' }, h('button', { type: 'button', 'data-k': 'undo', class: 'btn small', disabled: !s.past.length, onclick: () => ui.act(() => { undo(s); ui.say(''); }) }, 'Undo'), h('button', { type: 'button', 'data-k': 'help', class: 'btn small', disabled: !pairs(s).length, onclick: () => ui.act(() => help(s)) }, 'Show a pair'))];
  } });
export const start = game.start;
