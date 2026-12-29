// The smaller cards of 3.3: what's next, a countdown, a photo, a sentence of your own, and the end of a day.
import { h, plural } from '../ui/dom.js';
import { ring, iconButton, nothing, sheet } from '../ui/kit.js';
import { icon } from '../ui/icons.js';
import { act, nice, undoToast } from './forms.js';
import { chooseFile, picture, savePicture } from '../ui/pictures.js';
import { dateForm, inDays, kindIcon } from './dates.js';
import { rowsOf } from './day-list.js';
import { eveningCheck } from './evening.js';
import { minutesOf } from '../../shared/day-line.js';

const life = window.api.life; const hm = () => new Date().toTimeString().slice(0, 5);
const rows = (d) => rowsOf(d, d.pills || { today: [], open: [] }, () => {}, false);

/** The next things with a time, and how long until them. */
const upNext = (d) => { const now = hm(); return rows(d).filter((r) => r.time > now && !r.done).sort((a, b) => a.time.localeCompare(b.time)); };
const until = (time) => { const n = minutesOf(time) - minutesOf(hm()); return n < 60 ? `in ${n} min` : `in ${Math.floor(n / 60)} h${n % 60 ? ` ${n % 60}` : ''}`; };
export const soonCard = {
  icon: 'clock', part: (d) => [d.date, hm(), upNext(d).map((r) => [r.key, r.time, r.title])],
  draw(d, keep, size) {
    const [a, ...more] = upNext(d); if (!a) return nothing('Nothing more with a time today.', null, 'line');
    return h('div', { class: 'soon-card' }, h('div', { class: 'row side' }, h('div', { class: 'figure' }, a.time), h('div', { class: 'grow' }, h('b', {}, a.title), h('div', { class: 'label' }, until(a.time)))), size === 'S' ? null : h('div', { class: 'items scroll-in' }, more.slice(0, size === 'L' ? 8 : 3).map((r) => h('div', { class: 'item' }, h('span', { class: 'figure when' }, r.time), h('span', { class: 'name' }, r.title)))));
  },
};

const counted = (d) => d.dates.find((x) => x.id === d.own.countdown) || d.dates.find((x) => x.days >= 0) || null;
export const countdownCard = {
  icon: 'flag', part: (d) => [d.own.countdown, d.dates], actions: (d) => (d.dates.length ? [iconButton('sliders', 'Which date', () => sheet((close) => [h('h2', {}, 'Count down to'), h('div', { class: 'items scroll' }, d.dates.map((x) => h('div', { class: 'item' }, icon(kindIcon(x.kind)), h('button', { class: 'name', type: 'button', onclick: act(async () => { await life.ownCards({ countdown: x.id }); close(true); }) }, x.title, h('span', { class: 'label' }, inDays(x.days)))))),
    h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', style: { marginRight: 'auto' }, onclick: () => { close(); dateForm(); } }, 'New date'), h('button', { class: 'btn', type: 'button', onclick: act(async () => { await life.ownCards({ countdown: null }); close(true); }) }, 'Always the nearest'))], { label: 'Count down to' }))] : null),
  draw(d) {
    const x = counted(d); if (!x) return nothing('A trip, a birthday, a deadline: Forty counts the days.', h('button', { class: 'btn small', type: 'button', onclick: () => dateForm() }, 'Add a date'), 'ring');
    return h('div', { class: 'countdown' }, h('div', { class: 'figure', 'data-roll': '1' }, String(Math.max(0, x.days))), h('div', {}, h('div', { class: 'label' }, x.days === 1 ? 'day until' : x.days === 0 ? 'days: it’s today' : 'days until'), h('b', {}, x.title), h('div', { class: 'small muted' }, nice(x.next || x.date))));
  },
};

const pick = act(async () => { const f = await chooseFile(); if (f) await life.ownCards({ photo: await savePicture(f) }); });
export const photoCard = {
  icon: 'image', bare: false, part: (d) => d.own.photo, actions: (d) => (d.own.photo ? [iconButton('image', 'Another photo', pick), iconButton('close', 'Take the photo away', act(() => life.ownCards({ photo: null })))] : null),
  draw: (d) => (d.own.photo ? h('div', { class: 'photo-card' }, picture(d.own.photo, 'Your photo')) : nothing('One photo you like to see.', h('button', { class: 'btn small', type: 'button', onclick: pick }, 'Choose a photo'), 'heat')),
};

export const wordsCard = {
  icon: 'pin', part: (d) => d.own.words,
  draw: (d) => h('div', { class: 'words-card' }, h('textarea', { class: 'plain', maxlength: 280, placeholder: 'A sentence you want to read every day', 'aria-label': 'A sentence of your own', 'data-keep': 'own-words', onchange: act((e) => life.ownCards({ words: e.target.value })) }, d.own.words)),
};

// --- after the evening check the page closes the day
const back = new Set(); // days whose list you opened again
export const isClosed = (d) => Boolean(d.closed) && !back.has(d.date);
const again = (d, on, e) => { if (on) back.add(d.date); else back.delete(d.date); e.currentTarget.dispatchEvent(new Event('today:draw', { bubbles: true })); };
export const closeAgain = (d) => (d.closed && back.has(d.date) ? h('button', { class: 'btn small', type: 'button', onclick: (e) => again(d, false, e) }, 'Close the day') : null);

/** What the day was, and what comes first tomorrow. A dose without an answer is always the first thing here. */
export function closedDay(d, doses) {
  const open = rows(d).filter((r) => !r.done && !r.event && !r.med).length; const { plans, top } = d.tomorrow; const timed = plans.filter((p) => p.time).sort((a, b) => a.time.localeCompare(b.time))[0]; const first = timed || plans[0]; const matter = top.find((t) => t.text); const n = d.did.length;
  return h('div', { class: 'closed-day scroll-in' }, doses, h('div', { class: 'closed-top' }, ring(1, 'The day is closed', icon('check')), h('div', { class: 'grow' }, h('h3', {}, n ? `${plural(n, 'thing')} done today` : 'The day is closed'), h('p', { class: 'muted' }, n ? '' : 'Rest counts too. Tomorrow is new.', open ? `${plural(open, 'thing')} left as ${open === 1 ? 'it is' : 'they are'}.` : ''))),
    n ? h('div', { class: 'did-row' }, d.did.slice(0, 14).map((t) => h('span', {}, icon('check'), t)), n > 14 ? h('span', {}, `and ${n - 14} more`) : null) : null,
    h('div', { class: 'closed-next lg-inset' }, h('span', { class: 'figure' }, first?.time || icon('moon')), h('div', { class: 'grow' }, h('div', { class: 'label' }, 'First thing tomorrow'), h('b', {}, first?.title || matter?.text || 'Nothing planned. A free day.'))),
    h('div', { class: 'closed-line' }, h('input', { type: 'text', value: d.line, placeholder: 'One sentence worth remembering', 'aria-label': 'One line about today', maxlength: 400, 'data-keep': 'closed-line', onchange: act((e) => life.line(d.date, e.target.value)), onkeydown: (e) => { if (e.key === 'Enter') e.target.blur(); } }), d.yearAgo ? h('p', { class: 'small muted' }, h('b', {}, 'A year ago: '), d.yearAgo) : null),
    h('div', { class: 'row' }, h('button', { class: 'btn small', type: 'button', onclick: (e) => again(d, true, e) }, 'Show the list'), h('button', { class: 'btn small ghost', type: 'button', onclick: act(() => eveningCheck()) }, 'Change the evening check')));
}
