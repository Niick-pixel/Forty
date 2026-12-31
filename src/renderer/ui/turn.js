// From one page to the next. The new cards come in from the side you're going to: to the right in the bar, from the right.
// Nothing waits for the old page to leave first: that took longer than building the new one. Between Life, Work and Mind the
// step is larger. Each card moves on its own: were the page faded as a whole, the glass would lose its blur for as long as it
// takes. Nothing runs with reduced motion or in a hidden window.
import { calm } from './glass/quality.js';
import { touch } from './wall/wall.js';

const IN = 220; const MOST = 26;
const still = () => calm.matches || document.hidden;
const base = (p) => p.split('?')[0];

/** Which way it goes: { x, y } in px, or null for none. hrefs(space): the pages in its bar, from left to right. */
export function wayTo(from, to, hrefs, spaces) {
  if (still() || /^\/(welcome|whats-new)/.test(to.path)) return null;
  if (from.space !== to.space) return { x: Math.sign(spaces.indexOf(to.space) - spaces.indexOf(from.space)) * 72, y: 0, big: true };
  const list = hrefs(to.space); const at = (p) => { let best = -1; list.forEach((h, i) => { if (h && (base(p) === base(h) || base(p).startsWith(`${base(h)}/`)) && (best < 0 || h.length > list[best].length)) best = i; }); return best; };
  const a = at(from.page); const b = at(to.path); const d = a >= 0 && b >= 0 ? Math.sign(b - a) : 0; return d ? { x: d * 34, y: 0 } : { x: 0, y: 12 };
}

/** The parts that move: cards that aren't inside another card, and the page's head. Only what can be seen. */
function parts(view) {
  const out = [];
  for (const el of view.querySelectorAll('.lg-card, .top, .page-head, .set-head')) {
    if (el.parentElement.closest('.lg-card, .top')) continue; const r = el.getBoundingClientRect(); if (r.width < 4 || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) continue;
    out.push([el, r]); if (out.length >= MOST) break;
  }
  return out.length ? out : [...view.children].map((el) => [el, null]);
}

/** Cards that appear from now on come in, before they are ever painted. Returns what ends the watching: the page is complete. */
export function enterPage(view, way) {
  const seen = new WeakSet(); let n = 0;
  const come = () => {
    if (still()) return;
    for (const [el, r] of parts(view)) {
      if (seen.has(el)) continue; seen.add(el); n += 1; const delay = r ? Math.min(45, Math.round(((way.x < 0 ? innerWidth - r.right : r.left) / innerWidth) * (way.x ? 35 : 0) + (r.top / innerHeight) * 15)) : 0;
      el.animate([{ opacity: 0, translate: `${way.x}px ${way.y}px` }, { opacity: 1, translate: '0 0' }], { duration: way.big ? IN + 80 : IN, delay, easing: 'cubic-bezier(.2, .9, .3, 1)', fill: 'backwards' });
    }
    if (n) touch(460);
  };
  const eye = new MutationObserver(come); eye.observe(view, { childList: true, subtree: true });
  return () => { come(); eye.disconnect(); };
}
