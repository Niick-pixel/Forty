// Every application: a first page to start from, a board you drag on, or a list you can sort and search.
import { h, fill, plural } from '../ui/dom.js';
import { iconButton, nothing, ring, segmented, choices } from '../ui/kit.js';
import { icon } from '../ui/icons.js';
import { pageHead } from '../ui/board.js';
import { shelf } from '../ui/pages.js';
import { weekSpark } from '../ui/charts.js';
import { deck, flip } from '../ui/deck.js';
import { calm } from '../ui/glass/quality.js';
import { STAGES, ENDS, payText, stageName, isEnd, pressing } from '../../shared/work.js';
import { addDays, daysBetween, weekStart } from '../../shared/recurrence.js';
import { work, live, moveTo, moveSheet, stageChip, stepChip, stepOf, mark, fitBar, whereText, short, ago, when, act, undoToast, toast, cap } from './parts.js';
import { jobForm, landing } from './job-form.js';
import { bringList } from './settings.js';

const keep = { get: (k, d) => { try { return localStorage.getItem(`work.${k}`) || d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(`work.${k}`, v); } catch { /* fine */ } } };
const byNew = (a, b) => b.star - a.star || (b.since || '').localeCompare(a.since || '') || b.createdAt - a.createdAt;
const YEAR = { hour: 2080, day: 260, month: 12, year: 1 }; const yearly = (j) => (j.pay.max ?? j.pay.min ?? 0) * YEAR[j.pay.per || 'year'];
const SOFT = 'cubic-bezier(.2, 1.12, .32, 1)';

export async function renderJobs(view, params) {
  let d = null; let mode = params.get('show') ? 'list' : keep.get('view', 'board'); let show = params.get('show') || keep.get('show', 'open'); let [by, down] = keep.get('by', 'date down').split(' '); let find = ''; const picked = new Set(); let stepAt = 0; let box = null; let fly = null;
  const add = act(async () => { await jobForm(); });
  const head = h('div', { class: 'head-slot' }); const body = h('div', { class: 'jobs-body' }); view.append(h('div', { class: 'life work fills' }, head, body));
  const views = segmented({ label: 'Show as', options: [['board', 'Board'], ['list', 'List']], value: mode, onChange: (v) => { mode = v; keep.set('view', v); redraw(); } }); const sub = h('span', {}); head.append(pageHead('Applications', sub, views));

  // --- the four numbers

  function numbers() {
    const t = d.today; const sent = d.jobs.filter((j) => j.appliedOn); const open = d.jobs.filter((j) => j.step); const now = open.map((j) => [pressing(j.step), j]).filter(([p]) => p !== null).sort(([p, a], [q, b]) => p - q || b.star - a.star || (a.step.on || '').localeCompare(b.step.on || '')).map(([, j]) => j);
    const rest = open.filter((j) => j.step.kind === 'wait' && j.step.on).sort((a, b) => a.step.on.localeCompare(b.step.on)); const todo = now.length ? now : rest.slice(0, 1);
    const page = (j) => { const s = stepOf(j, t); return h('div', { class: 'num-in' }, mark(j.company, 'mid'), h('div', { class: 'num-say' }, h('h2', {}, s.wait ? 'Nothing to do now' : s.title), h('b', {}, h('a', { href: `#/work/job/${j.id}` }, j.company)), h('p', { class: 'small muted' }, s.text)), s.label ? h('div', { class: 'num-do' }, h('button', { class: 'btn small primary', type: 'button', onclick: s.go }, s.label), s.later ? h('button', { class: 'btn small ghost', type: 'button', onclick: s.later }, 'In a week') : null) : null); };
    const next = d.jobs.filter((j) => j.next).map((j) => ({ ...j.next, j })).sort((a, b) => `${a.date}${a.time || '99'}`.localeCompare(`${b.date}${b.time || '99'}`))[0]; const away = next ? daysBetween(t, next.date) : null;
    const answered = sent.filter((j) => j.answeredOn).length; const mon = weekStart(t); const weeks = Array.from({ length: 8 }, (_, i) => { const a = addDays(mon, -7 * (7 - i)); const n = sent.filter((j) => j.appliedOn >= a && j.appliedOn <= addDays(a, 6)).length; return { value: n, label: `Week of ${short(a)}: ${n}` }; });
    const r = (v, label, ...c) => { const x = ring(v, label, ...c); return x; };
    return h('div', { class: 'job-nums' },
      h('section', { class: 'lg-card num-step' }, todo.length ? deck('Next step', todo, page, { at: stepAt, onAt: (i) => { stepAt = i; } }) : h('div', { class: 'num-in' }, h('span', { class: 'num-ic' }, icon('check')), h('div', { class: 'num-say' }, h('h2', {}, 'Next step'), h('b', {}, 'Nothing to do'), h('p', { class: 'small muted' }, open.length ? 'Everything is sent or has a date.' : 'Paste the next job when you find one.')))),
      h('section', { class: 'lg-card' }, h('div', { class: 'num-in' }, next ? r(1 - Math.min(7, away) / 7, `Interview ${ago(next.date, t)}`, h('b', { class: 'figure' }, String(away)), h('span', { class: 'small' }, away === 1 ? 'day' : 'days')) : h('span', { class: 'num-ic off' }, icon('interviews')), h('div', { class: 'num-say' }, h('h2', {}, 'Next interview'), next ? [h('b', {}, h('a', { href: `#/work/interviews?id=${next.id}` }, next.j.company)), h('p', { class: 'small muted' }, `${cap(when(next, t))}, ${next.name.toLowerCase()}`)] : [h('b', {}, 'None planned'), h('p', { class: 'small muted' }, 'When they write, put the day on the job.')]))),
      h('section', { class: 'lg-card' }, h('div', { class: 'num-in' }, r(sent.length >= 10 ? answered / sent.length : 0, 'Answered', sent.length >= 10 ? h('b', { class: 'figure' }, `${Math.round((answered / sent.length) * 100)}%`) : h('b', { class: 'figure' }, String(answered))), h('div', { class: 'num-say' }, h('h2', {}, 'Answered'), h('b', {}, `${answered} of ${sent.length}`), h('p', { class: 'small muted' }, sent.length >= 10 ? 'of all you sent' : 'A rate shows from 10 on.')))),
      h('section', { class: 'lg-card' }, h('div', { class: 'num-in' }, h('div', { class: 'num-bars' }, weekSpark(weeks, `Sent each week, the last eight: ${weeks.map((w) => w.value).join(', ')}`)), h('div', { class: 'num-say' }, h('h2', {}, 'This week'), h('b', {}, `${weeks[7].value} sent`), h('p', { class: 'small muted' }, `${weeks[6].value} last week`)))));
  }

  // --- the board

  const card = (j) => {
    const chip = stepChip(j, d.today); const pay = payText(j.pay);
    const el = h('article', { class: 'job-card', 'data-id': j.id, 'data-flip': j.id }, mark(j.company), h('a', { href: `#/work/job/${j.id}`, draggable: 'false' }, h('b', {}, j.company), h('span', {}, j.title)),
      h('div', { class: 'job-line small muted' }, h('span', {}, [j.place || (j.mode && whereText(j)), pay].filter(Boolean).join(' · ') || j.source || ago(j.since, d.today)), j.stage === 'applied' ? h('span', {}, `${daysBetween(j.appliedOn || j.since, d.today)} d`) : null),
      j.fit || chip ? h('div', { class: 'job-foot' }, fitBar(j.fit), chip) : null, h('div', { class: 'job-btns' }, j.star ? h('span', { class: 'starred', title: 'You want this one' }, icon('star')) : null, iconButton('more', `Move ${j.title} at ${j.company}`, () => act(moveSheet)(j), { class: 'icon-btn mini' })));
    el.addEventListener('pointerdown', (e) => grab(j, el, e)); return el;
  };

  /** Drag a card to another column, or onto how it ended. It lifts, neighbours make room, and it lands where you let go. */
  function grab(j, el, e) {
    if (e.button || e.target.closest('button')) return; const from = [e.clientX, e.clientY]; let ghost = null; let to = null; let last = e.clientX; let tilt = 0; const gap = h('div', { class: 'job-gap' }); let r0 = null;
    const lift = () => {
      getSelection().removeAllRanges(); r0 = el.getBoundingClientRect(); ghost = el.cloneNode(true); ghost.classList.add('card-ghost'); ghost.removeAttribute('data-flip'); Object.assign(ghost.style, { width: `${r0.width}px`, height: `${r0.height}px`, left: `${r0.left}px`, top: `${r0.top}px` }); document.body.append(ghost); el.classList.add('lifted'); body.classList.add('dragging'); gap.style.setProperty('--tall', `${r0.height}px`);
    };
    const go = (ev) => {
      if (!ghost) { if (Math.hypot(ev.clientX - from[0], ev.clientY - from[1]) < 6) return; lift(); }
      tilt = tilt * .8 + Math.max(-3, Math.min(3, (ev.clientX - last) * .35)) * .2; last = ev.clientX; ghost.style.translate = `${ev.clientX - from[0]}px ${ev.clientY - from[1]}px`; ghost.style.rotate = calm.matches ? '' : `${tilt.toFixed(2)}deg`;
      const over = document.elementsFromPoint(ev.clientX, ev.clientY).find((x) => x.dataset?.stage); if (over === to) return; to?.classList.remove('over'); to = over || null; to?.classList.add('over');
      const lane = to?.querySelector('.job-cards'); if (lane && to.dataset.stage !== j.stage) { gap.remove(); const at = j.star ? null : [...lane.querySelectorAll('.job-card')].find((x) => !x.querySelector('.starred')); const first = j.star ? lane.firstChild : at || null; lane.insertBefore(gap, first); void gap.offsetHeight; gap.classList.add('on'); } else { gap.classList.remove('on'); }
    };
    const home = () => { const g = ghost; if (!g) return; el.classList.remove('lifted'); if (calm.matches) { g.remove(); return; } el.style.visibility = 'hidden'; const a = g.style.translate; g.style.translate = '0 0'; g.style.rotate = ''; g.animate([{ translate: a }, { translate: '0 0' }], { duration: 300, easing: SOFT }).finished.catch(() => {}).then(() => { g.remove(); el.style.visibility = ''; }); };
    const end = async (ok) => {
      removeEventListener('pointermove', go); removeEventListener('pointerup', up); removeEventListener('pointercancel', no); removeEventListener('keydown', esc, true); to?.classList.remove('over'); if (!ghost) return;
      const eat = (c) => { c.preventDefault(); c.stopPropagation(); }; addEventListener('click', eat, { capture: true, once: true }); setTimeout(() => removeEventListener('click', eat, true), 60);
      const stage = ok && to?.dataset.stage; if (!stage || stage === j.stage) { gap.remove(); body.classList.remove('dragging'); home(); return; }
      const g = ghost; fly = { id: j.id, rect: g.getBoundingClientRect() }; g.style.opacity = '.92'; const moved = await act(moveTo)(j, stage); body.classList.remove('dragging'); gap.remove();
      if (moved) { g.remove(); if (stage === 'offer' && !calm.matches) wave(); } else { fly = null; home(); }
    };
    const up = (ev) => { if (ghost) go(ev); end(true); }; const no = () => end(false); const esc = (ev) => { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); end(false); } };
    addEventListener('pointermove', go); addEventListener('pointerup', up); addEventListener('pointercancel', no); addEventListener('keydown', esc, true);
  }
  function wave() { const w = h('i', { class: 'offer-wave', 'aria-hidden': 'true' }); body.querySelector('.board-card')?.append(w); w.animate([{ transform: 'translateX(-60%)', opacity: 0 }, { opacity: 1, offset: .3 }, { transform: 'translateX(160%)', opacity: 0 }], { duration: 1200, easing: 'ease-in-out' }).finished.catch(() => {}).then(() => w.remove()); }

  /** Arrows go from card to card, M opens “Move to”. */
  function keys(e) {
    const el = document.activeElement?.closest('.job-card'); if (!el || e.ctrlKey || e.altKey || e.metaKey) return; const lanes = [...body.querySelectorAll('.job-col')].map((c) => [...c.querySelectorAll('.job-card')]); const c = lanes.findIndex((l) => l.includes(el)); const i = lanes[c]?.indexOf(el); let to = null;
    if (e.key === 'ArrowDown') to = lanes[c][i + 1]; else if (e.key === 'ArrowUp') to = lanes[c][i - 1]; else if (e.key === 'ArrowRight') to = lanes.slice(c + 1).find((l) => l.length)?.at(0); else if (e.key === 'ArrowLeft') to = lanes.slice(0, c).findLast((l) => l.length)?.at(0); else if (e.key.toLowerCase() === 'm') { e.preventDefault(); act(moveSheet)(d.jobs.find((j) => j.id === el.dataset.id)); return; } else return;
    e.preventDefault(); to?.querySelector('a').focus();
  }
  body.addEventListener('keydown', keys);

  /** What has a day in the next two weeks. */
  function soon() {
    const days = Array.from({ length: 14 }, (_, i) => addDays(d.today, i)); const on = new Map(days.map((x) => [x, []]));
    for (const j of d.jobs) { if (j.next && on.has(j.next.date)) on.get(j.next.date).push({ j, cls: 'talk', text: `${j.next.time || ''} ${j.company}`.trim(), tip: `${j.next.name} with ${j.company}`, href: `#/work/interviews?id=${j.next.id}` }); if (['saved', 'offer'].includes(j.stage) && j.deadline && on.has(j.deadline)) on.get(j.deadline).push({ j, cls: 'close', text: `${j.company} ${j.stage === 'offer' ? 'waits' : 'closes'}`, tip: j.stage === 'offer' ? `${j.company} wants your answer` : `Last day to apply at ${j.company}` }); if (j.step?.kind === 'wait' && on.has(j.step.on)) on.get(j.step.on).push({ j, cls: 'ask', text: `Ask ${j.company}`, tip: `Follow up with ${j.company} if they stay silent` }); }
    const n = [...on.values()].reduce((a, x) => a + x.length, 0); if (!n) return null;
    return h('section', { class: 'lg-card next-card' }, h('header', {}, h('h2', {}, 'The next two weeks'), h('span', { class: 'label soon-key' }, h('i', { class: 'talk' }), 'interview', h('i', { class: 'close' }), 'last day', h('i', { class: 'ask' }), 'time to ask')),
      h('ol', { class: 'soon', style: { gridTemplateColumns: days.map((x) => (on.get(x).length ? 'minmax(0, 1.7fr)' : 'minmax(0, .8fr)')).join(' ') } }, days.map((x, i) => { const xs = on.get(x); const day = new Date(`${x}T12:00`); return h('li', { class: `${i === 0 ? 'today' : ''} ${[0, 6].includes(day.getDay()) ? 'off' : ''} ${xs.length ? '' : 'free'}`.trim().replace(/ +/g, ' ') || null }, h('span', { class: 'soon-day' }, h('b', { class: 'figure' }, String(day.getDate())), h('span', {}, i === 0 ? 'Today' : day.toLocaleDateString('en', { weekday: 'short' }))), xs.slice(0, 2).map((y) => h('a', { class: `soon-it ${y.cls}`, href: y.href || `#/work/job/${y.j.id}`, title: y.tip }, y.text)), xs.length > 2 ? h('span', { class: 'label' }, `and ${xs.length - 2} more`) : null); })));
  }

  function board() {
    const moved = flip(body); const down0 = [...body.querySelectorAll('[data-scroll]')].map((x) => [x.dataset.scroll, x.scrollTop]);
    const open = d.jobs.filter((j) => !isEnd(j.stage)).sort(byNew); const hint = { saved: 'Jobs you may apply for', applied: 'Sent, waiting for a word', screening: 'A first call or a test', interview: 'They want to meet you', offer: 'Yours if you want it' }; const over = d.jobs.filter((j) => isEnd(j.stage)).length; const most = Math.max(1, open.length);
    fill(body, numbers(), h('section', { class: 'lg-card board-card' }, h('div', { class: 'job-board' }, STAGES.map(([id, name]) => { const xs = open.filter((j) => j.stage === id); return h('section', { class: `job-col c-${id} ${xs.length ? '' : 'empty'} ${xs.length && xs.length < 4 ? 'roomy' : ''}`.replace(/ +/g, ' ').trim(), 'data-stage': id, 'aria-label': `${name}, ${xs.length}` }, h('h2', { style: { '--share': `${(xs.length / most) * 100}%` } }, name, h('span', { class: 'figure' }, xs.length ? String(xs.length) : '')), h('div', { class: 'job-cards', 'data-scroll': id }, xs.length ? xs.map(card) : h('p', { class: 'small muted' }, hint[id]))); })),
      h('div', { class: `job-ends ${over ? '' : 'none'}`.trim(), role: 'group', 'aria-label': 'Finished' }, ENDS.map(([id, name]) => { const n = d.jobs.filter((j) => j.stage === id).length; return h('button', { type: 'button', class: `s-${id}`, 'data-stage': id, onclick: () => { show = id; mode = 'list'; views.set('list'); redraw(); } }, h('b', { class: 'figure' }, String(n)), h('span', {}, name)); }))), soon());
    for (const [k, y] of down0) { const x = body.querySelector(`[data-scroll="${k}"]`); if (x) x.scrollTop = y; }
    const land = landing.take(d.jobs); const x = land || fly; fly = null; const el = x && body.querySelector(`[data-flip="${CSS.escape(x.id)}"]`); el?.scrollIntoView({ block: 'nearest' }); moved(el ? { [x.id]: x.rect } : {}); if (el && land) el.classList.add('landed');
  }

  // --- the list

  const SHOW = () => [['open', 'Open', (j) => !isEnd(j.stage)], ['saved', 'Saved', (j) => j.stage === 'saved'], ['due', 'Waiting for you', (j) => pressing(j.step) !== null], ['over', 'Finished', (j) => isEnd(j.stage)], ['all', 'All', () => true]];
  const COLS = { company: ['Company', (a, b) => a.company.localeCompare(b.company)], stage: ['Stands at', (a, b) => [...STAGES, ...ENDS].findIndex(([k]) => k === a.stage) - [...STAGES, ...ENDS].findIndex(([k]) => k === b.stage)], date: ['Last step', (a, b) => (a.since || '').localeCompare(b.since || '') || a.createdAt - b.createdAt], place: ['Place', (a, b) => whereText(a).localeCompare(whereText(b)), 'more1'], pay: ['Pay', (a, b) => yearly(a) - yearly(b), 'more2'], source: ['Found on', (a, b) => a.source.localeCompare(b.source), 'more2'] };
  if (![...SHOW().map(([k]) => k), ...[...STAGES, ...ENDS].map(([k]) => k)].includes(show)) show = 'open'; if (!COLS[by]) by = 'date';
  const search = h('input', { type: 'text', placeholder: 'Company, job, place or source', 'aria-label': 'Filter the list', oninput: () => { find = search.value; if (find.trim() && show === 'open') show = 'all'; list(); } }); let bar = null; let foot = null; let tools = null; let heads = null; let none = null; let stars = false;
  const row = (j) => h('div', { class: `job-row ${picked.has(j.id) ? 'picked' : ''}`.trim(), 'data-id': j.id }, h('input', { type: 'checkbox', class: 'check pick', checked: picked.has(j.id), 'aria-label': `Choose ${j.company}, ${j.title}`, onclick: (e) => { e.stopPropagation(); choose(j.id, e.target.checked, e.shiftKey); } }), mark(j.company), h('a', { class: 'who', href: `#/work/job/${j.id}` }, h('b', {}, j.company), h('span', {}, j.title)), h('span', { class: 'star-cell' }, j.star ? icon('star') : null), stageChip(j.stage), h('span', { class: 'small' }, short(j.since)), h('span', { class: 'small muted more1' }, whereText(j)), h('span', { class: 'small muted more2' }, payText(j.pay)), h('span', { class: 'small muted more2' }, j.source), stepChip(j, d.today) || fitBar(j.fit) || h('span', { class: 'small muted' }, isEnd(j.stage) ? j.reason : ''));
  let shown = []; let lastPick = null;
  function choose(id, on, span) { const ids = shown.map((j) => j.id); const [a, b] = span && lastPick ? [ids.indexOf(lastPick), ids.indexOf(id)].sort((x, y) => x - y) : [ids.indexOf(id), ids.indexOf(id)]; for (const x of ids.slice(Math.max(0, a), b + 1)) if (on) picked.add(x); else picked.delete(x); lastPick = id; for (const el of body.querySelectorAll('.job-row')) { const y = picked.has(el.dataset.id); el.classList.toggle('picked', y); el.querySelector('.pick').checked = y; } tray(); }
  function tray() {
    foot.classList.toggle('on', picked.size > 0); if (!picked.size) return; const name = plural(picked.size, 'job');
    fill(foot, h('b', {}, `${name} chosen`), choices({ label: `Move ${name} to`, cols: 9, clear: true, options: [...STAGES, ...ENDS], onChange: act(async (_v, to) => { const back = []; for (const id of picked) { const m = await work.move(id, to, {}); if (m) back.push(m); } picked.clear(); tray(); if (back.length) undoToast(`${plural(back.length, 'job')} moved to ${stageName(to)}.`, async () => { for (const m of back) await work.undoMove(m); }); else toast('They were there already.'); }) }), h('button', { class: 'btn small', type: 'button', onclick: () => { picked.clear(); for (const el of body.querySelectorAll('.job-row')) { el.classList.remove('picked'); el.querySelector('.pick').checked = false; } tray(); } }, 'Let go'));
  }
  function list(again = false) {
    if (!box?.el.isConnected) {
      box?.stop(); box = shelf({ minW: 4000, height: 54, gap: 3, label: 'Applications' }); box.el.classList.add('job-rows'); bar = choices({ label: 'Which ones', cols: 5, clear: true, options: [['open', 'Open']], onChange: (v, x) => { show = x; bar.value = x; keep.set('show', show === 'due' ? 'open' : show); list(); } }); foot = h('div', { class: 'pick-tray', role: 'region', 'aria-label': 'What to do with the chosen ones' });
      const star = h('button', { class: 'icon-btn', type: 'button', title: 'Only the ones you want most', 'aria-label': 'Only starred', 'aria-pressed': 'false', onclick: () => { stars = !stars; star.setAttribute('aria-pressed', String(stars)); list(); } }, icon('star')); tools = h('div', { class: 'job-tools' }, bar, search, star);
      heads = h('div', { class: 'job-heads' }); none = h('div', { class: 'job-none' }); fill(body, numbers(), h('section', { class: 'lg-card jobs-card' }, tools, heads, box.el, none, foot)); tray();
    }
    const w = find.toLowerCase().split(/\s+/).filter(Boolean); const all = SHOW(); const one = [...STAGES, ...ENDS].find(([k]) => k === show && k !== 'saved'); const test = one ? (j) => j.stage === show : all.find(([k]) => k === show)[2];
    bar.fill(all.map(([k, name, f]) => [k, `${name} ${d.jobs.filter(f).length}`]), one ? null : show);
    shown = d.jobs.filter((j) => test(j) && (!stars || j.star) && w.every((x) => `${j.company} ${j.title} ${j.place} ${j.source} ${stageName(j.stage)}`.toLowerCase().includes(x))).sort((a, b) => (down === 'down' ? -1 : 1) * COLS[by][1](a, b) || byNew(a, b));
    fill(heads, h('span'), h('span'), Object.entries(COLS).map(([k, [name, , cls]], i) => [i === 1 ? h('span') : null, h('button', { type: 'button', class: cls || null, 'aria-pressed': String(by === k), 'aria-label': `Sort by ${name.toLowerCase()}`, onclick: () => { if (by === k) down = down === 'down' ? 'up' : 'down'; else { by = k; down = ['date', 'pay'].includes(k) ? 'down' : 'up'; } keep.set('by', `${by} ${down}`); list(); } }, name, by === k ? icon(down === 'down' ? 'down' : 'up') : null)]), one ? h('button', { type: 'button', class: 'only', onclick: () => { show = 'over'; list(); } }, `Only “${one[1]}”`, icon('close')) : h('span', { class: 'label' }, plural(shown.length, 'job')));
    fill(none, shown.length ? null : nothing(show === 'due' && !find ? 'Nobody is waiting for a word from you.' : 'No job matches this.', h('button', { class: 'btn small', type: 'button', onclick: () => { show = 'all'; find = ''; search.value = ''; list(); } }, 'Show all'), 'list')); none.hidden = Boolean(shown.length); box.el.hidden = !shown.length; box.show(shown, row, { keep: again });
  }

  // --- nothing here yet

  function first() {
    const zone = h('textarea', { 'aria-label': 'Link or advert', placeholder: 'Paste the link to a job, or the whole text of its advert', onpaste: (e) => { const t = e.clipboardData?.getData('text/plain'); if (t?.trim()) { e.preventDefault(); act(jobForm)(null, { text: t }); } }, onkeydown: (e) => { if (e.key === 'Enter' && !e.shiftKey && zone.value.trim()) { e.preventDefault(); const t = zone.value; zone.value = ''; act(jobForm)(null, { text: t }); } } });
    const wrap = h('section', { class: 'lg-card first-zone', ondragover: (e) => { e.preventDefault(); wrap.classList.add('over'); }, ondragleave: () => wrap.classList.remove('over'), ondrop: (e) => { e.preventDefault(); wrap.classList.remove('over'); const t = e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain'); if (t.trim()) act(jobForm)(null, { text: t.trim() }); } }, h('div', { class: 'first-drop' }, h('span', { class: 'first-ic' }, icon('clipboard-paste')), h('h2', {}, 'Paste a job here'), h('p', { class: 'muted' }, 'Forty reads the company, the job, the place, the pay and what they ask for. It keeps the text, because adverts disappear.'), zone, h('div', { class: 'row' }, h('span', { class: 'small muted' }, h('kbd', {}, 'Ctrl'), ' ', h('kbd', {}, 'V'), ' works anywhere on this page.'), h('button', { class: 'btn', type: 'button', onclick: add }, 'Fill it in by hand'))));
    const cv = h('input', { type: 'text', maxlength: 60, placeholder: 'Like “Support, short”', 'aria-label': 'Name of your CV' }); const cvs = d.cvs.filter((c) => !c.off);
    const way = { saved: 'You found it and may apply.', applied: 'It’s sent. Forty counts the days.', screening: 'A first call, or a test.', interview: 'They want to meet you. You prepare here.', offer: 'Yours, if you want it.' };
    fill(body, h('div', { class: 'first-page' }, wrap,
      h('section', { class: 'lg-card first-side' }, h('span', { class: 'first-ic small-ic' }, icon('list')), h('h2', {}, 'Bring in a list'), h('p', { class: 'muted' }, 'From Excel, Google Sheets or another tracker. You see what was understood before anything is added.'), h('button', { class: 'btn', type: 'button', onclick: act(bringList) }, 'Choose a file')),
      h('section', { class: 'lg-card first-side' }, h('span', { class: 'first-ic small-ic' }, icon('notes')), h('h2', {}, 'Your CV'), h('p', { class: 'muted' }, 'Only its name. Note which one you send, and later you see which one gets answers.'), cvs.length ? h('p', {}, cvs.map((c) => h('span', { class: 'stage' }, c.name))) : null, h('form', { class: 'row', onsubmit: act(async (e) => { e.preventDefault(); if (!cv.value.trim()) return; await work.saveCv({ name: cv.value }); cv.value = ''; }) }, cv, h('button', { class: 'btn', type: 'submit' }, 'Keep it'))),
      h('section', { class: 'lg-card first-way' }, h('h2', {}, 'The way of a job'), h('ol', {}, STAGES.map(([id, name], i) => h('li', { style: { '--i': i } }, h('i', {}), h('b', {}, name), h('span', { class: 'small muted' }, way[id])))))));
  }

  function redraw(again = false) {
    const live1 = d.jobs.filter((j) => !isEnd(j.stage) && j.stage !== 'saved').length; const next = d.jobs.filter((j) => j.next).length; const due = d.jobs.filter((j) => pressing(j.step) !== null).length;
    sub.textContent = !d.jobs.length ? 'Every job you apply for, and what became of it.' : [live1 ? `${live1} open` : 'None open', due && `${due} waiting for you`, next && `${plural(next, 'interview')} coming up`].filter(Boolean).join(', '); views.hidden = !d.jobs.length; const top = views.closest('.toolbar'); if (top) top.hidden = !d.jobs.length;
    for (const id of picked) if (!d.jobs.some((j) => j.id === id)) picked.delete(id);
    if (!d.jobs.length || mode === 'board') { box?.stop(); box = null; if (d.jobs.length) board(); else first(); return; }
    if (box?.el.isConnected) body.querySelector('.job-nums')?.replaceWith(numbers()); list(again);
  }
  const stop = await live(body, () => work.page(), (x) => { d = x; redraw(true); });
  return () => { stop(); box?.stop(); };
}
