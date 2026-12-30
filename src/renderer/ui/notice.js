// What the app itself has to say, on top of the page in both spaces.
import { h, toast } from './dom.js';
import { icon } from './icons.js';

import { floatGlass } from './liquid/use.js';

const closed = new Set(); // closed notes stay away until the next start
const STAY = 8000;

/** One note at most, the same in Life and Mind: an update that's ready, what's new, or that the app keeps running. */
function pick(s, update, info) {
  if (update?.status === 'ready') return { id: `ready-${update.version}`, seen() {}, text: `Forty ${update.version} is ready. It installs when you quit, or now.`, act: h('button', { class: 'btn small', type: 'button', onclick: () => window.api.installUpdate().catch((err) => toast(String(err.message).replace(/^.*Error: /, ''), 6000)) }, 'Restart to update') };
  if (s.lastSeenVersion !== info.version) return { id: `new-${info.version}`, seen: () => window.api.setSettings({ lastSeenVersion: info.version }), text: s.lastSeenVersion ? `Updated to Forty ${info.version}.` : `Welcome to Forty ${info.version}.`, act: h('a', { class: 'btn small', href: '#/whats-new' }, 'See what’s new') };
  if (s.persistNotice) return { id: 'persist', seen: () => window.api.setSettings({ persistNotice: false }), text: 'Forty starts with Windows and stays on the taskbar when you close it, so it can remind you.', act: h('a', { class: 'btn small', href: '#/settings/window', onclick: () => window.api.setSettings({ persistNotice: false }) }, 'Change') };
  return null;
}

let on = null; // { id, stop }
/** Shows the note there is now, as a small piece of glass. It closes with × or by itself, but not while you're on it. */
export function showNotice(s, update, info, wanted) {
  const n = wanted ? pick(s, update, info) : null; const next = n && !closed.has(n.id) ? n : null;
  if (on?.id === next?.id) return;
  on?.stop(); on = null;
  if (!next) return;
  let timer = 0; let g = null;
  const stop = () => { clearTimeout(timer); g?.destroy(); el.remove(); };
  const close = () => { closed.add(next.id); stop(); on = null; };
  const wait = () => { clearTimeout(timer); timer = setTimeout(close, STAY); };
  const el = h('div', { class: 'notice', role: 'status', onpointerenter: () => clearTimeout(timer), onpointerleave: wait, onfocusin: () => clearTimeout(timer), onfocusout: wait },
    h('span', {}, next.text), next.act, h('button', { class: 'icon-btn mini', type: 'button', 'aria-label': 'Close', title: 'Close', onclick: () => { close(); next.seen(); } }, icon('close')));
  document.body.append(el); g = floatGlass(el); on = { id: next.id, stop }; wait();
}
