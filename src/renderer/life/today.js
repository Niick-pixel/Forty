// Today: one checklist for the whole day. Medicine, habits, plans and to-dos stand together, and each is
// one tick. Next to it: water, the morning check-in and the evening check. Nothing here needs typing.
import { h, fill, toast, plural } from '../ui/dom.js';
import { checkCircle } from '../ui/kit.js';
import { icon } from '../ui/icons.js';
import { act, nice, undoToast } from './forms.js';
import { askDose, clock, dayAnd, logTaken, reason } from './med-strip.js';
import { asks } from './cards.js';
import { backCard } from './back.js';
import { todoSheet, editTodo } from './todo-form.js';
import { eveningCheck } from './evening.js';
import { SLEPT, FEEL } from './feel.js';
import { offText } from './off.js';
import { inDays } from './dates.js';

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
function rowsOf(d, p, redraw) {
  const waits = new Map(d.nags.map((n) => [`${n.done[0]}:${n.done[1]}`, n.key]));
  const later = (kind, id) => { const k = waits.get(`${kind}:${id}`); return k ? { late: true, extra: ['In 30 minutes', () => life.snoozeNag(k, 30)] } : {}; };
  return [
    ...p.today.map((x) => dose(x, p.open, redraw)),
    ...d.events.map((e) => ({ key: `event:${e.id || e.title}${e.time}`, part: partOf(e.allDay ? null : e.time), time: e.allDay ? '' : e.time, title: e.title, says: e.allDay ? 'all day' : soon(e.time), event: true, sub: e.calendar })),
    ...d.top.filter((t) => t.text).map((t) => ({ key: `top:${t.slot}`, part: 'day', time: '', title: t.text, says: '', done: Boolean(t.doneAt), set: (on) => life.top(d.date, t.slot, { done: on }) })),
    ...d.plans.map((x) => ({ key: `plan:${x.id}`, part: partOf(x.time), time: x.time || '', title: x.title, says: x.time ? soon(x.time) : x.repeats ? REPEAT[x.rule.freq] : '', done: Boolean(x.doneAt), set: (on) => life.donePlan(x.id, x.date, on), open: () => editTodo('plan', x), ...later('plan', x.id) })),
    ...d.sent.map((x) => ({ key: `item:${x.id}`, part: 'day', time: '', title: x.text, says: '', done: Boolean(x.done_at), set: (on) => life.editItem(x.id, { done: on }), open: () => editTodo('item', x) })),
    ...d.left.map((x) => ({ key: `left:${x.id}`, part: 'day', time: '', title: x.title, says: `from ${nice(x.on)}`, done: false, set: async (on) => { if (!on) return; await life.donePlan(x.id, x.date, true); undoToast('Done.', () => life.donePlan(x.id, x.date, false)); }, open: () => editTodo('plan', x) })),
    ...d.habits.filter((x) => (x.rule.freq === 'times' ? true : x.due || x.done)).map((x) => ({ key: `habit:${x.id}`, part: partOf(x.remindAt), time: x.remindAt || '', title: x.name, says: x.run.n > 1 ? plural(x.run.n, x.run.unit) : x.remindAt ? soon(x.remindAt) : x.rule.freq === 'times' ? `${x.rule.times} times a week` : REPEAT[x.rule.freq] || '', done: Boolean(x.done), set: (on) => life.habit(x.id, d.date, on), open: () => { location.hash = `#/life/habit/${x.id}`; }, ...later('habit', x.id) })),
  ];
}

function row(r) {
  const name = r.open ? h('button', { class: 'name', type: 'button', onclick: act(r.open) }, r.title, r.sub ? h('span', { class: 'label' }, r.sub) : null) : h('span', { class: 'name' }, r.title, r.sub ? h('span', { class: 'label' }, r.sub) : null);
  return h('div', { class: `item check-row ${r.done ? 'done' : ''} ${r.late && !r.done ? 'late' : ''} ${r.med ? 'med-row' : ''}`, 'data-row': r.key },
    r.event ? h('span', { class: 'ev', title: 'From your calendar' }, icon('calendar')) : checkCircle(r.label || `${r.title}, done`, r.done, act(r.set)), name,
    r.extra ? h('button', { class: 'btn small', type: 'button', onclick: act(r.extra[1]) }, r.extra[0]) : null, r.says ? h('span', { class: 'says' }, r.says) : null);
}

function water(d) {
  const goal = d.goals.water; const n = Math.max(goal, d.water >= goal ? d.water + 1 : 0);
  return h('section', { class: 'lg-card day-water', 'aria-label': 'Water' }, h('h2', {}, 'Water'),
    h('div', { class: 'glasses', role: 'group', 'aria-label': 'Glasses of water today' }, Array.from({ length: Math.min(40, n) }, (_, i) => h('button', { type: 'button', 'aria-pressed': String(i < d.water), 'aria-label': `Glass ${i + 1}`, onclick: act(() => life.metric(d.date, 'water', i + 1 === d.water ? i : i + 1)) }, icon('drop')))),
    h('p', { class: 'small muted' }, `${d.water} of ${plural(goal, 'glass', 'glasses')}`, d.waterBehind >= 2 ? `, ${d.waterBehind} behind` : ''));
}

function checks(d) {
  const go = (label, fn, cls = '') => h('button', { class: `btn ${cls}`, type: 'button', onclick: act(fn) }, label); const slept = SLEPT.find(([v]) => v === d.sleepWell)?.[1]; const mood = FEEL[d.mood - 1]?.[1];
  const said = [slept && `slept ${slept.toLowerCase()}`, mood && `feeling ${mood.toLowerCase()}`].filter(Boolean).join(', '); const evening = new Date().getHours() >= 17;
  const start = () => { location.hash = '#/life/morning'; };
  return [
    evening && !d.checkedIn ? null : h('section', { class: 'lg-card day-check', 'aria-label': 'Morning check-in' }, h('h2', {}, 'Morning check-in'), h('p', { class: 'small muted' }, d.checkedIn ? (said ? `Done: ${said}.` : 'Done for today.') : 'A few taps, and your day is ready.'), d.checkedIn ? go('Change it', start) : go('Start', start, 'primary')),
    h('section', { class: 'lg-card day-check', 'aria-label': 'Evening check' }, h('h2', {}, 'Evening check'), h('p', { class: 'small muted' }, d.closed ? 'Done. Tomorrow is ready.' : d.me.closeOut ? `At ${d.me.closeOut}. What’s left moves with one tap.` : 'What’s left moves with one tap.'), go(d.closed ? 'Do it again' : evening ? 'Start' : 'Do it now', () => eveningCheck(), evening && !d.closed ? 'primary' : '')),
  ];
}

export function renderToday(view, params) {
  let gone = false; let turn = 0; let sig = '';
  const title = h('h1', {}); const sub = h('p', { class: 'muted day-sub', role: 'status' }); const over = h('div', { class: 'asks' });
  const list = h('div', { class: 'items day-list' }); const card = h('section', { class: 'lg-card day-card', 'aria-label': 'Today’s list' }, list); const side = h('div', { class: 'day-side' });
  const page = h('div', { class: 'life fills today' }, h('header', { class: 'day-head' }, title, sub), over, h('div', { class: 'day-grid' }, card, side)); view.append(page);
  // a long day goes into two columns before anything has to scroll
  const fitList = () => { list.classList.remove('two'); if (list.scrollHeight > list.clientHeight + 2 && list.clientWidth > 620) list.classList.add('two'); };

  async function draw(force = false) {
    const mine = ++turn; let d; let p;
    try { [d, p] = await Promise.all([life.today(), meds.page()]); } catch (err) { if (!gone) { title.textContent = 'Today'; fill(list, h('p', { class: 'g-msg bad' }, reason(err))); } return; }
    if (gone || mine !== turn) return;
    const now = JSON.stringify([d.date, d.plans, d.sent, d.top, d.left, d.habits, d.events, d.nags, d.back, d.water, d.waterBehind, d.goals, d.me, d.mood, d.sleepWell, d.checkedIn, d.closed, d.off, d.dates, d.review, d.newYear, p.today, p.open, p.status.paused, Math.floor(Date.now() / 60000)]);
    if (now === sig && force !== true) return;
    sig = now;
    const rows = rowsOf(d, p, () => draw(true)); const real = rows.filter((r) => !r.event); const done = real.filter((r) => r.done).length;
    const near = d.dates.filter((x) => x.days <= 7).slice(0, 2).map((x) => `${x.title} ${inDays(x.days)}`).join(', ');
    title.textContent = new Date(`${d.date}T12:00`).toLocaleDateString('en', { weekday: 'long', month: 'long', day: 'numeric' });
    fill(sub, [real.length ? (done === real.length ? 'All done' : `${done} of ${real.length} done`) : null, d.off ? offText(d.off) : null, near || null, p.status.paused ? `Alarms are paused until ${dayAnd(p.status.paused)}` : null].filter(Boolean).join(' · '));
    const at = page.contains(document.activeElement) ? document.activeElement : null; const back = at && [at.closest('[data-row]')?.dataset.row, at.getAttribute('aria-label') || at.textContent];
    // plans, habits and water wait in the list itself; only what has no row there gets a card
    fill(over, backCard(d.back), asks({ ...d, forgotten: null, stuck: [], nags: d.nags.filter((n) => ['date', 'bed', 'review'].includes(n.done[0])) }).flat(),
      d.newYear && !d.back ? h('div', { class: 'lg-card ask-card' }, h('b', { class: 'grow' }, `${d.newYear.year} is ${d.newYear.year > Number(d.date.slice(0, 4)) ? 'close' : 'here'}.`), h('button', { class: 'btn small', type: 'button', onclick: act(() => life.newYearLater()) }, 'Later'), h('a', { class: 'btn small primary', href: '#/life/new-year' }, `Set up ${d.newYear.year}`)) : null);
    fill(list, rows.length ? PARTS.map(([id, name]) => { const xs = rows.filter((r) => r.part === id).sort((a, b) => (a.time || '99').localeCompare(b.time || '99')); return xs.length ? h('section', { 'aria-label': name }, h('h3', {}, name), xs.map(row)) : null; })
      : h('div', { class: 'nothing' }, h('p', {}, 'Nothing for today yet.')), h('button', { class: 'btn add-row', type: 'button', onclick: act(() => todoSheet()) }, icon('plus'), 'Add a to-do'));
    fill(side, water(d), checks(d)); fitList();
    if (back) { const inRow = back[0] ? list.querySelector(`[data-row="${CSS.escape(back[0])}"]`) : side; [...(inRow || page).querySelectorAll('button, input, a')].find((x) => (x.getAttribute('aria-label') || x.textContent) === back[1])?.focus({ preventScroll: true }); }
  }

  const keys = (e) => { if (e.ctrlKey && !e.shiftKey && e.key.toLowerCase() === 'z' && !e.target.closest('input:not([type="checkbox"]), textarea') && !document.querySelector('dialog[open]')) { e.preventDefault(); act(async () => { const w = await life.undo(); toast(w ? `Took back: ${w}.` : 'Nothing to undo.'); })(); } };
  document.addEventListener('keydown', keys); const size = new ResizeObserver(fitList); size.observe(card);
  draw();
  if (params?.get('ask') === 'tomorrow') { history.replaceState(null, '', '#/life/today'); act(() => eveningCheck())(); } // “Start” on the evening reminder
  const offs = [window.api.onLifeChanged(() => draw()), window.api.onMedsChanged(() => draw())]; const timer = setInterval(draw, 30 * 1000);
  return () => { gone = true; clearInterval(timer); size.disconnect(); offs.forEach((f) => f()); document.removeEventListener('keydown', keys); };
}
