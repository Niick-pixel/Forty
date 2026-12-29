// A glass of water that behaves like one. The surface is a row of springs that pull on their neighbours,
// so a splash at one side travels across and dies out. Pouring sends a stream in from the top, moving the
// mouse past it tilts the water, and dragging sets the level. It only draws while something moves.
import { h } from './dom.js';
import { calm } from './glass/quality.js';

const N = 48;
const POUR = 26; // frames a stream lasts
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

/**
 * waterGlass({ level 0..1, marks, label, onDrag })
 *   marks   how many glasses make the goal: one line on the side for each
 *   onDrag  called with the number of glasses when you let go of the surface; without it the glass is only to look at
 * → { el, set(level, marks), stop() }. The size comes from CSS (.vessel), so a card decides how tall it is.
 */
export function waterGlass({ level = 0, marks = 0, label = 'Water', onDrag = null } = {}) {
  const canvas = h('canvas', { 'aria-hidden': 'true' });
  const el = h('div', { class: `vessel ${onDrag ? 'grab' : ''}`, role: 'img', 'aria-label': label }, canvas);
  const y = new Float32Array(N); const v = new Float32Array(N);
  let shown = clamp(level, 0, 1); let target = shown; let raf = 0; let tilt = 0; let pour = 0; let glow = 0; let bubbles = []; let W = 0; let H = 0; let last = null; let hold = null;

  // the outline: a little narrower at the foot, with round corners
  const path = (c) => { const i = W * 0.12; const r = Math.min(26, W * 0.16); c.beginPath(); c.moveTo(3, 5); c.lineTo(i + 3, H - r); c.quadraticCurveTo(i + 6, H - 4, i + r, H - 4); c.lineTo(W - i - r, H - 4); c.quadraticCurveTo(W - i - 6, H - 4, W - i - 3, H - r); c.lineTo(W - 3, 5); };
  const topAt = (l) => H - 7 - l * (H - Math.max(24, H * 0.17));
  const levelAt = (py) => clamp((H - 7 - py) / (H - Math.max(24, H * 0.17)), 0, 1);

  function draw() {
    const dpr = devicePixelRatio || 1; W = el.clientWidth; H = el.clientHeight; if (!W || !H) return;
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
    const c = canvas.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    const dark = getComputedStyle(document.documentElement).colorScheme !== 'light'; const ink = dark ? '255,255,255' : '24,40,72';
    path(c); c.closePath(); c.fillStyle = dark ? 'rgba(255,255,255,.07)' : 'rgba(255,255,255,.34)'; c.fill(); c.save(); c.clip();
    const top = topAt(shown); const at = (i, k = 0) => (i / (N - 1) - 0.5) * tilt + y[(i + k) % N];
    const body = (off, k, m) => { c.beginPath(); c.moveTo(0, H); for (let i = 0; i < N; i++) c.lineTo((i / (N - 1)) * W, top + off + at(i, k) * m); c.lineTo(W, H); c.closePath(); };
    if (pour > 0) { c.fillStyle = 'rgba(126,216,255,.85)'; const w = Math.max(3, W * 0.045) * Math.min(1, pour / 8); c.fillRect(W / 2 - w / 2, 0, w, Math.max(0, top + 4)); }
    if (shown > 0.004) {
      const g = c.createLinearGradient(0, top, 0, H); g.addColorStop(0, '#7ed8ff'); g.addColorStop(0.5, '#3f97ee'); g.addColorStop(1, '#2459cf');
      c.globalAlpha = 0.4; c.fillStyle = '#a9e6ff'; body(-5, 13, 0.7); c.fill(); // the far side of the surface
      c.globalAlpha = 0.9; c.fillStyle = g; body(0, 0, 1); c.fill(); c.globalAlpha = 1;
      c.fillStyle = 'rgba(255,255,255,.6)'; for (const b of bubbles) { c.beginPath(); c.arc(b.x, b.y, b.r, 0, 7); c.fill(); }
      c.strokeStyle = 'rgba(235,250,255,.95)'; c.lineWidth = 1.8; c.beginPath(); for (let i = 0; i < N; i++) c.lineTo((i / (N - 1)) * W, top + at(i)); c.stroke();
    }
    if (marks > 1 && H > 110) for (let i = 1; i <= marks; i++) { const Y = topAt(i / marks); const wet = Y > top + 2; const inset = W * 0.12 * (Y / H) + 7; c.fillStyle = wet ? 'rgba(255,255,255,.62)' : `rgba(${ink},.32)`; c.fillRect(W - inset - (i === marks ? 15 : 9), Y, i === marks ? 15 : 9, 1.5); }
    c.restore();
    path(c); c.strokeStyle = `rgba(${dark ? '255,255,255' : '255,255,255'},${dark ? 0.42 : 0.95})`; c.lineWidth = 2.5; c.stroke(); path(c); c.strokeStyle = `rgba(${ink},${dark ? 0.12 : 0.26})`; c.lineWidth = 1; c.stroke();
    c.strokeStyle = `rgba(255,255,255,${dark ? 0.24 : 0.66})`; c.lineWidth = Math.max(3, W * 0.035); c.lineCap = 'round'; c.beginPath(); c.moveTo(W * 0.12, 22); c.lineTo(W * 0.12 + W * 0.09, H - Math.max(26, H * 0.2)); c.stroke();
    if (glow > 0) { path(c); c.strokeStyle = `rgba(126,216,255,${Math.min(1, glow / 40)})`; c.lineWidth = 5; c.stroke(); }
  }

  function step() {
    raf = 0; if (!el.isConnected) return; // its page is gone
    let energy = 0; const top = topAt(shown);
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < N; i++) { const l = y[Math.max(0, i - 1)]; const r = y[Math.min(N - 1, i + 1)]; v[i] = (v[i] + (l + r - 2 * y[i]) * 0.24 - y[i] * 0.01) * 0.983; }
      for (let i = 0; i < N; i++) { y[i] += v[i]; energy += v[i] * v[i] + y[i] * y[i] * 0.01; }
    }
    if (pour > 0) { pour--; v[N / 2] += 1.5 * Math.random(); if (Math.random() < 0.5) bubbles.push({ x: W / 2 + (Math.random() - 0.5) * W * 0.4, y: Math.min(H - 12, top + 20 + Math.random() * 60), r: 1 + Math.random() * 2.2 }); }
    for (const b of bubbles) { b.y -= 1.2 + b.r * 0.4; b.x += Math.sin(b.y / 9) * 0.5; } bubbles = bubbles.filter((b) => b.y > top + 3);
    if (glow > 0) glow--;
    tilt *= 0.95; if (Math.abs(tilt) < 0.2) tilt = 0; shown += (target - shown) * (hold ? 0.35 : 0.075); if (Math.abs(target - shown) < 0.002) shown = target;
    const moving = energy > 0.03 || shown !== target || bubbles.length || pour || glow || tilt;
    if (!moving) { y.fill(0); v.fill(0); }
    draw(); if (moving) raf = requestAnimationFrame(step);
  }
  const go = () => { if (calm.matches) { shown = target; draw(); } else if (!raf) raf = requestAnimationFrame(step); };

  /** still: no stream from above, for a level that creeps up by itself (the focus timer). */
  function set(next, n = marks, { still = false } = {}) {
    const to = clamp(next, 0, 1); const rise = to - target; const changed = n !== marks; marks = n; if (!rise && !changed) return; target = to;
    if (!hold && !calm.matches) { if (still) { for (let i = 0; i < N; i++) v[i] += Math.sin((i / N) * 9 + to * 400) * 0.35; if (to === 1) glow = 90; } else if (rise > 0) { pour = POUR; if (to === 1) glow = 90; } else for (let i = 0; i < N; i++) v[i] += (i / (N - 1) - 0.5) * 6; }
    go();
  }

  el.addEventListener('pointermove', (e) => {
    if (hold) { const r = el.getBoundingClientRect(); hold.at = levelAt((e.clientY - r.top) * (H / r.height)); if (Math.abs(e.clientY - hold.y) > 4) hold.moved = true; if (hold.moved) { target = hold.at; go(); } }
    if (last !== null && !calm.matches) { tilt = clamp(tilt + (e.clientX - last) * 0.3, -W * 0.14, W * 0.14); go(); }
    last = e.clientX;
  });
  el.addEventListener('pointerleave', () => { if (!hold) last = null; });
  if (onDrag) {
    el.addEventListener('pointerdown', (e) => { if (e.button) return; e.preventDefault(); hold = { from: target, y: e.clientY, moved: false, at: target }; el.setPointerCapture(e.pointerId); });
    const end = (keep) => { if (!hold) return; const { from, moved, at } = hold; hold = null; last = null; if (!moved) return; const n = Math.round(at * (marks || 8)); target = keep ? n / (marks || 8) : from; go(); if (keep && target !== from) onDrag(n); };
    el.addEventListener('pointerup', () => end(true)); el.addEventListener('pointercancel', () => end(false));
  }
  const size = new ResizeObserver(() => { if (!raf) draw(); }); size.observe(el);
  const repaint = () => { if (!raf) requestAnimationFrame(draw); }; const theme = new MutationObserver(repaint); theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return { el, set, stop() { cancelAnimationFrame(raf); raf = 0; size.disconnect(); theme.disconnect(); } };
}
