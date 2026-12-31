// Settings: nine pages. Each is cards in narrow columns, so a switch sits next to its words. Typing finds a row and lights it.
import { pager } from '../ui/pages.js';
import { motion } from '../ui/motion.js';
import { act, undoToast } from '../ui/forms.js';
import { h, toast, fill, fieldRow } from '../ui/dom.js';
import { state, lifeStart } from '../state.js';
import { playSound, SOUND_NAMES } from '../ui/sounds.js';
import { segmented, choices, iconButton, slider, pill, ring } from '../ui/kit.js';
import { icon } from '../ui/icons.js';
import { themeRow, wallRow, moveRow, lookOf } from '../ui/themes.js';
import { applyQuality, resolve } from '../ui/glass/quality.js';
import { applyLook } from '../ui/look.js';
import { floatGlass } from '../ui/liquid/use.js';
import { lifeOptions } from '../life/options.js';
import { workOptions } from '../work/settings.js';
import { dataSection, ask } from './data.js';
import { sharedSection } from './shared.js';
import { LOOK, BACKDROPS, TYPES, ALWAYS, cleanNav } from '../../shared/look.js';
import { SPACES } from '../../shared/routes.js';
import { MODE_LABELS } from '../../shared/difficulty.js';

const SWATCHES = ['#b6a6ff', '#7db7ff', '#4cc9e0', '#5fd6a0', '#a6d35c', '#ffd166', '#ffa552', '#ff7f6b', '#ff8fb8', '#d18cff', '#0f6f8f', '#2f6b4f', '#8a5a00', '#a63d2f', '#6a4c93', '#5b6472'];
const PAGES = { home: 'Home', today: 'Home', plan: 'Plan', habits: 'Habits', body: 'Body', meds: 'Meds', year: 'Goals', focus: 'Focus', notes: 'Notes', train: 'Train', games: 'Games', chess: 'Chess', learn: 'Learn', review: 'Review', stats: 'Stats', jobs: 'Jobs', interviews: 'Interviews', results: 'Reports' };
const EXTRA = { today: 'Medicine, water, your day, and how it’s going', plan: 'The week, the month and your to-dos', habits: 'Today’s ticks, every habit over time, days since', body: 'How you’ve felt, moving, and what goes with what', year: 'Your word, goals, life wheel and projects. Off unless you want it.', focus: 'One thing, with a timer. Off unless you want it.', notes: 'Notes and the mind map' };
// [id, name, what's in it, icon]
const PAGES9 = [['look', 'Look', 'Theme, wallpaper, glass, colours and type.', 'palette'], ['bar', 'Bar and pages', 'The order of the pages, and which ones you see.', 'panel'], ['life', 'Life', 'Your day, your goals, the check-in and your calendar.', 'home'], ['work', 'Work', 'Your CVs, when a company goes quiet, and lists in and out.', 'jobs'], ['mind', 'Mind', 'Training, reviews, streaks and channels.', 'train'],
  ['reminders', 'Reminders', 'Everything that may call you, from every space.', 'bell'], ['pc', 'This PC', 'Start, window, tray and the small window.', 'window'], ['online', 'Online', 'What Forty may look up, and your keys.', 'globe'], ['data', 'Data and about', 'Backups, your other computers, shortcuts and this version.', 'data']];
const MOVED = { personal: 'look', medicine: 'reminders', checkins: 'reminders', training: 'mind', reviews: 'mind', channels: 'mind', window: 'pc', sources: 'online', keys: 'online', keyboard: 'data', about: 'data' }; // addresses from before, and what search finds
const cap = (t) => t[0].toUpperCase() + t.slice(1);
const card = (title, ...rows) => h('div', { class: 'lg-card opt-card' }, title ? h('h3', {}, title) : null, rows);
const wide = (el) => { el.dataset.wide = 'yes'; return el; };

export async function renderSettings(el, params) {
  const s = state.settings;
  const info = await window.api.info();
  const save = async (partial) => { state.settings = await window.api.setSettings(partial); };

  const toggle = (key, onChange) => h('input', {
    type: 'checkbox', class: 'switch', checked: Boolean(state.settings[key]), role: 'switch',
    onchange: async (e) => { await save({ [key]: e.target.checked }); onChange?.(e.target.checked); },
  });
  const number = (key, min, max, step = 1) => h('input', {
    type: 'number', min, max, step, value: state.settings[key], style: { width: '90px' },
    onchange: (e) => save({ [key]: Number(e.target.value) }),
  });
  const field = fieldRow;

  const glassWhy = h('span', {});
  const showWhy = () => { const q = resolve(); glassWhy.textContent = `Now ${q.level}. ${q.why}`; };
  showWhy();

  const updaterLine = h('span', { class: 'muted small' });
  const restartBtn = h('button', { class: 'btn small primary', type: 'button', hidden: true, onclick: () => window.api.installUpdate().catch((err) => toast(String(err.message).replace(/^.*Error: /, ''), 6000)) }, 'Restart to update');
  const showUpdater = (u) => {
    restartBtn.hidden = u.status !== 'ready';
    updaterLine.textContent = {
      dev: 'Running from source: no updates.',
      idle: 'Checks GitHub Releases every few hours.',
      checking: 'Checking…',
      'up-to-date': 'You have the latest version.',
      downloading: `Downloading ${u.version} (${u.progress} %)…`,
      ready: `Version ${u.version} is downloaded. It installs when you quit, or restart now.`,
      error: `Update check failed: ${u.error}`,
    }[u.status] || '';
  };
  showUpdater(await window.api.updaterState());
  const off = window.api.onUpdater(showUpdater);

  const oops = (err) => card(null, h('p', { class: 'g-msg bad' }, String(err.message).replace(/^.*?Error: /, '')));
  const lifeCards = async () => { try { const [d, key] = await Promise.all([window.api.life.today(), window.api.life.captureKey()]); return lifeOptions(d, key, toggle('morningCheckin'), toggle('dailyHello')); } catch (err) { return { life: [oops(err)], reminders: [] }; } };
  const [life, workBox, online, keys, ai, channels, data] = await Promise.all([lifeCards(), workOptions().catch(oops), onlineSection(save), keysSection(), aiSection(save), channelsSection(save), dataSection(field)]);
  const { reminders, startup } = habitSection(save, field, toggle, number);
  const key = (k, what) => h('div', { class: 'key-row' }, h('span', { class: 'grow' }, what), h('span', { class: 'keys' }, k.split(' ').map((x) => h('kbd', {}, x))));
  const shared = sharedSection(field); const pick = (k, label, options, cols) => (cols ? choices({ label, options, cols, value: state.settings[k], onChange: (v) => save({ [k]: v }) }) : segmented({ label, options, value: state.settings[k], onChange: (v) => save({ [k]: v }) }));
  const picture = s.wallPicture ? h('button', { class: 'btn small', type: 'button', onclick: async () => { try { await window.api.pickWallpaper(); } catch (err) { toast(err.message.replace(/^.*?Error: /, ''), 5000); } } }, 'Another picture of mine') : null;
  const content = {
    look: [livePicture(),
      card('Theme and wallpaper', field('Theme', 'Day and Sand are light, the others dark.', themeRow()), field('Wallpaper', 'Sheets, Dunes and Aurora drift slowly. Still is a picture, and Mine is your own.', h('div', { class: 'wall-pick' }, wallRow(), picture)), field('Movement', 'It rests when Forty is behind another window, on battery, and in games.', moveRow())),
      glassCard(save, field, glassWhy, showWhy, s), ...personalSection(save, field),
      card('Small touches', field('Light that follows the day', 'A little brighter in the morning, warmer in the evening. Your theme and colours stay.', toggle('dayLight')), field('Small sounds', 'A soft tick when something is done, a pour for a glass of water. Never for medicine.', toggle('uiSounds')), info.dev ? field('Glass gallery', 'Every material and component, with a frame counter.', h('a', { class: 'btn small', href: '#/dev/glass' }, 'Open')) : null)],
    bar: barSection(save),
    life: life.life,
    work: [workBox],
    mind: [
      card('Training', field('Daily Mix length', 'Minutes. It adds rounds for your weakest skills until it’s full. The shortest is about 9.', number('sessionMinutes', 3, 60)),
        field('Difficulty', 'Adaptive follows your skill ratings across all 10 levels. The others stay in their band and still adjust inside it.', pick('difficultyMode', 'Difficulty', Object.entries(MODE_LABELS), 5)),
        field('Harder or easier', 'Levels aim for about 75 % success. Harder aims lower, easier aims higher.', pick('difficultyBias', 'Harder or easier', [[-2, 'Much easier'], [-1, 'Easier'], [0, 'Balanced'], [1, 'Harder'], [2, 'Much harder']], 5)),
        field('Thinking timer', 'Seconds before hints and “show solution” unlock in a puzzle.', number('thinkingTimerSec', 0, 300, 5)),
        field('Daily goal', 'Minutes a day. Shown on Home, in the tray and on the taskbar button.', number('dailyGoalMinutes', 1, 240))),
      card('Reviews', field('Target recall', 'How much of what you review you want to remember. Higher means more reviews. 90 % suits most people.', pick('srsRetention', 'Target recall', [[0.8, '80 %'], [0.85, '85 %'], [0.9, '90 %'], [0.95, '95 %']])), field('New cards per day', 'The rest wait for tomorrow.', number('srsNewPerDay', 0, 100))),
      card('Streaks and comfort', field('Show streaks', 'Days trained in a row, on Home, Train and in Stats.', toggle('showStreaks')), field('Rest days per week', 'Days off that don’t break a streak. Rest is part of training.', pick('restDaysPerWeek', 'Rest days per week', [[0, 'None'], [1, 'One'], [2, 'Two'], [3, 'Three']])),
        field('Game sounds', 'Tones in games like Simon.', toggle('gameSounds')), field('Colour-blind mode', 'Stroop switches to a spatial version that never relies on colour.', toggle('colorblind')), field('Species quiz: Costa Rica only', 'Off: species from anywhere in the world.', toggle('speciesCostaRica'))),
      channels],
    reminders: [...life.reminders, ...reminders,
      card('Medicine', field('How the alarm rings', 'Bell first, then the alarm. Each medicine has its own, with a test.', h('a', { class: 'btn small', href: '#/life/meds' }, 'Open Meds')), field('Your phone as a backup', 'A PC can’t ring when it’s off. Your phone can.', h('a', { class: 'btn small', href: '#/life/meds' }, 'Set it up'))),
      card('Work', field('Interviews, thank-yous and quiet companies', 'When Work calls you is set with your applications.', h('a', { class: 'btn small', href: '#/settings/work' }, 'Open Work’s settings')))],
    pc: [startup,
      card('A small window for the desktop', field('Show it', 'A glass of water, your next thing and your next dose, in a corner you choose. Drag it by its name; it remembers its place.', toggle('small')), field('Keep it above other windows', null, toggle('smallTop')), field('Say which medicine is next', 'Off: it only says when, so nobody reads the name over your shoulder.', toggle('smallNames'))),
      card('Full screen', field('Leave one pixel when maximized', 'With an auto-hidden taskbar a maximized window looks like a fullscreen game to other programs, and they hold their messages back. This keeps Forty one pixel short of that.', toggle('safeMaximize')), field('Allow fullscreen (F11)', 'Windows and other programs hold their messages back while you use it. Forty’s own breaks and medicine still come.', toggle('allowFullscreen'), 'warn'))],
    online: [online, keys, ai],
    data: [shared.box, data,
      card('Keyboard', key('Ctrl K', 'Search this space'), key('Ctrl Shift K', 'Search Life, Work and Mind'), key('Ctrl 1 to 0', 'The pages in the bar, left to right'), key('Ctrl Tab', 'The next space'), key('Ctrl Z', 'Undo on Home and in Plan'), key('Ctrl Enter', 'Sort or add what you wrote'), h('p', { class: 'small muted' }, 'In the week: Tab to a plan, arrows move it, Shift and arrows change its length, Space ticks it, Delete removes it. In a game, its own keys are under the board.')),
      card('Start over', field('Count from today', 'Mind’s history, bests and ratings start fresh. The old ones are kept aside on this PC, and you can bring them back.', startOver()),
        field('Put all settings back', 'Everything on these pages goes back to how it came. Your data stays.', h('button', { class: 'btn small', type: 'button', onclick: async () => { if (!await ask('Put all settings back?', 'Theme, bar, reminders and everything else on these pages go back to how they came. Your data stays.', 'Put them back')) return; state.settings = await window.api.resetSettings(); location.reload(); } }, 'Put back'))),
      card('About', field(`${info.name} ${info.version}`, updaterLine, h('div', { class: 'row' }, h('button', { class: 'btn small', type: 'button', onclick: () => window.api.checkForUpdates() }, 'Check now'), restartBtn)), field('Update by itself', 'Downloads in the background and installs when you quit.', toggle('autoUpdate')),
        field('What’s new', null, h('a', { class: 'btn small', href: '#/whats-new' }, 'Open')), field('Attributions and licenses', null, h('a', { class: 'btn small', href: '#/licenses' }, 'Open')))],
  };

  const leave = () => { if (state.cameFrom) location.hash = state.cameFrom; else location.hash = lifeStart(); };
  const asked = MOVED[params?.id] || params?.id; let at = PAGES9.some(([id]) => id === asked) ? asked : 'look';
  /** What a page is set to right now, in two words. */
  const says = { look: () => cap(state.settings.theme), reminders: () => (state.settings.dailyReminder || life.reminders.length ? 'On' : 'Off'), online: () => (state.settings.offlineMode ? 'Offline' : 'On'), pc: () => (state.settings.launchAtLogin ? 'Always on' : ''), data: () => info.version };
  const nav = new Map(PAGES9.map(([id, name, , ic]) => [id, h('a', { href: `#/settings/${id}` }, icon(ic), h('span', { class: 'grow' }, name), h('small', { 'data-says': id }))]));
  const paintSays = () => { for (const [id, f] of Object.entries(says)) nav.get(id).querySelector('small').textContent = f(); };
  const parts = new Map(PAGES9.map(([id, name, about]) => [id, h('section', { class: 'set-part', 'aria-label': name }, h('header', {}, h('h2', {}, name), h('p', { class: 'muted' }, about)), h('div', { class: 'set-flow' }, content[id]))]));
  const flows = new Map([...parts].map(([id, part]) => [id, flow(part.querySelector('.set-flow'))]));
  const none = h('p', { class: 'muted', hidden: true, role: 'status' }, 'Nothing found. Try another word.');
  const find = h('input', { type: 'search', placeholder: 'Search settings', 'aria-label': 'Search settings', oninput: () => show() });
  const rowsOf = (part) => [...part.querySelectorAll('.field, .key-row, h3')];
  function show(by = 0) {
    const q = find.value.trim().toLowerCase(); const hits = new Map();
    for (const [id, part] of parts) { const own = PAGES9.find(([x]) => x === id)[1].toLowerCase().includes(q); const rows = q ? rowsOf(part).filter((r) => r.textContent.toLowerCase().includes(q)) : []; for (const r of part.querySelectorAll('.lit')) r.classList.remove('lit'); rows.forEach((r) => r.classList.add('lit')); if (q && (rows.length || own)) hits.set(id, rows); }
    if (q && hits.size && !hits.get(at)?.length) at = [...hits].find(([, r]) => r.length)?.[0] || [...hits.keys()][0]; // jump to the page that has it
    for (const [id, part] of parts) { part.hidden = id !== at; const a = nav.get(id); a.classList.toggle('faint', Boolean(q && !hits.has(id))); if (id === at) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); if (id !== at) flows.get(id).rest(); }
    none.hidden = !q || hits.size > 0; paintSays(); flows.get(at).wake(hits.get(at)?.[0] || null);
    if (by) motion.run([...parts.get(at).querySelectorAll('.set-flow > :not([hidden])')].slice(0, 12), { translateY: [by * 20, 0], opacity: [0, 1], duration: 220, ease: 'outCubic' });
  }
  const main = h('div', { class: 'set-main' }, none, [...parts.values()]);
  const page = h('div', { class: 'page settings fills' }, h('aside', { class: 'lg-card set-nav' }, h('h1', {}, 'Settings'), find, h('nav', { 'aria-label': 'Settings' }, [...nav.values()])), main);
  page.addEventListener('click', (e) => { // switching stays on this page, so nothing has to load again
    const id = e.target.closest('a')?.getAttribute('href')?.match(/^#\/settings\/([a-z]+)$/)?.[1];
    if (!id || !parts.has(id)) return;
    e.preventDefault(); const order = [...parts.keys()]; const by = Math.sign(order.indexOf(id) - order.indexOf(at)); at = id; find.value = ''; history.replaceState(null, '', `#/settings/${id}`); show(by);
  });
  page.addEventListener('change', () => setTimeout(paintSays, 80)); page.addEventListener('click', () => setTimeout(paintSays, 80));
  const keysDown = (e) => { if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('dialog[open]')) return; if (find.value) { find.value = ''; show(); } else if (!e.target.closest('input, textarea, select') || e.target === find) leave(); };
  document.addEventListener('keydown', keysDown);
  el.append(page);
  show();
  return () => { preview?.destroy(); preview = null; document.removeEventListener('keydown', keysDown); flows.forEach((f) => f.stop()); off(); shared.off(); applyLook(); }; // a preview that wasn't saved is taken back
}

/** Cards in three narrow columns (two or one in a smaller window), each under the shortest. What doesn't fit goes on a second page. */
const spanOf = (c, n) => (n > 1 && c.dataset.wide && (n > 2 || c.dataset.wide !== 'big') ? 2 : 1); // 'big': wide only when there are three columns
function flow(box) {
  const me = {}; let on = false; let at = 0; let count = 1; let busy = 0; let toward = null;
  const cards = () => [...box.querySelectorAll('.lg-card, .set-live')].filter((x) => !x.parentElement.closest('.lg-card'));
  function lay() {
    busy = 0; if (!on || !box.isConnected || !box.clientWidth) return;
    const W = box.clientWidth; const gap = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--gap')) || 14; const n = W >= 1300 ? 3 : W >= 720 ? 2 : 1; const w = (W - gap * (n - 1)) / n; const list = cards();
    for (const c of list) { c.hidden = false; c.style.width = `${spanOf(c, n) > 1 ? w * 2 + gap : w}px`; c.style.maxHeight = ''; }
    const place = (room) => { // room: how tall a page may be
      let pg = 0; let tops = Array(n).fill(0);
      return list.map((c) => { const tall = Math.min(room, c.offsetHeight); const span = spanOf(c, n);
        const best = () => { let k = 0; for (let i = 0; i + span <= n; i++) if (Math.max(...tops.slice(i, i + span)) < Math.max(...tops.slice(k, k + span)) - 1) k = i; return [k, Math.max(...tops.slice(k, k + span))]; };
        let [k, top] = best(); if (top > 0 && top + tall > room + 1) { pg += 1; tops = Array(n).fill(0); [k, top] = best(); }
        for (let i = k; i < k + span; i++) tops[i] = top + tall + gap; return { c, pg, left: k * (w + gap), top, tall }; }); };
    let spots = place(box.clientHeight); count = Math.max(...spots.map((x) => x.pg)) + 1; if (count > 1) { spots = place(box.clientHeight - 40); count = Math.max(...spots.map((x) => x.pg)) + 1; }
    const hit = toward && spots.find((x) => x.c.contains(toward)); if (hit) at = hit.pg; toward = null; at = Math.min(at, count - 1);
    for (const { c, pg, left, top, tall } of spots) { Object.assign(c.style, { left: `${left}px`, top: `${top}px`, maxHeight: `${tall}px` }); c.classList.toggle('scroll-in', c.scrollHeight > tall + 2); c.hidden = pg !== at; }
    pager.set(me, { count, at, go: (to) => { const by = Math.sign(to - at); at = to; lay(); motion.run(cards().filter((c) => !c.hidden), { translateX: [by * 40, 0], opacity: [0, 1], duration: 240, ease: 'outCubic' }); } });
    sizes.disconnect(); sizes.observe(box); for (const c of list) for (const x of c.children) sizes.observe(x);
  }
  const later = () => { busy ||= requestAnimationFrame(lay); }; const sizes = new ResizeObserver(later); const news = new MutationObserver(later); news.observe(box, { childList: true, subtree: true });
  return { wake(el = null) { if (!on) at = 0; on = true; toward = el; lay(); }, rest() { on = false; pager.clear(me); }, stop() { on = false; cancelAnimationFrame(busy); sizes.disconnect(); news.disconnect(); pager.clear(me); } };
}

/** Mind counts from today; what was before is kept aside and can come back, whenever. */
function startOver() {
  const box = h('div', { class: 'row' });
  const back = act(async () => { const n = await window.api.bringStatsBack(); await draw(); toast(n ? 'Everything from before is back, together with what came since.' : 'There was nothing to bring back.', 4000); });
  async function draw() {
    const kept = await window.api.statsAside();
    fill(box, kept ? h('button', { class: 'btn small', type: 'button', title: `Kept since ${new Date(kept).toLocaleDateString('en', { day: 'numeric', month: 'long', year: 'numeric' })}`, onclick: back }, 'Bring back the old') : null,
      h('button', { class: 'btn small', type: 'button', onclick: act(async () => { if (!await ask('Count from today?', 'Stats, bests and ratings in Mind start at zero. What was there is kept aside: “Bring back the old” puts it together again.', 'Count from today')) return; await window.api.resetStats(); await draw(); undoToast('Mind counts from today.', back); }) }, 'Count from today'));
  }
  draw().catch(() => {}); return box;
}

/** A small Forty that follows every change: it's drawn with the same colours, corners and letters as the real one. */
function livePicture() {
  const drop = h('div', { class: 'glass-drop' }, 'Glass'); preview = floatGlass(drop); // the kit draws it as soon as it has a size
  const mini = (space, name, ...body) => h('div', { class: 'lp-card', 'data-space': space }, h('b', {}, name), body);
  const stage = h('div', { class: 'set-live', role: 'img', 'aria-label': 'A small picture of Forty with your look. Move the piece of glass over it.' },
    h('div', { class: 'lp-bar', 'aria-hidden': 'true' }, ['home', 'plan', 'habits', 'body', 'meds'].map((x, i) => h('i', { class: i ? '' : 'on' }, icon(x), i ? null : 'Home'))),
    h('div', { class: 'lp-cards', 'aria-hidden': 'true' },
      mini('life', 'Life', h('div', { class: 'lp-ring' }, ring(0.72, '', h('span', { class: 'figure' }, '5/7'))), h('div', { class: 'lp-pill' }, 'Done')),
      mini('work', 'Work', h('div', { class: 'lp-bars' }, [40, 65, 50, 90, 72].map((n) => h('i', { style: { height: `${n}%` } }))), h('div', { class: 'lp-pill' }, 'Next step')),
      mini('gym', 'Mind', h('div', { class: 'lp-lines' }, [90, 70, 80, 45].map((n) => h('i', { style: { width: `${n}%` } }))), h('div', { class: 'lp-pill' }, 'Play'))), drop);
  stage.dataset.wide = 'big';
  stage.addEventListener('pointermove', (e) => { const r = stage.getBoundingClientRect(); const x = e.clientX - r.left - drop.offsetWidth / 2; const y = e.clientY - r.top - drop.offsetHeight / 2; drop.style.left = `${Math.min(r.width - drop.offsetWidth - 6, Math.max(6, x))}px`; drop.style.top = `${Math.min(r.height - drop.offsetHeight - 6, Math.max(6, y))}px`; });
  return stage;
}

/** The piece of glass in the live picture, while Settings is open. */
let preview = null;
function glassCard(save, field, why, showWhy, s) {
  const say = h('span', { class: 'figure' }, `${s.look.clarity}`);
  const clear = slider({ label: 'Clear glass', min: 0, max: 100, step: 5, value: s.look.clarity, onInput: (v) => { say.textContent = String(v); applyLook({ ...state.settings.look, clarity: v }); } });
  clear.addEventListener('change', () => save({ look: { clarity: Number(clear.value) } }));
  return card('Glass', field('Clear glass', 'Left is milky, right is as clear as it can be while text stays readable. The bar above changes as you move it.', h('div', { class: 'row' }, clear, say)),
    field('Quality', why, segmented({ label: 'Glass', options: [['auto', 'Auto'], ['full', 'Full'], ['balanced', 'Balanced'], ['off', 'Off']], value: s.glass, onChange: async (v) => { await save({ glass: v }); applyQuality(); showWhy(); } })));
}

/** Colours, type and shape, and the looks you saved: three cards that follow each other. */
function personalSection(save, field) {
  const colours = card(null); const type = card(null); const saved = card(null); let of = 'accentLife';
  const draw = () => {
    const l = state.settings.look; const held = document.activeElement?.closest('.opt-card') ? document.activeElement.getAttribute('aria-label') : null; const set = async (patch) => { await save({ look: patch }); applyLook(); draw(); };
    const range = (k, name, hint, min, max, step = 5, live = true) => { const say = h('span', { class: 'figure' }, `${l[k]}%`); const i = slider({ label: name, min, max, step, value: l[k], onInput: (v) => { say.textContent = `${v}%`; if (live) applyLook({ ...state.settings.look, [k]: v }); } }); i.addEventListener('change', () => save({ look: { [k]: Number(i.value) } })); return field(name, hint, h('div', { class: 'row' }, i, say)); };
    const swatches = h('div', { class: 'look-swatches', role: 'group', 'aria-label': 'Colour' }, SWATCHES.map((c) => h('button', { class: 'swatch', type: 'button', 'aria-label': `Colour ${c}`, 'aria-pressed': String(l[of] === c), style: { background: c }, onclick: () => set({ [of]: c }) })));
    fill(colours, h('h3', {}, 'Colours'), field('A colour for each space', 'Any colour works: Forty shifts it until text on it is readable.', segmented({ label: 'Colour of', options: [['accentLife', 'Life'], ['accentWork', 'Work'], ['accentGym', 'Mind']], value: of, onChange: (v) => { of = v; draw(); } })), swatches,
      h('div', { class: 'row' }, h('button', { class: 'chip', type: 'button', 'aria-pressed': String(!l[of]), onclick: () => set({ [of]: '' }) }, 'The theme’s own'), h('label', { class: 'row small' }, 'Any other', h('input', { type: 'color', value: l[of] || '#b6a6ff', 'aria-label': 'Any other colour', onchange: (e) => set({ [of]: e.target.value }) }))),
      field('Background', 'Forty is the wallpaper. One colour is a wash of the accent. Plain is quiet.', segmented({ label: 'Background', options: BACKDROPS, value: l.backdrop, onChange: (v) => set({ backdrop: v }) })));
    fill(type, h('h3', {}, 'Type and shape'), h('div', { class: 'type-picks', role: 'radiogroup', 'aria-label': 'Type' }, TYPES.map(([id, n]) => h('button', { type: 'button', role: 'radio', class: `btn type-${id}`, title: id === 'system' ? 'Windows’ own letters' : null, 'aria-checked': String(l.type === id), onclick: () => set({ type: id }) }, `${n} Aa 12`))),
      range('size', 'Size of everything', 'Text and controls together. It changes when you let go.', 85, 125, 5, false), range('radius', 'Round corners', null, 20, 160), range('space', 'Space between cards', null, 60, 160));
    const name = h('input', { type: 'text', placeholder: 'Name this setup', 'aria-label': 'Name this setup', maxlength: 40 }); const { setups } = state.settings;
    fill(saved, h('h3', {}, 'Saved looks'), h('p', { class: 'small muted' }, 'Theme, colours, bar and where your cards are, under one name. Home’s cards aren’t part of it.'),
      setups.length ? h('div', { class: 'setups' }, setups.map((x, i) => h('div', { class: 'setup', 'data-theme': x.theme }, h('i', { style: { background: lookOf(x.theme) } }, x.look.accentLife ? h('u', { style: { background: x.look.accentLife } }) : null), h('b', {}, x.name), h('div', { class: 'row' }, pill('Use it', async () => { const { name: _n, ...all } = x; await save(all); applyLook(); draw(); toast(`Now using “${x.name}”.`); }), iconButton('close', `Delete “${x.name}”`, async () => { const was = state.settings.setups; await save({ setups: setups.filter((_, j) => j !== i) }); draw(); undoToast(`“${x.name}” is gone.`, async () => { await save({ setups: was }); draw(); }); }, { class: 'icon-btn mini' }))))) : null,
      h('form', { class: 'quick', onsubmit: async (e) => { e.preventDefault(); const n = name.value.trim(); if (!n) { name.focus(); return; } if (setups.length >= 12) { toast('Twelve is the limit. Delete one first.'); return; } const { theme, look, nav, boards } = state.settings; await save({ setups: [...setups.filter((x) => x.name !== n), { name: n, theme, look, nav, boards }] }); draw(); toast(`Saved as “${n}”.`); } }, name, h('button', { class: 'btn small', type: 'submit' }, 'Save this one')),
      field('Back to how it came', 'Colours, type, corners, spacing and glass. Your cards stay where they are.', pill('Reset the look', async () => { const was = { ...state.settings.look }; await set({ ...LOOK }); undoToast('The look is as it came.', () => set(was)); })));
    if (held) [...colours.querySelectorAll('[aria-label]'), ...type.querySelectorAll('[aria-label]'), ...saved.querySelectorAll('[aria-label]')].find((x) => x.getAttribute('aria-label') === held)?.focus({ preventScroll: true });
  };
  draw();
  return [colours, type, saved];
}

/** One card per space: drag a page by its handle, or use the arrows. The bar at the top changes with it. */
function barSection(save) {
  const cards = SPACES.map(() => card(null));
  const draw = () => {
    const nav = cleanNav(state.settings.nav); const at = document.activeElement?.closest('.bar-card') ? document.activeElement.getAttribute('aria-label') : null;
    const put = async (space, list) => { await save({ nav: { ...nav, [space]: list } }); draw(); };
    SPACES.forEach(([space, title], c) => { cards[c].classList.add('bar-card');
      const rows = nav[space].map((n, i) => {
        const to = (j) => { const l = [...nav[space]]; const [x] = l.splice(i, 1); l.splice(j, 0, x); return put(space, l); }; const name = PAGES[n.id];
        const grip = h('span', { class: 'bar-grip', title: 'Drag to move', 'aria-hidden': 'true', onpointerdown: (e) => dragRow(e, rows, i, to) }, icon('grip'));
        return h('div', { class: `field bar-row ${n.off ? 'rest' : ''}` }, h('div', { class: 'row' }, grip, icon(n.id), h('div', {}, name, EXTRA[n.id] && space === 'life' ? h('div', { class: 'hint' }, EXTRA[n.id]) : null)), h('div', { class: 'row' }, iconButton('left', `Move ${name} earlier`, () => to(i - 1), { class: 'icon-btn mini up', disabled: i === 0 }), iconButton('right', `Move ${name} later`, () => to(i + 1), { class: 'icon-btn mini up', disabled: i === nav[space].length - 1 }),
          ALWAYS.includes(n.id) ? h('span', { class: 'label' }, 'Always there') : h('input', { type: 'checkbox', class: 'switch', role: 'switch', 'aria-label': `Show ${name}`, checked: !n.off, onchange: (e) => put(space, nav[space].map((x) => (x.id === n.id ? { ...x, off: !e.target.checked } : x))) })));
      });
      const off = (state.settings.spacesOff || []).includes(space); cards[c].classList.toggle('space-off', off);
      fill(cards[c], h('div', { class: 'row bar-title' }, h('h3', { class: 'grow' }, title), space === 'life' ? h('span', { class: 'label' }, 'Always there') : h('input', { type: 'checkbox', class: 'switch', role: 'switch', 'aria-label': `Use ${title}`, checked: !off, onchange: async (e) => { const gone = new Set(state.settings.spacesOff || []); if (e.target.checked) gone.delete(space); else gone.add(space); await save({ spacesOff: [...gone] }); draw(); } })), off ? h('p', { class: 'small muted' }, 'Left out of the bar. Everything in it is kept, and it’s back with this switch.') : null, rows, c ? null : h('p', { class: 'small muted' }, 'Switching a page off deletes nothing. Search (Ctrl K) still opens it.')); });
    if (at) cards.flatMap((x) => [...x.querySelectorAll('[aria-label]')]).find((x) => x.getAttribute('aria-label') === at)?.focus({ preventScroll: true });
  };
  draw();
  return cards;
}
function dragRow(e, rows, i, drop) {
  e.preventDefault(); const y0 = e.clientY; const row = rows[i]; const tall = row.offsetHeight; let to = i; row.classList.add('lifted');
  const move = (ev) => { const by = ev.clientY - y0; to = Math.max(0, Math.min(rows.length - 1, i + Math.round(by / tall))); row.style.translate = `0 ${by}px`; rows.forEach((r, k) => { if (r !== row) r.style.translate = k > i && k <= to ? `0 ${-tall}px` : k < i && k >= to ? `0 ${tall}px` : ''; }); };
  const end = (keep) => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('keydown', esc, true); row.classList.remove('lifted'); rows.forEach((r) => { r.style.translate = ''; }); if (keep && to !== i) drop(to); };
  const up = () => end(true); const esc = (ev) => { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); end(false); } }; addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('keydown', esc, true);
}

async function onlineSection(save) {
  const box = wide(card(null)); box.classList.add('sources');
  const fmtBytes = (b) => (b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.round(b / 1024)} KB`);
  async function draw() {
    const [{ offline, providers }, size] = await Promise.all([window.api.providers(), window.api.cacheSize()]);
    const s = state.settings;
    const offlineToggle = h('input', {
      type: 'checkbox', class: 'switch', role: 'switch', checked: offline,
      onchange: async (e) => { await save({ offlineMode: e.target.checked }); draw(); },
    });
    const rows = providers.map((p) => {
      const status = p.id === 'youtubeapi' && s.providers[p.id] !== false && !p.enabled ? 'Needs your API key (add it under Keys)' : !p.enabled ? 'Off' : p.lockedFor ? 'Resting (asked us to slow down)' : p.lastError ? `Last try failed: ${p.lastError}` : p.requests ? 'Working' : 'Ready';
      const toggle = h('input', {
        type: 'checkbox', class: 'switch', role: 'switch', checked: s.providers[p.id] !== false, disabled: offline || null,
        onchange: async (e) => { await save({ providers: { [p.id]: e.target.checked } }); draw(); },
      });
      return fieldRow(p.name, `${p.license} · ${status}`, toggle);
    });
    fill(box, h('h3', {}, 'What Forty may look up'),
      fieldRow('Offline mode', 'Never go online. Everything still works from the keyword bank and anything already cached.', offlineToggle),
      ...rows,
      h('div', { class: 'field' },
        h('div', {}, h('div', {}, 'Cache'), h('div', { class: 'hint' }, `${fmtBytes(size)} of saved summaries, facts and images (kept for offline use).`)),
        h('div', {}, h('button', { class: 'btn small', type: 'button', onclick: async () => { await window.api.clearCache(); toast('Cache cleared.'); draw(); } }, 'Clear cache'))));
  }
  await draw();
  return box;
}

/** Keys are encrypted by the system (Windows DPAPI) and never shown again, only "set" / "not set". */
async function keysSection() {
  const box = card(null);
  const help = {
    youtube: ['Lets the Watch step search all of YouTube for a keyword (100 searches a day are free; Forty uses at most 20). Without it, suggestions come from your channels and the Internet Archive.', 'https://developers.google.com/youtube/v3/getting-started'],
    nasa: ['Only needed if the shared demo key runs out (50 requests a day per computer) in the space quiz.', 'https://api.nasa.gov/'],
    anthropic: ['For the optional Claude features below. Billed to your own Anthropic account, pay per use.', 'https://platform.claude.com/'],
  };
  async function draw() {
    const st = await window.api.secretsStatus();
    if (!st.available) {
      fill(box, h('h3', {}, 'Keys (optional)'), h('p', { class: 'muted' }, 'This system can’t encrypt secrets, so API keys can’t be stored. Everything else works without them.'));
      return;
    }
    fill(box, h('h3', {}, 'Keys (optional)'), Object.entries(st.keys).map(([name, k]) => {
      const input = h('input', { type: 'password', placeholder: k.set ? '•••••••• (set)' : 'Paste your key', autocomplete: 'off', spellcheck: 'false', 'aria-label': k.label, style: { width: '220px' } });
      const saveKey = async (value) => {
        try {
          await window.api.setSecret(name, value);
          toast(value ? 'Key saved (encrypted).' : 'Key removed.');
          draw();
          window.dispatchEvent(new Event('mg:keys-changed'));
        } catch (err) {
          toast(String(err.message || err).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''));
        }
      };
      return h('div', { class: 'field' },
        h('div', {}, h('div', {}, k.label), h('div', { class: 'hint' }, help[name][0], ' ', h('a', { href: '#', onclick: (e) => { e.preventDefault(); window.api.openExternal(help[name][1]); } }, 'How to get one'))),
        h('div', { class: 'row' }, input,
          h('button', { class: 'btn small', type: 'button', onclick: () => input.value.trim() && saveKey(input.value.trim()) }, 'Save'),
          k.set ? h('button', { class: 'btn small ghost', type: 'button', onclick: () => saveKey('') }, 'Remove') : ''));
    }));
  }
  await draw();
  return box;
}

/** Curated channels on/off, plus your own (by channel ID). */
async function channelsSection(save) {
  const box = wide(card(null)); box.classList.add('chan-card');
  const domains = await window.api.keywordDomains();
  async function draw() {
    const { curated } = await window.api.channels();
    const ch = state.settings.channels;
    const off = new Set(ch.disabled);
    const setChannels = async (next) => { await save({ channels: next }); draw(); };
    const rows = curated.map((c) => h('label', { class: 'check chan' },
      h('input', { type: 'checkbox', checked: !off.has(c.id), onchange: (e) => setChannels({ ...ch, disabled: e.target.checked ? ch.disabled.filter((x) => x !== c.id) : [...ch.disabled, c.id] }) }),
      ' ', c.name));
    const idInput = h('input', { type: 'text', placeholder: 'Channel ID (starts with UC…)', 'aria-label': 'Channel ID', style: { width: '260px' } });
    const nameInput = h('input', { type: 'text', placeholder: 'Name', 'aria-label': 'Channel name', style: { width: '160px' } });
    const domainSel = h('select', { 'aria-label': 'Topic' }, domains.map((d) => h('option', { value: d.id }, d.label)));
    fill(box,
      h('h3', {}, 'Channels'), h('p', { class: 'muted small' }, 'Videos come from these channels’ public feeds. Untick the ones you don’t want.'),
      h('div', { class: 'chan-grid' }, rows),
      ch.custom.length ? h('div', { style: { marginTop: '12px' } }, h('div', {}, 'Your channels'), ch.custom.map((c) => h('div', { class: 'row' },
        h('span', {}, `${c.name} `, h('span', { class: 'muted small' }, c.id)),
        h('button', { class: 'btn small ghost', type: 'button', onclick: () => setChannels({ ...ch, custom: ch.custom.filter((x) => x.id !== c.id) }) }, 'Remove')))) : '',
      h('div', { class: 'row', style: { marginTop: '12px' } }, idInput, nameInput, domainSel,
        h('button', { class: 'btn small', type: 'button', onclick: () => {
          const id = idInput.value.trim();
          if (!/^UC[A-Za-z0-9_-]{22}$/.test(id)) { toast('A channel ID is 24 characters and starts with UC (find it in the channel’s page source or “About → Share channel”).'); return; }
          if (ch.custom.some((x) => x.id === id) || curated.some((x) => x.id === id)) { toast('Already in the list.'); return; }
          setChannels({ ...ch, custom: [...ch.custom, { id, name: nameInput.value.trim() || id, domains: [domainSel.value] }] });
        } }, 'Add channel')));
  }
  await draw();
  return box;
}

let redrawAi = () => {};
window.addEventListener('mg:keys-changed', () => redrawAi());

async function aiSection(save) {
  const box = card(null);
  async function draw() {
    const st = await window.api.aiStatus();
    const toggle = h('input', {
      type: 'checkbox', class: 'switch', role: 'switch', checked: st.turnedOn, 'aria-label': 'Claude features',
      onchange: async (e) => { await save({ aiEnabled: e.target.checked }); draw(); },
    });
    const line = !st.turnedOn ? 'Off. Everything in Forty works without it.'
      : !st.keySet ? 'On, but no key yet: add your Anthropic API key above.'
        : !st.enabled ? 'On, but offline mode is on.'
          : `Ready · ${st.requestsToday} of ${st.dailyLimit} requests today${st.lastError ? ` · last error: ${st.lastError}` : ''}`;
    fill(box, h('h3', {}, 'Claude (optional)'),
      h('div', { class: 'field' },
        h('div', {}, h('div', {}, 'Use Claude'), h('div', { class: 'hint' }, line)),
        h('div', {}, toggle)),
      h('ul', { class: 'muted small', style: { margin: '6px 0 0', paddingLeft: '18px' } },
        h('li', {}, 'Explain it back: Claude grades your explanation for understanding, not just matching words.'),
        h('li', {}, 'Socratic mode: talk a topic through with a tutor that only asks questions and never gives the answer.'),
        h('li', {}, 'Riddles and extra quiz questions written for any keyword, based on its Wikipedia summary.')),
      h('p', { class: 'muted small', style: { marginTop: '8px' } },
        'Privacy: only when you use one of these, Forty sends the topic, its Wikipedia summary and what you wrote for that exercise to Anthropic (api.anthropic.com), with your key. Nothing else from your data, and nothing in the background. Anthropic\'s ',
        h('a', { href: '#', onclick: (e) => { e.preventDefault(); window.api.openExternal('https://www.anthropic.com/legal/privacy'); } }, 'privacy policy'),
        ' applies to what you send. Claude can make mistakes; its questions are marked.'));
  }
  await draw();
  redrawAi = () => box.isConnected && draw();
  return box;
}

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const CLOSE = 'Reminders and the medicine alarm only work while Forty is running. The taskbar keeps its button, the tray only the icon. “Quit” means nothing rings.';
const TRAY = 'Right-click it for a check-in, the Daily Mix or reviews. Windows 11 may tuck new tray icons behind the ^ arrow: drag it onto the taskbar to keep it visible.';
const START = 'Starts minimized on the taskbar (or hidden in the tray), so reminders work from the moment you log in. To pin it, right-click Forty on the taskbar and choose “Pin to taskbar” (Windows only lets you do that yourself).';

/** Two cards that change together: when to remind you, and how Forty stays running. */
function habitSection(save, field, toggle, number) {
  const reminders = card(null); const strict = card(null); const startup = card(null);
  const draw = () => {
    const s = state.settings;
    const set = async (partial) => { await save(partial); draw(); };
    const allOn = s.dailyReminder && s.trayIcon && s.launchAtLogin;
    const master = h('input', {
      type: 'checkbox', class: 'switch', role: 'switch', checked: allOn, 'aria-label': 'Always on',
      onchange: (e) => set({ dailyReminder: e.target.checked, trayIcon: e.target.checked, launchAtLogin: e.target.checked }),
    });

    // reminder times
    const timeInput = h('input', { type: 'time', value: '12:00', 'aria-label': 'New reminder time' });
    const times = h('div', { class: 'time-list' },
      s.reminderTimes.map((t) => h('span', { class: 'chip' }, t,
        h('button', { class: 'btn small ghost', type: 'button', 'aria-label': `Remove ${t}`, onclick: () => set({ reminderTimes: s.reminderTimes.filter((x) => x !== t) }) }, '×'))),
      s.reminderTimes.length < 6 ? h('span', { class: 'row' }, timeInput,
        h('button', { class: 'btn small', type: 'button', onclick: () => timeInput.value && set({ reminderTimes: [...s.reminderTimes, timeInput.value] }) }, 'Add')) : null);
    const days = choices({ label: 'Days', many: true, cols: 7, cls: 'small', value: new Set(s.reminderDays), options: DAY_LABELS.map((label, d) => [d, label]), onChange: (on) => set({ reminderDays: [...on] }) });

const sound = choices({ label: 'Reminder sound', cols: 5, value: s.reminderSound, options: SOUND_NAMES.map((n) => [n, n === 'none' ? 'None' : cap(n)]), onChange: (v) => { set({ reminderSound: v }); playSound(v, s.reminderVolume); } });
    const volume = slider({ label: 'Volume', min: 0, max: 1, step: 0.05, value: s.reminderVolume });
    volume.addEventListener('change', () => { set({ reminderVolume: Number(volume.value) }); playSound(s.reminderSound, Number(volume.value)); });
    const closing = choices({ label: 'When you close the window', cols: 3, value: s.closeAction, options: [['minimize', 'To the taskbar'], ['tray', 'Into the tray'], ['quit', 'Quit']], onChange: (v) => set({ closeAction: v }) });
    const timeField = (key, label) => h('input', { type: 'time', value: s[key], 'aria-label': label, onchange: (e) => set({ [key]: e.target.value }) });

    fill(startup, h('h3', {}, 'Start and window'),
      field('Always on', 'One switch for reminders, the tray icon and start with Windows. Forty then stays running all day and reminds you at your times. On by default.', master),
      field('When you close the window', CLOSE, closing),
      field('Tray icon', TRAY, toggle('trayIcon', draw)),
      field('Open Forty on', 'The page you see first.', segmented({ label: 'Open Forty on', options: [['today', 'Home'], ['last', 'Where I left off']], value: state.settings.openOn, onChange: (v) => save({ openOn: v }) })),
      field('Start with Windows', START, toggle('launchAtLogin', draw)),
      field('Progress on the taskbar button', 'Fills toward today’s goal; turns yellow with an orange dot when a check-in is waiting.', toggle('taskbarProgress')));
    const on = s.dailyReminder;
    fill(reminders, h('h3', {}, 'Mind'),
      field('Remind me to train', 'At each time below. Training you already did since the last one counts, so it only asks when you haven’t.', toggle('dailyReminder', draw)),
      on ? [field('Times', 'Up to 6 a day.', times), field('Days', null, days), field('Check-in length', 'Minutes of training that complete it.', number('checkinMinutes', 1, 60))] : null);
    fill(strict, h('h3', {}, 'Sound and quiet hours'),
      field('Sound', 'Played by Forty itself, so you know it from other notifications.', sound), field('Volume', null, h('div', { class: 'row' }, volume, h('button', { class: 'btn small', type: 'button', onclick: () => window.api.testReminder() }, 'Test'))),
      field('Quiet hours', 'No reminders to train in this window. Clear both to turn them off. Medicine always rings.', h('div', { class: 'row' }, timeField('quietStart', 'Quiet from'), h('span', { class: 'muted' }, 'to'), timeField('quietEnd', 'Quiet until'))),
      on ? field('Insist', 'Brings Forty to the front and asks again until the training is done. It can interrupt whatever you’re doing, a break too.', toggle('checkinMandatory', draw), 'warn') : null,
      on && s.checkinMandatory ? [field('Ask again every', 'Minutes, while one is waiting.', number('snoozeMinutes', 2, 60)), field('Snoozes each time', null, number('maxSnoozes', 0, 10))] : null);
  };
  draw();
  return { reminders: [reminders, strict], startup };
}
