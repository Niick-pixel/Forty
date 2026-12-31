// The sky on Learn: every topic is a point, the ones you've explored shine. One canvas, drawn only while something moves.
import { h, fill } from '../ui/dom.js';
import { iconButton } from '../ui/kit.js';
import { calm } from '../ui/glass/quality.js';

const TAU = Math.PI * 2; const lerp = (a, b, t) => a + (b - a) * t;
let last = null; // where you were looking, until the app closes

/** @param d from loadTopics()  @param o { lit: a topic to light up now, onPick(topic|null) } */
export function skyView(d, { lit = null, onPick = () => {} } = {}) {
  const cv = h('canvas', { tabindex: 0, role: 'img', 'aria-label': `Your sky: ${d.mine.length} of ${d.topics.length} topics are lit. Arrow keys move it, plus and minus zoom, Enter opens the topic in the middle. The same topics are a list under Topics.` });
  const pop = h('div', { class: 'sky-pop', hidden: true }); const el = h('div', { class: 'sky' }, cv, pop, h('div', { class: 'sky-zoom' }, iconButton('plus', 'Zoom in', () => zoom(1.6)), iconButton('minus', 'Zoom out', () => zoom(1 / 1.6)), iconButton('fit', 'The whole sky', () => home())));
  const g = cv.getContext('2d'); let W = 0; let H = 0; let ratio = 1; let raf = 0; let hover = null; let picked = null; let dead = false; const near = new Set(d.next); const born = performance.now();
  for (const t of d.domains) t.hue = (Math.atan2(t.y, t.x) / TAU * 360 + 200 + 360) % 360; const hue = new Map(d.domains.map((x) => [x.id, x.hue]));
  const xs = d.topics.map((t) => t.x); const ys = d.topics.map((t) => t.y); const box = { x0: Math.min(...xs) - 60, x1: Math.max(...xs) + 60, y0: Math.min(...ys) - 60, y1: Math.max(...ys) + 60 };
  const least = () => Math.min(W / (box.x1 - box.x0), H / (box.y1 - box.y0)); const whole = () => ({ x: (box.x0 + box.x1) / 2, y: (box.y0 + box.y1) / 2, s: least() });
  let view = null; let goal = null; let glide = null;

  const font = (px, w = 500) => `${w} ${px}px ${getComputedStyle(cv).fontFamily}`; const widths = new Map(); let fonts = {};
  const wide = (text, f) => { const k = f + text; let w = widths.get(k); if (w === undefined) { g.font = f; w = g.measureText(text).width; widths.set(k, w); } return w; };
  const X = (x) => (x - view.x) * view.s + W / 2; const Y = (y) => (y - view.y) * view.s + H / 2;
  // a few hundred far stars that hardly move: depth
  const dust = Array.from({ length: 260 }, (_, i) => { const a = Math.sin(i * 127.1) * 43758.5453; const b = Math.sin(i * 311.7) * 24634.6345; return [a - Math.floor(a), b - Math.floor(b), 0.4 + (i % 5) * 0.16]; });

  function draw(now) {
    g.setTransform(ratio, 0, 0, ratio, 0, 0); g.clearRect(0, 0, W, H); const s = view.s; const far = s / least();
    g.fillStyle = '#c9d6ff'; for (const [a, b, r] of dust) { g.globalAlpha = 0.10 + r * 0.16; const x = ((a * W - view.x * s * 0.06) % W + W) % W; const y = ((b * H - view.y * s * 0.06) % H + H) % H; g.fillRect(x, y, r * 1.6, r * 1.6); } g.globalAlpha = 1;
    for (const x of d.domains) { const cx = X(x.x); const cy = Y(x.y); const r = x.r * s * 1.12; if (cx + r < 0 || cx - r > W || cy + r < 0 || cy - r > H) continue; const gr = g.createRadialGradient(cx, cy, 0, cx, cy, r); const share = x.seen ? 0.2 + Math.min(0.24, x.seen / x.total) : 0.11; gr.addColorStop(0, `hsl(${x.hue} 75% 62% / ${share})`); gr.addColorStop(0.62, `hsl(${x.hue} 75% 58% / ${share * 0.55})`); gr.addColorStop(1, `hsl(${x.hue} 75% 55% / 0)`); g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fill(); }
    // links: between lit topics, and from them to what's next
    const focus = picked || hover; g.lineWidth = 1.2;
    for (const t of d.mine) for (const o of t.links) { if (o.mine && o.id < t.id) continue; const p = lit && (t === lit || o === lit) ? Math.min(1, Math.max(0, (now - born - 500) / 500)) : 1; if (!p) continue; const strong = focus && (t === focus || o === focus); g.strokeStyle = o.mine ? `rgba(226,234,255,${strong ? 0.85 : 0.34})` : `rgba(226,234,255,${strong ? 0.6 : 0.13})`; g.beginPath(); g.moveTo(X(t.x), Y(t.y)); g.lineTo(lerp(X(t.x), X(o.x), p), lerp(Y(t.y), Y(o.y), p)); g.stroke(); }
    if (focus && !focus.mine) { g.strokeStyle = 'rgba(226,234,255,.55)'; for (const o of focus.links) { g.beginPath(); g.moveTo(X(focus.x), Y(focus.y)); g.lineTo(X(o.x), Y(o.y)); g.stroke(); } }
    const size = Math.min(1.9, 0.75 + far * 0.22); const seen = [];
    for (const t of d.topics) {
      const x = X(t.x); const y = Y(t.y); if (x < -40 || x > W + 40 || y < -40 || y > H + 40) continue; seen.push([t, x, y]); const c = hue.get(t.domain);
      if (t.mine) { const p = t === lit ? Math.min(1, (now - born) / 500) : 1; const r = (t.mine.sessions ? 5.2 : 3.9) * size * p; const gl = g.createRadialGradient(x, y, 0, x, y, r * 4.2); gl.addColorStop(0, `hsl(${c} 95% 80% / .62)`); gl.addColorStop(1, `hsl(${c} 95% 70% / 0)`); g.fillStyle = gl; g.beginPath(); g.arc(x, y, r * 4.2, 0, TAU); g.fill(); g.fillStyle = `hsl(${c} 100% 92%)`; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
      else if (near.has(t)) { g.strokeStyle = `hsl(${c} 85% 82% / .95)`; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, 3.4 * size, 0, TAU); g.stroke(); }
      else { g.fillStyle = `hsl(${c} 60% 84% / ${Math.min(0.8, 0.34 + far * 0.07)})`; g.beginPath(); g.arc(x, y, 1.35 * size, 0, TAU); g.fill(); }
      if (t === d.today && !t.mine) { const k = calm.matches ? 0.4 : Math.min(3, (now - born) / 1100) % 1; g.strokeStyle = '#ffd36b'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 8 * size, 0, TAU); g.stroke(); if (now - born < 3300 && !calm.matches) { g.globalAlpha = 1 - k; g.beginPath(); g.arc(x, y, 8 * size + k * 26, 0, TAU); g.stroke(); g.globalAlpha = 1; } }
      if (t === lit && now - born < 1300 && now - born > 400) { const k = (now - born - 400) / 900; g.strokeStyle = `hsl(${c} 95% 85% / ${1 - k})`; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 8 + (1 - (1 - k) ** 3) * 90, 0, TAU); g.stroke(); }
      if (t === focus) { g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 9 * size, 0, TAU); g.stroke(); }
    }
    names(seen, far, focus);
  }
  /** Names never lie on each other: the less important one waits until you zoom in. */
  function names(seen, far, focus) {
    const used = []; const free = (x, y, w, hh) => { if (used.some((u) => x < u[2] && x + w > u[0] && y < u[3] && y + hh > u[1])) return false; used.push([x, y, x + w, y + hh]); return true; };
    const say = (text, x, y, f, colour, px, always) => { const w = wide(text, f); if (!always && (x < 4 || x + w > W - 4 || y < 4 || y + px > H - 4)) return false; if (!free(x - 5, y - 3, w + 10, px + 6) && !always) return false; g.font = f; g.lineWidth = 4; g.strokeStyle = 'rgba(10,14,34,.82)'; g.strokeText(text, x, y); g.fillStyle = colour; g.fillText(text, x, y); return true; };
    g.textBaseline = 'top'; g.lineJoin = 'round'; const dot = (t) => [t, X(t.x), Y(t.y)];
    if (focus) { const [t, x, y] = dot(focus); say(t.term, x + 14, y - 8, fonts.big, '#fff', 15, true); for (const o of focus.links) { const [, a, b] = dot(o); say(o.term, a + 12, b - 7, fonts.mid, '#e9eeff', 13); } }
    if (d.today) { const [t, x, y] = dot(d.today); say(t.term, x + 15, y - 8, fonts.big, '#ffdf94', 15); }
    const alpha = far > 5 ? 0.45 : 1; for (const x of [...d.domains].sort((a, b) => b.seen - a.seen)) { const text = x.label.toUpperCase(); const w = wide(text, fonts.dom); say(text, X(x.x) - w / 2, far < 2 ? Y(x.y) - 7 : Y(x.y - x.r) - 4, fonts.dom, `hsl(${x.hue} 90% ${x.seen ? 90 : 82}% / ${alpha})`, 13); }
    if (far > 1.35) for (const [t, x, y] of seen) if (t.mine) say(t.term, x + 11, y - 7, fonts.mid, '#ffffff', 13);
    if (far > 2.1) for (const [t, x, y] of seen) if (!t.mine && near.has(t)) say(t.term, x + 10, y - 7, fonts.low, '#dbe4ff', 12);
    if (far > 3.4) for (const [t, x, y] of seen) if (!t.mine && !near.has(t)) say(t.term, x + 8, y - 6, fonts.low, 'rgba(214,223,250,.86)', 12);
  }

  function frame(now) {
    raf = 0; if (dead || !W) return; let more = !calm.matches && now - born < 3400 && Boolean(lit || (d.today && !d.today.mine));
    if (glide) { const p = calm.matches ? 1 : Math.min(1, (now - glide.t0) / glide.ms); const e = 1 - (1 - p) ** 3; view = { x: lerp(glide.from.x, goal.x, e), y: lerp(glide.from.y, goal.y, e), s: Math.exp(lerp(Math.log(glide.from.s), Math.log(goal.s), e)) }; if (glide.pin) { view.x = glide.pin.wx - (glide.pin.px - W / 2) / view.s; view.y = glide.pin.wy - (glide.pin.py - H / 2) / view.s; } if (p < 1) more = true; else { goal = { ...view }; glide = null; } last = { ...goal }; }
    draw(now); place(); if (more) wake();
  }
  const wake = () => { if (!raf && !dead && !document.hidden) raf = requestAnimationFrame(frame); };
  const inside = (v) => { const s = Math.min(9, Math.max(least(), v.s)); const mx = Math.max(0, (box.x1 - box.x0) / 2 - W / 2 / s + 80); const my = Math.max(0, (box.y1 - box.y0) / 2 - H / 2 / s + 80); const c = whole(); const free = s <= least() * 1.02; return { x: free ? c.x : Math.min(c.x + mx, Math.max(c.x - mx, v.x)), y: free ? c.y : Math.min(c.y + my, Math.max(c.y - my, v.y)), s }; };
  const go = (v, ms = 420, pin = null) => { goal = inside(v); glide = { from: { ...view }, t0: performance.now(), ms, pin }; wake(); };
  const zoom = (by, px = W / 2, py = H / 2) => { const s = Math.min(9, Math.max(least(), (goal || view).s * by)); const wx = view.x + (px - W / 2) / view.s; const wy = view.y + (py - H / 2) / view.s; const pin = s > least() * 1.02 ? { wx, wy, px, py } : null; go(pin ? { x: wx - (px - W / 2) / s, y: wy - (py - H / 2) / s, s } : whole(), 300, pin); };
  const home = () => { pick(null); go(whole(), 520); };
  const flyTo = (t) => { go({ x: t.x, y: t.y, s: Math.max(view.s, least() * 4.2) }, 620); pick(t); };
  const island = (x) => { pick(null); go({ x: x.x, y: x.y, s: Math.min(W, H) / (x.r * 2.3) }, 620); };

  // ---- the small card beside a topic
  function place() { if (!picked || pop.hidden) return; const x = X(picked.x); const y = Y(picked.y); const w = pop.offsetWidth; const hh = pop.offsetHeight; const left = x + 24 + w > W - 8 ? x - w - 24 : x + 24; pop.style.translate = `${Math.round(Math.max(8, Math.min(W - w - 8, left)))}px ${Math.round(Math.max(8, Math.min(H - hh - 8, y - 30)))}px`; pop.style.visibility = x < 0 || x > W || y < 0 || y > H ? 'hidden' : ''; }
  let asked = 0;
  function pick(t) {
    picked = t; onPick(t); if (!t) { pop.hidden = true; wake(); return; } const n = ++asked;
    const text = h('p', { class: 'sky-text', hidden: true }); const state = t.mine ? (t.mine.sessions ? `Explored ${date(t.mine.first)}, quiz ${Math.round(t.mine.quiz * 100)} %` : `Looked at ${date(t.mine.first)}`) : t.via?.length ? `Next to ${t.via.slice(0, 2).map((v) => v.term).join(' and ')}` : t === d.today ? 'Today’s topic' : 'Not explored yet';
    fill(pop, h('div', { class: 'row' }, h('strong', { class: 'grow' }, t.term), iconButton('close', 'Close', () => pick(null), { class: 'icon-btn mini' })), h('span', { class: 'label' }, `${t.label}. ${state}`), text,
      t.links.length ? h('div', { class: 'sky-links' }, t.links.slice(0, 4).map((o) => h('button', { type: 'button', onclick: () => flyTo(o) }, o.term))) : null, h('a', { class: 'btn small primary', href: `#/gym/learn/keyword/${t.id}` }, t.mine ? 'Go through it again' : 'Explore it'));
    pop.hidden = false; if (!calm.matches) pop.animate([{ scale: '.94', opacity: 0 }, { scale: '1', opacity: 1 }], { duration: 220, easing: 'cubic-bezier(.2, 1.12, .32, 1)' }); wake();
    setTimeout(() => { if (asked !== n || dead) return; window.api.sessionLearn(t.id).then((x) => { const line = x.summary?.extract?.match(/^[\s\S]{20,}?[.!?](?=\s|$)/)?.[0]; if (line && asked === n && !dead) { text.textContent = line.length > 190 ? `${line.slice(0, 186).replace(/\s\S*$/, '')}…` : line; text.hidden = false; place(); } }).catch(() => {}); }, 250);
  }
  const date = (at) => new Date(at).toLocaleDateString('en', { day: 'numeric', month: 'long' });

  // ---- hands
  const at = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * (W / r.width), (e.clientY - r.top) * (H / r.height)]; };
  const under = (px, py) => { let best = null; let d0 = 20; for (const t of d.topics) { const q = Math.hypot(X(t.x) - px, Y(t.y) - py) - (t.mine ? 7 : near.has(t) ? 4 : 0); if (q < d0) { d0 = q; best = t; } } return best; };
  cv.addEventListener('wheel', (e) => { e.preventDefault(); e.stopPropagation(); const [x, y] = at(e); zoom(Math.exp(-Math.max(-160, Math.min(160, e.deltaY)) * 0.0032), x, y); }, { passive: false });
  cv.addEventListener('pointerdown', (e) => { if (e.button) return; const [x0, y0] = at(e); const v0 = { ...view }; let moved = false; cv.setPointerCapture(e.pointerId); glide = null;
    const move = (m) => { const [x, y] = at(m); if (!moved && Math.hypot(x - x0, y - y0) < 5) return; moved = true; cv.classList.add('held'); view = inside({ x: v0.x - (x - x0) / v0.s, y: v0.y - (y - y0) / v0.s, s: v0.s }); goal = { ...view }; last = { ...view }; wake(); };
    const up = () => { cv.removeEventListener('pointermove', move); cv.removeEventListener('pointerup', up); cv.removeEventListener('pointercancel', up); cv.classList.remove('held'); if (moved) return; const t = under(x0, y0); const far = view.s / least(); if (t && (far > 1.6 || t.mine || near.has(t) || t === d.today)) { pick(t); return; } const x = d.domains.find((o) => Math.hypot(X(o.x) - x0, Y(o.y) - y0) < o.r * view.s); if (x && far < 3) island(x); else pick(null); };
    cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); });
  cv.addEventListener('pointermove', (e) => { if (e.buttons) return; const [x, y] = at(e); const t = under(x, y); if (t !== hover) { hover = t; cv.style.cursor = t ? 'pointer' : ''; wake(); } });
  cv.addEventListener('pointerleave', () => { if (hover) { hover = null; wake(); } }); cv.addEventListener('dblclick', home);
  cv.addEventListener('keydown', (e) => { const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (by) go({ ...goal, x: goal.x + (by[0] * 90) / goal.s, y: goal.y + (by[1] * 90) / goal.s }, 200); else if (e.key === '+' || e.key === '=') zoom(1.5); else if (e.key === '-') zoom(1 / 1.5); else if (e.key === '0' || e.key === 'Home') home(); else if (e.key === 'Enter') { let best = null; let q = 1e9; for (const t of d.topics) { const k = Math.hypot(t.x - view.x, t.y - view.y); if (k < q) { q = k; best = t; } } pick(best); pop.querySelector('a').focus(); } else if (e.key === 'Escape' && picked) pick(null); else return; e.preventDefault(); });

  const ro = new ResizeObserver(() => { const w = cv.clientWidth; const hh = cv.clientHeight; if (!w || !hh || (w === W && hh === H)) return; const first = !W; W = w; H = hh; ratio = Math.min(2, devicePixelRatio || 1); cv.width = W * ratio; cv.height = H * ratio; fonts = { big: font(15, 650), mid: font(13, 600), low: font(12, 500), dom: font(W > 900 ? 14 : 12, 700) };
    if (first) { view = lit ? inside({ x: lit.x, y: lit.y, s: least() * 3.2 }) : last ? inside(last) : whole(); goal = { ...view }; } else { view = inside(view); goal = { ...view }; glide = null; } wake(); }); ro.observe(cv);
  const shown = () => wake(); document.addEventListener('visibilitychange', shown);
  return { el, flyTo, island, home, stop() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); document.removeEventListener('visibilitychange', shown); } };
}
