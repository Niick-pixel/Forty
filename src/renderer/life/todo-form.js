// One to-do, mostly taps: what, how often, when, and when to say something. The same dialog adds and changes.
import { h, fill, toast } from '../ui/dom.js';
import { sheet, choices } from '../ui/kit.js';
import { act, nice, planForm, reason, undoToast, howLong } from './forms.js';
import { listPick, stepList, moreOf, FIRST, LONG } from './todo-more.js';
import { todoWords } from '../../shared/todo-words.js';
import { addDays, weekday, weekStart, keyOf } from '../../shared/recurrence.js';

const life = window.api.life;
const STARTS = ['Call', 'Buy', 'Pay', 'Send', 'Book', 'Clean'];
const AGAIN = [['once', 'Just once'], ['daily', 'Every day'], ['weekdays', 'Weekdays'], ['weekly', 'Every week'], ['monthly', 'Every month']];
export const TIMES = { morning: '09:00', midday: '13:00', evening: '19:00' };
const REMIND = [['no', 'No'], ['morning', 'Morning'], ['midday', 'Midday'], ['evening', 'Evening'], ['time', 'At a time']];
const RULE = { daily: { freq: 'daily', every: 1 }, weekdays: { freq: 'weekly', every: 1, days: [1, 2, 3, 4, 5] }, weekly: { freq: 'weekly', every: 1 }, monthly: { freq: 'monthly', every: 1 } };
const sunday = (d) => addDays(weekStart(d), weekday(d) === 0 ? 13 : 6);
const q = (text, box) => h('div', { class: 'q' }, h('div', { class: 'q-name' }, text), box);

/** Opens it, with the lists you have and what this one carries. d: what life.todo() said, if it's at hand. */
export async function todoSheet(p = {}, d = null) {
  const all = d?.lists && d.more ? d : await life.todo(); return open(p, all.lists, p.id ? moreOf(all, p.kind, p.id) : { list: p.list || null, priority: 0, minutes: null, steps: [] });
}

/** p: { kind: 'plan' | 'item', id, date, on, title, time, annoy, …} to change one, or { title, date, week, someday, again } to start from. */
function open(p, lists, more) {
  const now = new Date(); const today = keyOf(now); const isNew = !p.id; const hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const loose = isNew || (!p.notes && !p.goalId); // a plan with notes or a goal keeps its day: a line without one couldn't hold them
  const day0 = p.on || p.date || null; const end = sunday(today);
  let when = p.week ? 'week' : p.someday ? 'someday' : p.kind === 'item' ? (!p.sent_to ? 'someday' : p.sent_to === today ? 'today' : 'week') : !day0 || day0 === today ? 'today' : day0 === addDays(today, 1) ? 'tomorrow' : 'day';
  let again = p.again || 'once'; let remind = p.time ? Object.keys(TIMES).find((k) => TIMES[k] === p.time) || 'time' : 'no'; let touched = false;
  const title = h('input', { type: 'text', value: p.title || '', maxlength: 300, required: true, autofocus: true, autocomplete: 'off', placeholder: 'What is it?', 'aria-label': 'What is it?', class: 'big-line' });
  const day = h('input', { type: 'date', value: day0 || today, 'aria-label': 'Which day' }); const time = h('input', { type: 'time', value: p.time || '10:00', 'aria-label': 'At what time' });
  const had = { list: more.list, priority: more.priority, minutes: p.durationMin || more.minutes || null }; const x = { ...had }; const steps = [...more.steps]; const isIn = (v, xs) => xs.some(([k]) => k === v);
  const longs = () => (x.minutes && !isIn(x.minutes, LONG) ? [...LONG, [x.minutes, howLong(x.minutes)]].sort((a, b) => a[0] - b[0]) : LONG);
  const lists0 = listPick(lists, x.list, (v) => { x.list = v; }); const first = choices({ label: 'How important?', options: FIRST, value: x.priority || null, clear: true, cols: 3, onChange: (v) => { x.priority = v || 0; } }); const long = choices({ label: 'How long?', options: longs(), value: x.minutes, clear: true, cols: 6, onChange: (v) => { x.minutes = v; } });
  const ref = p.id ? { kind: p.kind, id: p.id } : null; const fresh = []; const stepIn = h('textarea', { rows: 2, maxlength: 4000, placeholder: 'One step on each line', 'aria-label': 'Steps' }); // a new one gets its steps when it's saved
  const extra = h('details', { class: 'todo-extra', open: Boolean(p.id ? had.list || had.priority || had.minutes || steps.length : p.list) }, h('summary', {}, 'List, steps, how long'), h('div', { class: 'todo-more' }, q('Which list?', lists0), h('div', { class: 'q-two' }, q('How important?', first), q('How long?', long)), q('Steps', ref ? stepList(ref, steps, { day: p.repeats ? p.date : null }) : stepIn)));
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
    whenQ.hidden = habit(); extra.hidden = habit(); whenQ.firstChild.textContent = again === 'once' ? 'When?' : 'Starting when?';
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
    const w = todoWords(title.value, lists); if (w.priority || w.minutes || w.list) { turn++; const said = [w.list && lists.find((l) => l.id === w.list).name, w.priority && FIRST.find(([k]) => k === w.priority)[1], w.minutes && howLong(w.minutes)].filter(Boolean).join(', '); fill(heard, h('button', { class: 'btn small', type: 'button', onclick: () => { title.value = w.title; if (w.list) { x.list = w.list; lists0.set(w.list); } if (w.priority) { x.priority = w.priority; first.value = w.priority; } if (w.minutes) { x.minutes = w.minutes; long.fill(longs(), w.minutes); } extra.open = true; fill(heard); title.focus(); listen(); } }, `Use ${said}`)); return; }
    const mine = ++turn; const t = title.value.trim(); const r = t.split(/\s+/).length > 1 ? await life.parse(t).catch(() => null) : null; if (mine !== turn) return;
    if (!r || r.kind !== 'plan' || r.unsure?.length || !r.date || r.title === t || again !== 'once') { fill(heard); return; }
    fill(heard, h('button', { class: 'btn small', type: 'button', onclick: () => { title.value = r.title; when = r.date === today ? 'today' : r.date === addDays(today, 1) ? 'tomorrow' : 'day'; day.value = r.date; if (r.time) { remind = 'time'; time.value = r.time; touched = true; } draw(); fill(heard); title.focus(); } }, `Use ${nice(r.date)}${r.time ? `, ${r.time}` : ''}`));
  }
  let wait = 0; title.addEventListener('input', () => { clearTimeout(wait); wait = setTimeout(listen, 250); });

  /** What it carries, on whatever it has become. A plan keeps its length itself. */
  async function carry(to) {
    const patch = {}; if (x.list !== had.list) patch.list = x.list; if (x.priority !== had.priority) patch.priority = x.priority; if (to.kind === 'item' && x.minutes !== had.minutes) patch.minutes = x.minutes;
    if (Object.keys(patch).length) await life.todoMore(to, patch); for (const t of stepIn.value.split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 50)) if (!fresh.includes(t)) { await life.addTodoStep(to, t); fresh.push(t); }
  }

  async function save() {
    const name = title.value; const at = sayQ.hidden || remind === 'no' ? null : TIMES[remind] || time.value || null;
    if (isNew) {
      if (habit()) { await life.addHabit({ name, rule: RULE[again], remindAt: at, annoy: at ? 'nudge' : 'quiet' }); return again === 'daily' ? 'Added, every day.' : 'Added, on weekdays.'; }
      if (when === 'week' || when === 'someday') { const id = await life.addItem(name, { sendTo: when === 'week' ? end : null }); await carry({ kind: 'item', id }); return when === 'week' ? 'Added for this week.' : 'Added to Someday.'; }
      const date = onDay(); const id = await life.addPlan({ title: name, date, time: at, durationMin: x.minutes ? Math.max(5, x.minutes) : null, annoy: at ? 'nudge' : 'quiet', rule: RULE[again] || null, goalId: p.goalId }); await carry({ kind: 'plan', id }); return `Added: ${date === today ? 'today' : nice(date)}${at ? `, ${at}` : ''}.`;
    }
    const dated = !['week', 'someday'].includes(when);
    if (p.kind === 'item' && dated) { const r = await life.turnTodo(ref, { title: name, date: onDay(), time: at, annoy: at ? 'nudge' : 'quiet', rule: RULE[again] || null, minutes: x.minutes }); await carry(r.ref); return 'Saved.'; }
    if (p.kind === 'item') { await life.editItem(p.id, { text: name, sendTo: when === 'week' ? end : null }); await carry(ref); return 'Saved.'; }
    if (!dated) { const r = await life.turnTodo({ ...ref, date: p.date }, { title: name, sendTo: when === 'week' ? end : null, minutes: x.minutes }); await carry(r.ref); return 'Saved.'; }
    const patch = {}; if (name.trim() !== p.title) patch.title = name; if (onDay() !== p.on) patch.date = onDay(); if (again !== 'once') patch.rule = RULE[again];
    if (touched && at !== (p.time || null)) patch.time = at; if (touched) patch.annoy = !at ? 'quiet' : p.annoy === 'quiet' || !p.annoy ? 'nudge' : p.annoy;
    if (x.minutes !== had.minutes) patch.durationMin = x.minutes ? Math.max(5, x.minutes) : null;
    if (Object.keys(patch).length) await life.editPlan(p.id, p.date, patch, 'all'); await carry(ref);
    return 'Saved.';
  }
  const remove = (close) => act(async () => {
    if (p.kind === 'item') { const r = await life.removeItem(p.id); close(true); undoToast('Deleted.', () => life.restoreItem(r)); return; }
    const n = await life.removePlan(p.id, p.date, 'all'); close(true); undoToast('Deleted.', () => life.undo(n));
  });
  draw();
  return sheet((close) => h('form', { class: 'todo-form', onsubmit: async (e) => { e.preventDefault(); try { const t = await save(); close(true); toast(t, 3500); } catch (err) { msg.textContent = reason(err); msg.hidden = false; } } },
    h('h2', {}, isNew ? 'New to-do' : 'Change this to-do'), h('div', { class: 'todo-line' }, title, heard), isNew ? starts : null, q('How often?', often), whenQ, sayQ, extra, msg,
    h('div', { class: 'actions' }, isNew ? h('button', { class: 'btn', type: 'button', style: { marginRight: 'auto' }, onclick: async () => { const t = title.value; close(); (await import('./add.js')).openMany(t); } }, 'Write several')
      : h('span', { class: 'row', style: { marginRight: 'auto' } }, h('button', { class: 'btn danger', type: 'button', onclick: remove(close) }, 'Delete'), p.kind === 'plan' ? h('button', { class: 'btn', type: 'button', onclick: () => { close(); planForm(p); } }, 'More options') : null),
    h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'), h('button', { class: 'btn primary', type: 'submit' }, isNew ? 'Add' : 'Save'))), { cls: 'wide', label: isNew ? 'New to-do' : 'Change this to-do' });
}

/** What a click on a row's name opens. A repeating one has more to say (which days, until when), so it gets the full form. */
export const editTodo = (kind, x, d = null) => (kind === 'item' ? todoSheet({ kind, id: x.id, title: x.text, sent_to: x.sent_to }, d) : x.repeats ? planForm(x) : todoSheet({ ...x, kind }, d));
