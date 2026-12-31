import { meta, makeRound, secondsFor } from './logic.js';
import { loadDictionary } from '../_engine/words.js';
import { h, fill } from '../../../ui/dom.js';
import { clock } from '../_engine/common.js';
import { places, showHud, tool, waiting } from '../../stage/stage.js';
import { pieces, layer, refuse } from '../../stage/pieces.js';

export { meta };
const ROUNDS = 3;
/** Nine loose tiles on a rack. Tap them, or type, and they jump into your word; the longest word you hand in counts. */
export function start(root, ctx) {
  const time = clock(); const at = places(root, ctx, 'cl-game'); const { s: stage, sound } = at; let round = 0; let total = 0; let paused = false; let gone = false; let raf = 0; let r = null; let dict = null; let open = false; let end = 0;
  const say = (t, c = '') => { at.msg.textContent = t; at.msg.className = `g-msg ${c}`; }; const bar = h('div', { class: 'g-timefill' }); const top = layer(9, 2.35, 'cl-tiles'); const out = h('div', { class: 'cl-out', 'aria-live': 'polite' }); const slots = Array.from({ length: 9 }, (_, i) => h('i', { style: { '--x': i } }));
  at.board.append(h('div', { class: 'cl' }, h('div', { class: 'g-timebar' }, bar), h('div', { class: 'cl-room' }, h('div', { class: 'cl-slots', 'aria-hidden': 'true' }, slots), h('div', { class: 'cl-rack m-wood', 'aria-hidden': 'true' }), top), out)); stage?.grid(9.3, 3.9, { cap: 175 });
  const p = pieces(top, { make: (x) => h('button', { type: 'button', class: 'cl-t', onclick: () => { if (!open) return; r.word.includes(x.key) ? r.word.splice(r.word.indexOf(x.key), 1) : r.word.push(x.key); sound('stone', { note: r.word.length, gain: 0.8 }); draw(); } }, h('b', { class: 'm-tile' }, x.ch)), move: 'hop' });
  const text = () => r.word.map((i) => r.letters[i]).join(''); const hand = tool('check', 'Hand it in', send); const mix = tool('refresh', 'Shuffle', () => { if (!open) return; r.rack = ctx.rng.fork(`mix${performance.now()}`).shuffle(r.rack); sound('slide'); draw(); }); const wipe = tool('close', 'Clear', () => { if (!open) return; r.word = []; draw(); }); at.tools.append(hand, mix, wipe);
  function draw(quick) { p.show(r.letters.map((ch, i) => { const w = r.word.indexOf(i); return { key: i, ch: ch.toUpperCase(), x: w >= 0 ? w : r.rack.indexOf(i), y: w >= 0 ? 0 : 1.25 }; }), { quick }); for (const [i, x] of p.now) x.el.setAttribute('aria-label', `${r.letters[i].toUpperCase()}, ${r.word.includes(i) ? 'in your word' : 'on the rack'}`); showHud(at.hud, [['Round', `${round + 1} of ${ROUNDS}`], ['Best word', r.answer ? `${r.answer.length} letters` : 'none']]); for (const b of [hand, mix, wipe]) b.disabled = !open; }
  function send() { if (!open) return; const w = text(); if (!w) return; if (!dict[w.length]?.has(w)) { say(`“${w.toUpperCase()}” isn’t in the dictionary.`, 'bad'); sound('no'); r.word.forEach((i) => refuse(p.el(i)?.firstChild)); return; } if (w.length <= r.answer.length) { say(`You already have one with ${r.answer.length} letters.`); return; } r.answer = w; sound('note', { note: w.length }); say(`${w.toUpperCase()}: ${w.length} letters. A longer one still counts.`, 'ok'); r.word = []; draw(); }
  function play() {
    const m = makeRound(ctx.rng, dict); const letters = [...m.letters]; p.clear(); r = { letters, best: m.best, rack: letters.map((_, i) => i), word: [], answer: '' }; open = true; fill(out); say(''); at.note.textContent = 'Make the longest word you can.'; draw(true); sound('card'); const limit = secondsFor(ctx.difficulty) * 1000; let left = limit; let last = performance.now();
    const tick = (now) => { if (gone) return; if (!paused) left -= now - last; last = now; bar.style.transform = `scaleX(${Math.max(0, left / limit)})`; if (left > 0) raf = requestAnimationFrame(tick); else stop(); }; raf = requestAnimationFrame(tick);
  }
  function stop() {
    open = false; const best = r.best[0]; total += Math.min(1, r.answer ? r.answer.length / best.length : 0); r.word = []; for (const c of best) r.word.push(r.letters.findIndex((x, i) => x === c && !r.word.includes(i))); draw(); sound(r.answer ? 'win' : 'loss', { gain: 0.5 }); say(r.answer ? `Your word: ${r.answer.toUpperCase()}, ${r.answer.length} letters.` : 'Time’s up, without a word.', r.answer ? 'ok' : '');
    const b = h('button', { class: 'btn primary', type: 'button', onclick: next }, round + 1 < ROUNDS ? 'Next round' : 'Finish'); fill(out, h('span', {}, `The longest: ${best.length} letters. ${r.best.slice(0, 3).map((w) => w.toUpperCase()).join(', ')}.`), b); b.focus({ preventScroll: true });
  }
  function next() { round++; if (round < ROUNDS) { play(); return; } round = ROUNDS - 1; time.pause(); const performance = total / ROUNDS; stage?.celebrate(performance >= 0.6); fill(out); end = setTimeout(() => ctx.onFinish({ score: Math.round(performance * 300 * (1 + ctx.difficulty / 10)), accuracy: performance, performance, timeMs: time.ms(), difficulty: ctx.difficulty }), 900); }
  const onKey = (e) => { if (!open || paused || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, textarea, dialog')) return; const k = e.key.toLowerCase(); if (/^[a-z]$/.test(k)) { e.preventDefault(); const i = r.letters.findIndex((c, j) => c === k && !r.word.includes(j)); if (i < 0) { sound('no', { gain: 0.5 }); return; } r.word.push(i); sound('stone', { note: r.word.length, gain: 0.8 }); draw(); } else if (e.key === 'Backspace') { e.preventDefault(); r.word.pop(); draw(); } else if (e.key === 'Enter' && !e.target.closest?.('button')) { e.preventDefault(); send(); } };
  document.addEventListener('keydown', onKey); say('Loading the dictionary…'); const ready = waiting({ board: out }); loadDictionary().then((x) => { if (gone) return; ready(); dict = x; play(); }).catch((e) => { ready(); say(e.message, 'bad'); });
  return { pause() { paused = true; time.pause(); root.style.visibility = 'hidden'; }, resume() { paused = false; time.resume(); root.style.visibility = ''; }, destroy() { gone = true; open = false; cancelAnimationFrame(raf); clearTimeout(end); document.removeEventListener('keydown', onKey); } };
}
