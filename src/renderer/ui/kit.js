// Small glass components shared by both spaces. Each returns a plain element.
import { h, add } from './dom.js';
import { icon } from './icons.js';
import { floatGlass, SHEET } from './liquid/use.js';
import { uiSound } from './sounds.js';
import { grow, lastPress, slide, flyToDone } from './moves.js';

/** Moves a .thumb under the active child. Call again when the choice or the size changes. */
export function slideThumb(box, thumb, active) {
  if (!active) { thumb.style.opacity = '0'; return; }
  const first = !thumb.dataset.placed;
  if (first) thumb.style.transition = 'none';
  thumb.style.opacity = '1';
  thumb.style.width = `${active.offsetWidth}px`;
  thumb.style.translate = `${active.offsetLeft}px 0`;
  if (first && active.offsetWidth) { thumb.dataset.placed = '1'; requestAnimationFrame(() => { thumb.style.transition = ''; }); }
}

/** A choice of a few options. Arrow keys move it. options: [[value, label]] */
export function segmented({ label, options, value, onChange }) {
  const thumb = h('span', { class: 'thumb', 'aria-hidden': 'true' });
  const box = h('div', { class: 'segmented', role: 'radiogroup', 'aria-label': label });
  const buttons = options.map(([v, text]) => h('button', { type: 'button', role: 'radio', onclick: () => pick(v, true) }, text));
  function pick(v, tell) {
    value = v;
    buttons.forEach((b, i) => {
      const on = options[i][0] === v;
      b.setAttribute('aria-checked', String(on));
      b.tabIndex = on ? 0 : -1;
    });
    slideThumb(box, thumb, buttons[options.findIndex(([o]) => o === v)]);
    if (tell) onChange?.(v);
  }
  box.addEventListener('keydown', (e) => {
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    const i = (options.findIndex(([o]) => o === value) + d + options.length) % options.length;
    pick(options[i][0], true);
    buttons[i].focus();
  });
  box.append(thumb, ...buttons);
  new ResizeObserver(() => pick(value, false)).observe(box);
  box.set = (v) => pick(v, false);
  return box;
}

/** How many columns make a full rectangle of n options, never wider than `most`. */
const columns = (n, most) => { if (n <= most) return n; for (let c = most; c >= Math.ceil(most / 2); c--) if (n % c === 0) return c; return most; };

/**
 * Options to tap, all inside one rectangle. The one look for every choice in Life.
 *   one of them:   choices({ label, options: [[value, text, icon?]], value, onChange })   clear: tapping it again takes it back
 *   several:       choices({ label, options, value: new Set(), many: true, onChange })    onChange gets the set
 * cols: how many fit next to each other. The last one fills up its row, so there's never a hole.
 */
export function choices({ label, options, value = null, onChange, many = false, clear = false, cols = 5, cls = '' }) {
  const radio = !many && !clear; const box = h('div', { class: `choices ${many ? 'many' : ''} ${cls}`.replace(/ +/g, ' ').trim(), role: radio ? 'radiogroup' : 'group', 'aria-label': label }); let list = [];
  const has = (v) => (many ? value.has(v) : value === v);
  const paint = () => list.forEach(([v], i) => { const b = box.children[i]; b.setAttribute(radio ? 'aria-checked' : 'aria-pressed', String(has(v))); if (radio) b.tabIndex = has(v) || (i === 0 && !list.some(([x]) => has(x))) ? 0 : -1;
    if (many) { const c = Number(box.style.getPropertyValue('--cols')); b.classList.toggle('on-left', has(v) && i % c > 0 && has(list[i - 1][0])); b.classList.toggle('on-right', has(v) && i % c < c - 1 && Boolean(list[i + 1]) && has(list[i + 1][0])); } });
  const pick = (v) => { const was = many ? null : box.children[list.findIndex(([x]) => has(x))]; if (many) { if (!value.delete(v)) value.add(v); } else value = clear && value === v ? null : v; paint(); if (was && value !== null) slide(was, box.children[list.findIndex(([x]) => has(x))]); onChange?.(value, v); };
  box.fill = (xs, now) => {
    const at = [...box.children].indexOf(document.activeElement); list = xs; if (now !== undefined) value = now; const c = columns(xs.length, cols); const over = (c - (xs.length % c)) % c;
    box.style.setProperty('--cols', c);
    box.replaceChildren(...xs.map(([v, text, ic], i) => h('button', { type: 'button', role: radio ? 'radio' : null, style: over && i === xs.length - 1 ? { gridColumn: `span ${over + 1}` } : null, onclick: () => pick(v) }, typeof ic === 'function' ? ic() : ic ? icon(ic) : null, h('span', {}, text)))); paint();
    if (at >= 0) box.children[Math.min(at, xs.length - 1)]?.focus();
  };
  if (radio) box.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const i = (list.findIndex(([v]) => has(v)) + d + list.length) % list.length; pick(list[i][0]); box.children[i].focus(); });
  /** A dashed outline and the word: what would fit. It's never chosen for you. */
  box.suggest = (v) => list.forEach(([x], i) => box.children[i].classList.toggle('hinted', v !== null && x === v && !has(x) && (many || value === null || value === undefined)));
  Object.defineProperty(box, 'value', { get: () => value, set: (v) => { value = v; paint(); } });
  box.fill(options); return box;
}

export const iconButton = (name, label, onclick, attrs = {}) => h('button', { class: 'icon-btn', type: 'button', 'aria-label': label, title: label, onclick, ...attrs }, icon(name));

/** An on/off switch with a word on it. */
export const pill = (label, onclick, { cls = '', ic = null, ...attrs } = {}) => h('button', { class: `btn small ${cls}`.trim(), type: 'button', onclick, ...attrs }, ic ? icon(ic) : null, label);

/** still: no movement and no sound, for medicine. */
export const checkCircle = (label, checked, onchange, { still = false } = {}) => h('input', { type: 'checkbox', class: `check ${still ? 'still' : ''}`, 'aria-label': label, checked: Boolean(checked), onchange: (e) => { if (e.target.checked && !still) { e.target.classList.add('drawn'); uiSound('tick'); flyToDone(e.target); } onchange?.(e.target.checked); } });

/** A progress ring. ring.set(0..1) animates it. */
export function ring(value, label, ...inside) {
  const NS = 'http://www.w3.org/2000/svg';
  const R = 44; const C = 2 * Math.PI * R;
  const circle = (cls) => { const c = document.createElementNS(NS, 'circle'); for (const [k, v] of Object.entries({ class: cls, cx: 50, cy: 50, r: R })) c.setAttribute(k, v); return c; };
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', '0 0 100 100');
  s.setAttribute('aria-hidden', 'true');
  const val = circle('value');
  val.setAttribute('stroke-dasharray', C);
  s.append(circle('track'), val);
  const el = h('div', { class: 'ring', role: 'progressbar', 'aria-label': label, 'aria-valuemin': 0, 'aria-valuemax': 100 }, s, h('div', {}, inside));
  el.set = (x) => {
    const p = Math.min(1, Math.max(0, x));
    val.setAttribute('stroke-dashoffset', C * (1 - p));
    val.style.opacity = p ? 1 : 0;
    el.setAttribute('aria-valuenow', Math.round(p * 100));
  };
  el.set(value);
  return el;
}

/** The last days as dots, oldest first. */
export const dots = (days, label) => h('span', { class: 'dots', role: 'img', 'aria-label': label }, days.map((on, i) => h('i', { class: [on && 'on', i === days.length - 1 && 'today'].filter(Boolean).join(' ') || null })));

export function slider({ label, min, max, step = 1, value, onInput }) {
  const el = h('input', { type: 'range', class: 'slider', 'aria-label': label, min, max, step, value });
  const fill = () => el.style.setProperty('--at', `${((el.value - min) / (max - min)) * 100}%`);
  el.addEventListener('input', () => { fill(); onInput?.(Number(el.value)); });
  fill();
  return el;
}

/** A glass dialog. build(close) returns its content. Resolves with whatever close() was given. */
export function sheet(build, { cls = '', label } = {}) {
  return new Promise((done) => {
    const el = h('dialog', { class: `sheet lg-sheet ${cls}`.trim(), 'aria-label': label });
    const close = (value) => { result = value; el.close(); };
    let result;
    let fold = null; const from = lastPress();
    add(el, build(close));
    const shut = el.close.bind(el); el.close = (v) => { if (el.open) fold?.(); shut(v); };
    el.addEventListener('cancel', () => fold?.());
    el.addEventListener('close', () => { g.destroy(); el.remove(); done(result); });
    el.addEventListener('pointerdown', (e) => { if (e.target === el) { const r = el.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close(); } });
    document.body.append(el);
    el.showModal();
    const g = floatGlass(el, SHEET); fold = grow(el, from); if (!fold) g.appear();
  });
}

// What a card will look like once there's something in it, drawn as an outline. Never numbers: only its shape.
const SHAPES = {
  line: ['M4 62C30 58 40 34 64 40S104 58 124 34 168 18 196 14', 'M4 74H196'],
  bars: ['M10 74V50h16v24M38 74V34h16v40M66 74V56h16v18M94 74V24h16v50M122 74V42h16v32M150 74V16h16v58M178 74V36h16v38', 'M4 74H196'],
  list: ['M14 12a6 6 0 1 0 .1 0M34 18H150', 'M14 34a6 6 0 1 0 .1 0M34 40H180', 'M14 56a6 6 0 1 0 .1 0M34 62H128'],
  meters: ['M4 12H110M4 24H196', 'M4 40H90M4 52H196', 'M4 66H130M4 76H196'],
  ring: ['M100 8a32 32 0 1 1-.1 0', 'M100 22a18 18 0 1 1-.1 0'],
  radar: ['M100 6 134 22 142 52 118 76H82L58 52 66 22Z', 'M100 24 118 32 122 48 110 60H90L78 48 82 32Z'],
  heat: [0, 1, 2, 3].flatMap((y) => [...Array(10)].map((_, x) => `M${6 + x * 19} ${4 + y * 19}h13v13h-13z`)),
  lines: ['M4 14H176', 'M4 32H196', 'M4 50H150', 'M4 68H92'],
};
const outline = (kind) => { const NS = 'http://www.w3.org/2000/svg'; const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 200 80'); s.setAttribute('class', 'outline'); s.setAttribute('aria-hidden', 'true'); s.append(...SHAPES[kind].map((d) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); return p; })); return s; };

/** Nothing to show yet: the card's shape in outline, one sentence and one thing to do. */
export const nothing = (text, action = null, shape = null) => h('div', { class: `nothing ${shape ? 'drawn' : ''}`.trim() }, shape ? outline(shape) : null, h('p', {}, text), action);
export const goTo = (label, href) => h('a', { class: 'btn small', href }, label);
