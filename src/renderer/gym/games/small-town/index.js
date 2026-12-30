import { meta, make, over, put, now, brings, value, score, KINDS } from './logic.js';
import { tableGame } from '../_engine/table.js';
import { h } from '../../../ui/dom.js';

export { meta };
export const game = tableGame({ meta, make, over, cls: 'small-town', giveUp: (s) => over(s, true), hud: (s) => [['Town', `${score(s)} points`], ['Places left', s.offers.length - s.round]],
  key(s, n, ui) { if (!/^[123]$/.test(n)) return false; ui.act(() => { s.pick = Number(n) - 1; }); return true; },
  draw(s, ui) {
    const list = now(s); const k = list[s.pick];
    return [h('div', { class: 'st-map', style: { gridTemplateColumns: `repeat(${s.size}, 1fr)` } }, s.map.map((v, i) => { if (v) { const n = value(s, i); return h('span', { class: `st-lot ${v}${i === s.last ? ' new' : ''}`, title: `${KINDS[v][1]}: ${n}` }, h('span', {}, KINDS[v][0]), v === 'lake' ? null : h('small', { class: n < 0 ? 'bad' : '' }, String(n))); } const n = k ? brings(s, k, i) : 0; return h('button', { type: 'button', 'data-k': `p${i}`, class: `st-lot free${n > 0 ? ' up' : n < 0 ? ' down' : ''}`, disabled: !k || ui.over, 'aria-label': `Place ${i + 1}, brings ${n}`, onclick: () => ui.act(() => { put(s, i); ui.say(`${KINDS[k][1]}: ${s.gain >= 0 ? '+' : ''}${s.gain}.`, s.gain < 0 ? 'bad' : 'ok'); }) }, h('b', {}, `${n > 0 ? '+' : ''}${n}`)); })),
      h('div', { class: 'st-side' }, h('strong', {}, list.length ? 'Pick one' : 'The town is finished'), list.map((q, i) => h('button', { type: 'button', 'data-k': `o${i}`, class: `st-offer${i === s.pick ? ' on' : ''}`, 'aria-pressed': String(i === s.pick), onclick: () => ui.act(() => { s.pick = i; }) }, h('span', { class: 'e' }, KINDS[q][0]), h('span', {}, h('b', {}, `${KINDS[q][1]}`), h('small', {}, KINDS[q][2])), h('kbd', {}, String(i + 1)))))];
  } });
export const start = game.start;
