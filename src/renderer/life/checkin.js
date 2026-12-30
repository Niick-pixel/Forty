// The daily check-in: one window over whatever page you're on. How you slept, how you feel, what the day had
// in it, and what else you want to do. All taps, and every tap about you is saved at once.
import { h, fill, toast, plural } from '../ui/dom.js';
import { choices, sheet, iconButton } from '../ui/kit.js';
import { act, nice } from './forms.js';
import { SLEPT, feelRows } from './feel.js';
import { tagRow } from './measure.js';
import { dateFacts } from '../../shared/date-facts.js';

const life = window.api.life;
const MOST = 8; // with "Something else…" three full rows of three
let draft = null; // what you picked but didn't add yet stays while the app is open
let open = null;

/** Something that isn't among the first ones: the rest of the menu, or your own words. Returns its id. */
function other(d, shown) {
  const line = h('input', { type: 'text', class: 'big-line', placeholder: 'Water the plants', 'aria-label': 'What is it?', maxlength: 60 }); const msg = h('p', { class: 'g-msg bad', role: 'alert', hidden: true });
  return sheet((close) => {
    const list = h('div', { class: 'scroll' }); const rest = () => d.menu.filter((x) => !shown.includes(x.id)); const mine = () => d.menu.filter((x) => x.own);
    const draw = () => fill(list, rest().length ? choices({ label: 'More to pick', cols: 3, clear: true, options: rest().map((x) => [x.id, x.name]), onChange: (_, id) => close(id) }) : null,
      mine().length ? h('details', {}, h('summary', {}, 'Take one of yours away'), h('div', { class: 'items' }, mine().map((x) => h('div', { class: 'item' }, h('span', { class: 'name' }, x.name), iconButton('close', `Take ${x.name} away`, act(async () => { await life.removeActivity(x.id); Object.assign(d, await life.morning()); draw(); }), { class: 'icon-btn mini' }))))) : null);
    draw();
    return h('form', { class: 'todo-form', onsubmit: async (e) => { e.preventDefault(); try { const id = await life.addActivity({ name: line.value, part: 'any', min: 30 }); Object.assign(d, await life.morning()); close(id); } catch (err) { msg.textContent = err.message.replace(/^.*?Error: /, ''); msg.hidden = false; } } },
      h('h2', {}, 'Something else'), list, h('p', { class: 'muted small' }, 'Or write your own. It stays in the menu for the next days.'), line, msg, h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'), h('button', { class: 'btn primary', type: 'submit' }, 'Add')));
  }, { label: 'Something else' });
}

/** Opens it, once. */
export function openCheckin() { open ||= show().finally(() => { open = null; }); return open; }

async function show() {
  const d = await life.morning(); if (draft?.date !== d.date) draft = { date: d.date, picks: new Set(), left: new Set() };
  const { picks, left } = draft; const f = dateFacts(new Date()); const due = await life.morningDue().catch(() => false);
  const q = (text, box) => h('div', { class: 'q' }, h('div', { class: 'q-name' }, text), box);
  const done = h('button', { class: 'btn primary', type: 'submit', autofocus: true }); const say = () => { const n = picks.size + left.size; done.textContent = n ? `Add ${plural(n, 'thing')} to today` : 'Done'; }; say();

  const first = () => { const xs = d.menu.slice(0, MOST); for (const x of d.menu.filter((m) => picks.has(m.id))) if (!xs.some((y) => y.id === x.id)) xs.splice(Math.max(0, xs.findLastIndex((y) => !picks.has(y.id))), 1, x); return xs; };
  const MORE = 'more'; const menu = () => [...first().map((x) => [x.id, x.name]), [MORE, 'Something else…']];
  const today = choices({ label: 'Anything else today?', many: true, cols: 3, value: picks, options: menu(), onChange: async (_, hit) => { if (hit === MORE) { picks.delete(MORE); today.fill(menu()); const id = await other(d, first().map((x) => x.id)); if (id) { picks.add(id); today.fill(menu()); } } say(); } });

  let shut = null; const away = () => shut?.(); addEventListener('hashchange', away, { once: true }); // it belongs to Today: another page doesn't open under it
  const ok = await sheet((close) => (shut = close) && h('form', { onsubmit: act(async (e) => {
    e.preventDefault(); const chosen = d.menu.filter((x) => picks.has(x.id)).map((x) => ({ ...x, part: 'any' })); // no hour: it's a list, not a timetable
    const r = await life.startDay({ picks: chosen, left: [...left], top: d.top.map((t) => t.text) }); draft = null; close(true);
    toast(r.made ? `${plural(r.made, 'thing')} on today’s list.` : 'Noted. Have a good day.', 3500);
  }) },
  h('header', { class: 'checkin-head' }, h('h2', {}, `${f.hello.replace(/[.?]$/, '')}${d.me.name ? `, ${d.me.name}` : ''}${f.hello.slice(-1)}`), h('p', { class: 'muted' }, `${f.weekday}, ${f.day} ${f.month}. Tap what fits and leave out the rest.`)),
  h('div', { class: 'checkin-two' },
    h('div', {}, feelRows(d), q('How well did you sleep?', choices({ label: 'How well did you sleep?', clear: true, value: d.sleepWell, options: SLEPT, onChange: act((v) => life.metric(d.date, 'sleep_q', v)) }))),
    h('div', {}, q('What’s part of today?', tagRow(d.date, d.tagWords, d.tags, { most: 8 })),
      d.left.length ? q('Still open from before. Which ones today?', choices({ label: 'Still open from before', many: true, cols: 2, value: left, options: d.left.slice(0, 4).map((p) => [p.id, `${p.title} (${nice(p.on)})`]), onChange: say })) : null,
      q('Anything else today?', today))),
  h('div', { class: 'actions' }, due ? h('button', { class: 'btn', type: 'button', style: { marginRight: 'auto' }, onclick: act(async () => { await life.skipMorning(); draft = null; close(); }) }, 'Not today') : null, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Later'), done)), { cls: 'wide checkin', label: 'Check-in' });
  removeEventListener('hashchange', away); return ok;
}
