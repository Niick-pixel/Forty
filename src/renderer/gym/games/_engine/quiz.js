// Multiple-choice rounds. A game supplies meta and a question maker:
//   renderOption(q, k) → node            draws an answer (options then hold its name, for the feedback line)
//   makeQuestions(rng, difficulty, data) → [{ prompt, detail?, options: string[], answer: index, explain? }]
// Optional: load() → data (async), secondsPerQuestion(difficulty), layout: 'list' | 'grid'.
import { h, fill } from '../../../ui/dom.js';
import { clock, clamp01 } from './common.js';
import { icon } from '../../../ui/icons.js';
import { still } from '../../stage/pieces.js';

export function quizGame({ meta, makeQuestions, load, secondsPerQuestion, render, renderOption, after }) {
  return {
    meta,
    start(root, ctx) {
      let destroyed = false;
      let paused = false;
      let qs = null;
      let i = 0;
      let correct = 0;
      const marks = [];
      let answered = false;
      let deadline = null;
      let timer = 0;
      const time = clock();
      const card = h('div', { class: 'quiz-card' }, h('p', { class: 'muted' }, 'Loading…')); const stage = ctx.stage; const sound = (...a) => stage?.sound(...a); let run = 0;
      root.append(card); if (stage) { stage.own(); stage.wide(); }

      const limit = secondsPerQuestion ? secondsPerQuestion(ctx.difficulty) * 1000 : null;

      (async () => {
        const data = load ? await load() : null;
        if (destroyed) return;
        qs = makeQuestions(ctx.rng, ctx.difficulty, data);
        if (!qs.length) throw new Error('No questions available');
        show();
      })().catch((err) => {
        fill(card, h('p', { class: 'g-msg bad' }, `Couldn't start: ${err.message}`));
      });

      function show() {
        answered = false;
        const q = qs[i];
        const feedback = h('div', { class: 'g-msg', 'aria-live': 'polite' });
        const explain = h('p', { class: 'muted small', hidden: true });
        const next = h('button', { class: 'btn primary big', type: 'button', hidden: true, onclick: advance }, i + 1 < qs.length ? 'Next' : 'Finish', h('kbd', {}, 'Enter'));
        const drawn = Boolean(renderOption); const short = q.options.every((o) => String(o).length <= 26);
        const buttons = q.options.map((opt, k) => h('button', { class: 'answer', type: 'button', onclick: () => choose(k) }, q.options.length <= 9 ? h('kbd', {}, String(k + 1)) : null, h('span', { class: 'answer-text' }, drawn ? renderOption(q, k) : opt), h('i', { class: 'answer-mark', 'aria-hidden': 'true' })));
        const bar = limit ? h('div', { class: 'g-timebar' }, h('div', { class: 'g-timefill' })) : null; const pic = render ? render(q) : null;
        const dots = h('div', { class: 'qz-dots', role: 'img', 'aria-label': `Question ${i + 1} of ${qs.length}, ${correct} right so far` }, qs.map((_, k) => h('i', { class: k < i ? marks[k] : k === i ? 'now' : null })));
        card.className = `quiz-card${pic ? ' has-pic' : ''}${drawn ? ' drawn' : ''}`;
        fill(card, h('div', { class: 'qz-top' }, h('span', { class: 'label' }, `${i + 1} of ${qs.length}`), dots, bar), pic ? h('div', { class: 'qz-pic' }, pic) : null,
          h('div', { class: 'qz-ask' }, h('h3', { class: 'quiz-prompt' }, q.prompt), q.detail ? h('blockquote', {}, q.detail) : null,
            h('div', { class: `answers${q.options.length > 4 && short ? ' two' : ''}${drawn ? ' drawn' : ''}` }, buttons), h('div', { class: 'qz-after' }, h('div', {}, feedback, explain), next)));
        if (!still()) card.querySelector('.qz-ask').animate([{ opacity: 0, translate: '40px 0' }, { opacity: 1, translate: '0 0' }], { duration: 260, easing: 'cubic-bezier(.22, 1, .36, 1)' });

        function choose(k) {
          if (answered || paused) return;
          answered = true; clearInterval(timer); const ok = k === q.answer; marks[i] = ok ? 'ok' : 'bad'; if (ok) { correct += 1; run += 1; } else run = 0;
          buttons.forEach((b, j) => { b.disabled = true; if (j === k && !ok) b.classList.add('wrong'); if (j === q.answer) { if (ok) b.classList.add('right'); else b.classList.add('right', 'late'); } else if (j !== k) b.classList.add('rest'); });
          dots.children[i].className = marks[i]; sound(ok ? 'note' : 'no', { note: run + 2 }); const right = q.options[q.answer];
          feedback.textContent = drawn ? (k < 0 ? 'Time’s up. The right one is marked.' : ok ? 'Correct.' : 'Not that one. The right one is marked.') : k < 0 ? `Time’s up. The answer is ${right}.` : ok ? 'Correct.' : `The answer is ${right}. You picked ${q.options[k]}.`;
          feedback.className = `g-msg ${ok ? 'ok' : 'bad'}`; if (q.explain) { explain.textContent = q.explain; explain.hidden = false; }
          after?.(card, q, ok); next.hidden = false; next.focus({ preventScroll: true });
        }
        card.choose = choose;

        if (limit) {
          deadline = performance.now() + limit;
          const line = bar.firstChild;
          timer = setInterval(() => {
            if (paused) return;
            const left = deadline - performance.now();
            line.style.transform = `scaleX(${Math.max(0, left / limit)})`;
            if (left <= 0) choose(-1);
          }, 100);
        }
      }

      function advance() {
        i += 1;
        if (i < qs.length) return show();
        destroyed = true;
        const accuracy = correct / qs.length; stage?.celebrate(accuracy >= 0.6);
        ctx.onFinish({ score: Math.round(correct * 100 * (1 + ctx.difficulty / 10)), accuracy, performance: clamp01(accuracy), timeMs: time.ms(), difficulty: ctx.difficulty });
      }

      const onKey = (e) => {
        if (paused || destroyed || !qs || e.target.tagName === 'INPUT') return;
        const n = Number(e.key);
        if (!answered && n >= 1 && n <= Math.min(9, qs[i].options.length)) card.choose(n - 1);
      };
      document.addEventListener('keydown', onKey);

      return {
        pause() { paused = true; time.pause(); if (deadline) deadline += 0; card.style.visibility = 'hidden'; this._pausedAt = performance.now(); },
        resume() {
          paused = false;
          time.resume();
          card.style.visibility = '';
          if (deadline && this._pausedAt) deadline += performance.now() - this._pausedAt;
        },
        destroy() { destroyed = true; clearInterval(timer); document.removeEventListener('keydown', onKey); },
      };
    },
  };
}
