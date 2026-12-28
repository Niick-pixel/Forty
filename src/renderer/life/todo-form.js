// One to-do, mostly taps: what, how often, when, and when to say something. The same dialog adds and changes.
import { h, fill, toast } from '../ui/dom.js';
import { sheet, choices } from '../ui/kit.js';
import { act, nice, planForm, reason, undoToast } from './forms.js';
import { addDays, weekday, weekStart, keyOf } from '../../shared/recurrence.js';

const life = window.api.life;
const STARTS = ['Call', 'Buy', 'Pay', 'Send', 'Book', 'Clean'];
const AGAIN = [['once', 'Just once'], ['daily', 'Every day'], ['weekdays', 'Weekdays'], ['weekly', 'Every week'], ['monthly', 'Every month']];
export const TIMES = { morning: '09:00', midday: '13:00', evening: '19:00' };
const REMIND = [['no', 'No'], ['morning', 'Morning'], ['midday', 'Midday'], ['evening', 'Evening'], ['time', 'At a time']];
const RULE = { daily: { freq: 'daily', every: 1 }, weekdays: { freq: 'weekly', every: 1, days: [1, 2, 3, 4, 5] }, weekly: { freq: 'weekly', every: 1 }, monthly: { freq: 'monthly', every: 1 } };
const sunday = (d) => addDays(weekStart(d), weekday(d) === 0 ? 13 : 6);
const q = (text, box) => h('div', { class: 'q' }, h('div', { class: 'q-name' }, text), box);

/** Opens it. p: { kind: 'plan' | 'item', id, date, on, title, time, annoy, …} to change one, or { title, date, week, someday, again } to start from. */
export function todoSheet(p = {}) {
  const now = new Date(); const today = keyOf(now); const isNew = !p.id; const hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const loose = isNew || (!p.notes && !p.goalId); // a plan with notes or a goal keeps its day: a line without one couldn't hold them
  const day0 = p.on || p.date || null; const end = sunday(today);
  let when = p.week ? 'week' : p.someday ? 'someday' : p.kind === 'item' ? (!p.sent_to ? 'someday' : p.sent_to === today ? 'today' : 'week') : !day0 || day0 === today ? 'today' : day0 === addDays(today, 1) ? 'tomorrow' : 'day';
  let again = p.again || 'once'; let remind = p.time ? Object.keys(TIMES).find((k) => TIMES[k] === p.time) || 'time' : 'no'; let touched = false;
  const title = h('input', { type: 'text', value: p.title || '', maxlength: 300, required: true, autofocus: true, autocomplete: 'off', placeholder: 'What is it?', 'aria-label': 'What is it?', class: 'big-line' });
  const day = h('input', { type: 'date', value: day0 || today, 'aria-label': 'Which day' }); const time = h('input', { type: 'time', value: p.time || '10:00', 'aria-label': 'At what time' });
  const msg = h('p', { class: 'g-msg bad', role: 'alert', hidden: true }); const heard = h('div', { class: 'heard', role: 'status' });
  const starts = choices({ label: 'Start with', options: STARTS.map((s) => [s, `${s}…`]), clear: true, cols: 6, onChange: (v, hit) => { const rest = title.value.replace(new RegExp(`^(${STARTS.join('|')})\\b\\s*`, 'i'), ''); title.value = v ? `${v} ${rest}` : rest; title.focus(); listen(); return hit; } });
  const often = choices({ label: 'How often?', options: AGAIN, value: again, onChange: (v) => { again = v; if (v !== 'once' && ['week', 'someday'].includes(when)) when = 'today'; draw(); } });
  const days = choices({ label: 'When?', options: [['today', 'Today']], value: when, onChange: (v) => { when = v; draw(); if (v === 'day') day.focus(); } });
  const says = choices({ label: 'Remind me', options: REMIND, value: remind, onChange: (v) => { remind = v; touched = true; draw(); if (v === 'time') time.focus(); } });
  time.addEventListener('change', () => { touched = true; });
  const whenQ = q('When?', h('div', { class: 'q-with' }, days, day)); const sayQ = q('Remind me', h('div', { class: 'q-with' }, says, time));
  const habit = () => isNew && ['daily', 'weekdays'].includes(again); const onDay = () => ({ today, tomorrow: addDays(today, 1), day: day.value || today })[when];

  function draw() {
    const free = loose && again === 'once';
    whenQ.hidden = habit(); whenQ.firstChild.textContent = again === 'once' ? 'When?' : 'Starting when?';
    days.fill([['today', 'Today'], ['tomorrow', 'Tomorrow'], ...(free ? [['week', weekday(today) === 0 ? 'Next week' : 'This week'], ['someday', 'Someday']] : []), ['day', 'Pick a day']], when); day.hidden = when !== 'day';
    // a reminder needs a day, and one that has already passed today would never come
    sayQ.hidden = !habit() && ['week', 'someday'].includes(when);
    const past = (k) => !habit() && again === 'once' && when === 'today' && TIMES[k] <= hm && !(p.time === TIMES[k]);
    const open = REMIND.filter(([k]) => !past(k)); if (!open.some(([k]) => k === remind)) remind = 'no';
    says.fill(open, remind); time.hidden = remind !== 'time';
  }

  // "friday 1pm" in what you wrote: offered, never assumed
  let turn = 0;
  async function listen() {
    const mine = ++turn; const t = title.value.trim(); const r = t.split(/\s+/).length > 1 ? await life.parse(t).catch(() => null) : null; if (mine !== turn) return;
    if (!r || r.kind !== 'plan' || r.unsure?.length || !r.date || r.title === t || again !== 'once') { fill(heard); return; }
    fill(heard, h('button', { class: 'btn small', type: 'button', onclick: () => { title.value = r.title; when = r.date === today ? 'today' : r.date === addDays(today, 1) ? 'tomorrow' : 'day'; day.value = r.date; if (r.time) { remind = 'time'; time.value = r.time; touched = true; } draw(); fill(heard); title.focus(); } }, `Use ${nice(r.date)}${r.time ? `, ${r.time}` : ''}`));
  }
  let wait = 0; title.addEventListener('input', () => { clearTimeout(wait); wait = setTimeout(listen, 250); });

  async function save() {
    const name = title.value; const at = sayQ.hidden || remind === 'no' ? null : TIMES[remind] || time.value || null;
    if (isNew) {
      if (habit()) { await life.addHabit({ name, rule: RULE[again], remindAt: at, annoy: at ? 'nudge' : 'quiet' }); return again === 'daily' ? 'Added, every day.' : 'Added, on weekdays.'; }
      if (when === 'week' || when === 'someday') { await life.addItem(name, { sendTo: when === 'week' ? end : null }); return when === 'week' ? 'Added for this week.' : 'Added to Someday.'; }
      const date = onDay(); await life.addPlan({ title: name, date, time: at, annoy: at ? 'nudge' : 'quiet', rule: RULE[again] || null, goalId: p.goalId }); return `Added: ${date === today ? 'today' : nice(date)}${at ? `, ${at}` : ''}.`;
    }
    const dated = !['week', 'someday'].includes(when);
    if (p.kind === 'item' && dated) { await life.addPlan({ title: name, date: onDay(), time: at, annoy: at ? 'nudge' : 'quiet', rule: RULE[again] || null }); await life.removeItem(p.id); return 'Saved.'; }
    if (p.kind === 'item') { await life.editItem(p.id, { text: name, sendTo: when === 'week' ? end : null }); return 'Saved.'; }
    if (!dated) { await life.addItem(name, { sendTo: when === 'week' ? end : null }); await life.removePlan(p.id, p.date, 'all'); return 'Saved.'; }
    const patch = {}; if (name.trim() !== p.title) patch.title = name; if (onDay() !== p.on) patch.date = onDay(); if (again !== 'once') patch.rule = RULE[again];
    if (touched && at !== (p.time || null)) patch.time = at; if (touched) patch.annoy = !at ? 'quiet' : p.annoy === 'quiet' || !p.annoy ? 'nudge' : p.annoy;
    if (Object.keys(patch).length) await life.editPlan(p.id, p.date, patch, 'all');
    return 'Saved.';
  }
  const remove = (close) => act(async () => {
    if (p.kind === 'item') { const r = await life.removeItem(p.id); close(true); undoToast('Deleted.', () => life.restoreItem(r)); return; }
    const n = await life.removePlan(p.id, p.date, 'all'); close(true); undoToast('Deleted.', () => life.undo(n));
  });
  draw();
  return sheet((close) => h('form', { class: 'todo-form', onsubmit: async (e) => { e.preventDefault(); try { const t = await save(); close(true); toast(t, 3500); } catch (err) { msg.textContent = reason(err); msg.hidden = false; } } },
    h('h2', {}, isNew ? 'New to-do' : 'Change this to-do'), h('div', { class: 'todo-line' }, title, heard), isNew ? starts : null, q('How often?', often), whenQ, sayQ, msg,
    h('div', { class: 'actions' }, isNew ? h('button', { class: 'btn', type: 'button', style: { marginRight: 'auto' }, onclick: async () => { const t = title.value; close(); (await import('./add.js')).openMany(t); } }, 'Write several')
      : h('span', { class: 'row', style: { marginRight: 'auto' } }, h('button', { class: 'btn danger', type: 'button', onclick: remove(close) }, 'Delete'), p.kind === 'plan' ? h('button', { class: 'btn', type: 'button', onclick: () => { close(); planForm(p); } }, 'More options') : null),
    h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'), h('button', { class: 'btn primary', type: 'submit' }, isNew ? 'Add' : 'Save'))), { cls: 'wide', label: isNew ? 'New to-do' : 'Change this to-do' });
}

/** What a click on a row's name opens. A repeating one has more to say (which days, until when), so it gets the full form. */
export const editTodo = (kind, x) => (kind === 'item' ? todoSheet({ kind, id: x.id, title: x.text, sent_to: x.sent_to }) : x.repeats ? planForm(x) : todoSheet({ ...x, kind }));
