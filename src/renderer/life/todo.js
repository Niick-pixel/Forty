// To-do, a part of Plan: everything open, by day, by list or by how long it takes. Drag between the columns, choose several
// with Shift, and see only what fits into the minutes you have. Everything can be taken back.
import { h, fill, toast, plural } from '../ui/dom.js';
import { checkCircle, nothing, segmented, pill, iconButton } from '../ui/kit.js';
import { icon } from '../ui/icons.js';
import { pageHead } from '../ui/board.js';
import { flip } from '../ui/deck.js';
import { listShelf } from './again.js';
import { act, nice, reason, undoToast, howLong } from './forms.js';
import { todoSheet, editTodo } from './todo-form.js';
import { dot, marks, moreOf, listOf, listForm, FIRST, LONG } from './todo-more.js';
import { addDays } from '../../shared/recurrence.js';

const life = window.api.life;
const kept = (k, d) => { try { return localStorage.getItem(`todo.${k}`) || d; } catch { return d; } }; const keep = (k, v) => { try { localStorage.setItem(`todo.${k}`, v); } catch { /* fine */ } };
const FIT = [[15, '15 min'], [30, '30 min'], [60, '1 hour']];

export function renderTodo(view, params, tabs) {
  let gone = false; let turn = 0; let d = null; let by = kept('by', 'day'); let fits = 0; let only = null; const chosen = new Map(); let last = null; let drag = null;
  const cols = h('div', { class: 'todo-cols' }); const filters = h('div', { class: 'row todo-filter' }); const bar = h('div', { class: 'todo-bar lg-card', role: 'toolbar', 'aria-label': 'What to do with the chosen ones', hidden: true });
  const sort = segmented({ label: 'Sort by', options: [['day', 'By day'], ['list', 'By list'], ['long', 'By length']], value: by, onChange: (v) => { by = v; keep('by', v); clear(); paint(); } });
  // sorting and filtering stay folded away until you want them
  let sorting = kept('sorting', '') === '1'; const sortBtn = h('button', { class: 'btn small', type: 'button', onclick: () => { sorting = !sorting; keep('sorting', sorting ? '1' : ''); if (!sorting) { fits = 0; only = null; } clear(); paint(); } }, icon('sliders'), 'Sort and filter');
  const shelf = h('section', { class: 'lists-shelf', 'aria-label': 'Lists you use again' }); let sig = ''; let fly = null;
  view.append(h('div', { class: 'life fills todo' }, pageHead('To-do', 'Tick it, tap its name to change it, or drag it to another column.', tabs, sortBtn, pill('New', () => todoSheet({}), { ic: 'plus' })), filters, cols, shelf, bar));

  // --- rows
  const ref = (r) => ({ kind: r.kind, id: r.id, ...(r.date && { date: r.date }) }); const keyOf = (r) => `${r.kind}:${r.id}${r.date ? `:${r.date}` : ''}`;
  const rowsOf = () => {
    const when = (x) => [x.on === d.date ? null : x.on === addDays(d.date, 1) ? 'Tomorrow' : nice(x.on), x.time, x.repeats ? 'repeats' : null].filter(Boolean).join(', ');
    const plan = (col, left) => (x) => ({ kind: 'plan', id: x.id, date: x.date, col, name: x.title, says: left ? `from ${nice(x.on)}` : when(x), done: Boolean(x.doneAt), minutes: x.durationMin, raw: x, m: moreOf(d, 'plan', x.id), stepDay: x.repeats ? x.date : null, left });
    const item = (col, says = '') => (x) => ({ kind: 'item', id: x.id, col, name: x.text, says, done: Boolean(x.done_at), minutes: null, raw: x, m: moreOf(d, 'item', x.id) });
    return [...d.left.map(plan('today', true)), ...d.today.map(plan('today')), ...d.sent.map(item('today')), ...d.week.map(plan('week')), ...d.sentWeek.map(item('week', d.nextWeek ? 'any day' : 'by Sunday')), ...d.later.map(plan('later')), ...d.someday.map(item('someday'))];
  };
  const longOf = (r) => r.minutes || r.m.minutes || null;
  const show = (r) => (!only || r.m.list === only) && (!fits || (!r.done && longOf(r) && longOf(r) <= fits));
  const order = (xs) => (by === 'day' || !sorting ? xs.map((r, i) => [r, i]).sort(([a, i], [b, j]) => Number(a.done) - Number(b.done) || b.m.priority - a.m.priority || i - j).map(([r]) => r) : [...xs].sort((a, b) => Number(a.done) - Number(b.done) || b.m.priority - a.m.priority || (longOf(a) || 999) - (longOf(b) || 999)));

  const tick = (r) => act(async (on) => { if (r.kind === 'plan') await life.donePlan(r.id, r.date, on); else await life.editItem(r.id, { done: on }); if (on && r.left) undoToast('Done.', () => life.donePlan(r.id, r.date, false)); });
  function choose(r, e) {
    const k = keyOf(r); const all = [...cols.querySelectorAll('[data-pick]')].map((x) => x.dataset.row);
    if (e.shiftKey && last && all.includes(last)) { const [a, b] = [all.indexOf(last), all.indexOf(k)].sort((x, y) => x - y); for (const q of all.slice(a, b + 1)) { const x = shown.get(q); if (x) chosen.set(q, x); } } else if (chosen.has(k)) chosen.delete(k); else chosen.set(k, r);
    last = k; mark();
  }
  let shown = new Map();
  function mark() {
    cols.querySelectorAll('[data-pick]').forEach((x) => { const on = chosen.has(x.dataset.row); x.classList.toggle('chosen', on); x.querySelector('.name').setAttribute('aria-pressed', String(on)); if (!chosen.size) x.querySelector('.name').removeAttribute('aria-pressed'); });
    bar.hidden = !chosen.size; if (!chosen.size) return;
    const menu = (name, options, fn) => h('select', { 'aria-label': name, onchange: (e) => { const v = e.target.value; e.target.value = ''; if (v !== '') fn(v); } }, h('option', { value: '' }, name), options.map(([v, t]) => h('option', { value: v }, t)));
    fill(bar, h('b', { role: 'status' }, `${chosen.size} chosen`), pill('Done', () => run('done', true)), menu('Move to…', [['today', 'Today'], ['tomorrow', 'Tomorrow'], ['week', d.nextWeek ? 'Next week' : 'This week'], ['later', 'The week after'], ['someday', 'Someday']], (v) => moveTo(v)),
      d.lists.length ? menu('List…', [...d.lists.map((l) => [l.id, l.name]), ['none', 'No list']], (v) => run('list', v === 'none' ? null : v)) : null, menu('Important…', [...FIRST, [0, 'Not said']], (v) => run('priority', Number(v))), menu('How long…', LONG.map(([m]) => [m, howLong(m)]), (v) => run('minutes', Number(v))), pill('Delete', () => run('remove'), { cls: 'ghost' }), iconButton('close', 'Choose none', clear));
  }
  const clear = () => { chosen.clear(); last = null; mark(); };
  const SAID = { done: 'Done', list: 'Sorted', priority: 'Saved', minutes: 'Saved', remove: 'Deleted' };
  const run = act(async (what, value, refs = [...chosen.values()], said = SAID[what]) => {
    if (!refs.length) return; const r = await life.todos(refs.map(ref), what, value); clear(); const n = refs.length;
    undoToast(`${said || 'Moved'}${n > 1 ? `: ${plural(n - r.kept, 'to-do')}` : ''}.${r.kept ? ` ${plural(r.kept, 'one')} kept ${r.kept === 1 ? 'its' : 'their'} day, because it repeats or has notes.` : ''}`, () => life.undoTodos(r.undo));
  });
  const DAY = () => ({ today: d.date, tomorrow: addDays(d.date, 1), later: addDays(d.weekEnd, 1) });
  const moveTo = (col, refs = [...chosen.values()]) => (['week', 'someday'].includes(col) ? run(col, null, refs, 'Moved') : run('day', DAY()[col], refs, 'Moved'));

  // --- dragging between columns; what's chosen goes along
  function grab(r, el, e) {
    if (e.button !== 0 || e.target.closest('input')) return; const [x0, y0] = [e.clientX, e.clientY]; let ghost = null; let over = null;
    const move = (ev) => {
      if (!ghost) { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return; drag = chosen.has(keyOf(r)) ? [...chosen.values()] : [r]; const q = el.getBoundingClientRect(); ghost = h('div', { class: 'row-ghost todo-ghost', 'aria-hidden': 'true', style: { width: `${q.width}px` } }, h('i', { class: 'check-look' }), h('span', {}, r.name), drag.length > 1 ? h('b', { class: 'figure' }, String(drag.length)) : null); document.body.append(ghost); cols.classList.add('dragging'); el.classList.add('lifted-row'); document.body.style.cursor = 'grabbing'; }
      ghost.style.translate = `${ev.clientX - 30}px ${ev.clientY - 22}px`; const c = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('[data-drop]') || null; if (c !== over) { over?.classList.remove('drop'); over = c; over?.classList.add('drop'); }
    };
    const end = (ok) => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('keydown', esc, true); if (!ghost) return; cols.classList.remove('dragging'); fly = ok && over ? { id: `${r.kind}:${r.id}`, rect: ghost.getBoundingClientRect() } : null; ghost.remove(); el.classList.remove('lifted-row'); over?.classList.remove('drop'); document.body.style.cursor = ''; el.dataset.dragged = '1'; setTimeout(() => delete el.dataset.dragged, 60); const refs = drag; drag = null; if (ok && over) land(over.dataset.drop, refs); else draw(); };
    const up = () => end(true); const esc = (ev) => { if (ev.key === 'Escape') { ev.preventDefault(); end(false); } }; addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('keydown', esc, true);
  }
  function land(where, refs) {
    const [what, v] = where.split('|'); if (what === 'col') { const rest = refs.filter((r) => r.col !== v || r.left); if (rest.length) moveTo(v, rest); } else if (what === 'list') run('list', v || null, refs); else run('minutes', v ? Number(v) : null, refs);
  }

  const line = (r) => {
    const l = listOf(d, r.m); const k = keyOf(r); shown.set(k, r); const open = act(() => editTodo(r.kind, r.raw, d));
    const el = h('div', { class: `item check-row can-move ${r.done ? 'done' : ''}`, 'data-row': k, 'data-flip': `${r.kind}:${r.id}`, 'data-pick': '1', onpointerdown: (e) => grab(r, el, e) }, checkCircle(`${r.name}, done`, r.done, tick(r)), l ? dot(l.colour, l.name) : null,
      h('button', { class: 'name', type: 'button', onclick: (e) => { if (el.dataset.dragged) return; if (e.shiftKey || e.ctrlKey || chosen.size) choose(r, e); else open(); }, onkeydown: (e) => { if (e.key === 'x' && !e.ctrlKey) { e.preventDefault(); choose(r, e); } } }, r.name), marks(r.m, { minutes: r.minutes, day: r.stepDay, says: r.says }));
    return el;
  };
  const card = (name, rows, none, add, drop, head = null) => h('section', { class: `lg-card todo-card ${rows.length ? '' : 'empty'}`.trim(), 'aria-label': name, 'data-drop': drop }, h('header', { class: 'row' }, head, h('h2', { class: 'grow' }, name), h('span', { class: 'figure todo-n' }, rows.length ? String(rows.length) : ''), add ? h('button', { class: 'btn small', type: 'button', 'aria-label': `Add to ${name}`, onclick: act(add) }, 'Add') : null), h('div', { class: 'items' }, rows.length ? rows : h('p', { class: 'muted small' }, none)));

  const LOOK = {
    day: (rows) => { const of = (c) => order(rows.filter((r) => r.col === c)).map(line); const none = (t) => (fits || only ? 'Nothing that fits.' : t);
      return [card('Today', of('today'), none('Nothing for today.'), () => todoSheet({ date: d.date, list: only }), 'col|today'), card(d.nextWeek ? 'Next week' : 'This week', of('week'), none('Nothing planned.'), () => todoSheet({ week: true, list: only }), 'col|week'), card('Later', of('later'), none('Nothing further away.'), () => todoSheet({ date: addDays(d.weekEnd, 1), list: only }), 'col|later'), card('Someday', of('someday'), none('Things without a day go here.'), () => todoSheet({ someday: true, list: only }), 'col|someday')]; },
    list: (rows) => [...d.lists.filter((l) => !only || l.id === only).map((l) => card(l.name, order(rows.filter((r) => r.m.list === l.id)).map(line), 'Drag something here.', () => todoSheet({ someday: true, list: l.id }), `list|${l.id}`, h('button', { class: 'l-head', type: 'button', 'aria-label': `Change the list ${l.name}`, title: 'Change this list', onclick: act(() => listForm(l)) }, dot(l.colour)))), only ? null : card('No list', order(rows.filter((r) => !r.m.list)).map(line), d.lists.length ? 'Everything has a list.' : 'Make a first list above.', null, 'list|')],
    long: (rows) => [['Up to 15 min', 1, 15, 15], ['Up to 30 min', 16, 30, 30], ['Up to an hour', 31, 60, 60], ['Longer', 61, 9999, 120]].map(([name, a, b, set]) => card(name, order(rows.filter((r) => longOf(r) >= a && longOf(r) <= b)).map(line), 'Drag something here.', null, `long|${set}`)).concat(card('Not said', order(rows.filter((r) => !longOf(r))).map(line), 'Everything has a length.', null, 'long|')),
  };

  function paint() {
    if (!d || gone || drag) return; const focus = cols.contains(document.activeElement) && document.activeElement.closest('[data-row]')?.dataset.row; const tag = document.activeElement?.tagName; const tops = [...cols.querySelectorAll('.items')].map((x) => x.scrollTop);
    if (only && !d.lists.some((l) => l.id === only)) only = null; shown = new Map(); const rows = rowsOf().filter(show); const at = filters.contains(document.activeElement) ? document.activeElement.dataset.k : null;
    sortBtn.setAttribute('aria-pressed', String(sorting)); filters.hidden = !sorting;
    fill(filters, sort, h('span', { class: 'bar-gap' }), h('span', { class: 'small muted' }, 'I have'), FIT.map(([n, t]) => h('button', { class: 'chip', type: 'button', 'data-k': `f${n}`, 'aria-pressed': String(fits === n), onclick: () => { fits = fits === n ? 0 : n; clear(); paint(); } }, t)), h('span', { class: 'bar-gap' }),
      d.lists.map((l) => h('button', { class: 'chip', type: 'button', 'data-k': l.id, 'aria-pressed': String(only === l.id), onclick: () => { only = only === l.id ? null : l.id; clear(); paint(); } }, dot(l.colour), l.name)), h('button', { class: 'chip', type: 'button', 'data-k': 'new', onclick: act(() => listForm()) }, icon('plus'), 'New list'), d.again.map((a) => h('a', { class: 'chip', href: `#/life/plan?view=lists&id=${a.id}` }, icon('list'), `${a.name}, ${a.done} of ${a.total}`)));
    const n = fits ? rows.length : 0; if (fits && !rows.length) filters.append(h('span', { class: 'small muted' }, 'Nothing has a length that short. Give your to-dos a length and they show up here.')); else if (fits) filters.append(h('span', { class: 'small muted', role: 'status' }, `${plural(n, 'thing')} would fit`));
    if (at) filters.querySelector(`[data-k="${CSS.escape(at)}"]`)?.focus();
    const cards = LOOK[sorting ? by : 'day'](rows).flat().filter(Boolean); cols.className = `todo-cols sort-${sorting ? by : 'day'} n${Math.min(12, cards.length)}`; const most = Math.max(4, ...cards.map((c) => c.querySelectorAll('.item').length)); cols.style.setProperty('--rows', sorting && by !== 'day' ? 'none' : String(most)); const moved = flip(cols); fill(cols, cards); moved(fly ? { [fly.id]: fly.rect } : {}); fly = null;
    [...cols.querySelectorAll('.items')].forEach((x, i) => { x.scrollTop = tops[i] || 0; }); for (const k of [...chosen.keys()]) if (!shown.has(k)) chosen.delete(k); else chosen.set(k, shown.get(k)); mark();
    if (focus) cols.querySelector(`[data-row="${CSS.escape(focus)}"] ${tag === 'INPUT' ? 'input' : 'button'}`)?.focus({ preventScroll: true });
  }
  async function draw() { const mine = ++turn; let next; try { next = await life.todo(); } catch (err) { if (!gone) fill(cols, h('p', { class: 'g-msg bad' }, reason(err))); return; } if (gone || mine !== turn) return; d = next; paint(); const again = await life.again(); const now = JSON.stringify(again); if (gone || now === sig) return; sig = now; const down = [...shelf.querySelectorAll('[data-scroll]')].map((x) => x.scrollTop); fill(shelf, listShelf(again, () => { sig = ''; draw(); })); [...shelf.querySelectorAll('[data-scroll]')].forEach((x, i) => { x.scrollTop = down[i] || 0; }); }
  const esc = (e) => { if (e.key === 'Escape' && chosen.size && !document.querySelector('dialog[open]')) { e.preventDefault(); clear(); } };
  document.addEventListener('keydown', esc); draw(); const off = window.api.onLifeChanged(draw); const timer = setInterval(draw, 60000);
  return () => { gone = true; off(); clearInterval(timer); document.removeEventListener('keydown', esc); };
}
