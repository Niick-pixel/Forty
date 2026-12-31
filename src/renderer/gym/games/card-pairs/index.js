import { meta, pairsFor, columnsFor, genDeck, scoreRound } from './logic.js';
import { h } from '../../../ui/dom.js';
import { clock, waits } from '../_engine/common.js';
import { svg } from '../_engine/draw.js';
import { places, showHud } from '../../stage/stage.js';
import { still } from '../../stage/pieces.js';

export { meta };

export function start(root, ctx) {
  const pairs = pairsFor(ctx.difficulty); const cols = columnsFor(pairs); const deck = genDeck(ctx.rng, pairs); const rows = Math.ceil(deck.length / cols);
  const time = clock(); const wait = waits(); let open = []; let found = 0; let turns = 0; let busy = false; let cursor = 0; let done = false; const at = places(root, ctx, 'cp-root'); const { s: stage, sound, msg } = at;
  const cards = deck.map((c, i) => h('button', { class: 'cp-card', type: 'button', 'aria-label': 'Face-down card', tabindex: '-1', style: { animationDelay: `${i * 22}ms` }, onclick: () => flip(i) }, h('span', { class: 'cp-in' }, h('i', { class: 'cp-back' }), h('i', { class: 'cp-face' }, svg([100, 100], c.shapes, c.name)))));
  const grid = h('div', { class: 'cp-table m-felt', style: { '--cols': cols, '--rows': rows } }, cards); at.board.append(grid); stage?.grid(cols, rows, { frame: 26, cap: 230 });
  const update = () => showHud(at.hud, [['Pairs', `${found} of ${pairs}`], ['Turns', turns]]); update(); msg.textContent = 'Find every pair.'; const isOpen = (i, on) => { cards[i].classList.toggle('up', on); cards[i].setAttribute('aria-label', on ? deck[i].name : 'Face-down card'); };

  function flip(i) {
    if (busy || done || open.includes(i) || cards[i].classList.contains('matched')) return; move(i); isOpen(i, true); sound('card', { at: cards[i] }); open.push(i); msg.textContent = ''; if (open.length < 2) return; turns += 1; const [a, b] = open;
    if (deck[a].glyph === deck[b].glyph) {
      open = []; found += 1; update(); for (const k of [a, b]) cards[k].classList.add('matched'); const cheer = found; wait.after(still() ? 0 : 340, () => { sound('note', { note: Math.min(9, cheer) }); if (still()) return; for (const k of [a, b]) { cards[k].animate([{ scale: '1' }, { scale: '1.1' }, { scale: '1' }], { duration: 260, easing: 'ease-out' }); if (stage) { const [x, y, w] = stage.fx.mid(cards[k]); stage.fx.ring(x, y, '#f6d36b', { from: w * 0.4, to: w * 0.72, wide: 4 }); } } });
      if (found === pairs) finish(); return;
    }
    update(); busy = true; wait.after(1000, () => { for (const k of open) isOpen(k, false); sound('card'); open = []; busy = false; });
  }
  function finish() {
    done = true; time.pause(); const r = scoreRound({ pairs, turns, difficulty: ctx.difficulty }); msg.textContent = `All pairs in ${turns} turns. A perfect memory needs about ${r.par}.`; msg.className = 'g-msg ok';
    wait.after(700, () => stage?.celebrate(true, { cells: cards, from: cards[cursor] })); wait.after(2200, () => ctx.onFinish({ ...r, timeMs: time.ms(), difficulty: ctx.difficulty }));
  }
  const move = (i) => { cards[cursor].classList.remove('cursor'); cursor = (i + cards.length) % cards.length; cards[cursor].classList.add('cursor'); };
  function onKey(e) { if (done || e.target.closest?.('dialog')) return; const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols }[e.key]; if (d) { e.preventDefault(); move(cursor + d); grid.classList.add('keys'); } else if ((e.key === 'Enter' || e.key === ' ') && (!e.target.closest?.('button') || grid.contains(e.target))) { e.preventDefault(); flip(cursor); } }
  document.addEventListener('keydown', onKey); move(0);
  return {
    pause() { time.pause(); wait.pause(); root.style.visibility = 'hidden'; }, resume() { if (!done) time.resume(); wait.resume(); root.style.visibility = ''; }, destroy() { done = true; wait.clear(); document.removeEventListener('keydown', onKey); },
  };
}
