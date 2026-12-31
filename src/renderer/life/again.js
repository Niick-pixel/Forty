// Lists you use again: what to pack, the weekly shop, before a trip. One tap starts a fresh copy.
import { h, fill, plural, toast } from '../ui/dom.js';
import { sheet, checkCircle, nothing, pill, segmented, ring } from '../ui/kit.js';
import { icon } from '../ui/icons.js';
import { pageHead } from '../ui/board.js';
import { act, field, reason, undoToast, nice } from './forms.js';
import { byAisle } from '../../shared/aisles.js';
import { keyOf } from '../../shared/recurrence.js';

const life = window.api.life;
const READY = [
  ['Packing', 'plane', false, ['Passport or ID', 'Phone charger', 'Toothbrush', 'Underwear', 'Socks', 'A warm layer', 'Medicine', 'Headphones', 'Keys']],
  ['Weekly shop', 'list', true, ['Milk', 'Bread', 'Eggs', 'Bananas', 'Tomatoes', 'Rice', 'Coffee', 'Toilet paper']],
  ['Cleaning', 'repeat', false, ['Kitchen surfaces', 'Bathroom', 'Floors', 'Change the bed', 'Bins out', 'Water the plants']],
  ['Before a trip', 'door', false, ['Tickets', 'Windows shut', 'Heating down', 'Bins out', 'Fridge checked', 'Someone knows where I am']],
];
const day = (t) => nice(keyOf(new Date(t)));

/** Makes one, or changes one: a name and a line for each thing. */
function againForm(l = null) {
  let shop = Boolean(l?.shop); const name = h('input', { type: 'text', value: l?.name || '', maxlength: 60, required: true, autofocus: true, autocomplete: 'off', placeholder: 'Weekly shop' }); const items = h('textarea', { rows: 10, maxlength: 20000, placeholder: 'One thing on each line' }, (l?.items || []).join('\n')); const msg = h('p', { class: 'g-msg bad', role: 'alert', hidden: true });
  return sheet((close) => h('form', { onsubmit: async (e) => { e.preventDefault(); try { close(await life.saveAgain({ id: l?.id, name: name.value, icon: l?.icon || (shop ? 'list' : 'repeat'), shop, items: items.value.split('\n') })); } catch (err) { msg.textContent = reason(err); msg.hidden = false; } } }, h('h2', {}, l?.id ? 'Change this list' : 'A list to use again'), field('What is it for?', name), field('What’s on it every time', items, l?.open ? 'The copy you’re on stays as it is. This is for the next time.' : null),
    h('div', { class: 'row' }, h('span', { class: 'grow' }, 'Is it for shopping?', h('div', { class: 'small muted' }, 'Then it’s sorted the way a shop is, and remembers what you buy often.')), segmented({ label: 'For shopping', options: [[false, 'No'], [true, 'Yes']], value: shop, onChange: (v) => { shop = v; } })), msg,
    h('div', { class: 'actions' }, l?.id ? h('button', { class: 'btn', type: 'button', style: { marginRight: 'auto' }, onclick: act(async () => { await life.archiveAgain(l.id); close(); undoToast(`“${l.name}” is gone from here.`, () => life.archiveAgain(l.id, false)); }) }, 'Remove') : null, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'), h('button', { class: 'btn primary', type: 'submit' }, l?.id ? 'Save' : 'Create'))), { label: 'A list to use again' });
}

/** The lists on the To-do page: what's on them, ticked right there. One tap starts a fresh copy. */
export function listShelf(d, again) {
  const free = READY.filter(([n]) => !d.lists.some((l) => l.name === n)); const make = act(async () => { if (await againForm()) again(); });
  const one = (l) => {
    const run = l.open; const left = run ? run.items.filter((x) => !x.done).length : 0; const done = run ? run.items.length - left : 0; const go = `#/life/plan?view=lists&id=${l.id}`;
    const rows = run ? [...run.items].map((x, i) => [x, i]).sort(([a], [b]) => Number(a.done) - Number(b.done)).map(([x, i]) => h('div', { class: `item check-row ${x.done ? 'done' : ''}`.trim() }, checkCircle(`${x.text}, done`, x.done, act((on) => life.tickAgain(run.id, i, on))), h('span', { class: 'name' }, x.text))) : l.items.map((t) => h('div', { class: 'item' }, h('i', { class: 'again-dot', 'aria-hidden': 'true' }), h('span', { class: 'name' }, t)));
    return h('article', { class: 'lg-card list-card' }, h('header', {}, h('span', { class: 'list-ic' }, icon(l.icon || 'list')), h('a', { class: 'who', href: go }, h('b', {}, l.name), h('span', { class: 'small muted' }, run ? `${done} of ${run.items.length} done` : l.past[0] ? `last time ${day(l.past[0].at)}` : plural(l.items.length, 'thing'))),
      run ? (left ? ring(done / Math.max(1, run.items.length), `${l.name}: ${done} of ${run.items.length}`) : h('button', { class: 'btn small primary', type: 'button', onclick: act(async () => { await life.finishAgain(run.id); undoToast('All done.', () => life.finishAgain(run.id, false)); }) }, 'Finish')) : h('button', { class: 'btn small', type: 'button', onclick: act(() => life.startAgain(l.id)) }, 'Start')), h('div', { class: `items ${run ? '' : 'idle'}`.trim(), 'data-scroll': l.id }, rows));
  };
  return [h('header', {}, h('h2', {}, 'Lists you use again'), h('span', { class: 'small muted grow' }, 'Written once, fresh every time.'), h('button', { class: 'btn small', type: 'button', onclick: make }, icon('plus'), 'New list')),
    h('div', { class: 'shelf-row', 'data-scroll': 'lists' }, d.lists.map(one), free.length ? h('div', { class: 'list-ready', style: { '--span': Math.max(1, Math.min(free.length, 4 - d.lists.length)) } }, free.slice(0, 4).map(([name, ic, shop, items]) => h('button', { type: 'button', title: items.join(', '), onclick: act(async () => { await life.saveAgain({ name, icon: ic, shop, items }); }) }, icon(ic), h('span', {}, h('b', {}, name), h('span', { class: 'small muted' }, `${plural(items.length, 'thing')} ready`)), icon('plus'), h('span', { class: 'ready-list', 'aria-hidden': 'true' }, items.map((t) => h('i', {}, t)))))) : null)];
}

export function renderAgain(view, params, tabs) {
  let gone = false; let d = null; let at = params?.get('id') || null; let sig = '';
  const side = h('section', { class: 'lg-card again-side', 'aria-label': 'Your lists' }); const main = h('section', { class: 'lg-card again-main', 'aria-label': 'The list' });
  const make = act(async () => { const id = await againForm(); if (id) { at = id; draw(true); } });
  view.append(h('div', { class: 'life fills again' }, pageHead('Lists you use again', 'Written once, fresh every time.', tabs, h('a', { class: 'btn small', href: '#/life/plan?view=todo' }, 'All to-dos'), pill('New list', make, { ic: 'plus' })), h('div', { class: 'again-grid' }, side, main)));
  const ready = () => READY.filter(([n]) => !d.lists.some((l) => l.name === n)).map(([name, ic, shop, items]) => h('button', { class: 'chip', type: 'button', onclick: act(async () => { at = await life.saveAgain({ name, icon: ic, shop, items }); draw(true); }) }, icon(ic), h('b', {}, name), h('span', { class: 'ready-more' }, items.join(', '))));

  function paintMain(l) {
    if (!l) { fill(main, nothing('A packing list, the weekly shop, what to clean. Start from one of these, or write your own.', h('div', { class: 'row chips', style: { justifyContent: 'center' } }, ready()), 'list')); return; }
    const run = l.open; const head = (extra) => h('header', { class: 'row again-head' }, h('div', { class: 'grow' }, h('h2', {}, l.name), h('p', { class: 'small muted' }, run ? `Started ${day(run.startedAt)}` : l.past[0] ? `Last time: ${day(l.past[0].at)}, ${l.past[0].done} of ${l.past[0].total}` : 'Not used yet')), extra, pill('Change', act(async () => { await againForm(l); draw(true); })));
    if (!run) {
      fill(main, head(h('button', { class: 'btn primary', type: 'button', onclick: act(async () => { await life.startAgain(l.id); }) }, l.past.length ? 'Start it again' : 'Start')), h('div', { class: 'items again-items' }, l.items.length ? l.items.map((t) => h('div', { class: 'item' }, h('i', { class: 'again-dot', 'aria-hidden': 'true' }), h('span', { class: 'name' }, t))) : nothing('Nothing on it yet. Press Change and write one thing per line.', null, 'list')),
        l.past.length ? h('div', { class: 'again-past' }, h('span', { class: 'label' }, 'Finished'), l.past.slice(0, 8).map((p) => h('span', { class: 'chip still' }, day(p.at), h('span', { class: 'label' }, ` ${p.done} of ${p.total}`)))) : null); return;
    }
    const left = run.items.filter((x) => !x.done).length; const input = h('input', { type: 'text', maxlength: 160, placeholder: 'Something else', 'aria-label': 'Add to this copy', autocomplete: 'off', 'data-keep': 'again-add' });
    const add = (t, keep) => act(async () => { await life.addAgain(run.id, t, { keep }); toast(keep ? 'Added, and it’s on the list from now on.' : 'Added this time.', 3000); });
    const rows = (xs) => xs.map((x) => { const i = run.items.indexOf(x); return h('div', { class: `item check-row ${x.done ? 'done' : ''}`, 'data-row': String(i) }, checkCircle(`${x.text}, done`, x.done, act((on) => life.tickAgain(run.id, i, on))), h('span', { class: 'name' }, x.text)); });
    fill(main, head(ring(run.items.length ? 1 - left / run.items.length : 0, 'Progress', h('div', { class: 'figure' }, String(left)), h('div', { class: 'label' }, 'left'))),
      h('div', { class: 'items again-items' }, l.shop ? byAisle(run.items).map(([name, xs]) => h('div', { class: 'aisle' }, h('h3', {}, name), rows(xs))) : rows(run.items)),
      h('form', { class: 'quick', onsubmit: (e) => { e.preventDefault(); const t = input.value.trim(); if (!t) { input.focus(); return; } input.value = ''; add(t, false)(); } }, input, h('button', { class: 'btn', type: 'submit' }, 'Add this time'), h('button', { class: 'btn ghost', type: 'button', onclick: () => { const t = input.value.trim(); if (!t) { input.focus(); return; } input.value = ''; add(t, true)(); } }, 'Add every time')),
      l.often.length ? h('div', { class: 'row chips' }, h('span', { class: 'small muted' }, 'You often buy'), l.often.map((x) => h('button', { class: 'chip', type: 'button', title: `Bought ${plural(x.n, 'time')}`, onclick: add(x.text, false) }, icon('plus'), x.text))) : null,
      h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', style: { marginRight: 'auto' }, onclick: act(async () => { const r = await life.dropAgain(run.id); undoToast('This copy is gone. The list itself stays.', () => life.restoreAgain(r)); }) }, 'Throw this copy away'), h('button', { class: `btn ${left ? '' : 'primary'}`, type: 'button', onclick: act(async () => { await life.finishAgain(run.id); undoToast(left ? `Finished, with ${left} left.` : 'All done.', () => life.finishAgain(run.id, false)); }) }, 'Finish')));
  }
  function paint() {
    const l = d.lists.find((x) => x.id === at) || d.lists.find((x) => x.open) || d.lists[0] || null; at = l?.id || null; const a = document.activeElement; const row = main.contains(a) && a.closest('[data-row]')?.dataset.row; const inAdd = a?.dataset?.keep === 'again-add' ? a.value : null; const top = main.querySelector('.again-items')?.scrollTop || 0;
    fill(side, h('h2', {}, 'Your lists'), h('div', { class: 'items' }, d.lists.map((x) => h('button', { class: 'again-pick', type: 'button', 'aria-current': x.id === at ? 'true' : null, onclick: () => { at = x.id; paint(); } }, icon(x.icon && x.icon !== 'list' ? x.icon : 'list'), h('span', { class: 'grow' }, h('b', {}, x.name), h('span', { class: 'small muted' }, x.open ? `${x.open.items.filter((i) => i.done).length} of ${x.open.items.length} done` : plural(x.items.length, 'thing'))), x.open ? h('i', { class: 'l-dot on', title: 'Started' }) : null)), d.lists.length ? null : h('p', { class: 'muted small' }, 'None yet.')), d.lists.length && ready().length ? h('div', { class: 'chips again-ready' }, h('span', { class: 'label' }, 'Ready to use'), ready()) : null);
    paintMain(l); const box = main.querySelector('.again-items'); if (box) box.scrollTop = top; if (row) main.querySelector(`[data-row="${row}"] input`)?.focus({ preventScroll: true }); if (inAdd !== null) { const i = main.querySelector('[data-keep="again-add"]'); if (i) { i.value = inAdd; i.focus(); } }
  }
  async function draw(force = false) { const next = await life.again(); if (gone) return; const now = JSON.stringify(next); if (now === sig && !force) return; sig = now; d = next; paint(); }
  draw().catch((err) => { if (!gone) fill(main, h('p', { class: 'g-msg bad' }, reason(err))); }); const off = window.api.onLifeChanged(() => draw().catch(() => {}));
  return () => { gone = true; off(); };
}
