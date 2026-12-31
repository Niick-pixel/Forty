import { meta, makeRounds, fits, credit } from './logic.js';
import { roundsGame } from '../_engine/rounds.js';
import { TONES } from '../_engine/puzzle.js';
import { node } from '../_engine/draw.js';
import { h, fill } from '../../../ui/dom.js';
import { refuse } from '../../stage/pieces.js';

export { meta };
/** Two rows of cards. A pair that fits is tied together with a coloured thread. */
export const game = roundsGame({ meta, makeRounds, play(box, r, t) {
  const sel = { es: null, en: null }; let left = r.pairs.length; let slips = 0; const threads = node('svg', { class: 'sp-line', 'aria-hidden': 'true' });
  const tie = (a, b, k) => { const w = threads.clientWidth; const y1 = a.offsetTop + a.offsetHeight / 2 - threads.parentNode.offsetTop * 0; const y2 = b.offsetTop + b.offsetHeight / 2; threads.setAttribute('viewBox', `0 0 ${w} ${threads.clientHeight}`); threads.append(node('path', { d: `M0 ${y1}C${w / 2} ${y1} ${w / 2} ${y2} ${w} ${y2}`, pathLength: 1, style: `--tone: ${TONES[k % TONES.length]}` })); for (const x of [a, b]) { x.disabled = true; x.classList.add('tied'); x.style.setProperty('--tone', TONES[k % TONES.length]); } };
  const pick = (side, b, w) => { if (!left) return; sel[side]?.b.classList.remove('sel'); sel[side] = sel[side]?.b === b ? null : { b, w }; if (sel[side]) { b.classList.add('sel'); t.play('tap', { gain: 0.6 }); } if (!sel.es || !sel.en) return; const { es, en } = sel; sel.es = sel.en = null; [es.b, en.b].forEach((x) => x.classList.remove('sel'));
    if (fits(r, es.w, en.w)) { left--; tie(es.b, en.b, r.pairs.length - left - 1); t.play('bead', { note: r.pairs.length - left }); t.say(`${es.w} = ${en.w}`, 'ok'); if (!left) t.done(credit(slips, r.pairs.length), slips ? `${slips} wrong ${slips === 1 ? 'pair' : 'pairs'}.` : 'All right the first time!'); } else { slips++; t.play('no'); t.say(`${es.w} is not “${en.w}”.`, 'bad'); [es.b, en.b].forEach(refuse); } };
  const col = (side, list) => h('div', { class: 'sp-col', lang: side }, list.map((w) => { const b = h('button', { type: 'button', class: 'sp-card m-card', onclick: () => pick(side, b, w) }, w); return b; })); fill(box, h('div', { class: 'sp' }, col('es', r.left), threads, col('en', r.right)));
} });
export const start = game.start;
