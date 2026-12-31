// Keys to tap instead of typing. The field stays: whoever likes the keyboard can go on using it.
import { h } from '../../../ui/dom.js';

const MINUS = { put: '-', text: '−' };
export const NUMBERS = [['7', '8', '9', '⌫'], ['4', '5', '6', MINUS], ['1', '2', '3', '.'], ['0', 'OK']];
export const COUNTING = [['7', '8', '9'], ['4', '5', '6'], ['1', '2', '3'], ['⌫', '0', 'OK']];
const NAME = { '⌫': 'Delete', '−': 'Minus', '×': 'Times', '÷': 'Divided by', '+': 'Plus', '.': 'Point', '(': 'Open bracket', ')': 'Close bracket' };
/** rows: lists of keys, put behind what is there; '⌫' deletes, 'OK' sends, { n } is a number that can be used once. Returns the pad; pad.off() ends it. */
export function keypad(input, rows, { ok = true, sound } = {}) {
  const hit = (t) => { if (input.disabled) return; sound?.('tap', { gain: 0.5 }); if (t === 'OK') { input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); return; } input.value = t === '⌫' ? input.value.trimEnd().slice(0, -1) : input.value + t; input.dispatchEvent(new Event('input', { bubbles: true })); };
  const once = []; const key = (k) => { const text = k.n !== undefined ? String(k.n) : k.text || k; const put = k.put || text; const b = h('button', { type: 'button', class: `kp${text === 'OK' ? ' ok' : ''}${k.n !== undefined ? ' num' : ''}${text.length > 4 ? ' word' : ''}`, tabindex: '-1', 'aria-label': NAME[text] || null, onclick: () => hit(text.length > 4 ? ` ${text}` : put) }, text); if (k.n !== undefined) once.push([b, text]); return b; };
  const list = ok && !rows.flat().includes('OK') ? [...rows, ['OK']] : rows; const el = h('div', { class: 'kpad', role: 'group', 'aria-label': 'Keys' }, list.map((r) => h('div', { class: 'kp-row' }, r.map(key)))); el.addEventListener('pointerdown', (e) => e.preventDefault()); // the field keeps the cursor
  const look = () => { const used = input.value.match(/\d+/g) || []; const left = used.slice(); for (const [b, t] of once) { const i = left.indexOf(t); b.disabled = i >= 0; if (i >= 0) left.splice(i, 1); } }; input.addEventListener('input', look);
  return Object.assign(el, { off() { el.inert = true; el.classList.add('off'); } });
}
