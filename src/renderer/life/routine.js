// Routines: small steps one after another. Play fills the card with one step and its minutes; the whole
// routine is one tick on your day, and after a few runs it knows how long it really takes you.
import { h, fill, plural, toast } from '../ui/dom.js';
import { ring, choices, iconButton, pill, sheet, nothing, checkCircle } from '../ui/kit.js';
import { icon } from '../ui/icons.js';
import { pageHead } from '../ui/board.js';
import { playSound } from '../ui/sounds.js';
import { state } from '../state.js';
import { act, reason, field, howLong, undoToast, nice } from './forms.js';
import { mmss } from './focus.js';
import { addDays } from '../../shared/recurrence.js';

const life = window.api.life;
const DAYS = [[1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat'], [0, 'Sun']];
// what you can tap together. Nothing here is on your day until you save it.
const KINDS = [
  ['Morning', 'sun', [['Drink a glass of water', 1], ['Make the bed', 2], ['Stretch', 5], ['Shower', 10], ['Breakfast', 15], ['Brush teeth', 3], ['Get dressed', 5], ['Look at today', 3], ['Pack the bag', 5]]],
  ['Evening', 'moon', [['Tidy the kitchen', 10], ['Clothes for tomorrow', 3], ['Look at tomorrow', 3], ['Shower', 10], ['Brush teeth', 3], ['Phone away', 1], ['Read', 15], ['Write one line', 2], ['Lights out', 1]]],
  ['Before the gym', 'gauge', [['Change clothes', 5], ['Fill the bottle', 1], ['Something small to eat', 5], ['Pack a towel', 1], ['Choose the exercises', 3], ['Warm up', 8]]],
  ['Leaving the house', 'door', [['Keys, wallet, phone', 1], ['Windows closed', 2], ['Stove off', 1], ['Rubbish out', 3], ['Bag and lunch', 3], ['Lights off', 1]]],
];
export const routineIcon = (r) => r.icon || 'repeat';
const when = (r) => [r.days ? (r.days.join() === '1,2,3,4,5' ? 'Weekdays' : r.days.join() === '0,6' ? 'Weekends' : DAYS.filter(([d]) => r.days.includes(d)).map(([, t]) => t).join(', ')) : r.at ? 'Every day' : null, r.at && `at ${r.at}`].filter(Boolean).join(' ');
const about = (r) => (r.usual ? (Math.abs(r.usual - r.min) >= 2 ? `usually ${howLong(r.usual)}, planned ${howLong(r.min)}` : `about ${howLong(r.usual)}`) : `about ${howLong(r.min)}`);
export const play = (r) => act(async () => { const { current } = await life.routines(); if (current && current.id !== r.id && !await sheet((close) => [h('h2', {}, `“${current.name}” is still running`), h('p', { class: 'muted' }, 'Only one at a time. The steps you did there still count.'), h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Go on with it'), h('button', { class: 'btn primary', type: 'button', onclick: () => close(true) }, `Start “${r.name}”`))], { label: 'A routine is running' })) { location.hash = `#/life/routine/${current.id}`; return; }
  if (current && current.id !== r.id) await life.stopRoutine({ keep: true }); if (current?.id !== r.id) await life.startRoutine(r.id); location.hash = `#/life/routine/${r.id}`; })();

/** Adds one, or changes one. Resolves with its id. */
export function routineForm(r = null) {
  let kind = null; let steps = r ? r.steps.map((s) => ({ ...s })) : []; const days = new Set(r?.days || [0, 1, 2, 3, 4, 5, 6]);
  const name = h('input', { type: 'text', value: r?.name || '', maxlength: 80, required: true, autocomplete: 'off', placeholder: 'Morning' }); const at = h('input', { type: 'time', value: r?.at || '', 'aria-label': 'Time' }); const remind = h('input', { type: 'checkbox', class: 'switch', checked: Boolean(r?.remind) });
  const list = h('div', { class: 'items rt-steps' }); const ideas = h('div', { class: 'chips' }); const own = h('input', { type: 'text', maxlength: 120, placeholder: 'Your own step', 'aria-label': 'Your own step' }); const msg = h('p', { class: 'g-msg bad', role: 'alert', hidden: true }); const sum = h('span', { class: 'small muted', role: 'status' });
  const draw = () => {
    fill(list, steps.map((s, i) => h('div', { class: 'item' }, h('span', { class: 'figure when' }, String(i + 1)), h('input', { type: 'text', class: 'plain grow', value: s.title, maxlength: 120, 'aria-label': `Step ${i + 1}`, oninput: (e) => { s.title = e.target.value; } }),
      iconButton('minus', `${s.title}: a minute less`, () => { s.min = Math.max(1, s.min - 1); draw(); }, { class: 'icon-btn mini' }), h('span', { class: 'rt-min' }, `${s.min} min`), iconButton('plus', `${s.title}: a minute more`, () => { s.min = Math.min(180, s.min + 1); draw(); }, { class: 'icon-btn mini' }),
      iconButton('up', `${s.title}: earlier`, () => { if (i) { steps.splice(i - 1, 0, steps.splice(i, 1)[0]); draw(); } }, { class: 'icon-btn mini', disabled: i === 0 }), iconButton('close', `Remove ${s.title}`, () => { steps.splice(i, 1); draw(); }, { class: 'icon-btn mini' }))));
    list.hidden = !steps.length; sum.textContent = steps.length ? `${plural(steps.length, 'step')}, ${howLong(steps.reduce((a, s) => a + s.min, 0))}` : 'Tap what belongs to it.';
    const left = (kind ? KINDS.find(([k]) => k === kind)[2] : KINDS.flatMap(([, , x]) => x).filter(([t], i, all) => all.findIndex(([u]) => u === t) === i).slice(0, 14)).filter(([t]) => !steps.some((s) => s.title === t));
    fill(ideas, left.map(([title, min]) => h('button', { class: 'chip', type: 'button', onclick: () => { steps.push({ title, min }); draw(); } }, icon('plus'), title)));
  };
  const add = () => { const t = own.value.trim(); if (!t) return; steps.push({ title: t, min: 5 }); own.value = ''; draw(); own.focus(); };
  own.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }); draw();
  return sheet((close) => h('form', { class: 'med-form', onsubmit: async (e) => {
    e.preventDefault(); add(); const v = { id: r?.id, name: name.value, icon: r?.icon || KINDS.find(([k]) => k === kind)?.[1] || null, steps, days: [...days], at: at.value || null, remind: remind.checked };
    try { close(await life.saveRoutine(v)); } catch (err) { msg.textContent = reason(err); msg.hidden = false; }
  } }, h('h2', {}, r ? 'Change this routine' : 'New routine'), r ? null : choices({ label: 'What kind', cols: 4, options: KINDS.map(([k, ic]) => [k, k, ic]), onChange: (v) => { if (!name.value || KINDS.some(([k]) => k === name.value)) name.value = v; kind = v; draw(); } }),
  field('Name', name), h('div', { class: 'f' }, h('span', { class: 'row', style: { justifyContent: 'space-between' } }, 'Steps', sum), h('div', { class: 'scroll rt-scroll' }, list), ideas, h('div', { class: 'quick' }, own, h('button', { class: 'btn', type: 'button', onclick: add }, 'Add'))),
  h('div', { class: 'f' }, h('span', {}, 'On these days'), choices({ label: 'Days', many: true, cols: 7, value: days, options: DAYS })), h('div', { class: 'row rt-when' }, field('At (optional)', at), h('label', { class: 'row check-line' }, remind, 'Remind me then')), msg,
  h('div', { class: 'actions' }, r ? h('button', { class: 'btn danger', type: 'button', style: { marginRight: 'auto' }, onclick: act(async () => { await life.removeRoutine(r.id); close(); if (location.hash.startsWith('#/life/routine/')) location.hash = '#/life/today'; undoToast('Routine removed.', () => life.removeRoutine(r.id, false)); }) }, 'Remove') : null, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'), h('button', { class: 'btn primary', type: 'submit' }, r ? 'Save' : 'Create'))), { cls: 'wide', label: r ? 'Change this routine' : 'New routine' });
}

const over = (out) => { if (!out) return; if (out.run) return; if (out.done) undoToast(`${out.name}: ${out.steps} of ${plural(out.of, 'step')} in ${howLong(Math.max(1, Math.round(out.ms / 60000)))}.`, () => life.removeRun(out.done)); else toast('Nothing done, so it isn’t counted.', 4000); };
/** The step that's on: its minutes run down, and three answers. stop() ends the ticking. */
export function stepCard(run, { small = false } = {}) {
  const s = run.steps[run.step]; const total = (s.min + run.extra) * 60000; const skew = Date.now() - run.now; const time = h('div', { class: 'figure focus-time' }); const line = h('div', { class: 'label', role: 'status' }); const r = ring(0, s.title, time, line); let rang = total - (Date.now() - skew - run.stepAt) <= 0;
  const tick = () => { const left = total - (Date.now() - skew - run.stepAt); r.set(1 - left / total); time.textContent = mmss(Math.abs(left)); const say = left >= 0 ? `of ${howLong(s.min + run.extra)}` : 'over'; if (line.textContent !== say) line.textContent = say; if (left <= 0 && !rang) { rang = true; playSound('soft', (state.settings.reminderVolume ?? 0.7) * 0.7); } };
  tick(); const timer = setInterval(tick, 500); const go = (what) => act(async () => over(await life.nextStep(what)));
  const after = run.steps[run.step + 1];
  return { stop: () => clearInterval(timer), el: h('div', { class: `rt-run ${small ? 'small-run' : ''}` }, r, h('div', { class: 'rt-side' }, h('div', { class: 'label' }, `Step ${run.step + 1} of ${run.steps.length}`), h('b', { class: 'rt-name' }, s.title), h('div', { class: 'small muted' }, after ? `Then: ${after.title}` : 'The last one'),
    h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: go('done') }, icon('check'), 'Done'), h('button', { class: 'btn', type: 'button', onclick: go('skip') }, 'Skip'), pill('2 more minutes', act(() => life.moreTime(2)), { cls: 'ghost' })))) };
}

/** The card: your routines with Play, or the step that's on. */
export const routineCard = {
  icon: 'repeat', part: (d) => [d.routines, d.routine && { ...d.routine, now: 0 }], fact: (d) => (d.routine ? d.routine.name : ''), actions: () => [iconButton('plus', 'New routine', () => routineForm())],
  draw(d, keep) {
    keep.run?.stop(); keep.stop = () => keep.run?.stop(); keep.run = d.routine ? stepCard(d.routine, { small: true }) : null; if (keep.run) return keep.run.el;
    if (!d.routines.length) return nothing('A few small steps in a row: your morning, leaving the house.', h('button', { class: 'btn small', type: 'button', onclick: () => routineForm() }, 'Make one'), 'list');
    return h('div', { class: 'items scroll-in' }, d.routines.map((r) => h('div', { class: `item rt-row ${r.done ? 'done' : ''}` }, checkCircle(`${r.name}, done today`, r.done, act((on) => life.tickRoutine(r.id, d.date, on))), h('a', { class: 'name', href: `#/life/routine/${r.id}` }, r.name, h('span', { class: 'label' }, r.done ? (r.done.min ? `${howLong(r.done.min)} today` : 'Done today') : [when(r), about(r)].filter(Boolean).join(', '))), r.done ? null : iconButton('play', `Play ${r.name}`, () => play(r)))));
  },
};

export async function renderRoutine(view, params) {
  const id = params.id; const page = h('div', { class: 'life routine-page fills' }); view.append(page); let gone = false; let run = null; let sig = '';
  async function draw() {
    const { today, list, current, days } = await life.routines(); if (gone) return; const r = list.find((x) => x.id === id);
    if (!r) { run?.stop(); fill(page, pageHead('Routine', null), h('section', { class: 'lg-card grow-card' }, nothing('That routine isn’t here any more.', h('a', { class: 'btn', href: '#/life/today' }, 'Open Today'), 'list'))); return; }
    const on = current?.id === id ? current : null; const now = JSON.stringify([r, on && { ...on, now: 0 }, days[id]]); if (now === sig) return; sig = now; run?.stop(); run = on ? stepCard(on) : null;
    const did = new Set(days[id] || []); const two = Array.from({ length: 14 }, (_, i) => addDays(today, i - 13)); const top = Math.max(r.min, ...r.last, 1);
    fill(page, pageHead(r.name, [when(r), about(r)].filter(Boolean).join(', '), pill('Change', () => routineForm(r)), on ? pill('Stop here', act(async () => over(await life.stopRoutine({ keep: true })))) : null),
      h('div', { class: 'rt-grid' }, h('section', { class: 'lg-card rt-main', 'aria-label': r.name }, run ? run.el : h('div', { class: 'rt-ready' }, ring(r.done ? 1 : 0, r.name, h('div', { class: 'figure focus-time' }, String(r.usual || r.min)), h('div', { class: 'label' }, r.usual ? 'minutes, usually' : 'minutes')), h('p', { class: r.done ? '' : 'muted' }, r.done ? (r.done.min ? `Done today, in ${howLong(r.done.min)}.` : 'Done today.') : 'One step at a time. Put the phone down first.'), h('button', { class: `btn ${r.done ? '' : 'primary'}`, type: 'button', onclick: () => play(r) }, icon('play'), r.done ? 'Again' : 'Start'))),
        h('section', { class: 'lg-card' }, h('h2', {}, 'Steps'), h('div', { class: 'items scroll-in' }, r.steps.map((s, i) => { const x = on?.log[i]; return h('div', { class: `item ${x?.did ? 'done' : ''} ${on?.step === i ? 'now' : ''} ${x && !x.did ? 'skipped' : ''}`, 'aria-current': on?.step === i ? 'step' : null }, h('span', { class: 'figure when' }, x?.did ? icon('check') : String(i + 1)), h('span', { class: 'name' }, s.title), h('span', { class: 'label' }, x ? (x.did ? mmss(x.ms) : 'skipped') : `${s.min} min`)); }))),
        h('section', { class: 'lg-card' }, h('h2', {}, 'How long it takes you'), r.last.length ? h('div', { class: 'rt-last', role: 'img', 'aria-label': `The last runs in minutes: ${r.last.join(', ')}. Planned: ${r.min}.`, style: { '--plan': `${(r.min / top) * 100}%` } }, r.last.map((m) => h('span', {}, h('b', {}, String(m)), h('i', { style: { height: `${(m / top) * 100}%` } })))) : nothing('Run it a few times and the honest minutes show here.', null, 'bars'),
          h('div', { class: 'rt-days' }, h('span', { class: 'label' }, `${two.filter((d) => did.has(d)).length} times in two weeks`), h('span', { class: 'dots', 'aria-hidden': 'true' }, two.map((d) => h('i', { class: did.has(d) ? 'on' : null, title: nice(d) })))))));
  }
  if (params.get?.('play')) { history.replaceState(null, '', `#/life/routine/${id}`); const r = (await life.routines()).list.find((x) => x.id === id); if (r) play(r); }
  await act(draw)(); const off = window.api.onLifeChanged(() => draw().catch(() => {})); return () => { gone = true; run?.stop(); off(); };
}
