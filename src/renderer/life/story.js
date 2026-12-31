// Your year as a story, over the whole window: up to eight pages, one after the other, and a poster to keep. Only what you noted;
// a page with nothing behind it is left out. Medicine is never part of it.
import { h, fill, plural, toast } from '../ui/dom.js';
import { iconButton, pill, choices, nothing } from '../ui/kit.js';
import { pageHead } from '../ui/board.js';
import { barsChart } from '../ui/charts.js';
import { motion } from '../ui/motion.js';
import { act, nice, howLong } from './forms.js';

const life = window.api.life; const num = (n) => Math.round(n).toLocaleString('en'); const hm = (min) => `${Math.floor(min / 60)} h ${String(Math.round(min % 60)).padStart(2, '0')}`;
const day = (d) => new Date(`${d}T12:00`).toLocaleDateString('en', { day: 'numeric', month: 'long' }); const MOOD = ['', 'Rough', 'Low', 'Okay', 'Good', 'Great'];

/** [id, name in the poster, big number, what it is] for everything that's there. */
export const facts = (d) => [
  d.word && ['word', 'Word of the year', d.word, 'my word'], d.active > 0 && ['days', 'Days with something done', num(d.active), d.active === 1 ? 'day with something done' : 'days with something done'], d.done > 0 && ['done', 'Things done', num(d.done), 'things done'],
  d.books.length > 0 && ['books', 'Books', num(d.books.length), d.books.length === 1 ? 'book finished' : 'books finished'], d.pages > 0 && ['pages', 'Pages', num(d.pages), 'pages read'],
  d.move > 0 && ['move', 'Moving', howLong(d.move), 'of moving'], d.runs.length > 0 && ['run', 'Longest run', plural(d.runs[0].n, d.runs[0].unit), `in a row: ${d.runs[0].name}`], d.bestDays.length > 0 && ['best', 'Best day', day(d.bestDays[0].date), `best day, ${num(d.bestDays[0].done)} done`],
  d.focus.min > 0 && ['focus', 'Focus', howLong(d.focus.min), 'of focus'], d.water > 0 && ['water', 'Water', num(d.water), 'glasses of water'], d.goals.some((g) => g.done) && ['goals', 'Goals', num(d.goals.filter((g) => g.done).length), 'goals reached'],
].filter(Boolean);

const byMonth = (d, value, format, label) => h('div', { class: 'story-chart' }, barsChart(d.months.map((m) => { const name = new Date(`${m.month}-15T12:00`).toLocaleDateString('en', { month: 'long' }); return { label: name, short: name.slice(0, 3), value: value(m) }; }), { format, ariaLabel: label }));
/** Big rows. With n, each one has a bar next to the longest. */
const items = (xs) => { const top = Math.max(1, ...xs.map((x) => x[2] || 0)); return h('div', { class: 'story-rows' }, xs.map(([a, b, n]) => h('div', { class: 'story-row' }, h('span', { class: 'name' }, a), n ? h('i', { style: { width: `${Math.max(3, (n / top) * 100)}%` } }) : null, b ? h('span', { class: 'figure' }, b) : null))); };

function pagesOf(d) {
  const reached = d.goals.filter((g) => g.done); const most = d.active < 30 ? 3 : 7; // a short year is a short story
  const all = [
    d.active && ['This was', String(d.year), d.word ? `My word was “${d.word}”. ${plural(d.active, 'day')} with something done.` : `${plural(d.active, 'day')} with something done, ${num(d.done)} things in all.`, () => byMonth(d, (m) => m.done, (v) => `${num(v)} done`, 'Things done in each month')],
    (d.books.length || d.pages) && ['Books', d.books.length ? plural(d.books.length, 'book') : `${num(d.pages)} pages`, d.books.length && d.pages ? `and ${num(d.pages)} pages.` : d.books.length ? 'finished.' : 'read, in books still open.', () => (d.books.length ? items(d.books.slice(0, 8).map((b) => [b.title, b.author || ''])) : byMonth(d, (m) => m.pages, (v) => `${num(v)} pages`, 'Pages read in each month'))],
    d.move && ['Moving', howLong(d.move), d.kinds.length ? `Mostly ${d.kinds[0].kind.toLowerCase()}.` : 'on your feet, and not on a chair.', () => [d.kinds.length > 1 ? items(d.kinds.map((k) => [k.kind, howLong(k.min), k.min])) : null, byMonth(d, (m) => m.move, (v) => howLong(v), 'Minutes of moving in each month')]],
    d.runs.length && ['Runs', plural(d.runs[0].n, d.runs[0].unit), `in a row: ${d.runs[0].name}.`, () => items(d.runs.map((r) => [r.name, plural(r.n, r.unit), r.n * (r.unit === 'week' ? 7 : 1)]))],
    d.bestDays.length && ['Best days', day(d.bestDays[0].date), `${plural(d.bestDays[0].done, 'thing')} done.${d.bestDays[0].line ? ` You wrote: “${d.bestDays[0].line}”` : ''}`, () => items(d.bestDays.map((b) => [nice(b.date), `${b.done} done`, b.done]))],
    d.focus.min && ['Focus', howLong(d.focus.min), `in ${plural(d.focus.sessions, 'session')}.${d.focus.hour === null ? '' : ` Your best hour was from ${String(d.focus.hour).padStart(2, '0')}:00.`}`, null],
    d.water && ['Water', num(d.water), 'glasses.', () => byMonth(d, (m) => m.water, (v) => `${num(v)} glasses`, 'Glasses of water in each month')],
    d.moods && ['How you felt', MOOD[Math.round(d.mood)] || d.mood.toFixed(1), `on most of ${plural(d.moods, 'day')}. A high one: ${day(d.moodDay.date)}.${d.moodDay.line ? ` “${d.moodDay.line}”` : ''}`, () => byMonth(d, (m) => (m.moods ? m.mood / m.moods : 0), (v) => (v ? MOOD[Math.round(v)] : 'Nothing noted'), 'Mood in each month')],
    d.lines.n && ['In your words', plural(d.lines.n, 'line'), 'one for a day. Some of them:', () => h('div', { class: 'story-lines' }, d.lines.some.map((l) => h('blockquote', {}, h('p', {}, l.text), h('span', { class: 'label' }, day(l.date)))))],
    d.months.some((m) => m.change) && ['One thing to change', plural(d.months.filter((m) => m.change).length, 'month'), 'ended with one.', () => items(d.months.filter((m) => m.change).map((m) => [m.change, new Date(`${m.month}-15T12:00`).toLocaleDateString('en', { month: 'long' })]))],
    reached.length && ['Goals', plural(reached.length, 'goal'), `reached, of ${d.goals.length}.`, () => items(d.goals.map((g) => [g.title, g.done ? 'Reached' : 'Still open']))],
  ].filter(Boolean); return all.slice(0, most);
}

const W = 1080; const H = 1350;
/** The poster, in your theme's colours. */
function drawPoster(canvas, d, on) {
  const css = getComputedStyle(document.documentElement); const v = (n) => css.getPropertyValue(n).trim(); const c = canvas.getContext('2d'); const chosen = facts(d).filter(([id]) => on.has(id)); canvas.width = W; canvas.height = H;
  c.fillStyle = v('--bg'); c.fillRect(0, 0, W, H); const g = c.createRadialGradient(W * 0.85, 0, 40, W * 0.85, 0, H); g.addColorStop(0, v('--accent')); g.addColorStop(1, 'transparent'); c.globalAlpha = 0.34; c.fillStyle = g; c.fillRect(0, 0, W, H); c.globalAlpha = 1;
  const text = v('--text'); const muted = v('--muted'); const big = v('--font-figure'); const small = v('--font-text'); const fit = (t, size, face, weight, room) => { let s = size; do { c.font = `${weight} ${s}px ${face}`; s -= 2; } while (c.measureText(t).width > room && s > 18); };
  const cut = (t, room) => { let x = t; while (c.measureText(x).width > room && x.length > 4) x = `${x.slice(0, -2).trimEnd()}…`; return x; };
  c.textBaseline = 'alphabetic'; c.fillStyle = text; fit(String(d.year), 300, big, 700, W - 160); c.fillText(String(d.year), 74, 300);
  const cols = chosen.length > 5 ? 2 : 1; const rows = Math.max(1, Math.ceil(chosen.length / cols)); const top = 380; const rowH = Math.min(230, (H - top - 110) / rows); const colW = (W - 160) / cols;
  chosen.forEach(([, , value, what], i) => { const x = 80 + (i % cols) * colW; const y = top + Math.floor(i / cols) * rowH; c.fillStyle = v('--accent'); fit(value, Math.min(118, rowH * 0.56), big, 700, colW - 40); c.fillText(value, x, y + rowH * 0.5); c.fillStyle = muted; c.font = `500 ${Math.min(30, rowH * 0.17)}px ${small}`; c.fillText(cut(what, colW - 40), x, y + rowH * 0.5 + Math.min(44, rowH * 0.25)); });
  c.fillStyle = muted; c.font = `600 26px ${small}`; c.fillText('Forty', 80, H - 60);
}

export async function renderStory(view, params) {
  const d = await life.story(Number(params?.get('y')) || 0); const pages = pagesOf(d); const all = facts(d); let at = Math.max(0, Math.min(pages.length, Number(params?.get('p') || 1) - 1));
  const other = (y) => { location.hash = `#/life/story?y=${y}`; };
  const head = pageHead('Your year as a story', d.over ? `${d.year}, on ${plural(pages.length + 1, 'page')}.` : `${d.year} so far. It’s finished on December 31.`, iconButton('left', String(d.year - 1), () => other(d.year - 1)), iconButton('right', String(d.year + 1), () => other(d.year + 1), { disabled: d.year >= Number(d.today.slice(0, 4)) || null }), iconButton('close', 'Close the story (Esc)', () => { location.hash = `#/life/year?y=${d.year}`; }));
  if (!pages.length) { view.append(h('div', { class: 'life story fills' }, head, h('section', { class: 'lg-card story-page' }, nothing(`Nothing noted in ${d.year}. What you tick, read and write turns into pages here.`, null, 'bars')))); return null; }
  const stage = h('div', { class: 'story-stage' }, h('div', { class: 'story-light', 'aria-hidden': 'true' }));
  /** Every number in the big line counts up; what's around it stays. */
  function countUp(el, text) { const m = /[\d,]+/.exec(text); const to = m ? Number(m[0].replaceAll(',', '')) : 0; if (!m || to < 3 || document.documentElement.dataset.motion === 'off' || matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = text; return; } el.setAttribute('aria-label', text); const t0 = performance.now(); const step = (t) => { if (!el.isConnected) return; const k = Math.min(1, (t - t0) / 900); const e = 1 - (1 - k) ** 3; el.textContent = k === 1 ? text : text.replace(m[0], Math.round(to * e).toLocaleString('en')); if (k < 1) requestAnimationFrame(step); }; el.textContent = text.replace(m[0], '0'); requestAnimationFrame(step); }
  const canvas = h('canvas', { class: 'poster', role: 'img', 'aria-label': `The poster of ${d.year}` }); const on = new Set(all.slice(0, 8).map(([id]) => id)); const card = h('section', { class: 'story-page', 'aria-live': 'polite' });
  const poster = () => [h('div', { class: 'story-poster' }, canvas, h('div', { class: 'story-pick' }, h('p', { class: 'label' }, 'The last page'), h('h2', {}, 'A poster to keep'), h('p', { class: 'muted' }, 'Choose what’s on it. Medicine never is.'),
    choices({ label: 'On the poster', many: true, cols: 3, options: all.map(([id, name]) => [id, name]), value: on, onChange: (x) => { const now = [...x]; on.clear(); for (const id of now) on.add(id); drawPoster(canvas, d, on); } }),
    h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: act(async () => { const f = await life.saveFile(`My ${d.year}`, 'png', canvas.toDataURL('image/png')); if (f) toast(`Saved as ${f}.`); }) }, 'Save as a picture'), h('button', { class: 'btn', type: 'button', onclick: act(async () => { await window.api.copyPicture(canvas.toDataURL('image/png')); toast('The poster is copied.'); }) }, 'Copy'))))];
  const dots = h('div', { class: 'story-dots', role: 'group', 'aria-label': 'Pages' }); const go = (n) => { at = Math.max(0, Math.min(pages.length, n)); draw(); };
  const back = iconButton('left', 'The page before', () => go(at - 1)); const on1 = iconButton('right', 'The next page', () => go(at + 1));
  function draw() {
    stage.style.setProperty('--hue', String(Math.round((at / Math.max(1, pages.length)) * 300 + 190)));
    back.disabled = at === 0; on1.disabled = at === pages.length; fill(dots, Array.from({ length: pages.length + 1 }, (_, i) => h('button', { type: 'button', class: i === at ? 'on' : '', 'aria-label': `Page ${i + 1}: ${i < pages.length ? pages[i][0] : 'the poster'}`, 'aria-current': i === at ? 'true' : null, onclick: () => go(i) })));
    if (at === pages.length) { fill(card, poster()); drawPoster(canvas, d, on); return; }
    const [name, value, text, more] = pages[at]; const extra = more?.(); fill(card, h('div', { class: 'story-top' }, h('p', { class: 'label' }, name), h('div', { class: 'story-big' }, value), h('p', { class: 'story-text' }, text)), extra ? h('div', { class: 'story-more' }, extra) : null); const big = card.querySelector('.story-big'); if (/^\d{4}$/.test(value)) big.textContent = value; else countUp(big, value); motion.run([...card.children], { translateY: [28, 0], opacity: [0, 1], duration: 380, delay: (_, i) => i * 90, ease: 'outCubic' });
  }
  const keys = (e) => { if (e.target.closest('input, textarea, select, [role=radiogroup], [role=group]') && !e.target.closest('.story-dots')) return; if (e.key === 'Escape' && !document.querySelector('dialog[open]')) location.hash = `#/life/year?y=${d.year}`; else if (e.key === 'ArrowRight' || (e.key === ' ' && !e.target.closest('button'))) go(at + 1); else if (e.key === 'ArrowLeft') go(at - 1); };
  document.addEventListener('keydown', keys); stage.append(head, card, h('div', { class: 'story-nav' }, back, dots, on1)); view.append(h('div', { class: 'life story fills' }, stage)); document.documentElement.classList.add('in-story'); await document.fonts.ready; draw();
  return () => { document.documentElement.classList.remove('in-story'); document.removeEventListener('keydown', keys); };
}
