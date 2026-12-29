// What a to-do carries: its list with a colour, how important, how long, and its steps. Shared by To-do, Plan and Focus.
import { h, fill } from '../ui/dom.js';
import { sheet, choices, checkCircle, iconButton } from '../ui/kit.js';
import { act, field, field2, reason, undoToast, howLong } from './forms.js';

const life = window.api.life;
export const COLOURS = ['red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple', 'pink'];
export const LONG = [[5, '5 min'], [15, '15'], [30, '30'], [60, '1 h'], [120, '2 h']];
export const FIRST = [[3, 'Must'], [2, 'Should'], [1, 'Could']];
export const dot = (colour, title = null) => h('i', { class: `l-dot ${colour ? `own-${colour}` : ''}`, title, 'aria-hidden': 'true' });
export const moreOf = (d, kind, id) => d.more?.[`${kind}:${id}`] || { list: null, priority: 0, minutes: null, steps: [] };
export const listOf = (d, m) => d.lists?.find((l) => l.id === m.list) || null;
export const stepsDone = (m, day) => m.steps.filter((s) => (day ? s.doneOn === day : s.doneOn)).length;

/** Eight colours in one rectangle; tapping the chosen one again takes it away. */
export function colourPick(value, onChange, label = 'Colour') {
  const box = h('div', { class: 'swatches', role: 'group', 'aria-label': label }); const paint = () => fill(box, COLOURS.map((c) => h('button', { type: 'button', class: `own-${c}`, 'aria-label': c, 'aria-pressed': String(value === c), title: c, onclick: () => { value = value === c ? null : c; paint(); box.querySelector(`[aria-label="${c}"]`).focus(); onChange(value); } }, h('i', {}))));
  paint(); return box;
}

/** Makes a list, or changes one. Resolves with its id. */
export function listForm(l = null) {
  let colour = l ? l.colour : COLOURS[Math.floor(Math.random() * COLOURS.length)]; const name = h('input', { type: 'text', value: l?.name || '', maxlength: 40, required: true, autofocus: true, autocomplete: 'off', placeholder: 'Home, Work, Shopping' }); const msg = h('p', { class: 'g-msg bad', role: 'alert', hidden: true });
  return sheet((close) => h('form', { onsubmit: async (e) => { e.preventDefault(); try { close(await life.saveList({ id: l?.id, name: name.value, colour })); } catch (err) { msg.textContent = reason(err); msg.hidden = false; } } }, h('h2', {}, l ? 'Change this list' : 'A new list'), field('Name', name), field2('Colour', colourPick(colour, (c) => { colour = c; }, 'Colour of the list')), msg,
    h('div', { class: 'actions' }, l ? h('button', { class: 'btn', type: 'button', style: { marginRight: 'auto' }, onclick: act(async () => { await life.archiveList(l.id); close(); undoToast(`“${l.name}” is put away. What was on it is still there.`, () => life.archiveList(l.id, false)); }) }, 'Put it away') : null, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'), h('button', { class: 'btn primary', type: 'submit' }, l ? 'Save' : 'Create'))), { label: l ? 'Change this list' : 'A new list' });
}

/** Which list, by tapping. With a way to make one. */
export function listPick(lists, value, onChange) {
  const box = h('div', { class: 'q-with' }); const make = h('button', { class: 'btn small', type: 'button', onclick: act(async () => { const id = await listForm(); if (!id) return; lists = (await life.todo()).lists; value = id; onChange(id); draw(); }) }, 'New list');
  const draw = () => fill(box, lists.length ? choices({ label: 'Which list?', options: lists.map((l) => [l.id, l.name]), value, clear: true, cols: 5, onChange: (v) => { value = v; onChange(v); } }) : h('p', { class: 'small muted', style: { margin: '0 2px' } }, 'No lists yet. Home, Work, Shopping: whatever keeps things apart.'), make);
  draw(); box.set = (v) => { value = v; draw(); }; return box;
}

/** The steps inside one, each with a tick. ref: { kind, id }. For a repeating plan a step is done for `day` only. */
export function stepList(ref, steps, { day = null } = {}) {
  const box = h('div', { class: 'items step-list' }); const input = h('input', { type: 'text', maxlength: 200, placeholder: 'Add a step', 'aria-label': 'Add a step', autocomplete: 'off', onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } } });
  const add = act(async () => { const t = input.value.trim(); if (!t) return; const id = await life.addTodoStep(ref, t); steps.push({ id, text: t, doneOn: null }); input.value = ''; draw(); input.focus(); box.scrollTop = box.scrollHeight; }); const done = (s) => Boolean(day ? s.doneOn === day : s.doneOn);
  const draw = () => fill(box, steps.map((s) => h('div', { class: `item ${done(s) ? 'done' : ''}` }, checkCircle(`${s.text}, done`, done(s), act(async (on) => { await life.editTodoStep(s.id, { done: on, on: day }); s.doneOn = on ? day || 'done' : null; draw(); })), h('span', { class: 'name' }, s.text), iconButton('close', `Remove the step “${s.text}”`, act(async () => { const r = await life.removeTodoStep(s.id); steps.splice(steps.indexOf(s), 1); draw(); undoToast('Step removed.', async () => { await life.restoreTodoStep(r); steps.push(s); draw(); }); }), { class: 'icon-btn mini' }))));
  draw(); return h('div', { class: 'step-box' }, box, h('div', { class: 'quick' }, input, h('button', { class: 'btn small', type: 'button', onclick: add }, 'Add')));
}

/** The small marks on a row: "!!", "20 min", "1 of 3". */
export function marks(m, { minutes = null, day = null, says = '' } = {}) {
  const long = minutes || m.minutes; const all = [m.priority ? h('span', { class: `pri p${m.priority}`, title: ['', 'Could', 'Should', 'Must'][m.priority] }, '!'.repeat(m.priority)) : null, m.steps.length ? h('span', { class: 'says', title: 'Steps done' }, `${stepsDone(m, day)}/${m.steps.length}`) : null, long ? h('span', { class: 'says' }, howLong(long)) : null, says ? h('span', { class: 'says' }, says) : null].filter(Boolean);
  return all.length ? h('span', { class: 'marks' }, all) : null;
}
