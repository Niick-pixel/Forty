// Beside a day's hours: how much of it is free and where, the day's note, and what else belongs to it.
import { h, fill, plural } from '../ui/dom.js';
import { checkCircle, pill, nothing } from '../ui/kit.js';
import { act, howLong, nice } from './forms.js';
import { habitControl, habitPic } from './habit-parts.js';
import { showDay } from './day.js';
import { gaps } from '../../shared/plan-for-me.js';

const life = window.api.life; const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)); const hm = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

/** Free stretches between getting up and going to bed. Only from now on, if it's today. */
export function freeTime(d, now = new Date()) {
  const a = toMin(d.me.wake); let b = toMin(d.me.bed); if (b <= a) b = 1440; const from = d.date === d.today ? Math.min(b, Math.max(a, now.getHours() * 60 + now.getMinutes())) : a;
  const busy = [...d.plans.filter((p) => p.time && !p.doneAt).map((p) => [toMin(p.time), toMin(p.time) + (p.durationMin || 30)]), ...d.events.filter((e) => !e.allDay && e.busy).map((e) => [toMin(e.time), toMin(e.time) + e.durationMin])];
  return { a, b, from, busy, free: from < b ? gaps(busy, from, b).filter(([x, y]) => y - x >= 15) : [] };
}

export function daySide() {
  const map = h('section', { class: 'lg-card', 'aria-label': 'Free time' }); const note = h('section', { class: 'lg-card day-note', 'aria-label': 'Note for the day' }); const also = h('section', { class: 'lg-card day-also', 'aria-label': 'Also on this day' }); const el = h('div', { class: 'day-aside' }, map, note, also);
  let gone = false; let turn = 0; let sig = '';
  async function draw(date) {
    const mine = ++turn; const d = await life.dayPage(date).catch(() => null); if (!d || gone || mine !== turn) return; const minute = Math.floor(Date.now() / 300000); const s = JSON.stringify([d, d.date === d.today ? minute : 0]); if (s === sig) return; const label = el.contains(document.activeElement) ? document.activeElement.getAttribute('aria-label') : null; sig = s;
    const f = freeTime(d); const total = f.free.reduce((x, [a, b]) => x + b - a, 0); const span = f.b - f.a; const pos = (m) => `${((m - f.a) / span) * 100}%`; const past = d.date < d.today;
    fill(map, h('header', { class: 'row' }, h('h2', { class: 'grow' }, past ? 'How it went' : 'Free time'), h('span', { class: 'figure' }, past ? String(d.day?.plans.filter((p) => p.doneAt).length || 0) : howLong(Math.round(total / 5) * 5))),
      past ? [h('p', { class: 'small muted' }, `${plural(d.day?.plans.filter((p) => p.doneAt).length || 0, 'plan')} done, ${plural(d.day?.habits.length || 0, 'habit')}.${d.line ? ` “${d.line}”` : ''}`), pill('Look at it, or fill it in', act(() => showDay(d.date)))]
        : [h('div', { class: 'free-map', role: 'img', 'aria-label': f.free.length ? `Free: ${f.free.map(([a, b]) => `${hm(a)} to ${hm(b)}`).join(', ')}` : 'Nothing free' }, f.free.map(([a, b]) => h('i', { style: { left: pos(a), width: `${((b - a) / span) * 100}%` } })), f.from > f.a ? h('b', { style: { left: pos(f.from) } }) : null), h('div', { class: 'row free-ends' }, h('span', { class: 'label' }, d.me.wake), h('span', { class: 'label' }, d.me.bed)),
          f.free.length ? h('p', { class: 'small muted' }, `Longest: ${[...f.free].sort((x, y) => y[1] - y[0] - x[1] + x[0]).slice(0, 1).map(([a, b]) => `${hm(a)} to ${hm(b)}, ${howLong(b - a)}`)}.`) : h('p', { class: 'small muted' }, d.date === d.today ? 'The rest of today is taken.' : 'No gap of 15 minutes or more.')]);
    const open = act(async () => { const x = new Date(`${d.date}T12:00`); const id = await life.dailyNote(d.date, x.toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long' })); location.hash = `#/life/notes?id=${id}`; });
    fill(note, h('header', { class: 'row' }, h('h2', { class: 'grow' }, 'Note for the day'), pill(d.note ? 'Open' : 'Write', open)), d.note?.preview ? h('p', {}, d.note.preview) : h('p', { class: 'small muted' }, 'What to bring, what was said, what you want to remember.'));
    const extra = [...d.dates.map((x) => h('div', { class: 'item' }, h('span', { class: 'name' }, x.title), h('span', { class: 'label' }, 'date'))), ...d.events.filter((e) => e.allDay).map((e) => h('div', { class: 'item' }, h('span', { class: 'name' }, e.title), h('span', { class: 'label' }, 'all day'))),
      ...d.sent.map((x) => h('div', { class: `item ${x.done_at ? 'done' : ''}` }, checkCircle(`${x.text}, done`, Boolean(x.done_at), act((on) => life.editItem(x.id, { done: on }))), h('span', { class: 'name' }, x.text))),
      ...d.habits.map((x) => h('div', { class: `item ${x.done ? 'done' : ''}` }, habitPic(x), h('span', { class: 'name' }, x.name), d.date <= d.today ? habitControl(x, d.date, { short: true }) : null))];
    fill(also, h('h2', {}, d.off ? 'A day off' : 'Also on this day'), h('div', { class: 'items' }, extra.length ? extra : nothing(`Nothing else on ${nice(d.date)}.`, null, 'list')));
    if (label) [...el.querySelectorAll('[aria-label]')].find((x) => x.getAttribute('aria-label') === label)?.focus({ preventScroll: true });
  }
  return { el, draw, stop: () => { gone = true; } };
}
