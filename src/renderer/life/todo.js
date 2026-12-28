// To-do: one list, by when. Today, this week, later, someday, and what comes back every day.
import { h, fill, toast } from '../ui/dom.js';
import { checkCircle } from '../ui/kit.js';
import { pageHead } from '../ui/board.js';
import { act, nice, habitForm, reason, undoToast } from './forms.js';
import { todoSheet, editTodo } from './todo-form.js';
import { describeRule, addDays } from '../../shared/recurrence.js';

const life = window.api.life;

export function renderTodo(view) {
  let gone = false; let turn = 0; const cols = h('div', { class: 'todo-cols' });
  view.append(h('div', { class: 'life fills todo' }, pageHead('To-do', 'Tick it, or tap its name to change it.'), cols));
  const line = (key, name, says, done, set, open) => h('div', { class: `item check-row ${done ? 'done' : ''}`, 'data-row': key }, checkCircle(`${name}, done`, done, act(set)), h('button', { class: 'name', type: 'button', onclick: act(open) }, name), says ? h('span', { class: 'says' }, says) : null);
  const when = (d, x) => [x.on === d.date ? null : x.on === addDays(d.date, 1) ? 'Tomorrow' : nice(x.on), x.time, x.repeats ? 'repeats' : null].filter(Boolean).join(', ');
  const plan = (d) => (x) => line(`plan:${x.id}:${x.date}`, x.title, when(d, x), Boolean(x.doneAt), (on) => life.donePlan(x.id, x.date, on), () => editTodo('plan', x));
  const item = (says = '') => (x) => line(`item:${x.id}`, x.text, says, Boolean(x.done_at), (on) => life.editItem(x.id, { done: on }), () => editTodo('item', x));

  async function draw() {
    const mine = ++turn; let d; try { d = await life.todo(); } catch (err) { if (!gone) fill(cols, h('p', { class: 'g-msg bad' }, reason(err))); return; } if (gone || mine !== turn) return;
    const focus = cols.contains(document.activeElement) && document.activeElement.closest('[data-row]')?.dataset.row; const tag = document.activeElement?.tagName; const tops = [...cols.querySelectorAll('.items')].map((x) => x.scrollTop);
    const old = (x) => line(`left:${x.id}`, x.title, `from ${nice(x.on)}`, false, async (on) => { if (!on) return; await life.donePlan(x.id, x.date, true); undoToast('Done.', () => life.donePlan(x.id, x.date, false)); }, () => editTodo('plan', x));
    const card = (name, rows, none, add) => h('section', { class: 'lg-card todo-card', 'aria-label': name }, h('header', { class: 'row' }, h('h2', { class: 'grow' }, name), h('button', { class: 'btn small', type: 'button', 'aria-label': `Add to ${name}`, onclick: act(add) }, 'Add')), h('div', { class: 'items' }, rows.length ? rows : h('p', { class: 'muted small' }, none)));
    fill(cols,
      card('Today', [...d.left.map(old), ...d.today.map(plan(d)), ...d.sent.map(item())], 'Nothing for today.', () => todoSheet({ date: d.date })),
      card(d.nextWeek ? 'Next week' : 'This week', [...d.week.map(plan(d)), ...d.sentWeek.map(item(d.nextWeek ? 'any day' : 'by Sunday'))], 'Nothing planned.', () => todoSheet({ week: true })),
      card('Later', d.later.map(plan(d)), 'Nothing further away.', () => todoSheet({ date: addDays(d.weekEnd, 1) })),
      card('Someday', d.someday.map(item()), 'Things without a day go here.', () => todoSheet({ someday: true })),
      card('Every day', d.habits.map((x) => line(`habit:${x.id}`, x.name, x.rule.freq === 'daily' && x.rule.every === 1 ? x.remindAt || '' : [describeRule(x.rule, d.date), x.remindAt].filter(Boolean).join(', '), Boolean(x.done), async (on) => { await life.habit(x.id, d.date, on); if (on && !x.due) toast('It wasn’t due today. It counts anyway.'); }, () => habitForm(x, d.date))), 'Things you check daily, like stretching.', () => todoSheet({ again: 'daily' })));
    [...cols.querySelectorAll('.items')].forEach((x, i) => { x.scrollTop = tops[i] || 0; });
    if (focus) cols.querySelector(`[data-row="${CSS.escape(focus)}"] ${tag === 'INPUT' ? 'input' : 'button'}`)?.focus({ preventScroll: true });
  }
  draw(); const off = window.api.onLifeChanged(draw); const timer = setInterval(draw, 60000);
  return () => { gone = true; off(); clearInterval(timer); };
}
