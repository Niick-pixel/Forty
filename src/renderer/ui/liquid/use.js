// How Forty uses the glass kit (glass.js and glass.css next to this file, which stay as they are).
//   glassTabs({ label, onPick, onMove })   a switch with a moving lens; .fill(items), .set(value or null).
//                                          onMove(value, before): an item was dragged in front of another (null: to the end)
//   floatGlass(el, options)        a bar, a button, a panel or a dialog; returns the kit's handle
import { h, fill } from '../dom.js';
import { glass, light, glassSwitch } from './glass.js';

export const SHEET = { depth: 46, bezel: 38, blur: 18 };

/* Small glass is dark or light to suit what's behind it. The kit's adapt() listens to the window once per bar and can't be taken
   back, so every page ever opened stayed in memory with its toolbar. Here one listener serves them all and holds none of them. */
const bars = new Set(); let asked = 0;
const themeTone = () => (getComputedStyle(document.documentElement).colorScheme === 'light' ? 'light' : 'dark');
const lightOf = (c) => { const n = /^rgba?\(/.test(c) ? c.match(/[\d.]+/g).map(Number) : null; return n && (n[3] ?? 1) > .5 ? (.299 * n[0] + .587 * n[1] + .114 * n[2]) / 255 : null; };
function toneUnder(el) {
  const b = el.getBoundingClientRect(); if (!b.width) return null;
  for (const n of document.elementsFromPoint(b.left + b.width / 2, b.top + b.height / 2)) {
    if (el.contains(n) || n.closest('.lg')) continue; const marked = n.closest('[data-tone]'); if (marked) return marked.dataset.tone;
    const l = lightOf(getComputedStyle(n).backgroundColor); if (l !== null) return l > .55 ? 'light' : 'dark';
  }
  return null;
}
function look() {
  asked = 0; const all = [];
  for (const ref of bars) { const el = ref.deref(); if (!el || (ref.seen && !el.isConnected)) { bars.delete(ref); continue; } if (el.isConnected) { ref.seen = true; all.push([el, toneUnder(el)]); } }
  for (const [el, tone] of all) if (tone && el.dataset.on !== tone) el.dataset.on = tone; // first read them all, then write
}
const ask = () => { asked ||= requestAnimationFrame(look); };
function adapt(el) { el.dataset.on = themeTone(); bars.add(new WeakRef(el)); ask(); }

/** Dialogs and panels are nearly solid in the theme's own colour, so they take its tone. */
export function floatGlass(el, options) {
  const g = glass(el, options);
  if (el.classList.contains('lg-sheet')) el.dataset.on = themeTone();
  else if (el.classList.contains('lg-tint')) el.dataset.on = 'dark'; // it has a strong colour of its own: the edge for pale glass made its ring look jagged
  else adapt(el);
  return g;
}

/** The kit's switch has no destroy(), so its two pieces are taken out here when a switch is replaced. */
function drop(root) {
  for (const el of root.querySelectorAll('.lg')) {
    const old = el.style.getPropertyValue('--lg-lens').match(/#(lg-\d+)/)?.[1];
    glass(el).destroy(); if (old) document.getElementById(old)?.remove();
  }
}

/** items: [{ value, label, icon?, title? }]. A pick always tells, also the one you're on: it leads back to its page. */
export function glassTabs({ label, cls = '', onPick, onMove = null }) {
  const el = h('span', { class: `lg-tabs ${cls}`.trim() }); let root = null; let sw = null; let items = [];
  const at = () => [...root.querySelectorAll('button')].findIndex((b) => b.getAttribute('aria-checked') === 'true');
  /** Dragging an item moves the item itself. It listens before the kit does, so its lens stays where it is. */
  function reorder() {
    root.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('button'); if (!b || e.button || b.dataset.value === 'more') return;
      e.stopImmediatePropagation(); const x0 = e.clientX; const all = [...root.querySelectorAll('button')].filter((x) => x.dataset.value !== 'more'); let before; let on = false;
      const move = (ev) => {
        const by = ev.clientX - x0; if (!on && Math.abs(by) < 8) return; on = true; root.classList.add('moving'); b.classList.add('held'); b.style.translate = `${by}px 0`;
        const rest = all.filter((x) => x !== b); before = rest.find((x) => { const r = x.getBoundingClientRect(); return ev.clientX < r.left + r.width / 2; }) || null; rest.forEach((x) => x.classList.toggle('drop', x === before)); root.classList.toggle('drop-end', !before);
      };
      const end = (ev) => {
        removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); root.classList.remove('moving', 'drop-end'); all.forEach((x) => x.classList.remove('held', 'drop')); b.style.translate = '';
        if (ev.type !== 'pointerup') return; if (on) { onMove(b.dataset.value, before?.dataset.value ?? null); return; }
        sw.choose(items.findIndex((x) => x.value === b.dataset.value), root.classList.contains('none')); tell();
      };
      addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end);
    }, true);
  }
  const tell = () => { root.classList.remove('none'); onPick(items[at()].value); };
  return {
    el,
    now: () => (!root || root.classList.contains('none') ? null : items[at()]?.value),
    fill(next) {
      if (root) drop(root);
      items = next;
      root = h('div', { class: 'lg-switch none', role: 'radiogroup', 'aria-label': label }, h('span', { class: 'lg-bar' }),
        items.map((x, i) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(i === 0), 'data-value': x.value, title: x.title || null }, x.icon || null, h('span', {}, x.label))), h('span', { class: 'lg-thumb', 'aria-hidden': 'true' }));
      root.style.setProperty('--n', items.length); fill(el, root); if (onMove) reorder(); sw = glassSwitch(root); adapt(root.querySelector('.lg-bar'));
      // after the kit's own listeners, which have moved the choice by now
      let down = false;
      root.addEventListener('pointerdown', () => { down = true; });
      root.addEventListener('pointerup', () => { if (down) { down = false; tell(); } });
      root.addEventListener('click', (e) => { if (e.detail === 0 && e.target.closest('button')) tell(); });
      root.addEventListener('keydown', (e) => { if (/^Arrow(Left|Right)$/.test(e.key)) tell(); });
    },
    set(value) {
      const i = items.findIndex((x) => x.value === value); const none = i < 0; const was = root.classList.contains('none');
      root.classList.toggle('none', none);
      if (none) return;
      if (at() !== i) sw.choose(i, was);
      sw.choose(i, was); // the names have their new widths now, so this aims at the right place
    },
  };
}

/** The kit knows light and dark; Forty has five themes. Its cards read this from body, its bars from the wallpaper. */
export function setTone() {
  const tone = themeTone();
  document.body.dataset.theme = tone; document.getElementById('wallpaper').dataset.tone = tone;
  for (const ref of bars) { const el = ref.deref(); if (el) el.dataset.on = tone; } ask(); // the bars decide again whether they sit on light or dark
  dispatchEvent(new Event('resize'));
}

export function startGlass() { light(); addEventListener('resize', ask); setTone(); }
