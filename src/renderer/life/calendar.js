// The calendar: how each day went, week by week, and what your days have in common.
import { h, plural } from '../ui/dom.js';
import { checkCircle, iconButton, nothing, pill, segmented } from '../ui/kit.js';
import { makeBoard, pageHead } from '../ui/board.js';
import { act, nice } from './forms.js';
import { showDay } from './day.js';
import { datesSheet, kindIcon } from './dates.js';
import { icon } from '../ui/icons.js';
import { affects } from './affects.js';
import { RESTED, FEEL, face } from './feel.js';
import { addDays, weekStart, weekday } from '../../shared/recurrence.js';
import { calm } from '../ui/glass/quality.js';

const life = window.api.life;
const NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const shift = (m, n) => { const [y, k] = m.split('-').map(Number); const d = new Date(Date.UTC(y, k - 1 + n, 1)); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`; };
const grow = (el, a) => { if (!el || !a || calm.matches) return; const b = el.getBoundingClientRect(); el.animate([{ transformOrigin: '0 0', transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width}, ${a.height / b.height})`, opacity: .2 }, { transformOrigin: '0 0', transform: 'none', opacity: 1 }], { duration: 320, easing: 'cubic-bezier(.2, .9, .3, 1)' }); };
const title = (m) => new Date(`${m}-15T12:00`).toLocaleDateString('en', { month: 'long', year: 'numeric' });
const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

/** How to colour a day: 0 (nothing) to 4. */
const VIEWS = {
  all: { name: 'Overview', of: (x) => (x.done || x.mood || x.habits != null ? x.done || 0 : null), level: () => 0, say: (v) => `${v} done`, total: (vs) => `${vs.reduce((a, b) => a + b, 0)}` },
  done: { name: 'Done', of: (x) => x.done || null, level: (v) => (v < 3 ? 1 : v < 5 ? 2 : v < 8 ? 3 : 4), say: (v) => `${v} done`, total: (vs) => `${vs.reduce((a, b) => a + b, 0)}` },
  habits: { name: 'Habits', of: (x) => x.habits ?? null, level: (v) => (v === 0 ? 0 : Math.ceil(v * 4)), say: (v) => `${Math.round(v * 100)} %`, total: (vs) => `${Math.round(mean(vs) * 100)} %` },
  rested: { name: 'Rested', of: (x) => x.sleep_q ?? null, level: (v) => [1, 2, 4][v - 1], say: (v) => RESTED[v - 1][1].toLowerCase(), total: (vs) => RESTED[Math.round(mean(vs)) - 1][1] },
  mood: { name: 'Mood', of: (x) => x.mood ?? null, level: (v) => Math.max(1, v - 1), say: (v) => `${v} of 5`, total: (vs) => mean(vs).toFixed(1) },
};

function grid(d, kind) {
  const V = VIEWS[kind]; const first = weekStart(d.from); const weeks = [];
  for (let w = first; w <= d.to; w = addDays(w, 7)) weeks.push(Array.from({ length: 7 }, (_, i) => addDays(w, i)));
  const buttons = new Map(); let here = d.pick || d.from;
  const cell = (date) => {
    if (!date.startsWith(d.month)) return h('span', { class: 'cal-none' });
    const x = d.days[date] || {}; const v = V.of(x); const ahead = date > d.today; const lv = v === null ? 0 : V.level(v, d.goals); const on = d.dates[date] || []; const ev = d.events[date] || 0;
    const full = kind === 'all'; const ps = full ? d.some[date] || [] : [];
    const b = h('button', { type: 'button', class: `cal-day l${lv} ${full ? `full ${x.mood ? `mo${x.mood}` : ''}` : ''} ${ahead ? 'ahead' : ''} ${date === d.today ? 'today' : ''}`, tabindex: date === here ? 0 : -1,
      'data-day': date, 'aria-pressed': String(date === d.pick), onclick: act((e) => d.choose(date, e.currentTarget)), ondblclick: act(() => (ahead ? (location.hash = `#/life/plan?view=day&day=${date}`) : showDay(date))) },
    h('span', { class: 'sr' }, `${nice(date)}: ${ahead ? (d.ahead[date] ? plural(d.ahead[date], 'plan') : 'still to come') : v === null ? 'nothing noted' : V.say(v)}${on.length ? `. ${on.map((y) => y.title).join(', ')}` : ''}${ev ? `. ${plural(ev, 'event')}` : ''}${full && x.mood ? `. Mood ${x.mood} of 5` : ''}${full && d.habit[date] ? `. ${plural(d.habit[date], 'habit')}` : ''}${ps.length ? `. ${ps.map((p) => p.title).join(', ')}` : ''}`),
    h('span', { class: 'cal-num', 'aria-hidden': 'true' }, String(Number(date.slice(8))), on.length ? h('span', { class: 'cal-date', title: on.map((y) => y.title).join(', ') }, icon(kindIcon(on[0].kind)), h('span', {}, on[0].title)) : null, full && d.habit[date] ? h('span', { class: 'cal-hab', title: plural(d.habit[date], 'habit') }, icon('check'), String(d.habit[date])) : null), full ? h('span', { class: 'cal-plans', 'aria-hidden': 'true' }, ps.slice(0, 4).map((p) => h('span', { class: p.done ? 'done' : '' }, p.time ? h('i', {}, p.time) : null, p.title)), ev && !ps.length ? h('span', {}, plural(ev, 'event')) : null) : ahead ? (d.ahead[date] || ev ? h('span', { class: 'small', 'aria-hidden': 'true' }, [d.ahead[date] && plural(d.ahead[date], 'plan'), ev && plural(ev, 'event')].filter(Boolean).join(', ')) : null) : v === null ? null : [h('span', { class: 'figure', 'aria-hidden': 'true' }, V.say(v).replace(' done', '').replace(' of 5', '')), x.plans && kind === 'done' ? h('span', { class: 'small', 'aria-hidden': 'true' }, `${x.plans[0]} of ${plural(x.plans[1], 'plan')}`) : null]);
    buttons.set(date, b);
    return b;
  };
  const box = h('div', { class: 'cal', role: 'group', 'aria-label': `${title(d.month)}. Arrow keys move, Enter opens a day.` }, NAMES.map((n) => h('span', { class: 'label cal-head' }, n)), h('span', { class: 'label cal-head' }, 'Week'),
    weeks.map((w) => { const vs = w.filter((x) => x <= d.today && x.startsWith(d.month)).map((x) => V.of(d.days[x] || {})).filter((v) => v !== null);
      return [w.map(cell), h('div', { class: 'cal-week lg-inset' }, h('span', { class: 'figure' }, vs.length ? V.total(vs) : ''), h('span', { class: 'small muted' }, vs.length ? plural(vs.length, 'day') : ''))]; }));
  box.addEventListener('keydown', (e) => { const n = { ArrowUp: -7, ArrowDown: 7, ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!n) return; e.preventDefault(); const to = addDays(here, n); if (!buttons.has(to)) return; buttons.get(here).tabIndex = -1; here = to; buttons.get(to).tabIndex = 0; buttons.get(to).focus(); });
  return box;
}

const tile = (name, value, sub) => h('div', { class: 'stat-tile lg-inset' }, h('div', { class: 'label' }, name), value === null ? null : h('div', { class: 'figure' }, value), h('div', { class: 'small muted' }, sub));

function summary(d) {
  const list = Object.entries(d.days).map(([date, x]) => ({ date, ...x })); const of = (k) => list.map((x) => x[k]).filter((v) => v != null);
  const best = list.reduce((a, b) => (b.done > (a?.done || 0) ? b : a), null); const plans = list.reduce((a, x) => [a[0] + (x.plans?.[0] || 0), a[1] + (x.plans?.[1] || 0)], [0, 0]);
  return h('div', { class: 'stat-tiles' }, tile('Things done', String(of('done').reduce((a, b) => a + b, 0)), `on ${plural(list.filter((x) => x.done).length, 'day')}`), tile('Plans kept', plans[1] ? `${Math.round((plans[0] / plans[1]) * 100)} %` : null, plans[1] ? `${plans[0]} of ${plans[1]}` : 'none planned'),
    tile('Habits', of('habits').length ? `${Math.round(mean(of('habits')) * 100)} %` : null, of('habits').length ? 'of what was due' : 'none due yet'), tile('Rested', of('sleep_q').length ? `${of('sleep_q').filter((v) => v > 2).length} d` : null, of('sleep_q').length ? `of ${plural(of('sleep_q').length, 'day')}` : 'not noted'),
    tile('Mood', of('mood').length ? mean(of('mood')).toFixed(1) : null, of('mood').length ? 'of 5' : 'not noted'), tile('Best day', best ? nice(best.date).replace(/^\w+, /, '') : null, best ? `${best.done} done` : 'still to come'));
}

const fewDone = (d) => 7 - Object.values(d.year).filter((x) => x.done).length;
function byWeekday(d) {
  if (fewDone(d) > 0) return nothing(`Your best weekday shows here after 7 days with something done. ${plural(fewDone(d), 'day')} to go.`, null, 'bars');
  const rows = NAMES.map((n, i) => { const xs = Object.entries(d.year).filter(([date]) => (weekday(date) + 6) % 7 === i).map(([, x]) => x.done || 0); return { n, count: xs.length, avg: mean(xs) || 0 }; });
  const top = Math.max(1, ...rows.map((r) => r.avg));
  return rows.map((r) => h('div', { class: 'bucket' }, h('div', { class: 'row' }, h('span', { class: 'grow small' }, r.n), h('span', { class: 'figure' }, r.count ? r.avg.toFixed(1) : ''), h('span', { class: 'label' }, `${r.count} d`)), h('div', { class: 'meter' }, h('div', { style: { width: `${(r.avg / top) * 100}%` } }))));
}

/** The day you tapped, with everything on it. What's still open can be ticked here. */
function dayCard(d) {
  const x = d.pickDay; if (!x) return null; const past = x.date < d.today; const all = [...x.events.map((e) => ({ title: e.title, time: e.allDay ? '' : e.time, event: true })), ...x.plans.map((p) => ({ ...p, plan: true, done: Boolean(p.doneAt) }))].sort((a, b) => String(a.time || '~').localeCompare(String(b.time || '~'))); const n = d.days[x.date] || {};
  const words = [n.mood && FEEL[n.mood - 1][1], n.sleep_q && RESTED[n.sleep_q - 1][1].toLowerCase(), d.habit[x.date] && plural(d.habit[x.date], 'habit')].filter(Boolean).join(', ');
  return h('div', { class: 'cal-pick' }, h('div', { class: 'cal-pick-head' }, h('b', { class: 'figure' }, String(Number(x.date.slice(8)))), h('div', { class: 'grow' }, h('b', {}, new Date(`${x.date}T12:00`).toLocaleDateString('en', { weekday: 'long' })), h('div', { class: 'small muted' }, words || (past ? 'nothing noted about you' : x.date === d.today ? 'today' : plural(Math.round((Date.parse(x.date) - Date.parse(d.today)) / 864e5), 'day') + ' to go'))), n.mood ? h('span', { class: `glance-face m${n.mood}` }, face(n.mood - 1)) : null),
    x.dates.map((y) => h('div', { class: 'item' }, icon(kindIcon(y.kind)), h('span', { class: 'name' }, y.title))),
    all.length ? h('div', { class: 'items scroll' }, all.map((p) => h('div', { class: `item ${p.done ? 'done' : ''}` }, p.plan && x.date <= d.today ? checkCircle(`${p.title}, done`, p.done, act((on) => life.donePlan(p.id, x.date, on))) : h('i', { class: 'cal-bullet' }), h('span', { class: 'name' }, p.title), h('span', { class: 'label' }, p.time || '')))) : nothing(past ? 'Nothing was planned.' : 'Free so far.', null, 'calendar'),
    x.line ? h('p', { class: 'small cal-line' }, `“${x.line}”`) : null, h('div', { class: 'row cal-pick-foot' }, h('a', { class: 'btn small', href: `#/life/plan?view=day&day=${x.date}` }, 'Open the day'), past || x.date === d.today ? pill(past ? 'How it went' : 'Fill it in', act(() => showDay(x.date))) : null));
}

const CARDS = {
  day: { name: 'The day', w: 5, h: 13, min: 8, part: (d) => [d.pickDay, d.days[d.pick], d.habit[d.pick]], draw: dayCard },
  month: { name: 'Coloured by', w: 14, h: 14, actions: (d) => d.show, part: (d) => [d.month, d.kind, d.days, d.ahead, d.some, d.habit, d.today, d.dates, d.events, d.pick], draw: (d) => grid(d, d.kind) },
  summary: { name: 'This month', w: 6, h: 6, part: (d) => [d.month, d.days], draw: summary },
  weekday: { name: 'By day of the week', w: 6, h: 8, part: (d) => d.year, draw: byWeekday },
  affects: { name: 'What affects what', w: 20, h: 8, part: (d) => d.year, draw: (d) => affects(d.year) },
};
const FIRST = [['month', 15, 27], ['day', 5, 13], ['summary', 5, 7], ['weekday', 5, 7]].map(([id, w, x]) => ({ id, w, h: x }));

export async function renderCalendar(view, params, tabs = null) {
  const d0 = new Date(); const now = `${d0.getFullYear()}-${String(d0.getMonth() + 1).padStart(2, '0')}`; const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(params?.get('m') || '') ? params.get('m') : now;
  let kind = 'all'; try { kind = VIEWS[localStorage.getItem('cal.kind')] ? localStorage.getItem('cal.kind') : kind; } catch { /* fine */ }
  const board = makeBoard({ id: 'life-calendar', cards: CARDS, first: FIRST }); let d = null; let gone = false; let pick = null;
  const go = (n) => () => { location.hash = `#/life/plan?view=month&m=${shift(month, n)}`; };
  const show = segmented({ label: 'Colour the days by', options: Object.entries(VIEWS).map(([id, V]) => [id, V.name]), value: kind, onChange: (v) => { kind = v; try { localStorage.setItem('cal.kind', v); } catch { /* fine */ } if (d) { d.kind = v; board.update(d); } } });
  view.append(h('div', { class: 'life calendar' }, pageHead(title(month), 'What was on, how it went, and what’s still to come.', tabs, iconButton('left', 'Previous month', go(-1)), month === now ? null : pill('This month', () => { location.hash = '#/life/plan?view=month'; }), iconButton('right', 'Next month', go(1)), pill('Dates and calendars', () => datesSheet(), { ic: 'flag' }), board.button), board.el));
  const draw = act(async () => { const next = await life.calendar(month); pick ||= next.today >= next.from && next.today <= next.to ? next.today : next.from; const pickDay = await life.dayPage(pick).catch(() => null); if (gone) return; d = { ...next, kind, show, pick, pickDay, choose }; board.update(d); });
  /** A day grows out of its square into the card beside it. */
  async function choose(date, from) { const a = from?.getBoundingClientRect(); const had = document.activeElement?.dataset.day === date; pick = date; const pickDay = await life.dayPage(date); if (gone) return; d = { ...d, pick, pickDay }; board.update(d); if (had) board.el.querySelector(`[data-day="${date}"]`)?.focus({ preventScroll: true }); grow(board.el.querySelector('[data-tile="day"] .cal-pick'), a); }
  await draw(); const day = params?.get('day'); if (/^\d{4}-\d\d-\d\d$/.test(day || '')) { history.replaceState(null, '', `#/life/plan?view=month&m=${month}`); act(() => showDay(day))(); } // from Search
  const off = window.api.onLifeChanged(draw);
  return () => { gone = true; off(); board.stop(); };
}
