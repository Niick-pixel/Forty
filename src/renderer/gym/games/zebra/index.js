import { meta, generate, clueText, questionText } from './logic.js';
import { h } from '../../../ui/dom.js';
import { clock } from '../_engine/common.js';

export { meta };

const MARKS = ['', '✓', '✗'];

export function start(root, ctx) {
  const p = generate(ctx.rng, ctx.difficulty);
  const time = clock(); const stage = ctx.stage; stage?.own(); stage?.wide(); const sound = (...a) => stage?.sound(...a); const cells = {};
  let done = false;

  const clues = h('ol', { class: 'zebra-clues' }, p.clues.map((c) => h('li', {
    tabindex: '0',
    title: 'Click to cross off',
    onclick: (e) => e.currentTarget.classList.toggle('used'),
    onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.currentTarget.classList.toggle('used'); } },
  }, clueText(p, c))));

  // Scratch grid: one row per value, one column per house.
  const grid = h('table', { class: 'zebra-grid' },
    h('thead', {}, h('tr', {}, h('th', {}, ''), [...Array(p.n)].map((_, i) => h('th', {}, `House ${i + 1}`)))),
    h('tbody', {}, p.cats.flatMap((cat, ci) => cat.values.map((v, vi) => h('tr', { class: vi === 0 && ci ? 'group' : '' },
      h('th', {}, v),
      [...Array(p.n)].map((_, hi) => {
        const cell = h('td', { tabindex: '0', 'aria-label': 'blank' }); const box = cells[`${ci}.${vi}.${hi}`] = { m: 0, auto: 0, show() { const k = box.m || (box.auto > 0 ? 2 : 0); cell.replaceChildren(MARKS[k] ? h('i', {}, MARKS[k]) : ''); cell.className = `${['', 'yes', 'no'][k]}${!box.m && k ? ' auto' : ''}`; cell.setAttribute('aria-label', ['blank', 'yes', 'no'][k]); } };
        // a tick rules out the rest of its row and column by itself
        const rest = (by) => { for (let k = 0; k < p.n; k++) for (const key of [k !== hi && `${ci}.${vi}.${k}`, k !== vi && `${ci}.${k}.${hi}`]) if (key && cells[key]) { cells[key].auto += by; cells[key].show(); } };
        const cycle = () => { if (done) return; const was = box.m; box.m = was === 0 && box.auto > 0 ? 1 : (was + 1) % 3; if (was === 1) rest(-1); if (box.m === 1) rest(1); box.show(); sound(['paper', 'pencil', 'pencil'][box.m], { gain: 0.8 }); };
        cell.addEventListener('click', cycle);
        cell.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); cycle(); } });
        return cell;
      }))))));

  const ask = p.cats[p.question.askCat];
  const feedback = h('div', { class: 'g-msg', 'aria-live': 'polite' });
  const options = h('div', { class: 'zb-options' }, ask.values.map((v, i) => h('button', { class: 'zb-o', type: 'button', onclick: () => answer(i) }, v)));

  root.append(h('div', { class: 'zebra' },
    h('div', { class: 'zb-clues m-paper' }, h('h3', {}, `${p.n} houses in a row, numbered from the left`), clues),
    h('div', { class: 'zb-right' }, grid,
      h('div', { class: 'zb-ask' }, h('h3', {}, questionText(p)), options, feedback))));

  function answer(i) {
    if (done) return;
    done = true;
    time.pause();
    const ok = i === p.question.answer;
    options.querySelectorAll('button').forEach((b, j) => {
      b.disabled = true;
      if (j === p.question.answer) b.classList.add('right'); else if (j === i) b.classList.add('wrong');
    });
    stage?.celebrate(ok);
    feedback.textContent = ok ? 'Correct!' : `No: it's the ${ask.values[p.question.answer]}.`;
    feedback.className = `g-msg ${ok ? 'ok' : 'bad'}`;
    const par = 60 + p.clues.length * 25;
    const speed = Math.min(1, par / Math.max(1, time.ms() / 1000));
    const performance = ok ? 0.6 + 0.4 * speed : 0;
    setTimeout(() => ctx.onFinish({ score: Math.round(performance * 1000 * (1 + ctx.difficulty / 5)), accuracy: ok ? 1 : 0, performance, timeMs: time.ms(), difficulty: ctx.difficulty }), 900);
  }

  return {
    pause() { time.pause(); root.style.visibility = 'hidden'; },
    resume() { time.resume(); root.style.visibility = ''; },
    destroy() { done = true; },
  };
}
