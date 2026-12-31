// Several of the same thing in one place, one at a time: the wheel, the two arrows or the arrow keys go through them.
import { h } from './dom.js';
import { iconButton } from './kit.js';
import { calm } from './glass/quality.js';

/** items: what draw() makes a page of. at: where to start. onAt(i): remember it. → an element, with .go(1) and .to(i) */
export function deck(label, items, draw, { at = 0, onAt = null, cls = '' } = {}) {
  let i = Math.min(Math.max(0, at), Math.max(0, items.length - 1)); let quiet = 0; const page = h('div', { class: 'deck-page' }); const count = h('span', { class: 'label', role: 'status' });
  const paint = (d) => {
    page.replaceChildren(...[draw(items[i], i)].flat(3).filter(Boolean)); count.textContent = `${i + 1} of ${items.length}`; onAt?.(i);
    if (d && !calm.matches) page.animate([{ translate: `0 ${d * 26}px`, opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 240, easing: 'cubic-bezier(.2, 1.12, .32, 1)' });
  };
  const to = (n, d = Math.sign(n - i)) => { const next = (n + items.length) % items.length; if (next === i) return; i = next; paint(d); }; const go = (d) => to(i + d, d); paint(0);
  const el = h('div', { class: `deck ${cls}`.trim(), role: 'group', 'aria-label': label }, page, items.length > 1 ? h('div', { class: 'deck-nav' }, iconButton('up', `${label}: the one before`, () => go(-1), { class: 'icon-btn mini' }), count, iconButton('down', `${label}: the next one`, () => go(1), { class: 'icon-btn mini' })) : null);
  if (items.length > 1) el.addEventListener('wheel', (e) => {
    if (e.ctrlKey || Math.abs(e.deltaY) < 8) return; const inner = e.target.closest('[data-scroll], textarea'); if (inner && inner.scrollHeight > inner.clientHeight + 2) return; // that one scrolls by itself
    e.preventDefault(); if (performance.now() < quiet) return; quiet = performance.now() + 260; go(Math.sign(e.deltaY));
  }, { passive: false });
  return Object.assign(el, { go, to });
}

/** What moved flies from where it was. Call it before you redraw; call what it returns after. Elements are matched by data-flip. */
export function flip(root) {
  const was = new Map(); if (!calm.matches && !document.hidden) for (const x of root.querySelectorAll('[data-flip]')) { const r = x.getBoundingClientRect(); if (r.width && r.bottom > 0 && r.top < innerHeight) was.set(x.dataset.flip, r); }
  return (extra = {}) => {
    let n = 0; for (const x of was.size || Object.keys(extra).length ? root.querySelectorAll('[data-flip]') : []) {
      const a = extra[x.dataset.flip] || was.get(x.dataset.flip); if (!a || n > 40) continue; const b = x.getBoundingClientRect(); const dx = a.left - b.left; const dy = a.top - b.top; if (!b.width || (Math.abs(dx) < 2 && Math.abs(dy) < 2)) continue; n++;
      const mine = Boolean(extra[x.dataset.flip]); if (mine) x.style.zIndex = 5;
      x.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${mine ? Math.min(1.6, a.width / b.width) : 1})`, transformOrigin: '0 0' }, { transform: 'none', transformOrigin: '0 0' }], { duration: mine ? 420 : 340, easing: 'cubic-bezier(.2, 1.12, .32, 1)' }).finished.catch(() => {}).then(() => { x.style.zIndex = ''; });
    }
  };
}
