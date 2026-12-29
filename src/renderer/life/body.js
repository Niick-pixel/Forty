// Body: how you are. The big glass, last night, mood and energy, moving, and how each of them goes over time.
import { h, fill, fieldRow as field } from '../ui/dom.js';
import { segmented } from '../ui/kit.js';
import { makeBoard, pageHead, toolbar } from '../ui/board.js';
import { CARDS as TODAY_CARDS, waterTile } from './today.js';
import { trendBody, patternBody, KINDS } from './trends.js';
import { affects } from './affects.js';
import { dataSection } from '../views/data.js';

const life = window.api.life;

export async function renderBody(view, params) {
  if (params?.get('at') === 'data') { location.replace('#/settings/data'); return undefined; } // an old link
  let gone = false; let n = 30; let d = null;
  const line = (kind, name, w = 5) => ({ name, w, h: 8, icon: { sleep: 'moon', mood: 'heart', energy: 'spark', water: 'drop', move_min: 'gauge' }[kind], part: (x) => [n, x.trends], draw: (x) => trendBody(kind === 'sleep' ? (Object.values(x.trends.days).some((y) => y.sleep_min != null) ? 'sleep_min' : 'sleep_q') : kind, x.trends, n) });
  const cards = {
    water: { name: 'Water', w: 5, h: 13, ...waterTile() },
    sleep: { ...TODAY_CARDS.sleep, name: 'Last night' }, feel: { ...TODAY_CARDS.checkin, name: 'How you feel' }, move: { ...TODAY_CARDS.move, name: 'Moving' },
    sleepline: line('sleep', 'Sleep over time'), mood: line('mood', KINDS.mood.name), energy: line('energy', KINDS.energy.name), waterline: line('water', 'Water over time'), moveline: line('move_min', 'Moving over time'),
    goes: { name: 'What goes with what', w: 10, h: 8, icon: 'link', part: (x) => x.trends, draw: (x) => patternBody(x.trends) },
    affects: { name: 'What affects what', w: 20, h: 9, icon: 'sliders', part: (x) => x.trends, draw: (x) => affects(x.history.days) },
  };
  const first = [['water', 5, 17], ['sleep', 5, 8], ['feel', 5, 8], ['move', 5, 8], ['sleepline', 5, 9], ['mood', 5, 9], ['energy', 5, 9], ['waterline', 7, 8], ['moveline', 6, 8], ['goes', 7, 8], ['affects', 20, 9]].map(([id, w, x]) => ({ id, w, h: x }));
  for (const [id, m] of Object.entries({ water: 8, sleep: 5, feel: 5, move: 5, sleepline: 5, mood: 5, energy: 5, waterline: 5, moveline: 5, goes: 5, affects: 11 })) cards[id].min = m; // how low each may get
  const board = makeBoard({ id: 'life-body', cards, first, least: 34 });
  const span = segmented({ label: 'Time', options: [['30', '30 days'], ['90', '90 days'], ['365', 'A year']], value: '30', onChange: (v) => { n = Number(v); board.update(d); } });
  const page = h('div', { class: 'life body-page' }, pageHead('Body', 'How you are, in a few taps.', toolbar(span, h('a', { class: 'btn small', href: '#/settings/life' }, 'Goals and reminders'), board.button)), board.el);
  view.append(page);
  async function draw() { const [t, trends] = await Promise.all([life.home(), life.trends(365)]); if (gone) return; d = { ...t, trends }; board.update(d); }
  // this page has to help when life.db doesn't open: here you can bring a backup back
  try { await draw(); } catch (err) { board.stop(); page.classList.add('fills'); fill(page, h('h1', {}, 'Body'), h('p', { class: 'g-msg bad' }, String(err.message).replace(/^.*?Error: /, '')), h('section', { id: 'data' }, h('h2', {}, 'Your data'), await dataSection(field))); return () => { gone = true; }; }
  const redraw = () => { if (!gone) draw().catch((err) => console.error(err)); }; const off = window.api.onLifeChanged(redraw); const timer = setInterval(redraw, 60000);
  return () => { gone = true; clearInterval(timer); off(); board.stop(); };
}
