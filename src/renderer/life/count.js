// Count anything: weight, coffee, spending, headaches. A number, yes or no, or 1 to 5, for each day.
import { h } from '../ui/dom.js';
import { sheet, choices, iconButton, nothing, checkCircle } from '../ui/kit.js';
import { icon } from '../ui/icons.js';
import { spark } from '../ui/charts.js';
import { act, undoToast, nice } from './forms.js';
import { addDays } from '../../shared/recurrence.js';

const life = window.api.life;
const num = (v) => String(Math.round(v * 100) / 100);
export const said = (t, v) => (v == null ? '–' : t.kind === 'yes' ? (v ? 'Yes' : 'No') : t.kind === 'five' ? `${num(v)} of 5` : `${num(v)}${t.unit ? ` ${t.unit}` : ''}`);
export const metGoal = (t, v) => t.goal != null && v != null && (t.good === 'down' ? v <= t.goal : v >= t.goal);

const IDEAS = [['Weight', { kind: 'number', unit: 'kg', step: 0.1, icon: 'gauge' }], ['Coffee', { kind: 'number', unit: 'cups', step: 1, icon: 'clock', good: 'down' }], ['Spending', { kind: 'number', unit: '', step: 5, icon: 'tag', good: 'down' }], ['Pages read', { kind: 'number', unit: 'pages', step: 5, icon: 'learn', good: 'up' }], ['Screen time', { kind: 'number', unit: 'h', step: 0.5, icon: 'phone', good: 'down' }], ['Headache', { kind: 'yes', icon: 'spark', good: 'down' }], ['Time outside', { kind: 'number', unit: 'min', step: 15, icon: 'sun', good: 'up' }], ['Stress', { kind: 'five', icon: 'heart', good: 'down' }]];

export function trackerForm(t = null) {
  let kind = t?.kind || 'number'; let good = t?.good || 'none'; let pic = t?.icon || 'gauge';
  const name = h('input', { type: 'text', maxlength: 60, required: true, value: t?.name || '', autofocus: true, 'aria-label': 'What do you want to count?' });
  const unit = h('input', { type: 'text', maxlength: 16, value: t?.unit || '', placeholder: 'kg, cups, min' }); const step = h('input', { type: 'number', min: 0, step: 'any', value: t?.step ?? '', placeholder: '1' }); const goal = h('input', { type: 'number', step: 'any', value: t?.goal ?? '', placeholder: 'none' });
  const f = (label, el) => h('label', { class: 'f' }, h('span', {}, label), el); const more = h('div', { class: 'two' }, f('Unit', unit), f('One tap adds', step), f('Goal (optional)', goal));
  const kinds = choices({ label: 'How', cols: 3, value: kind, options: [['number', 'A number'], ['yes', 'Yes or no'], ['five', '1 to 5']], onChange: (v) => { kind = v; more.hidden = v !== 'number'; } }); more.hidden = kind !== 'number';
  const goods = choices({ label: 'More of it is', cols: 3, value: good, options: [['up', 'Good'], ['down', 'Not good'], ['none', 'Neither']], onChange: (v) => { good = v; } });
  return sheet((close) => h('form', { class: 'med-form', onsubmit: act(async (e) => { e.preventDefault(); const v = { name: name.value, kind, unit: unit.value, step: step.value || 1, goal: goal.value === '' ? null : Number(goal.value), good, icon: pic }; if (t) await life.editTracker(t.id, v); else await life.addTracker(v); close(true); }) },
    h('h2', {}, t ? 'Change it' : 'What do you want to count?'), t ? null : h('div', { class: 'tags', style: { marginBottom: '10px' } }, IDEAS.map(([n, o]) => h('button', { class: 'chip', type: 'button', onclick: () => { name.value = n; unit.value = o.unit || ''; step.value = o.step ?? ''; pic = o.icon; good = o.good || 'none'; goods.value = good; kind = o.kind; kinds.value = kind; more.hidden = kind !== 'number'; } }, n))),
    f('Name', name), t ? null : kinds, more, h('p', { class: 'label', style: { margin: '12px 0 6px' } }, 'More of it is'), goods,
    h('div', { class: 'actions' }, t ? h('button', { class: 'btn danger', type: 'button', style: { marginRight: 'auto' }, onclick: act(async () => { await life.archiveTracker(t.id); close('gone'); undoToast('Removed. Its history is kept.', () => life.archiveTracker(t.id, false)); }) }, 'Remove') : null, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'), h('button', { class: 'btn primary', type: 'submit' }, t ? 'Save' : 'Start counting'))), { label: 'What do you want to count?' });
}

/** Type a number, for a day. */
export function typeNumber(t, date, v) {
  const input = h('input', { type: 'number', step: 'any', value: v ?? '', autofocus: true, 'aria-label': t.name, style: { width: '140px', fontSize: '26px' } });
  return sheet((close) => h('form', { onsubmit: act(async (e) => { e.preventDefault(); await life.track(t.id, date, input.value === '' ? null : Number(input.value)); close(true); }) }, h('h2', {}, t.name), h('p', { class: 'muted' }, nice(date)), h('div', { class: 'row' }, input, t.unit || ''), h('div', { class: 'actions' }, v == null ? null : h('button', { class: 'btn', type: 'button', style: { marginRight: 'auto' }, onclick: act(async () => { await life.track(t.id, date, null); close(true); }) }, 'Not noted'), h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'), h('button', { class: 'btn primary', type: 'submit' }, 'Save'))), { label: t.name });
}

/** Today's value, set with a tap. A number starts from the last one you noted when it's something like a weight. */
export function valueControl(t, date, v) {
  const set = (n) => act(() => life.track(t.id, date, n));
  if (t.kind === 'yes') return h('div', { class: 't-set' }, checkCircle(`${t.name} today`, Boolean(v), (on) => set(on ? 1 : v === 1 ? null : 0)()));
  if (t.kind === 'five') return h('div', { class: 't-set' }, h('div', { class: 'five-in', role: 'group', 'aria-label': t.name }, [1, 2, 3, 4, 5].map((n) => h('button', { type: 'button', 'aria-pressed': String(v === n), 'aria-label': `${t.name}: ${n} of 5`, onclick: set(v === n ? null : n) }, String(n)))));
  const step = t.step || 1; const last = Object.entries(t.days).filter(([d]) => d < date).at(-1)?.[1]; const fine = step < 1; // 72.4 kg goes on from yesterday; three coffees start at none
  const from = v ?? (fine ? last ?? null : 0); const by = (n) => (from === null ? () => typeNumber(t, date, v) : set(Math.max(0, Math.round((from + n) * 100) / 100)));
  return h('div', { class: 't-set' }, iconButton('minus', `${t.name}: ${num(step)} less`, by(-step), { class: 'icon-btn mini' }), h('button', { class: 'figure', type: 'button', 'aria-label': `${t.name}: ${said(t, v)}. Type a number`, onclick: () => typeNumber(t, date, v) }, v == null ? '–' : num(v)), iconButton('plus', `${t.name}: ${num(step)} more`, by(step), { class: 'icon-btn mini' }));
}

const add = () => h('button', { class: 'btn small', type: 'button', onclick: () => trackerForm() }, 'Count something');
/** The card on Body, and on Today if you want it there. */
export const countCard = {
  icon: 'gauge', part: (d) => [d.date, d.trackers], actions: (d) => (d.trackers.length ? iconButton('plus', 'Count something', () => trackerForm()) : null),
  draw: (d) => (d.trackers.length ? h('div', { class: 'items trackers scroll-in' }, d.trackers.map((t) => { const v = t.days[d.date] ?? null; const two = Array.from({ length: 14 }, (_, i) => t.days[addDays(d.date, i - 13)] ?? null);
    return h('div', { class: 'item' }, icon(t.icon || 'gauge'), h('a', { class: 'name', href: `#/life/body/t-${t.id}` }, t.name, h('span', { class: 'label' }, t.goal != null ? `goal ${num(t.goal)}${t.unit ? ` ${t.unit}` : ''}${metGoal(t, v) ? ', reached' : ''}` : t.unit || (t.kind === 'five' ? '1 to 5' : ''))), two.filter((x) => x !== null).length > 2 ? h('span', { class: 'spark' }, spark(two, `${t.name}, two weeks`)) : null, valueControl(t, d.date, v)); })) : nothing('Weight, coffee, spending, headaches: whatever you like.', add(), 'lines')),
};
