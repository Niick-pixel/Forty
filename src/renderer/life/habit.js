// One habit: how it's really going, and a smaller version for the days that are hard.
import { h, fill, plural } from '../ui/dom.js';
import { pill, nothing, sheet, ring } from '../ui/kit.js';
import { barsChart } from '../ui/charts.js';
import { icon } from '../ui/icons.js';
import { pageHead } from '../ui/board.js';
import { daysOff } from './off.js';
import { act, habitForm, nice, reason } from './forms.js';
import { addDays, weekStart, describeRule } from '../../shared/recurrence.js';
import { ENOUGH } from '../../shared/habit-stats.js';
import { habitControl, amountSay, own } from './habit-parts.js';
import { dayBars } from './thing.js';
import { milestone, nextMark } from '../../shared/milestones.js';

const life = window.api.life;
/** A number for any day. */
function fixValue(d, x) {
  const input = h('input', { type: 'number', min: 0, step: 'any', value: x.value ?? '', autofocus: true, 'aria-label': d.name, style: { width: '130px', fontSize: '24px' } });
  return sheet((close) => h('form', { onsubmit: act(async (e) => { e.preventDefault(); await life.habitValue(d.id, x.date, input.value === '' ? null : Number(input.value)); close(true); }) }, h('h2', {}, `${d.name}, ${nice(x.date)}`), h('div', { class: 'row' }, input, d.unit || ''), h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'), h('button', { class: 'btn primary', type: 'submit' }, 'Save'))), { label: d.name });
}
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const pct = (x) => `${Math.round(x * 100)} %`;
const card = (name, body, cls = '') => h('section', { class: `lg-card ${cls}`.trim() }, h('h2', {}, name), body);

export async function renderHabit(view, params) {
  const id = params.id; const page = h('div', { class: 'life habit-page fills' }); view.append(page); let gone = false; let sig = ''; const read = h('p', { class: 'small muted', role: 'status', style: { margin: '8px 0 0' } }, 'Click a day to change it.');
  function paint(d) {
    page.className = `life habit-page fills ${own(d)}`;
    const s = d.stats; const few = s.due < ENOUGH; const toGo = plural(ENOUGH - s.due, 'day'); const times = d.rule.freq === 'times'; const done = new Set(d.days); const small = new Set(d.smallDays); const off = new Set(d.offDays);
    const set = (on, less) => act(() => life.habit(id, d.today, on, less ? 'small' : undefined));
    const year = innerWidth > 1500 && innerHeight > 860; const weeks = year ? 53 : 26; const start = addDays(weekStart(d.today), -7 * (weeks - 1)); const cells = Array.from({ length: weeks * 7 }, (_, i) => addDays(start, i)); const months = cells.filter((x, i) => i % 7 === 0).map((x, i, all) => (i && x.slice(0, 7) !== all[i - 1].slice(0, 7) ? new Date(`${x}T12:00`).toLocaleDateString('en', { month: 'short' }) : ''));
    const n = (name, value, sub, pic) => h('div', { class: 'lg-card hb-num' }, pic, h('div', {}, h('h2', {}, name), h('div', { class: 'figure' }, value), h('p', { class: 'small muted' }, sub))); const pic = (ic) => h('span', { class: 'num-pic' }, icon(ic));
    const amount = d.kind === 'tick' ? null : card(d.kind === 'limit' ? 'How much, 30 days' : 'How many, 30 days', [h('div', { class: 'chart-room', style: { display: 'flex' } }, dayBars(Array.from({ length: 30 }, (_, i) => { const date = addDays(d.today, i - 29); return { date, value: d.values.find((x) => x.date === date)?.value ?? null }; }), { name: d.name, goal: d.target, good: (v) => (d.kind === 'limit' ? v <= d.target : v >= d.target) }, (x) => fixValue(d, x), (x) => { read.textContent = x ? `${nice(x.date)}: ${x.value === null ? 'nothing noted' : amountSay({ ...d, value: x.value })}` : 'Click a day to change it.'; })), read]);
    const hard = d.archived ? null : card('For the hard days', d.small ? [h('p', { class: 'hard-say' }, icon('heart'), h('b', {}, d.small)), h('div', { class: 'row' }, small.has(d.today) ? h('span', { class: 'label' }, 'Done today. It keeps your run going.') : d.done ? h('span', { class: 'small muted' }, 'You did the whole thing today.') : pill('Did the smaller version', set(true, true)), pill('Change it', () => habitForm({ ...d }, d.today), { cls: 'ghost' }))]
      : nothing('What’s the least that still counts? One page, two minutes, the shoes on. It keeps your run going.', h('button', { class: 'btn small', type: 'button', onclick: () => habitForm({ ...d, askSmall: true }, d.today) }, 'Set a smaller version'), 'heat'));
    const byMonth = Array.from({ length: 12 }, (_, i) => { const q = new Date(`${d.today}T12:00`); q.setDate(1); q.setMonth(q.getMonth() - 11 + i); const key = q.toLocaleDateString('en-CA').slice(0, 7); return { label: q.toLocaleDateString('en', { month: 'long', year: 'numeric' }), short: q.toLocaleDateString('en', { month: 'narrow' }), value: d.days.filter((x) => x.startsWith(key)).length }; });
    const next = d.run.unit === 'day' && d.run.n ? nextMark(d.run.n) : null;
    fill(page, h('a', { class: 'back small', href: '#/life/habits' }, '← Habits'),
      pageHead(d.name, `${describeRule(d.rule, d.start)}, since ${nice(d.start)}.${d.archived ? ' Removed; its history is kept.' : ''}`, d.archived ? null : [d.kind === 'tick' ? pill(d.done ? 'Not done today' : 'Done today', set(!d.done, false)) : habitControl(d, d.today), pill('Days off', act(() => daysOff(d.today))), pill('Change', () => habitForm({ ...d }, d.today))]),
      h('div', { class: 'habit-nums' }, n('Now', s.total ? plural(d.run.n, d.run.unit) : '–', !s.total ? 'not done yet' : next ? milestone(d.run) || `in a row, ${next - d.run.n} to ${next}` : 'in a row', next ? ring(d.run.n / next, `${d.run.n} of ${next}`) : pic('flame')), n('Best', s.best ? plural(s.best, s.unit) : '–', s.best ? 'in a row' : 'still to come', pic('trophy')), n('Last 30 days', s.month === null ? '–' : pct(s.month), s.month === null ? 'nothing due yet' : 'of what was due', s.month === null ? pic('calendar') : ring(s.month, 'Last 30 days')), n('In all', String(s.total), s.small ? `times, ${s.small} of them the smaller version` : s.total === 1 ? 'time' : 'times', pic('check')),
        times ? null : n('Usual gap', few || s.gap === null ? '–' : plural(s.gap, 'miss', 'misses'), few ? `shows here in ${toGo}` : s.gap === null ? (s.longest ? `one so far: ${plural(s.longest, 'miss', 'misses')}` : 'none yet') : `in a row; the longest was ${s.longest}`, pic('pause')), times ? null : n('Best day', few || s.bestDay === null ? '–' : WEEKDAYS[s.bestDay].slice(0, 3), few ? `shows here in ${toGo}` : s.bestDay === null ? 'every day is about the same' : s.worstDay === null ? '' : `hardest on ${WEEKDAYS[s.worstDay]}s`, pic('sun'))),
      h('div', { class: 'habit-grid' }, card(year ? 'The last year' : 'The last half year', [h('div', { class: 'year-names', 'aria-hidden': 'true', style: { '--weeks': weeks } }, months.map((m) => h('span', {}, m))), h('div', { class: 'heat year-heat', style: { '--weeks': weeks }, role: 'img', 'aria-label': `${d.days.filter((x) => x >= start).length} times in the last ${weeks} weeks` }, cells.map((x) => h('i', { class: `${done.has(x) ? (small.has(x) ? 'l2' : 'l4') : off.has(x) ? 'l0 off' : 'l0'} ${x > d.today ? 'ahead' : ''} ${x < d.start && !done.has(x) ? 'before' : ''} ${x === d.today ? 'today' : ''}`, title: `${nice(x)}: ${x > d.today ? 'still to come' : done.has(x) ? (small.has(x) ? 'the smaller version' : 'done') : off.has(x) ? 'day off' : 'not done'}` }))),
        d.smallDays.length || d.offDays.length ? h('p', { class: 'small muted', style: { margin: '10px 0 0' } }, [d.smallDays.length ? 'Paler: the smaller version.' : '', d.offDays.length ? 'Dashed: days off, they don’t count against you.' : ''].filter(Boolean).join(' ')) : null], 'wide'),
        card('By day of the week', times ? h('p', { class: 'muted small' }, 'You do this on any day, so no day is better or worse.') : few ? nothing(`Shows here after ${plural(ENOUGH, 'day')} it was due. ${toGo} to go.`, null, 'bars') : h('div', { class: 'word-bars days' }, s.by.toSorted((a, b) => (a.day || 7) - (b.day || 7)).filter((x) => x.due).map((x) => h('div', {}, h('b', {}, WEEKDAYS[x.day]), h('i', { style: { width: `${(x.did / x.due) * 100}%` } }), h('span', { class: 'label', title: `${x.did} of ${x.due}` }, pct(x.did / x.due)))))),
        amount || card('Month by month', h('div', { class: 'chart-room' }, barsChart(byMonth, { format: (v) => String(v), name: 'Times', ariaLabel: 'How often, by month' }))), hard));
  }
  async function draw() {
    let d; try { d = await life.habitPage(id); } catch (err) { if (!gone) fill(page, h('section', { class: 'lg-card' }, nothing(reason(err), h('a', { class: 'btn', href: '#/life/today' }, 'Back to Home')))); return; }
    if (gone) return; const now = JSON.stringify(d); if (now === sig) return; sig = now;
    const label = page.contains(document.activeElement) ? document.activeElement.textContent : null; paint(d); if (label) [...page.querySelectorAll('button')].find((b) => b.textContent === label)?.focus({ preventScroll: true });
  }
  await draw(); const off = window.api.onLifeChanged(() => draw().catch(() => {}));
  return () => { gone = true; off(); };
}
