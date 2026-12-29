// Meds, two more views: a month of doses at a glance, and what a doctor may want to see. It counts and
// shows. It never says what to do about a medicine.
import { h, fill, plural, toast } from '../ui/dom.js';
import { sheet, choices, iconButton, pill, checkCircle } from '../ui/kit.js';
import { act, nice, undoToast } from './forms.js';
import { reasonText } from './med-strip.js';
import { howOften } from './meds.js';

const api = window.api.meds; const life = window.api.life;
const HOW = { taken: 'Taken', late: 'More than an hour late', skipped: 'Skipped', missed: 'No answer', open: 'Still open', ahead: 'To come' };
const hm = (ms) => (ms ? new Date(ms).toTimeString().slice(0, 5) : '');
const pad = (n) => String(n).padStart(2, '0');
const shift = (month, n) => { const d = new Date(Number(month.slice(0, 4)), Number(month.slice(5)) - 1 + n, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
const dot = (how) => h('i', { class: `how ${how}`, title: HOW[how] });
export const lastsText = (m) => (!m.lasts ? '' : m.lasts.date === null ? 'Not enough for the next dose.' : `Lasts until ${nice(m.lasts.date)}${m.lasts.days <= 60 ? `, ${plural(m.lasts.days, 'day')}` : ''}.`);
const top = (tabs, title, ...more) => h('div', { class: 'row', style: { justifyContent: 'space-between', marginBottom: '14px' } }, h('h1', { style: { margin: 0 } }, title), h('div', { class: 'row' }, more, tabs));

/** One square a day, one dot a dose. Click a day to see its doses. */
export async function monthView(view, tabs) {
  const page = h('div', { class: 'life meds-page fills' }); view.append(page); let gone = false; let month = null; let day = null; let sig = '';
  function paint(d) {
    if (!day || day.slice(0, 7) !== d.month) day = d.today.slice(0, 7) === d.month ? d.today : d.from;
    const days = Array.from({ length: Number(d.to.slice(8)) }, (_, i) => `${d.month}-${pad(i + 1)}`); const blank = (new Date(`${d.from}T12:00`).getDay() + 6) % 7; const all = Object.values(d.days).flat(); const sum = (w) => all.filter((x) => x.how === w).length;
    const at = (n) => d.days[n] || []; const say = (n) => { const xs = at(n); if (!xs.length) return 'no doses'; return Object.keys(HOW).map((w) => [xs.filter((x) => x.how === w).length, HOW[w].toLowerCase()]).filter(([c]) => c).map(([c, w]) => `${c} ${w}`).join(', '); };
    const go = (n) => () => { month = shift(d.month, n); day = null; sig = ''; draw(); };
    const pick = (n) => { day = n; paint(d); page.querySelector('.mm-day[aria-pressed="true"]')?.focus(); };
    fill(page, top(tabs, 'Meds'), h('div', { class: 'month-in' },
      h('section', { class: 'lg-card', 'aria-label': 'Month' }, h('div', { class: 'row', style: { justifyContent: 'space-between', marginBottom: '8px' } }, h('h2', { style: { margin: 0 } }, new Date(`${d.from}T12:00`).toLocaleDateString('en', { month: 'long', year: 'numeric' })), h('div', { class: 'row', style: { gap: '4px' } }, iconButton('left', 'The month before', go(-1)), d.today.slice(0, 7) === d.month ? null : h('button', { class: 'btn small', type: 'button', onclick: () => { month = null; day = null; sig = ''; draw(); } }, 'This month'), iconButton('right', 'The month after', go(1)))),
        h('div', { class: 'mm-grid', onkeydown: (e) => { const n = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]; const i = days.indexOf(day) + n; if (n && days[i]) { e.preventDefault(); pick(days[i]); } } }, ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((x) => h('span', { class: 'label', 'aria-hidden': 'true' }, x)), Array.from({ length: blank }, () => h('span')),
          days.map((n) => h('button', { type: 'button', class: ['mm-day', !at(n).length && 'none', n > d.today && 'ahead', n === d.today && 'today'].filter(Boolean).join(' '), 'aria-pressed': String(n === day), 'aria-label': `${nice(n)}: ${say(n)}`, onclick: () => pick(n) }, h('b', {}, String(Number(n.slice(8)))), h('span', { class: 'mm-dots' }, at(n).slice(0, 8).map((x) => dot(x.how)), at(n).length > 8 ? `+${at(n).length - 8}` : null)))),
        h('div', { class: 'how-key' }, ['taken', 'late', 'skipped', 'missed', 'ahead'].map((w) => h('span', {}, dot(w), HOW[w])))),
      h('section', { class: 'lg-card', 'aria-label': nice(day), 'aria-live': 'polite' }, h('h2', {}, nice(day)), at(day).length ? h('div', { class: 'items scroll-in', style: { flex: 1, minHeight: 0 } }, at(day).map((x) => h('div', { class: 'item' }, dot(x.how), h('span', { class: 'name' }, `${x.name} ${x.strength || ''}`.trim(), h('span', { class: 'label', style: { display: 'block' } }, [x.takenAt ? `Taken at ${hm(x.takenAt)}` : HOW[x.how], x.reason && x.how === 'skipped' ? reasonText(x.reason).toLowerCase() : null, x.asNeeded ? 'when needed' : null].filter(Boolean).join(', '))), h('span', { class: 'figure' }, hm(x.at))))) : h('p', { class: 'muted grow' }, 'No doses on this day.'),
        h('p', { class: 'small muted', style: { margin: '12px 0 0' } }, all.length ? `This month: ${['taken', 'late', 'skipped', 'missed'].filter(sum).map((w) => `${sum(w)} ${{ taken: 'on time', late: 'late', skipped: 'skipped', missed: 'without an answer' }[w]}`).join(', ') || 'nothing yet'}.` : 'Nothing planned in this month.'), h('p', { class: 'small muted', style: { margin: '4px 0 0' } }, 'To correct a dose, open History under Medicines.'))));
  }
  async function draw() { const now = new Date(); const d = await api.month(month || `${now.getFullYear()}-${pad(now.getMonth() + 1)}`); if (gone) return; const s = JSON.stringify(d); if (s === sig) return; sig = s; paint(d); }
  await draw(); const timer = setInterval(() => draw().catch(() => {}), 20000); const off = window.api.onLifeChanged(() => draw().catch(() => {}));
  return () => { gone = true; clearInterval(timer); off(); };
}

function visitForm(v = null) {
  const f = (label, el) => h('label', { class: 'f' }, h('span', {}, label), el); const now = new Date();
  const title = h('input', { type: 'text', maxlength: 120, required: true, autofocus: true, value: v?.title || '', placeholder: 'Dentist' }); const date = h('input', { type: 'date', required: true, value: v?.date || `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}` }); const time = h('input', { type: 'time', value: v?.time || '' }); const place = h('input', { type: 'text', maxlength: 160, value: v?.place || '' }); const notes = h('textarea', { rows: 3, maxlength: 2000 }, v?.notes || '');
  return sheet((close) => h('form', { class: 'med-form', onsubmit: act(async (e) => { e.preventDefault(); await life.saveVisit({ id: v?.id, title: title.value, date: date.value, time: time.value, place: place.value, notes: notes.value }); close(true); }) }, h('h2', {}, v ? 'This visit' : 'A new visit'), f('Who are you seeing?', title), h('div', { class: 'two' }, f('Day', date), f('Time', time)), f('Where', place), f('Notes', notes), h('p', { class: 'small muted' }, 'It’s in your week too, and reminds you ten minutes before.'),
    h('div', { class: 'actions' }, v ? h('button', { class: 'btn danger', type: 'button', style: { marginRight: 'auto' }, onclick: act(async () => { const r = await life.removeVisit(v.id); close(true); undoToast('Removed.', () => life.putBackVisit(r)); }) }, 'Remove') : null, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'), h('button', { class: 'btn primary', type: 'submit' }, 'Save'))), { label: 'Visit' });
}

/** What the sheet holds, as a page. on: the parts you left in. */
function paper(s, questions, on) {
  const date = (x) => new Date(typeof x === 'number' ? x : `${x}T12:00`).toLocaleDateString('en', { day: 'numeric', month: 'short', year: 'numeric' }); const open = questions.filter((q) => !q.done_at); const row = (cells, tag = 'td') => h('tr', {}, cells.map((c) => h(tag, {}, c)));
  return h('div', { class: 'paper' }, h('h1', {}, 'Medicines'), h('p', {}, `${date(s.from)} to ${date(s.to)}, written down by myself in Forty.`),
    on.has('list') ? [h('h2', {}, 'What I take'), s.medicines.length ? h('table', {}, h('thead', {}, row(['Medicine', 'When', 'Notes'], 'th')), h('tbody', {}, s.medicines.map((m) => row([`${m.name} ${m.strength || ''}`.trim() + (m.status === 'ended' ? ' (ended)' : m.status === 'paused' ? ' (paused)' : ''), howOften(m.schedule), m.notes || ''])))) : h('p', {}, 'Nothing.')] : null,
    on.has('went') ? [h('h2', {}, `The last ${s.days} days`), h('table', {}, h('thead', {}, row(['Medicine', 'On time', 'Over an hour late', 'Skipped', 'No answer'], 'th')), h('tbody', {}, s.medicines.map((m) => row(m.asNeeded ? [m.name, `${m.counts.taken + m.counts.late} times, when needed`, '', '', ''] : [m.name, String(m.counts.taken), String(m.counts.late), String(m.counts.skipped), String(m.counts.missed)]))))] : null,
    on.has('odd') ? [h('h2', {}, 'Doses that went differently'), s.odd.length ? h('table', {}, h('tbody', {}, s.odd.map((o) => row([`${date(o.at)}, ${hm(o.at)}`, o.name, o.how === 'late' ? `taken at ${hm(o.takenAt)}` : o.how === 'skipped' ? `skipped${o.reason ? `: ${reasonText(o.reason).toLowerCase()}` : ''}` : 'no answer'])))) : h('p', {}, 'None.')] : null,
    on.has('ask') && open.length ? [h('h2', {}, 'What I want to ask'), h('table', {}, h('tbody', {}, open.map((q) => row([q.text]))))] : null);
}

/** Preview, choose what is on it, print it or keep it as a PDF. Nothing leaves this PC. */
async function doctorSheet(questions) {
  let days = 30; let s = await api.sheet(30); const on = new Set(['list', 'went', 'odd', 'ask']); const box = h('div', { class: 'scroll', tabindex: 0, role: 'region', 'aria-label': 'Preview', style: { maxHeight: 'min(56vh, 560px)', overflow: 'auto', marginTop: '12px' } }); const draw = () => fill(box, paper(s, questions, on)); draw();
  const printing = async (fn) => { const p = h('div', { class: 'print-only' }, paper(s, questions, on)); document.body.append(p); try { return await fn(); } finally { p.remove(); } };
  return sheet((close) => [h('h2', {}, 'A sheet for the doctor'), h('div', { class: 'row', style: { flexWrap: 'wrap' } }, choices({ label: 'Time', cols: 2, value: 30, options: [[30, '30 days'], [90, '90 days']], onChange: act(async (v) => { days = v; s = await api.sheet(days); draw(); }) }), choices({ label: 'What is on it', many: true, cols: 4, value: new Set(on), options: [['list', 'What I take'], ['went', 'Counts'], ['odd', 'Late and skipped'], ['ask', 'Questions']], onChange: (v) => { on.clear(); for (const x of v) on.add(x); draw(); } })), box,
    h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', style: { marginRight: 'auto' }, onclick: () => close() }, 'Close'), h('button', { class: 'btn', type: 'button', onclick: act(async () => { const name = await printing(() => api.savePdf('Medicines')); if (name) toast(`Saved as ${name}.`); }) }, 'Save as PDF'), h('button', { class: 'btn primary', type: 'button', onclick: act(() => printing(() => window.print())) }, 'Print'))], { cls: 'wide', label: 'A sheet for the doctor' });
}

/** Visits, questions for the next one, and the sheet. */
export async function doctorView(view, tabs) {
  const page = h('div', { class: 'life meds-page fills' }); view.append(page); let gone = false; let sig = '';
  function paint(d, s) {
    const now = new Date(); const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`; const next = d.visits.filter((v) => v.date >= today); const past = d.visits.filter((v) => v.date < today).toReversed(); const open = d.questions.filter((q) => !q.done_at); const done = d.questions.filter((q) => q.done_at);
    const visit = (v) => h('button', { class: 'item plain', type: 'button', onclick: () => visitForm(v) }, h('span', { class: 'name' }, v.title, h('span', { class: 'label', style: { display: 'block' } }, [v.place, v.notes].filter(Boolean).join('. '))), h('span', { class: 'label' }, [nice(v.date), v.time].filter(Boolean).join(', ')));
    const input = h('input', { type: 'text', maxlength: 400, class: 'grow', placeholder: 'What do you want to ask?', 'aria-label': 'What do you want to ask?' });
    const question = (q) => h('div', { class: 'item' }, checkCircle(`Asked: ${q.text}`, Boolean(q.done_at), (yes) => act(() => life.editQuestion(q.id, { done: yes }))()), h('div', { class: 'grow' }, h('div', {}, q.text), q.done_at ? h('textarea', { rows: 1, maxlength: 1000, placeholder: 'What was the answer?', 'aria-label': `The answer to: ${q.text}`, onchange: act((e) => life.editQuestion(q.id, { answer: e.target.value })) }, q.answer || '') : null), iconButton('close', `Remove: ${q.text}`, act(async () => { const r = await life.removeQuestion(q.id); undoToast('Removed.', () => life.restoreQuestion(r)); }), { class: 'icon-btn mini' }));
    const doses = s.medicines.filter((m) => !m.asNeeded).reduce((a, m) => { for (const k of Object.keys(a)) a[k] += m.counts[k] || 0; return a; }, { taken: 0, late: 0, skipped: 0, missed: 0 });
    fill(page, top(tabs, 'Meds'), h('div', { class: 'doctor-in' },
      h('section', { class: 'lg-card' }, h('div', { class: 'row', style: { justifyContent: 'space-between' } }, h('h2', { style: { margin: 0 } }, 'Visits'), pill('A new visit', () => visitForm(), { ic: 'plus' })), h('div', { class: 'items scroll-in' }, next.length ? next.map(visit) : h('p', { class: 'muted' }, 'No visit planned.'), past.length ? [h('p', { class: 'label', style: { margin: '14px 0 4px' } }, 'Before'), past.map(visit)] : null)),
      h('section', { class: 'lg-card' }, h('h2', {}, 'What to ask'), h('form', { class: 'row', style: { marginBottom: '10px' }, onsubmit: act(async (e) => { e.preventDefault(); if (!input.value.trim()) return; await life.askDoctor(input.value); page.querySelector('.doctor-in input')?.focus(); }) }, input, h('button', { class: 'btn', type: 'submit' }, 'Add')), h('div', { class: 'items scroll-in' }, open.map(question), done.length ? [h('p', { class: 'label', style: { margin: '14px 0 4px' } }, 'Asked'), done.map(question)] : null, d.questions.length ? null : h('p', { class: 'muted' }, 'Write it down when you think of it. It’s here when you sit there.'))),
      h('section', { class: 'lg-card' }, h('h2', {}, 'A sheet to take with you'), h('p', { class: 'muted' }, 'What you take, how the last days went, and your questions, on paper or as a PDF.'), h('div', { class: 'scroll-in' }, h('p', { class: 'label', style: { margin: '6px 0' } }, 'The last 30 days'), ['taken', 'late', 'skipped', 'missed'].map((w) => h('div', { class: 'item' }, dot(w), h('span', { class: 'name' }, HOW[w]), h('span', { class: 'figure' }, String(doses[w]))))), h('div', {}, h('button', { class: 'btn primary', type: 'button', disabled: !s.medicines.length, onclick: act(() => doctorSheet(d.questions)) }, 'Look at the sheet'), h('p', { class: 'small muted', style: { margin: '10px 0 0' } }, 'It counts what you answered. It gives no advice, and nothing is sent anywhere.')))));
  }
  async function draw() { const [d, s] = await Promise.all([life.doctor(), api.sheet(30)]); if (gone) return; const now = JSON.stringify([d, s]); if (now === sig) return; if (page.contains(document.activeElement) && document.activeElement.matches('textarea')) return; sig = now; paint(d, s); }
  await draw(); const off = window.api.onLifeChanged(() => draw().catch(() => {})); return () => { gone = true; off(); };
}
