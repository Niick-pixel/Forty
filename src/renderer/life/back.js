// "Welcome back": after some days away, one card with one decision. On Today and on Home.
import { h, fill, plural, toast } from '../ui/dom.js';
import { sheet } from '../ui/kit.js';
import { act, nice, undoToast } from './forms.js';

const life = window.api.life;
const KEEP = 3;

const said = ({ kept, rest }) => (kept ? `${plural(kept, 'plan')} for today.${rest ? ' The rest stays on its day.' : ''}` : rest ? 'Let go. They stay on their day in the week.' : 'Your runs go on.');
const send = async (x) => { undoToast(said(await life.answerBack(x)), () => life.undoBack()); };

async function choose(b, all = false) {
  const keep = new Set(all ? [] : b.open.slice(0, KEEP).map((p) => p.id)); let off = false;
  const count = h('p', { class: 'muted', 'aria-live': 'polite' }); const list = h('div', { class: 'items scroll' });
  const draw = () => {
    count.textContent = keep.size ? `${keep.size} of ${KEEP} for today. The rest stays on its day, and Forty stops bringing it up.` : 'Nothing comes along. Everything stays on its day.';
    for (const x of list.querySelectorAll('input')) x.disabled = !x.checked && keep.size >= KEEP;
  };
  const x = await sheet((close) => {
    fill(list, b.open.map((p) => h('label', { class: 'item' }, h('input', { type: 'checkbox', class: 'check', checked: keep.has(p.id), onchange: (e) => { if (e.target.checked) keep.add(p.id); else keep.delete(p.id); draw(); } }), h('span', { class: 'name' }, p.title), h('span', { class: 'label' }, nice(p.on))))); draw();
    return [h('h2', {}, 'What comes along?'), count, list, b.runs.length ? daysOff(b, (on) => { off = on; }) : null,
      h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Later'), h('button', { class: 'btn primary', type: 'button', autofocus: true, onclick: () => close({ keep: [...keep], off }) }, 'Start fresh'))];
  }, { cls: 'wide back-sheet', label: 'What comes along?' });
  if (x) await send(x);
}

const daysOff = (b, set) => h('label', { class: 'row check-line', style: { marginTop: '14px' } }, h('input', { type: 'checkbox', class: 'switch', onchange: (e) => set(e.target.checked) }), `Count those ${b.days} days as days off, so ${b.runs.length === 1 ? `the run of “${b.runs[0]}”` : 'your habits’ runs'} can go on`);

export function backCard(b) {
  if (!b) return null; const n = b.open.length;
  const btn = (text, fn, cls = '') => h('button', { class: `btn small ${cls}`, type: 'button', onclick: act(fn) }, text);
  return h('div', { class: 'lg-card ask-card back-card' }, h('div', { class: 'grow' }, h('b', {}, 'Welcome back.'), h('div', { class: 'small muted' }, n ? `${plural(n, 'plan')} from before ${n === 1 ? 'is' : 'are'} still open. Keep up to three, and let the rest go?` : `Nothing is waiting. Count those ${b.days} days as days off, so your runs go on?`)),
    n ? [btn('Let them all go', () => (b.runs.length ? choose(b, true) : send({ keep: [] }))), btn('Choose', () => choose(b), 'primary')] : [btn('No, thanks', async () => { await life.answerBack({}); toast('Fine. A new run starts today.', 3000); }), btn('Yes', () => send({ off: true }), 'primary')]);
}
