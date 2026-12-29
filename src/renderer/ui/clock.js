// A round clock with two handles: when you went to bed and when you got up. Midnight is at the top.
// Drag a handle, or use the arrow keys (15 minutes, 5 with Shift). It works in steps of five minutes.
import { h } from './dom.js';
import { svg } from './charts.js';
import { minutes, clock } from '../../shared/sleep-times.js';

const R = 78; const DAY = 1440;
const at = (m, r = R) => { const a = (m / DAY) * 2 * Math.PI; return [100 + r * Math.sin(a), 100 - r * Math.cos(a)]; };
export const lasts = (bed, up) => (minutes(up) - minutes(bed) + DAY) % DAY;
export const hoursOf = (m) => `${Math.floor(m / 60)}:${String(Math.round(m % 60)).padStart(2, '0')}`;

/** onChange(bed, up) once you let go. onMove while you drag. */
export function sleepClock({ bed = '23:00', up = '07:00', goal = null, dim = false, onChange, onMove = null }) {
  let now = { bed: minutes(bed), up: minutes(up) };
  const arc = svg('path', { class: 'sc-arc' }); const mid = h('div', { class: 'sc-mid' }, h('div', { class: 'figure' }), h('div', { class: 'label' }));
  const knob = (id, name) => { const g = svg('g', { class: `sc-knob ${id}`, tabindex: 0, role: 'slider', 'aria-label': name, 'aria-valuemin': 0, 'aria-valuemax': 1435 }, svg('circle', { r: 13 }), id === 'bed' ? svg('path', { d: 'M4.5 1.8A5 5 0 1 1-1.4-4.6 4 4 0 0 0 4.5 1.8Z' }) : svg('path', { d: 'M0-3a3 3 0 1 0 0 6 3 3 0 0 0 0-6M0-6.4v-.2M0 6.6v-.2M-6.4 0h-.2M6.6 0h-.2' })); return g; };
  const knobs = { bed: knob('bed', 'Went to bed'), up: knob('up', 'Got up') };
  const face = svg('svg', { viewBox: '0 0 200 200' }, svg('circle', { cx: 100, cy: 100, r: R, class: 'sc-track' }), arc,
    Array.from({ length: 24 }, (_, i) => { const [x1, y1] = at(i * 60, 61); const [x2, y2] = at(i * 60, i % 6 ? 58 : 55); return svg('line', { x1, y1, x2, y2, class: 'sc-tick' }); }), [0, 6, 12, 18].map((n) => { const [x, y] = at(n * 60, 47); const t = svg('text', { x, y: y + 3.5, class: 'sc-hour' }); t.textContent = String(n); return t; }), knobs.bed, knobs.up);
  const el = h('div', { class: `sleep-clock ${dim ? 'unset' : ''}`, role: 'group', 'aria-label': 'When you slept' }, face, mid);
  const draw = () => {
    const n = (now.up - now.bed + DAY) % DAY; const [x1, y1] = at(now.bed); const [x2, y2] = at(now.up);
    arc.setAttribute('d', n ? `M${x1} ${y1}A${R} ${R} 0 ${n > DAY / 2 ? 1 : 0} 1 ${x2} ${y2}` : '');
    for (const [id, k] of Object.entries(knobs)) { const [x, y] = at(now[id]); k.setAttribute('transform', `translate(${x} ${y})`); k.setAttribute('aria-valuenow', now[id]); k.setAttribute('aria-valuetext', clock(now[id])); }
    mid.firstChild.textContent = hoursOf(n); mid.lastChild.textContent = `${clock(now.bed)} to ${clock(now.up)}`; el.classList.toggle('short', goal !== null && n < goal - 30);
  };
  const say = () => { el.classList.remove('unset'); if (now.bed !== now.up) onChange?.(clock(now.bed), clock(now.up)); };
  for (const [id, k] of Object.entries(knobs)) {
    k.addEventListener('pointerdown', (e) => {
      e.preventDefault(); k.setPointerCapture(e.pointerId); k.focus(); el.classList.remove('unset');
      const move = (ev) => { const r = face.getBoundingClientRect(); const a = Math.atan2(ev.clientX - r.left - r.width / 2, -(ev.clientY - r.top - r.height / 2)); now = { ...now, [id]: (Math.round((((a / (2 * Math.PI)) * DAY + DAY) % DAY) / 5) * 5) % DAY }; draw(); onMove?.(clock(now.bed), clock(now.up)); };
      const end = () => { k.removeEventListener('pointermove', move); k.removeEventListener('pointerup', end); k.removeEventListener('pointercancel', end); say(); };
      k.addEventListener('pointermove', move); k.addEventListener('pointerup', end); k.addEventListener('pointercancel', end);
    });
    k.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (!d) return; e.preventDefault(); now = { ...now, [id]: (now[id] + d * (e.shiftKey ? 5 : 15) + DAY) % DAY }; draw(); clearTimeout(k.later); k.later = setTimeout(say, 500); });
  }
  draw(); el.set = (b, u) => { now = { bed: minutes(b), up: minutes(u) }; draw(); }; el.times = () => [clock(now.bed), clock(now.up)]; el.moving = () => el.contains(document.activeElement);
  return el;
}
