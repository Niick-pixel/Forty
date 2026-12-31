// The weekly review: five quiet minutes, one question at a time.
import { lifeStart } from '../state.js';
import { h, fill, plural, toast } from '../ui/dom.js';
import { segmented, pill, iconButton, choices, sheet } from '../ui/kit.js';
import { pageHead } from '../ui/board.js';
import { icon } from '../ui/icons.js';
import { motion } from '../ui/motion.js';
import { act, nice } from './forms.js';
import { addDays } from '../../shared/recurrence.js';

const life = window.api.life;
const sum = (days, f) => Object.values(days).reduce((a, x) => a + (f(x) || 0), 0); const mean = (days, k) => { const xs = Object.values(days).map((x) => x[k]).filter((v) => v != null); return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null; };
const TILE = { 'Felt rested': 'moon', Moved: 'heart', 'Got things done': 'check', 'Time with people': 'interviews', 'Time for myself': 'sun', 'Learned something': 'learn', 'Ate well': 'cake', 'Stayed calm': 'drop', 'Too much planned': 'calendar', 'Too tired': 'moon', 'Something came up': 'bell', 'Put it off': 'clock', 'Not feeling well': 'heart', 'Too much screen': 'window', 'Forgot it': 'search', 'Nothing really': 'check' };
const WELL = ['Felt rested', 'Moved', 'Got things done', 'Time with people', 'Time for myself', 'Learned something', 'Ate well', 'Stayed calm']; const SLIPPED = ['Too much planned', 'Too tired', 'Something came up', 'Put it off', 'Not feeling well', 'Too much screen', 'Forgot it', 'Nothing really'];
/** The week in pictures: one small row of seven bars for each thing you noted. */
function pictures(d) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(d.week, i)); const rows = [['Things done', 'done', (v) => String(v)], ['Mood', 'mood', (v) => `${v} of 5`], ['Rested', 'sleep_q', (v) => `${v} of 3`], ['Water', 'water', (v) => `${v} glasses`], ['Moving', 'move_min', (v) => `${v} min`]];
  return h('div', { class: 'rv-pics' }, rows.map(([name, k, say]) => { const xs = days.map((x) => d.days[x]?.[k] ?? null); if (!xs.some((v) => v)) return null; const top = Math.max(...xs); const best = days[xs.indexOf(top)];
    return h('figure', { class: 'lg-inset', role: 'img', 'aria-label': `${name}: ${days.map((x, i) => `${nice(x)} ${xs[i] === null ? 'nothing noted' : say(xs[i])}`).join(', ')}` }, h('figcaption', { class: 'row' }, h('span', { class: 'grow small' }, name), h('span', { class: 'label' }, `best ${new Date(`${best}T12:00`).toLocaleDateString('en', { weekday: 'short' })}, ${say(top)}`)), h('div', { class: 'rv-bars', 'aria-hidden': 'true' }, xs.map((v, i) => h('span', {}, h('i', { class: v !== null && v === top ? 'best' : '', style: { height: `${v ? Math.max(6, (v / top) * 100) : 2}%` } }), h('b', {}, 'MTWTFSS'[i]))))); }));
}
const span = (d) => `${nice(d.week)} to ${nice(d.to)}`;

export async function renderReview(view, params) {
  const d = await life.review(params.get('week') || ''); const key = `review.${d.week}`; let gone = false; let step = 0; let saved = null;
  try { saved = JSON.parse(localStorage.getItem(key)); } catch { /* starts fresh */ }
  const x = { well: saved?.well ?? d.well, slipped: saved?.slipped ?? d.slipped, three: saved?.three ?? d.three.map((t) => t.text), open: saved?.open ?? {}, days: saved?.days ?? [] };
  const keep = () => { try { localStorage.setItem(key, JSON.stringify(x)); } catch { /* fine */ } };
  const forget = () => { try { localStorage.removeItem(key); } catch { /* fine */ } };
  const card = h('section', { class: 'lg-card review-card', 'aria-live': 'off' }); const names = ['Your week', 'Went well', 'Slipped', 'Next week'];
  const area = (k, label, hint) => h('textarea', { 'aria-label': label, placeholder: hint, maxlength: 4000, autofocus: true, oninput: (e) => { x[k] = e.target.value; keep(); side(); }, onkeydown: (e) => { if (e.key === 'Enter' && e.ctrlKey) { e.preventDefault(); go(1); } } }, x[k]);
  /** Tap what fits: each one is a line in the same text, so you can still change every word. */
  const taps = (k, label, words) => { const lines = () => x[k].split('\n').map((l) => l.trim()).filter(Boolean); const box = choices({ label, options: words.map((w) => [w, h('span', { class: 'tile-in' }, icon(TILE[w]), w)]), value: new Set(words.filter((w) => lines().includes(w))), many: true, cols: 4, onChange: (_, w) => { x[k] = (lines().includes(w) ? lines().filter((l) => l !== w) : [...lines(), w]).join('\n'); const t = card.querySelector('textarea'); if (t) t.value = x[k]; keep(); side(); } }); return h('div', { class: 'tile-choices' }, box); };
  /** Writing is there when you want it, and open when you already wrote something. */
  const more = (k, label, hint, words) => { const own = x[k].split('\n').some((l) => l.trim() && !words.includes(l.trim())); const box = h('div', { class: 'rv-more' }); const show = () => { fill(box, area(k, label, hint)); }; if (own) show(); else fill(box, pill('Write more', () => { show(); box.querySelector('textarea').focus(); }, { ic: 'plus' })); return box; };
  const num = (name, now, before, say = String) => (now === null ? null : h('div', { class: 'stat-tile lg-inset' }, h('div', { class: 'label' }, name), h('div', { class: 'figure' }, say(now)), h('div', { class: 'small muted' }, before === null ? 'nothing to compare with' : `${say(before)} the week before`)));
  const was = (f) => (Object.values(d.before).some((y) => y.done || y.mood) ? f : null);
  const steps = [
    () => [h('h2', {}, 'This is how it went'), pictures(d), h('div', { class: 'stat-tiles wide' }, num('Things done', sum(d.days, (y) => y.done), was(sum(d.before, (y) => y.done))), num('Habits', mean(d.days, 'habits'), mean(d.before, 'habits'), (v) => `${Math.round(v * 100)} %`), num('Energy', mean(d.days, 'energy'), mean(d.before, 'energy'), (v) => v.toFixed(1)), num('Mood', mean(d.days, 'mood'), mean(d.before, 'mood'), (v) => v.toFixed(1))),
      d.set.length ? [h('h3', {}, 'What you wanted from it'), h('ul', { class: 'plain-list' }, d.set.map((t) => h('li', { class: t.doneAt ? 'done' : '' }, t.text)))] : null,
      d.lines.length ? [h('h3', {}, 'Your lines'), h('dl', { class: 'lines items' }, d.lines.map((l) => [h('dt', { class: 'label' }, nice(l.date)), h('dd', {}, l.text)]))] : null],
    () => [h('h2', {}, 'What went well?'), d.finished.length ? h('p', { class: 'small muted review-done' }, `You finished: ${d.finished.slice(0, 12).join(', ')}${d.finished.length > 12 ? `, and ${d.finished.length - 12} more` : ''}.`) : null, taps('well', 'What went well?', WELL), more('well', 'What went well, in your words', 'Small things count.', WELL)],
    () => [h('h2', {}, 'What slipped?'), taps('slipped', 'What slipped?', SLIPPED), more('slipped', 'What slipped, in your words', 'No blame.', SLIPPED), d.open.length ? [h('h3', {}, 'Still open'), h('div', { class: 'items' }, d.open.map((p) => h('div', { class: 'item' }, h('span', { class: 'name' }, p.title, h('span', { class: 'label' }, nice(p.on))), segmented({ label: p.title, options: [['week', 'Next week'], ['list', 'The List'], ['done', 'Done'], ['drop', 'Drop'], ['leave', 'Leave']], value: x.open[p.id] || 'leave', onChange: (v) => { x.open[p.id] = v; keep(); } }))))] : null],
    () => [h('h2', {}, 'Three things for next week'), h('p', { class: 'muted' }, `${nice(d.next)} to ${nice(addDays(d.next, 6))}. If only these happen, it was a good week.`), h('div', { class: 'top3' }, [0, 1, 2].map((i) => h('div', { class: 'item' }, h('span', { class: 'figure' }, String(i + 1)), h('input', { type: 'text', class: 'plain', value: x.three[i] || '', maxlength: 200, 'aria-label': `Next week’s ${i + 1}`, placeholder: ['The one that matters most', 'Then this', 'And this'][i], autofocus: i === 0, oninput: (e) => { x.three[i] = e.target.value; keep(); side(); }, onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); const all = card.querySelectorAll('.top3 input'); (all[i + 1] || card.querySelector('.btn.primary')).focus(); } } }), choices({ label: `A day for number ${i + 1}`, options: 'MTWTFSS'.split('').map((l, k) => [addDays(d.next, k), h('span', { title: nice(addDays(d.next, k)) }, l, h('span', { class: 'sr' }, nice(addDays(d.next, k))))]), value: x.days[i] || null, cols: 7, clear: true, onChange: (v) => { x.days[i] = v; keep(); side(); } })))), h('p', { class: 'small muted' }, 'A day is optional: it puts the thing in that day’s plan.'),
      ideas.length ? h('div', { class: 'chips rv-ideas' }, h('span', { class: 'small muted' }, 'Tap to take one:'), ideas.map((t) => h('button', { class: 'chip', type: 'button', onclick: () => { const all = [...card.querySelectorAll('.top3 input')]; if (all.some((i) => i.value.trim() === t)) return; const i = all.findIndex((e) => !e.value.trim()); if (i < 0) { toast('Three is enough. Clear one first.'); return; } all[i].value = t; x.three[i] = t; keep(); side(); } }, t))) : null],
  ];
  const ideas = [...new Set([...d.open.map((p) => p.title), ...(d.ideas || [])])].slice(0, 8);
  const save = act(async () => { await life.saveReview({ week: d.week, well: x.well, slipped: x.slipped, three: x.three, open: d.open.map((p) => ({ id: p.id, date: p.date, what: x.open[p.id] || 'leave' })) }); for (const [i, t] of x.three.entries()) if (t?.trim() && x.days[i]) await life.addPlan({ title: t.trim(), date: x.days[i] }); forget(); toast('Done. See you next week.', 4000); await motion.run([week], { scale: [1, 0.3], opacity: [1, 0], translateY: [0, -240], duration: 420, ease: 'inCubic' }); location.hash = lifeStart(); });
  /** The week as a card that fills up while you answer. */
  const week = h('aside', { class: 'lg-card week-card', 'aria-label': 'The card of this week' }); let shown = '';
  function side() {
    const lines = (k) => x[k].split('\n').map((l) => l.trim()).filter(Boolean); const done = sum(d.days, (y) => y.done); const mood = mean(d.days, 'mood'); const now = JSON.stringify([x.well, x.slipped, x.three, x.days]); const grew = shown && now.length > shown.length; shown = now;
    const block = (title, xs, none, k) => h('div', { class: 'wc-block' }, h('h3', {}, title), xs.length ? h('div', { class: 'wc-lines', 'data-k': k }, xs) : h('p', { class: 'small muted' }, none));
    fill(week, h('div', { class: 'wc-top' }, h('span', { class: 'label' }, 'Week of'), h('div', { class: 'figure' }, new Date(`${d.week}T12:00`).toLocaleDateString('en', { day: 'numeric', month: 'long' })), h('div', { class: 'wc-days', 'aria-hidden': 'true' }, Array.from({ length: 7 }, (_, i) => { const y = d.days[addDays(d.week, i)]; return h('i', { class: y?.mood ? `m${Math.round(y.mood)}` : '', style: { height: `${14 + Math.min(34, (y?.done || 0) * 5)}px` } }); })), h('p', { class: 'small' }, `${plural(done, 'thing')} done${mood === null ? '' : `, mood ${mood.toFixed(1)}`}`)),
      block('Went well', lines('well').slice(0, 5).map((l) => h('span', { class: 'wc-chip good' }, TILE[l] ? icon(TILE[l]) : null, l)), 'What you tap lands here.', 'well'), block('Slipped', lines('slipped').slice(0, 4).map((l) => h('span', { class: 'wc-chip' }, TILE[l] ? icon(TILE[l]) : null, l)), 'No blame.', 'slipped'),
      block('Next week', x.three.map((t, i) => (t?.trim() ? h('div', { class: 'wc-three' }, h('b', { class: 'figure' }, String(i + 1)), h('span', { class: 'grow' }, t), x.days[i] ? h('span', { class: 'label' }, nice(x.days[i]).split(',')[0]) : null) : null)).filter(Boolean), 'Three things, no more.', 'three'));
    if (grew) motion.pop?.(week.querySelector('.wc-lines > :last-child'));
  }
  function go(by) { const to = step + by; if (to < 0) return; if (to >= steps.length) { save(); return; } step = to; paint(); }
  function paint() {
    if (gone) return;
    fill(card, h('div', { class: 'review-steps', role: 'group', 'aria-label': 'Steps' }, names.map((n, i) => h('button', { type: 'button', class: i < step ? 'past' : '', 'aria-current': i === step ? 'step' : null, onclick: () => { step = i; paint(); } }, h('i', {}), h('span', { class: 'label' }, n)))), h('div', { class: 'review-body' }, steps[step]()),
      h('div', { class: 'actions' }, step ? h('button', { class: 'btn', type: 'button', onclick: () => go(-1) }, 'Back') : null, h('button', { class: 'btn primary', type: 'button', onclick: () => go(1) }, step === steps.length - 1 ? 'Finish' : 'Next')));
    side(); motion.run([card.querySelector('.review-body')], { translateX: [24, 0], opacity: [0, 1], duration: 240, ease: 'outCubic' });
    (card.querySelector('.review-body [autofocus]') || card.querySelector('.actions .primary')).focus({ preventScroll: true });
  }
  function read() { // one you finished: to read, or to change
    side();
    fill(card, h('div', { class: 'review-body' }, steps[0](), d.well ? [h('h3', {}, 'What went well'), h('p', { class: 'pre' }, d.well)] : null, d.slipped ? [h('h3', {}, 'What slipped'), h('p', { class: 'pre' }, d.slipped)] : null, d.three.some((t) => t.text) ? [h('h3', {}, 'For the week after'), h('ul', { class: 'plain-list' }, d.three.filter((t) => t.text).map((t) => h('li', { class: t.doneAt ? 'done' : '' }, t.text)))] : null), h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => { step = 1; paint(); } }, 'Change it')));
  }
  const older = d.earlier.filter((w) => w !== d.week); const to = (w) => { location.hash = `#/life/review?week=${w}`; };
  view.append(h('div', { class: 'life review fills' }, pageHead('Weekly review', `${span(d)}. ${d.doneAt ? 'You looked back on this week.' : 'About five minutes.'}`, iconButton('left', 'The week before', () => to(addDays(d.week, -7))), iconButton('right', 'The week after', () => to(d.next), { disabled: d.next > d.today || null }), older.length ? pill('Earlier', () => sheet((close) => [h('h2', {}, 'Earlier reviews'), h('div', { class: 'menu scroll-in' }, older.map((w) => h('button', { type: 'button', onclick: () => { close(); to(w); } }, `${nice(w)} to ${nice(addDays(w, 6))}`))), h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Close'))], { label: 'Earlier reviews' })) : null,
    d.doneAt ? null : pill('Not this week', act(async () => { await life.skipReview(d.week); forget(); location.hash = lifeStart(); }))), h('div', { class: 'review-in' }, card, week)));
  if (d.doneAt && !saved) read(); else paint();
  return () => { gone = true; };
}
