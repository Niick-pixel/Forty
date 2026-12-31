// Mood, energy and how rested you are, in taps. No hours: nobody has to write those down. The check-in and the dialogs for a single day share it.
import { h, fill } from '../ui/dom.js';
import { choices } from '../ui/kit.js';
import { act } from './forms.js';

const life = window.api.life;
export const RESTED = [[1, 'Not really'], [2, 'A bit'], [3, 'Rested']];
export const ENERGY = ['Empty', 'Low', 'Half', 'Good', 'Full'];
export const FEEL = [[1, 'Rough'], [2, 'Low'], [3, 'Okay'], [4, 'Good'], [5, 'Great']];

const svg = (inner) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'icon'); s.setAttribute('aria-hidden', 'true'); for (const d of inner) { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); s.append(p); } return s; };
export const face = (i) => svg(['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18', 'M9 9.5v.5', 'M15 9.5v.5', `M8 ${[16.5, 16, 15, 14.2, 13.6][i]} Q12 ${[12.5, 14, 15, 17, 19][i]} 16 ${[16.5, 16, 15, 14.2, 13.6][i]}`]);
export const battery = (i) => svg(['M3 8h16v8H3z', 'M22 11v2', ...(i ? [`M6 12h${[0, 2, 5, 7.5, 10][i]}`] : [])]);

/** d = { date, mood, energy, sleepWell, me }, kept up to date while you tap. Every tap is saved. */
export function feelRows(d, box = h('div', { class: 'm-feel' }), title = null) {
  const set = (kind, v) => act(async () => { await life.metric(d.date, kind, v); d[kind === 'sleep_q' ? 'sleepWell' : kind] = v; draw(); })();
  function draw() {
    const at = box.contains(document.activeElement) && document.activeElement.getAttribute('aria-label');
    const five = (kind, name, words, pic) => h('div', { class: 'five', role: 'group', 'aria-label': name }, h('div', { class: 'label' }, kind === 'mood' ? 'How you feel' : 'Your energy', d[kind] ? `: ${words[d[kind] - 1].toLowerCase()}` : ''), h('div', {}, words.map((w, i) => h('button', { type: 'button', 'aria-label': `${name}: ${w}`, title: w, 'aria-pressed': String(d[kind] === i + 1), onclick: () => set(kind, d[kind] === i + 1 ? null : i + 1) }, pic(i)))));
    fill(box, title ? h('h2', {}, title) : null,
      five('mood', 'Mood', FEEL.map((x) => x[1]), face), five('energy', 'Energy', ENERGY, battery),
      d.me?.rested === false ? null : h('div', { class: 'five rested' }, h('div', { class: 'label' }, 'How rested are you?'), choices({ label: 'How rested are you?', clear: true, cols: 3, value: d.sleepWell ?? null, options: RESTED, onChange: (v) => set('sleep_q', v) })));
    if (at) [...box.querySelectorAll('[aria-label]')].find((x) => x.getAttribute('aria-label') === at)?.focus();
  }
  draw();
  return box;
}
