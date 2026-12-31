import { meta, generate, init, press, solved, display } from './logic.js';
import { puzzleGame } from '../_engine/puzzle.js';
import { h } from '../../../ui/dom.js';

export { meta };
const KEYS = ['7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '−', '0', '+'];
export const game = puzzleGame({
  meta, make: generate, init, solved, best: (p) => p.best, stage: (st) => st.most(2.8), sound: () => 'tap', note: (p) => h('b', {}, `Make ${p.target}`),
  draw: (p, s, act) => h('div', { class: 'calc' }, h('output', { class: 'calc-out' }, h('em', {}, `Make ${p.target}`), h('small', {}, s.op ? `${s.value} ${s.op} ${s.typed}` : s.typed), String(display(s) ?? 'doesn’t divide')), h('div', { class: 'calc-keys' }, KEYS.map((k) => h('button', { type: 'button', class: 'btn', disabled: !p.keys.includes(k), onclick: () => act(press(p, s, k)) }, k)))),
});
export const start = game.start;
