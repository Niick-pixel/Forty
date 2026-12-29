// The big card on Today: one checklist for the whole day. Medicine, habits, plans and to-dos stand together
// in the order of the day, each is one tick, and a thin line shows where you are now.
import { h, fill, toast, plural } from '../ui/dom.js';
import { checkCircle, iconButton, nothing } from '../ui/kit.js';
import { icon } from '../ui/icons.js';
import { act, nice, undoToast } from './forms.js';
import { askDose, clock, dayAnd, logTaken, reason } from './med-strip.js';
import { todoSheet, editTodo } from './todo-form.js';
import { addDays } from '../../shared/recurrence.js';

const life = window.api.life; const meds = window.api.meds;
const PARTS = [['morning', 'Morning'], ['day', 'During the day'], ['evening', 'Evening']];
export const partOf = (time) => (!time ? 'day' : time < '12:00' ? 'morning' : time < '18:00' ? 'day' : 'evening');
const REPEAT = { daily: 'every day', weekly: 'every week', monthly: 'every month', yearly: 'every year' };
const minutes = (hm) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3));
/** "in 20 min" when it's close, else the time. */
const soon = (time) => { if (!time) return ''; const d = new Date(); const m = minutes(time) - d.getHours() * 60 - d.getMinutes(); return m > 0 && m <= 60 ? `in ${m} min` : time; };

/** One dose. What was taken says so, with its time: that is what prevents a second one. */
function dose(d, open, redraw) {
  const a = d.answer; const taken = a?.type === 'taken'; const at = clock(d.at); const waits = !a && (open.includes(d.key) || d.at <= Date.now());
  const fresh = a && Date.now() - a.at < 10 * 60000; const undo = async () => { try { await meds.undo(a.event); } catch (err) { toast(reason(err), 5000); } redraw(); };
  const name = [d.name, d.strength].filter(Boolean).join(' ');
  return {
    key: `dose:${d.key}`, part: partOf(at), time: at, done: Boolean(a), med: true, late: waits, sub: [d.amount, d.instructions].filter(Boolean).join(', '), title: name,
    says: taken ? `taken at ${clock(a.takenAt ?? a.at)}` : a ? 'skipped' : waits ? (d.unconfirmed ? `${at}, did you take it?` : `since ${at}`) : at, extra: fresh ? ['Undo', undo] : null,
    label: `${name}, ${at}, taken`,
    set: async (on) => {
      if (!on) { if (fresh) await undo(); else { toast('Older answers can be corrected in Meds, under History.', 5000); redraw(); } return; }
      // more than an hour early, or yesterday's question: it asks how it was instead of guessing
      if (d.unconfirmed || d.at - Date.now() > 3600000) await askDose(d); else { try { await logTaken((o) => meds.taken(d.key, o), d.name); } catch (err) { toast(reason(err), 6000); } }
      redraw();
    },
    open: a ? null : async () => { await askDose(d); redraw(); },
  };
}

/** Everything of the day as rows: { key, part, time, title, says, done, set(on), open() }. */
export function rowsOf(d, p, redraw, top = true) {
  const waits = new Map(d.nags.map((n) => [`${n.done[0]}:${n.done[1]}`, n.key]));
  const later = (kind, id) => { const k = waits.get(`${kind}:${id}`); return k ? { late: true, extra: ['In 30 minutes', () => life.snoozeNag(k, 30)] } : {}; };
  return [
    ...p.today.map((x) => dose(x, p.open, redraw)),
    ...d.events.map((e) => ({ key: `event:${e.id || e.title}${e.time}`, part: partOf(e.allDay ? null : e.time), time: e.allDay ? '' : e.time, title: e.title, says: e.allDay ? 'all day' : soon(e.time), event: true, sub: e.calendar })),
    ...(top ? d.top : []).filter((t) => t.text).map((t) => ({ key: `top:${t.slot}`, part: 'day', time: '', title: t.text, says: '', done: Boolean(t.doneAt), set: (on) => life.top(d.date, t.slot, { done: on }) })),
    ...d.plans.map((x) => ({ key: `plan:${x.id}`, part: partOf(x.time), time: x.time || '', title: x.title, says: x.time ? soon(x.time) : x.repeats ? REPEAT[x.rule.freq] : '', done: Boolean(x.doneAt), set: (on) => life.donePlan(x.id, x.date, on), open: () => editTodo('plan', x), away: x.doneAt ? null : async () => { const n = await life.postpone(x.id, x.date, addDays(d.date, 1)); undoToast('Moved to tomorrow.', () => life.undo(n)); }, level: x.annoy, ...later('plan', x.id) })),
    ...d.sent.map((x) => ({ key: `item:${x.id}`, part: 'day', time: '', title: x.text, says: '', done: Boolean(x.done_at), set: (on) => life.editItem(x.id, { done: on }), open: () => editTodo('item', x), away: x.done_at ? null : async () => { await life.editItem(x.id, { sendTo: addDays(d.date, 1) }); undoToast('Moved to tomorrow.', () => life.editItem(x.id, { sendTo: d.date })); } })),
    ...d.left.map((x) => ({ key: `left:${x.id}`, part: 'day', time: '', title: x.title, says: `from ${nice(x.on)}`, done: false, set: async (on) => { if (!on) return; await life.donePlan(x.id, x.date, true); undoToast('Done.', () => life.donePlan(x.id, x.date, false)); }, open: () => editTodo('plan', x) })),
    ...d.habits.filter((x) => (x.rule.freq === 'times' ? true : x.due || x.done)).map((x) => ({ key: `habit:${x.id}`, part: partOf(x.remindAt), time: x.remindAt || '', title: x.name, says: x.run.n > 1 ? plural(x.run.n, x.run.unit) : x.remindAt ? soon(x.remindAt) : x.rule.freq === 'times' ? `${x.rule.times} times a week` : REPEAT[x.rule.freq] || '', done: Boolean(x.done), set: (on) => life.habit(x.id, d.date, on), open: () => { location.hash = `#/life/habit/${x.id}`; }, ...later('habit', x.id) })),
  ];
}

function row(r) {
  const name = r.open ? h('button', { class: 'name', type: 'button', onclick: act(r.open) }, r.title, r.sub ? h('span', { class: 'label' }, r.sub) : null) : h('span', { class: 'name' }, r.title, r.sub ? h('span', { class: 'label' }, r.sub) : null);
  return h('div', { class: `item check-row ${r.done ? 'done' : ''} ${r.late && !r.done ? 'late' : ''} ${r.med ? 'med-row' : ''}`, 'data-row': r.key },
    r.event ? h('span', { class: 'ev', title: 'From your calendar' }, icon('calendar')) : checkCircle(r.label || `${r.title}, done`, r.done, act(r.set)), name,
    r.extra ? h('button', { class: 'btn small', type: 'button', onclick: act(r.extra[1]) }, r.extra[0]) : null,
    r.away ? iconButton('arrow', `Move “${r.title}” to tomorrow`, act(r.away), { class: 'icon-btn mini away-btn' }) : null, r.level && r.level !== 'quiet' ? h('span', { class: `level ${r.level}`, title: { nudge: 'Nudge', nag: 'Nag', never: 'Never stop' }[r.level] }, icon('bell')) : null, r.says ? h('span', { class: 'says' }, r.says) : null);
}

/** What the list shows, for "has anything changed?". Minutes count, because "in 20 min" does. */
export const listPart = (d) => [d.date, d.plans, d.sent, d.left, d.habits, d.events, d.nags, d.top, d.pills?.today, d.pills?.open, Math.floor(Date.now() / 60000)];

/** d.pills is what Meds knows about today. top: whether the three that matter are rows here too. */
export function dayList(d, { top = true, redraw = () => {} } = {}) {
  const rows = rowsOf(d, d.pills || { today: [], open: [] }, redraw, top); const now = new Date(); const hm = clock(now.getTime());
  const list = h('div', { class: 'items day-list' }); let marked = false; let any = false;
  const mark = () => { marked = true; return h('div', { class: 'now-mark', role: 'separator', 'aria-label': `Now, ${hm}` }, h('span', {}, hm)); };
  fill(list, rows.length ? PARTS.map(([id, name]) => {
    const xs = rows.filter((r) => r.part === id).sort((a, b) => (a.time || '99').localeCompare(b.time || '99')); if (!xs.length) return null;
    const out = []; for (const r of xs) { if (!marked && any && (!r.time || r.time > hm)) out.push(mark()); any ||= Boolean(r.time); out.push(row(r)); }
    return h('section', { 'aria-label': name }, h('h3', {}, name), out);
  }) : nothing('Nothing for today yet. Tap Add, or write it below.', null, 'list'));
  return { el: list, rows };
}
/** How much of the list is done, for its header. */
export const listCount = (d, top) => { const xs = rowsOf(d, d.pills || { today: [], open: [] }, () => {}, top).filter((r) => !r.event); return xs.length ? (xs.every((r) => r.done) ? 'All done' : `${xs.filter((r) => r.done).length} of ${xs.length}`) : ''; };
export const newTodo = () => todoSheet();
