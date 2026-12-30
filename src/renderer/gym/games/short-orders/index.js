import { meta, make, tick, over, pick, add, serve, again, FOOD } from './logic.js';
import { tableGame } from '../_engine/table.js';
import { h } from '../../../ui/dom.js';

export { meta };
const stack = (list) => [h('i', { class: 'so-bun top' }), ...list.map((f) => h('span', { class: `so-food f${f}` }, FOOD[f][0])).reverse(), h('i', { class: 'so-bun' })];
export const game = tableGame({ meta, make, over, cls: 'short-orders', giveUp: (s) => over(s, true), hud: (s) => [['Guests', `${Math.min(s.guests, s.served + s.left)} of ${s.guests}`], ['Tips', s.tips], ['Left hungry', s.left]],
  begin(s, ui) { const step = () => { let word = s.note; const was = s.seats.map((g) => `${g?.n}${g?.show > 0}${Math.ceil((g?.wait || 0) / 2)}`).join(); tick(s, 0.1); if (s.note !== word) { word = s.note; ui.say(word); } if (was !== s.seats.map((g) => `${g?.n}${g?.show > 0}${Math.ceil((g?.wait || 0) / 2)}`).join() || over(s)) ui.act(); ui.later(); }; ui.later = () => ui.tickIn(100, step); ui.later(); },
  key(s, n, ui) { if (/^[1-9]$/.test(n)) { ui.act(() => add(s, Number(n) - 1)); return true; } if (n === 'Backspace') { ui.act(() => s.plate.pop()); return true; } if (n === 'Enter' && !document.activeElement?.closest?.('button')) { ui.act(() => serve(s)); ui.say(s.note); return true; } return false; },
  draw(s, ui) {
    const now = s.seats[s.at];
    return [h('div', { class: 'so-seats' }, s.seats.map((g, i) => h('button', { type: 'button', 'data-k': `s${i}`, class: `so-seat${i === s.at && g ? ' on' : ''}`, disabled: !g, 'aria-label': g ? `Guest ${i + 1}${g.show > 0 ? `, wants ${g.order.map((f) => FOOD[f][1]).join(', ')}` : ''}` : 'Empty seat', onclick: () => ui.act(() => pick(s, i)) }, g ? [h('span', { class: 'so-face' }, g.face), h('span', { class: `so-ticket${g.show > 0 ? '' : ' back'}` }, g.show > 0 ? [...g.order].reverse().map((f) => h('span', {}, FOOD[f][0])) : '?'), h('span', { class: 'meter' }, h('i', { style: { width: `${Math.max(0, Math.min(1, g.wait / (s.patience + g.order.length * 3))) * 100}%` } }))] : h('span', { class: 'muted small' }, s.came < s.guests ? 'Empty seat' : 'Closed')))),
      h('div', { class: 'so-counter' }, h('div', { class: 'so-plate', 'aria-label': `On the plate: ${s.plate.map((f) => FOOD[f][1]).join(', ') || 'nothing'}` }, stack(s.plate)), h('div', { class: 'so-shelf' }, FOOD.slice(0, s.food).map(([e, name], f) => h('button', { type: 'button', 'data-k': `f${f}`, class: 'so-box', title: name, 'aria-label': `${f + 1}: ${name}`, onclick: () => ui.act(() => add(s, f)) }, h('span', {}, e), h('small', {}, String(f + 1)))))),
      h('div', { class: 'row pz-tools' }, h('button', { type: 'button', 'data-k': 'serve', class: 'btn primary', disabled: !now || !s.plate.length, onclick: () => { ui.act(() => serve(s)); ui.say(s.note); } }, 'Serve'), h('button', { type: 'button', 'data-k': 'back', class: 'btn small', disabled: !s.plate.length, onclick: () => ui.act(() => s.plate.pop()) }, 'Take one off'), h('button', { type: 'button', 'data-k': 'again', class: 'btn small', disabled: !now || now.show > 0, onclick: () => ui.act(() => again(s)) }, 'Look at the ticket again'))];
  } });
export const start = game.start;
