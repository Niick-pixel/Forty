// Asked once, after the update to 3.2: which pages belong in the bar? Three pictures in one box. A pick takes
// effect at once, so you can walk through the real pages before you keep it. It isn't a dialog: the app stays usable.
import { h } from './dom.js';
import { icon } from './icons.js';
import { choices } from './kit.js';
import { state } from '../state.js';
import { fullNav, shortNav, cleanNav } from '../../shared/look.js';

const NAMES = { all: 'Everything', short: 'The short one', mine: 'My own' };
let on = null;

/** Shows the question while it's open, takes it away when it's answered. wanted: this is a page where it may show. */
export function askBar(wanted) {
  const s = state.settings;
  if (!s.barAsk || !wanted) { on?.stop(); on = null; return; }
  if (on) return;
  const before = s.barBefore?.nav || s.nav;
  const nav = { all: fullNav(s.nav), short: shortNav(s.nav), mine: cleanNav(before) };
  const same = (a, b) => JSON.stringify(a.life) === JSON.stringify(b.life);
  const pages = (n) => n.life.filter((x) => !x.off);
  const save = async (patch) => { state.settings = await window.api.setSettings(patch); };
  const options = Object.entries(NAMES).filter(([id]) => id !== 'mine' || !(same(nav.mine, nav.all) || same(nav.mine, nav.short)));
  const now = options.find(([id]) => same(nav[id], s.nav))?.[0] || 'all';
  const ways = choices({ label: 'Which bar?', value: now, cols: 3, cls: 'bar-ways', options: options.map(([id, name]) => [id, name]), onChange: (id) => save({ nav: nav[id] }) });
  [...ways.children].forEach((b, i) => { const id = options[i][0]; const n = pages(nav[id]); b.prepend(h('span', { class: 'bar-pic', 'aria-hidden': 'true' }, n.map((x) => icon(x.id)))); b.append(h('small', {}, id === 'all' ? 'All ten pages' : id === 'short' ? 'The five of 3.1' : `The ${n.length} you had`)); });
  const keep = (to) => async () => { await save({ barAsk: false }); if (to) location.hash = to; };
  const el = h('section', { class: 'bar-ask', 'aria-label': 'Which pages do you want in the bar?' },
    h('h2', {}, 'Everything is back. Which bar do you want?'), h('p', { class: 'muted' }, 'Tap one and look around: these are your real pages. No pick deletes anything.'), ways,
    h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: keep('#/settings/bar') }, 'Pick page by page'), h('button', { class: 'btn primary', type: 'button', onclick: keep() }, 'Keep this one')));
  document.body.append(el); on = { stop: () => el.remove() };
}
