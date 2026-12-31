// How Life behaves: your times and goals, what may remind you, and the quick capture shortcut.
import { h, toast } from '../ui/dom.js';
import { sheet, choices, segmented } from '../ui/kit.js';
import { act, LEVELS, warnNever } from './forms.js';
import { calendarBox } from './calendars.js';
import { drinkSettings } from './measure.js';

const NAMES = { CommandOrControl: 'Ctrl', Control: 'Ctrl', Super: 'Win' };
export const keyName = (k) => k.split('+').map((p) => NAMES[p] || p).join(' + ');

/** Turns a key press into Electron's name for it, or null while only modifiers are down. */
export function accelerator(e) {
  const code = e.code.replace(/^(Key|Digit)/, '');
  if (/^(Control|Shift|Alt|Meta)/.test(e.key)) return null;
  const key = { Space: 'Space', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Enter: 'Return', Backquote: '`', Minus: '-', Equal: '=', Comma: ',', Period: '.', Slash: '/', Semicolon: ';' }[code] || (/^([A-Z0-9]|F\d\d?|Insert|Home|End|PageUp|PageDown)$/.test(code) ? code : null);
  const mods = [e.ctrlKey && 'CommandOrControl', e.altKey && 'Alt', e.shiftKey && 'Shift', e.metaKey && 'Super'].filter(Boolean);
  return key && (mods.some((m) => m !== 'Shift') || /^F\d/.test(key)) ? [...mods, key].join('+') : null;
}

const ASKS = [['word', 'Which word fits'], ['rest', 'How rested you are'], ['body', 'What bothers you'], ['head', 'How full your head is'], ['kind', 'What kind of day it is'], ['size', 'How much you want from it'], ['good', 'What would make it good'], ['best', 'When you’re at your best'], ['left', 'What’s still open'], ['top', 'The three that matter'], ['more', 'Anything else today'], ['habits', 'Your habits, on hard days'], ['remind', 'How much may remind you, on hard days']];

export function lifeOptions(d, cap, morning = null, daily = null) {
  const life = window.api.life;
  const { me, goals } = d; morning?.setAttribute('aria-label', 'Daily check-in'); daily?.setAttribute('aria-label', 'A word to start with');
  const row = (name, hint, ...controls) => h('div', { class: 'field' }, h('div', {}, name, hint ? h('div', { class: 'hint' }, hint) : null), h('div', { class: 'row' }, controls));
  const time = (key, label) => h('input', { type: 'time', value: me[key] || '', 'aria-label': label, onchange: act((e) => life.me({ [key]: e.target.value })) });
  const num = (key, label, scale = 1, attrs = {}) => h('input', { type: 'number', value: goals[key] / scale, 'aria-label': label, style: { width: '86px' }, ...attrs, onchange: act((e) => life.goals({ [key]: Number(e.target.value) * scale })) });
  const level = (key, n, label) => segmented({ label, options: LEVELS.slice(0, n).map(([v, t]) => [v, t]), value: me[key], onChange: act(async (v) => { await life.me({ [key]: v }); if (v === 'never') warnNever(); }) });
  const state = h('span', { class: 'small muted', role: 'status' });
  const say = (s) => { state.textContent = !s.key ? 'Off.' : s.ok ? '' : s.kept ? `${keyName(s.key)} is used by Windows or another program. Still using ${keyName(s.kept)}.` : `${keyName(s.key)} is used by Windows or another program. Choose another one.`; keyBox.value = keyName(s.ok ? s.key : s.kept || s.key) || 'Off'; };
  const keyBox = h('input', { type: 'text', readonly: true, 'aria-label': 'Quick capture shortcut. Press the new keys.', style: { width: '190px' }, onfocus: () => { keyBox.value = 'Press the keys…'; }, onblur: act(async () => say(await life.captureKey())),
    onkeydown: act(async (e) => { if (e.key === 'Tab') return; e.preventDefault(); e.stopPropagation(); if (e.key === 'Escape') { keyBox.blur(); return; } const k = accelerator(e); if (k) { const r = await life.setCaptureKey(k); keyBox.blur(); say(r); if (r.ok) toast(`Quick capture opens with ${keyName(k)}.`); } }) });
  say(cap);
  const on = new Set(ASKS.map(([k]) => k).filter((k) => !(me.noAsk || []).includes(k) && (k !== 'rest' || me.rested !== false)));
  const asked = h('button', { class: 'btn small', type: 'button', onclick: () => sheet((close) => [h('h2', {}, 'What the check-in asks'), h('p', { class: 'muted small' }, 'Tap a question to leave it out. What doesn’t apply on a day is never asked.'),
    choices({ label: 'What the check-in asks', many: true, cols: 2, value: on, options: ASKS, onChange: act(() => { count(); return life.me({ noAsk: ASKS.map(([k]) => k).filter((k) => !on.has(k)), rested: on.has('rest') }); }) }), h('div', { class: 'actions' }, h('button', { class: 'btn primary', type: 'button', onclick: () => close() }, 'Done'))], { label: 'What the check-in asks' }) });
  const count = () => { asked.textContent = on.size === ASKS.length ? 'All questions' : `${on.size} of ${ASKS.length} questions`; }; count();
  const card = (title, ...rows) => h('div', { class: 'lg-card opt-card' }, h('h3', {}, title), rows); const on2 = (key, label, was) => h('input', { type: 'checkbox', class: 'switch', role: 'switch', checked: was, 'aria-label': label, onchange: act((e) => life.me({ [key]: e.target.checked })) });
  const reviewDays = choices({ label: 'Day of the weekly review', cols: 5, value: me.reviewDay ?? 'off', options: [['off', 'Off'], [5, 'Fri'], [6, 'Sat'], [0, 'Sun'], [1, 'Mon']], onChange: act((v) => life.me({ reviewDay: v === 'off' ? null : v })) });
  return {
    life: [
      card('You and your day', row('Your name', 'Only for the greeting.', h('input', { type: 'text', value: me.name, maxlength: 60, 'aria-label': 'Your name', onchange: act((e) => life.me({ name: e.target.value })) })), row('You get up at', 'The day in Plan starts here.', time('wake', 'Wake time')), row('You go to bed at', null, time('bed', 'Bedtime'))),
      card('The check-in', morning ? row('Daily check-in', 'The first time you’re in Life each day: how you feel, your energy, and what the day should be. Only taps.', morning) : null, row('Short check-in', 'One screen instead of a few.', on2('quickCheck', 'Short check-in', me.quickCheck === true)), row('What the check-in asks', 'Mood and energy are always there.', asked), daily ? row('A word to start with', 'Once a day, the first time you open Forty: the ring, and what the name stands for. A tap goes on.', daily) : null),
      card('Goals', row('Water', 'Sizes, how much a day, and coffee.', h('button', { class: 'btn small', type: 'button', onclick: act(() => drinkSettings(d)) }, 'Set')), row('Moving', 'Minutes a day.', num('moveMin', 'Minutes of moving', 1, { min: 5, max: 600 })), row('Reading', 'Pages a day.', num('pages', 'Pages a day', 1, { min: 1, max: 500 }))),
      card('Extras', row('Quick capture', 'Opens a line from anywhere in Windows. Click, then press the keys you want.', keyBox, h('button', { class: 'btn small', type: 'button', onclick: act(async () => say(await life.setCaptureKey(''))) }, 'Turn off'), state), row('Tick habits after training', 'Only for habits where you set the minutes. The one place where Mind touches Life.', on2('gymTick', 'Tick habits after training', me.gymTick))),
      card('Your real calendar', h('p', { class: 'small muted' }, 'Google or Outlook, read-only.'), h('div', { class: 'cal-field' }, calendarBox()))],
    reminders: [
      card('Life, three times a day', row('Morning', 'Your check-in. Empty turns it off.', time('checkIn', 'Morning reminder')), row('Midday', 'What’s left.', time('midday', 'Midday reminder')), row('Evening', 'Move what’s left to tomorrow.', time('closeOut', 'Evening reminder')), row('Water', 'When you’re two glasses behind.', level('waterLevel', 3, 'Water reminder')), row('Nag again after', 'Minutes, for everything set to “Nag”.', h('input', { type: 'number', min: 5, max: 120, value: me.nagEvery, 'aria-label': 'Minutes between nags', onchange: act((e) => life.me({ nagEvery: Number(e.target.value) })) }))),
      card('Life, evening and week', row('Bedtime', '30 minutes before it.', level('bedLevel', 4, 'Bedtime reminder')), row('Wind down', 'A quiet reminder in the evening. Empty turns it off.', time('windAt', 'Wind down at')), (d.routines || []).length ? row('With a routine', 'What comes up when you wind down.', h('select', { 'aria-label': 'Wind down with', onchange: act((e) => life.me({ windRoutine: e.target.value || null })) }, h('option', { value: '' }, 'Only the reminder'), d.routines.map((r) => h('option', { value: r.id, selected: r.id === me.windRoutine }, r.name)))) : null, row('Weekly review', 'Five minutes: what went well, what slipped, three things for next week.', reviewDays), row('At', null, time('reviewAt', 'Time of the weekly review')))],
  };
}
