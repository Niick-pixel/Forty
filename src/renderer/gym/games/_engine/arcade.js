// Games drawn on a canvas, moving or turn by turn. The game's logic changes its own state `s` and
// knows nothing about the screen; this file does the loop, the keys, the mouse and the pause.
//   W, H, meta             the size of the picture, in its own units
//   make(rng, d) → s       tick?(s, dt, held)   60 times a second, dt in seconds, held: a Set of key names
//   key?(s, name)          one press: left right up down fire, or a letter or number. Returns true if it was used
//   point?(s, x, y, kind)  the mouse: 'move' 'down' 'up' 'alt'
//   draw(g, s, C)          C: the theme's colours   hud(s) → [[name, value], …]   say?(s) → text under the picture
//   over(s) → null | { text, ok, accuracy, performance, score? }     giveUp?(s) → the same, when you stop early
//   s.say(name, options)   a sound; sparks(s, x, y, colour, n) and drawSparks(g, s, dt): little pieces that fly off
//   side?(s) → nodes for the right rail   tools?: [[icon, label, key]] like buttons, in the left rail   s.v is free for what is only looks
//   wheel?(s, by): the mouse wheel, one step   sideKey?(s) → string: the rail is drawn again when it changes   freeze?(s) → plain data, thaw?(data, rng) → s: a long game that can be left and gone on with
//   wide: true   the picture gets the whole width; the numbers and buttons stay in the strip
//   buttons?: [[label, key]]   the same keys as buttons, for the mouse   label(s) → what a screen reader hears
import { h, fill } from '../../../ui/dom.js';
import { clock, waits, clamp01 } from './common.js';
import { places, showHud, tool } from '../../stage/stage.js';
import { still } from '../../stage/pieces.js';

const NAMES = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', ' ': 'fire', Enter: 'enter' };
export const PALETTE = ['#4aa8e8', '#f0a020', '#2fb58a', '#d977b0', '#e8623a', '#8a7bf0', '#e6cf3a', '#58c9c9'];
export function colours() {
  const css = getComputedStyle(document.body); const v = (n, d) => css.getPropertyValue(n).trim() || d;
  return { text: v('--text', '#fff'), muted: v('--muted', '#aaa'), accent: v('--accent', '#8af'), ink: v('--accent-ink', '#000'), solid: v('--solid', '#222'), line: v('--line', '#444'), ok: v('--ok', '#7d7'), bad: v('--bad', '#f77'), warn: v('--warn', '#fc7'), font: v('--font', 'sans-serif'), p: PALETTE };
}
export const alpha = (hex, a) => `color-mix(in srgb, ${hex} ${Math.round(a * 100)}%, transparent)`;
export function round(g, x, y, w, hh, r = 4) { g.beginPath(); g.roundRect(x, y, w, hh, r); }
export function disc(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); }
export function text(g, t, x, y, size, fill_, align = 'center') { g.font = `600 ${size}px ${text.font || 'sans-serif'}`; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = fill_; g.fillText(t, x, y); }

/** Little pieces that fly off a brick or a row. They live in s.v and are only looks. */
export function sparks(s, x, y, color, n = 8, speed = 120) { if (still()) return; const list = s.v.bits ||= []; for (let i = 0; i < n && list.length < 260; i++) { const a = Math.random() * Math.PI * 2; const v = speed * (0.35 + Math.random()); list.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.4, r: 2 + Math.random() * 4, t: 0.5 + Math.random() * 0.4, color, turn: Math.random() * 6 }); } }
export function moveSparks(s, dt) { if (!s.v.bits?.length) return; for (const b of s.v.bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 520 * dt; b.t -= dt; b.turn += dt * 9; } s.v.bits = s.v.bits.filter((b) => b.t > 0); }
export function drawSparks(g, s) { for (const b of s.v.bits || []) { g.save(); g.globalAlpha = Math.min(1, b.t * 3); g.translate(b.x, b.y); g.rotate(b.turn); g.fillStyle = b.color; g.fillRect(-b.r, -b.r * 0.6, b.r * 2, b.r * 1.2); g.restore(); } }
/** A dark sky with a few stars, the background of the moving games. */
export function nightSky(g, w, hh, r = 14) { const c = g.createLinearGradient(0, 0, 0, hh); c.addColorStop(0, '#2b3a66'); c.addColorStop(1, '#131a30'); g.fillStyle = c; round(g, 0, 0, w, hh, r); g.fill(); g.fillStyle = 'rgb(255 255 255 / .16)'; for (let i = 0; i < 46; i++) { const x = (i * 397) % w; const y = (i * 211 + i * i * 7) % hh; g.fillRect(x, y, i % 5 ? 1.4 : 2.4, i % 5 ? 1.4 : 2.4); } }

export function arcadeGame(G) {
  return { meta: G.meta, start(root, ctx) {
    const d = ctx.difficulty; const kept = G.thaw ? ctx.kept : null; const s = kept ? G.thaw(kept.s, ctx.rng) : G.make(ctx.rng, d); const before = kept?.ms || 0; const time = clock(); const wait = waits(); const held = new Set(); let paused = false; let done = false; let frame = 0; let last = 0; let owed = 0;
    const canvas = h('canvas', { class: 'arc-pic', tabindex: '0', role: 'img', style: { aspectRatio: `${G.W} / ${G.H}`, '--arc': String(G.W / G.H) } }); const g = canvas.getContext('2d'); const C = colours(); text.font = getComputedStyle(document.body).fontFamily;
    const at = places(root, ctx, 'arc'); const { s: stage, msg, hud, sound } = at; at.board.append(canvas); s.say = sound; s.fx = null;
    const keys = (G.buttons || []).map(([label, key]) => h('button', { type: 'button', class: stage ? 'stg-tool' : 'btn small', tabindex: '-1', onpointerdown: (e) => { e.preventDefault(); held.add(key); press(key); }, onpointerup: () => held.delete(key), onpointerleave: () => held.delete(key) }, label));
    const giveUp = () => { if (!done && !paused) finish(G.giveUp?.(s) || { text: 'Not this time.', ok: false, accuracy: 0, performance: 0 }); }; const quit = stage ? tool('flag', 'Give up', giveUp) : h('button', { type: 'button', class: 'btn small', onclick: giveUp }, 'Give up'); at.tools.append(...(G.tools || []).map(([ic, label, key]) => (stage ? tool(ic, label, () => press(key), { tabindex: '-1' }) : h('button', { type: 'button', class: 'btn small', onclick: () => press(key) }, label))), ...keys, quit); s.v = {};
    if (stage) { stage.own({ ratio: G.W / G.H }); canvas.classList.add('fit'); }
    let said = null; let shown = ''; let beside = null; const redo = () => { canvas.focus({ preventScroll: true }); after(); }; const keep = () => { if (G.freeze && !done && !G.over(s)) ctx.keep?.({ s: G.freeze(s), ms: before + time.ms() }); };
    function draw() {
      const w = Math.round((canvas.clientWidth || G.W) * Math.min(2, devicePixelRatio || 1)); if (canvas.width !== w) { canvas.width = w; canvas.height = Math.round((w * G.H) / G.W); }
      g.setTransform(canvas.width / G.W, 0, 0, canvas.width / G.W, 0, 0); g.clearRect(0, 0, G.W, G.H); g.lineJoin = 'round'; g.lineCap = 'round'; G.draw(g, s, C);
      const now = G.hud(s); const k = JSON.stringify(now); if (k !== shown) { shown = k; showHud(hud, now); if (G.side && !G.sideKey) fill(at.side, G.side(s, C, redo)); } if (G.sideKey && G.side) { const q = G.sideKey(s); if (q !== beside) { beside = q; fill(at.side, G.side(s, C, redo)); } }
      const t = G.say?.(s) || ''; if (t !== said) { said = t; if (!done) msg.textContent = t; } canvas.setAttribute('aria-label', G.label?.(s) || G.meta.name);
    }
    function after() { if (done) return; draw(); const o = G.over(s); if (o) finish(o); }
    function finish(o) {
      done = true; cancelAnimationFrame(frame); time.pause(); held.clear(); draw(); quit.disabled = true; msg.textContent = o.text; msg.className = `g-msg ${o.ok ? 'ok' : ''}`; stage?.celebrate(Boolean(o.ok), { colors: G.colors }); const performance = clamp01(o.performance);
      wait.after(2200, () => ctx.onFinish({ score: Math.round(o.score ?? performance * 500 * (1 + d / 5)), accuracy: clamp01(o.accuracy ?? performance), performance, timeMs: before + time.ms(), difficulty: d }));
    }
    function press(name) { if (done || paused) return false; const used = G.key?.(s, name); after(); return used; }
    const STEP = 1 / 60;
    function loop(now) { if (done || paused) return; owed = Math.min(0.12, owed + Math.max(0, now - last) / 1000); last = now; while (owed >= STEP && !G.over(s)) { G.tick(s, STEP, held); owed -= STEP; } after(); if (!done && !paused) frame = requestAnimationFrame(loop); }
    const go = () => { if (G.tick && !done) { last = performance.now(); owed = 0; frame = requestAnimationFrame(loop); } };
    const nameOf = (e) => NAMES[e.key] || (e.key.length === 1 ? e.key.toLowerCase() : null);
    const onKey = (e) => {
      if (paused || done || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, textarea, select, dialog')) return; const name = nameOf(e); if (!name) return;
      if (e.target.closest?.('button') && (name === 'fire' || name === 'enter')) return; const arrow = e.key.startsWith('Arrow') || name === 'fire'; if (!held.has(name) || !G.tick) { if (press(name) || arrow) e.preventDefault(); } else if (arrow) e.preventDefault(); held.add(name);
    };
    const onUp = (e) => { const n = nameOf(e); if (n) held.delete(n); };
    const spot = (e) => { const r = canvas.getBoundingClientRect(); return [((e.clientX - r.x) / r.width) * G.W, ((e.clientY - r.y) / r.height) * G.H]; };
    const mouse = (kind) => (e) => { if (done || paused || !G.point) return; if (kind === 'down') { if (e.button) return; canvas.focus({ preventScroll: true }); } const used = G.point(s, ...spot(e), kind); if (kind !== 'move' || (used && !G.tick)) after(); };
    const move = mouse('move'); const up = mouse('up'); const small = () => { if (!done && !paused) draw(); }; const sizes = new ResizeObserver(small); sizes.observe(canvas);
    canvas.addEventListener('pointerdown', mouse('down')); canvas.addEventListener('contextmenu', (e) => { e.preventDefault(); mouse('alt')(e); });
    if (G.wheel) { let sum = 0; canvas.addEventListener('wheel', (e) => { e.preventDefault(); if (done || paused) return; sum += e.deltaY; if (Math.abs(sum) < 40) return; G.wheel(s, Math.sign(sum)); sum = 0; after(); }, { passive: false }); }
    document.addEventListener('pointermove', move); document.addEventListener('pointerup', up); document.addEventListener('keydown', onKey); document.addEventListener('keyup', onUp); const blur = () => held.clear(); window.addEventListener('blur', blur);
    draw(); canvas.focus({ preventScroll: true }); go();
    return {
      state: s,
      pause() { if (paused) return; paused = true; keep(); cancelAnimationFrame(frame); time.pause(); wait.pause(); held.clear(); root.style.visibility = 'hidden'; },
      resume() { if (!paused) return; paused = false; root.style.visibility = ''; wait.resume(); if (!done) { time.resume(); canvas.focus({ preventScroll: true }); go(); } },
      destroy() { keep(); done = true; cancelAnimationFrame(frame); wait.clear(); sizes.disconnect(); document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); document.removeEventListener('keydown', onKey); document.removeEventListener('keyup', onUp); window.removeEventListener('blur', blur); },
    };
  } };
}
