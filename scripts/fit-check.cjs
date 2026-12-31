// "Nothing scrolls": opens every page, or every game, at one window size and measures it.
//   xvfb-run -a npx electron --no-sandbox -r ./scripts/fit-check.cjs .
//   SIZE=1366x728  WHAT=pages|games|empty|shape (everything you press is a pill, and nothing of it is cut off)  PART=1/3 (games in parts)  OUT=dir (screenshots)  ONLY=a,b
const { app } = require('electron');
// a covered window would be slowed down by Windows, and several run at the same time
for (const x of ['disable-background-timer-throttling', 'disable-renderer-backgrounding', 'disable-backgrounding-occluded-windows']) app.commandLine.appendSwitch(x);
const fs = require('fs'); const os = require('os'); const path = require('path');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forty-fit-'));
app.setPath('userData', dir); const set = app.setPath.bind(app); app.setPath = (n, p) => (n === 'userData' ? undefined : set(n, p));
const [W, H] = (process.env.SIZE || '1920x1040').split('x').map(Number); const WHAT = process.env.WHAT || 'pages'; const [PART, OF] = (process.env.PART || '1/1').split('/').map(Number); const { OUT } = process.env;
if (OUT) fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ welcomed: true, dailyHello: false, bar: 5, morningCheckin: false, knowsName: true, persistNotice: false, persistVersion: 1, offlineMode: true, checkinCountAsked: true, lastSeenVersion: require('../package.json').version, windowBounds: { x: 0, y: 0, width: W, height: H }, theme: process.env.THEME || 'night', glass: 'off' }));
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
// if it stands still, say where: before the window, while it loads, or on which screen
let at = 'no window yet'; let since = Date.now(); let screens = 0; let page = null; const now = (what) => { at = what; since = Date.now(); };
setTimeout(() => { const c = page && !page.isDestroyed() ? page : null; console.log(`BAD TIMEOUT: ${Math.round((Date.now() - since) / 1000)} s at "${at}", after ${screens} screens; ${c ? `loading ${c.isLoading()}, crashed ${c.isCrashed()}, ${c.getURL()}` : 'no page'}; started after ${Math.round(started / 1000)} s`); app.exit(2); }, 170000);
let started = -1000; app.whenReady().then(() => { started = process.uptime() * 1000; now('ready, no window yet'); });

// What may scroll inside its own box: text you write or read, lists you search in, and the hours of the week.
// (.asks: with two reminders waiting in a low window, they scroll on top of the plan, since 2.9)
const MAY = '.nx-list, .months, .shelf-row, .goal-cards, .note-outline .scroll-in, .sheet-view, .opt-card.scroll-in, .set-live, .wn-text, .wn-pills, .job-cards, .rp-rows, .no-list, .ideas, .people, .talk-rows, .story, .job-facts, .talk-list, .asks, .scroll-in, .counter, .note-body, .note-list, .wk-scroll, .menu, .strip, .chess-moves, .moves, textarea, .items, .habit-rows, .goal-list, .set-nav, .task-list, .med-grid, .med-health, .med-hist, .med-left, .med-cols, .habit-lines, .dose-lines, .hb-list, .step-list, .num-from, .mr-change, .mr-lines, .plan-me-list, .md-table, .tp-fields, .tp-grid, .st-list';
const SHAPE = WHAT === 'shape'; const measure = SHAPE ? require('./shape-page.cjs') : `(() => { const v = document.getElementById('view'); const out = []; const name = (e) => e.tagName.toLowerCase() + (e.className?.baseVal === undefined && e.className ? '.' + String(e.className).trim().split(/\\s+/).join('.') : '') + (e.getAttribute('aria-label') ? '[' + e.getAttribute('aria-label').slice(0, 24) + ']' : '');
  if (v.scrollHeight > v.clientHeight + 1 || v.scrollWidth > v.clientWidth + 1) out.push('the page is ' + v.scrollWidth + '×' + v.scrollHeight + ' in ' + v.clientWidth + '×' + v.clientHeight);
  for (const e of v.querySelectorAll('*')) { if (!e.clientHeight || e.closest('.away, svg') || e.matches('.booked, .plain, input, select, .sr, .map-stage, .wk-block, .wk-any')) continue; const o = getComputedStyle(e); const by = e.scrollHeight - e.clientHeight;
    if (by > 3 && /auto|scroll/.test(o.overflowY) && !e.closest(${JSON.stringify(MAY)}) && !e.querySelector(${JSON.stringify(MAY.split(', ').filter((x) => /items|rows|goal|task|scroll-in|counter/.test(x)).join(', '))})) out.push(name(e) + (e.closest('[data-tile]') ? ' in ' + e.closest('[data-tile]').dataset.tile : '') + ' scrolls by ' + by);
    else if (by > 6 && o.overflowY === 'hidden' && e.matches('.slab, .kpi, .lg-card, .shelf > *, .shelf')) out.push(name(e) + ' cuts off ' + by); }
  // No name squeezed until its words break into letters.
  const squeezed = [...v.querySelectorAll('.name, strong, h2, h3')].find((e) => { if (e.closest('[hidden]') || !e.checkVisibility()) return false; const t = [...e.childNodes].find((n) => n.nodeType === 3 && /\\p{L}{4}/u.test(n.data)); if (!t || getComputedStyle(e).writingMode !== 'horizontal-tb') return false; const r = document.createRange(); const word = /\\p{L}{4,}/u.exec(t.data); r.setStart(t, word.index); r.setEnd(t, word.index + word[0].length); const rows = new Set([...r.getClientRects()].map((x) => Math.round(x.top))); return rows.size > 2; });
  if (squeezed) out.push('breaks “' + squeezed.textContent.trim().slice(0, 30) + '” into letters');
  // No bare page: of a grid of points over the window, the largest rectangle without a card may be a fifth at most. And a card with nothing to show draws its shape.
  if (window.__bare) { const r = v.getBoundingClientRect(); const X = 24; const Y = 16; const top = r.top + 70; const hit = (x, y) => { const e = document.elementFromPoint(r.left + (x + 0.5) * r.width / X, top + (y + 0.5) * (r.bottom - 12 - top) / Y); return !e || !v.contains(e) || Boolean(e.closest('.lg-card, .slab, .lg-inset, .list-ready, .toolbar, .top, .page-head, .nothing, form, .shelf > *')); };
    const col = [...Array(X).keys()].filter((x) => [...Array(Y).keys()].some((y) => hit(x, y))); let most = 0; const up = Array(X).fill(0); // the margins left and right don't count
    for (let y = 0; y < Y; y++) { for (const x of col) up[x] = hit(x, y) ? 0 : up[x] + 1; for (let a = 0; a < col.length; a++) { let low = Y; for (let b = a; b < col.length; b++) { low = Math.min(low, up[col[b]]); most = Math.max(most, low * (b - a + 1)); } } }
    const share = most / (col.length * Y); if (share > 0.2) out.push('is bare over ' + Math.round(share * 100) + ' %');
    for (const e of v.querySelectorAll('.nothing:not(.drawn)')) { const c = e.closest('.slab, .lg-card'); if (c && c.clientHeight > 220 && c.clientHeight > e.clientHeight * 3) out.push('an empty card without its shape: ' + e.textContent.slice(0, 40)); } }
  const z = v.querySelector('.staged')?.style.zoom; const dots = document.querySelectorAll('.pager:not([hidden]) .dots-row button').length;
  return { out: [...new Set(out)], pages: dots || 1, zoom: z ? Number(z) : 1 }; })()`;

app.on('browser-window-created', (_e, win) => { const c = win.webContents; c.on('did-start-loading', () => { if (!page) now('a window is loading'); }); c.on('render-process-gone', (_x, d) => console.log('BAD the page crashed:', d.reason, at)); c.on('unresponsive', () => console.log('BAD the page stopped answering:', at)); win.webContents.once('did-finish-load', () => { if (win.webContents.getURL().split('#')[0].endsWith('mind-gym/index.html')) { page = c; now('loaded'); go(win).catch((err) => { console.log('BAD', err); app.exit(1); }); } }); });

const innerBig = W >= 1360 && H >= 720; const EMPTY = process.env.WHAT === 'empty'; // empty: a Forty nobody has written in yet

const SQUARE = new Set('sudoku killer-sudoku twenty48 reversi connect-four go9 gomoku checkers chess-puzzles rush-hour simon fifteen'.split(' '));
async function go(win) {
  const js = (c) => win.webContents.executeJavaScript(c); let bad = 0; let n = 0;
  win.webContents.on('console-message', (m) => { if (m.level === 'error' && !require('./not-ours.cjs')(m)) { bad++; console.log('BAD page error:', m.message, m.sourceId, m.lineNumber); } });
  await wait(900); now('saving a setting'); await js('api.setSettings({ persistNotice: false })'); now('first screen'); await wait(200);
  const shot = async (name) => { if (OUT) fs.writeFileSync(path.join(OUT, `${name.replace(/[/?=]/g, '-')}.png`), (await win.webContents.capturePage()).toPNG()); };
  // cards slide in when a page turns; on a busy computer that takes longer, and a card on its way isn't cut off
  const still = async () => { for (let i = 0; i < 40 && await js(`[...document.querySelectorAll('.shelf > *')].some((e) => !/^(none|matrix\\(1, 0, 0, 1, 0, 0\\))$/.test(getComputedStyle(e).transform))`); i++) await wait(100); };
  const look = async (name) => { await js(`Promise.race([Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().endTime < 3000).map((a) => a.finished.catch(() => 0))), new Promise((r) => setTimeout(r, 1500))]).then(() => 1)`); /* a page still sliding in is wider than it will be */
    now(name); let m = await js(measure); const all = [...m.out]; const { pages, zoom } = m;
    await shot(name);
    for (let i = 1; i < pages && i < 12; i++) { await js(`document.querySelectorAll('.dots-row button')[${i}]?.click(); 0`); await wait(450); await still(); m = await js(measure); all.push(...m.out.map((x) => `page ${i + 1}: ${x}`)); if (i < 4) await shot(`${name} ${i + 1}`); }
    n++; screens = n; now(`${name} is done`); if (all.length) { bad++; console.log(`BAD ${name}: ${[...new Set(all)].join('; ')}`); }
    if (pages > 1 || zoom < 1) console.log(`   ${name}: ${pages > 1 ? `${pages} pages` : ''}${zoom < 1 ? ` at ${Math.round(zoom * 100)} %` : ''}`);
  };
  if (WHAT === 'games') {
    const ids = await js("import('app://mind-gym/gym/games/registry.js').then((m) => m.ALL.map((g) => g.meta.id))"); const only = process.env.ONLY?.split(',');
    for (const id of ids.filter((x, i) => (only ? only.includes(x) : i % OF === PART - 1))) {
      await js(`location.hash = '#/gym/play/${id}?d=${process.env.LEVEL || 5}&seed=fit1'; 0`); await wait(320); await look(`${id} intro`);
      await js("document.querySelector('.play-stage .btn.primary')?.click(); 0"); await wait(id.startsWith('tatham') ? 900 : 420); await look(id);
      // a square board gets the room: at least a quarter of the window
      const share = await js(`(() => { const root = document.querySelector('.stg-root'); if (!root) return null; let most = 0; for (const e of root.querySelectorAll('*')) { const r = e.getBoundingClientRect(); const k = r.width / r.height; if (k > 0.9 && k < 1.12 && r.height < innerHeight) most = Math.max(most, r.width * r.height); } return Math.round((100 * most) / (innerWidth * innerHeight)); })()`); if (process.env.SHARE) console.log('SHARE', id, share); if (SQUARE.has(id)) { if (share < 25) { bad++; console.log(`BAD ${id}: the board is ${share} % of the window`); } }
      const broken = await js("document.querySelector('.play-stage .g-msg.bad')?.textContent || ''"); if (/^Could not start|is not a function|not defined|undefined|null/.test(broken)) { bad++; console.log(`BAD ${id}: ${broken}`); }
    }
  } else {
    now('adding made-up days'); if (!EMPTY) await js(`(async () => { const l = api.life; const p2 = (x) => String(x).padStart(2, '0'); const day = (n) => { const d = new Date(); d.setHours(12); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }; const t = day(0);
      for (const [title, time, m] of [['Morning walk', '08:00', 30], ['Team call', '11:00', 45], ['Lunch with Sam', '13:00', 60], ['Read two chapters', '20:00', 40]]) await l.addPlan({ title, date: t, time, durationMin: m });
      const hs = []; for (const name of ['Read before bed', 'Stretch', 'No phone at breakfast', 'Walk']) hs.push(await l.addHabit({ name, rule: { freq: 'daily' } }));
      for (let i = 0; i < 40; i++) { await l.metric(day(-i), 'sleep_min', 350 + ((i * 47) % 140)); await l.metric(day(-i), 'mood', 1 + (i % 5)); await l.metric(day(-i), 'water', i % 8); for (const h of hs) if (i % 3) await l.habit(h, day(-i), true); }
      const y = new Date().getFullYear(); for (const title of ['Read 24 books', 'Run 10 km', 'Learn to cook']) await l.saveGoal(y, { title }); const g = (await l.year(y)).goals[0].id; for (let i = 0; i < 4; i++) await l.addStep(g, { title: 'Step ' + i, period: t.slice(0, 7) });
      await api.meds.save({ active: true, name: 'Sample', strength: '10 mg', schedule: { kind: 'daily', times: ['23:58'], amount: '1 tablet', instructions: 'with food', valid_from: t } }); return 1; })()`);
    const more = EMPTY ? {} : await js(require('./more-life.cjs').page); const goal = EMPTY ? null : await js('api.life.year(new Date().getFullYear()).then((y) => y.goals[0].id)');
    if (SHAPE && PART === 1) for (const [name, open] of [['New', `document.querySelector('.bar .new').click()`], ['the themes', `[...document.querySelectorAll('button')].find((b) => /theme|wallpaper|look/i.test(b.getAttribute('aria-label') || b.title)).click()`], ['Search', `[...document.querySelectorAll('button')].find((b) => /^search/i.test(b.getAttribute('aria-label') || b.title)).click()`], ...[0, 1, 2, 3, 4, 5].map((i) => [`Breather ${i}`, `document.querySelector('.rs-btn').click(); window.api.rest.set({ enabled: true, standEnabled: true, zones: [{ label: 'Class', days: [1, 3], start: '03:00', end: '03:30', enabled: true }] }); setTimeout(() => document.querySelectorAll('.rs-tabs button')[${i}].click(), 600)`])]) { await js(`${open}; 0`); await wait(1100); if (!await js("Boolean(document.querySelector('dialog[open]'))")) { bad++; console.log(`BAD ${name} doesn’t open`); } await look(name); await js("document.querySelector('dialog[open]')?.close(); 0"); await wait(350); }
    const P = ['life/today', 'work/jobs', `work/job/${more.job}`, 'work/interviews', 'work/results', 'life/plan?view=todo', 'life/plan?view=lists', 'life/plan?view=week', 'life/plan?view=day', 'life/plan?view=month', 'life/story', 'life/story?p=2', 'life/story?p=12', 'gym/five', 'gym/train/paths', 'gym/train/path/logic', 'gym/stats/milestones', 'gym/stats/skills', 'gym/stats/games', 'gym/chess', 'gym/chess/knight', 'gym/learn/map', 'gym/learn/keywords', 'gym/learn/cards', 'gym/learn/keyword/entropy', 'life/review/month', 'life/focus', 'life/projects', `life/projects/${more.project}`, `life/projects/${more.project}/map`, `life/habit/${more.habit}`, `life/routine/${more.routine}`, 'life/body/water', 'life/body/sleep_min', 'life/body/mood', `life/body/t-${more.tracker}`, `life/habit/${more.number}`, 'life/books', 'life/meds?view=month', 'life/meds?view=doctor', 'life/review', 'life/new-year', 'life/year', `life/year/goal/${goal}`, 'life/notes?view=map', 'life/notes', 'life/meds', 'life/habits', 'life/body', 'life/today?ask=checkin', 'gym/home', 'gym/train', 'gym/train/mix', 'gym/train/marathon', 'gym/train/playlists', 'gym/train/playlist/new', 'gym/train/skill/logic', 'gym/train/checkin', 'gym/games', 'gym/chess', 'gym/chess/rook', 'gym/learn/keywords', 'gym/learn/map', 'gym/learn/watch', 'gym/learn/learned', 'gym/learn/keyword/entropy', 'gym/review', 'gym/review/cards', 'gym/stats',
      ...['look', 'bar', 'life', 'work', 'mind', 'reminders', 'pc', 'online', 'data'].map((x) => `settings/${x}`), 'licenses', 'whats-new', 'welcome'];
    for (const p of P.filter((x) => !EMPTY || (!/undefined|null|settings|licenses|whats-new|welcome/.test(x))).filter((x, i) => (process.env.ONLY ? process.env.ONLY.split(',').some((o) => x.startsWith(o)) : i % OF === PART - 1))) { await js(`window.__bare = ${/^(life|gym)\/(home|today|todo|habits|body|meds|year$|focus|notes|projects$|plan|stats(?!\/milestones))/.test(p) && innerBig}; location.hash = '#/${p}'; 0`); await wait(650); await look(p.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/, 'x'));  for (const x of await js("[...document.querySelectorAll('.stack-dots button:not([aria-current])')].map((b) => b.dataset.show)")) { await js(`document.querySelector('[data-show="${x}"]')?.click(); 0`); await wait(330); await look(`${p} with ${x} in front`); } }
  }
  console.log(`fit: ${W}×${H}, ${n} screens, ${bad} bad`);
  app.exit(bad ? 1 : 0);
}
