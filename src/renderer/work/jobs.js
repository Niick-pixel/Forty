// Every application, as a board you drag on or as a list you can search.
import { h, fill, plural } from '../ui/dom.js';
import { iconButton, nothing, pill, segmented } from '../ui/kit.js';
import { icon } from '../ui/icons.js';
import { pageHead } from '../ui/board.js';
import { shelf } from '../ui/pages.js';
import { STAGES, ENDS, payText, stageName, isEnd } from '../../shared/work.js';
import { work, live, moveTo, moveSheet, stageChip, dueChip, whereText, short, ago, when, act } from './parts.js';
import { jobForm } from './job-form.js';

const keep = { get: (k, d) => { try { return localStorage.getItem(`work.${k}`) || d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(`work.${k}`, v); } catch { /* fine */ } } };
const byNew = (a, b) => b.star - a.star || (b.since || '').localeCompare(a.since || '') || b.createdAt - a.createdAt;

export async function renderJobs(view, params) {
  let d = null; let mode = params.get('show') ? 'list' : keep.get('view', 'board'); let show = params.get('show') || keep.get('show', 'all'); let sort = keep.get('sort', 'new'); let find = '';
  const add = act(async () => { const id = await jobForm(); if (id) location.hash = `#/work/job/${id}`; });
  const head = h('div', { class: 'head-slot' }); const body = h('div', { class: 'jobs-body' }); view.append(h('div', { class: 'life work fills' }, head, body));
  const views = segmented({ label: 'Show as', options: [['board', 'Board'], ['list', 'List']], value: mode, onChange: (v) => { mode = v; keep.set('view', v); paint(); } });
  const chase = pill('', () => { show = 'due'; mode = 'list'; views.set('list'); paint(); }, { ic: 'bell', cls: 'now' }); const sub = h('span', {});
  head.append(pageHead('Applications', sub, views, chase)); let rows = null;

  /** Drag a card to another column, or onto how it ended. */
  function grab(j, el, e) {
    if (e.button || e.target.closest('button')) return; const from = [e.clientX, e.clientY]; let ghost = null; let to = null;
    const go = (ev) => {
      if (!ghost) { if (Math.hypot(ev.clientX - from[0], ev.clientY - from[1]) < 6) return; getSelection().removeAllRanges(); const r = el.getBoundingClientRect(); ghost = el.cloneNode(true); ghost.classList.add('card-ghost'); Object.assign(ghost.style, { width: `${r.width}px`, left: `${r.left}px`, top: `${r.top}px` }); document.body.append(ghost); el.classList.add('lifted'); body.classList.add('dragging'); }
      ghost.style.translate = `${ev.clientX - from[0]}px ${ev.clientY - from[1]}px`; const over = document.elementsFromPoint(ev.clientX, ev.clientY).find((x) => x.dataset?.stage); if (over !== to) { to?.classList.remove('over'); over?.classList.add('over'); to = over || null; }
    };
    const end = (ok) => { removeEventListener('pointermove', go); removeEventListener('pointerup', up); removeEventListener('pointercancel', no); removeEventListener('keydown', esc, true); ghost?.remove(); el.classList.remove('lifted'); body.classList.remove('dragging'); to?.classList.remove('over'); if (ghost) { const eat = (c) => { c.preventDefault(); c.stopPropagation(); }; addEventListener('click', eat, { capture: true, once: true }); setTimeout(() => removeEventListener('click', eat, true), 60); } if (ok && ghost && to) act(moveTo)(j, to.dataset.stage); };
    const up = (ev) => { if (ghost) go(ev); end(true); }; const no = () => end(false); const esc = (ev) => { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); end(false); } };
    addEventListener('pointermove', go); addEventListener('pointerup', up); addEventListener('pointercancel', no); addEventListener('keydown', esc, true);
  }
  const line = (j) => (j.next ? h('span', { class: 'due d-next' }, `${j.next.name} ${when(j.next, d.today)}`) : dueChip(j.due) || (j.stage === 'saved' && j.deadline ? h('span', { class: `due ${j.deadline < d.today ? '' : 'd-followup'}` }, j.deadline < d.today ? 'Closed' : `Closes ${ago(j.deadline, d.today)}`) : null));
  const card = (j) => { const el = h('article', { class: 'job-card' }, h('a', { href: `#/work/job/${j.id}`, draggable: 'false' }, h('b', {}, j.company), h('span', {}, j.title)), h('div', { class: 'small muted' }, [whereText(j) || payText(j.pay), ago(j.since, d.today)].filter(Boolean).join(' · ')), line(j), j.star ? h('span', { class: 'starred', title: 'You want this one' }, icon('star')) : null, iconButton('more', `Move ${j.title} at ${j.company}`, () => act(moveSheet)(j), { class: 'icon-btn mini' })); el.addEventListener('pointerdown', (e) => grab(j, el, e)); return el; };

  function board() {
    const open = d.jobs.filter((j) => !isEnd(j.stage)).sort(byNew);
    const hint = { saved: 'Jobs you may apply for.', applied: 'Drop a job here once you applied.', screening: 'A first call or a test.', interview: 'They want to meet you.', offer: 'Yours if you want it.' };
    fill(body, h('section', { class: 'lg-card jobs-card' }, h('div', { class: 'job-board' }, STAGES.map(([id, name]) => { const xs = open.filter((j) => j.stage === id); return h('section', { class: 'job-col', 'data-stage': id, 'aria-label': `${name}, ${xs.length}` }, h('h2', {}, name, h('span', { class: 'label' }, xs.length ? String(xs.length) : '')), h('div', { class: 'job-cards', 'data-scroll': id }, xs.length ? xs.map(card) : h('p', { class: 'small muted' }, hint[id]))); })),
      h('div', { class: 'job-ends', role: 'group', 'aria-label': 'Finished' }, ENDS.map(([id, name]) => { const n = d.jobs.filter((j) => j.stage === id).length; return h('button', { type: 'button', class: `s-${id}`, 'data-stage': id, onclick: () => { show = id; mode = 'list'; views.set('list'); paint(); } }, h('span', { class: 'figure' }, String(n)), h('span', {}, name)); }))));
  }

  const SHOW = [['all', 'All of them'], ['open', 'Still open'], ['due', 'Waiting for a word from you'], ...STAGES, ...ENDS]; const SORT = { new: ['Newest first', byNew], applied: ['Applied last', (a, b) => (b.appliedOn || '').localeCompare(a.appliedOn || '')], company: ['Company A to Z', (a, b) => a.company.localeCompare(b.company)], pay: ['Pay, highest first', (a, b) => (b.pay.max || b.pay.min || 0) * WEIGHT[b.pay.per || 'year'] - (a.pay.max || a.pay.min || 0) * WEIGHT[a.pay.per || 'year']] }; const WEIGHT = { hour: 2080, day: 260, month: 12, year: 1 };
  if (!SHOW.some(([k]) => k === show)) show = 'all'; if (!SORT[sort]) sort = 'new';
  const row = (j) => h('a', { class: 'job-row', href: `#/work/job/${j.id}` }, h('span', { class: 'who' }, h('b', {}, j.star ? icon('star') : null, j.company), h('span', {}, j.title)), stageChip(j.stage), h('span', { class: 'small' }, j.appliedOn ? `Applied ${short(j.appliedOn)}` : `Saved ${short(j.since)}`), h('span', { class: 'small muted more1' }, whereText(j)), h('span', { class: 'small muted more2' }, payText(j.pay)), h('span', { class: 'small muted more2' }, j.source), line(j) || h('span', { class: 'small muted' }, isEnd(j.stage) ? `${short(j.since)}${j.reason ? `, ${j.reason.toLowerCase()}` : ''}` : ''));
  let box = null; const pickShow = h('select', { 'aria-label': 'Which ones', onchange: () => { show = pickShow.value; keep.set('show', show === 'due' ? 'all' : show); list(); } }, SHOW.map(([v, t]) => h('option', { value: v }, t))); const pickSort = h('select', { 'aria-label': 'Order', onchange: () => { sort = pickSort.value; keep.set('sort', sort); list(); } }, Object.entries(SORT).map(([v, [t]]) => h('option', { value: v }, t)));
  const search = h('input', { type: 'text', placeholder: 'Company, job, place or source', 'aria-label': 'Filter the list', oninput: () => { find = search.value; list(); } }); const count = h('span', { class: 'label', role: 'status' });
  function list(again = false) {
    if (!box?.el.isConnected) { box?.stop(); box = shelf({ minW: 4000, height: 50, gap: 4, label: 'Applications' }); box.el.classList.add('job-rows'); fill(body, h('section', { class: 'lg-card jobs-card' }, h('div', { class: 'job-tools' }, search, pickShow, pickSort, count), box.el)); }
    pickShow.value = show; pickSort.value = sort; const w = find.toLowerCase().split(/\s+/).filter(Boolean);
    const xs = d.jobs.filter((j) => (show === 'all' || (show === 'open' ? !isEnd(j.stage) : show === 'due' ? j.due : j.stage === show)) && w.every((x) => `${j.company} ${j.title} ${j.place} ${j.source} ${stageName(j.stage)}`.toLowerCase().includes(x))).sort(SORT[sort][1]);
    count.textContent = plural(xs.length, 'job'); if (rows) rows.remove(); rows = xs.length ? null : nothing(show === 'due' ? 'Nobody is waiting for a word from you.' : 'No job matches this.', h('button', { class: 'btn small', type: 'button', onclick: () => { show = 'all'; find = ''; search.value = ''; list(); } }, 'Show all')); box.show(xs, row, { keep: again }); if (rows) box.el.after(rows); box.el.hidden = !xs.length;
  }
  function paint(again = false) {
    const due = d.jobs.filter((j) => j.due).length; const live = d.jobs.filter((j) => !isEnd(j.stage) && j.stage !== 'saved').length; const next = d.jobs.filter((j) => j.next).length;
    sub.textContent = !d.jobs.length ? 'Every job you apply for, and what became of it.' : [live ? `${live} open` : 'None open', next && `${plural(next, 'interview')} coming up`].filter(Boolean).join(', '); chase.hidden = !due; chase.lastChild.textContent = `${due} to follow up`; views.hidden = !d.jobs.length; const bar = views.closest('.toolbar'); if (bar) bar.hidden = !d.jobs.length;
    if (!d.jobs.length) { box?.stop(); box = null; fill(body, h('section', { class: 'lg-card jobs-card' }, nothing('Paste the link of a job you applied for. Forty keeps the advert, the date and every step after it.', h('div', { class: 'row', style: { justifyContent: 'center' } }, h('button', { class: 'btn primary', type: 'button', onclick: add }, 'Add your first job'), h('a', { class: 'btn', href: '#/settings/work' }, 'Bring in a list')), 'list'))); return; }
    if (mode === 'board') { box?.stop(); box = null; board(); } else list(again);
  }
  const stop = await live(body, () => work.page(), (x) => { d = x; paint(true); });
  return () => { stop(); box?.stop(); };
}
