// The app's own movements, one place for all of them: where a dialog grows from, how a choice slides, the dot that flies to
// "Done today", charts that draw themselves once. Nothing here is ever waited for, and with reduced motion nothing runs.
import { h } from './dom.js';
import { calm } from './glass/quality.js';

const still = () => calm.matches || document.hidden;
const SPRING = 'linear(0, .009, .035 2.1%, .141, .281 6.7%, .723 12.9%, .938 16.7%, 1.017, 1.077, 1.121, 1.149 24.3%, 1.159, 1.163, 1.161, 1.154 29.9%, 1.129 32.8%, 1.051 39.6%, 1.017 43.1%, .991, .977 51%, .974 53.8%, .975 57.1%, .997 69.8%, 1.003 76.9%, 1.004 83.8%, 1)';
export const SOFT = 'cubic-bezier(.2, 1.12, .32, 1)';

// where you last pressed: what opens grows out of it
let press = null; let pressAt = 0;
addEventListener('pointerdown', (e) => { const el = e.target.closest?.('button, a, .slab, .lg-card') || null; press = el && el.getBoundingClientRect(); pressAt = performance.now(); }, true);
addEventListener('keydown', (e) => { if (e.key !== 'Enter' && e.key !== ' ') return; const el = document.activeElement; if (el && el !== document.body && !el.matches('input[type=text], textarea')) { press = el.getBoundingClientRect(); pressAt = performance.now(); } }, true);
export const lastPress = () => (press && press.width && performance.now() - pressAt < 1200 ? press : null);

/** The way from a dialog's place to the button it came from. */
const toButton = (el, from) => { const r = el.getBoundingClientRect(); return { translate: `${from.left + from.width / 2 - r.left - r.width / 2}px ${from.top + from.height / 2 - r.top - r.height / 2}px`, scale: `${Math.max(.08, Math.min(.5, from.width / r.width))} ${Math.max(.06, Math.min(.5, from.height / r.height))}` }; };
/** A dialog grows out of `from`. Returns what folds it back, already closed, as a picture that nothing can click. */
export function grow(el, from) {
  if (!from || still()) return null;
  el.style.animation = 'none'; const a = toButton(el, from);
  el.animate([{ ...a, opacity: 0 }, { opacity: 1, offset: .35 }, { translate: '0 0', scale: '1 1', opacity: 1 }], { duration: 380, easing: SOFT });
  return () => {
    if (still() || !el.isConnected) return; const r = el.getBoundingClientRect(); if (!r.width) return; const copy = h('div', { class: 'sheet folding', 'aria-hidden': 'true', style: { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` } });
    document.body.append(copy); copy.animate([{ opacity: .9 }, { ...toButton(copy, from), opacity: 0 }], { duration: 240, easing: 'cubic-bezier(.5, 0, .8, .4)' }).finished.catch(() => {}).then(() => copy.remove());
  };
}

/** The block of a choice slides from the old answer to the new one and stretches on the way. */
export function slide(from, to) {
  if (!from || !to || from === to || still()) return; const a = from.getBoundingClientRect(); const b = to.getBoundingClientRect(); if (!a.width || !b.width) return;
  const x = a.left + a.width / 2 - b.left - b.width / 2; const y = a.top + a.height / 2 - b.top - b.height / 2; const wide = Math.abs(x) >= Math.abs(y);
  to.animate([{ transform: `translate(${x}px, ${y}px) scale(${a.width / b.width}, ${a.height / b.height})` }, { transform: `translate(${x * .4}px, ${y * .4}px) scale(${wide ? '1.08, .96' : '.98, 1.08'})`, offset: .45 }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.3, .7, .3, 1)', pseudoElement: '::before' });
}

/** A tick sends a dot to "Done today", if that card is on the page. Medicine never does. */
export function flyToDone(el) {
  if (still()) return; const to = document.querySelector('[data-tile="hero"] .ring'); if (!to || to.closest('[data-tile="hero"]').contains(el)) return; const a = el.getBoundingClientRect(); const b = to.getBoundingClientRect(); if (!a.width || !b.width) return;
  const x0 = a.left + a.width / 2; const y0 = a.top + a.height / 2; const dx = b.left + b.width / 2 - x0; const dy = b.top + b.height / 2 - y0; const dot = h('i', { class: 'fly-dot', 'aria-hidden': 'true', style: { left: `${x0 - 7}px`, top: `${y0 - 7}px` } }); document.body.append(dot);
  const path = Array.from({ length: 9 }, (_, i) => { const p = i / 8; return { transform: `translate(${dx * p}px, ${dy * p - Math.sin(p * Math.PI) * 70}px) scale(${1 - p * .35})`, opacity: i === 8 ? .2 : 1 }; });
  dot.animate(path, { duration: 420, delay: 120, easing: 'cubic-bezier(.4, 0, .5, 1)', fill: 'backwards' }).finished.catch(() => {}).then(() => { dot.remove(); to.animate([{ scale: 1 }, { scale: 1.09 }, { scale: 1 }], { duration: 260, easing: 'ease-out' }); });
}

/** Charts draw themselves once, when their page opens: lines from the left, bars from the axis. */
export function drawCharts(root) {
  if (still()) return;
  for (const s of root.querySelectorAll('.chart-svg, .goal-line')) s.animate([{ clipPath: 'inset(-8px 100% -8px -8px)' }, { clipPath: 'inset(-8px -8px -8px -8px)' }], { duration: 600, easing: 'cubic-bezier(.3, 0, .2, 1)' });
  for (const g of root.querySelectorAll('.week-spark, .rt-last, .wk-bars, .day-bars')) [...g.children].forEach((b, i) => b.animate([{ transform: 'scaleY(0)', transformOrigin: 'bottom' }, { transform: 'none', transformOrigin: 'bottom' }], { duration: 480, delay: Math.min(i * 14, 160), easing: SOFT, fill: 'backwards' }));
  for (const c of root.querySelectorAll('.ring .value')) { const to = c.getAttribute('stroke-dashoffset'); if (to !== null) c.animate([{ strokeDashoffset: c.getAttribute('stroke-dasharray') }, { strokeDashoffset: to }], { duration: 600, easing: 'cubic-bezier(.3, 0, .2, 1)' }); }
}
export { SPRING };
