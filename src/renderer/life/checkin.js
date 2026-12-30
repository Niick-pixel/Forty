// The daily check-in: three steps of taps with your day next to them. Every tap about you is saved at once; what the
// answers do to the day is shown while you choose and only happens on Done. One Undo takes all of it back.
import { h, fill, toast, plural } from '../ui/dom.js';
import { choices, sheet, iconButton, ring } from '../ui/kit.js';
import { icon } from '../ui/icons.js';
import { calm } from '../ui/glass/quality.js';
import { act, nice, howLong } from './forms.js';
import { FEEL, ENERGY, face, battery } from './feel.js';
import { askDose, clock, logTaken } from './med-strip.js';
import { eveningCheck } from './evening.js';
import { dateFacts } from '../../shared/date-facts.js';
import { checkinDay, wordsFor, suggest } from '../../shared/checkin-day.js';

const { life, meds } = window.api;
const BODY = [['nothing', 'Nothing', 'check'], ['headache', 'Headache', 'brain'], ['sore', 'Sore', 'dumbbell'], ['back', 'Back', 'person-standing'], ['stomach', 'Stomach', 'utensils'], ['cold', 'A cold', 'thermometer'], ['allergy', 'Allergy', 'flower-2'], ['other', 'Something else', 'plus']];
const HEAD = [['calm', 'Calm', 'waves'], ['some', 'Some things', 'layers'], ['full', 'Too much', 'wind']];
const REST = [[1, 'Not really', 'moon-star'], [2, 'A bit', 'cloud-moon'], [3, 'Rested', 'sun']];
const KIND = [['normal', 'Normal', 'calendar'], ['work', 'Work', 'briefcase'], ['free', 'Free', 'sun'], ['away', 'On the way', 'plane'], ['people', 'With people', 'users'], ['ill', 'At home, ill', 'bed']];
const GOODS = [['done', 'Get something done', 'check'], ['move', 'Move', 'footprints'], ['people', 'See people', 'users'], ['rest', 'Rest', 'armchair'], ['learn', 'Learn', 'book-open'], ['me', 'Time for me', 'heart'], ['tidy', 'Tidy up', 'sparkles'], ['out', 'Go outside', 'tree-pine']];
const BEST = [['early', 'Early', 'sunrise'], ['midday', 'Midday', 'sun'], ['late', 'Late', 'moon'], ['unsure', 'Don’t know', 'info']];
const HABITS = [['usual', 'As usual', 'repeat'], ['small', 'The small version', 'leaf'], ['one', 'Only one', 'target']];
const REMIND = [['usual', 'As usual', 'bell'], ['less', 'Less', 'layers'], ['medicine', 'Only medicine', 'meds']];
const LEFT = [['today', 'Today'], ['tomorrow', 'Tomorrow'], ['later', 'Next week'], ['drop', 'Drop']];
const PICS = { exercise: 'dumbbell', groceries: 'shopping-cart', laundry: 'shirt', clean: 'sparkles', cook: 'chef-hat', call: 'phone', bill: 'receipt', study: 'graduation-cap', rest: 'armchair', walk: 'footprints', read: 'book-open', work: 'briefcase', mail: 'mail', errands: 'list-checks', family: 'house', friends: 'users', hobby: 'palette' };
const PARTS = ['any', 'morning', 'afternoon', 'evening']; const PART = { any: '', morning: 'Morning', afternoon: 'Day', evening: 'Evening' };
const MOST = 17; // with “Something else” three rows of six

let draft = null; let open = null;

/** Your own words, or the ones you took off the menu. Returns the id. */
function other(d) {
  const line = h('input', { type: 'text', class: 'big-line', placeholder: 'Water the plants', 'aria-label': 'What is it?', maxlength: 60, autofocus: true }); const msg = h('p', { class: 'g-msg bad', role: 'alert', hidden: true });
  return sheet((close) => {
    const list = h('div', {}); const mine = () => d.menu.filter((x) => x.own); const rest = () => d.menu.slice(MOST);
    const draw = () => fill(list, rest().length ? choices({ label: 'More to pick', cols: 3, clear: true, options: rest().map((x) => [x.id, x.name]), onChange: (_, id) => close(id) }) : null, mine().length ? h('details', {}, h('summary', {}, 'Take one of yours away'), h('div', { class: 'items' }, mine().map((x) => h('div', { class: 'item' }, h('span', { class: 'name' }, x.name), iconButton('close', `Take ${x.name} away`, act(async () => { await life.removeActivity(x.id); d.menu = (await life.morning()).menu; draw(); }), { class: 'icon-btn mini' }))))) : null);
    draw();
    return h('form', { class: 'todo-form', onsubmit: async (e) => { e.preventDefault(); try { const id = await life.addActivity({ name: line.value, part: 'any', min: 30 }); d.menu = (await life.morning()).menu; close(id); } catch (err) { msg.textContent = err.message.replace(/^.*?Error: /, ''); msg.hidden = false; } } },
      h('h2', {}, 'Something else'), h('p', { class: 'muted small' }, 'Write your own. It stays in the menu for the next days.'), line, msg, list, h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'), h('button', { class: 'btn primary', type: 'submit' }, 'Add')));
  }, { label: 'Something else' });
}

/** Opens it, once. */
export function openCheckin() { open ||= show().finally(() => { open = null; }); return open; }

async function show() {
  const [d, pills] = await Promise.all([life.morning(), meds.page().catch(() => null)]); const now = new Date(); const hour = now.getHours(); const evening = hour >= 17; const day = !evening && hour >= 12;
  if (draft?.date !== d.date) draft = { date: d.date, picks: new Map(), left: {}, later: new Set(), skip: new Set(), top: d.top.map((t) => t.text) };
  const f = dateFacts(now); const due = await life.morningDue().catch(() => false); const off = new Set(d.me.noAsk || []); if (d.me.rested === false) off.add('rest'); const quick = d.me.quickCheck === true && !evening; const again = d.done;
  const a = { ...d.answers, mood: d.mood, energy: d.energy, rest: d.sleepWell }; delete a.rests; delete a.evening; const asks = (q) => !off.has(q);
  const waiting = (pills?.today || []).filter((x) => !x.answer && x.at <= Date.now());
  const free = d.load?.left ?? 0;
  const plans = d.plans.map((p) => ({ id: p.id, title: p.title, min: p.durationMin || 0, time: p.time, repeats: p.repeats, done: Boolean(p.doneAt) })); const events = (d.events || []).filter((e) => !e.allDay).map((e) => ({ title: e.title, time: e.time, min: e.durationMin, event: true }));
  const habits = d.habits.map((x) => ({ id: x.id, name: x.name, small: x.small, run: x.run?.n || 0, done: x.done })); const left = d.left.slice(0, 5).map((p) => ({ id: p.id, title: p.title, min: p.durationMin || 0, on: p.on }));
  const picks = () => [...draft.picks].map(([id, part]) => { const x = d.menu.find((m) => m.id === id); return x && { id, name: x.name, title: x.name, min: x.min, part }; }).filter(Boolean);
  const result = () => checkinDay({ ...a, later: [...draft.later], left: draft.left, picks: picks(), skip: [...draft.skip] }, { free, plans: [...plans, ...events.map((e, i) => ({ ...e, id: `e${i}`, repeats: true }))], habits, left });

  // --- the questions
  const heads = new Map(); const boxes = {};
  const q = (id, text, box, { note = null, cls = '' } = {}) => { const el = h('section', { class: `ck-q ${cls}`, 'data-q': id }, h('h3', {}, h('i', { class: 'ck-dot', 'aria-hidden': 'true' }), text, note ? h('span', { class: 'small muted' }, note) : null), box); heads.set(id, el); return el; };
  const answered = (id) => ({ dose: !waiting.length, left: left.every((x) => draft.left[x.id]), top: draft.top.some(Boolean), more: draft.picks.size > 0 }[id] ?? (Array.isArray(a[id]) ? a[id].length > 0 : a[id] != null));
  const keep = (id, v) => act(async () => { a[id] = v; paint(); await ({ mood: () => life.metric(d.date, 'mood', v), energy: () => life.metric(d.date, 'energy', v), rest: () => life.metric(d.date, 'sleep_q', v) }[id] || (() => life.answer(d.date, id, v)))(); })();
  const pick = (id, label, options, cols, cls = '') => (boxes[id] = choices({ label, options, cols, cls, clear: true, value: a[id] ?? null, onChange: (v) => keep(id, v) }));
  const several = (id, label, options, cols, most, alone = null) => { const set = new Set(a[id] || []); const order = [...set]; const box = choices({ label, options, cols, many: true, value: set, onChange: (_, hit) => { if (set.has(hit)) { if (hit === alone) { set.clear(); set.add(hit); order.length = 0; } else set.delete(alone); order.push(hit); while (set.size > most) set.delete(order.shift()); } else order.splice(order.indexOf(hit), 1); box.fill(options); keep(id, set.size ? [...set] : null); } }); return (boxes[id] = box); };
  const drawn = (label, words, pic) => words.map((w, i) => [i + 1, w, () => pic(i)]);

  const word = h('div', { class: 'ck-words' }); let wordsNow = '';
  const drawWords = () => { const xs = asks('word') ? wordsFor(a.mood, a.energy) : []; const sig = xs.join(); if (sig === wordsNow) return; const first = !wordsNow; wordsNow = sig; if (a.word?.some((x) => !xs.includes(x)) && xs.length) { a.word = null; life.answer(d.date, 'word', null).catch(() => {}); } fill(word, xs.length ? several('word', 'Which word fits best?', xs.map((x) => [x, x]), 6, 2) : null); word.classList.toggle('on', xs.length > 0); if (xs.length && first && !calm.matches) word.animate([{ opacity: 0, translate: '0 -10px' }, { opacity: 1, translate: '0 0' }], { duration: 260, easing: 'ease-out' }); };
  const dose = () => h('div', { class: 'ck-doses' }, waiting.slice(0, 2).map((x) => { const at = clock(x.at); const row = h('div', { class: 'ck-dose' });
    const say = () => { waiting.splice(waiting.indexOf(x), 1); fill(row, icon('check'), h('b', {}, `${x.name}, ${at}`), h('span', { class: 'muted' }, 'Noted.')); paint(); };
    fill(row, icon('meds'), h('b', { class: 'grow' }, `Did you take ${x.name} at ${at}?`), x.unconfirmed ? null : h('button', { class: 'btn primary', type: 'button', onclick: act(async () => { const r = await logTaken((o) => meds.taken(x.key, o), x.name); if (r !== false) say(); }) }, 'Yes'), h('button', { class: 'btn', type: 'button', onclick: act(async () => { if (await askDose(x)) say(); }) }, x.unconfirmed ? 'Answer' : 'Not like that')); return row; }));
  const sizes = () => { const w = f.weekday === 'Saturday' || f.weekday === 'Sunday' || d.off ? ['Little', 'Some', 'Full'] : ['Little', 'Normal', 'A lot']; return [['little', w[0], .35], ['normal', w[1], .6], ['lot', w[2], .8]].map(([id, n, k]) => [id, [h('b', {}, n), h('small', {}, `about ${howLong(Math.max(15, Math.round((free * k) / 30) * 30))}`)]]); };

  const topBox = h('div', { class: 'ck-top' });
  function drawTop() {
    const ideas = [...d.ideas, ...plans.filter((p) => !p.done).map((p) => ({ text: p.title, from: 'today' }))].filter((x, i, all) => all.findIndex((y) => y.text.toLowerCase() === x.text.toLowerCase()) === i && !draft.top.includes(x.text)).slice(0, 8);
    const put = (text, el) => { const i = draft.top.findIndex((t) => !t); if (i < 0) { toast('Three is enough. Tap one of them to free its place.', 3000); return; } draft.top[i] = text; const from = el.getBoundingClientRect(); drawTop(); paint(); if (!calm.matches) { const to = topBox.querySelectorAll('.ck-place')[i]; const r = to.getBoundingClientRect(); to.firstChild.nextSibling.animate([{ translate: `${from.left - r.left - 40}px ${from.top - r.top}px` }, { translate: '0 0' }], { duration: 320, easing: 'cubic-bezier(.2, 1, .3, 1)' }); } };
    fill(topBox, h('div', { class: 'ck-places' }, draft.top.map((t, i) => h('button', { type: 'button', class: `ck-place ${t ? 'full' : ''}`, 'aria-label': t ? `${i + 1}: ${t}. Take it out` : `Place ${i + 1}, empty`, disabled: !t, onclick: () => { draft.top[i] = ''; drawTop(); paint(); } }, h('b', { class: 'figure' }, String(i + 1)), h('span', {}, t || ['The one that matters most', 'Then this', 'And this'][i]), t ? icon('close') : null))),
      ideas.length ? h('div', { class: 'choices ck-ideas', role: 'group', 'aria-label': 'Ideas for the three', style: { '--cols': Math.min(4, Math.max(2, ideas.length)) } }, ideas.map((x) => h('button', { type: 'button', title: x.from ? `From ${x.from}` : null, onclick: (e) => put(x.text, e.currentTarget) }, h('span', {}, x.text)))) : null,
      h('form', { class: 'ck-own', onsubmit: (e) => { e.preventDefault(); const i = e.target.querySelector('input'); if (i.value.trim()) { put(i.value.trim().slice(0, 200), i); } } }, h('input', { type: 'text', placeholder: 'Or write one', 'aria-label': 'Write one of the three', maxlength: 200 })));
  }
  const moreBox = h('div', {});
  function drawMore() {
    const xs = d.menu.slice(0, MOST); for (const id of draft.picks.keys()) if (!xs.some((x) => x.id === id)) { const x = d.menu.find((m) => m.id === id); if (x) { xs.pop(); xs.push(x); } }
    fill(moreBox, h('div', { class: 'choices many tiles6', role: 'group', 'aria-label': 'Anything else today?', style: { '--cols': 6 } }, xs.map((x) => { const part = draft.picks.get(x.id); return h('button', { type: 'button', 'aria-pressed': String(part !== undefined), 'data-id': x.id, title: part !== undefined ? 'Tap again for another part of the day' : null, onclick: () => { const at = PARTS.indexOf(part); if (part === undefined) draft.picks.set(x.id, 'any'); else if (at < 3) draft.picks.set(x.id, PARTS[at + 1]); else draft.picks.delete(x.id); drawMore(); paint(); moreBox.querySelector(`[data-id="${CSS.escape(x.id)}"]`)?.focus(); } }, icon(PICS[x.id] || 'list-checks'), h('span', {}, x.name), part && part !== 'any' ? h('small', {}, PART[part]) : null); }),
      h('button', { type: 'button', onclick: act(async () => { const id = await other(d); if (id) { draft.picks.set(id, 'any'); drawMore(); paint(); } }) }, icon('plus'), h('span', {}, 'Something else'))));
  }
  const leftBox = () => h('div', { class: 'ck-left' }, left.map((x) => h('div', { class: 'ck-row' }, h('span', { class: 'grow' }, x.title, h('small', { class: 'muted' }, ` ${nice(x.on)}`)), choices({ label: x.title, cols: 4, cls: 'small', clear: true, options: LEFT, value: draft.left[x.id] || null, onChange: (v) => { if (v) draft.left[x.id] = v; else delete draft.left[x.id]; paint(); } }))));

  // --- the steps
  const mood = () => q('mood', 'How do you feel?', h('div', {}, pick('mood', 'How do you feel?', drawn('', FEEL.map((x) => x[1]), face), 5, 'faces'), word)); const energy = () => q('energy', 'How much energy do you have?', pick('energy', 'How much energy do you have?', drawn('', ENERGY, battery), 5, 'faces'));
  const rest = () => (asks('rest') && !evening ? q('rest', 'How rested are you?', pick('rest', 'How rested are you?', REST, 3)) : null);
  const size = () => (asks('size') ? q('size', 'How much do you want from today?', pick('size', 'How much do you want from today?', sizes(), 3, 'big')) : null); const top = () => { if (!asks('top')) return null; drawTop(); return q('top', 'The three that matter', topBox, { note: 'Tap an idea and it takes the next place.' }); };
  const you = () => [waiting.length ? q('dose', 'First, your medicine', dose()) : null, mood(), h('div', { class: 'ck-two' }, energy(), rest()), quick ? null : asks('body') ? q('body', 'Does anything bother you?', several('body', 'Does anything bother you?', BODY, 8, 7, 'nothing')) : null, !quick && asks('head') ? q('head', 'How full is your head?', pick('head', 'How full is your head?', HEAD, 3)) : null];
  const theDay = () => [asks('kind') ? q('kind', 'What kind of day is it?', pick('kind', 'What kind of day is it?', KIND, 6, 'tall')) : null, size(), asks('good') ? q('good', 'What would make it a good day?', several('good', 'What would make it a good day?', GOODS, 4, 2), { note: 'Up to two.' }) : null, asks('best') && d.monday && !d.best ? q('best', 'When are you at your best?', pick('best', 'When are you at your best?', BEST, 4), { note: 'Asked on Mondays until you know. Long things go there.' }) : null];
  const thePlan = () => { const hard = (a.mood && a.mood <= 2) || (a.energy && a.energy <= 2) || a.kind === 'away' || a.rest === 1 || a.head === 'full' || again; if (asks('more')) drawMore(); return [left.length && asks('left') ? q('left', 'Still open from before', leftBox()) : null, top(), asks('more') ? q('more', 'Anything else today?', moreBox, { note: 'Tap twice to choose a part of the day.' }) : null, hard && a.kind !== 'ill' ? h('div', { class: 'ck-two' }, habits.length && asks('habits') ? q('habits', 'Your habits today', pick('habits', 'Your habits today', HABITS, 3)) : null, asks('remind') ? q('remind', 'How much may I remind you?', pick('remind', 'How much may I remind you?', REMIND, 3)) : null) : null]; };
  const steps = evening ? [['You', you]] : quick ? [['Today', () => [...you(), size(), top()]]] : [['You', you], ['The day', theDay], ...(d.first ? [] : [['The plan', thePlan]])]; const list = steps.filter(([, fn], i) => i === 0 || fn().some(Boolean));

  // --- the day, live
  const live = h('aside', { class: 'ck-live', 'aria-label': 'Your day' }); const gauge = ring(0, 'What you want from today', h('div', {})); let rows = new Map();
  function drawLive(r) {
    const at = new Map([...live.querySelectorAll('[data-row]')].map((x) => [x.dataset.row, x.getBoundingClientRect().top])); const all = [];
    const put = (key, x, extra) => all.push({ key, title: x.title, time: x.time || null, part: x.part, ...extra });
    for (const e of events) put(`e:${e.title}${e.time}`, e, { event: true }); for (const p of plans) put(p.id, p, { done: p.done, gone: draft.later.has(p.id), wait: r.waits.find((w) => w.id === p.id), undo: () => { draft.later.delete(p.id); paint(); } });
    for (const x of left) if (draft.left[x.id] === 'today') put(x.id, x, { fresh: true, undo: () => { delete draft.left[x.id]; repaint(); } }); for (const x of picks()) put(`p:${x.id}`, x, { fresh: true, undo: () => { draft.picks.delete(x.id); drawMore(); paint(); } }); for (const x of r.adds) put(`g:${x.good}`, x, { fresh: true, undo: () => { draft.skip.add(x.good); paint(); } });
    const partOf = (x) => (x.time ? (x.time < '12:00' ? 0 : x.time < '18:00' ? 1 : 2) : { morning: 0, afternoon: 1, evening: 2 }[x.part] ?? 3); const groups = ['Morning', 'Day', 'Evening', 'Any time'].map((n, i) => [n, all.filter((x) => partOf(x) === i).sort((x, y) => String(x.time).localeCompare(String(y.time)))]);
    gauge.set(r.room ? r.minutes / r.room : 0); gauge.classList.toggle('over', r.over > 0); fill(gauge.lastChild, h('div', { class: 'figure' }, howLong(r.minutes)), h('div', { class: 'small muted' }, r.room ? `of ${howLong(r.room)}` : 'planned'));
    const row = (x) => h('div', { class: `ck-item ${x.done ? 'done' : ''} ${x.gone ? 'gone' : ''} ${x.fresh ? 'fresh' : ''}`, 'data-row': x.key }, h('span', { class: 'time' }, x.gone ? icon('arrow') : x.time || (x.fresh ? icon('plus') : x.done ? icon('check') : h('i', {}))), h('span', { class: 'grow' }, x.title, x.gone ? h('small', {}, ' tomorrow') : x.wait ? h('small', {}, ` ${x.wait.why}`) : null), x.gone ? h('button', { class: 'btn small', type: 'button', onclick: x.undo }, 'Keep') : x.wait ? h('button', { class: 'btn small hinted', type: 'button', onclick: () => { draft.later.add(x.key); paint(); } }, 'Tomorrow') : x.fresh ? iconButton('close', `Take ${x.title} out`, x.undo, { class: 'icon-btn mini' }) : null);
    fill(live, h('h3', {}, 'Your day'), h('div', { class: 'ck-gauge' }, gauge, h('div', {}, h('b', {}, r.over ? `${howLong(r.over)} more than you wanted` : r.room ? 'It fits' : `${howLong(free)} free until bed`), h('p', { class: 'small muted' }, r.room && !r.over ? `${howLong(Math.max(0, r.room - r.minutes))} to spare. ${howLong(free)} free until bed.` : r.over ? 'What could wait has a button.' : 'Say how much you want, and it shows if the day fits.'))),
      h('div', { class: 'ck-day' }, all.length ? groups.filter(([, xs]) => xs.length).map(([n, xs]) => h('section', {}, h('h4', {}, n), xs.map(row))) : h('p', { class: 'muted' }, 'Nothing planned yet. A free day is fine too.')), r.waits.length > 1 ? h('button', { class: 'btn', type: 'button', onclick: () => { r.waits.forEach((w) => draft.later.add(w.id)); paint(); } }, `Move all ${r.waits.length} to tomorrow`) : null,
      r.says.length ? h('ul', { class: 'ck-says' }, r.says.map((s) => h('li', {}, icon('spark'), s))) : null);
    if (!calm.matches && rows.size) live.querySelectorAll('[data-row]').forEach((x) => { const was = at.get(x.dataset.row); if (was === undefined) x.animate([{ opacity: 0, translate: '-14px 0' }, { opacity: 1, translate: '0 0' }], { duration: 240, easing: 'ease-out' }); else { const by = was - x.getBoundingClientRect().top; if (Math.abs(by) > 2) x.animate([{ translate: `0 ${by}px` }, { translate: '0 0' }], { duration: 240, easing: 'cubic-bezier(.2, 1, .3, 1)' }); } });
    rows = new Map(all.map((x) => [x.key, x]));
  }

  // --- the frame
  let step = 0; let close = () => {}; const stage = h('div', { class: 'ck-stage', tabindex: -1 }); const tabs = h('nav', { class: 'ck-steps', 'aria-label': 'Steps' }); const foot = h('div', { class: 'ck-foot' });
  function paint() { if (!asks('word')) word.hidden = true; drawWords(); for (const [id, el] of heads) el.classList.toggle('has', answered(id)); const hint = suggest(a); for (const k of ['size', 'habits', 'remind']) boxes[k]?.suggest?.(hint[k]); drawLive(result()); drawFoot(); }
  const repaint = () => { drawStep(0); paint(); };
  function drawFoot() {
    const last = step === list.length - 1; const openQs = [...heads].filter(([id, el]) => el.isConnected && !answered(id) && !['more', 'body'].includes(id)).length;
    fill(foot, due && !again ? h('button', { class: 'btn ghost', type: 'button', onclick: act(async () => { await life.skipMorning(); close(); }) }, 'Not today') : null, h('span', { class: 'grow small muted' }, openQs && [...heads.keys()].some(answered) ? `${plural(openQs, 'question')} still open. That’s fine.` : ''),
      step ? h('button', { class: 'btn', type: 'button', onclick: () => go(step - 1) }, 'Back') : null, last ? null : h('button', { class: 'btn', type: 'button', onclick: finish }, 'Enough for today'), h('button', { class: 'btn primary big', type: 'button', onclick: last ? finish : () => go(step + 1) }, last ? (evening ? 'On to the evening check' : 'Done') : 'Next', last ? null : icon('right')));
    fill(tabs, list.length > 1 ? list.map(([n], i) => h('button', { type: 'button', 'aria-current': i === step ? 'step' : null, class: i < step ? 'past' : null, onclick: () => go(i) }, h('b', {}, i < step ? icon('check') : String(i + 1)), n)) : null);
  }
  function drawStep(dir) { heads.clear(); for (const k of Object.keys(boxes)) if (k !== 'word') delete boxes[k]; wordsNow = ''; const page = h('div', { class: 'ck-page' }, list[step][1]()); const old = stage.firstChild; fill(stage, page); if (dir && old && !calm.matches) page.animate([{ opacity: 0, translate: `${dir * 40}px 0` }, { opacity: 1, translate: '0 0' }], { duration: 280, easing: 'cubic-bezier(.2, 1, .3, 1)' }); }
  function go(to) { const dir = Math.sign(to - step); step = Math.min(list.length - 1, Math.max(0, to)); drawStep(dir); paint(); stage.focus({ preventScroll: true }); }

  let done = false;
  const finish = act(async () => {
    const r = result(); const send = { picks: [...picks(), ...r.adds.map((x) => ({ id: `good:${x.good}`, name: x.title, min: x.min, part: 'any' }))], left: draft.left, top: draft.top, later: r.later, off: r.off, rests: r.habits.filter((x) => x.how === 'rest').map((x) => x.id) };
    const from = !calm.matches && [...stage.querySelectorAll('.ck-place.full')].map((x) => [x.getBoundingClientRect(), x.querySelector('span').textContent]); const res = await life.startDay(send); done = true; draft = null; close(true);
    const moved = res.moved || 0; const small = r.habits.filter((x) => x.how === 'small').length; const parts = [res.made && `${plural(res.made, 'thing')} added`, moved && `${moved} moved`, small && `${plural(small, 'habit')} smaller`, send.rests.length && `${plural(send.rests.length, 'habit')} resting`, r.off && 'a day off'].filter(Boolean);
    if (parts.length) toast([`${parts.join(', ').replace(/^./, (c) => c.toUpperCase())}.`, ' ', h('button', { class: 'btn small', type: 'button', style: { marginLeft: '10px' }, onclick: (e) => { e.currentTarget.closest('.toast').remove(); act(async () => { await life.undoStartDay(); toast('Everything is as it was. Your answers stay.', 3500); })(); } }, 'Undo')], 10000); else toast(evening ? 'Noted.' : 'Noted. Have a good day.', 3000);
    if (from?.length) land(from); if (evening) eveningCheck();
  });
  /** The three fly into their card on Home. */
  function land(from) { const to = document.querySelector('[data-tile="three"]'); if (!to || to.classList.contains('away')) return; const r = to.getBoundingClientRect(); from.forEach(([b, text], i) => { const c = h('div', { class: 'ck-fly', 'aria-hidden': 'true', style: { left: `${b.left}px`, top: `${b.top}px`, width: `${Math.min(b.width, 420)}px` } }, text); document.body.append(c); c.animate([{ opacity: 1 }, { opacity: 0, translate: `${r.left + 30 - b.left}px ${r.top + 60 + i * 50 - b.top}px`, scale: '.8' }], { duration: 420, delay: i * 60, easing: 'cubic-bezier(.3, .8, .3, 1)', fill: 'both' }).finished.catch(() => {}).then(() => c.remove()); }); }

  const away = () => close(); addEventListener('hashchange', away, { once: true }); // it belongs to Life: another page doesn't open under it
  const since = Object.values(d.since || {}).sort()[0]; const hello = again ? (hour < 12 ? 'This morning you said' : 'Today you said') : day ? 'How is it going?' : `${f.hello.replace(/[.?]$/, '')}${d.me.name ? `, ${d.me.name}` : ''}${f.hello.slice(-1)}`;
  const ok = await sheet((shut) => { close = shut; drawStep(0); setTimeout(paint, 0); return [h('header', { class: 'ck-head' }, h('div', { class: 'grow' }, h('h2', { tabindex: -1, autofocus: true }, hello), h('p', { class: 'muted' }, again && since ? `Since ${new Date(since).toTimeString().slice(0, 5)}. Change what’s different now.` : d.first ? 'A few taps each morning. They set up the day, and show you later what goes with a good one.' : `${f.weekday}, ${f.day} ${f.month}. Tap what fits, leave out the rest.`)), tabs, iconButton('close', 'Later', () => close())), h('div', { class: 'ck-body' }, stage, live), foot]; }, { cls: `checkin ${evening ? 'short' : ''}`.trim(), label: 'Check-in' });
  removeEventListener('hashchange', away); if (!ok && !done && due) life.morningLater().catch(() => {}); return ok;
}
