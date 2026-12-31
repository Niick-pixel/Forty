// Pieces that are known by name. A game says where everything is now; this finds out what moved, turned over, came or went,
// and shows exactly that. The state is always ahead of the picture: nothing ever waits for a movement.
//   const p = pieces(board, { make(x) → element, enter, exit, voice })
//   p.show([{ key, x, y, face?, cls?, z? }], { still })      x and y in cells, --cell is the size of one
import { calm } from '../../ui/glass/quality.js';

const OUT = 'cubic-bezier(.22, 1, .36, 1)';
const at = (x, y) => `calc(${x} * var(--cell)) calc(${y} * var(--cell))`;
export const still = () => calm.matches || document.hidden;
/** How long a slide of n cells takes. */
export const slideMs = (n) => Math.min(320, 140 + 28 * n);
export const fallMs = (rows) => Math.sqrt(Math.max(1, rows)) * 150;

/** The ways a piece can arrive, leave and travel. Each returns the animation, or null. */
export const MOVES = {
  slide: (el, a, b) => el.animate([{ translate: at(a.x, a.y) }, { translate: at(b.x, b.y) }], { duration: slideMs(Math.hypot(b.x - a.x, b.y - a.y)), easing: OUT }),
  hop: (el, a, b, { high = 0.35, ms = 260 } = {}) => el.animate(Array.from({ length: 9 }, (_, i) => { const t = i / 8; return { translate: at(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t - Math.sin(t * Math.PI) * high), scale: String(1 + Math.sin(t * Math.PI) * 0.1) }; }), { duration: ms, easing: 'ease-in-out' }),
  fall: (el, a, b) => { const ms = fallMs(b.y - a.y); const all = ms + 170; return el.animate([{ translate: at(a.x, a.y), easing: 'cubic-bezier(.45, 0, .85, .6)' }, { translate: at(b.x, b.y), offset: ms / all, easing: 'ease-out' }, { translate: at(b.x, b.y - Math.min(0.34, 0.09 * (b.y - a.y))), offset: (ms + 85) / all, easing: 'ease-in' }, { translate: at(b.x, b.y) }], { duration: all }); },
  place: (el) => el.animate([{ scale: '1.14', opacity: 0 }, { opacity: 1, offset: 0.4 }, { scale: '1', opacity: 1 }], { duration: 180, easing: 'ease-out', fill: 'backwards' }),
  pop: (el, _a, _b, { delay = 0 } = {}) => el.animate([{ scale: '0' }, { scale: '1.12', offset: 0.6 }, { scale: '1' }], { duration: 180, delay, easing: 'ease-out', fill: 'backwards' }),
  fade: (el, _a, _b, { delay = 0 } = {}) => el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, delay, fill: 'backwards' }),
  shrink: (el) => el.animate([{ scale: '1', opacity: 1 }, { scale: '.7', opacity: 0 }], { duration: 200, easing: 'ease-in', fill: 'forwards' }),
  lift: (el) => el.animate([{ scale: '1', opacity: 1 }, { scale: '1.12', opacity: 1, offset: 0.4 }, { scale: '.8', opacity: 0 }], { duration: 260, easing: 'ease-in', fill: 'forwards' }),
};

/** Turns something over: the face changes while it stands on its edge. */
export function flip(el, change, { delay = 0, ms = 260, axis = 'y', lift = 0 } = {}) {
  if (still()) { change(); return null; }
  let changed = false; const once = () => { if (!changed) { changed = true; change(); } };
  const a = el.animate([{ rotate: `${axis} 0deg`, scale: '1' }, { rotate: `${axis} 90deg`, scale: String(1 + lift) }], { duration: ms / 2, delay, easing: 'ease-in', fill: 'forwards' });
  a.finished.catch(() => {}).then(() => { once(); a.cancel(); if (el.isConnected) el.animate([{ rotate: `${axis} -90deg`, scale: String(1 + lift) }, { rotate: `${axis} 0deg`, scale: '1' }], { duration: ms / 2, easing: 'ease-out' }); });
  return a;
}
/** Not allowed: a short shake of the thing you touched, nothing else. */
export const refuse = (el) => { if (el && !still()) el.animate([0, -6, 6, -4, 4, -2, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 240 }); };

/**
 * @param {HTMLElement} board  positioned; pieces are laid over it
 * @param {object} o  make(p) → element · face?(el, p) draws its face · enter, move, exit: names of MOVES, or (el, from, to, p, i) → animation · from?(p) → where a new piece starts
 */
export function pieces(board, o) {
  const now = new Map(); // key → { el, p }
  const run = (how, el, a, b, p, i) => { if (!how || still()) return null; return typeof how === 'function' ? how(el, a, b, p, i) : MOVES[how](el, a, b, p.opts); };
  return {
    now,
    el: (key) => now.get(key)?.el,
    show(list, { quick = false } = {}) {
      const seen = new Set(); let i = 0;
      for (const p of list) {
        seen.add(p.key); const old = now.get(p.key);
        if (!old) {
          const el = o.make(p); el.classList.add('pc'); el.style.translate = at(p.x, p.y); if (p.z != null) el.style.zIndex = p.z; if (p.cls != null) el.dataset.cls = p.cls; o.face?.(el, p); board.append(el); now.set(p.key, { el, p });
          if (!quick) run(p.enter ?? o.enter, el, o.from?.(p) || p, p, p, i++);
        } else {
          const { el, p: was } = old; old.p = p; if (p.z !== was.z) el.style.zIndex = p.z ?? '';
          if (was.x !== p.x || was.y !== p.y) { el.style.translate = at(p.x, p.y); if (!quick) { el.style.zIndex = 50; const a = run(p.move ?? o.move ?? 'slide', el, was, p, p, i++); const back = () => { if (now.get(p.key)?.p === p) el.style.zIndex = p.z ?? ''; }; if (a) a.finished.catch(() => {}).then(back); else back(); } }
          if (was.face !== p.face) { if (quick || !o.turn) o.face?.(el, p); else o.turn(el, p, was, () => o.face?.(el, now.get(p.key)?.p || p)); } else if (o.always) o.face?.(el, p);
        }
      }
      for (const [key, { el, p }] of now) if (!seen.has(key)) { now.delete(key); const a = quick ? null : run(p.exit ?? o.exit ?? 'shrink', el, p, p, p, 0); el.classList.add('gone'); if (a) a.finished.catch(() => {}).then(() => el.remove()); else el.remove(); }
    },
    clear() { for (const { el } of now.values()) el.remove(); now.clear(); },
  };
}

/** The layer the pieces lie on: so many cells wide and high. */
export function layer(cols, rows, cls = '', ...kids) { const el = document.createElement('div'); el.className = `pcs ${cls}`; el.style.setProperty('--cols', cols); el.style.setProperty('--rows', rows); el.append(...kids.filter(Boolean)); return el; }
/** Puts something on a cell without moving it there. */
export const put = (el, x, y) => { el.style.translate = at(x, y); return el; };
