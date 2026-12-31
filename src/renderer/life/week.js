// The week: drag to move, drag the lower edge to resize, click empty space to create. Everything also
// works with the keyboard: arrows pick a block up and move it, Enter drops it, Esc puts it back.
import { h, fill, toast } from '../ui/dom.js';
import { iconButton, sheet, segmented, pill, nothing, checkCircle } from '../ui/kit.js';
import { pageOn } from '../state.js';
import { dot, moreOf, listOf, COLOURS } from './todo-more.js';
import { editTodo } from './todo-form.js';
import { daySide } from './day-side.js';
import { toolbar } from '../ui/board.js';
import { icon } from '../ui/icons.js';
import { act, planForm, askScope, undoToast, howLong, nice, loadText, sortSheet } from './forms.js';
import { daysOff, offText } from './off.js';
import { planCard, closePlanCard } from './plan-card.js';
import { motion } from '../ui/motion.js';
import { face, FEEL } from './feel.js';
import { datesSheet, dateForm, kindIcon } from './dates.js';
import { layoutDay, placeBlock, toMin, toTime } from '../../shared/week-layout.js';
import { addDays, weekStart, keyOf } from '../../shared/recurrence.js';

const life = window.api.life;
let HOUR = 52; // pixels; a tall window gets taller hours, so the day fits without scrolling
const px = (min) => (min / 60) * HOUR;
const keyFor = (p) => `${p.id}|${p.date}`;

const kept = (k, d) => { try { return localStorage.getItem(`week.${k}`) || d; } catch { return d; } }; const keep = (k, v) => { try { localStorage.setItem(`week.${k}`, v); } catch { /* fine */ } };

/** The week, or one day of it with its own side: { one: true }. */
export function renderWeek(view, params, tabs = null, { one = false } = {}) {
  const at = (d) => (one ? d : weekStart(d)); const step = one ? 1 : 7; const asked = params?.get(one ? 'day' : 'from') || ''; let start = at(/^\d{4}-\d\d-\d\d$/.test(asked) ? asked : keyOf(new Date()));
  let colourBy = kept('colour', 'list'); let only = null; let tray = kept('tray', 'yes') === 'yes'; const side = one ? daySide() : null;
  /** Reads the days shown: seven, or the one. */
  const load = async () => { const next = await life.week(weekStart(start)); if (!pageOn('year')) next.goals = []; if (one) { next.days = [start]; next.doses = next.doses.filter((x) => x.date === start); } return next; };
  const groupOf = (p) => (colourBy === 'goal' ? w.goals.findIndex((g) => g.id === p.goalId) : w.lists.findIndex((l) => l.id === moreOf(w, 'plan', p.id).list)); const groups = () => (colourBy === 'goal' ? w.goals.map((g, i) => ({ ...g, name: g.title, colour: COLOURS[(i * 3 + 3) % 8] })) : w.lists);
  const tone = (p) => { const g = groups()[groupOf(p)]; return `${g?.colour ? `toned own-${g.colour}` : ''} ${only && g?.id !== only ? 'dim' : ''}`; };
  let w = null; let moving = null; let focusKey = null; let gone = false; let turn = 0; let sig = '';
  const title = h('h1', { style: { marginBottom: 0 } });
  const say = h('p', { class: 'sr', role: 'status', 'aria-live': 'polite' });
  const heads = h('div', { class: 'wk-heads' }); const cols = h('div', { class: 'wk-cols', tabindex: 0, 'aria-label': 'Week. Arrow keys choose a time, Enter adds a plan there.' }); const scroll = h('div', { class: 'wk-scroll' }, h('div', { class: 'wk-hours', 'aria-hidden': 'true' }, [...Array(23)].map((_, i) => h('span', { style: { top: `calc(var(--hour) * ${i + 1})` } }, `${String(i + 1).padStart(2, '0')}:00`))), cols);
  const first = () => Math.max(0, Math.min(10, Math.floor(toMin(w?.me?.wake || '07:00') / 60))); // the hour the day begins with
  /** Hours as tall as the window allows, never under 52: from getting up to midnight in one look, if there's room. */
  function fitHours() { const room = scroll.clientHeight; if (!room) return false; const next = Math.max(52, Math.min(74, Math.floor(room / (24 - first())))); const was = HOUR; HOUR = next; scroll.style.setProperty('--hour', `${next}px`); return was !== next; }
  const nums = h('dl', { class: 'wk-nums' }); const strip = h('section', { class: 'lg-card wk-week', 'aria-label': 'The week in numbers', hidden: true }, nums);
  const go = (n) => { closePlanCard(true); start = n === 0 ? at(keyOf(new Date())) : addDays(start, n); if (one) history.replaceState(null, '', `#/life/plan?view=day&day=${start}`); sig = ''; draw().then(() => { if (!gone) motion.run([heads, cols], { translateX: [n < 0 ? -60 : 60, 0], opacity: [0, 1], duration: 280, ease: 'outCubic' }); }); };

  async function commit(p, patch) {
    if ((patch.date ?? p.on) === p.on && (patch.time ?? p.time) === p.time && (patch.durationMin ?? p.durationMin) === p.durationMin) { redraw(); return; }
    try {
      const scope = p.repeats ? await askScope('Move') : 'all';
      if (scope) { const { undo } = await life.editPlan(p.id, p.date, patch, scope); undoToast('Changed.', () => life.undo(undo)); }
    } catch (err) { toast(err.message.replace(/^.*?Error: /, ''), 5000); }
    redraw();
  }

  const edit = (p, el) => planCard(p, el, { back: () => { const k = keyFor(p); (cols.querySelector(`[data-key="${CSS.escape(k)}"]`) || heads.querySelector(`[data-key="${CSS.escape(k)}"]`) || cols).focus({ preventScroll: true }); }, commit });

  // --- typing: "pickleball fri 12pm" is saved first, then a copy of it flies to its day
  const EXAMPLES = ['call mom sat 10am', 'lunch with Sam fri 1pm for 45 min', 'yoga every tue 7am']; const line = h('input', { type: 'text', placeholder: 'Type a plan: pickleball fri 12pm', 'aria-label': 'Type a plan', maxlength: 300 });
  const light = (d) => { const c = heads.children[w.days.indexOf(d) + 1]; if (!c) return; c.classList.add('lit'); setTimeout(() => c.classList.remove('lit'), 1400); };
  function fly(p) {
    const find = () => [cols, heads].map((x) => x.querySelector(`[data-key="${CSS.escape(keyFor(p))}"]`)).find(Boolean); const el = find(); if (!el) return;
    el.scrollIntoView({ block: 'nearest' }); light(p.on);
    const a = line.getBoundingClientRect(); const b = el.getBoundingClientRect(); const copy = h('div', { class: 'wk-fly', 'aria-hidden': 'true', style: { left: `${b.left}px`, top: `${b.top}px`, width: `${b.width}px`, height: `${b.height}px` } }, p.title); document.body.append(copy);
    const end = () => copy.remove(); if (!motion.run([copy], { translateX: [a.left - b.left, 0], translateY: [a.top - b.top, 0], rotate: [-3, 0], opacity: [0.7, 1], duration: 420, ease: 'outCubic', onComplete: end }, end)) end();
  }
  const type = act(async () => {
    const t = line.value.trim(); if (!t) { line.focus(); return; }
    const r = await life.parse(t); if (r.kind === 'list') { r.kind = 'plan'; r.date = w.today; } // no day: today
    if (r.unsure.length || !['plan', 'repeat'].includes(r.kind)) { if (await sortSheet([r])) line.value = ''; return; }
    const { made, undo } = await life.save([r]); line.value = ''; line.focus(); const id = made[0][1]; await fetchNow();
    let p = w.plans.find((x) => x.id === id); const text = (x) => `${x.title}: ${nice(x.on || x.date)}${x.time ? `, ${x.time}` : ''}.`; say.textContent = text(p || r);
    if (p) { fly(p); undoToast(text(p), () => life.undo(undo)); return; }
    const box = h('span', {}, text(r), ' ', h('button', { class: 'btn small', type: 'button', style: { marginLeft: '10px' }, onclick: async (e) => { e.currentTarget.closest('.toast').remove(); start = at(r.date); await fetchNow(); p = w.plans.find((x) => x.id === id); if (p) fly(p); } }, 'Show it')); undoToast(box, () => life.undo(undo));
  });
  const legend = h('div', { class: 'row wk-legend' }); const typing = h('form', { class: 'wk-type', onsubmit: (e) => { e.preventDefault(); type(); } }, line, h('button', { class: 'btn', type: 'submit' }, 'Add'), legend);
  /** What the colours mean; tapping one shows only that. Until there's a list or a goal: how to type. */
  function paintLegend() {
    const gs = groups(); const both = w.lists.length && w.goals.length; const f = legend.contains(document.activeElement) ? document.activeElement.dataset.k : null;
    fill(legend, both ? segmented({ label: 'Colour the plans by', options: [['list', 'Lists'], ['goal', 'Goals']], value: colourBy, onChange: (v) => { colourBy = v; keep('colour', v); only = null; paint(); } }) : null, gs.length ? gs.slice(0, 8).map((g) => h('button', { class: 'chip', type: 'button', 'data-k': g.id, 'aria-pressed': String(only === g.id), title: `Show only ${g.name}`, onclick: () => { only = only === g.id ? null : g.id; paint(); } }, dot(g.colour), h('span', {}, g.name))) : [h('span', { class: 'label' }, 'For example'), EXAMPLES.map((t) => h('button', { class: 'chip', type: 'button', onclick: () => { line.value = t; line.focus(); } }, t))]);
    if (f) legend.querySelector(`[data-k="${CSS.escape(f)}"]`)?.focus();
  }

  // --- the to-dos beside the hours: tick one, tap its name, or drag it onto an hour
  const trayBox = h('aside', { class: 'wk-tray', 'aria-label': 'To-dos' }); const trayList = h('div', { class: 'items' }); const trayCount = h('span', { class: 'label' });
  const newTodo = h('input', { type: 'text', placeholder: 'Add a to-do', 'aria-label': 'Add a to-do', maxlength: 300 });
  fill(trayBox, h('header', { class: 'row' }, h('h3', { class: 'grow' }, 'To-do'), trayCount, h('a', { class: 'small', href: '#/life/plan?view=todo' }, 'All')), trayList, h('form', { class: 'quick', onsubmit: act(async (e) => { e.preventDefault(); const t = newTodo.value.trim(); if (!t) return; newTodo.value = ''; await life.addItem(t); }) }, newTodo, iconButton('plus', 'Add it', act(() => trayBox.querySelector('form').requestSubmit()), { class: 'icon-btn' })));
  function trayRow(x) {
    const m = moreOf(w, x.kind, x.id); const p = { title: x.title, durationMin: x.min || m.minutes || 30 }; const ref = { kind: x.kind, id: x.id, ...(x.date && { date: x.date }) };
    const row = h('div', { class: 'tray-item', title: 'Drag it onto an hour, or tap it to change it', onpointerdown: (e) => { if (!e.target.closest('input')) dragAny(p, row, e, (to) => act(async () => { const n = await life.placeTodos([{ ref, date: to.date, time: to.time || '', minutes: x.min || m.minutes }]); undoToast(`Planned: ${nice(to.date)}${to.time ? `, ${to.time}` : ''}.`, () => life.undoTodos(n)); })()); } },
      checkCircle(`${x.title}, done`, false, act(async () => { if (x.kind === 'plan') await life.donePlan(x.id, x.date, true); else await life.editItem(x.id, { done: true }); undoToast('Done.', () => (x.kind === 'plan' ? life.donePlan(x.id, x.date, false) : life.editItem(x.id, { done: false }))); })),
      h('button', { class: 'name', type: 'button', onclick: () => { if (!row.dataset.dragged) editTodo(x.kind, x.raw); } }, listOf(w, m) ? dot(listOf(w, m).colour) : null, x.title), x.min || m.minutes ? h('span', { class: 'label' }, howLong(x.min || m.minutes)) : null);
    return row;
  }
  function paintTray() {
    trayBox.hidden = !tray; trayBtn.setAttribute('aria-pressed', String(tray)); if (!tray) return; const top = trayList.scrollTop;
    const heavy = (a, b) => moreOf(w, 'item', b.id).priority - moreOf(w, 'item', a.id).priority; const mine = (x) => !only || colourBy === 'goal' || moreOf(w, x.kind, x.id).list === only;
    const items = w.loose.map((x) => ({ kind: 'item', id: x.id, title: x.text, raw: x, to: x.sent_to })).filter(mine).sort(heavy); const late = w.left.filter((x) => !x.doneAt).map((x) => ({ kind: 'plan', id: x.id, date: x.date, title: x.title, min: x.durationMin, raw: x })).filter(mine);
    const parts = [['Still open', late], ['Today', items.filter((x) => x.to && x.to <= w.today)], ['This week', items.filter((x) => x.to > w.today)], ['Someday', items.filter((x) => !x.to)]].filter(([, xs]) => xs.length); const n = items.length + late.length;
    trayCount.textContent = n ? String(n) : ''; fill(trayList, n ? parts.map(([name, xs]) => [h('h4', { class: 'label' }, name), xs.map(trayRow)]) : nothing(only ? 'Nothing open on this list.' : 'Every to-do has its day.', null, 'list')); trayList.scrollTop = top;
  }
  const trayBtn = h('button', { class: 'btn small', type: 'button', 'aria-pressed': 'true', title: 'Your to-dos, beside the hours', onclick: () => { tray = !tray; keep('tray', tray ? 'yes' : 'no'); paintTray(); } }, icon('list'), ' Side list');

  // --- "Plan it for me": you see it first
  const planIt = act(async () => {
    const r = await life.planForMe(start); if (!r.plan.length) { toast(r.left.length ? 'There’s no room left in this week.' : 'Everything has its hour already.', 4000); return; }
    const rows = r.plan.map((x) => ({ ...x, on: true })); const dates = Array.from({ length: 7 }, (_, i) => addDays(r.from, i)).filter((x) => x >= r.today);
    const ok = await sheet((close) => {
      const go2 = h('button', { class: 'btn primary', type: 'submit' }); const count = () => { const n = rows.filter((x) => x.on).length; go2.textContent = n ? `Put ${n} into the week` : 'Nothing chosen'; go2.disabled = !n; }; count();
      return h('form', { class: 'plan-me', onsubmit: (e) => { e.preventDefault(); close(true); } }, h('h2', {}, 'This is how it could fit'), h('p', { class: 'muted' }, 'Important things first, then what was put off, then the long ones. Half of every day stays free. Nothing is planned until you say so.'),
        h('div', { class: 'items plan-me-list' }, rows.map((x) => { const row = h('div', { class: 'item' }, h('input', { type: 'checkbox', class: 'check still', checked: true, 'aria-label': `Plan “${x.title}”`, onchange: (e) => { x.on = e.target.checked; row.classList.toggle('rest', !x.on); count(); } }), h('span', { class: 'name' }, x.title), h('span', { class: 'label' }, `${x.guessed ? 'about ' : ''}${howLong(x.minutes)}`), h('select', { 'aria-label': `Day for “${x.title}”`, onchange: (e) => { x.date = e.target.value; } }, dates.map((q) => h('option', { value: q, selected: q === x.date }, nice(q)))), h('input', { type: 'time', value: x.time, required: true, 'aria-label': `Time for “${x.title}”`, onchange: (e) => { if (e.target.value) x.time = e.target.value; } })); return row; })),
        r.left.length ? h('p', { class: 'small muted' }, `Left out: ${r.left.slice(0, 6).map((x) => `${x.title} (${x.why})`).join(', ')}${r.left.length > 6 ? `, and ${r.left.length - 6} more` : ''}.`) : null, h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'), go2));
    }, { cls: 'wide', label: 'Plan it for me' });
    if (!ok) return; const chosen = rows.filter((x) => x.on); const n = await life.placeTodos(chosen.map((x) => { const [kind, id, date] = x.key.split(':'); return { ref: { kind, id, ...(date && { date }) }, date: x.date, time: x.time, minutes: x.guessed ? null : x.minutes }; }));
    undoToast(`Planned: ${chosen.length}.`, () => life.undoTodos(n));
  });
  const normal = act(async () => {
    const n = w.normal; const pick = await sheet((close) => [h('h2', {}, 'Your normal week'), h('p', { class: 'muted' }, n ? `It has ${n} ${n === 1 ? 'plan' : 'plans'}. Laid over a week, it skips days that are over and anything that would clash.` : 'Fill one week the way it usually goes and keep it. After that, one click lays it over an empty week.'), h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'), h('button', { class: `btn ${n ? '' : 'primary'}`, type: 'button', onclick: () => close('keep') }, n ? 'Keep this week instead' : 'Keep this week as normal'), n ? h('button', { class: 'btn primary', type: 'button', onclick: () => close('lay') }, 'Lay it over this week') : null)], { label: 'Your normal week' });
    if (pick === 'keep') { const r = await life.keepNormal(start); undoToast(`Kept: ${r.n} ${r.n === 1 ? 'plan' : 'plans'}.`, () => life.putNormal(r.old)); }
    if (pick === 'lay') { const r = await life.layNormal(start); const rest = r.clash ? ` ${r.clash} would have clashed.` : ''; if (r.undo) undoToast(`Added ${r.n}.${rest}`, () => life.undoTodos(r.undo)); else toast(rest ? `Nothing added.${rest}` : 'It’s all there already, or the week is over.', 4000); }
  });


  /** A plan without a time, dragged from the top of its day onto an hour (or another day). */
  function dragAny(p, el, e, land = (to) => commit(p, to)) {
    if (e.button !== 0) return; const [x0, y0] = [e.clientX, e.clientY]; let copy = null; let ghost = null; let to = null; let last = e; const long = p.durationMin || 30;
    const move = (ev) => {
      last = ev; if (!copy && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 5) return;
      if (!copy) { closePlanCard(true); copy = h('div', { class: 'wk-fly held', 'aria-hidden': 'true' }, p.title); document.body.append(copy); ghost = h('div', { class: 'wk-ghost aim', 'aria-hidden': 'true' }, h('span', { class: 't' })); document.body.style.cursor = 'grabbing'; }
      Object.assign(copy.style, { left: `${ev.clientX + 8}px`, top: `${ev.clientY - 12}px` });
      const inside = (x) => { const r = x.getBoundingClientRect(); return ev.clientX >= r.left && ev.clientX < r.right; }; const s = scroll.getBoundingClientRect(); const i = [...cols.querySelectorAll('.wk-day')].findIndex(inside); to = null; ghost.remove();
      if (i >= 0 && ev.clientY >= s.top && ev.clientY < s.bottom) { const c = cols.querySelectorAll('.wk-day')[i]; const min = Math.max(0, Math.min(1425, Math.round((((ev.clientY - c.getBoundingClientRect().top) / HOUR) * 60) / 15) * 15)); to = { date: w.days[i], time: toTime(min) }; Object.assign(ghost.style, { top: `${px(min)}px`, height: `${px(Math.min(long, 1440 - min))}px`, left: '2px', width: 'calc(100% - 6px)' }); ghost.firstChild.textContent = toTime(min); c.append(ghost); } else if (i >= 0 && ev.clientY < s.top && ev.clientY > heads.getBoundingClientRect().top) to = { date: w.days[i] };
      aim(to?.date);
    };
    const edge = setInterval(() => { if (!copy) return; const r = scroll.getBoundingClientRect(); const d = last.clientY > r.bottom - 36 ? 12 : last.clientY > r.top && last.clientY < r.top + 36 ? -12 : 0; if (d) { scroll.scrollTop += d; move(last); } }, 16);
    const end = (done) => { clearInterval(edge); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('keydown', esc, true); if (!copy) return; document.body.style.cursor = ''; copy.remove(); ghost.remove(); aim(null); el.dataset.dragged = '1'; setTimeout(() => delete el.dataset.dragged, 50); if (done && to) land(to); };
    const up = () => end(true); const esc = (ev) => { if (ev.key === 'Escape') { ev.preventDefault(); end(false); } }; addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('keydown', esc, true);
  }
  /** The day something would land on lights up. */
  const aim = (d) => { [...heads.children].slice(1).forEach((c, i) => c.classList.toggle('aim', w.days[i] === d)); cols.querySelectorAll('.wk-day').forEach((c) => c.classList.toggle('aim', c.dataset.day === d)); };

  // --- one block being moved or resized: `at` is where it would land
  const spot = (m) => `${nice(m.date)}, ${toTime(m.start)} to ${toTime(Math.min(1439, m.start + m.length))}`;
  function lift(p, el) { const s = toMin(p.time); moving = { p, el, date: p.on, start: s, length: Math.min(1440 - s, p.durationMin || 30), resized: false }; closePlanCard(true); el.classList.add('lifted'); const ghost = el.cloneNode(true); ghost.className = 'wk-ghost'; ghost.removeAttribute('tabindex'); ghost.setAttribute('aria-hidden', 'true'); ghost.replaceChildren(); el.parentNode.append(ghost); moving.ghost = ghost; }
  function show() {
    const m = moving; aim(m.date); const col = cols.querySelector(`[data-day="${m.date}"]`);
    if (m.el.parentNode !== col) { const on = document.activeElement === m.el; m.quiet = true; col.append(m.el); if (on) m.el.focus(); m.quiet = false; }
    Object.assign(m.el.style, { top: `${px(m.start)}px`, height: `${px(m.length)}px`, left: '2px', width: 'calc(100% - 6px)' });
    m.el.querySelector('.t').textContent = `${toTime(m.start)}–${toTime(Math.min(1439, m.start + m.length))}`;
  }
  /** Alt while dropping: this one stays and a copy goes there. */
  const copyTo = act(async (p, to) => { const more = moreOf(w, 'plan', p.id); const id = await life.addPlan({ title: p.title, ...to, durationMin: to.durationMin || p.durationMin, goalId: p.goalId, notes: p.notes }); if (more.list || more.priority) await life.todoMore({ kind: 'plan', id }, { list: more.list, priority: more.priority }); redraw(); undoToast(`Copied to ${nice(to.date)}, ${to.time}.`, () => life.removePlan(id, to.date, 'all')); });
  function drop(copy = false) { const m = moving; if (copy && !m.resized && (m.date !== m.p.on || toTime(m.start) !== m.p.time)) { moving = null; m.ghost.remove(); aim(null); m.el.classList.remove('lifted', 'sizing'); copyTo(m.p, { date: m.date, time: toTime(m.start) }); return; } moving = null; m.ghost.remove(); aim(null); m.el.classList.remove('lifted', 'sizing'); commit(m.p, { date: m.date, time: toTime(m.start), ...(m.resized && { durationMin: m.length }) }); }
  function cancel() { if (!moving) return; moving.ghost.remove(); aim(null); moving = null; say.textContent = 'Put back.'; redraw(); }

  function dragStart(p, el, e) {
    if (e.button !== 0 || moving) return;
    const resize = e.target.classList.contains('edge-grip'); const x0 = e.clientX; const y0 = e.clientY; const scroll0 = scroll.scrollTop; let on = false; let last = e;
    const base = { start: toMin(p.time), length: p.durationMin || 30 };
    const move = (ev) => {
      last = ev;
      if (!on && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 5) return;
      if (!on) { on = true; lift(p, el); document.body.style.cursor = resize ? 'ns-resize' : 'grabbing'; }
      if (!moving) return;
      const by = ((ev.clientY - y0 + scroll.scrollTop - scroll0) / HOUR) * 60;
      Object.assign(moving, placeBlock(base, resize ? { longer: by } : { by }));
      if (resize) { moving.resized = true; el.classList.add('sizing'); }
      else { const c = [...cols.querySelectorAll('.wk-day')].find((x) => { const r = x.getBoundingClientRect(); return ev.clientX >= r.left && ev.clientX < r.right; }); if (c) moving.date = c.dataset.day; }
      show();
    };
    const edge = setInterval(() => { // near the edge the day scrolls along
      if (!on) return;
      const r = scroll.getBoundingClientRect(); const d = last.clientY < r.top + 36 ? -12 : last.clientY > r.bottom - 36 ? 12 : 0;
      if (d) { scroll.scrollTop += d; move(last); }
    }, 16);
    const end = (done) => { clearInterval(edge); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('keydown', esc, true); document.body.style.cursor = ''; if (on) { el.dataset.dragged = '1'; setTimeout(() => delete el.dataset.dragged, 50); if (moving) { if (done) drop(last.altKey); else cancel(); } } };
    const up = () => end(true); const esc = (ev) => { if (ev.key === 'Escape') { ev.preventDefault(); end(false); } };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('keydown', esc, true);
  }

  function blockKeys(p, el, e) {
    const step = { ArrowUp: [0, -15], ArrowDown: [0, 15], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
    if (step && !e.ctrlKey && !e.altKey) {
      e.preventDefault(); e.stopPropagation();
      if (!moving) lift(p, el);
      const m = moving;
      if (e.shiftKey && step[1]) { Object.assign(m, placeBlock(m, { longer: step[1] })); m.resized = true; } else if (step[1]) Object.assign(m, placeBlock(m, { by: step[1] }));
      else { const d = addDays(m.date, step[0]); if (w.days.includes(d)) m.date = d; }
      show(); el.scrollIntoView({ block: 'nearest' }); say.textContent = `${spot(m)}. Enter drops it, Escape puts it back.`;
    } else if (e.key === 'Enter' && moving) { e.preventDefault(); e.stopPropagation(); focusKey = keyFor(p); drop(); } else if (e.key === 'Escape' && moving) { e.preventDefault(); e.stopPropagation(); focusKey = keyFor(p); cancel(); } else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); edit(p, el); } else if (e.key === ' ') { e.preventDefault(); e.stopPropagation(); focusKey = keyFor(p); act(() => life.donePlan(p.id, p.date, !p.doneAt))(); } else if (e.key === 'Delete') { e.preventDefault(); e.stopPropagation(); remove(p); }
  }
  const remove = act(async (p) => { const scope = p.repeats ? await askScope('Delete') : 'all'; if (scope) { const n = await life.removePlan(p.id, p.date, scope); undoToast('Deleted.', () => life.undo(n)); cols.focus(); } });

  function block({ p, start: s, end, col, cols: n }) {
    if (p.event) return h('div', { class: `wk-block event ${px(end - s) <= 44 ? 'short' : ''}`, title: `${p.title}, from ${p.calendar}${p.where ? `, ${p.where}` : ''}`, style: { top: `${px(s)}px`, height: `${px(end - s)}px`, left: `calc(${(col / n) * 100}% + 2px)`, width: `calc(${100 / n}% - ${n > 1 ? 4 : 6}px)` } }, h('b', {}, p.title), ' ', h('span', { class: 't' }, p.time), h('span', { class: 'sr' }, `, ${nice(p.date)}, from ${p.calendar}`));
    const el = h('div', { class: `wk-block ${tone(p)} ${p.doneAt ? 'done' : ''} ${px(end - s) <= 44 ? 'short' : ''}`, role: 'button', tabindex: 0, 'data-key': keyFor(p), 'aria-label': `${p.title} ${p.time}, ${nice(p.on)}${p.durationMin ? `, ${howLong(p.durationMin)}` : ''}${p.repeats ? ', repeats' : ''}${p.doneAt ? ', done' : ''}`, 'aria-keyshortcuts': 'ArrowUp ArrowDown Shift+ArrowDown Enter Space Delete',
      style: { top: `${px(s)}px`, height: `${px(end - s)}px`, left: `calc(${(col / n) * 100}% + 2px)`, width: `calc(${100 / n}% - ${n > 1 ? 4 : 6}px)` },
      onclick: (e) => { e.stopPropagation(); if (!el.dataset.dragged) edit(p, el); }, onpointerdown: (e) => dragStart(p, el, e), onkeydown: (e) => blockKeys(p, el, e), onblur: () => { if (moving?.el === el && !moving.quiet && !document.body.style.cursor) cancel(); } },
      h('b', {}, p.title), ' ', h('span', { class: 't' }, p.time), p.repeats ? icon('repeat') : null, h('i', { class: 'edge-grip', 'aria-hidden': 'true' }));
    return el;
  }

  // --- the keyboard's place in empty space
  const cursor = { day: 0, min: 540 }; const mark = h('div', { class: 'wk-cursor', hidden: true, 'aria-hidden': 'true' });
  const create = (date, min) => planForm({ date, time: toTime(min), durationMin: 60 });
  const showCursor = () => { const c = cols.children[cursor.day]; if (!c) return; c.append(mark); mark.hidden = false; mark.style.top = `${px(cursor.min)}px`; mark.scrollIntoView({ block: 'nearest' }); say.textContent = `${nice(w.days[cursor.day])}, ${toTime(cursor.min)}. Enter adds a plan.`; };
  cols.addEventListener('keydown', (e) => {
    if (e.target !== cols) return;
    const d = { ArrowUp: [0, -30], ArrowDown: [0, 30], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
    if (d) { e.preventDefault(); cursor.day = Math.max(0, Math.min(w.days.length - 1, cursor.day + d[0])); cursor.min = Math.max(0, Math.min(1410, cursor.min + d[1])); showCursor(); } else if (e.key === 'Enter') { e.preventDefault(); create(w.days[cursor.day], cursor.min); }
  });
  cols.addEventListener('focus', () => { if (cols.matches(':focus-visible')) showCursor(); });
  cols.addEventListener('blur', () => { mark.hidden = true; });

  function nowLine() {
    cols.querySelector('.wk-now')?.remove();
    const d = new Date(); const c = cols.querySelector(`[data-day="${keyOf(d)}"]`);
    if (c) c.append(h('div', { class: 'wk-now', style: { top: `${px(d.getHours() * 60 + d.getMinutes())}px` }, 'aria-hidden': 'true' }));
  }

  const loadMark = (l) => (l?.likely ? h('span', { class: `wk-load ${l.why ? 'full' : ''}`, title: loadText(l) || `About ${howLong(l.likely)} planned` }, l.why ? `${howLong(l.likely)}, too much` : howLong(l.likely)) : null);
  const allDay = (xs) => [...xs.slice(0, 2).map((e) => h('span', { class: 'wk-any event', title: `${e.title}, from ${e.calendar}` }, e.title)), xs.length > 2 ? h('span', { class: 'small muted', title: xs.slice(2).map((e) => e.title).join(', ') }, `and ${xs.length - 2} more`) : null];
  function paint() {
    const [a, b] = [w.days[0], w.days.at(-1)].map((d) => new Date(`${d}T12:00`)); const mon = (d) => d.toLocaleDateString('en', { month: 'long' });
    for (const x of [heads, cols]) { x.style.setProperty('--days', w.days.length); x.style.setProperty('--cols', w.days.map((d) => (!one && d === w.today ? 'minmax(0, var(--today-w, 1.25fr))' : 'minmax(0, 1fr)')).join(' ')); } fitHours(); paintLegend(); paintTray(); side?.draw(start); planBtn.hidden = addDays(weekStart(start), 6) < w.today;
    title.textContent = one ? a.toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long' }) : a.getMonth() === b.getMonth() ? `${a.getDate()} to ${b.getDate()} ${mon(b)}` : `${a.getDate()} ${mon(a)} to ${b.getDate()} ${mon(b)}`;
    fill(heads, h('span', {}), w.days.map((d) => { const x = new Date(`${d}T12:00`); return h('div', { class: d === w.today ? 'today' : '' }, h('div', { class: 'wk-date' }, one ? h('span', { class: 'grow small muted' }, 'Any time') : h('a', { class: 'wk-day-link', href: `#/life/plan?view=day&day=${d}`, title: 'Open this day' }, h('span', { class: 'label' }, x.toLocaleDateString('en', { weekday: 'short' })), ' ', h('span', { class: 'figure' }, String(x.getDate())), w.moods?.[d] ? h('span', { class: `wk-face m${Math.round(w.moods[d])}`, role: 'img', 'aria-label': `Mood: ${FEEL[Math.round(w.moods[d]) - 1][1]}`, title: FEEL[Math.round(w.moods[d]) - 1][1] }, face(Math.round(w.moods[d]) - 1)) : null), iconButton('plus', `New plan on ${nice(d)}`, () => planForm({ date: d }), { class: 'icon-btn mini' })), w.off[d] ? h('button', { class: 'wk-off label', type: 'button', onclick: act(() => daysOff(w.today, d)) }, offText(w.off[d])) : null, loadMark(w.load[d]),
      (w.dates[d] || []).map((y) => h('button', { class: 'wk-any date', type: 'button', title: y.title, onclick: act(async () => { const all = await life.dates(); const one = all.find((z) => z.id === y.id); if (one) await dateForm(one); }) }, icon(kindIcon(y.kind)), y.title)), allDay(w.events.filter((e) => e.date === d && e.allDay)),
      w.plans.filter((p) => p.on === d && !p.time).map((p) => h('button', { class: `wk-any ${tone(p)} ${p.doneAt ? 'done' : ''}`, type: 'button', title: `${p.title}. Drag it onto an hour to give it a time.`, 'data-key': keyFor(p), onclick: (e) => { if (!e.currentTarget.dataset.dragged) edit(p, e.currentTarget); }, onpointerdown: (e) => dragAny(p, e.currentTarget, e) }, p.title))); }));
    fill(cols, w.days.map((d) => h('div', { class: `wk-day ${d === w.today ? 'today' : ''}`, 'data-day': d, onclick: (e) => { if (e.target !== e.currentTarget) return; create(d, Math.max(0, Math.min(1410, Math.floor(((e.clientY - e.currentTarget.getBoundingClientRect().top) / HOUR) * 2) * 30))); } },
      layoutDay([...w.plans.filter((p) => p.on === d), ...w.events.filter((e) => e.date === d && !e.allDay).map((e) => ({ ...e, event: true }))]).map(block),
      w.doses.filter((x) => x.date === d && x.time).map((x) => h('div', { class: `wk-dose ${x.state}`, style: { top: `${px(toMin(x.time))}px` }, title: `${x.time} ${x.name}: ${{ taken: 'taken', skipped: 'skipped', open: 'not answered', later: 'later' }[x.state] || x.state}` })))));
    const n = w.numbers; const of = ([x, y]) => (y ? `${x}/${y}` : null);
const known = [['Plans done', of(n.plans)], ['Habits', of(n.habits)], ['Moving', n.move ? `${n.move} min` : null], ['Water', n.water === null ? null : `${n.water.toFixed(1)} a day`], ['Pages', n.pages || null], ['Medicine on time', of(n.doses)]].filter(([, v]) => v !== null); strip.hidden = !known.length; // only what's known
    fill(nums, known.map(([k, v]) => h('div', {}, h('dt', { class: 'label' }, k), h('dd', { class: 'figure' }, String(v)))));
    nowLine();
    if (focusKey) { cols.querySelector(`[data-key="${CSS.escape(focusKey)}"]`)?.focus({ preventScroll: true }); focusKey = null; }
  }
  /** Reads and shows the week now, whatever else is on its way. */
  const fetchNow = async () => { const mine = ++turn; const next = await load(); if (gone) return; turn = Math.max(turn, mine) + 1; w = next; sig = ''; paint(); };
  const redraw = () => { sig = ''; return draw(); };
  async function draw() {
    const mine = ++turn; const next = await load();
    if (gone || mine !== turn || moving) return;
    const s = JSON.stringify([next.moods, next.days, next.today, next.plans, next.doses, next.numbers, next.events, next.dates, next.load, next.more, next.lists, next.goals, next.loose, next.left]);
    if (s === sig) { nowLine(); side?.draw(start); return; }
    const kept = document.activeElement?.dataset?.key; if (kept && !focusKey) focusKey = kept;
    sig = s; w = next; paint();
  }

  const keys = (e) => { if (e.ctrlKey && !e.shiftKey && e.key.toLowerCase() === 'z' && !e.target.closest('input, textarea') && !document.querySelector('dialog[open]')) { e.preventDefault(); act(async () => { const x = await life.undo(); toast(x ? `Took back: ${x}.` : 'Nothing to undo.'); })(); } };
  document.addEventListener('keydown', keys);
  const planBtn = pill(one ? 'Plan the week for me' : 'Plan it for me', planIt, { ic: 'spark', title: 'Fits what’s open into free hours. You see it first.' }); planBtn.hidden = true;
  view.append(h('div', { class: `life week fills ${one ? 'one' : ''}` }, h('div', { class: 'page-head' }, title, toolbar(tabs, iconButton('left', one ? 'The day before' : 'The week before', () => go(-step)), h('button', { class: 'btn small', type: 'button', onclick: () => go(0) }, one ? 'Today' : 'This week'), iconButton('right', one ? 'The day after' : 'The week after', () => go(step)), trayBtn, planBtn, one ? null : pill('Normal week', normal, { ic: 'copy' }), one ? null : iconButton('flag', 'Dates and calendars', () => datesSheet()))),
    h('div', { class: 'wk-row' }, h('section', { class: 'lg-card wk' }, typing, h('div', { class: 'wk-in' }, h('div', { class: 'wk-main' }, heads, scroll), trayBox)), side?.el), one ? null : strip, say, h('p', { class: 'sr' }, 'Keyboard: Tab to a plan, arrows move it, Shift+arrows change its length, Space ticks it, Delete removes it, Ctrl+Z undoes.')));
  const place = () => { const seen = scroll.clientHeight / HOUR; const now = new Date().getHours(); const f = first(); scroll.scrollTop = px((start === at(keyOf(new Date())) && now + 1 > f + seen ? now - 2 : f) * 60); }; // the day from getting up, or around now if that wouldn't show it
  place(); draw().then(() => { if (!gone) place(); });
  const onSize = new ResizeObserver(() => { if (!w || moving) return; const h0 = scroll.scrollTop / HOUR; if (fitHours()) { paint(); scroll.scrollTop = h0 * HOUR; } }); onSize.observe(scroll);
  const offs = [window.api.onLifeChanged(draw), window.api.onMedsChanged(draw)]; const timer = setInterval(draw, 30000);
  return () => { closePlanCard(true); gone = true; onSize.disconnect(); side?.stop(); clearInterval(timer); offs.forEach((f) => f()); document.removeEventListener('keydown', keys); };
}

