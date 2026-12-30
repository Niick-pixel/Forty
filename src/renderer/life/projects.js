// Projects: everything about one thing you want to finish, in one place.
import { pageOn } from '../state.js';
import { h, fill, plural, toast } from '../ui/dom.js';
import { sheet, checkCircle, iconButton, pill, ring, nothing, choices, segmented } from '../ui/kit.js';
import { icon } from '../ui/icons.js';
import { barsChart } from '../ui/charts.js';
import { pageHead } from '../ui/board.js';
import { goalTabs } from './goal-tabs.js';
import { removedPill } from './removed.js';
import { shelf } from '../ui/pages.js';
import { act, field, undoToast, nice, howLong, reason, aboutRow } from './forms.js';
import { inDays } from './dates.js';
import { PROJECTS } from './templates.js';
import { daysBetween } from '../../shared/recurrence.js';

const life = window.api.life;
export const cap = (t) => t && t[0].toUpperCase() + t.slice(1);
export const dueText = (p, today) => { if (!p.due) return ''; const n = daysBetween(today, p.due); return n < 0 ? `${plural(-n, 'day')} late` : `due ${inDays(n)}`; };

/** Adds a project, or changes one. Resolves with its id. */
export function projectForm(p, goals) {
  const title = h('input', { type: 'text', value: p?.title || '', maxlength: 120, required: true, autofocus: true, autocomplete: 'off', placeholder: 'Paint the kitchen' }); const why = h('input', { type: 'text', value: p?.why || '', maxlength: 400, placeholder: 'What will be better when it’s done?' });
  const due = h('input', { type: 'date', value: p?.due || '' }); const known = p?.goal && !goals.some((g) => g.id === p.goal.id) ? [...goals, p.goal] : goals;
  const goal = h('select', {}, h('option', { value: '' }, 'No goal'), known.map((g) => h('option', { value: g.id, selected: g.id === p?.goal?.id }, g.title))); const msg = h('p', { class: 'g-msg bad', role: 'alert', hidden: true });
  let from = null; const will = h('p', { class: 'small muted', role: 'status' }, 'You write the tasks yourself.'); const start = p ? null : choices({ label: 'Start with', options: [['', 'Empty'], ...Object.entries(PROJECTS).map(([k, x]) => [k, x.name])], value: '', cols: 5, onChange: (v) => { const was = PROJECTS[from]?.title; from = v || null; const t = PROJECTS[from]; if (!title.value.trim() || title.value === was) title.value = t?.title || ''; will.textContent = t ? `${t.tasks.length} tasks to begin with: ${t.tasks.slice(0, 4).join(', ')}, and so on.` : 'You write the tasks yourself.'; } });
  return sheet((close) => h('form', { class: 'med-form', onsubmit: async (e) => {
    e.preventDefault(); const v = { title: title.value, why: why.value, due: due.value || null, goalId: goal.value || null };
    try { if (p) { await life.editProject(p.id, v); close(p.id); } else close(from ? await life.projectFrom({ ...v, tasks: PROJECTS[from].tasks }) : await life.addProject(v)); } catch (err) { msg.textContent = reason(err); msg.hidden = false; }
  } }, h('h2', {}, p ? 'Change this project' : 'New project'), start, start ? will : null, field('What is it?', title), field('Why (optional)', why), h('div', { class: 'two' }, field('Finish it by (optional)', due), field('Part of a goal', goal)), msg,
  h('div', { class: 'actions' }, p ? h('button', { class: 'btn danger', type: 'button', style: { marginRight: 'auto' }, onclick: act(async () => { await life.removeProject(p.id); close(); location.hash = '#/life/projects'; undoToast('Project deleted.', () => life.restoreProject(p.id)); }) }, 'Delete') : null, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'), h('button', { class: 'btn primary', type: 'submit' }, p ? 'Save' : 'Create'))), { label: p ? 'Change this project' : 'New project' });
}

const card = (p, today) => h('a', { class: `lg-card project-card ${p.doneAt ? 'over' : ''}`, href: `#/life/projects/${p.id}` }, h('h2', {}, p.title), h('p', { class: 'small muted' }, p.doneAt ? 'Finished' : cap([p.goal && `For “${p.goal.title}”`, dueText(p, today)].filter(Boolean).join(', ')) || p.why),
  h('div', { class: 'grow' }, p.doneAt ? null : p.next ? [h('div', { class: 'label' }, 'Next'), h('div', { class: 'project-next' }, p.next.title), h('ul', { class: 'project-open' }, p.open.slice(1).map((t) => h('li', {}, t)))] : nothing(p.total ? 'Every task is done.' : 'No tasks yet. Open it and write the first one.', null, 'list')),
  h('span', { class: 'meter' }, h('div', { style: { width: `${p.total ? (p.done / p.total) * 100 : 0}%` } })), h('div', { class: 'row small muted', style: { justifyContent: 'space-between' } }, h('span', {}, p.total ? `${p.done} of ${plural(p.total, 'task')}` : ''), h('span', {}, p.minutes ? `${howLong(p.minutes)} of focus` : '')));

export async function renderProjects(view) {
  let gone = false; let sig = ''; let d = null; const make = act(async () => { const id = await projectForm(null, d.goals); if (id) location.hash = `#/life/projects/${id}`; });
  const box = shelf({ minW: 300, height: 210, gap: 16, label: 'Projects', whole: true }); const none = h('section', { class: 'lg-card project-none' }, nothing('Something with more than one step? Keep its tasks, notes, map and time together.', h('button', { class: 'btn primary', type: 'button', onclick: make }, 'Start a project'), 'list'));
  const back = removedPill('projects');
  view.append(h('div', { class: 'life projects fills' }, pageHead('Projects', 'One place for everything about one thing.', goalTabs('projects'), back, pill('New project', make, { ic: 'plus' })), box.el, none));
  async function draw() { const next = await life.projects(); if (gone) return; const now = JSON.stringify(next); back.look(); if (now === sig) return; sig = now; d = next; none.hidden = d.projects.length > 0; box.el.hidden = !d.projects.length; box.show(d.projects, (p) => card(p, d.today), { keep: true }); }
  await draw(); const off = window.api.onLifeChanged(() => draw().catch(() => {}));
  return () => { gone = true; off(); box.stop(); };
}

export async function renderProject(view, params) {
  const id = params.id; let gone = false; let sig = ''; let d = null;
  const page = h('div', { class: 'life project-page fills' }); view.append(page);
  const input = h('input', { type: 'text', placeholder: 'What has to happen?', 'aria-label': 'New task', maxlength: 200 });
  const addForm = h('form', { class: 'quick', onsubmit: act(async (e) => { e.preventDefault(); const t = input.value.trim(); if (!t) return; input.value = ''; await life.addTask(id, t); input.focus(); }) }, input, h('button', { class: 'btn', type: 'submit' }, 'Add'));
  const start = (x) => act(async () => { const t = await life.today(); if (t.focus) { toast('A focus session is already running.'); location.hash = '#/life/focus'; return; } await life.startFocus(x); location.hash = '#/life/focus'; });
  const day = (t) => act(async () => {
    const on = h('input', { type: 'date', value: t.planned || d.today, required: true, autofocus: true });
    const pick = await sheet((close) => h('form', { onsubmit: (e) => { e.preventDefault(); close(on.value); } }, h('h2', {}, t.planned ? 'Another day?' : 'On which day?'), h('p', { class: 'muted' }, `“${t.title}” becomes a plan there. Ticking either one ticks both.`), on, h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'), h('button', { class: 'btn', type: 'button', onclick: () => close(d.today) }, 'Today'), h('button', { class: 'btn primary', type: 'submit' }, 'Plan it'))), { label: 'Plan this task' });
    if (pick) { await life.scheduleTask(t.id, pick); toast(`Planned for ${nice(pick)}.`, 3000); }
  });
  let board = 'board'; try { board = localStorage.getItem('project.view') || 'board'; } catch { /* the board */ }
  const COLS = [['todo', 'To do'], ['doing', 'Doing'], ['done', 'Done']]; const colOf = (t) => (t.done ? 'done' : t.doing ? 'doing' : 'todo');
  const move = (t, col, before = null) => act(async () => { const was = colOf(t); const xs = d.tasks.filter((x) => colOf(x) === was); const after = xs[xs.findIndex((x) => x.id === t.id) + 1]?.id || null; await life.moveTask(t.id, col, before); if (col !== was) undoToast(`${COLS.find(([k]) => k === col)[1]}: ${t.title}`, () => life.moveTask(t.id, was, after)); })();
  /** Drag a card to another column, or up and down in its own. */
  function grab(t, el, e) {
    if (e.button || e.target.closest('button, .check') || e.target === document.activeElement) return; const from = [e.clientX, e.clientY]; let ghost = null; let to = null; const line = h('i', { class: 'drop-line' });
    const go = (ev) => {
      if (!ghost) { if (Math.hypot(ev.clientX - from[0], ev.clientY - from[1]) < 6) return; document.activeElement?.blur(); getSelection().removeAllRanges(); const r = el.getBoundingClientRect(); ghost = el.cloneNode(true); ghost.classList.add('card-ghost'); Object.assign(ghost.style, { width: `${r.width}px`, left: `${r.left}px`, top: `${r.top}px` }); document.body.append(ghost); el.classList.add('lifted'); }
      ghost.style.translate = `${ev.clientX - from[0]}px ${ev.clientY - from[1]}px`; const col = document.elementsFromPoint(ev.clientX, ev.clientY).find((x) => x.dataset?.col); line.remove(); to = null; if (!col) return;
      const next = [...col.querySelectorAll('.task')].find((x) => { const r = x.getBoundingClientRect(); return x !== el && ev.clientY < r.top + r.height / 2; }); col.querySelector('.items').insertBefore(line, next || null); to = [col.dataset.col, next?.dataset.id || null];
    };
    const end = (ok) => { removeEventListener('pointermove', go); removeEventListener('pointerup', up); removeEventListener('pointercancel', no); removeEventListener('keydown', esc, true); ghost?.remove(); line.remove(); el.classList.remove('lifted'); if (ok && ghost && to) move(t, to[0], to[1]); };
    const up = () => end(true); const no = () => end(false); const esc = (ev) => { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); end(false); } };
    addEventListener('pointermove', go); addEventListener('pointerup', up); addEventListener('pointercancel', no); addEventListener('keydown', esc, true);
  }
  const boardRow = (t, first) => { const at = COLS.findIndex(([k]) => k === colOf(t)); const el = row(t, first); el.classList.add('in-board'); el.dataset.id = t.id; el.addEventListener('pointerdown', (e) => grab(t, el, e)); const by = (n, ic) => (COLS[at + n] ? iconButton(ic, `Move “${t.title}” to ${COLS[at + n][1]}`, () => move(t, COLS[at + n][0]), { class: 'icon-btn mini' }) : null); el.append(...[by(-1, 'left'), by(1, 'right')].filter(Boolean)); return el; };
  const row = (t, first) => h('div', { class: `item task ${t.done ? 'done' : ''}` }, checkCircle(`${t.title}, done`, t.done, act((on) => life.editTask(t.id, { done: on }))),
    h('input', { type: 'text', class: 'plain name', value: t.title, 'aria-label': 'Task', maxlength: 200, 'data-keep': t.id, onchange: act((e) => life.editTask(t.id, { title: e.target.value.trim() || t.title })), onkeydown: (e) => { if (e.key === 'Enter') e.target.blur(); } }),
    t.done ? null : [t.planned ? h('button', { class: 'chip', type: 'button', title: 'Move it to another day', onclick: day(t) }, nice(t.planned)) : null, first ? null : iconButton('left', `Do “${t.title}” first`, act(() => life.editTask(t.id, { first: true })), { class: 'icon-btn mini up' }), t.planned ? null : iconButton('calendar', `Plan “${t.title}” on a day`, day(t), { class: 'icon-btn mini' }), !pageOn('focus') ? null : iconButton('play', `Focus on “${t.title}”`, start({ title: t.title, kind: 'task', refId: t.id, plannedMin: 25 }), { class: 'icon-btn mini' })],
    iconButton('close', `Remove “${t.title}”`, act(async () => { const r = await life.removeTask(t.id); undoToast('Removed.', () => life.restoreTask(r)); }), { class: 'icon-btn mini' }));
  function paint() {
    const open = d.tasks.filter((t) => !t.done); const done = d.tasks.filter((t) => t.done);
    const facts = [d.doneAt ? 'Finished' : cap(dueText(d, d.today)), d.why].filter(Boolean).join('. ');
    fill(page, h('a', { class: 'back small', href: '#/life/projects' }, '← Projects'),
      pageHead(d.title, facts || (d.total ? `${d.done} of ${plural(d.total, 'task')} done` : 'Write down the first steps.'), d.total ? ring(d.done / d.total, 'Progress', h('div', { class: 'figure' }, String(Math.round((d.done / d.total) * 100))), h('div', { class: 'label' }, '%')) : null,
        d.doneAt || !pageOn('focus') ? null : pill('Focus on it', start({ title: d.title, kind: 'project', refId: id, plannedMin: 25 }), { ic: 'play' }), pill('Change', () => projectForm(d, d.goals)), pill(d.doneAt ? 'Not finished yet' : 'Finished', act(async () => { await life.editProject(id, { done: !d.doneAt }); if (!d.doneAt) toast(`“${d.title}” is finished.`, 4000); }))),
      h('div', { class: `project-grid ${d.days.some((x) => x.min) ? '' : 'no-time'}` }, h('section', { class: 'lg-card project-tasks' }, h('header', { class: 'row', style: { justifyContent: 'space-between' } }, h('h2', {}, 'Tasks'), d.total ? h('span', { class: 'label' }, `${d.done} of ${d.total}`) : null, segmented({ label: 'Show tasks as', options: [['board', 'Board'], ['list', 'List']], value: board, onChange: (v) => { board = v; try { localStorage.setItem('project.view', v); } catch { /* fine */ } paint(); } })), addForm,
        board === 'list' ? h('div', { class: 'items' }, open.map((t, i) => row(t, i === 0)), done.map((t) => row(t, true))) : h('div', { class: 'task-board' }, COLS.map(([k, name]) => { const xs = d.tasks.filter((t) => colOf(t) === k); return h('section', { class: 'task-col', 'data-col': k, 'aria-label': name }, h('h3', {}, name, h('span', { class: 'label' }, xs.length ? String(xs.length) : '')), h('div', { class: 'items' }, xs.length ? xs.map((t, i) => boardRow(t, k !== 'todo' || i === 0)) : h('p', { class: 'small muted' }, k === 'todo' ? 'Nothing left here.' : 'Drag a task here.'))); }))),
        h('section', { class: 'lg-card project-time' }, h('header', { class: 'row', style: { justifyContent: 'space-between' } }, h('h2', {}, 'Focus time'), d.minutes ? h('span', { class: 'label' }, `${howLong(d.minutes)} in all, ${d.week ? howLong(d.week) : 'nothing'} this week`) : null), d.days.some((x) => x.min) ? barsChart(d.days.map((x) => ({ label: nice(x.date), short: x.date.slice(8), value: x.min })), { format: (v) => `${v} min`, ariaLabel: 'Focused minutes on this project, last two weeks' }) : h('p', { class: 'muted small' }, d.minutes ? 'Nothing in the last two weeks.' : 'Start a focus session on a task and its time adds up here.')),
        h('section', { class: 'lg-card' }, h('h2', {}, 'Notes and map'), aboutRow('project', id, d.title), h('div', { class: 'chips' }, h('a', { class: 'chip', href: `#/life/projects/${id}/map` }, icon('maps'), d.ideas ? ` Its map, ${plural(d.ideas, 'idea')}` : ' Draw a map')), d.goal ? h('p', { class: 'small muted', style: { margin: '12px 0 0' } }, 'Part of ', h('a', { href: `#/life/year/goal/${d.goal.id}` }, d.goal.title), '.') : null)));
  }
  async function draw() {
    let next; try { next = await life.project(id); } catch (err) { if (!gone) fill(page, h('section', { class: 'lg-card project-none' }, nothing(reason(err), h('a', { class: 'btn', href: '#/life/projects' }, 'All projects')))); return; }
    if (gone) return; const now = JSON.stringify(next); if (now === sig) return;
    const a = document.activeElement; if (page.contains(a) && a.classList.contains('plain') && a.value !== a.defaultValue) return; // still typing
    const inAdd = a === input; const label = page.contains(a) ? a.getAttribute('aria-label') : null; const top = page.querySelector('.project-tasks .items')?.scrollTop || 0;
    sig = now; d = next; paint(); if (top) page.querySelector('.project-tasks .items').scrollTop = top;
    if (inAdd) input.focus(); else if (label) [...page.querySelectorAll('[aria-label]')].find((x) => x.getAttribute('aria-label') === label)?.focus({ preventScroll: true });
  }
  await draw(); const off = window.api.onLifeChanged(() => draw().catch(() => {}));
  return () => { gone = true; off(); };
}
