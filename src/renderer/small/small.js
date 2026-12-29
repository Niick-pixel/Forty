// The small window: a glass of water, what's next, and when the next dose is.
import { h, fill } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { iconButton, checkCircle } from '../ui/kit.js';
import { waterGlass } from '../ui/water.js';

const root = document.getElementById('small'); const small = window.small; let glass = null; let busy = false;
const count = h('div', { class: 'figure' }); const of = h('div', { class: 'small muted' }); const next = h('div', { class: 's-next' }); const dose = h('div', {}); const say = h('span', { class: 'sr-only', role: 'status' });
const act = (fn) => async () => { if (busy) return; busy = true; try { await fn(); await draw(); } catch (err) { say.textContent = String(err.message).replace(/^.*?Error: /, ''); } finally { busy = false; } };
const when = (at) => { const d = new Date(at); const time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; const today = new Date().toDateString() === d.toDateString(); return today ? time : `${d.toLocaleDateString('en', { weekday: 'long' })}, ${time}`; };

async function draw() {
  const d = await small.get(); document.documentElement.dataset.theme = d.theme;
  if (!glass) {
    glass = waterGlass({ level: d.water / d.goal, marks: d.goal, label: 'Water today' }); glass.el.addEventListener('click', act(() => small.drink(1)));
    fill(root, h('div', { class: 's-bar' }, h('span', { class: 's-name' }, 'Forty'), iconButton('plus', 'Add something', () => small.add()), iconButton('window', 'Open Forty', () => small.open('today')), iconButton('close', 'Close the small window', () => small.close())),
      h('div', { class: 's-water' }, glass.el, h('div', {}, count, of, h('button', { class: 'btn small', type: 'button', onclick: act(() => small.drink(1)) }, 'Drank one'))), next, dose, say);
  }
  glass.set(d.water / d.goal, d.goal); count.textContent = String(d.water); of.textContent = `of ${d.goal} glasses`;
  const n = d.next;
  fill(next, n ? checkCircle(`${n.title}, done`, false, act(async () => { say.textContent = `${await small.tick()} is done.`; })) : null,
    h('div', { class: 't' }, h('b', { title: n?.title || '' }, n ? n.title : d.things ? 'All done for today' : 'Nothing planned today'), h('span', { class: 'small muted' }, n ? [n.late ? `Was at ${n.time}` : n.time || 'Today', d.left > 1 ? `, ${d.left - 1} more` : ''] : d.things ? `${d.things} of ${d.things}` : 'Add something with +')),
    d.undo ? iconButton('undo', 'Take the last tick back', act(async () => { await small.undo(); say.textContent = 'Taken back.'; })) : null);
  fill(dose, d.dose ? h('button', { class: 's-dose', type: 'button', style: { width: '100%' }, onclick: () => small.open('meds') }, icon('meds'), h('span', { class: 't' }, h('b', {}, d.dose.name || 'Next dose'), h('span', { class: 'small muted' }, when(d.dose.at)))) : null);
}
draw(); small.onChanged(draw);
