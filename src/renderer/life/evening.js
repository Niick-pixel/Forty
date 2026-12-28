// The evening check: for each thing that's left, one tap. Habits you did but didn't tick are one box.
import { h, toast } from '../ui/dom.js';
import { sheet, choices } from '../ui/kit.js';
import { act, nice, undoToast } from './forms.js';
import { addDays } from '../../shared/recurrence.js';

const life = window.api.life;

export async function eveningCheck() {
  const { date, to, late, plans, sent, habits } = await life.closePage(); // what's true now, not when the page was drawn
  const things = [...plans.map((p) => ({ kind: 'plans', id: p.id, date: p.date, name: p.title, repeats: p.repeats })), ...sent.map((x) => ({ kind: 'sent', id: x.id, name: x.text }))].map((x) => ({ ...x, what: x.repeats ? 'drop' : 'tomorrow', to: addDays(to, 1) }));
  const did = new Set();
  return sheet((close) => {
    const row = (x) => {
      const day = h('input', { type: 'date', value: x.to, min: to, 'aria-label': `Which day: ${x.name}`, hidden: true, onchange: (e) => { x.to = e.target.value || x.to; } });
      return h('div', { class: 'eve' }, h('div', { class: 'q-name' }, x.name), h('div', { class: 'q-with' }, choices({ label: x.name, cols: 4, options: [['done', 'Done'], ['tomorrow', late ? 'Today' : 'Tomorrow'], ['day', 'Another day'], ['drop', x.repeats ? 'Skip it' : 'Drop it']], value: x.what, onChange: (v) => { x.what = v; day.hidden = v !== 'day'; } }), day));
    };
    const save = act(async (e) => {
      e.preventDefault(); const pick = (kind) => things.filter((x) => x.kind === kind).map(({ id, date: d, what, to: t }) => ({ id, date: d, what, to: t }));
      const { undo, items } = await life.evening({ plans: pick('plans'), sent: pick('sent'), habits: [...did], date }); close(true);
      const gone = things.filter((x) => x.what === 'drop' && !x.repeats).length;
      if (gone) undoToast(`${late ? 'Your day' : 'Tomorrow'} is ready. ${gone === 1 ? 'One thing' : `${gone} things`} dropped.`, async () => { for (const n of [...undo].reverse()) await life.undo(n); for (const r of items) await life.restoreItem(r); });
      else toast(late ? 'All set for today.' : 'Tomorrow is ready. Good night.', 4000);
    });
    return h('form', { class: 'evening', onsubmit: save }, h('h2', {}, 'Evening check'),
      h('p', { class: 'muted' }, things.length ? `Still open ${late ? `from ${nice(date)}` : 'today'}. One tap for each, or leave it as it is.` : 'Nothing is left. Well done.'),
      things.length || habits.length ? h('div', { class: 'scroll' }, things.map(row), habits.length ? h('div', { class: 'eve' }, h('div', { class: 'q-name' }, late ? 'Did you do these yesterday?' : 'Did you do these today?'), choices({ label: 'Habits you did', many: true, value: did, cols: Math.min(4, habits.length), options: habits.map((x) => [x.id, x.name]) })) : null) : null,
      h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Later'), h('button', { class: 'btn primary', type: 'submit', autofocus: true }, 'Done')));
  }, { cls: 'wide', label: 'Evening check' });
}
