// Today's arrangements: one for every day, and more for weekdays, weekends or days off if you want them.
import { h, plural } from '../ui/dom.js';
import { sheet, choices, iconButton } from '../ui/kit.js';
import { icon } from '../ui/icons.js';
import { act, field, reason, undoToast } from './forms.js';

const life = window.api.life;
const DAYS = [[1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat'], [0, 'Sun']];
const IDEAS = [['Workday', [1, 2, 3, 4, 5], false], ['Weekend', [6, 0], false], ['Day off', [], true]];
const when = (b) => [b.days.length ? DAYS.filter(([d]) => b.days.includes(d)).map(([, t]) => t).join(', ') : null, b.off ? 'days off' : null].filter(Boolean).join(' and ') || (b.id ? 'when you pick it' : 'whenever no other one is due');

export function boardForm(b = null) {
  let days = new Set(b?.days || []); let off = Boolean(b?.off); let kind = 'copy'; const msg = h('p', { class: 'g-msg bad', role: 'alert', hidden: true });
  const name = h('input', { type: 'text', value: b?.name || '', maxlength: 24, required: true, autocomplete: 'off', placeholder: 'Workday' }); const free = h('input', { type: 'checkbox', class: 'switch', checked: off, onchange: (e) => { off = e.target.checked; } });
  const week = h('div', {}); const draw = () => week.replaceChildren(choices({ label: 'On these days', many: true, cols: 7, value: days, options: DAYS })); draw();
  return sheet((close) => h('form', { class: 'med-form', onsubmit: async (e) => { e.preventDefault(); try { const v = { name: name.value, days: [...days], off }; if (b) await life.editBoard(b.id, v); else await life.addBoard({ ...v, kind, use: true }); close(true); } catch (err) { msg.textContent = reason(err); msg.hidden = false; } } },
    h('h2', {}, b ? 'Change this arrangement' : 'A new arrangement'), b ? null : choices({ label: 'For', cols: 3, options: IDEAS.map(([t]) => [t, t]), onChange: (t) => { const x = IDEAS.find(([q]) => q === t); name.value = t; days = new Set(x[1]); off = x[2]; free.checked = off; draw(); } }), field('Name', name),
    b && !b.id ? h('p', { class: 'muted small' }, 'This one is on every day that no other one asks for.') : [h('div', { class: 'f' }, h('span', {}, 'It’s there by itself on'), week), h('label', { class: 'row check-line' }, free, 'And on days off')],
    b ? null : h('div', { class: 'f' }, h('span', {}, 'Start with'), choices({ label: 'Start with', cols: 2, value: 'copy', options: [['copy', 'A copy of this one'], ['calm', 'A few calm cards']], onChange: (v) => { kind = v; } })), msg,
    h('div', { class: 'actions' }, b?.id ? h('button', { class: 'btn danger', type: 'button', style: { marginRight: 'auto' }, onclick: act(async () => { const was = await life.removeBoard(b.id); close(true); undoToast(`“${b.name}” removed.`, () => life.restoreBoard(was)); }) }, 'Remove') : null, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'), h('button', { class: 'btn primary', type: 'submit' }, b ? 'Save' : 'Create'))), { label: b ? 'Change this arrangement' : 'A new arrangement' });
}

/** The name next to the date. A click picks another one for today. */
export const boardName = (d) => (d?.boards?.list.length > 1 ? h('button', { class: 'board-name', type: 'button', title: 'How Home is arranged. Click to change it.', onclick: () => pickBoard(d) }, icon('panel'), d.boards.list.find((b) => b.id === d.boards.on).name) : null);

export function pickBoard(d) {
  return sheet((close) => [h('h2', {}, 'How Home is arranged'), h('p', { class: 'muted' }, 'For today only. Tomorrow the right one comes back by itself.'), h('div', { class: 'items' }, d.boards.list.map((b) => h('div', { class: `item ${b.id === d.boards.on ? 'on' : ''}` }, h('button', { class: 'name', type: 'button', 'aria-pressed': String(b.id === d.boards.on), onclick: act(async () => { await life.pickBoard(b.id); close(true); }) }, b.name, h('span', { class: 'label' }, when(b))), b.id === d.boards.on ? h('span', { class: 'ok-mark' }, icon('check')) : null, iconButton('sliders', `Change ${b.name}`, () => { close(); boardForm(b); }, { class: 'icon-btn mini' })))),
    h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', style: { marginRight: 'auto' }, onclick: () => { close(); boardForm(); } }, 'New arrangement'), h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Close'))], { label: 'How Home is arranged' });
}

/** The line in Customize: which arrangement you're changing, and a way to make another. */
export const boardsRow = (d) => h('div', { class: 'row boards-row' }, h('span', { class: 'small muted' }, d.boards.list.length > 1 ? `You’re arranging “${d.boards.list.find((b) => b.id === d.boards.on).name}”, one of ${plural(d.boards.list.length, 'arrangement')}.` : 'The same arrangement every day.'),
  d.offer ? h('button', { class: 'btn small', type: 'button', onclick: act(async () => { await life.todayAll('back'); undoToast('Your own arrangement is back.', () => life.layout([])); }) }, 'Put my old arrangement back') : null,
  h('button', { class: 'btn small', type: 'button', onclick: () => (d.boards.list.length > 1 ? pickBoard(d) : boardForm()) }, d.boards.list.length > 1 ? 'Another one' : 'Different days, different cards'));
