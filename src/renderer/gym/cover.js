import { cover, W, H } from '../../shared/covers.js';

const NS = 'http://www.w3.org/2000/svg';
/** whole: all of it, however wide the place is. Otherwise it fills the place and the sides may go. */
export function gameCover(meta, whole = false) {
  const svg = document.createElementNS(NS, 'svg');
  for (const [k, v] of Object.entries({ viewBox: `0 0 ${W} ${H}`, class: 'cover', 'aria-hidden': 'true', preserveAspectRatio: `xMidYMid ${whole ? 'meet' : 'slice'}` })) svg.setAttribute(k, v);
  for (const [tag, attrs, accent, text] of cover(meta)) {
    const el = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    if (accent) el.classList.add('on');
    if (text) el.textContent = text;
    svg.append(el);
  }
  return svg;
}
