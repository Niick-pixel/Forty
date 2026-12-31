// The picture of a game: a photo of its own board, made by scripts/covers.cjs, in light and in dark.
// The few games without one (they need the internet, or were put away) have a drawing instead.
import { cover, W, H } from '../../shared/covers.js';
import { PICTURES } from './covers/list.js';

const NS = 'http://www.w3.org/2000/svg';
/** large: the sharp one, for the picture that fills half a page.  whole: all of a drawing, however wide the place is. Otherwise it fills the place and the sides may go. */
export function gameCover(meta, whole = false, large = false) {
  if (PICTURES.has(meta.id)) {
    const img = document.createElement('img'); img.className = 'cover photo'; img.alt = ''; img.decoding = 'async'; img.draggable = false;
    img.src = new URL(`./covers/${large ? 'large/' : ''}${meta.id}-${document.body.dataset.theme === 'dark' ? 'dark' : 'light'}.webp`, import.meta.url).href; return img;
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

/** Lays a box of covers out as large as they can be: as many rows as it takes, never cut. text: the px below each picture; ratio: height / width of it. */
export function coverRoom(el, { text = 48, gap = 14, max = 300, ratio = 9 / 16, least = 1 } = {}) {
  const lay = () => {
    const n = Math.max(least, el.children.length); const W = el.clientWidth; const H = el.clientHeight; if (!W || !H) return; let best = { size: 0, cols: 1 };
    for (let cols = 1; cols <= n; cols++) { const rows = Math.ceil(n / cols); const size = Math.min((W - gap * (cols - 1)) / cols, ((H - gap * (rows - 1)) / rows - text) / ratio, max); if (size > best.size + 0.5) best = { size, cols }; }
    el.style.gridTemplateColumns = `repeat(${best.cols}, ${Math.floor(Math.max(40, best.size))}px)`; el.style.gap = `${gap}px`;
  };
  const ro = new ResizeObserver(lay); ro.observe(el); el.lay = lay; return el;
}
