// The menu behind the round palette button: theme, wallpaper, movement and how clear the glass is. Every tap shows at once.
import { h, toast } from './dom.js';
import { state } from '../state.js';
import { choices, sheet, slider } from './kit.js';
import { calm } from './glass/quality.js';
import { cleanLook } from '../../shared/look.js';
import { applyLook } from './look.js';
import { applyWall, wallLive } from './wall/wall.js';
import { PALETTES } from './wall/engine.js';

export const THEMES = [['day', 'Day'], ['sand', 'Sand'], ['dusk', 'Dusk'], ['night', 'Night'], ['forest', 'Forest']];
export const WALLS = [['sheets', 'Sheets'], ['dunes', 'Dunes'], ['aurora', 'Aurora'], ['still', 'Still'], ['own', 'Mine']];
export const MOVES = [['use', 'While I use it'], ['always', 'Always'], ['still', 'Never']];
const save = async (patch) => { state.settings = await window.api.setSettings(patch); applyWall(); };

let from = null; // where the new theme starts to spread
/** Runs change(); the new look spreads from the button over the window as a growing circle. */
export function changeTheme(change) {
  if (!document.startViewTransition || calm.matches || document.hidden || document.querySelector('.alarm')) { change(); return; }
  const [x, y] = from || [innerWidth / 2, innerHeight / 2]; const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)); from = null;
  const t = document.startViewTransition(change);
  t.ready.then(() => document.documentElement.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] }, { duration: 450, easing: 'cubic-bezier(.4, 0, .2, 1)', pseudoElement: '::view-transition-new(root)' })).catch(() => {});
}

/** One small picture per theme or wallpaper, painted in its own colours. */
const swatch = (theme, kind = 'sheets') => { const { c } = PALETTES[theme] || PALETTES.day; const at = { sheets: `linear-gradient(118deg, ${c[0]} 0 22%, ${c[2]} 22% 44%, ${c[3]} 44% 66%, ${c[4]} 66% 84%, ${c[5]} 84%)`, dunes: `radial-gradient(120% 70% at 20% 110%, ${c[2]} 60%, transparent 61%), radial-gradient(120% 80% at 90% 105%, ${c[3]} 62%, transparent 63%), linear-gradient(${c[1]}, ${c[4]})`, aurora: `linear-gradient(100deg, transparent 20%, ${c[2]} 38%, transparent 52%, ${c[4]} 66%, transparent 82%), linear-gradient(${c[0]}, ${c[1]})` }[kind]; return at || null; };
export const lookOf = (theme) => swatch(theme);
const row = (label, list, value, onPick, cls) => { const box = h('div', { class: `looks ${cls}`, role: 'radiogroup', 'aria-label': label });
  const mark = (id) => [...box.children].forEach((b) => { const on = b.dataset.id === id; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; });
  const pick = async (id, b) => { const was = box.querySelector('[aria-checked=true]')?.dataset.id; mark(id); const r = b.getBoundingClientRect(); from = [r.left + r.width / 2, r.top + r.height / 2]; try { if (await onPick(id) === false) mark(was); } catch (err) { mark(was); toast(String(err.message).replace(/^.*?Error: /, ''), 5000); } };
  box.append(...list.map(([id, name, style, extra]) => h('button', { type: 'button', role: 'radio', 'data-id': id, onclick: (e) => pick(id, e.currentTarget) }, h('i', { class: extra || null, style: { background: style } }), h('span', {}, name))));
  box.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const all = [...box.children]; const to = all[(all.indexOf(document.activeElement) + d + all.length) % all.length]; to.focus(); if (to.dataset.id !== 'own') pick(to.dataset.id, to); });
  box.paint = (theme) => [...box.children].forEach((b) => { const s = swatch(theme, b.dataset.id); if (s) b.firstChild.style.background = s; }); mark(value); return box; };

export const themeRow = () => row('Theme', THEMES.map(([id, name]) => [id, name, swatch(id)]), state.settings.theme, (id) => save({ theme: id }), 'five-swatches');
export const wallRow = () => row('Wallpaper', WALLS.map(([id, name]) => [id, name, swatch(state.settings.theme, id), { still: 'pic', own: 'mine' }[id]]), state.settings.wallpaper, async (id) => {
  if (id !== 'own') return save({ wallpaper: id, ...(state.settings.look?.backdrop !== 'forty' && { look: { backdrop: 'forty' } }) });
  if (state.settings.wallPicture && state.settings.wallpaper !== 'own') return save({ wallpaper: 'own' });
  return window.api.pickWallpaper();
}, 'five-swatches');
export const moveRow = () => choices({ label: 'Movement', cols: 3, options: MOVES, value: state.settings.wallMove, onChange: (v) => save({ wallMove: v }) });

export function openThemes() {
  return sheet((close) => {
    const walls = wallRow(); const themes = themeRow(); themes.addEventListener('click', () => setTimeout(() => walls.paint(state.settings.theme), 60));
    const clear = slider({ label: 'Clear glass', value: cleanLook(state.settings.look).clarity, min: 0, max: 100, step: 5, onInput: (v) => { state.settings.look = { ...state.settings.look, clarity: v }; applyLook(); applyWall(); } }); clear.addEventListener('change', () => save({ look: { clarity: Number(clear.value) } }));
    return [h('div', { class: 'theme-head' }, h('h2', {}, 'Theme'), h('a', { class: 'btn small ghost', href: '#/settings/look', onclick: () => close() }, 'More in Settings')), themes,
      h('h3', {}, 'Wallpaper'), walls, h('h3', {}, 'Movement'), moveRow(), wallLive() ? null : h('p', { class: 'small muted' }, 'This PC uses the simpler glass, so the wallpaper stands still.'), h('h3', {}, 'Glass'), h('div', { class: 'milky' }, h('span', { class: 'small muted' }, 'Milky'), clear, h('span', { class: 'small muted' }, 'Clear'))];
  }, { cls: 'theme-sheet', label: 'Theme and wallpaper' });
}
