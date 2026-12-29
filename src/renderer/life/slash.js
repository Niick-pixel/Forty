// The small menu behind "/" in a note: heading, checklist, date, table, picture, a link to a goal.
import { h, fill } from '../ui/dom.js';
import { icon } from '../ui/icons.js';

/** Where the caret is inside a textarea, in pixels: a copy of the text is laid out the same way and measured. */
function caretAt(text, at) {
  const c = getComputedStyle(text); const copy = h('div', { 'aria-hidden': 'true' }); for (const k of ['fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'letterSpacing', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'boxSizing']) copy.style[k] = c[k];
  Object.assign(copy.style, { position: 'absolute', visibility: 'hidden', whiteSpace: 'pre-wrap', overflowWrap: 'break-word', width: `${text.clientWidth}px` }); copy.textContent = text.value.slice(0, at); const mark = h('span', {}, '\u200b'); copy.append(mark); document.body.append(copy);
  const r = text.getBoundingClientRect(); const p = { x: r.left + mark.offsetLeft, y: r.top + mark.offsetTop - text.scrollTop, line: mark.offsetHeight }; copy.remove(); return p;
}

/** slashMenu(text, items): opens when you type "/" at the start of a line or after a space. items: [{ id, name, icon, words, run(put) }]. */
export function slashMenu(text, items, put) {
  let from = -1; let list = []; let at = 0; const box = h('div', { class: 'slash menu lg-sheet', role: 'listbox', id: 'slash', 'aria-label': 'Insert', hidden: true, onpointerdown: (e) => e.preventDefault() }); document.body.append(box); text.setAttribute('aria-controls', 'slash');
  const close = () => { from = -1; box.hidden = true; text.removeAttribute('aria-activedescendant'); };
  const paint = () => { fill(box, list.map((x, i) => h('button', { type: 'button', role: 'option', id: `slash-${x.id}`, tabindex: '-1', 'aria-selected': String(i === at), onclick: () => take(x) }, icon(x.icon), h('span', { class: 'grow' }, x.name)))); text.setAttribute('aria-activedescendant', `slash-${list[at].id}`); };
  const take = (x) => { const [a, b] = [from, text.selectionStart]; close(); put(a, b, ''); x.run(); };
  text.addEventListener('input', (e) => {
    const c = text.selectionStart; if (from < 0) { if (e.data !== '/' || !/(^|\s)$/.test(text.value.slice(0, c - 1).slice(-1))) return; from = c - 1; at = 0; }
    const typed = text.value.slice(from + 1, c).toLowerCase(); if (c <= from || text.value[from] !== '/' || /\s/.test(typed)) { close(); return; } list = items.filter((x) => `${x.name} ${x.words || ''}`.toLowerCase().includes(typed)); if (!list.length) { close(); return; } at = Math.min(at, list.length - 1);
    box.hidden = false; paint(); const p = caretAt(text, from); const hh = box.offsetHeight; box.style.left = `${Math.min(p.x, innerWidth - box.offsetWidth - 12)}px`; box.style.top = `${p.y + p.line + hh + 8 > innerHeight ? p.y - hh - 4 : p.y + p.line + 4}px`;
  });
  text.addEventListener('keydown', (e) => {
    if (from < 0) return; const d = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (d) { e.preventDefault(); at = (at + d + list.length) % list.length; paint(); } else if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); e.stopImmediatePropagation(); take(list[at]); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } else if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) close();
  });
  text.addEventListener('blur', close); return { stop: () => box.remove() };
}
