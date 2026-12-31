// Search: Ctrl+K looks in this space, Ctrl+Shift+K in all of them. Before you type: what you opened lately, and things to do.
import { h, fill, toast } from './ui/dom.js';
import { icon, pageIcon } from './ui/icons.js';
import { sheet } from './ui/kit.js';
import { openThemes } from './ui/themes.js';
import { plain, openRest } from './rest/panel.js';
import { openAdd } from './life/add.js';
import { SPACES } from '../shared/routes.js';

const HINT = { gym: 'Search games and keywords', work: 'Search your applications', life: 'Search Life' };
const SETTINGS = [['Look', 'look', 'theme wallpaper glass colour type size corners'], ['Bar and pages', 'bar', 'navigation order'], ['Life’s settings', 'life', 'name goals check-in calendar quick capture'], ['Work’s settings', 'work', 'cv follow up'], ['Mind’s settings', 'mind', 'difficulty reviews streaks channels'], ['Reminders', 'reminders', 'sound quiet hours nag bedtime'], ['This PC', 'pc', 'tray start windows fullscreen'], ['Online', 'online', 'offline keys claude'], ['Data and about', 'data', 'backup onedrive export import keyboard update']];
const KEY = 'search.recent';
const recent = () => { try { const x = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(x) ? x.filter((r) => typeof r?.label === 'string' && /^#\//.test(r?.href)) : []; } catch { return []; } };
const remember = (it, space) => { if (!it.href) return; try { localStorage.setItem(KEY, JSON.stringify([{ label: it.label, kind: it.kind, href: it.href, space }, ...recent().filter((r) => r.href !== it.href)].slice(0, 24))); } catch { /* fine */ } };
const spaceOfHref = (href) => (href.startsWith('#/work') ? 'work' : href.startsWith('#/gym') ? 'gym' : href.startsWith('#/life') ? 'life' : null);
const picOf = (it) => { const k = `${it.kind || ''}`; if (it.ic) return icon(it.ic); if (it.href?.startsWith('#/settings')) return icon('settings'); if (k === 'Page') return pageIcon(it.href.split(/[/?]/)[2]) || icon('window'); return icon(/^Plan/.test(k) ? 'calendar' : k === 'To-do' ? 'check' : k === 'Habit' ? 'habits' : /ote/.test(k) ? 'notes' : /Map/.test(k) ? 'maps' : /Goal/.test(k) ? 'target' : k === 'Game' ? 'games' : /^#\/work\/job/.test(it.href) ? 'jobs' : /keyword/.test(it.href) ? 'learn' : 'right'); };

/** What you'd want to know before opening it: a job's next step, or how a note begins. */
async function look(it) {
  const job = /^#\/work\/job\/([\w-]+)/.exec(it.href || '')?.[1]; const note = /^#\/life\/notes\?id=([\w-]+)/.exec(it.href || '')?.[1];
  if (job) { const j = await window.api.work.job(job); return [h('b', {}, j.company), h('p', {}, j.title), h('span', { class: 'chip' }, it.kind), j.step?.text || j.step?.label ? h('p', { class: 'small' }, `Next: ${j.step.text || j.step.label}`) : null, j.place ? h('p', { class: 'small muted' }, j.place) : null]; }
  if (note) { const n = await window.api.life.note(note); return [h('b', {}, n.title || 'Note'), h('p', { class: 'small find-note' }, n.body.replace(/[#*_>[\]`-]+/g, '').trim().slice(0, 420) || 'It’s empty.')]; }
  return null;
}

let open = false;
export async function openSearch({ space, spaces, both = false, go }) {
  if (open) return; open = true; const where = both ? SPACES.map(([id]) => id) : [space]; const hint = both ? 'Search everything' : HINT[space];
  const DO = [['life', 'New to-do, plan or note', 'plus', () => openAdd()], ['work', 'New job', 'jobs', () => spaces.work.add()], ['gym', 'Start today’s training', 'play', () => go('/gym/train/mix?go=1')], ['life', 'Do the check-in', 'sun', () => go('/life/today?ask=checkin')], [null, 'Take a break now', 'coffee', () => window.api.rest.do('breakNow').catch((err) => toast(plain(err), 5000))], [null, 'Breather: breaks and standing', 'coffee', () => openRest()], [null, 'Change the theme', 'palette', () => openThemes()], [null, 'Open settings', 'settings', () => go('/settings')]]
    .filter(([s]) => !s || where.includes(s)).map(([, label, ic, run]) => ({ label, kind: 'Do', ic, run }));
  const chosen = await sheet((close) => {
    const input = h('input', { type: 'text', role: 'combobox', 'aria-expanded': 'true', placeholder: hint, 'aria-label': hint, 'aria-controls': 'found', autofocus: true, autocomplete: 'off', spellcheck: 'false' });
    const light = h('i', { class: 'find-light', 'aria-hidden': 'true' }); const list = h('ul', { id: 'found', role: 'listbox', 'aria-label': 'Results' }); const side = h('aside', { class: 'find-look', hidden: true, 'aria-live': 'off' });
    let items = []; let at = 0; let turn = 0; let lookTurn = 0;
    const rows = () => [...list.querySelectorAll('[role="option"]')];
    const mark = (seen = true) => {
      const all = rows(); all.forEach((li, i) => { li.setAttribute('aria-selected', String(i === at)); }); const li = all[at]; light.hidden = !li; if (!li) { side.hidden = true; input.removeAttribute('aria-activedescendant'); return; }
      input.setAttribute('aria-activedescendant', li.id); if (seen) li.scrollIntoView({ block: 'nearest' }); Object.assign(light.style, { top: `${li.offsetTop}px`, height: `${li.offsetHeight}px` });
      const mine = ++lookTurn; const it = items[at]; look(it).catch(() => null).then((x) => { if (mine !== lookTurn) return; side.hidden = !x; if (x) fill(side, x); });
    };
    const show = (groups, none) => {
      items = groups.flatMap(([, xs]) => xs); at = 0; let i = 0;
      fill(list, light, groups.filter(([, xs]) => xs.length).map(([name, xs]) => [h('li', { class: 'find-head label', role: 'presentation' }, name), xs.map((it) => { const n = i++; return h('li', { role: 'option', id: `found-${n}`, onclick: () => close(it), onpointermove: () => { if (at !== n) { at = n; mark(false); } } }, picOf(it), h('span', { class: 'grow' }, it.label), h('span', { class: 'label' }, it.kind === 'Do' ? '' : it.kind)); })]), none ? h('li', { class: 'muted find-none' }, none) : null); mark();
    };
    const update = async () => {
      const q = input.value.trim(); const mine = ++turn; const w = q.toLowerCase();
      if (!q) { show([['Opened lately', recent().filter((r) => { const s = spaceOfHref(r.href); return !s || where.includes(s); }).slice(0, 5)], ['Do', DO]]); return; }
      const found = (await Promise.all(where.map((s) => spaces[s].search(q)))).flat(); if (mine !== turn) return; // a newer search is on its way
      const sets = SETTINGS.filter(([n, , words]) => w.length > 1 && `${n} ${words}`.toLowerCase().includes(w)).map(([label, id]) => ({ label, kind: 'Settings', href: `#/settings/${id}` })); const own = found.filter((x) => x.href?.startsWith('#/settings')); const rest = found.filter((x) => !own.includes(x));
      const groups = [['Found', rest.filter((x) => x.kind !== 'Page' && x.kind !== 'Game')], ['Games', rest.filter((x) => x.kind === 'Game')], ['Pages', rest.filter((x) => x.kind === 'Page')], ['Do', DO.filter((x) => w.length > 1 && x.label.toLowerCase().includes(w))], ['Settings', [...own, ...sets.filter((x) => !own.some((o) => o.href === x.href))]]];
      show(groups, groups.some(([, xs]) => xs.length) ? null : 'Nothing found');
    };
    input.addEventListener('input', update);
    input.addEventListener('keydown', (e) => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (d && items.length) { e.preventDefault(); at = (at + d + items.length) % items.length; mark(); } if (e.key === 'Enter' && items[at]) { e.preventDefault(); close(items[at]); } });
    queueMicrotask(update);
    return [h('div', { class: 'field-row' }, icon('search'), input, h('kbd', {}, 'Esc')), h('div', { class: 'find-in' }, list, side), both ? null : h('p', { class: 'find-foot small muted' }, h('kbd', {}, 'Ctrl'), h('kbd', {}, 'Shift'), h('kbd', {}, 'K'), ' looks in Life, Work and Mind')];
  }, { cls: 'finder', label: hint });
  open = false; if (!chosen) return;
  if (chosen.run) chosen.run(); else { remember(chosen, space); location.hash = chosen.href; }
}
