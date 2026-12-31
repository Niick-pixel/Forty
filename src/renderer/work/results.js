// Reports: who answers, who says no and where, and what works better. A rate from a few applications is luck, so it isn't shown.
import { h, plural } from '../ui/dom.js';
import { nothing, segmented, pill, ring } from '../ui/kit.js';
import { makeBoard, pageHead } from '../ui/board.js';
import { barsChart, weekSpark } from '../ui/charts.js';
import { work, live, short, act, toast, stageChip, mark } from './parts.js';
import { flowChart } from './flow.js';
import { icon } from '../ui/icons.js';

const pct = (a, b) => `${Math.round((a / Math.max(1, b)) * 100)}%`;
const bar = (n, of, cls = '') => h('span', { class: `rp-bar ${cls}`.trim(), 'aria-hidden': 'true' }, h('i', { style: { width: `${(n / Math.max(1, of)) * 100}%` } }));
export async function renderResults(view) {
  let d = null; let period = 'all'; let by = 'source'; let who = 'no'; let soon = 'days'; try { period = localStorage.getItem('work.period') || 'all'; } catch { /* all */ } if (!['all', 'month', 'quarter', 'half', 'year'].includes(period)) period = 'all';
  const tile = (viz, name, big, sub) => h('div', { class: 'lg-card stat-pic' }, h('div', { class: 'num-in' }, viz, h('div', { class: 'num-say' }, h('h2', {}, name), h('div', { class: 'num' }, big), h('p', { class: 'small muted' }, sub))));
  const waitDots = () => { const top = Math.max(7, ...d.waits); return h('div', { class: 'wait-dots', role: 'img', 'aria-label': `Days until an answer: ${d.waits.join(', ')}` }, d.waits.slice(0, 60).map((w) => h('i', { style: { left: `${(w / top) * 100}%` } })), d.days === null ? null : h('b', { style: { left: `${(d.days / top) * 100}%` } })); };
  const numbers = () => h('div', { class: 'stat-row four' },
    tile(h('div', { class: 'num-bars' }, weekSpark(d.weeks.slice(-8).map((w) => ({ value: w.n, label: `Week of ${short(w.start)}: ${w.n}` })), 'Sent each week')), 'Sent', String(d.n), d.saved ? `${d.waiting} still open, ${d.saved} more saved` : `${d.waiting} still open`),
    tile(ring(d.answered / d.n, 'Answered', h('b', { class: 'figure' }, String(d.answered))), 'Answered', pct(d.answered, d.n), `${d.answered} of ${d.n}`), tile(ring(d.talked / d.n, 'To an interview', h('b', { class: 'figure' }, String(d.talked))), 'To an interview', pct(d.talked, d.n), `${d.talked} of ${d.n}, ${plural(d.offered, 'offer')}`),
    tile(waitDots(), 'Days to an answer', d.days === null ? '–' : String(d.days), d.days === null ? 'No answer yet' : 'half came sooner, half later'));
  const groups = () => {
    const xs = d.groups[by]; if (!xs.length) return nothing({ source: 'Note where you found a job, and this compares the places.', cv: 'Note which CV you sent, and this compares them.', mode: 'Note whether a job is remote, hybrid or in an office, and this compares them.' }[by], null, 'meters');
    const sure = xs.filter((x) => x.enough); const good = sure.length > 1 ? [...sure].sort((a, b) => b.answered / b.n - a.answered / a.n)[0] : null;
    return h('div', { class: 'rp-rows', 'data-scroll': 'works' }, xs.map((x) => h('div', { class: `rp-row ${x === good ? 'best' : ''}`.trim(), title: `${x.name}: ${x.n} sent, ${x.answered} answered, ${x.talked} to an interview` }, h('span', { class: 'rp-name' }, x.name, x === good ? h('span', { class: 'stage s-offer' }, 'Best so far') : null), bar(x.answered, x.n, x.enough ? '' : 'few'), h('span', { class: 'small' }, `${x.answered} of ${x.n} answered`, x.talked ? h('span', { class: 'muted' }, `, ${x.talked} to an interview`) : null))), xs.some((x) => !x.enough) ? h('p', { class: 'small muted' }, 'A pale bar stands on fewer than five applications. That’s mostly luck.') : null);
  };
  const stops = () => {
    if (who === 'yes') return d.ahead.length ? h('div', { class: 'no-list', 'data-scroll': 'yes' }, d.ahead.map((x) => h('a', { href: `#/work/job/${x.id}` }, mark(x.company), h('span', { class: 'who' }, h('b', {}, x.company), h('span', { class: 'small muted' }, x.title)), stageChip(x.stage)))) : nothing('Jobs that move past “Applied” show here.', null, 'list');
    if (who === 'why') return d.no.reasons.length ? h('div', { class: 'rp-rows', 'data-scroll': 'why' }, d.no.reasons.map((r) => h('div', { class: 'rp-row' }, h('span', { class: 'rp-name' }, r.name), bar(r.n, d.no.reasons[0].n, 'bad'), h('span', { class: 'small' }, plural(r.n, 'time'))))) : nothing('When someone says no and tells you why, note it. What comes back shows here.', null, 'meters');
    return [h('div', { class: 'falls' }, d.reached.map((s, i) => h('div', { class: 'fall' }, h('span', { class: 'fall-bar', style: { '--part': s.n / Math.max(1, d.reached[0].n) } }, h('b', { class: 'figure' }, String(s.n))), h('span', { class: 'small' }, s.name), h('span', { class: 'small muted' }, i && d.reached[i - 1].n ? `${pct(s.n, d.reached[i - 1].n)} got here` : 'sent')))),
      d.no.n ? h('div', { class: 'no-list', 'data-scroll': 'no' }, d.no.list.map((x) => h('a', { href: `#/work/job/${x.id}` }, mark(x.company), h('span', { class: 'who' }, h('b', {}, x.company), h('span', { class: 'small muted' }, `${x.title}. No at ${x.at.toLowerCase()}, after ${plural(x.days, 'day')}`)), h('span', { class: 'small muted' }, short(x.on))))) : h('p', { class: 'muted' }, 'Nobody said no yet.')];
  };
  const DAY = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const answers = () => { if (d.answers < 5) return nothing(`From five answers on you see on which day they write, and how long it takes. ${plural(5 - d.answers, 'more', 'more')} to go.`, null, 'bars'); if (soon === 'week') return barsChart(d.byDay.map((v, i) => ({ label: DAY[i], short: DAY[i].slice(0, 3), value: v })), { format: String, name: 'Answers', ariaLabel: 'Answers by day of the week' }); const steps = [[0, 3, 'up to 3'], [4, 7, '4 to 7'], [8, 14, '8 to 14'], [15, 21, '15 to 21'], [22, 9999, 'longer']]; return barsChart(steps.map(([a, b, t]) => ({ label: `${t} days`, short: t, value: d.waits.filter((w) => w >= a && w <= b).length })), { format: String, name: 'Answers', ariaLabel: 'Answers by days after sending' }); };
  const cards = {
    numbers: { name: 'Numbers', w: 20, h: 3, min: 3, bare: true, must: true, draw: numbers },
    flow: { name: 'Where they went', w: 12, h: 11, min: 7, stay: true, draw: () => h('div', { class: 'flow-card' }, flowChart(d.flows, d.n)) },
    no: { name: 'Where it stops', w: 8, h: 11, min: 6, stay: true, actions: () => segmented({ label: 'Show', options: [['no', 'Steps'], ['why', 'Why'], ['yes', 'Going on']], value: who, onChange: (v) => { who = v; board.update({}); } }), draw: stops },
    works: { name: 'What works better', w: 6, h: 8, min: 6, actions: () => segmented({ label: 'Compare by', options: [['source', 'Place'], ['cv', 'CV'], ['mode', 'Remote']], value: by, onChange: (v) => { by = v; board.update({}); } }), draw: groups },
    skills: { name: 'What they ask for', w: 5, h: 8, min: 6, draw: () => (d.skills.length ? [h('p', { class: 'small muted' }, d.missing.length ? `Often asked for and not marked as yours: ${d.missing.slice(0, 3).map((s) => s.name).join(', ')}.` : 'Mark what you have on each job, and this shows what’s worth learning.'), h('div', { class: 'rp-rows skills', 'data-scroll': 'skills' }, d.skills.slice(0, 20).map((s) => h('div', { class: 'rp-row', title: `${s.name}: ${s.yes} times yours, ${s.partly} partly, ${s.no} missing` }, h('span', { class: 'rp-name' }, s.name), h('span', { class: 'rp-bar parts', 'aria-hidden': 'true' }, ['yes', 'partly', 'no', 'open'].map((k) => { const n = k === 'open' ? s.n - s.yes - s.partly - s.no : s[k]; return n ? h('i', { class: k, style: { width: `${(n / d.skills[0].n) * 100}%` } }) : null; })), h('span', { class: 'small' }, plural(s.n, 'job'), s.no ? h('span', { class: 'muted' }, `, missing in ${s.no}`) : null))))] : nothing('The skills adverts ask for most show here, once jobs have their list.', null, 'meters')) },
    weeks: { name: 'Applications a week', w: 5, h: 8, min: 5, draw: () => barsChart(d.weeks.map((w) => ({ label: `Week of ${short(w.start)}`, short: short(w.start), value: w.n })), { format: String, name: 'Applications', labelEvery: 2, ariaLabel: 'Applications sent each week' }) },
    answers: { name: 'When they answer', w: 4, h: 8, min: 5, actions: () => (d.answers < 5 ? null : segmented({ label: 'By', options: [['days', 'Wait'], ['week', 'Weekday']], value: soon, onChange: (v) => { soon = v; board.update({}); } })), draw: answers },
  };
  const first = ['numbers', 'flow', 'no', 'works', 'skills', 'weeks', 'answers'].map((id) => ({ id, w: cards[id].w, h: cards[id].h })); const board = makeBoard({ id: 'work-reports', cards, first });

  /** Under ten there is no rate worth showing: one page that says so, and draws what there is. */
  const early = h('div', { class: 'rp-early', hidden: true });
  function drawEarly() {
    const step = (n, text) => h('li', { class: d.n >= n ? 'got' : null }, h('i', {}, d.n >= n ? icon('check') : String(n)), h('span', {}, text));
    early.replaceChildren(h('section', { class: 'lg-card rp-lock' }, ring(d.n / 10, 'Applications so far', h('b', { class: 'figure' }, String(d.n)), h('span', { class: 'small' }, 'of 10')), h('h2', {}, d.n ? 'Too early for a verdict' : 'It starts with the first one'), h('p', { class: 'muted' }, `Rates start to mean something from about 10 applications. Before that one lucky answer turns every number upside down. ${plural(d.need, 'more', 'more')} to go.`), h('ol', { class: 'rp-steps' }, step(1, 'The picture of where each one went'), step(5, 'On which day they answer, and how long it takes'), step(10, 'Rates, where it stops, and what works better')), h('a', { class: 'btn', href: '#/work/jobs' }, 'To your applications')),
      h('section', { class: 'lg-card rp-flow' }, h('header', {}, h('h2', {}, 'Where they went')), d.n ? h('div', { class: 'flow-card' }, flowChart(d.flows, d.n)) : nothing('Every application becomes a line here: from the day you applied to how it ended.', null, 'line')), h('section', { class: 'lg-card rp-who' }, h('header', {}, h('h2', {}, 'So far')), d.no.n || d.ahead.length ? h('div', { class: 'no-list', 'data-scroll': 'early' }, [...d.ahead.map((x) => [x, stageChip(x.stage)]), ...d.no.list.map((x) => [x, stageChip('rejected')])].map(([x, chip]) => h('a', { href: `#/work/job/${x.id}` }, mark(x.company), h('span', { class: 'who' }, h('b', {}, x.company), h('span', { class: 'small muted' }, x.title)), chip))) : nothing('Who says yes and who says no shows here.', null, 'list')));
  }
  const pick = segmented({ label: 'Period', options: [['all', 'All'], ['year', 'Year'], ['quarter', '3 months'], ['month', '30 days']], value: period, onChange: (v) => { period = v; try { localStorage.setItem('work.period', v); } catch { /* fine */ } load(); } });
  view.append(h('div', { class: 'life work results fills' }, pageHead('Reports', 'What came of everything you sent.', pick, pill('Save as CSV', act(async () => { const f = await work.exportCsv(); if (f) toast(`Saved ${f}`); })), board.button), early, board.el));
  const show = (x) => { d = x; early.hidden = d.enough; board.el.hidden = !d.enough; board.button.hidden = !d.enough; if (d.enough) board.update(d); else drawEarly(); };
  const load = act(async () => { show(await work.report(period)); });
  show(await work.report(period)); const stop = await live(board.el, () => work.report(period), show);
  return () => { stop(); board.stop(); };
}
