import { meta, generate, judge, points, missed, walk } from './logic.js';
import { wordHunt } from '../_engine/wordhunt.js';
import { loadDictionary, loadWordPack } from '../_engine/words.js';
import { node } from '../_engine/draw.js';
import { h } from '../../../ui/dom.js';

export { meta };
const list = (x) => (typeof x === 'string' ? x.split(' ') : x);
export const load = async () => { const [sets, w] = await Promise.all([loadDictionary(), loadWordPack()]); return { sets, common: [...list(w.common3), ...list(w.common4), ...list(w.common5)] }; };
const near = (a, b) => a !== b && Math.abs((a % 4) - (b % 4)) < 2 && Math.abs(Math.floor(a / 4) - Math.floor(b / 4)) < 2;
/** Sixteen tiles and a line that runs through the letters of your word. Click them one by one, or drag across them. */
function draw(p, word, add, path, send) {
  const v = p.view ||= (() => { const line = node('path', { class: 'lgr-line' }); const pic = node('svg', { viewBox: '0 0 4 4', class: 'lg-pic', 'aria-hidden': 'true' }); pic.append(line); let drag = null; const take = (i) => { if (v.path.includes(i) || (v.path.length && !near(v.path.at(-1), i))) return; v.add(p.grid[i], i); };
    const cells = p.grid.map((c, i) => h('button', { type: 'button', class: 'lg-c m-tile', onclick: () => { if (drag !== 'done') take(i); drag = null; }, onpointerdown: (e) => { e.currentTarget.releasePointerCapture?.(e.pointerId); drag = i; }, onpointerenter: (e) => { if (drag === null || drag === 'done' || !e.buttons || drag === i) return; if (typeof drag === 'number') { take(drag); drag = 'on'; } take(i); } }, c.toUpperCase()));
    const el = h('div', { class: 'lgrid' }, cells, pic); el.addEventListener('pointerup', () => { if (drag === 'on') { drag = 'done'; v.send(); setTimeout(() => { drag = null; }); } }); el.addEventListener('pointerleave', () => { if (drag === 'on') drag = null; }); return { el, cells, line, path: [], add, send }; })();
  v.path = path; v.add = add; v.send = send; const on = path.length ? path : (word && walk(p.grid, word)) || []; v.cells.forEach((b, i) => b.classList.toggle('on', on.includes(i))); v.line.setAttribute('d', on.length > 1 ? `M${on.map((i) => `${(i % 4) + 0.5} ${Math.floor(i / 4) + 0.5}`).join('L')}` : ''); return v.el;
}
export const game = wordHunt({ meta, load, make: generate, judge, points, missed, draw });
export const start = game.start;
