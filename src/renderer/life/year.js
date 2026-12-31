// The year: a word, up to five goals, the life wheel month by month, and one square per day.
import { goalTabs } from './goal-tabs.js';
import { h, fill, toast, plural } from '../ui/dom.js';
import { sheet, checkCircle, iconButton, nothing, segmented, ring } from '../ui/kit.js';
import { columnChart } from '../ui/charts.js';
import { icon } from '../ui/icons.js';
import { act, undoToast, nice } from './forms.js';
import { showDay } from './day.js';
import { numberShare, say } from './goal-number.js';
import { makeBoard, toolbar } from '../ui/board.js';
import { AREAS, claudePrompt } from '../../shared/claude-prompt.js';
import { addDays, weekday } from '../../shared/recurrence.js';

const life = window.api.life;
const NS = 'http://www.w3.org/2000/svg';
const s = (tag, attrs, ...kids) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) if (v != null) e.setAttribute(k, v); e.append(...kids); return e; };
const monthName = (m, o = { month: 'long', year: 'numeric' }) => new Date(`${m}-15T12:00`).toLocaleDateString('en', o);
const point = (i, v, r = 150) => { const a = (i / 8) * Math.PI * 2 - Math.PI / 2; return [Math.cos(a) * (v / 10) * r, Math.sin(a) * (v / 10) * r]; };

/** The wheel: eight slices, dashed until you say something. Tap or drag in one, or use the arrow keys. onSave gets the scores that are set. */
export function wheelPair({ scores, before, onSave }) {
  const now = Object.fromEntries(AREAS.map(([id]) => [id, scores?.[id] ?? null])); const R = 150; const arc = (i, r) => { const a = ((i - 0.5) / 8) * Math.PI * 2 - Math.PI / 2; const b = ((i + 0.5) / 8) * Math.PI * 2 - Math.PI / 2; return `M0 0L${Math.cos(a) * r} ${Math.sin(a) * r}A${r} ${r} 0 0 1 ${Math.cos(b) * r} ${Math.sin(b) * r}Z`; };
  const fills = AREAS.map(() => s('path', { class: 'w-fill' })); const past = AREAS.map(() => s('path', { class: 'w-past' })); const texts = AREAS.map(() => s('text', { class: 'w-num', 'text-anchor': 'middle' }));
  const slices = AREAS.map(([id, name], i) => s('g', { class: 'w-slice', 'data-area': id, role: 'slider', tabindex: 0, 'aria-label': name, 'aria-valuemin': 0, 'aria-valuemax': 10 }, s('title', {}, name), s('path', { class: 'w-back', d: arc(i, R) }), fills[i]));
  const el = s('svg', { viewBox: '-232 -192 464 384', class: 'wheel', role: 'group', 'aria-label': 'Life wheel. Tab moves between the eight parts, the arrow keys change one.' }, ...slices, ...[2, 4, 6, 8].map((n) => s('circle', { class: 'w-ring', r: n * 15 })), ...past, ...texts,
    ...AREAS.map(([, name], i) => { const [x, y] = point(i, 10, 172); const t = s('text', { x, y: y + 4, 'text-anchor': Math.abs(x) < 5 ? 'middle' : x > 0 ? 'start' : 'end' }); t.textContent = name; return t; }));
  const sum = h('p', { class: 'wheel-sum' }); let was = before || null;
  const save = () => onSave(Object.fromEntries(Object.entries(now).filter(([, v]) => v !== null)));
  const list = h('div', { class: 'wheel-list' }, AREAS.map(([id, name]) => h('button', { type: 'button', 'data-of': id, onclick: () => slices[AREAS.findIndex(([x]) => x === id)].focus() }, h('span', { class: 'name' }, name), h('span', { class: 'small muted' }), h('span', { class: 'figure' }))));
  function draw() {
    AREAS.forEach(([id, name], i) => { const v = now[id]; const old = was?.[id] ?? null; fills[i].setAttribute('d', arc(i, Math.max(6, ((v ?? 0) / 10) * R))); fills[i].style.opacity = v === null ? 0 : 0.42 + v * 0.05; slices[i].classList.toggle('unset', v === null); const [x, y] = point(i, Math.max(2.6, (v ?? 5) - 1.3), R); texts[i].setAttribute('x', x); texts[i].setAttribute('y', y + 6); texts[i].textContent = v === null ? '' : String(v); texts[i].classList.toggle('low', v !== null && v < 2.5);
      if (v === null) slices[i].removeAttribute('aria-valuenow'); else slices[i].setAttribute('aria-valuenow', v); slices[i].setAttribute('aria-valuetext', v === null ? `not set${old === null ? '' : `, ${old} before`}` : `${v} of 10${old === null ? '' : `, ${old} before`}`); past[i].setAttribute('d', old === null ? '' : arcLine(i, old));
      const row = list.children[i]; row.children[1].textContent = v === null || old === null || v === old ? '' : `${v > old ? '+' : '−'}${Math.abs(v - old)}`; row.children[2].textContent = v === null ? '–' : String(v); row.setAttribute('aria-label', `${name}, ${v === null ? 'not set' : v}`); });
    const set = AREAS.filter(([id]) => now[id] !== null); if (!set.length) { fill(sum, 'Tap a slice: the middle is 0, the rim is 10.'); return; }
    const min = Math.min(...set.map(([id]) => now[id])); const low = set.filter(([id]) => now[id] === min).map(([, n]) => n); const avg = set.reduce((a, [id]) => a + now[id], 0) / set.length;
    fill(sum, h('b', { class: 'figure' }, avg.toFixed(1)), ' on average. ', set.length < 8 ? `${8 - set.length} still open.` : low.length === 8 ? 'All the same.' : ['Lowest: ', h('b', {}, `${low.length > 3 ? `${low.slice(0, 2).join(', ')} and ${low.length - 2} more` : low.length > 1 ? `${low.slice(0, -1).join(', ')} and ${low.at(-1)}` : low[0]}, ${min}`), '.']);
  }
  const arcLine = (i, v) => { const r = (v / 10) * R; const a = ((i - 0.46) / 8) * Math.PI * 2 - Math.PI / 2; const b = ((i + 0.46) / 8) * Math.PI * 2 - Math.PI / 2; return `M${Math.cos(a) * r} ${Math.sin(a) * r}A${r} ${r} 0 0 1 ${Math.cos(b) * r} ${Math.sin(b) * r}`; };
  const put = (i, v) => { now[AREAS[i][0]] = Math.max(0, Math.min(10, Math.round(v * 2) / 2)); draw(); };
  slices.forEach((g, i) => g.addEventListener('keydown', (e) => { const cur = now[AREAS[i][0]] ?? was?.[AREAS[i][0]] ?? 5; const to = { ArrowUp: cur + 0.5, ArrowRight: cur + 0.5, ArrowDown: cur - 0.5, ArrowLeft: cur - 0.5, Home: 0, End: 10, PageUp: cur + 2, PageDown: cur - 2, Enter: cur, ' ': cur }[e.key]; if (to === undefined) return; e.preventDefault(); put(i, to); save(); }));
  el.addEventListener('pointerdown', (e) => {
    const m = el.getScreenCTM(); const at = (ev) => { const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(m.inverse()); return Math.hypot(p.x, p.y) / 15; }; const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()); if (Math.hypot(p.x, p.y) > 166 || e.button) return;
    const i = Math.round((Math.atan2(p.y, p.x) + Math.PI / 2) / (Math.PI / 4) + 8) % 8; const move = (ev) => put(i, at(ev)); e.preventDefault(); slices[i].focus({ preventScroll: true }); el.setPointerCapture(e.pointerId); el.classList.add('dragging'); move(e); el.addEventListener('pointermove', move);
    const up = () => { el.classList.remove('dragging'); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); save(); }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  });
  draw();
  return { el, list, sum, now, compare: (b) => { was = b || null; draw(); } };
}

const MODES = { done: ['Things done', (x) => (x?.done ? (x.done < 3 ? 1 : x.done < 5 ? 2 : x.done < 8 ? 3 : 4) : 0), (x) => `${x.done} done`], habits: ['Habits', (x) => (x?.habits ? Math.ceil(x.habits * 4) : 0), (x) => `${Math.round(x.habits * 100)}% of the habits`], mood: ['Mood', (x) => (x?.mood ? Math.max(1, Math.round(x.mood) - 1) : 0), (x) => `mood ${x.mood} of 5`], plans: ['Plans', (x) => (x?.plans?.[0] ? Math.ceil((x.plans[0] / x.plans[1]) * 4) : 0), (x) => `${x.plans[0]} of ${plural(x.plans[1], 'plan')}`] };
function heatmap(y, info, heat, today, mode) {
  const first = `${y}-01-01`; const lead = (weekday(first) + 6) % 7; const days = []; const [, level, say2] = MODES[mode]; const of = (d) => (mode === 'done' ? { done: heat[d] || 0 } : info[d]);
  for (let d = first; d.startsWith(`${y}-`); d = addDays(d, 1)) days.push(d);
  let here = days.includes(today) ? today : first;
  const cells = new Map(days.map((d) => [d, h('button', { type: 'button', class: `l${level(of(d))} ${d > today ? 'ahead' : ''} ${d === today ? 'today' : ''}`, tabindex: d === here ? 0 : -1, title: `${nice(d)}: ${level(of(d)) ? say2(of(d)) : d > today ? 'still to come' : 'nothing noted'}`, 'aria-label': `${nice(d)}, ${heat[d] || 0} done`, onclick: act(() => showDay(d)) })]));
  const grid = h('div', { class: 'heat', role: 'group', 'aria-label': `Every day of ${y}. Arrow keys move, Enter opens a day.` }, [...Array(lead)].map(() => h('span', {})), [...cells.values()]);
  grid.addEventListener('keydown', (e) => { const n = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 }[e.key]; const to = n && addDays(here, n); if (!n) return; e.preventDefault(); if (cells.has(to)) { cells.get(here).tabIndex = -1; here = to; cells.get(to).tabIndex = 0; cells.get(to).focus(); } });
  const months = h('div', { class: 'heat-months', 'aria-hidden': 'true' }, [...Array(12)].map((_, m) => { const k = `${y}-${String(m + 1).padStart(2, '0')}`; return h('span', { style: { gridColumn: Math.floor((lead + days.indexOf(`${k}-01`)) / 7) + 1 } }, monthName(k, { month: 'short' })); }));
  return h('div', { class: 'heat-wrap' }, months, grid, h('div', { class: 'heat-key label' }, 'Less', [0, 1, 2, 3, 4].map((l) => h('i', { class: `l${l}` })), 'More'));
}

export async function renderYear(view, params) {
  const thisYear = new Date().getFullYear(); const y = Number(params?.get('y')) || thisYear; const page = h('div', { class: 'life year' }); let gone = false; let sig = ''; let had = null; // had: was there a wheel this month before you touched it
  view.append(page);
  const goalCard = (d, g) => {
    const path = d.paths[g.id]; const num = path?.number; const share = g.done_at ? 1 : num ? numberShare(num) : path?.share || 0; const main = d.mainGoalId === g.id;
    const title = h('textarea', { class: 'plain', rows: 1, 'aria-label': 'Goal', maxlength: 200, onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); title.blur(); } } }, g.title); const next = h('input', { type: 'text', class: 'plain', value: g.next_action || '', placeholder: 'The next small step', 'aria-label': `Next step for ${g.title}`, maxlength: 200 });
    const save = (done = Boolean(g.done_at)) => act(() => life.saveGoal(y, { id: g.id, title: title.value.trim() || g.title, nextAction: next.value, done }))();
    title.addEventListener('change', () => save()); next.addEventListener('change', () => save());
    return h('section', { class: `goal ${g.done_at ? 'done' : ''} ${main ? 'main' : ''}` }, h('header', {}, ring(share, `${g.title}: ${Math.round(share * 100)}%`, h('div', { class: 'figure' }, g.done_at || num || path?.total ? `${Math.round(share * 100)}` : '–')), h('div', { class: 'grow' }, title, h('a', { class: 'path-link small', href: `#/life/year/goal/${g.id}` }, num ? `${say(num.now)} of ${say(num.target)} ${num.unit}` : path?.total ? `${path.done} of ${plural(path.total, 'step')}` : 'Make a path')), checkCircle(`${g.title}, reached`, g.done_at, (on) => save(on))),
      path?.ahead?.length ? h('div', { class: 'goal-ahead' }, path.ahead.map((x) => h('div', { class: 'item' }, checkCircle(`${x.title}, done`, false, act(() => life.editStep(x.id, { done: true }))), h('span', { class: 'name' }, x.title), h('span', { class: 'label' }, x.period.length === 7 ? monthName(x.period, { month: 'short' }) : nice(x.period).replace(/^\w+, /, ''))))) : g.done_at ? null : h('p', { class: 'small muted goal-ahead' }, 'Split it into months and weeks, and the next stops show up here.'),
      h('div', { class: 'goal-next' }, h('span', { class: 'label' }, 'Next step'), h('div', { class: 'row' }, next, iconButton('arrow', 'Send the next step to today', act(async () => { if (!next.value.trim()) { next.focus(); toast('Write the next step first.'); return; } await life.addItem(next.value, { sendTo: d.today }); toast('Added to today.'); }), { class: 'icon-btn mini' }))),
      h('footer', { class: 'row' }, h('button', { class: 'chip', type: 'button', 'aria-pressed': String(main), onclick: act(() => life.mainGoal(y, main ? null : g.id)) }, main ? 'Main goal' : 'Make it the main one'), h('span', { class: 'grow' }), iconButton('close', `Remove “${g.title}”`, act(async () => { const old = await life.removeGoal(g.id); undoToast('Removed.', () => life.restoreGoal(old)); }), { class: 'icon-btn mini' })));
  };
  async function copyFor(d, month) {
    const months = Object.keys(d.wheels).filter((m) => m <= month); const wheel = d.wheels[months.at(-1)]; const box = h('textarea', { 'aria-label': 'The text', style: { minHeight: '300px' } }, claudePrompt({ year: y, word: d.word, wheel, before: d.wheels[months.at(-2)], goals: d.goals }));
    await sheet((close) => [h('h2', {}, 'Copy for Claude'), h('p', { class: 'muted' }, 'This is everything that would be copied. Change it if you like. Forty doesn’t send it anywhere, and it never includes medicine or mood.'), box, h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Close'), h('button', { class: 'btn primary', type: 'button', onclick: () => { box.focus(); box.select(); if (document.execCommand('copy')) { close(); toast('Copied. Paste it wherever you want.'); } else toast('Press Ctrl+C to copy the selected text.', 5000); } }, 'Copy'))], { cls: 'wide', label: 'Copy for Claude' });
  }
  const IDEAS = ['Read more books', 'Get stronger', 'Save some money', 'See friends more', 'Learn something new', 'Finish what I started']; let mode = 'done'; try { mode = MODES[localStorage.getItem('year.mode')] ? localStorage.getItem('year.mode') : 'done'; } catch { /* no storage: the usual */ }
  const cards = {
    wheel: { name: 'Life wheel', w: 8, h: 10, quiet: true, part: (d) => [d.month, Object.keys(d.wheels).filter((m) => m !== d.month), had ?? d.month in d.wheels], draw(d) { // it keeps itself up to date while you drag. Your own first change this month must not draw it again: the next key would start from the older number
      const { month } = d; const already = month in d.wheels; const others = Object.keys(d.wheels).filter((m) => m !== month).reverse(); const prev = others.find((m) => m < month);
      const state = h('span', { class: 'label', role: 'status' }, d.wheels[month] ? monthName(month, { month: 'long' }) : prev ? `Dashed: ${monthName(prev, { month: 'long' })}` : 'Not set yet');
      const wheel = wheelPair({ scores: d.wheels[month], before: d.wheels[prev], onSave: act(async (v) => { had ??= already; await life.wheel(month, v); d.wheels[month] = v; state.textContent = 'Saved'; }) });
      return h('div', { class: 'wheel-card' }, state, wheel.el, wheel.sum);
    } },
    goals: { name: 'Goals', w: 12, h: 10, part: (d) => [d.goals, d.mainGoalId, d.paths], draw(d) {
      const add = h('input', { type: 'text', placeholder: d.goals.length ? 'Another goal' : 'What would make this a good year?', 'aria-label': 'New goal', maxlength: 200, 'data-keep': 'goal' }); const put = (t) => act(() => life.saveGoal(y, { title: t }));
      const last = d.goals.length < 5 ? h('section', { class: 'goal goal-add' }, h('b', {}, d.goals.length ? 'One more?' : 'What do you want this year?'), h('p', { class: 'small muted' }, 'One to five. Fewer goals get more of you.'), h('form', { class: 'quick', onsubmit: act(async (e) => { e.preventDefault(); if (!add.value.trim()) return; const v = add.value; add.value = ''; await life.saveGoal(y, { title: v }); }) }, add, h('button', { class: 'btn', type: 'submit' }, 'Add')), h('div', { class: 'tags' }, IDEAS.filter((t) => !d.goals.some((g) => g.title === t)).slice(0, d.goals.length ? 4 : 6).map((t) => h('button', { class: 'chip', type: 'button', onclick: put(t) }, t)))) : null;
      return h('div', { class: 'goal-cards scroll-in', style: { '--n': Math.min(3, d.goals.length + (last ? 1 : 0)) } }, d.goals.map((g) => goalCard(d, g)), last);
    } },
    ...(y <= thisYear ? {
      heat: { name: 'Every day', w: 13, h: 8, part: (d) => [d.heat, d.days, d.today], draw(d) {
        const box = h('div', { class: 'heat-box' }); const paint = () => fill(box, heatmap(y, d.days, d.heat, d.today, mode)); paint();
        return [h('div', { class: 'row heat-top' }, h('span', { class: 'small muted grow' }, `${plural(Object.keys(d.heat).length, 'day')} with something done`), segmented({ label: 'What the colour shows', options: Object.entries(MODES).map(([k, [n]]) => [k, n]), value: mode, onChange: (v) => { mode = v; try { localStorage.setItem('year.mode', v); } catch { /* it just isn't remembered */ } paint(); } })), box]; } },
      months: { name: 'Month by month', w: 7, h: 8, part: (d) => [d.heat, d.today], draw(d) {
        const sums = Array.from({ length: 12 }, (_, m) => { const k = `${y}-${String(m + 1).padStart(2, '0')}`; return { k, n: Object.entries(d.heat).reduce((a, [x, v]) => a + (x.startsWith(k) ? v : 0), 0) }; }); if (!sums.some((x) => x.n)) return nothing('One bar for each month, once something is done.', null, 'bars');
        const best = sums.reduce((a, x) => (x.n > a.n ? x : a)); return [h('p', { class: 'small muted' }, `${sums.reduce((a, x) => a + x.n, 0)} things done. ${monthName(best.k, { month: 'long' })} was the fullest, with ${best.n}.`), h('div', { class: 'chart-room' }, columnChart(sums.map((x) => ({ label: monthName(x.k), short: monthName(x.k, { month: 'short' })[0], value: x.n })), { format: (v) => String(v), name: 'Things done', ariaLabel: `Things done in each month of ${y}` }))]; } },
    } : {}),
    more: { name: 'Next', w: 20, h: 3, bare: true, part: (d) => [d.season, d.carry, d.goals.length, d.lastChange], draw: (d) => nextRow(d) },
  };
  for (const [id, m] of Object.entries({ wheel: 8, goals: 6, heat: 6, months: 5, more: 2 })) if (cards[id]) cards[id].min = m;
  function nextRow(d) {
    const item = (ic, title, text, button) => h('div', { class: 'next-item' }, h('span', { class: 'num-pic' }, icon(ic)), h('div', { class: 'grow' }, h('b', {}, title), h('div', { class: 'small muted' }, text)), button); const out = [];
    if (d.season && !d.season.done) { const n = d.season.year; out.push(item('flag', n === y ? `Set up ${n}?` : `${n} is close`, `Your word, your goals, the first steps. ${n - 1} stays as it is.`, h('a', { class: 'btn small primary', href: '#/life/new-year' }, `Set up ${n}`))); } else if (d.carry.length && d.goals.length < 5 && (d.today.startsWith(`${y}-01`) || d.today.startsWith(`${y - 1}-12`))) out.push(item('flag', `${plural(d.carry.length, 'goal')} from ${y - 1} still open`, `${d.carry.join(', ')}. Copied with the steps still open.`, h('button', { class: 'btn small primary', type: 'button', onclick: carry(y) }, 'Take them along')));
    out.push(item('sliders', 'One thing to change', d.lastChange ? `For ${monthName(addDays(`${d.lastChange.month}-28`, 5).slice(0, 7), { month: 'long' })}: ${d.lastChange.change}` : 'Look back at the month and pick one small thing.', h('a', { class: 'btn small', href: '#/life/review/month' }, 'Look back')));
    if (y <= thisYear) out.push(item('image', 'Your year as a story', 'The best day, the longest run, who you saw.', h('a', { class: 'btn small', href: `#/life/story?y=${y}` }, 'Watch it')));
    return h('div', { class: 'lg-card next-row' }, out);
  }
  const carry = (to) => act(async () => { const made = await life.startYear(to, { carry: true }); location.hash = `#/life/year?y=${to}`; undoToast(`${plural(made.goals.length, 'goal')} copied, with the steps still open.`, () => life.undoStartYear(made)); });
  const board = makeBoard({ id: 'life-year', cards, least: 34, first: [['wheel', 7, 11], ['goals', 13, 11], ['more', 20, 3], ['heat', 13, 8], ['months', 7, 8]].filter(([id]) => cards[id]).map(([id, w, x]) => ({ id, w, h: x })) });
  const head = h('div', {}); page.append(head, board.el);
  async function draw() {
    const d = await life.year(y); if (gone) return;
    if (page.contains(document.activeElement) && document.activeElement.matches('.plain') && document.activeElement.value !== document.activeElement.defaultValue) return; // still typing
    d.month = y === thisYear ? d.today.slice(0, 7) : y < thisYear ? `${y}-12` : `${y}-01`; const { month } = d; const next = y + 1;
    board.update(d);
    const now = JSON.stringify([d.word, d.next]); if (now === sig) return; sig = now;
    fill(head, h('div', { class: 'year-head' }, h('h1', { class: 'figure' }, String(y)), h('div', { class: 'grow' }, h('div', { class: 'label' }, 'My word for the year'), h('input', { type: 'text', class: 'plain word', value: d.word, placeholder: 'Pick one', 'aria-label': `My word for ${y}`, maxlength: 60, onchange: act((e) => life.word(y, e.target.value)) })),
      toolbar(goalTabs('year'), iconButton('left', String(y - 1), () => { location.hash = `#/life/year?y=${y - 1}`; }), y === thisYear ? null : h('a', { class: 'btn small', href: '#/life/year' }, 'This year'), y < thisYear + 1 && (y < thisYear || d.next) ? iconButton('right', String(next), () => { location.hash = `#/life/year?y=${next}`; }) : null, h('button', { class: 'btn small', type: 'button', onclick: act(async () => copyFor(await life.year(y), month)) }, 'Copy for Claude…'), board.button)));
  }
  await draw();
  const off = window.api.onLifeChanged(draw);
  return () => { gone = true; off(); board.stop(); };
}
