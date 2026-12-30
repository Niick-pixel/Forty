// The picture of a game: a photo of its own board, made by scripts/covers.cjs, in light and in dark.
// The few games without one (they need the internet, or were put away) have a drawing instead.
import { cover, W, H } from '../../shared/covers.js';
import { PICTURES } from './covers/list.js';

const NS = 'http://www.w3.org/2000/svg';
/** whole: all of a drawing, however wide the place is. Otherwise it fills the place and the sides may go. */
export function gameCover(meta, whole = false) {
  if (PICTURES.has(meta.id)) {
    const img = document.createElement('img'); img.className = 'cover photo'; img.alt = ''; img.decoding = 'async'; img.draggable = false;
    img.src = new URL(`./covers/${meta.id}-${document.body.dataset.theme === 'dark' ? 'dark' : 'light'}.webp`, import.meta.url).href; return img;
  }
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
