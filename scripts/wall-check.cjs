// npm run wall:check: is text readable on the new glass? Every theme on every moving wallpaper, at twelve moments of its
// movement and as clear as the glass goes, against each colour text on a card can have. And the page's title on the bare wallpaper.
const { app } = require('electron'); const fs = require('fs'); const os = require('os'); const path = require('path');
for (const s of ['use-gl=angle', 'use-angle=swiftshader', 'enable-unsafe-swiftshader', 'ignore-gpu-blocklist']) { const [k, v] = s.split('='); if (process.env.REAL_GPU !== '1') app.commandLine.appendSwitch(k, v); }
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mgw-')); const set = app.setPath.bind(app); app.setPath = (n, p) => (n === 'userData' ? undefined : set(n, p)); set('userData', dir); require('electron').globalShortcut.register = () => false;
fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ welcomed: true, dailyHello: false, bar: 5, knowsName: true, morningCheckin: false, offlineMode: true, glass: 'off', lastSeenVersion: require('../package.json').version }));
setTimeout(() => { console.log('TIMEOUT'); app.exit(2); }, 110000); let started = false;
app.on('browser-window-created', (_e, w) => w.webContents.once('did-finish-load', () => { if (started || !w.webContents.getURL().split('#')[0].endsWith('mind-gym/index.html')) return; started = true; setTimeout(() => go(w).then((bad) => require('./leave.cjs')(bad ? 1 : 0), (e) => { console.log('FAILED', e); app.exit(1); }), 900); }));
async function go(w) {
  const rows = await w.webContents.executeJavaScript(`(async () => {
    const { makeWall, PALETTES } = await import('/ui/wall/engine.js'); const canvas = document.createElement('canvas'); canvas.style.cssText = 'position:fixed;left:0;top:0;width:800px;height:450px;z-index:99'; document.body.append(canvas);
    const wall = makeWall(canvas, { strict: false }); const gl = canvas.getContext('webgl2'); const pen = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
    const rgb = (v) => { pen.clearRect(0, 0, 1, 1); pen.fillStyle = v; pen.fillRect(0, 0, 1, 1); return [...pen.getImageData(0, 0, 1, 1).data].slice(0, 3); };
    const lum = (c) => { const [r, g, b] = c.map((x) => { const v = x / 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; }; const con = (a, b) => (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
    const card = document.createElement('section'); card.className = 'lg-card'; const probe = document.createElement('span'); card.append(probe); document.getElementById('view').append(card); const page = document.createElement('span'); document.getElementById('view').append(page);
    const range = (x, y, W, H) => { const px = new Uint8Array(W * H * 4); gl.readPixels(x, 450 - y - H, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px); const ls = []; for (let i = 0; i < px.length; i += 4 * 7) ls.push(lum([px[i], px[i + 1], px[i + 2]])); ls.sort((a, b) => a - b); return [ls[Math.floor(ls.length * .005)], ls[Math.floor(ls.length * .995)]]; };
    const out = []; const old = document.documentElement.dataset.theme;
    for (const theme of Object.keys(PALETTES)) { document.documentElement.dataset.theme = theme; for (const space of ['life', 'gym', 'work']) { document.documentElement.dataset.space = space; await new Promise((r) => setTimeout(r, 30));
      const { setTone } = await import('/ui/liquid/use.js'); setTone(); const { applyLook } = await import('/ui/look.js'); applyLook();
      const inks = {}; for (const [n, v] of [['ink', '--card-ink'], ['soft', '--card-soft'], ['link', '--link'], ['bad', '--bad'], ['warn', '--card-warn']]) { probe.style.color = 'var(' + v + ')'; inks[n] = lum(rgb(getComputedStyle(probe).color)); }
      page.style.color = 'var(--text)'; const title = lum(rgb(getComputedStyle(page).color));
      for (const kind of space === 'life' ? ['sheets', 'dunes', 'aurora'] : ['sheets']) { let low = {}; let top = 99;
        for (let i = 0; i < (space === 'life' ? 12 : 4); i++) { wall.set({ theme, kind, clear: 1, mirror: space === 'gym', res: .6 }); wall.draw(i * 17, [{ x: 10, y: 60, w: 780, h: 380, r: 28, o: 1 }]); const [a, b] = range(44, 94, 712, 312); for (const [n, l] of Object.entries(inks)) low[n] = Math.min(low[n] ?? 99, con(l, a), con(l, b)); wall.draw(i * 17, []); const [c, d] = range(4, 72, 640, 36); top = Math.min(top, con(title, c), con(title, d)); }
        out.push([theme, space, kind, { ...low, title: top }]); } } }
    document.documentElement.dataset.theme = old; return out; })()`);
  let bad = 0; for (const [theme, space, kind, low] of rows) { const under = Object.entries(low).filter(([n, v]) => v < 4.5); bad += under.length; console.log(`${under.length ? 'BAD' : 'ok '} ${theme} ${space} ${kind}: ${Object.entries(low).map(([n, v]) => `${n} ${v.toFixed(1)}`).join(', ')}`); }
  console.log(`done: ${rows.length} looks, ${bad} too weak`); return bad;
}
