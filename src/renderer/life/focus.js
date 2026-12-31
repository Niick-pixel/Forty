// Focus: pick one thing, start a timer, and see how long it really took.
import { h, fill, plural, toast } from '../ui/dom.js';
import { ring, segmented, pill, iconButton, nothing } from '../ui/kit.js';
import { icon } from '../ui/icons.js';
import { barsChart } from '../ui/charts.js';
import { focusRoom } from './focus-room.js';
import { pageHead } from '../ui/board.js';
import { act, undoToast, nice, howLong } from './forms.js';

const life = window.api.life;
const MINUTES = [15, 25, 45, 60, 90];
export const passed = (s) => s.ms + (s.runningSince ? Date.now() - s.at : 0);
export const mmss = (ms) => { const t = Math.max(0, Math.round(ms / 1000)); const m = Math.floor(t / 60); return `${m}:${String(t % 60).padStart(2, '0')}`; };

/** What you could work on: today's plans, your three, what you sent to today, and The List. */
export const tasksOf = (d) => [
  ...d.plans.filter((p) => !p.doneAt).map((p) => ({ title: p.title, kind: 'plan', refId: p.id, refDate: p.date, min: p.durationMin, from: p.time || 'Today' })),
  ...(d.tasks || []).map((t) => ({ title: t.title, kind: 'task', refId: t.id, from: t.project })),
  ...d.top.filter((t) => t.text && !t.doneAt).map((t) => ({ title: t.text, kind: 'top', refId: String(t.slot), refDate: d.date, from: `Top ${t.slot}` })),
  ...d.sent.filter((x) => !x.done_at).map((x) => ({ title: x.text, kind: 'list', refId: x.id, from: 'Today' })),
  ...d.list.filter((x) => !x.done_at).map((x) => ({ title: x.text, kind: 'list', refId: x.id, from: 'The List' })),
];

/** Ends the session and says how long it was. */
export const finishSession = (done) => act(async () => { const row = await life.finishFocus({ done }); toast(row ? `${row.title}: ${howLong(Math.max(1, Math.round(row.ms / 60000)))}, planned ${howLong(row.planned_min)}.` : 'Under a minute, so it wasn’t saved.', 5000); })();

/** The running session. Ticks by itself; stop() ends the ticking. */
export function runningCard(s, { small = false } = {}) {
  const time = h('div', { class: 'figure focus-time' }); const line = h('div', { class: 'label', role: 'status' });
  const r = ring(0, 'Focus', time, line); const plan = s.plannedMin * 60000;
  const finish = (done) => () => finishSession(done);
  const tick = () => { const ms = passed(s); const left = plan - ms; r.set(ms / plan); time.textContent = mmss(Math.abs(left)); const say = !s.runningSince ? 'paused' : s.rest ? (left >= 0 ? 'of the break' : 'break is over') : left >= 0 ? `left of ${howLong(s.plannedMin)}` : 'over'; if (line.textContent !== say) line.textContent = say; };
  tick(); const timer = setInterval(tick, 500);
  const el = h('div', { class: `focus-now ${small ? 'small-focus' : ''}` }, r, h('div', { class: 'focus-side' }, h('b', { class: 'focus-title' }, s.rest ? `Break, then round ${s.round + 1} of ${s.rounds}` : s.title),
    s.rest ? h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: act(() => life.nextRound()) }, `Start round ${s.round + 1}`), pill('That’s enough', finish(false), { cls: 'ghost' })) : h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: finish(true) }, s.kind && s.kind !== 'project' ? 'Done, tick it' : 'Done'), h('button', { class: 'btn', type: 'button', onclick: act(() => (s.runningSince ? life.pauseFocus() : life.resumeFocus())) }, s.runningSince ? 'Pause' : 'Go on'),
      pill('+5 min', act(() => life.extendFocus(5))), pill('Stop here', finish(false), { cls: 'ghost' }))));
  return { el, stop: () => clearInterval(timer) };
}

/** Choose a task and minutes. */
export function startForm(d, { few = 6, dial = false, rounds = null } = {}) {
  let n = 1; let rest = rounds?.rest || 5;
  const tasks = tasksOf(d); let pick = null; let min = 25;
  const name = h('input', { type: 'text', placeholder: tasks.length ? 'Or something else' : 'What will you work on?', 'aria-label': 'What will you work on?', maxlength: 200, 'data-keep': 'focus-name', oninput: () => { pick = null; mark(); } });
  const mins = segmented({ label: 'Minutes', options: MINUTES.map((m) => [m, `${m}`]), value: 25, onChange: (m) => { min = m; turn(); } });
  const time = h('div', { class: 'figure focus-time' }); let dialRing = null; const face = dial ? h('div', { class: 'focus-dial', 'aria-hidden': 'true' }, (dialRing = ring(1, '', time, h('div', { class: 'label' }, 'ready when you are')))) : null; const turn = () => { time.textContent = `${min}:00`; dialRing?.set?.(min / 90); }; turn();
  const rows = tasks.slice(0, few).map((t) => h('button', { class: 'task-pick lg-inset', type: 'button', 'aria-pressed': 'false', onclick: () => { pick = pick === t ? null : t; name.value = ''; if (pick?.min) { min = MINUTES.reduce((a, b) => (Math.abs(b - t.min) < Math.abs(a - t.min) ? b : a)); mins.set(min); turn(); } mark(); } }, h('span', { class: 'grow' }, t.title), h('span', { class: 'label' }, t.from)));
  const pause = segmented({ label: 'Break', options: [[5, '5'], [10, '10'], [15, '15']], value: [5, 10, 15].includes(rest) ? rest : 5, onChange: (v) => { rest = v; } }); const pauseBox = h('span', { class: 'row', hidden: true }, pause, h('span', { class: 'label' }, 'minutes off'));
  const times = rounds ? h('div', { class: 'row focus-rounds' }, segmented({ label: 'Rounds', options: [[1, 'Once'], [2, '2 rounds'], [3, '3'], [4, '4'], [6, '6']], value: 1, onChange: (v) => { n = v; pauseBox.hidden = v === 1; } }), pauseBox) : null;
  const mark = () => rows.forEach((b, i) => b.setAttribute('aria-pressed', String(tasks[i] === pick)));
  const go = act(async (e) => { e.preventDefault(); const t = name.value.trim() ? { title: name.value } : pick; if (!t) { name.focus(); toast('Pick something, or write it down.'); return; } if (n > 1) await life.focusRounds({ work: min, rest, n }); await life.startFocus({ rounds: n, title: t.title, kind: t.kind, refId: t.refId, refDate: t.refDate, plannedMin: min }); });
  if (dial) return h('form', { class: 'focus-form focus-two', onsubmit: go }, h('div', { class: 'focus-pick' }, h('h2', {}, 'What now?'), rows.length ? h('div', { class: 'task-list' }, rows) : nothing('Plans and to-dos for today are listed here.', null, 'list'), name), h('div', { class: 'focus-clock' }, face, h('div', { class: 'focus-set' }, h('span', { class: 'label' }, 'Minutes'), mins, h('span', { class: 'label' }, 'Rounds'), times), h('button', { class: 'btn primary focus-go', type: 'submit' }, icon('play'), 'Start')));
  return h('form', { class: 'focus-form', onsubmit: go }, face, rows.length ? h('div', { class: 'task-list' }, rows) : null, name, times, h('div', { class: 'row' }, mins, h('span', { class: 'label' }, 'minutes'), h('button', { class: 'btn primary', type: 'submit' }, icon('play'), 'Start')));
}

export async function renderFocus(view) {
  const page = h('div', { class: 'life focus-page fills' }); const main = h('section', { class: 'lg-card focus-main', 'aria-label': 'Focus session' }); const side = h('section', { class: 'lg-card' }); const chart = h('section', { class: 'lg-card focus-chart' });
  page.append(pageHead('Focus', 'One thing at a time. It pauses by itself when the PC sleeps or Forty is closed.'), h('div', { class: 'focus-grid' }, main, side, chart)); view.append(page);
  let gone = false; let run = null; let sig = ''; let room = null; let out = null; let look = 'days'; // out: the session whose room you left
  const back = pill('Back into the room', () => { out = null; sig = ''; draw(); }, { ic: 'window' }); back.hidden = true; page.firstElementChild.append(back);
  const LOOK = { days: 'Days', hours: 'Hours', what: 'What on' }; const looks = segmented({ label: 'Show minutes by', options: Object.entries(LOOK), value: look, onChange: (v) => { look = v; sig = ''; draw(); } });
  async function draw() {
    const [f, d] = await Promise.all([life.focus(), life.today()]); if (gone) return;
    const now = JSON.stringify([f.current && { ...f.current, ms: 0, at: 0 }, f.sessions, f.current ? f.current.rest && tasksOf(d) : tasksOf(d), out]); if (now === sig) return; sig = now;
    const typing = room && document.activeElement === room.thought ? room.thought.value : null; run?.stop(); room?.stop(); room?.el.remove(); room = null; if (!f.current) out = null; back.hidden = !f.current;
    if (f.current && out === null) { room = focusRoom(f.current, d, () => { out = true; sig = ''; draw(); }); page.append(room.el); if (typing !== null) { room.thought.value = typing; room.thought.focus(); } else room.el.querySelector('.btn.primary').focus({ preventScroll: true }); }
    run = f.current && !room ? runningCard(f.current) : null;
    const typed = main.querySelector('input[type="text"]')?.value;
    fill(main, run ? run.el : room ? null : startForm(d, { few: 14, dial: true, rounds: f.rounds }));
    if (typed && !run && !room) main.querySelector('input[type="text"]').value = typed;
    const total = f.sessions.reduce((a, s) => a + s.ms, 0);
    fill(side, h('h2', {}, 'Today'), h('div', { class: 'figure', style: { fontSize: '52px', lineHeight: 1 } }, howLong(Math.round(total / 60000))), h('div', { class: 'label', style: { marginBottom: '10px' } }, f.sessions.length ? `in ${plural(f.sessions.length, 'session')}` : 'No sessions yet.'),
      f.sessions.map((s) => { const real = s.ms / 60000; const top = Math.max(real, s.planned_min);
        return h('div', { class: 'session' }, h('div', { class: 'item' }, h('span', { class: 'name' }, s.finished ? h('span', { class: 'ok-mark', title: 'Finished' }, icon('check')) : null, s.title), iconButton('close', `Remove “${s.title}”`, act(async () => { const r = await life.removeFocus(s.id); undoToast('Removed.', () => life.restoreFocus(r)); }), { class: 'icon-btn mini' })),
          h('div', { class: 'versus', role: 'img', 'aria-label': `${Math.round(real)} minutes, planned ${s.planned_min}` }, h('i', { class: 'plan', style: { width: `${(s.planned_min / top) * 100}%` } }), h('i', { class: 'real', style: { width: `${(real / top) * 100}%` } })), h('div', { class: 'small muted' }, `${howLong(Math.max(1, Math.round(real)))}, planned ${howLong(s.planned_min)}`)); }),
      h('p', { class: 'small muted', style: { margin: '14px 0 0' } }, f.guess === null ? `Your guesses: after five finished sessions you’ll see whether things take longer than you think, and your day counts with it. ${f.judged} so far.` : Math.abs(f.guess - 1) < 0.1 ? 'Your guesses are close: things take about as long as you plan.' : `Things take you about ${Math.round(Math.abs(f.guess - 1) * 100)} % ${f.guess > 1 ? 'longer' : 'less time'} than you plan (last ${f.judged}).`));
    const data = look === 'days' ? f.days.map((x) => ({ label: nice(x.date), short: x.date.slice(8), value: x.min })) : f.hours.map((v, i) => ({ label: `${String(i).padStart(2, '0')}:00`, short: i % 3 ? '' : String(i), value: v })).slice(5);
    fill(chart, h('header', { class: 'row' }, h('h2', { class: 'grow' }, look === 'days' ? 'Focused minutes, two weeks' : 'Focused minutes, 30 days'), looks), look === 'what' ? (f.what.length ? h('div', { class: 'focus-what' }, f.what.map((x) => h('div', { class: 'bucket' }, h('div', { class: 'row' }, h('span', { class: 'grow small' }, x.name), h('span', { class: 'figure' }, howLong(Math.max(1, x.min)))), h('div', { class: 'meter' }, h('div', { style: { width: `${(x.min / f.what[0].min) * 100}%` } }))))) : nothing('What you focused on, by project, shows up here.', null, 'bars')) : data.some((x) => x.value) ? barsChart(data, { format: (v) => `${v} min`, ariaLabel: look === 'days' ? 'Focused minutes per day, last two weeks' : 'Focused minutes by hour of the day, last 30 days' }) : nothing('Your first session shows up here.', null, 'bars'));
  }
  await act(draw)();
  const off = window.api.onLifeChanged(draw);
  return () => { gone = true; run?.stop(); room?.stop(); off(); };
}
