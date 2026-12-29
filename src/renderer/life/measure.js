// What you note about yourself, in taps: drinks, sleep, moving, what was part of a day. Today, Body and a
// day's own page share it. d is today's data (life.today() or life.home()).
import { h, fill, plural } from '../ui/dom.js';
import { sheet, choices, iconButton, ring, segmented } from '../ui/kit.js';
import { sleepClock, lasts, hoursOf } from '../ui/clock.js';
import { weekSpark } from '../ui/charts.js';
import { act, undoToast, nice, howLong } from './forms.js';
import { uiSound } from '../ui/sounds.js';
import { minutes, clock } from '../../shared/sleep-times.js';

const life = window.api.life;
const say1 = (n) => String(Math.round(n * 10) / 10);
const hm = (ms) => new Date(ms).toTimeString().slice(0, 5);

// --- drinks
const litres = (d) => d.drinkSettings?.unit === 'litres';
export const inLitres = (d, glasses) => String(Math.round(glasses * (d.drinkSettings?.glassMl || 250) / 50) / 20);
/** 3.4 glasses, or 0.85 litres. */
export const drunk = (d, glasses) => (litres(d) ? inLitres(d, glasses) : say1(glasses));
export const drunkUnit = (d, n = 2) => (litres(d) ? 'litres' : n === 1 ? 'glass' : 'glasses');
export const drunkSay = (d, glasses) => `${drunk(d, glasses)} ${drunkUnit(d, glasses)}`;

export const pour = (d, x) => act(async () => { uiSound('pour'); const id = await life.drink({ ...x, on: d.date }); undoToast(`${x.name || 'Added'}, ${x.ml} ml.`, () => life.undrink(id)); return id; });

/** Which sizes there are, how much is a glass, and what a coffee counts. */
export function drinkSettings(d) {
  const s = structuredClone(d.drinkSettings); const box = h('div', { class: 'items' }); let goal = d.goals.water;
  const ml = (value, label, on) => h('input', { type: 'number', min: 20, max: 3000, step: 10, value, 'aria-label': label, style: { width: '92px' }, onchange: (e) => on(Number(e.target.value)) });
  const draw = () => fill(box, s.sizes.map((x, i) => h('div', { class: 'item' }, h('input', { type: 'text', class: 'grow', value: x.name, maxlength: 24, 'aria-label': `Name of size ${i + 1}`, onchange: (e) => { x.name = e.target.value; } }), ml(x.ml, `${x.name} in millilitres`, (n) => { x.ml = n; }), 'ml', s.sizes.length > 1 ? iconButton('close', `Remove ${x.name}`, () => { s.sizes.splice(i, 1); draw(); }, { class: 'icon-btn mini' }) : null)), s.sizes.length < 6 ? h('button', { class: 'btn small', type: 'button', onclick: () => { s.sizes.push({ name: 'Mug', ml: 300 }); draw(); } }, 'Add a size') : null);
  draw();
  const goalBox = h('span', { class: 'row' }); const goalDraw = () => { const l = s.unit === 'litres'; fill(goalBox, h('input', { type: 'number', step: l ? 0.25 : 1, min: l ? 0.25 : 1, max: l ? 10 : 30, value: l ? (goal * s.glassMl) / 1000 : goal, 'aria-label': 'Goal for a day', style: { width: '92px' }, onchange: (e) => { goal = Math.min(30, Math.max(1, Math.round(l ? (Number(e.target.value) * 1000) / s.glassMl : Number(e.target.value)))); } }), l ? 'litres a day' : 'glasses a day'); };
  goalDraw();
  return sheet((close) => h('form', { onsubmit: act(async (e) => { e.preventDefault(); await life.drinkSettings(s); if (goal !== d.goals.water) await life.goals({ water: goal }); close(true); }) }, h('h2', {}, 'Your drinks'),
    h('p', { class: 'label' }, 'Sizes you use'), box, h('p', { class: 'label', style: { marginTop: '14px' } }, 'Goal'), h('div', { class: 'row' }, goalBox, segmented({ label: 'Count in', options: [['glasses', 'Glasses'], ['litres', 'Litres']], value: s.unit, onChange: (v) => { s.unit = v; goalDraw(); } })),
    h('div', { class: 'row', style: { marginTop: '10px' } }, 'One glass is', ml(s.glassMl, 'One glass in millilitres', (n) => { s.glassMl = n; goalDraw(); }), 'ml'),
    h('p', { class: 'label', style: { marginTop: '14px' } }, 'A cup of coffee or tea counts'), choices({ label: 'Coffee and tea count', cols: 3, value: s.coffee, options: [[1, 'In full'], [0.5, 'Half'], [0, 'Not at all']], onChange: (v) => { s.coffee = v; } }),
    h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'), h('button', { class: 'btn primary', type: 'submit' }, 'Save'))), { label: 'Your drinks' });
}

/** The sizes as one block, coffee last. */
export const sizeChoices = (d, after = () => {}) => { const s = d.drinkSettings; const list = [...s.sizes.map((x) => ({ ...x, kind: 'water' })), { name: 'Coffee or tea', ml: 200, kind: 'coffee' }]; const box = h('div', { class: 'choices', role: 'group', 'aria-label': 'What did you drink?', style: { '--cols': String(Math.min(4, list.length)) } }, list.map((x) => h('button', { type: 'button', 'aria-label': `${x.name}, ${x.ml} ml`, onclick: async () => { await pour(d, x)(); after(); } }, h('span', {}, x.name, h('span', { class: 'label', style: { display: 'block' } }, `${x.ml} ml`))))); return box; };

/** When you drank, on a line from getting up to bed, and the longest gap in it. */
export function drinkDay(d) {
  const list = (d.drinks || []).filter((x) => x.at).sort((a, b) => a.at - b.at); if (!list.length) return null;
  const up = minutes(d.sleepTimes?.[d.date]?.up || d.me.wake); let bed = minutes(d.me.bed); if (bed <= up) bed += 1440; const from = Math.min(up, minutes(hm(list[0].at))); const to = Math.max(bed, minutes(hm(list.at(-1).at)) + 1); const x = (m) => ((m - from) / (to - from)) * 100;
  const now = minutes(hm(Date.now())); const stops = [Math.min(up, minutes(hm(list[0].at))), ...list.map((q) => minutes(hm(q.at))), Math.max(now, minutes(hm(list.at(-1).at)))]; let gap = 0; let at = 0; for (let i = 1; i < stops.length; i++) if (stops[i] - stops[i - 1] > gap) { gap = stops[i] - stops[i - 1]; at = stops[i - 1]; }
  return h('div', { class: 'drink-day' }, h('div', { class: 'day-track', role: 'img', 'aria-label': `Drinks at ${list.map((q) => hm(q.at)).join(', ')}` }, list.map((q) => h('i', { class: q.kind, title: `${hm(q.at)}${q.ml ? `, ${q.ml} ml` : ''}`, style: { left: `${x(minutes(hm(q.at)))}%` } }))), h('div', { class: 'day-ends muted' }, h('span', {}, clock(from)), h('span', {}, gap >= 90 ? `Longest gap: ${howLong(gap)}, from ${clock(at)}` : 'Nicely spread'), h('span', {}, clock(to))));
}

/** Another size, coffee, and what's noted today. */
export function drinkSheet(d) {
  return sheet((close) => { const list = (d.drinks || []).toReversed(); return [h('h2', {}, 'What did you drink?'), sizeChoices(d, () => close(true)), drinkDay(d),
    list.length ? h('div', { class: 'items scroll drink-list', style: { marginTop: '12px', maxHeight: '260px' } }, list.map((x) => { const row = h('div', { class: 'item' }, h('span', { class: 'figure' }, x.at ? hm(x.at) : '–'), h('span', { class: 'name' }, x.kind === 'coffee' ? 'Coffee or tea' : 'Water', h('span', { class: 'label' }, x.ml ? `${x.ml} ml` : `${say1(x.glasses)} glass`)), iconButton('close', `Take away the one ${x.at ? `at ${hm(x.at)}` : 'without a time'}`, act(async () => { await life.undrink(x.id); row.remove(); }), { class: 'icon-btn mini' })); return row; })) : null,
    h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', style: { marginRight: 'auto' }, onclick: () => { close(); drinkSettings(d); } }, 'Sizes and goal'), h('button', { class: 'btn primary', type: 'button', onclick: () => close() }, 'Done'))]; }, { label: 'What did you drink?' });
}

// --- sleep
export const usualTimes = (d) => { const t = d.sleepTimes?.[d.date]; if (t) return [t.bed, t.up]; const usual = d.bedtime?.usual || d.me.bed; const up = d.sleep != null ? clock(minutes(usual) + d.sleep) : d.me.wake; return [usual, up]; };

/** The clock for one day. The day is the one you woke up on. */
export function sleepSheet(date, { bed, up, goal, sleep = null }) {
  let [b, u] = [bed, up];
  return sheet((close) => h('form', { class: 'sleep-sheet', onsubmit: act(async (e) => { e.preventDefault(); await life.sleepTimes(date, b, u); close(true); }) }, h('h2', {}, `The night before ${nice(date)}`), h('p', { class: 'muted' }, 'Drag the moon to when you went to bed and the sun to when you got up.'),
    sleepClock({ bed, up, goal, onChange: (x, y) => { b = x; u = y; } }),
    h('div', { class: 'actions' }, sleep === null ? null : h('button', { class: 'btn', type: 'button', style: { marginRight: 'auto' }, onclick: act(async () => { await life.metric(date, 'sleep_min', null); close(true); undoToast('Taken away.', () => life.metric(date, 'sleep_min', sleep)); }) }, 'Not noted'), h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'), h('button', { class: 'btn primary', type: 'submit', autofocus: true }, 'Save'))), { label: 'When did you sleep?' });
}

/** Bars of the last nights against the goal; the best ones are stronger. */
export function nightBars(nights, goal) {
  const have = nights.filter((x) => x.value != null).map((x) => x.value); const top = Math.max(goal * 1.15, ...have);
  return [h('div', { class: 'nights', role: 'img', 'aria-label': `The last ${nights.length} nights: ${nights.map((x) => (x.value == null ? 'no data' : `${(x.value / 60).toFixed(1)} hours`)).join(', ')}`, style: { '--goal': `${(1 - goal / top) * 100}%` } }, nights.map((x) => h('i', { title: x.value == null ? nice(x.date) : `${nice(x.date)}: ${hoursOf(x.value)} h`, class: x.value == null ? 'no' : x.value >= goal ? 'best' : 'close', style: { height: `${((x.value || 0) / top) * 100}%` } }))),
    h('div', { class: 'night-days label', 'aria-hidden': 'true' }, nights.map((x) => h('span', {}, new Date(`${x.date}T12:00`).toLocaleDateString('en', { weekday: 'narrow' }))))];
}
export const bedSay = (b) => (b ? `Usually in bed around ${b.usual}, ${b.spread <= 15 ? 'very regular' : `give or take ${howLong(Math.round(b.spread / 5) * 5)}`}.` : null);

/** The large sleep card: the clock, fourteen nights, and how regular they are. */
export function sleepCard(d, keep) {
  const [b, u] = usualTimes(d); const set = d.sleepTimes?.[d.date];
  if (keep.clock?.moving?.()) keep.clock.set(b, u); else keep.clock = sleepClock({ bed: b, up: u, goal: d.goals.sleepMin, dim: d.sleep === null, onChange: (x, y) => act(() => life.sleepTimes(keep.date, x, y))() });
  keep.date = d.date; const nights = d.recent.map((x) => ({ date: x.date, value: x.sleep })); const noted = nights.filter((x) => x.value !== null); const best = noted.toSorted((x, y) => y.value - x.value)[0]; const diff = d.sleep === null ? 0 : d.sleep - d.goals.sleepMin;
  return h('div', { class: 'sleep-in' }, keep.clock, h('div', { class: 'grow' }, h('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'flex-start' } }, h('div', {}, h('b', {}, d.sleep === null ? 'When did you sleep?' : diff === 0 ? 'Right on your goal' : `${howLong(Math.abs(diff))} ${diff > 0 ? 'over' : 'under'} your goal`), h('div', { class: 'label' }, d.sleep === null ? 'Drag the moon and the sun.' : set ? 'last night' : 'Only the hours are noted. The clock keeps the times too.')),
    h('div', { class: 'row', style: { gap: 0, flexWrap: 'nowrap' } }, iconButton('minus', '15 minutes less', act(() => life.metric(d.date, 'sleep_min', Math.max(0, (d.sleep ?? d.goals.sleepMin) - 15))), { class: 'icon-btn mini' }), iconButton('plus', '15 minutes more', act(() => life.metric(d.date, 'sleep_min', (d.sleep ?? d.goals.sleepMin) + (d.sleep === null ? 0 : 15))), { class: 'icon-btn mini' }))),
    noted.length ? nightBars(nights, d.goals.sleepMin) : h('p', { class: 'muted small' }, 'Your last fourteen nights show here.'),
    noted.length > 2 ? h('p', { class: 'small muted' }, bedSay(d.bedtime) || `Best: ${hoursOf(best.value)} on ${nice(best.date)}.`) : null));
}

// --- moving
/** What, and how long. Two taps and it's noted. */
export function moveSheet(d, date = d.date, after = () => {}) {
  let kind = null; let own = false; const word = h('input', { type: 'text', maxlength: 30, placeholder: 'What was it?', 'aria-label': 'What was it?', hidden: true, style: { width: '100%', marginTop: '8px' } });
  return sheet((close) => {
    const long = choices({ label: 'How long', cols: 6, value: null, options: [5, 10, 15, 20, 30, 45, 60, 75, 90, 120].map((n) => [n, n < 60 ? `${n} min` : howLong(n)]).slice(0, 10), onChange: act(async (n) => { const k = own ? word.value.trim() : kind; if (!k) { long.value = null; note.textContent = own ? 'Write what it was first.' : 'Choose what it was first.'; return; } const id = await life.addMove({ kind: k, minutes: n, on: date }); close(true); undoToast(`${k}, ${howLong(n)}.`, () => life.removeMove(id)); after(); }) });
    const note = h('p', { class: 'small', role: 'status', style: { minHeight: '20px', margin: '8px 0 0' } });
    const mine = (d.moves || []).filter((x) => x.date === date);
    return [h('h2', {}, date === d.date ? 'What moved you?' : nice(date)), choices({ label: 'What', cols: 4, options: [...d.moveKinds.map((k) => [k, k]), ['', 'Something else']], value: null, onChange: (v) => { own = v === ''; kind = v; word.hidden = !own; if (own) word.focus(); note.textContent = ''; } }), word, h('p', { class: 'label', style: { margin: '14px 0 6px' } }, 'How long'), long, note,
      mine.length ? h('div', { class: 'items' }, mine.map((x) => { const row = h('div', { class: 'item' }, h('span', { class: 'name' }, x.kind), h('span', { class: 'label' }, howLong(x.minutes)), iconButton('close', `Take away ${x.kind}`, act(async () => { await life.removeMove(x.id); row.remove(); }), { class: 'icon-btn mini' })); return row; })) : null,
      h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Close'))];
  }, { label: 'What moved you?' });
}

/** A day and a week next to each other, so one rest day spoils nothing. */
export function moveCard(d) {
  const week = d.goals.moveMin * 5; const what = (d.moves || []).slice(-3).map((x) => `${x.kind} ${x.minutes}`).join(', ');
  return h('div', { class: 'mover-in' }, h('div', { class: 'rings' }, ring(d.move / d.goals.moveMin, 'Moving today', h('div', { class: 'figure' }, String(d.move)), h('div', { class: 'label' }, `of ${d.goals.moveMin}`)), ring((d.moveWeek || 0) / week, 'Moving this week', h('div', { class: 'figure' }, String(d.moveWeek || 0)), h('div', { class: 'label' }, `of ${week}`))),
    h('div', { class: 'grow' }, h('div', { class: 'label' }, what || 'Minutes today and this week.'), h('div', { class: 'row' }, h('button', { class: 'btn small primary', type: 'button', onclick: () => moveSheet(d) }, 'I moved'), h('button', { class: 'btn small', type: 'button', 'aria-label': 'Add 10 minutes', onclick: act(() => life.addMetric(d.date, 'move_min', 10)) }, '+10'))), h('div', { class: 'mover-week' }, weekSpark(d.recent.slice(-7).map((x) => ({ label: `${nice(x.date)}: ${x.move || 0} min`, value: x.move })), `The last seven days: ${d.recent.slice(-7).map((x) => x.move || 0).join(', ')} minutes`), h('div', { class: 'night-days label', 'aria-hidden': 'true' }, d.recent.slice(-7).map((x) => h('span', {}, new Date(`${x.date}T12:00`).toLocaleDateString('en', { weekday: 'narrow' }))))));
}

// --- what was part of a day
/** Tags under the face. on: a Set of today's. */
export function tagRow(date, words, on, { most = 12 } = {}) {
  const mine = new Set(on); const box = h('div', { class: 'tags', role: 'group', 'aria-label': 'What was part of it' });
  const chip = (t) => h('button', { class: 'chip', type: 'button', 'aria-pressed': String(mine.has(t)), onclick: act(async (e) => { const yes = !mine.has(t); if (yes) mine.add(t); else mine.delete(t); e.currentTarget.setAttribute('aria-pressed', String(yes)); await life.tag(date, t, yes); }) }, t);
  const draw = () => { const list = [...new Set([...mine, ...words])]; const show = words.filter((t) => mine.has(t) || list.indexOf(t) < most); fill(box, [...new Set([...show, ...mine])].map(chip), h('button', { class: 'chip', type: 'button', onclick: own }, 'Something else…')); };
  const own = () => { const input = h('input', { type: 'text', maxlength: 30, placeholder: 'One word or two', 'aria-label': 'What was part of it?', style: { width: '170px' } }); const add = act(async () => { const t = input.value.trim(); if (!t) { draw(); return; } mine.add(t); if (!words.includes(t)) words = [...words, t]; await life.tag(date, t, true); draw(); }); input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } if (e.key === 'Escape') { e.stopPropagation(); draw(); } }); input.addEventListener('blur', add); box.lastChild.replaceWith(input); input.focus(); };
  draw(); return box;
}

export { lasts, hoursOf, say1, hm, plural };
