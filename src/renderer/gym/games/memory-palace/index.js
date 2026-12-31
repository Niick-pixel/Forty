import { meta, genRound, parSecondsPerWord, checkRecall } from './logic.js';
import { NOUNS } from '../_data/nouns.js';
import { h, fill } from '../../../ui/dom.js';
import { clock, waits, matches, clamp01 } from '../_engine/common.js';
import { places, showHud, tool } from '../../stage/stage.js';
import { still } from '../../stage/pieces.js';

export { meta };
const cap = (t) => t[0].toUpperCase() + t.slice(1); const spot = (l) => cap(l.replace(/^the /, ''));

/** A walk with numbered stops. First you leave a thing at every stop; then you walk again and pick what stood there. */
export function start(root, ctx) {
  const { pairs } = genRound(ctx.rng, ctx.difficulty); const time = clock(); const wait = waits(); const at = places(root, ctx, 'mp-game'); const { sound } = at; at.s?.low(2.4); let studyMs = 0; let phase = 'study'; let now = 0; const said = pairs.map(() => '');
  const route = h('ol', { class: 'mp-route', style: { '--n': Math.ceil(pairs.length / 2) } }); const shelf = h('div', { class: 'mp-shelf', role: 'group', 'aria-label': 'Things' }); at.board.append(h('div', { class: 'mp' }, route, shelf));
  const others = ctx.rng.shuffle(NOUNS.filter((n) => !pairs.some((p) => p.word === n))).slice(0, Math.min(8, 2 + ctx.difficulty)); const bag = ctx.rng.shuffle([...pairs.map((p) => p.word), ...others]);
  const ready = tool('check', 'I have them all', recall); at.tools.append(ready); const hud = (list) => showHud(at.hud, list);
  function draw(ok) { fill(route, pairs.map((p, i) => { const word = phase === 'study' ? p.word : said[i]; return h('li', { class: `mp-stop${phase === 'recall' && i === now ? ' now' : ''}${ok ? (ok[i] ? ' right' : ' wrong') : ''}` }, h('button', { type: 'button', disabled: phase !== 'recall', onclick: () => { now = i; draw(); }, 'aria-label': `${i + 1}, ${p.locus}${word ? `: ${word}` : ''}` }, h('i', {}, String(i + 1)), h('span', {}, spot(p.locus)), word ? h('b', { class: 'm-card' }, word) : h('b', { class: 'gap' }, '?')), ok && !ok[i] ? h('small', {}, `It was ${p.word}`) : null); }));
    fill(shelf, phase === 'recall' ? bag.map((w) => h('button', { type: 'button', class: 'mp-word m-card', disabled: said.includes(w), onclick: () => give(w) }, w)) : null); }
  function recall() { if (phase !== 'study') return; studyMs = time.ms(); phase = 'recall'; ready.remove(); at.note.textContent = 'Walk the route again. What did you leave at each stop?'; at.msg.textContent = ''; hud([['Stops', `0 of ${pairs.length}`]]); sound('slide'); draw(); }
  function give(w) { if (phase !== 'recall') return; said[now] = w; sound('stone', { note: now }); const from = [...shelf.children].find((b) => b.textContent === w)?.getBoundingClientRect(); const here = now; const next = pairs.findIndex((_, i) => !said[i]); now = next < 0 ? now : next; draw(); const to = route.children[here].querySelector('b'); if (from && !still()) { const b = to.getBoundingClientRect(); const z = b.width / to.offsetWidth || 1; to.animate([{ translate: `${(from.left - b.left) / z}px ${(from.top - b.top) / z}px` }, { translate: '0 0' }], { duration: 260, easing: 'cubic-bezier(.22, 1, .36, 1)' }); }
    hud([['Stops', `${said.filter(Boolean).length} of ${pairs.length}`]]); if (next < 0 && !at.tools.children.length) at.tools.append(tool('check', 'Check', grade)); }
  function grade() {
    if (phase !== 'recall') return; phase = 'done'; time.pause(); const ok = checkRecall(pairs, said, matches); draw(ok); at.tools.replaceChildren(); const right = ok.filter(Boolean).length; const accuracy = right / pairs.length; const speed = clamp01((pairs.length * parSecondsPerWord(ctx.difficulty) * 1000) / Math.max(1, studyMs)); const performance = clamp01(accuracy * (0.8 + 0.2 * speed)); at.msg.textContent = `${right} of ${pairs.length} in the right place, after ${Math.round(studyMs / 1000)} s of looking.`; at.msg.className = `g-msg ${accuracy >= 0.8 ? 'ok' : ''}`; at.s?.celebrate(accuracy >= 0.6);
    wait.after(3200, () => ctx.onFinish({ score: Math.round(right * 50 * (1 + ctx.difficulty / 10) * (0.8 + 0.2 * speed)), accuracy, performance, timeMs: time.ms(), difficulty: ctx.difficulty }));
  }
  at.note.textContent = `Leave these ${pairs.length} things along your walk.`; at.msg.textContent = 'Make every picture big, odd or loud: a strange one stays.'; hud([['Things', pairs.length]]); draw();
  const onKey = (e) => { if (e.key === 'Enter' && phase === 'study' && !e.target.closest?.('button, dialog')) { e.preventDefault(); recall(); } }; document.addEventListener('keydown', onKey);
  return { pause() { time.pause(); wait.pause(); root.style.visibility = 'hidden'; }, resume() { if (phase !== 'done') time.resume(); wait.resume(); root.style.visibility = ''; }, destroy() { phase = 'done'; wait.clear(); document.removeEventListener('keydown', onKey); } };
}
