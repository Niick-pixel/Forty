// The moving wallpaper with the glass on it: when it runs, how fast, and when it steps back.
// It draws when something changed, or up to 30 times a second while the wallpaper moves. Hidden, in the tray, behind another
// window, on battery or in a game, it slows to a stop. A PC that can't keep up gets less: half the resolution, then no
// movement, then the glass of before (the blurred cards of ui/liquid, which also serve every PC without a graphics card).
import { state } from '../../state.js';
import { level, calm } from '../glass/quality.js';
import { cleanLook } from '../../../shared/look.js';
import { lightAt } from '../../../shared/day-light.js';
import { isTraining } from '../../../shared/routes.js';

const root = document.documentElement; const SPEED = 1; const FRAME = 1000 / 31;
let wall = null; let canvas = null; let raf = 0; let busy = 0; let last = 0; let t = 20 + Math.random() * 60; let speed = 0; let battery = false; let step = 0; let why = ''; let failed = false; let picture = ''; let starting = false; let pointed = false;
const look = () => cleanLook(state.settings?.look);
/** Why it looks the way it does, for Settings and "Data and about". */
export const wallSays = () => why;
export const wallLive = () => Boolean(wall);
let cost = 0; export const wallCost = () => cost;

const wanted = () => level() !== 'off' && look().backdrop === 'forty' && !failed;
const inGame = () => { const p = location.hash.slice(1).split('?')[0]; return isTraining(p); };
function moving() {
  const s = state.settings || {}; const m = s.wallMove || 'use'; const kind = s.wallpaper || 'sheets';
  if (document.hidden || calm.matches || step >= 2 || m === 'still' || kind === 'still' || kind === 'own' || inGame() || document.querySelector('dialog[open]')) return false; // behind a menu it stands still: the menu is what you look at
  return m === 'always' || (document.hasFocus() && !battery);
}

const CLIPS = /auto|scroll|hidden|clip/;
/** Every card on screen, where it is right now. What a list or a page cuts off is cut off here too. */
function cards() {
  const out = []; const seen = new Map(); const page = document.getElementById('view'); if (!page) return out;
  const clipOf = (el) => { if (!el || el === document.body) return null; if (seen.has(el)) return seen.get(el); const up = clipOf(el.parentElement); const s = getComputedStyle(el); let c = up; if (CLIPS.test(s.overflowX) || CLIPS.test(s.overflowY)) { const r = el.getBoundingClientRect(); const m = parseFloat(s.overflowClipMargin) || (el.id === 'view' ? 60 : 0); const own = [r.left - m, r.top - m, r.right + m, r.bottom + m]; c = up ? [Math.max(up[0], own[0]), Math.max(up[1], own[1]), Math.min(up[2], own[2]), Math.min(up[3], own[3])] : own; } seen.set(el, c); return c; };
  for (const el of page.querySelectorAll('.lg-card')) {
    if (el.parentElement.closest('.lg-card, dialog')) continue; const b = el.getBoundingClientRect(); if (b.width < 4 || b.height < 4 || b.bottom < -60 || b.top > innerHeight + 60 || b.right < -60 || b.left > innerWidth + 60) continue;
    const s = getComputedStyle(el); if (s.visibility === 'hidden' || Number(s.opacity) < 0.01) continue;
    out.push({ x: b.left, y: b.top, w: b.width, h: b.height, r: parseFloat(s.borderTopLeftRadius) || 0, o: Number(s.opacity), clip: clipOf(el.parentElement) });
  }
  return out;
}

function tick(now) {
  raf = 0; if (!wall) return; const active = now < busy; const go = moving();
  if (!active && now - last < FRAME) { raf = requestAnimationFrame(tick); return; }
  const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now;
  speed += ((go ? SPEED : 0) - speed) * Math.min(1, dt * 1.6); if (!go && speed < 0.02) speed = 0; // it settles, it doesn't freeze
  t += dt * speed; wall.draw(t, cards());
  if (active || go || speed > 0) raf = requestAnimationFrame(tick);
}
/** Something on the page moves or changed: draw with every frame of the screen for a moment. */
export function touch(ms = 420) { if (!wall || document.hidden) return; busy = Math.max(busy, performance.now() + ms); raf ||= requestAnimationFrame(tick); }

function dress() {
  if (!wall) return; const s = state.settings || {}; const l = look(); const lit = s.dayLight ? lightAt(new Date().getHours() + new Date().getMinutes() / 60) : null;
  wall.set({ theme: root.dataset.theme, kind: s.wallpaper || 'sheets', mirror: root.dataset.space === 'gym', clear: l.clarity / 100, res: step >= 1 ? 0.3 : 0.6, light: lit ? [lit.r / 255, lit.g / 255, lit.b / 255, lit.a] : [0, 0, 0, 0] });
  const want = s.wallpaper === 'own' ? `own ${s.wallPicture || ''}` : s.wallpaper === 'still' ? `still ${getComputedStyle(root).colorScheme}` : ''; if (want !== picture) { picture = want; load(want); }
  touch();
}
async function load(want) {
  let img = null;
  try {
    if (want.startsWith('own')) { const bytes = await window.api.wallPicture(); img = bytes && await createImageBitmap(new Blob([bytes])); }
    if (!img && want) { const i = new Image(); i.src = `/ui/wallpaper/wallpaper-${getComputedStyle(root).colorScheme === 'light' ? 'light' : 'dark'}.jpg`; await i.decode(); img = i; }
  } catch (err) { console.error(err); }
  if (want === picture && wall) { wall.picture(img); touch(); }
}

/** Two rounds: too slow means less, and then it's measured once more. */
function measure() {
  if (!wall || document.hidden) return; const xs = []; for (let i = 0; i < 6; i++) xs.push(wall.time(t + i * 0.01, cards())); cost = xs.sort((a, b) => a - b)[2]; const limit = step >= 2 ? 40 : 12;
  why = ['It moves at full quality.', 'It moves at half the resolution, so your PC stays free.', 'It stands still, because moving it would be too much for this PC.'][step];
  if (cost < limit || state.settings?.glass === 'full') return; step++; if (step > 2) { failed = true; why = 'This PC uses the simpler glass: the new one was too slow here.'; end(); return; } dress(); setTimeout(measure, 600);
}

async function begin() {
  if (starting || wall) return; starting = true;
  try {
    await new Promise((r) => setTimeout(r, 60)); // the first page is on screen before the graphics are set up
    canvas = document.createElement('canvas'); document.getElementById('wallpaper').prepend(canvas); const mine = canvas;
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (canvas !== mine) return; end(); setTimeout(applyWall, 1500); });
    wall = (await import('./engine.js')).makeWall(canvas, { strict: state.settings?.glass !== 'full' });
    dress(); wall.draw(t, cards()); root.dataset.wall = 'live'; touch(900); setTimeout(measure, 1400);
  } catch (err) { console.info('The new glass can’t run here:', err.message); failed = true; why = 'This PC uses the simpler glass.'; end(); }
  starting = false;
}
function end() { cancelAnimationFrame(raf); raf = 0; const c = canvas; canvas = null; wall?.stop(); wall = null; picture = ''; c?.remove(); delete root.dataset.wall; }

/** Settings, theme or space changed. */
export function applyWall() { if (!wanted()) { if (wall) end(); return; } if (wall) dress(); else begin(); }

export function startWall() {
  applyWall();
  const page = document.getElementById('view'); new MutationObserver(() => touch()).observe(page, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'hidden', 'data-size'] }); new ResizeObserver(() => touch()).observe(page);
  new MutationObserver(applyWall).observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-space', 'data-glass', 'data-backdrop'] });
  new MutationObserver((l) => { if (l.some((m) => m.target === document.body || m.target.localName === 'dialog')) touch(500); }).observe(document.body, { childList: true });
  addEventListener('resize', () => touch()); addEventListener('scroll', () => touch(160), { capture: true, passive: true });
  for (const e of ['transitionrun', 'animationstart']) page.addEventListener(e, () => touch(700));
  addEventListener('pointermove', (e) => { if (!wall) return; wall.set({ ptr: [e.clientX, e.clientY] }); pointed = true; if (!raf) touch(40); }, { passive: true });
  document.addEventListener('pointerleave', () => { if (pointed) { pointed = false; wall?.set({ ptr: [-9999, -9999] }); touch(40); } });
  for (const e of ['focus', 'blur']) addEventListener(e, () => touch(200)); document.addEventListener('visibilitychange', () => { if (!document.hidden) touch(); }); addEventListener('hashchange', () => touch(900)); calm.addEventListener('change', () => touch());
  navigator.getBattery?.().then((b) => { const see = () => { battery = !b.charging; touch(); }; see(); b.addEventListener('chargingchange', see); }).catch(() => {});
  setInterval(() => { if (state.settings?.dayLight) dress(); }, 10 * 60000);
}
