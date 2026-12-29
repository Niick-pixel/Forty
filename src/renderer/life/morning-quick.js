// The quick morning check-in, for a rushed one: four questions, all taps. "Start my day" puts what you picked on today's list.
import { h, fill, toast, plural } from '../ui/dom.js';
import { choices, sheet, iconButton } from '../ui/kit.js';
import { act, nice } from './forms.js';
import { SLEPT, FEEL } from './feel.js';
import { lifeStart } from '../state.js';
import { dateFacts } from '../../shared/date-facts.js';

const life = window.api.life;
const MOST = 9; // with "Something else…" two full rows of five
let draft = null; // what you picked but didn't start yet stays while the app is open

export async function renderQuick(view, swap) {
  let d = await life.morning(); if (draft?.date !== d.date) draft = { date: d.date, picks: new Set(), left: new Set() };
  const { picks, left } = draft; const count = h('span', { class: 'muted', role: 'status' });
  const say = () => { const n = picks.size + left.size; const has = [d.habits.length && 'habits', d.plans.length && 'plans'].filter(Boolean).join(' and '); count.textContent = `${n ? `${plural(n, 'thing')} picked.` : 'Pick what you like, or nothing.'}${has ? ` Your ${has} are already in.` : ''}`; };
  const metric = (kind) => act((v) => life.metric(d.date, kind, v));
  const q = (text, box) => h('div', { class: 'q' }, h('div', { class: 'q-name' }, text), box);

  const MORE = 'more'; const menu = () => { const first = d.menu.slice(0, MOST); for (const x of d.menu.filter((m) => picks.has(m.id))) if (!first.includes(x)) first.splice(first.findLastIndex((f) => !picks.has(f.id)), 1, x); return [...first.map((x) => [x.id, x.name]), [MORE, 'Something else…']]; };
  const today = choices({ label: 'What else today?', many: true, value: picks, options: menu(), onChange: (_, hit) => { if (hit === MORE) { picks.delete(MORE); today.fill(menu()); other(); } say(); } });
  async function other() {
    const line = h('input', { type: 'text', class: 'big-line', placeholder: 'Water the plants', 'aria-label': 'What is it?', maxlength: 60, autofocus: true }); const msg = h('p', { class: 'g-msg bad', role: 'alert', hidden: true }); const rest = () => d.menu.filter((x) => !menu().some(([id]) => id === x.id));
    await sheet((close) => {
      const take = (id) => { picks.add(id); close(true); today.fill(menu()); say(); }; const list = h('div', { class: 'scroll' });
      const draw = () => fill(list, rest().length ? choices({ label: 'More to pick', cols: 4, clear: true, options: rest().map((x) => [x.id, x.name]), onChange: (_, id) => take(id) }) : null, d.menu.some((x) => x.own) ? h('details', {}, h('summary', {}, 'Take one of yours away'), h('div', { class: 'items' }, d.menu.filter((x) => x.own).map((x) => h('div', { class: 'item' }, h('span', { class: 'name' }, x.name), iconButton('close', `Take ${x.name} away`, act(async () => { await life.removeActivity(x.id); picks.delete(x.id); d = await life.morning(); today.fill(menu()); draw(); say(); }), { class: 'icon-btn mini' }))))) : null);
      draw();
      return h('form', { class: 'todo-form', onsubmit: async (e) => { e.preventDefault(); try { const id = await life.addActivity({ name: line.value, part: 'any', min: 30 }); d = await life.morning(); take(id); } catch (err) { msg.textContent = err.message.replace(/^.*?Error: /, ''); msg.hidden = false; } } },
        h('h2', {}, 'Something else'), list, h('p', { class: 'muted small' }, 'Or write your own. It stays in the menu for the next mornings.'), line, msg, h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'), h('button', { class: 'btn primary', type: 'submit' }, 'Add')));
    }, { label: 'Something else' });
  }

  const start = act(async () => {
    const chosen = d.menu.filter((x) => picks.has(x.id)).map((x) => ({ ...x, part: 'any' })); // no hour: it's a list, not a timetable
    const r = await life.startDay({ picks: chosen, left: [...left], top: d.top.map((t) => t.text) }); draft = null;
    toast(r.made ? `${plural(r.made, 'thing')} on your list. Have a good day.` : 'Have a good day.', 4000); location.hash = '#/life/today';
  });
  const skip = act(async () => { await life.skipMorning(); draft = null; location.hash = lifeStart(); });
  const f = dateFacts(new Date()); say();
  view.append(h('div', { class: 'life fills morning' }, h('section', { class: 'lg-card morning-card', 'aria-label': 'Morning check-in' },
    h('div', { class: 'row morning-top' }, h('h1', { class: 'grow' }, `${f.hello.replace(/[.?]$/, '')}${d.me.name ? `, ${d.me.name}` : ''}${f.hello.slice(-1)}`), swap), h('p', { class: 'muted' }, 'A few taps, and your day is ready. Leave out whatever you like.'),
    h('div', { class: 'q-two' }, q('How did you sleep?', choices({ label: 'How did you sleep?', clear: true, value: d.sleepWell, options: SLEPT, onChange: metric('sleep_q') })), q('How do you feel?', choices({ label: 'How do you feel?', clear: true, value: d.mood, options: FEEL, onChange: metric('mood') }))),
    d.left.length ? q('Still open from before. Which ones today?', choices({ label: 'Still open from before', many: true, cols: 3, value: left, options: d.left.slice(0, 6).map((p) => [p.id, `${p.title} (${nice(p.on)})`]), onChange: say })) : null,
    q('What else today?', today),
    h('div', { class: 'actions' }, count, h('button', { class: 'btn', type: 'button', onclick: skip }, 'Skip today'), h('button', { class: 'btn primary', type: 'button', onclick: start }, 'Start my day')))));
  return undefined;
}
