// Makes the small pictures of the games: opens each one, plays a little, and photographs the board in light and in dark.
//   xvfb-run -a npx electron --no-sandbox -r ./scripts/covers.cjs .      PART=1/4  ONLY=a,b
// Run it for a game whose look has changed, then look at the pictures before you keep them.
const { app } = require('electron'); const fs = require('fs'); const os = require('os'); const path = require('path');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forty-covers-')); app.setPath('userData', dir); const set = app.setPath.bind(app); app.setPath = (n, p) => (n === 'userData' ? undefined : set(n, p));
for (const x of ['disable-background-timer-throttling', 'disable-renderer-backgrounding', 'disable-backgrounding-occluded-windows']) app.commandLine.appendSwitch(x);
const [PART, OF] = (process.env.PART || '1/1').split('/').map(Number); const OUT = path.join(__dirname, '../src/renderer/gym/covers'); fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ welcomed: true, dailyHello: false, bar: 5, morningCheckin: false, knowsName: true, persistNotice: false, persistVersion: 1, offlineMode: true, checkinCountAsked: true, glass: 'off', lastSeenVersion: require('../package.json').version, windowBounds: { x: 0, y: 0, width: 1180, height: 900 } }));
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); }); setTimeout(() => { console.log('TIMEOUT'); app.exit(2); }, 280000);
const HUE = { attention: 25, memory: 330, math: 215, logic: 265, language: 160, 'deep-thinking': 95, strategy: 350, spatial: 190, knowledge: 45 };
const PLAYS = require('./cover-moves.cjs');

/* global document, window, MouseEvent, PointerEvent, KeyboardEvent, Image, Event, location, getComputedStyle */
const OPEN = async (id, hue, level, seed, wide) => {
  const { byId } = await import('app://mind-gym/gym/games/registry.js'); const { makeRng } = await import('app://mind-gym/shared/rng.js').catch(() => import('app://mind-gym/../shared/rng.js'));
  const { createStage } = await import('app://mind-gym/gym/stage/stage.js'); document.getElementById('cv')?.remove(); window.cvRun?.destroy(); window.cvStage?.stop(); const box = document.createElement('div'); box.id = 'cv'; box.style.cssText = `position:fixed;inset:0;z-index:99999;overflow:hidden;--h:${hue}`;
  // on a real stage, as in the app, but without its glass
  const stage = window.cvStage = createStage({ label: id }); const root = stage.el; const inner = document.createElement('div'); inner.className = 'stg-root'; root.dataset.phase = 'playing'; root.style.cssText = `position:absolute;left:0;top:0;width:${(wide || 840) + 660}px;height:940px;background:none;box-shadow:none;border:0;backdrop-filter:none;overflow:visible`; box.append(root); document.body.append(box); stage.board.append(inner);
  const code = `cover ${seed || 1}`; window.cvEnd = null; const ctx = { gameId: id, difficulty: level, seed: code, rng: makeRng(code), settings: {}, hints: { lockedFor: () => 0 }, onProgress() {}, onFinish(r) { window.cvEnd = r; }, stage }; const mod = await byId(id).load(); window.cvRun = (mod.start || mod.game.start)(inner, ctx);
  window.cv = {
    root, click(sel, n = 0) { const all = [...root.querySelectorAll(sel)].filter((b) => !b.disabled && b.getClientRects().length); const b = all[((n % all.length) + all.length) % all.length]; if (!b) return false; const r = b.getBoundingClientRect(); const at = { bubbles: true, cancelable: true, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2, pointerId: 1, button: 0 }; b.dispatchEvent(new PointerEvent('pointerdown', at)); b.dispatchEvent(new PointerEvent('pointerup', at)); b.dispatchEvent(new MouseEvent('click', at)); return true; },
    some(sel, n, from = 1) { const r = makeRng(`some ${from}`); for (let i = 0; i < n; i++) this.click(sel, r.int(0, 9999)); },
    at(sel, x, y) { const r = root.querySelector(sel).getBoundingClientRect(); const at = { bubbles: true, cancelable: true, clientX: r.x + r.width * x, clientY: r.y + r.height * y, pointerId: 1, button: 0, buttons: 1 }; const el = root.querySelector(sel); for (const t of ['pointermove', 'pointerdown', 'pointerup']) el.dispatchEvent(new PointerEvent(t, at)); for (const t of ['mousedown', 'mouseup', 'click']) el.dispatchEvent(new MouseEvent(t, at)); },
    key(k, n = 1) { for (let i = 0; i < n; i++) for (const t of ['keydown', 'keyup']) (root.contains(document.activeElement) ? document.activeElement : document).dispatchEvent(new KeyboardEvent(t, { key: k, code: k === ' ' ? 'Space' : k, bubbles: true, cancelable: true })); },
    type(text) { const i = root.querySelector('input,textarea'); i.value = text; i.dispatchEvent(new Event('input', { bubbles: true })); },
  }; return 1;
};
// what counts as the picture: everything drawn, without the lines of help, the counters and the tool buttons
const AREA = (sel, zoom, up, inner) => {
  const { root } = window.cv; if (root.querySelector('iframe')) sel = 'iframe'; else if (!sel) sel = root.querySelector('.arc-pic') ? '.arc-pic' : '.stg-root > *'; const HIDE = '.arc-hud, .arc-keys, .g-msg, .pz-tools, .muted, .small, .btn, .g-bar, .g-timer, .meter'; if (!sel) root.querySelectorAll(HIDE).forEach((e) => { if (!e.closest('.keep')) e.style.visibility = 'hidden'; }); document.activeElement?.blur();
  const list = sel ? [...root.querySelectorAll(sel)] : [...root.querySelectorAll('canvas, svg, img, button, input, textarea, td, p, h2, h3, span, i, b, strong, div')].filter((e) => getComputedStyle(e).visibility !== 'hidden' && (e.matches('canvas, svg, img, button, input, textarea') || [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim())) );
  let [a, b, c, d] = [Infinity, Infinity, -Infinity, -Infinity]; for (const e of list) { const r = e.getBoundingClientRect(); if (r.width < 3 || r.height < 3) continue; a = Math.min(a, r.left); b = Math.min(b, r.top); c = Math.max(c, r.right); d = Math.max(d, r.bottom); }
  if (sel) for (const e of root.querySelectorAll('*')) if (!list.some((x) => x.contains(e) || e.contains(x))) e.style.visibility = 'hidden'; // nothing but what was asked for
  if (a === Infinity) return null; if (inner) { a += inner.x; b += inner.y; c = a + inner.w; d = b + inner.h; } const w = c - a; const h = d - b; const R = 16 / 9; // wide boards fit whole; a tall or square one is shown larger, without its lower part
  let H = Math.max(h, w / R) * 1.08; if (h * R > w * 1.08) H = Math.max((w / R) * 1.08, h * (zoom || 0.74)); let W = H * R; const x = (a + c) / 2 - W / 2; const y = h * 1.08 <= H ? (b + d) / 2 - H / 2 : b - H * 0.05 + (h * 1.08 - H) * (up || 0); return { x, y, W, H, vw: window.innerWidth, vh: window.innerHeight };
};
const FRAME = (box, dark) => { const e = document.getElementById('cv'); document.documentElement.dataset.theme = dark ? 'night' : 'day'; document.body.dataset.theme = dark ? 'dark' : 'light'; e.querySelectorAll('iframe').forEach((f) => { f.style.colorScheme = 'light'; }); e.style.background = dark ? 'linear-gradient(135deg, hsl(var(--h) 26% 19%), hsl(calc(var(--h) + 30) 28% 13%))' : 'linear-gradient(135deg, hsl(var(--h) 62% 92%), hsl(calc(var(--h) + 30) 52% 85%))'; const r = e.firstChild; r.style.transform = ''; r.style.transformOrigin = '0 0'; const k = 1024 / box.W; const o = r.getBoundingClientRect(); r.style.transform = `translate(${-box.x * k - o.x * (1 - k)}px, ${-box.y * k - o.y * (1 - k)}px) scale(${k})`; return 1; };
const SAVE = async (url) => { const i = new Image(); i.src = url; await i.decode(); const c = document.createElement('canvas'); c.width = 512; c.height = 288; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, 512, 288); return c.toDataURL('image/webp', 0.82); };

app.on('browser-window-created', (_e, win) => win.webContents.once('did-finish-load', () => { if (win.webContents.getURL().split('#')[0].endsWith('mind-gym/index.html')) go(win).catch((err) => { console.log('BAD', err); app.exit(1); }); }));
async function go(win) {
  const js = (c) => win.webContents.executeJavaScript(c); await wait(900); await js("api.setSettings({ persistNotice: false }); location.hash = '#/settings'; 0"); await wait(500);
  const all = await js("import('app://mind-gym/gym/games/registry.js').then((m) => m.BASE.filter((g) => g.meta.id !== 'chess-engine' && g.meta.offline !== false && !g.meta.needsCards).map((g) => [g.meta.id, g.meta.skills[0], g.meta.difficultyRange]))"); const only = process.env.ONLY?.split(',');
  const mine = all.filter(([id], i) => (only ? only.includes(id) : true) && i % OF === PART - 1); let n = 0;
  for (const [id, skill, [lo, hi]] of mine) {
    const p = PLAYS[id] || {}; try {
      await js("document.documentElement.dataset.theme = 'day'; document.body.dataset.theme = 'light'; 0"); await js(`(${OPEN})(${JSON.stringify(id)}, ${HUE[skill]}, ${Math.min(hi, Math.max(lo, p.level || 4))}, ${JSON.stringify(p.seed || 1)}, ${p.wide || 0})`); await wait(p.first ?? (id.startsWith('tatham-') ? 1600 : 260));
      for (const m of p.do || []) { if (typeof m === 'number') await wait(m); else await js(`(() => { const cv = window.cv; ${m}; return 0; })()`); } await wait(120);
      let inner = null; if (id.startsWith('tatham-')) { // Simon Tatham's puzzles draw inside a frame of their own
        const frame = win.webContents.mainFrame.frames.at(-1); if (p.tap) { await frame.executeJavaScript("(() => { const c = document.querySelector('canvas'); const r = c.getBoundingClientRect(); for (const t of ['mousedown', 'mouseup']) c.dispatchEvent(new MouseEvent(t, { bubbles: true, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2, button: 0 })); return 0; })()"); await wait(500); } if (!p.start) { await frame.executeJavaScript("[...document.querySelectorAll('button')].find((b) => /solution/i.test(b.textContent))?.click(); 0"); await wait(p.slow || 450); }
        inner = await frame.executeJavaScript("(() => { document.querySelectorAll('button, p, footer, header').forEach((e) => { if (!e.querySelector('canvas')) e.style.visibility = 'hidden'; }); const r = [...document.querySelectorAll('canvas')].map((c) => c.getBoundingClientRect()).sort((a, b) => b.width * b.height - a.width * a.height)[0]; return r && { x: r.x, y: r.y, w: r.width, h: r.height }; })()"); }
      const box = await js(`(${AREA})(${JSON.stringify(p.of || '')}, ${p.zoom || 0}, ${p.up || 0}, ${JSON.stringify(inner)})`); if (!box) { console.log('BAD nothing to see in', id); continue; }
      for (const dark of [false, true]) { if (dark && p.twice) { await js(`(${OPEN})(${JSON.stringify(id)}, ${HUE[skill]}, ${p.level || 4}, 1, 0)`); await wait(p.first); } await js(`(${FRAME})(${JSON.stringify(box)}, ${dark})`); await wait(p.settle || 420); const shot = await win.webContents.capturePage({ x: 0, y: 0, width: 1024, height: 576 }); const url = await js(`(${SAVE})(${JSON.stringify(shot.toDataURL())})`); fs.writeFileSync(path.join(OUT, `${id}-${dark ? 'dark' : 'light'}.webp`), Buffer.from(url.split(',')[1], 'base64')); }
      n++;
    } catch (err) { console.log('BAD', id, String(err).slice(0, 200)); }
  }
  const have = fs.readdirSync(OUT).filter((f) => f.endsWith('-light.webp')).map((f) => f.slice(0, -11)).sort(); fs.writeFileSync(path.join(OUT, 'list.js'), `// Written by scripts/covers.cjs: the games that have a photo.\nexport const PICTURES = new Set('${have.join(' ')}'.split(' '));\n`);
  console.log(`covers: ${n} of ${mine.length} games`); app.exit(0);
}
