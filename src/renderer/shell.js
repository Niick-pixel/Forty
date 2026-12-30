// The window around the spaces: the Life | Work | Mind switch, navigation, search and routing.
import { h, clear, fill, toast } from './ui/dom.js';
import { state, lifeStart, continueAt } from './state.js';
import { canonical, spaceOf, isTraining, resumePath, HOME, SPACES } from '../shared/routes.js';
import { startQuality, applyQuality } from './ui/glass/quality.js';
import { iconButton, sheet } from './ui/kit.js';
import { icon, pageIcon, logo } from './ui/icons.js';
import { motion } from './ui/motion.js';
import { playSound } from './ui/sounds.js';
import { life } from './life/index.js';
import * as gym from './gym/index.js';
import * as work from './work/index.js';
import { renderSettings } from './views/settings.js';
import { renderLicenses } from './views/misc.js';
import { tellIssues } from './views/data.js';
import { renderWhatsNew } from './views/whats-new.js';
import { renderWelcome } from './views/welcome.js';
import { showNotice } from './ui/notice.js';
import { startWall, applyWall } from './ui/wall/wall.js';
import { openThemes, changeTheme } from './ui/themes.js';
import { applyDayLight } from './ui/day-light.js';
import { applyLook } from './ui/look.js';
import { glassTabs, floatGlass, startGlass, setTone } from './ui/liquid/use.js';
import { openAdd } from './life/add.js';
import { nowPanel } from './life/now.js';
import { fit, pager, startPager } from './ui/pages.js';
import { clearBars } from './ui/board.js';
import { openCheckin } from './life/checkin.js';
import { hello } from './ui/hello.js';
import { keyOf } from '../shared/recurrence.js';
import { cleanNav } from '../shared/look.js';

const view = document.getElementById('view');
const root = document.documentElement;
const spaces = {}; // life, work, gym → { nav, routes, search }
let routes = [
  [/^\/settings(?:\/([a-z]+))?$/, 'settings', renderSettings],
  [/^\/licenses$/, 'settings', renderLicenses],
  [/^\/whats-new$/, 'settings', renderWhatsNew],
  [/^\/welcome$/, 'settings', renderWelcome],
];

let space = 'life';
let page = ''; // the path on screen
let cleanup = null;
let unfit = null; // stops what keeps the page inside the window
let renderId = 0;

// Each space reopens where you left it. Losing this only costs a click, so it isn't in settings.
const last = {
  get: (s) => { try { return localStorage.getItem(`last.${s}`) || start(s); } catch { return start(s); } },
  set: (s, path) => { try { localStorage.setItem('last.space', s); localStorage.setItem(`last.${s}`, resumePath(path)); } catch { /* fine */ } },
};
const inBar = (s, id) => state.settings.nav[s].some((n) => n.id === id && !n.off);
/** Where a space starts. */
const start = (s) => (s === 'life' ? lifeStart() : HOME[s]);
/** The page Forty opens with (Settings, Window). */
const opensOn = () => { if (state.settings.openOn !== 'last') return lifeStart(); let s = 'life'; try { s = localStorage.getItem('last.space'); if (!HOME[s]) s = 'life'; } catch { /* Life */ } return last.get(s); };
const go = (path) => { location.hash = `#${path}`; };

// ---- the bar
const brand = h('a', { class: 'brand', href: '#/life/today', title: 'Home' }, logo(), h('span', {}, 'Forty'));
const sw = glassTabs({ label: 'Space', cls: 'space-switch', onPick: (s) => { if (s !== space || page.startsWith('/settings')) go(last.get(s)); } });
const dock = glassTabs({ label: 'Pages', cls: 'dock', onMove: moveTab, onPick: (id) => (id === 'more' ? openMore() : go(spaces[space].nav.find((p) => p.id === id).href.slice(1))) });
const themeBtn = iconButton('palette', 'Theme and wallpaper', () => openThemes(themeBtn));
const settingsBtn = iconButton('settings', 'Settings', () => go('/settings'));

// Life: anything on your mind, in one line. Work: an application. Mind: today's training.
const NEW = { life: ['plus', 'New', 'New: add something'], work: ['plus', 'New', 'New: add a job'], gym: ['play', 'Train', 'Train: start today’s training'] };
const newBtn = h('button', { class: 'btn primary small new', type: 'button', onclick: () => (space === 'gym' ? go('/gym/train/mix?go=1') : space === 'work' ? work.add() : openAdd()) }, icon('plus'), h('span', {}, 'New'));

/** A tab dragged to another place in the bar. Pages that are off keep theirs. */
async function moveTab(id, before) {
  const nav = cleanNav(state.settings.nav); const list = nav[space].filter((n) => n.id !== id); const i = before ? list.findIndex((n) => n.id === before) : list.findLastIndex((n) => !n.off) + 1;
  list.splice(i < 0 ? list.length : i, 0, nav[space].find((n) => n.id === id)); state.settings = await window.api.setSettings({ nav: { ...nav, [space]: list } }); fillDock(); dock.set(lit(nowAt));
}

function fillDock() {
  const order = state.settings.nav[space].filter((n) => !n.off).map((n) => spaces[space].nav.find((p) => p.id === n.id)).filter(Boolean);
  const items = order.map((n) => ({ value: n.id, label: n.label, title: n.label, icon: pageIcon(n.id) }));
  if (more().length) items.push({ value: 'more', label: 'More', title: `More: ${more().map((n) => n.label).join(', ')}`, icon: icon('more') });
  dock.fill(items);
}
/** Mind's and Work's pages that aren't in the bar. In Life a page you switched off is off: Settings and Search know where it is. */
const more = () => (space === 'life' ? [] : state.settings.nav[space].filter((n) => n.off).map((n) => spaces[space].nav.find((p) => p.id === n.id)).filter(Boolean));
/** Which part of the bar a page lights up. */
const lit = (id) => (!id || id === 'settings' || inBar(space, id) ? id : more().some((n) => n.id === id) ? 'more' : id);

const ABOUT = { home: 'Your training at a glance', chess: 'Play and learn', games: 'All of them', learn: 'Keywords, the map and videos', review: 'Cards that come back', stats: 'Your progress', interviews: 'What’s coming up, and how it went', results: 'Who answers, who says no, what works' };
let nowAt = ''; // the nav id of the page on screen
async function openMore() {
  const href = await sheet((close) => {
    const link = (n, i) => h('button', { type: 'button', autofocus: i === 0, 'aria-current': n.id === nowAt ? 'page' : null, onclick: () => close(n.href) }, pageIcon(n.id), h('span', {}, h('b', {}, n.label), h('span', { class: 'small muted' }, ABOUT[n.id] || '')));
    const box = h('div', { class: 'menu' }, more().map(link), h('button', { type: 'button', class: 'quiet', onclick: () => close('#/settings/bar') }, icon('settings'), h('span', {}, 'Choose what’s in the bar')));
    box.addEventListener('keydown', (e) => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const all = [...box.children]; all[(all.indexOf(document.activeElement) + d + all.length) % all.length].focus(); });
    return box;
  }, { cls: 'more-sheet', label: 'More pages' });
  if (href && location.hash !== href) location.hash = href; else dock.set(lit(nowAt));
}

function buildBar() {
  const tools = h('div', { class: 'tools' }, iconButton('search', 'Search (Ctrl+K)', () => openSearch()));
  const bar = document.querySelector('.bar');
  sw.fill(SPACES.map(([value, label]) => ({ value, label })));
  bar.append(brand, h('span', { class: 'bar-left' }, sw.el), dock.el, h('span', { class: 'bar-right' }, newBtn, tools));
  bar.addEventListener('dblclick', (e) => { if (!e.target.closest('.lg, .lg-switch')) window.api.toggleMaximize(); });
  // at the bottom left, in the room beside the page. In a small window there is no such room: then it's in the bar
  const corner = h('div', { class: 'corner' }); const round = h('div', { class: 'round' }, settingsBtn); const paint = h('div', { class: 'round' }, themeBtn); document.body.append(corner);
  const wide = matchMedia('(min-width: 1660px)'); const place = () => { if (wide.matches) { round.append(settingsBtn); paint.append(themeBtn); corner.append(paint, round); } else { tools.append(themeBtn, settingsBtn); round.remove(); paint.remove(); } };
  place(); wide.addEventListener('change', place);
  floatGlass(tools); floatGlass(round); floatGlass(paint); newBtn.classList.add('lg-tint'); floatGlass(newBtn);
}

function showSpace(s, navId) {
  if (space !== s || !dock.el.childElementCount) {
    document.querySelectorAll('.toast').forEach((t) => t.remove()); // a note from one space never shows in the other
    space = s;
    root.dataset.space = s;
    fillDock();
    sw.set(s);
    fill(newBtn, icon(NEW[s][0]), h('span', {}, NEW[s][1]));
    newBtn.setAttribute('aria-label', NEW[s][2]);
    applyLook();
  }
  nowAt = navId; brand.href = `#${start(s)}`; brand.title = { life: 'Home', work: 'Applications', gym: 'Home' }[s];
  const lights = dock.el.querySelector('[aria-checked="true"]'); dock.set(lit(navId)); const now = dock.el.querySelector('[aria-checked="true"]'); if (now && now !== lights) { const ic = now.querySelector('.icon'); ic?.classList.remove('play'); requestAnimationFrame(() => ic?.classList.add('play')); }
  if (navId === 'settings') settingsBtn.setAttribute('aria-current', 'page'); else settingsBtn.removeAttribute('aria-current');
  tab.show(space === 'life' && navId !== 'settings' && state.settings.welcomed && inBar('life', 'focus'));
}
const tab = nowPanel();

// ---- updates and other notes about the app, in every space
let update = null;
let info = null;
function showNote() {
  if (info) showNotice(state.settings, update, info, Boolean(spaceOf(page)) && !isTraining(page) && state.settings.welcomed);
}

// ---- the check-in opens by itself over Today the first time you're in Life that day, and only then
let greeted = ''; let saying = false;
/** Once a day, whatever page it opens on: the logo and what it means, then Home and the check-in. Never over a game, a dialog or an alarm. */
async function sayHello() {
  const today = keyOf(new Date()); const s = state.settings; if (saying || !s.welcomed || s.helloOn === today) return false;
  if (!s.dailyHello || !document.hasFocus() || document.querySelector('dialog[open], .play-stage') || isTraining(page)) return false;
  saying = true;
  try {
    state.settings = { ...s, helloOn: today }; state.settings = await window.api.setSettings({ helloOn: today }); const [me, pills] = await Promise.all([window.api.life.morning().then((d) => d.me).catch(() => null), window.api.meds.page().catch(() => null)]);
    if (pills?.today?.some((x) => !x.answer && x.at <= Date.now() && Date.now() - x.at < 3600000)) return false; // a medicine first
    await hello(me?.name || '');
    if (s.morningCheckin && page.split('?')[0] !== '/life/today' && await window.api.life.morningOpens().catch(() => false)) { location.hash = '#/life/today'; return true; }
  } finally { saying = false; }
  return false;
}
async function greet(path) {
  if (saying || await sayHello() || saying) return;
  if (!state.settings.welcomed) greeted = new Date().toDateString(); // the day of the tour, you land where you chose
  if (!state.settings.morningCheckin || !state.settings.welcomed || path !== '/life/today') return;
  const today = new Date().toDateString(); if (greeted === today || document.querySelector('dialog[open]') || !document.hasFocus()) return;
  if (await window.api.life.back().catch(() => null)) return; // after some days away, that card comes first
  if (!await window.api.life.morningOpens().catch(() => false)) return;
  if (canonical(location.hash).split('?')[0] !== path || document.querySelector('dialog[open]')) return; // you went somewhere else meanwhile
  greeted = today; openCheckin();
}

// ---- routing
async function route() {
  const full = canonical(location.hash);
  if (location.hash !== `#${full}`) history.replaceState(null, '', `#${full}`); // old links become new ones
  const [path, query = ''] = full.split('?');
  const qs = new URLSearchParams(query);
  const found = routes.map(([re, nav, fn]) => ({ m: re.exec(path), nav, fn })).find((r) => r.m);
  const id = ++renderId;

  if (typeof cleanup === 'function') cleanup();
  cleanup = null;
  unfit?.(); unfit = null; pager.clear();
  motion.stopAll(); // nothing keeps moving after its page is gone
  clear(view); clearBars();
  page = path;
  showNote();
  if (!path.startsWith('/settings')) state.cameFrom = `#${full}`; // where Done in Settings goes back to
  const s = spaceOf(path);
  showSpace(s || space, found?.nav);
  if (s && found) last.set(s, full);

  if (!found) {
    view.append(h('div', { class: 'page' }, h('p', {}, 'Page not found. '), h('a', { href: `#${start(space)}` }, 'Go back to the start')));
    return;
  }
  try {
    const c = await found.fn(view, { id: found.m[1], get: (k) => qs.get(k) });
    if (id !== renderId) {
      if (typeof c === 'function') c(); // navigated away while loading
      return;
    }
    cleanup = c;
    unfit = fit(view, path);
    greet(path);
    if (s === 'gym') continueAt.set(path, view.querySelector('h1')?.textContent);
  } catch (err) {
    console.error(err);
    view.append(h('div', { class: 'page' }, h('p', { class: 'g-msg bad' }, `Something went wrong: ${err.message}`)));
  }
  if (!dock.el.contains(document.activeElement) && !sw.el.contains(document.activeElement)) view.focus({ preventScroll: true });
}

// ---- search: Ctrl+K looks in this space, Ctrl+Shift+K in all of them
let searching = false;
async function openSearch(both = false) {
  if (searching) return;
  searching = true;
  const where = both ? SPACES.map(([id]) => id) : [space];
  const hint = both ? 'Search everything' : { gym: 'Search games and keywords', work: 'Search your applications', life: 'Search Life' }[space];
  const href = await sheet((close) => {
    const input = h('input', { type: 'text', placeholder: hint, 'aria-label': hint, 'aria-controls': 'found', autofocus: true, autocomplete: 'off', spellcheck: 'false' });
    const list = h('ul', { id: 'found', role: 'listbox', 'aria-label': 'Results' });
    let items = []; let at = 0; let turn = 0;
    const mark = () => [...list.children].forEach((li, i) => { li.setAttribute('aria-selected', String(i === at)); if (i === at) li.scrollIntoView({ block: 'nearest' }); });
    const update = async () => {
      const q = input.value.trim();
      const mine = ++turn;
      const found = q ? (await Promise.all(where.map((s) => spaces[s].search(q)))).flat() : [];
      if (mine !== turn) return; // a newer search is on its way
      items = found; at = 0;
      fill(list, items.length ? items.map((it) => h('li', { role: 'option', onclick: () => close(it.href) }, h('span', {}, it.label), h('span', { class: 'label' }, it.kind)))
        : q ? h('li', { class: 'muted' }, 'Nothing found') : null);
      mark();
    };
    input.addEventListener('input', update);
    input.addEventListener('keydown', (e) => {
      const d = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      if (d && items.length) { e.preventDefault(); at = (at + d + items.length) % items.length; mark(); }
      if (e.key === 'Enter' && items[at]) { e.preventDefault(); close(items[at].href); }
    });
    return [h('div', { class: 'field-row' }, icon('search'), input, h('kbd', {}, 'Esc')), list];
  }, { cls: 'finder', label: hint });
  searching = false;
  if (href) location.hash = href;
}

function keys(e) {
  if (e.key === 'F11') {
    e.preventDefault();
    window.api.setFullscreen(!window.__fullscreen).then((on) => { window.__fullscreen = on; });
    return;
  }
  if (!e.ctrlKey || e.altKey) return;
  if (e.key === 'Tab') { e.preventDefault(); if (!document.querySelector('dialog[open]')) { const ids = SPACES.map(([id]) => id); go(last.get(ids[(ids.indexOf(space) + (e.shiftKey ? ids.length - 1 : 1)) % ids.length])); } return; }
  if (/^\d$/.test(e.key) && !e.shiftKey && !document.querySelector('dialog[open]')) { // the pages in the bar, from left to right
    const to = state.settings.nav[space].filter((n) => !n.off)[(Number(e.key) + 9) % 10]; const p = to && spaces[space].nav.find((x) => x.id === to.id);
    if (p) { e.preventDefault(); go(p.href.slice(1)); }
  }
  if (e.key.toLowerCase() === 'k') { e.preventDefault(); openSearch(e.shiftKey); }
}

/** A training reminder: Mind's sound, and in Mind a note. Life and Work never show training. */
function onReminder(r) {
  playSound(r.sound, r.volume);
  if (isTraining(page)) toast(`It’s ${r.time}: check-in time. What you’re doing now counts.`, 5000);
  else if (r.mandatory || r.open) go('/gym/train/checkin');
  else if (space === 'gym') toast(`It’s ${r.time}: time for a ${r.minutes}-minute check-in.`, 6000);
}

async function main() {
  const [settings, about, updater] = await Promise.all([window.api.getSettings(), window.api.info(), window.api.updaterState().catch(() => null)]);
  info = about;
  update = updater;
  state.settings = settings; gym.settled(settings);
  root.dataset.theme = settings.theme;
  document.title = info.name;
  spaces.life = life();
  spaces.gym = gym; spaces.work = work;
  routes = [...spaces.life.routes, ...work.routes, ...gym.routes, ...routes];
  if (info.dev) routes.push([/^\/dev\/glass$/, 'dev', async (v, p) => (await import('./dev/glass.js')).renderGallery(v, p)]);

  startQuality(info);
  applyLook(); applyDayLight();
  startGlass();
  buildBar(); startWall();
  window.api.onBlur(() => { root.dataset.idle = ''; });
  window.api.onFocus(() => { delete root.dataset.idle; greet(page.split('?')[0]); });
  window.api.onSettings((s) => {
    const themed = s.theme !== root.dataset.theme; const barred = JSON.stringify(s.nav) !== JSON.stringify(state.settings.nav);
    state.settings = s; gym.settled(s);
    if (themed) changeTheme(() => { root.dataset.theme = s.theme; applyLook(); setTone(); }); else applyLook();
    applyDayLight(); applyWall();
    if (barred) { fillDock(); showSpace(space, page.startsWith('/settings') ? 'settings' : nowAt); }
    applyQuality();
    showNote();
  });
  window.api.onUpdater((u) => { const was = update?.status; update = u; if (u.status !== was) showNote(); });
  window.api.onNavigate((hash) => { location.hash = hash; });
  window.api.onReminder(onReminder);
  window.api.onNag((n) => playSound(n.sound, n.volume)); // only the sound: Life's things never show in Mind
  document.addEventListener('keydown', keys);
  startPager();
  window.addEventListener('hashchange', route);
  if (!settings.welcomed && !location.hash) location.hash = '#/welcome'; else { if (!location.hash) history.replaceState(null, '', `#${opensOn()}`); route(); }
  if (settings.welcomed && !settings.knowsName) {
    toast('Mind Gym is now called Forty. Everything is where you left it.', 9000);
    window.api.setSettings({ knowsName: true });
  }
  window.api.onStorageIssues(tellIssues);
  window.api.dataStatus().then((d) => tellIssues(d.issues));
}

main();
