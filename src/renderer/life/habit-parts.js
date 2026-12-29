// What every list of habits shares: its picture and colour, the way to tick it, and what its run says.
import { h, plural } from '../ui/dom.js';
import { checkCircle, iconButton, sheet } from '../ui/kit.js';
import { icon } from '../ui/icons.js';
import { act, undoToast, howLong } from './forms.js';
import { toast } from '../ui/dom.js';
import { milestone, onceMissed } from '../../shared/milestones.js';
import { READY } from '../../shared/ready-habits.js';

const life = window.api.life; const num = (n) => String(Math.round(n * 100) / 100);
export const own = (x) => (x.colour ? `own-${x.colour}` : '');
export const habitPic = (x) => h('span', { class: `hb-pic ${own(x)}`, 'aria-hidden': 'true' }, icon(x.icon || (x.kind === 'limit' ? 'pause' : 'repeat')));

/** "20 of 30 push-ups", "45 of at most 60 min". */
export const amountSay = (x) => (x.kind === 'tick' ? '' : `${num(x.value || 0)} of ${x.kind === 'limit' ? 'at most ' : ''}${num(x.target)}${x.unit ? ` ${x.unit}` : ''}`);
const cheer = (x) => async () => { const now = (await life.today()).habits.find((q) => q.id === x.id); const say = now && now.done && milestone(now.run); if (say) toast(`${x.name}: ${say}`, 6000); };
export const tickHabit = (x, date, on, how) => act(async () => { await life.habit(x.id, date, on, how); if (on) await cheer(x)(); })();
export const setValue = (x, date, v) => act(async () => { await life.habitValue(x.id, date, v); if (!x.done && x.kind === 'number' && v >= x.target) await cheer(x)(); })();

const typeIt = (x, date) => { const input = h('input', { type: 'number', min: 0, step: 'any', value: x.value ?? '', autofocus: true, 'aria-label': x.name, style: { width: '130px', fontSize: '24px' } });
  return sheet((close) => h('form', { onsubmit: (e) => { e.preventDefault(); close(true); setValue(x, date, input.value === '' ? null : Number(input.value)); } }, h('h2', {}, x.name), h('p', { class: 'muted' }, x.kind === 'limit' ? `At most ${num(x.target)}${x.unit ? ` ${x.unit}` : ''} a day.` : `${num(x.target)}${x.unit ? ` ${x.unit}` : ''} a day.`), h('div', { class: 'row' }, input, x.unit || ''), h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'), h('button', { class: 'btn primary', type: 'submit' }, 'Save'))), { label: x.name }); };

/** The control at the end of a row: a tick, or a number you tap up. A limit with nothing noted can be ticked as "none". */
export function habitControl(x, date, { short = false } = {}) {
  if (x.kind === 'tick') return checkCircle(`${x.name}, done today`, x.done, (on) => tickHabit(x, date, on));
  const step = x.step || 1; const over = x.kind === 'limit' && (x.value || 0) > x.target;
  return h('div', { class: 'row', style: { gap: '5px', flexWrap: 'nowrap', flex: 'none' } }, short ? null : h('button', { class: `btn small ghost amount-in ${over ? 'over' : ''}`, type: 'button', 'aria-label': `${x.name}: ${amountSay(x)}. Type a number`, onclick: () => typeIt(x, date) }, amountSay(x)),
    x.kind === 'limit' && x.value === null && !x.done ? h('button', { class: 'btn small', type: 'button', onclick: () => setValue(x, date, 0) }, 'None') : !short && (x.value || 0) > 0 ? iconButton('minus', `${x.name}: ${num(step)} less`, () => setValue(x, date, Math.max(0, x.value - step)), { class: 'icon-btn mini' }) : null,
    h('button', { class: `btn small ${x.done && x.kind === 'number' ? '' : 'primary'}`, type: 'button', 'aria-label': `${x.name}: ${num(step)} more`, onclick: () => setValue(x, date, (x.value || 0) + step) }, `+${num(step)}`));
}

/** One line under the name: the milestone it has just reached, one missed day, or how it stands. */
export function habitSay(x, d) {
  if (x.didSmall) return `Smaller version: ${x.small}`; const m = x.done && milestone(x.run); if (m) return m; if (x.due && onceMissed(x)) return 'One missed day is nothing. Twice in a row is what counts.';
  if (x.rule.freq === 'times') return `${x.week} of ${x.rule.times} this week`; if (x.kind === 'limit' && (x.value || 0) > x.target) return 'Over your limit today. Tomorrow is new.';
  return x.due ? (x.run.n ? `${plural(x.run.n, x.run.unit)} in a row` : 'Today') : d.off ? (x.run.n ? `Day off. ${plural(x.run.n, x.run.unit)} in a row wait` : 'Day off') : 'Not today';
}

/** Thirty to choose from. Tap as many as you like. */
export function readyHabits(have = []) {
  const known = new Set(have.map((x) => x.name.toLowerCase())); const chosen = new Map();
  const what = (x) => [x.kind === 'number' ? `${x.target} ${x.unit}` : x.kind === 'limit' ? `at most ${x.target} ${x.unit}` : null, x.rule.freq === 'times' ? `${x.rule.times} × a week` : null].filter(Boolean).join(', ');
  return sheet((close) => {
    const go = h('button', { class: 'btn primary', type: 'button', disabled: true, onclick: act(async () => { const ids = []; for (const x of chosen.values()) ids.push(await life.addHabit({ annoy: 'quiet', ...x })); close(true); undoToast(`${plural(ids.length, 'habit')} added.`, async () => { for (const id of ids) await life.archiveHabit(id); }); }) }, 'Add');
    return [h('h2', {}, 'Thirty to start from'), h('p', { class: 'muted' }, 'Tap one or two. Small ones last longest, and you can change everything later.'), h('div', { class: 'ready scroll' }, READY.map(([name, list]) => [h('h3', {}, name), h('div', { class: 'tags' }, list.map((x) => h('button', { class: 'chip', type: 'button', disabled: known.has(x.name.toLowerCase()), 'aria-pressed': 'false', onclick: (e) => { const on = !chosen.delete(x.name); if (on) chosen.set(x.name, x); e.currentTarget.setAttribute('aria-pressed', String(on)); go.disabled = !chosen.size; go.textContent = chosen.size > 1 ? `Add ${chosen.size}` : 'Add'; } }, icon(x.icon), x.name, what(x) ? h('small', {}, what(x)) : null)))])),
      h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'), go)];
  }, { cls: 'wide', label: 'Thirty to start from' });
}
export { howLong };
