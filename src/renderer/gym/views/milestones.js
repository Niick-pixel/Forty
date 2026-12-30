// The shelf: what you've reached, and how far the rest is. Worked out from your rounds, so old ones count.
import { h, fill, plural } from '../../ui/dom.js';
import { icon } from '../../ui/icons.js';
import { pageHead } from '../../ui/board.js';
import { segmented, nothing, goTo } from '../../ui/kit.js';
import { shelf as pages } from '../../ui/pages.js';
import { BASE } from '../games/registry.js';
import { LESSONS } from '../academy/lessons.js';
import { shelf, reachedBy } from '../../../shared/awards.js';

const all = (rec) => ({ ...rec, games: BASE.map((g) => g.meta.id), lessonsAll: LESSONS.length });
/** The lines for under a result: what this round finished. */
export const finished = async (at) => reachedBy(all(await window.api.gymRecords()), at);

export async function renderMilestones(view) {
  const list = shelf(all(await window.api.gymRecords())); const got = list.filter((a) => a.done).sort((a, b) => (b.at || 0) - (a.at || 0)); const near = list.filter((a) => !a.done).sort((a, b) => b.have / b.n - a.have / a.n); let tab = 'all';
  const box = pages({ minW: 250, height: 134, label: 'Milestones' }); const none = h('div', { hidden: true }, nothing('The first one is one round away.', goTo('Pick a game', '#/gym/games'))); const when = (t) => new Date(t).toLocaleDateString('en', { day: 'numeric', month: 'short', year: 'numeric' });
  const card = (a) => h('div', { class: `lg-card stone ${a.done ? 'got' : ''}` }, h('span', { class: 'stone-pic', 'aria-hidden': 'true' }, icon(a.icon)), h('div', {}, h('strong', {}, a.title), h('div', { class: 'small muted' }, a.text), a.done ? h('div', { class: 'label' }, a.at ? when(a.at) : 'Reached') : h('div', { class: 'stone-far' }, h('span', { class: 'meter' }, h('div', { style: { width: `${(a.have / a.n) * 100}%` } })), h('span', { class: 'label' }, `${a.have.toLocaleString('en')} of ${a.n.toLocaleString('en')}`))));
  const draw = () => { const xs = { all: [...got, ...near], got, near }[tab]; none.hidden = xs.length > 0; box.show(xs, card); };
  view.append(h('div', { class: 'page wide fills' }, pageHead('Milestones', `${got.length} of ${list.length} reached. Every round you ever played counts.`, segmented({ label: 'Which', options: [['all', 'All'], ['got', `Reached, ${got.length}`], ['near', `To come, ${near.length}`]], value: tab, onChange: (v) => { tab = v; draw(); } })), none, box.el));
  draw(); return () => box.stop();
}
