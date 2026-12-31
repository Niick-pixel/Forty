import { meta, generate, init, tap, solved } from './logic.js';
import { puzzleGame } from '../_engine/puzzle.js';
import { still } from '../../stage/pieces.js';

export { meta };
const css = ([hue, c, l]) => `oklch(${l} ${c} ${hue})`;
/** The whole stage is the colour field. Two pieces that change places cross over each other. */
function mount(board, { p, stage }) {
  const cells = [...board.querySelectorAll('.pz-cell')]; stage?.el.classList.add('hue-stage');
  return { draw(s, before) { if (!before || still()) return; const moved = s.at.map((v, i) => (v !== before.at[i] ? i : -1)).filter((i) => i >= 0); for (const i of moved) { const from = before.at.indexOf(s.at[i]); const a = cells[from]; const b = cells[i]; b.style.zIndex = 5; b.animate([{ translate: `${a.offsetLeft - b.offsetLeft}px ${a.offsetTop - b.offsetTop}px`, scale: '1.06' }, { translate: '0 0', scale: '1' }], { duration: 300, easing: 'cubic-bezier(.3, .8, .3, 1)' }).finished.catch(() => {}).then(() => { b.style.zIndex = ''; }); } },
    end(ok) { board.classList.toggle('blend', ok); cells.forEach((c, i) => c.style.setProperty('--w', `${((i % p.cols) + Math.floor(i / p.cols)) * 70}ms`)); }, stop() { stage?.el.classList.remove('hue-stage'); } };
}
export const game = puzzleGame({
  meta, make: generate, init, tap, solved, mount, skin: 'plain', cls: 'hue', size: (p) => [p.cols, p.rows], big: 78, room: 700, answer: (p) => ({ at: p.start.map((_, i) => i), sel: -1 }), par: (p) => p.rows * p.cols * 6, wrong: (p, s) => s.at.map((v, i) => (v !== i ? i : -1)).filter((i) => i >= 0), frame: 0, ending: 2200,
  stage: (stage) => stage.wide().own(), sound: (p, a, b) => (b.sel >= 0 ? 'tap' : a.at.some((v, i) => v !== b.at[i]) ? ['note', { note: b.at.filter((v, i) => v === i && !p.fixed[i]).length % 9 }] : null), note: (p, s) => (s.sel < 0 ? 'Pick a colour, then the one it changes places with. Dots stay where they are.' : 'Now the one it changes places with.'),
  cell: (p, s, i) => ({ cls: `${p.fixed[i] ? 'fixed' : ''}${s.sel === i ? ' sel' : ''}`, tone: css(p.colours[s.at[i]]), text: p.fixed[i] ? '•' : '', label: `${p.fixed[i] ? 'fixed, ' : ''}hue ${Math.round(p.colours[s.at[i]][0])}` }),
});
export const start = game.start;
