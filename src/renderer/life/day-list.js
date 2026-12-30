// The big card on Today: one checklist for the whole day. Medicine, habits, plans and to-dos stand together
// in the order of the day, each is one tick, and a thin line shows where you are now.
import { pageOn } from '../state.js';
import { h, fill, toast, plural } from '../ui/dom.js';
import { checkCircle, iconButton, nothing } from '../ui/kit.js';
import { icon } from '../ui/icons.js';
import { amountSay } from './habit-parts.js';
import { act, nice, undoToast } from './forms.js';
import { askDose, clock, dayAnd, logTaken, reason } from './med-strip.js';
import { todoSheet, editTodo } from './todo-form.js';
import { addDays } from '../../shared/recurrence.js';
import { sayNow, clashes } from '../../shared/day-line.js';
import { play } from './routine.js';

const life = window.api.life; const meds = window.api.meds;
const PARTS = [['morning', 'Morning'], ['day', 'During the day'], ['evening', 'Evening']];
export const partOf = (time) => (!time ? 'day' : time < '12:00' ? 'morning' : time < '18:00' ? 'day' : 'evening');
const WHEN = { morning: 'this morning', day: 'during the day', evening: 'this evening' };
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

const FOLD = 60 * 1000; const ticked = new Map(); // what was ticked just now stays where it is for a minute
export const openParts = new Set();
/** A dragged plan or to-do gets this time ('' = any time), or goes to tomorrow. */
const movePlan = (x, today) => async (to) => { if (to === 'tomorrow') { const n = await life.postpone(x.id, x.date, addDays(today, 1)); undoToast('Moved to tomorrow.', () => life.undo(n)); return; } if ((x.time || '') === to) return; const { undo } = await life.editPlan(x.id, x.date, { time: to || null }, 'one'); undoToast(to ? `Moved to ${to}.` : 'Any time today.', () => life.undo(undo)); };
const moveItem = (x, today) => async (to) => {
  if (to === 'tomorrow') { await life.editItem(x.id, { sendTo: addDays(today, 1) }); undoToast('Moved to tomorrow.', () => life.editItem(x.id, { sendTo: today })); return; }
  if (!to) return; const n = await life.placeTodos([{ ref: { kind: 'item', id: x.id }, date: today, time: to }]); undoToast(`Planned at ${to}.`, () => life.undoTodos(n));
};

/** Everything of the day as rows: { key, part, time, title, says, done, set(on), open() }. */
export function rowsOf(d, p, redraw, top = true) {
  const waits = new Map(d.nags.map((n) => [`${n.done[0]}:${n.done[1]}`, n.key]));
  const later = (kind, id) => { const k = waits.get(`${kind}:${id}`); return k ? { late: true, extra: ['In 30 minutes', () => life.snoozeNag(k, 30)] } : {}; };
  return [
    ...p.today.map((x) => dose(x, p.open, redraw)),
    ...d.events.map((e) => ({ key: `event:${e.id || e.title}${e.time}`, part: partOf(e.allDay ? null : e.time), time: e.allDay ? '' : e.time, min: e.durationMin || 0, title: e.title, says: e.allDay ? 'all day' : soon(e.time), event: true, sub: e.calendar })),
    ...(top ? d.top : []).filter((t) => t.text).map((t) => ({ key: `top:${t.slot}`, part: 'day', time: '', title: t.text, says: '', done: Boolean(t.doneAt), set: (on) => life.top(d.date, t.slot, { done: on }) })),
    ...d.plans.map((x) => ({ key: `plan:${x.id}`, part: partOf(x.time), time: x.time || '', min: x.durationMin || 0, plan: x, move: x.doneAt ? null : movePlan(x, d.date), title: x.title, says: x.time ? soon(x.time) : x.repeats ? REPEAT[x.rule.freq] : '', done: Boolean(x.doneAt), set: (on) => life.donePlan(x.id, x.date, on), open: () => editTodo('plan', x), away: x.doneAt ? null : async () => { const n = await life.postpone(x.id, x.date, addDays(d.date, 1)); undoToast('Moved to tomorrow.', () => life.undo(n)); }, level: x.annoy, ...later('plan', x.id) })),
    ...d.sent.map((x) => ({ key: `item:${x.id}`, move: x.done_at ? null : moveItem(x, d.date), part: 'day', time: '', title: x.text, says: '', done: Boolean(x.done_at), set: (on) => life.editItem(x.id, { done: on }), open: () => editTodo('item', x), away: x.done_at ? null : async () => { await life.editItem(x.id, { sendTo: addDays(d.date, 1) }); undoToast('Moved to tomorrow.', () => life.editItem(x.id, { sendTo: d.date })); } })),
    ...(d.routines || []).filter((x) => x.done || (x.due && (x.at || x.days))).map((x) => ({ key: `routine:${x.id}`, part: partOf(x.at), time: x.at || '', title: x.name, says: x.done?.min ? `${x.done.min} min` : `${x.steps.length === 1 ? '1 step' : `${x.steps.length} steps`}, ${x.usual || x.min} min`, done: Boolean(x.done), set: (on) => life.tickRoutine(x.id, d.date, on), open: () => { location.hash = `#/life/routine/${x.id}`; }, play: x.done ? null : () => play(x), ...later('routine', x.id) })),
    ...d.left.map((x) => ({ key: `left:${x.id}`, part: 'day', time: '', title: x.title, says: `from ${nice(x.on)}`, done: false, set: async (on) => { if (!on) return; await life.donePlan(x.id, x.date, true); undoToast('Done.', () => life.donePlan(x.id, x.date, false)); }, open: () => editTodo('plan', x) })),
    ...d.habits.filter((x) => (x.rule.freq === 'times' ? true : x.due || x.done)).map((x) => ({ key: `habit:${x.id}`, part: partOf(x.remindAt), time: x.remindAt || '', title: x.name, sub: x.kind === 'tick' ? null : amountSay(x), ...(x.kind !== 'tick' && !x.done ? { extra: [`+${x.step || 1}`, () => life.habitValue(x.id, d.date, (x.value || 0) + (x.step || 1))] } : {}), says: x.run.n > 1 ? plural(x.run.n, x.run.unit) : x.remindAt ? soon(x.remindAt) : x.rule.freq === 'times' ? `${x.rule.times} times a week` : REPEAT[x.rule.freq] || '', done: Boolean(x.done), set: (on) => life.habit(x.id, d.date, on), open: () => { location.hash = `#/life/habit/${x.id}`; }, ...later('habit', x.id) })),
  ];
}

function row(r) {
  const name = r.open ? h('button', { class: 'name', type: 'button', onclick: act(r.open) }, r.title, r.sub ? h('span', { class: 'label' }, r.sub) : null) : h('span', { class: 'name' }, r.title, r.sub ? h('span', { class: 'label' }, r.sub) : null);
  const set = (on) => { if (on) ticked.set(r.key, Date.now()); else ticked.delete(r.key); return r.set(on); };
  const el = h('div', { class: `item check-row ${r.done ? 'done' : ''} ${r.late && !r.done ? 'late' : ''} ${r.med ? 'med-row' : ''} ${r.move ? 'can-move' : ''}`, 'data-row': r.key },
    r.event ? h('span', { class: 'ev', title: 'From your calendar' }, icon('calendar')) : checkCircle(r.label || `${r.title}, done`, r.done, act(set), { still: r.med }), name,
    r.clash ? h('span', { class: 'clash' }, h('span', { class: 'small' }, `Same time as ${r.clash.with}`), r.clash.to && r.move ? h('button', { class: 'btn small', type: 'button', onclick: act(() => r.move(r.clash.to)) }, `Move to ${r.clash.to}`) : null) : null,
    r.play ? iconButton('play', `Play ${r.title}`, r.play, { class: 'icon-btn mini play-btn' }) : null, r.focus ? (r.extra ? iconButton('focus', `Start focus on ${r.title}`, act(r.focus), { class: 'icon-btn mini' }) : h('button', { class: 'btn small', type: 'button', onclick: act(r.focus) }, 'Start focus')) : null,
    r.extra ? h('button', { class: 'btn small', type: 'button', onclick: act(r.extra[1]) }, r.extra[0]) : null,
    r.away ? iconButton('arrow', `Move “${r.title}” to tomorrow`, act(r.away), { class: 'icon-btn mini away-btn' }) : null, r.level && r.level !== 'quiet' ? h('span', { class: `level ${r.level}`, title: { nudge: 'Nudge', nag: 'Nag', never: 'Never stop' }[r.level] }, icon('bell')) : null, r.says ? h('span', { class: 'says' }, r.says) : null);
  if (r.move) el.addEventListener('pointerdown', (e) => grab(e, el, r)); return el;
}

/** Drag a row and the hours of the day open next to it. Drop it on one, on any time, or on tomorrow. */
function grab(e, el, r) {
  if (e.button || e.pointerType === 'touch' || e.target.closest('input, .btn, .icon-btn')) return; const [x0, y0] = [e.clientX, e.clientY]; let panel = null; let ghost = null; let over = null;
  const cell = (to, text, cls = '') => h('span', { class: `hour ${cls}`, 'data-to': to }, text);
  const open = () => {
    const now = new Date().getHours(); const card = (el.closest('.slab') || el).getBoundingClientRect(); const from = Math.min(6, now);
    panel = h('div', { class: 'hour-drop', role: 'presentation' }, h('div', { class: 'hours' }, Array.from({ length: 24 - from }, (_, i) => i + from).map((n) => cell(`${String(n).padStart(2, '0')}:00`, String(n).padStart(2, '0'), n < now ? 'past' : ''))), h('div', { class: 'hours two' }, cell('', 'Any time'), cell('tomorrow', 'Tomorrow')));
    ghost = h('div', { class: 'row-ghost' }, r.title); document.body.append(panel, ghost); el.classList.add('lifted-row');
    const w = panel.offsetWidth; panel.style.left = `${card.right + 8 + w < innerWidth ? card.right + 8 : Math.max(8, card.left - 8 - w)}px`; panel.style.top = `${Math.max(8, Math.min(innerHeight - panel.offsetHeight - 8, y0 - panel.offsetHeight / 2))}px`;
  };
  const move = (ev) => {
    if (!panel) { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 7) return; open(); }
    ghost.style.translate = `${ev.clientX + 12}px ${ev.clientY + 8}px`; const next = document.elementsFromPoint(ev.clientX, ev.clientY).map((x) => x.closest?.('.hour')).find(Boolean) || null;
    if (next !== over) { over?.classList.remove('over'); over = next; over?.classList.add('over'); }
  };
  const end = (drop) => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', stop); removeEventListener('keydown', esc, true); if (!panel) return; panel.remove(); ghost.remove(); el.classList.remove('lifted-row');
    const no = (c) => { c.preventDefault(); c.stopPropagation(); }; addEventListener('click', no, { capture: true, once: true }); setTimeout(() => removeEventListener('click', no, true), 0); /* letting go isn't a click on the name */ if (drop && over) act(() => r.move(over.dataset.to))(); };
  const up = () => end(true); const stop = () => end(false); const esc = (k) => { if (k.key === 'Escape') { k.preventDefault(); k.stopPropagation(); end(false); } };
  addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', stop); addEventListener('keydown', esc, true);
}

/** What the list shows, for "has anything changed?". Minutes count, because "in 20 min" does. */
export const listPart = (d) => [d.date, d.plans, d.sent, d.left, d.habits, d.events, d.nags, d.top, d.pills?.today, d.pills?.open, d.routines, d.focus?.id, Math.floor(Date.now() / 60000)];

/** What has a card of its own on the page isn't in the list too: hide is ['habit', 'dose']. */
const shownHere = (hide) => (r) => !hide.includes(r.key.split(':')[0]);

/** d.pills is what Meds knows about today. top: whether the three that matter are rows here too. */
export function dayList(d, { top = true, hide = [], all = false, redraw = () => {} } = {}) { // all: also the parts of the day with nothing in them
  const rows = rowsOf(d, d.pills || { today: [], open: [] }, redraw, top).filter(shownHere(hide)); const now = new Date(); const hm = clock(now.getTime());
  const list = h('div', { class: 'items day-list' }); let marked = false; let any = false; const lap = clashes(rows, hm); const busy = Boolean(d.focus);
  for (const r of rows) {
    r.clash = lap[r.key]; if (!r.plan || r.done || busy || !r.time) continue; const from = minutes(r.time) - 5; const at = minutes(hm);
    if (at >= from && at <= from + 5 + Math.max(60, r.min) && pageOn('focus')) r.focus = async () => { await life.startFocus({ title: r.title, kind: 'plan', refId: r.plan.id, refDate: r.plan.date, plannedMin: r.min || 25 }); location.hash = '#/life/focus'; };
  }
  const say = sayNow(rows, hm); const mark = () => { marked = true; return h('div', { class: 'now-mark', role: 'separator', 'aria-label': `Now, ${hm}. ${say}` }, h('span', {}, hm), say ? h('b', {}, say) : null); };
  const folds = (r) => r.done && !r.med && Date.now() - (ticked.get(r.key) || 0) > FOLD;
  // three columns: what has no time goes below the shortest one, under its own name
  const loose = all ? rows.filter((r) => !r.time) : []; const timed = (id) => rows.filter((r) => r.part === id && !loose.includes(r)).sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
  const short = loose.length ? ['evening', 'morning', 'day'].reduce((m, id) => (timed(id).length < timed(m).length ? id : m)) : null; const nowIn = partOf(hm);
  const lines = (id, xs, isNow) => {
    const key = `${d.date} ${id}`; const gone = xs.filter(folds); const shut = gone.length > 1 && !openParts.has(key); const out = [];
    if (gone.length > 1) out.push(h('button', { class: 'folded', type: 'button', 'aria-expanded': String(!shut), onclick: () => { if (shut) openParts.add(key); else openParts.delete(key); const now = dayList(d, { top, hide, all, redraw }).el; now.className = list.className; list.replaceWith(now); now.querySelector(`[data-part="${id}"] .folded`)?.focus(); } }, icon('check'), h('span', {}, shut ? `${gone.length} done${WHEN[id] ? ` ${WHEN[id]}` : ''}` : 'Fold what’s done')));
    for (const r of xs) { if (!marked && (all ? isNow && r.time > hm : any && (!r.time || r.time > hm))) out.push(mark()); any ||= Boolean(r.time); if (!shut || !gone.includes(r)) out.push(row(r)); }
    if (all && isNow && !marked) out.push(mark()); return out;
  };
  fill(list, rows.length ? PARTS.map(([id, name]) => {
    const xs = timed(id); if (!xs.length && !all) return null;
    const more = id === short ? h('div', { class: 'any-time', role: 'group', 'aria-label': 'Any time', 'data-part': 'any' }, h('h3', {}, 'Any time'), lines('any', loose, false)) : null;
    return h('section', { 'aria-label': name, 'data-part': id }, h('h3', {}, name), xs.length || (all && id === nowIn) ? lines(id, xs, id === nowIn) : more ? h('p', { class: 'free-part' }, 'Nothing planned.') : h('p', { class: 'free-part' }, id === 'evening' ? 'A free evening.' : id === 'morning' ? 'Nothing this morning.' : 'Nothing during the day.'), more);
  }) : nothing('Nothing for today yet. Tap Add, or write it below.', null, 'list'));
  return { el: list, rows };
}
/** Doses of today that still want an answer, as rows. */
export const openDoses = (d, redraw) => (d.pills?.today || []).map((x) => dose(x, d.pills.open, redraw)).filter((r) => !r.done).map(row);
/** How much of the list is done, for its header. */
export const listCount = (d, top, hide = []) => { const xs = rowsOf(d, d.pills || { today: [], open: [] }, () => {}, top).filter((r) => !r.event && shownHere(hide)(r)); return xs.length ? (xs.every((r) => r.done) ? 'All done' : `${xs.filter((r) => r.done).length} of ${xs.length}`) : ''; };
export const newTodo = () => todoSheet();
