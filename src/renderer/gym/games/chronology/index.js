import { meta, makeRounds, orderScore, ROUNDS } from './logic.js';
import { fmtYear } from '../_data/events.js';
import { h, extLink, fill } from '../../../ui/dom.js';
import { clock, clamp01 } from '../_engine/common.js';
import { still } from '../../stage/pieces.js';

export { meta };

export function start(root, ctx) {
  const time = clock();
  let destroyed = false;
  const scores = [];
  const stage = ctx.stage; const sound = (...a) => stage?.sound(...a);
  const card = h('div', { class: 'chr-card' }, h('p', { class: 'muted' }, 'Gathering events…'));
  root.append(card);

  window.api.onThisDay({ seed: ctx.seed }).catch(() => null).then((otd) => {
    if (destroyed) return;
    const rounds = makeRounds(ctx.rng, ctx.difficulty, otd?.events);
    const today = new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long' });
    let r = 0;
    show();

    function show() {
      const list = rounds[r].slice();
      const msg = h('div', { class: 'g-msg', 'aria-live': 'polite' });
      const ol = h('ol', { class: 'chrono' });
      const check = h('button', { class: 'btn primary', type: 'button', onclick: grade }, 'Check');
      fill(card, 
        h('div', { class: 'qz-dots', role: 'img', 'aria-label': `Set ${r + 1} of ${ROUNDS}` }, rounds.slice(0, ROUNDS).map((_, k) => h('i', { class: k < r ? (scores[k] === 1 ? 'ok' : 'part') : k === r ? 'now' : null }))),
        h('h3', { class: 'quiz-prompt' }, otd ? `On ${today} in history. Oldest first:` : 'Oldest first:'),
        ol, h('div', { class: 'row' }, check), msg,
        h('p', { class: 'muted small', hidden: !otd }, ...(otd ? ['Events from ', extLink(otd.source.url, otd.source.name), ', CC BY-SA 4.0.'] : [])));

      const items = new Map(list.map((e) => { const up = h('button', { class: 'ch-b', type: 'button', 'aria-label': 'Move up', onclick: () => move(e, -1) }, '▲'); const down = h('button', { class: 'ch-b', type: 'button', 'aria-label': 'Move down', onclick: () => move(e, 1) }, '▼');
        const li = h('li', { class: 'chrono-item', tabindex: '0', onpointerdown: (ev) => grab(ev, e), onkeydown: (ev) => { if (ev.target !== li) return; const by = { ArrowUp: -1, ArrowDown: 1 }[ev.key]; if (!by) return; ev.preventDefault(); if (ev.altKey) move(e, by); else li[by < 0 ? 'previousElementSibling' : 'nextElementSibling']?.focus(); } }, h('i', { class: 'ch-dot', 'aria-hidden': 'true' }), h('span', { class: 'chrono-text' }, e.text), h('span', { class: 'chrono-year', hidden: true }, fmtYear(e.year)), h('span', { class: 'chrono-btns' }, up, down)); return [e, Object.assign(li, { up, down })]; }));
      /** Puts the cards in the order of the list; they slide from where they were. */
      function place(but = null) { const was = new Map([...ol.children].map((li) => [li, li.getBoundingClientRect().top])); const seat = document.activeElement; list.forEach((e, i) => { const li = items.get(e); if (ol.children[i] !== li) ol.insertBefore(li, ol.children[i] || null); li.up.disabled = i === 0; li.down.disabled = i === list.length - 1; }); if (ol.contains(seat)) seat.focus({ preventScroll: true }); if (still()) return; const z = ol.getBoundingClientRect().height / ol.offsetHeight || 1; for (const [li, y] of was) { const by = (y - li.getBoundingClientRect().top) / z; if (by && li !== but) li.animate([{ translate: `0 ${by}px` }, { translate: '0 0' }], { duration: 200, easing: 'cubic-bezier(.22, 1, .36, 1)' }); } }
      function move(e, by) { const i = list.indexOf(e); const j = i + by; if (j < 0 || j >= list.length || check.disabled) return; [list[i], list[j]] = [list[j], list[i]]; sound('slide', { gain: 0.6 }); place(); items.get(e).focus({ preventScroll: true }); }
      function grab(ev, e) {
        if (ev.button || check.disabled || ev.target.closest('button')) return; ev.preventDefault(); const li = items.get(e); li.focus({ preventScroll: true }); const z = ol.getBoundingClientRect().height / ol.offsetHeight || 1; const hold = ev.clientY - li.getBoundingClientRect().top; li.classList.add('held'); li.setPointerCapture?.(ev.pointerId); let by = 0; const put = (y) => { by += (y - hold - li.getBoundingClientRect().top) / z; li.style.translate = `0 ${by}px`; };
        const go = (m) => { put(m.clientY); const r = li.getBoundingClientRect(); const mid = r.top + r.height / 2; for (const o of ol.children) { if (o === li) continue; const q = o.getBoundingClientRect(); const c = q.top + q.height / 2; const i = list.indexOf(e); const j = [...ol.children].indexOf(o); if ((j < i && mid < c) || (j > i && mid > c)) { list.splice(i, 1); list.splice(j, 0, e); sound('slide', { gain: 0.5 }); place(li); put(m.clientY); break; } } };
        const drop = () => { li.classList.remove('held'); li.style.translate = ''; if (!still()) li.animate([{ translate: `0 ${by}px` }, { translate: '0 0' }], { duration: 160, easing: 'ease-out' }); sound('card'); li.removeEventListener('pointermove', go); li.removeEventListener('pointerup', drop); li.removeEventListener('pointercancel', drop); }; li.addEventListener('pointermove', go); li.addEventListener('pointerup', drop); li.addEventListener('pointercancel', drop);
      }
      function grade() {
        check.disabled = true;
        const s = orderScore(list);
        scores.push(s);
        const sorted = list.slice().sort((a, b) => a.year - b.year);
        [...ol.children].forEach((li, i) => {
          li.querySelector('.chrono-year').hidden = false;
          li.querySelectorAll('.chrono-btns button').forEach((b) => { b.disabled = true; });
          li.classList.add(list[i] === sorted[i] ? 'right' : 'wrong'); const y = li.querySelector('.chrono-year'); if (!still()) y.animate([{ opacity: 0, scale: '.6' }, { opacity: 1, scale: '1' }], { duration: 220, delay: i * 90, fill: 'backwards', easing: 'ease-out' }); if (list[i] === sorted[i]) sound('bead', { note: i + 1, after: i * 0.09 });
        });
        msg.textContent = s === 1 ? 'Perfect order!' : `${Math.round(s * 100)}% of pairs in the right order.`;
        msg.className = `g-msg ${s === 1 ? 'ok' : ''}`;
        const next = h('button', { class: 'btn primary', type: 'button', onclick: () => { r += 1; if (r < ROUNDS) show(); else finish(); } }, r + 1 < ROUNDS ? 'Next set' : 'Finish');
        check.replaceWith(next);
        next.focus();
      }
      place();
    }
  });

  function finish() {
    destroyed = true;
    time.pause();
    const avg = scores.reduce((a, b) => a + b, 0) / scores.length; stage?.celebrate(avg >= 0.6);
    const perfect = scores.filter((s) => s === 1).length;
    ctx.onFinish({ score: Math.round(avg * 300 * (1 + ctx.difficulty / 10)), accuracy: perfect / scores.length, performance: clamp01(avg * avg), timeMs: time.ms(), difficulty: ctx.difficulty });
  }

  return {
    pause() { time.pause(); card.style.visibility = 'hidden'; },
    resume() { time.resume(); card.style.visibility = ''; },
    destroy() { destroyed = true; },
  };
}
