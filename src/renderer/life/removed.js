// What you removed in the last 30 days: habits and projects, each with everything in it, can come back.
import { h, fill, toast, plural } from '../ui/dom.js';
import { sheet, pill } from '../ui/kit.js';
import { act } from './forms.js';

const life = window.api.life;
const back = { habits: (x) => life.archiveHabit(x.id, false), projects: (x) => life.restoreProject(x.id) };

async function open(kind) {
  const list = h('div', { class: 'items scroll' });
  await sheet((close) => {
    const draw = async () => { const xs = (await life.removed())[kind]; if (!xs.length) { close(); return; } fill(list, xs.map((x) => h('div', { class: 'item' }, h('span', { class: 'name' }, x.name, h('span', { class: 'label' }, `Kept for ${plural(x.days, 'more day')}`)), h('button', { class: 'btn small', type: 'button', onclick: act(async () => { await back[kind](x); toast(`“${x.name}” is back.`); await draw(); }) }, 'Bring back')))); };
    draw();
    return [h('h2', {}, 'Removed lately'), h('p', { class: 'muted' }, 'They come back with everything that was in them.'), list, h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', autofocus: true, onclick: () => close() }, 'Close'))];
  }, { label: 'Removed lately' });
}

/** A button that is only there while there's something to bring back. kind: habits or projects. */
export function removedPill(kind) {
  const b = pill('Removed lately', act(() => open(kind)), { ic: 'history' }); b.hidden = true;
  b.look = () => life.removed().then((r) => { b.hidden = !r[kind].length; }).catch(() => {}); b.look();
  return b;
}
