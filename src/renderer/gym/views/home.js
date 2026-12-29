// Gym's Home: streak, time, accuracy, what's due, and the skills that want attention.
import { h, fmtMinutes, plural, pct } from '../../ui/dom.js';
import { ring, segmented, pill, nothing, goTo } from '../../ui/kit.js';
import { icon } from '../../ui/icons.js';
import { makeBoard, pageHead, kpi } from '../../ui/board.js';
import { areaChart, spark, barsChart } from '../../ui/charts.js';
import { scoreCard } from '../../ui/score.js';
import { SKILLS, SKILL_LABELS } from '../../../shared/game-contract.js';
import { gymScore } from '../../../shared/score.js';
import { GAMES } from '../games/registry.js';
import { state, continueAt } from '../../state.js';
import { todaysFive, fiveCard } from './five.js';
import { allPaths } from './paths.js';
import { medal, against } from '../../../shared/daily-five.js';
import { weakest, LEVELS } from '../../../shared/paths.js';
import { shelf } from '../../../shared/awards.js';
import { localDateKey } from '../../../shared/rng.js';
import { gameCover } from '../cover.js';
import { LESSONS } from '../academy/lessons.js';

const date = (key, o = { day: 'numeric', month: 'short' }) => new Date(`${key}T12:00`).toLocaleDateString('en', { weekday: 'short', ...o });
const minutes = (d) => Math.round(d.ms / 60000);
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const TRAIN = () => goTo('Train', '#/gym/train/mix?go=1');
const noWeek = (d) => !d.days.slice(-7).some((x) => x.ms); const noDays = (d) => !d.days.slice(-98).some((x) => x.games || x.reviews); const noRounds = (d) => !SKILLS.some((k) => d.sum.ratings[k].n);
const trained = (d) => d.days.filter((x) => x.games || x.reviews).length; const START = 1; // days before a line means something
const since = (d) => { const from = d.days.findIndex((x) => x.ms); return from < 0 ? 0 : d.days.length - from; };
const nameOf = (id) => GAMES.find((g) => g.meta.id === id)?.meta.name || 'Keyword session';

export async function load() {
  const [rec, sum, home, streak, srs, extra, reminders] = await Promise.all([window.api.gymRecords(), window.api.statsSummary(), window.api.gymHome(), window.api.streak(), window.api.srsStats(), window.api.statsExtra(), window.api.reminderStatus().catch(() => null)]);
  const s = state.settings; const month = home.days.slice(-28);
  const score = gymScore({ days: month, goalMinutes: s.dailyGoalMinutes, rest: s.restDaysPerWeek, skills: SKILLS, ratings: sum.ratings, rounds: home.rounds, retention: srs.retention30d ?? null, reviews: month.reduce((a, d) => a + (d.reviews || 0), 0) });
  return { rec, sum, days: home.days, rounds: home.rounds, streak, srs, extra, reminders, score, goal: s.dailyGoalMinutes, showStreaks: s.showStreaks, session: s.sessionMinutes };
}

export const CARDS = {
  time: { name: 'Time today', w: 5, h: 4, quiet: true, draw(d) { const m = d.sum.today.ms / 60000; return kpi('Trained today', [String(Math.floor(m)), h('small', {}, ` of ${d.goal} min`)], m >= d.goal ? 'Goal reached' : d.sum.today.games ? plural(d.sum.today.games, 'round') : 'Nothing yet today', ring(m / d.goal, 'Today’s goal')); } },
  streak: { name: 'Streak', w: 5, h: 4, quiet: true, draw: (d) => kpi('Streak', d.showStreaks ? [String(d.streak.current), h('small', {}, d.streak.current === 1 ? ' day' : ' days')] : 'Off', !d.showStreaks ? 'You turned streaks off' : d.streak.current ? `best ${d.streak.best}${d.streak.trainedToday ? '' : ', train today to keep it'}` : 'Train today to start one', h('div', { class: 'dots wide', role: 'img', 'aria-label': 'The last 14 days' }, d.days.slice(-14).map((x, i) => h('i', { class: [x.games || x.reviews ? 'on' : '', i === 13 ? 'today' : ''].filter(Boolean).join(' ') || null })))) },
  accuracy: { name: 'Accuracy', w: 5, h: 4, quiet: true, draw(d) { const r = d.rounds; if (!r.length) return [h('h2', {}, 'Accuracy, four weeks'), nothing('It shows here after your first round.', goTo('Pick a game', '#/gym/games'), 'line')]; const steps = r.length >= 8 ? Array.from({ length: 8 }, (_, i) => { const a = r.slice(Math.floor((i * r.length) / 8), Math.floor(((i + 1) * r.length) / 8)); return mean(a.map((x) => x.accuracy)); }) : [];
    return kpi('Accuracy, four weeks', [`${Math.round(mean(r.map((x) => x.accuracy)) * 100)}`, h('small', {}, ' %')], `over ${plural(r.length, 'round')}`, spark(steps, 'Accuracy over the last four weeks')); } },
  reviews: { name: 'Reviews', w: 5, h: 4, quiet: true, draw(d) { const due = d.srs.dueNow + d.srs.newAvailable; return h('div', { class: 'kpi' }, h('h2', {}, 'Reviews due'), h('div', { class: 'kpi-in' }, h('div', {}, h('div', { class: 'figure' }, String(due)), h('div', { class: 'small muted' }, d.srs.retention30d == null ? plural(d.srs.total, 'card') : `${pct(d.srs.retention30d)} remembered`)), due ? h('a', { class: 'btn small', href: '#/gym/review' }, 'Review') : null)); } },

  five: { name: 'The daily five', w: 8, h: 8, draw(d) { const mine = d.rec.daily[localDateKey()] || []; const won = medal(mine); const plan = todaysFive();
    return h('div', { class: 'five-mini' }, h('div', { class: 'five-minis' }, plan.map((s) => { const r = mine.find((x) => x.gameId === s.gameId); const { meta } = GAMES.find((g) => g.meta.id === s.gameId); return h('div', { class: `five-one ${r ? `r${against(r)}` : ''}`, title: meta.name }, gameCover(meta, true), h('span', { class: 'label' }, meta.name)); })),
      h('div', { class: 'row' }, h('a', { class: `btn ${won ? '' : 'primary'}`, href: won ? '#/gym/five' : '#/gym/five?go=1' }, won ? `${{ gold: 'Gold', silver: 'Silver', bronze: 'Bronze' }[won]} today. See the days` : mine.length ? `Go on, ${5 - mine.length} left` : 'Play today’s five'), h('span', { class: 'small muted' }, won ? 'A new five tomorrow.' : 'One try each, about ten minutes.'))); } },
  path: { name: 'Your next level', w: 5, h: 8, draw(d) { const paths = allPaths(d.rec.rounds); const p = weakest(paths, d.sum.ratings); if (!p) return nothing('Every path is finished.', goTo('See them', '#/gym/train/paths')); const l = p.levels[p.level]; const g = GAMES.find((x) => x.meta.id === p.next).meta;
    return h('div', { class: 'path-mini' }, gameCover(g, true), h('strong', {}, `${SKILL_LABELS[p.skill]}, level ${l.n} of ${LEVELS}`), h('p', { class: 'small muted' }, `${l.have} of ${l.need} good rounds. Next, ${g.name}.`), h('div', { class: 'row' }, h('a', { class: 'btn small primary', href: `#/gym/play/${g.id}?d=${l.n}` }, 'Play'), h('a', { class: 'btn small', href: '#/gym/train/paths' }, 'All paths'))); } },
  stones: { name: 'Milestones', w: 5, h: 8, draw(d) { const all = shelf({ ...d.rec, games: GAMES.length, lessonsAll: LESSONS.length }); const got = all.filter((a) => a.done).sort((a, b) => (b.at || 0) - (a.at || 0)); const near = all.filter((a) => !a.done).sort((a, b) => b.have / b.n - a.have / a.n).slice(0, 3);
    return h('div', { class: 'weak' }, h('p', { class: 'small muted' }, `${got.length} of ${all.length} reached${got[0] ? `. The last one: ${got[0].title}` : ''}`), near.map((a) => h('a', { href: '#/gym/stats/milestones', title: a.text }, h('b', {}, a.title), h('span', { class: 'meter' }, h('div', { style: { width: `${(a.have / a.n) * 100}%` } })), h('span', { class: 'small muted' }, `${a.have} of ${a.n}`)))); } },
  start: { name: 'Train', w: 7, h: 9, quiet: true, draw(d) { const done = d.sum.today.ms >= d.goal * 60000; const c = continueAt.get(); const due = d.reminders?.due;
    return h('div', { class: 'gym-start' }, h('h2', {}, done ? 'Goal reached. One more?' : 'Ready when you are'), h('p', { class: 'muted' }, 'A warm-up, a puzzle, memory and today’s keyword, leaning towards your weaker skills.'), h('a', { class: 'btn primary big-btn', href: '#/gym/train/mix?go=1' }, done ? `Another ${d.session} minutes` : `Start today’s ${d.session} minutes`, icon('arrow')),
      h('div', { class: 'row' }, due ? h('a', { class: 'btn small', href: '#/gym/train/checkin' }, `The ${due.time} check-in`) : null, c ? h('a', { class: 'btn small', href: `#${c.path}` }, `Continue: ${c.label}`) : null, h('a', { class: 'btn small', href: '#/gym/train' }, 'All ways to train'))); } },
  trend: { name: 'Minutes', w: 13, h: 9, actions: (d) => { if (since(d) <= 30 || trained(d) < START) return null; const seg = segmented({ label: 'Time', options: [['30', '30 days'], ['90', '90 days'], ['365', 'A year']], value: String(d.range), onChange: (v) => d.setRange(Number(v)) }); return seg; }, draw(d) {
    if (trained(d) < START) return nothing(`Your minutes add up here after ${START} days of training. ${plural(START - trained(d), 'day')} to go.`, TRAIN(), 'line');
    const from = d.days.findIndex((x) => x.ms); const all = from < 0 ? [] : d.days.slice(Math.max(0, Math.min(from, d.days.length - 7), d.days.length - d.range)); /* a week at least, so one day is already a line */ let sum = 0; const data = all.map((x) => ({ label: date(x.date), value: (sum += minutes(x)) })); const active = all.filter((x) => x.games || x.reviews).length;
    return h('div', { class: 'trend-card' }, h('div', { class: 'trend-sum' }, h('span', { class: 'figure' }, fmtMinutes(sum * 60000)), h('span', { class: 'label' }, `added up over ${plural(active, 'active day')}`)), h('div', { class: 'trend-box' }, areaChart(data, { format: (v) => `${v}`, ariaLabel: 'Minutes trained, added up. Arrow keys read a day.' }))); } },
  score: { name: 'Forty score', w: 5, h: 9, draw: (d) => scoreCard(d.score) },
  weak: { name: 'Skills to work on', w: 5, h: 9, draw(d) { if (noRounds(d)) return nothing('Your first rounds show where to start.', goTo('Pick a game', '#/gym/games'), 'meters'); const rows = SKILLS.map((k) => ({ k, r: d.sum.ratings[k].r, n: d.sum.ratings[k].n })).sort((a, b) => a.r - b.r || a.n - b.n);
    return h('div', { class: 'weak' }, rows.slice(0, 4).map((x) => h('a', { href: `#/gym/train/skill/${x.k}`, title: 'Three rounds of it' }, h('span', { class: 'row', style: { justifyContent: 'space-between' } }, h('b', {}, SKILL_LABELS[x.k]), h('span', { class: 'figure' }, String(Math.round(x.r)))), h('span', { class: 'meter' }, h('div', { style: { width: `${Math.min(100, Math.max(3, ((x.r - 800) / 1200) * 100))}%` } })), h('span', { class: 'small muted' }, x.n ? `${plural(x.n, 'round')}. Train it` : 'Not played yet. Try it')))); } },
  week: { name: 'Last seven days', w: 5, h: 9, draw: (d) => noWeek(d) ? nothing('Nothing trained this week yet.', TRAIN(), 'bars') : barsChart(d.days.slice(-7).map((x) => ({ label: date(x.date), short: date(x.date, {}), value: minutes(x), detail: `${date(x.date)}: ${plural(x.games, 'round')}` })), { format: (v) => `${v}`, ariaLabel: 'Minutes per day, last seven days' }) },
  days: { name: 'Last 20 weeks', w: 5, h: 9, draw(d) { if (noDays(d)) return nothing('Each day you train gets a square here.', TRAIN(), 'heat'); const lead = (new Date(`${d.days.at(-1).date}T12:00`).getDay() + 6) % 7; const xs = d.days.slice(-(13 * 7 + lead + 1)); const lv = (m) => (!m ? 0 : m < d.goal / 2 ? 1 : m < d.goal ? 2 : m < d.goal * 2 ? 3 : 4); const active = xs.filter((x) => x.games || x.reviews).length;
    return [h('div', { class: 'heat heat-14', role: 'img', 'aria-label': `${active} active days in the last 14 weeks` }, xs.map((x) => h('i', { class: `l${x.ms || !x.reviews ? lv(minutes(x)) : 1}`, title: `${date(x.date)}: ${fmtMinutes(x.ms)}` }))), h('p', { class: 'small muted', style: { margin: '12px 0 0' } }, `${plural(active, 'active day')}. Full colour is twice your goal.`)]; } },
  top: { name: 'Most played', w: 5, h: 9, draw(d) { const t = Object.entries(d.extra.gameCounts).filter(([id]) => id !== 'keyword-session').sort((a, b) => b[1] - a[1]).slice(0, 7); return t.length ? h('div', { class: 'weak' }, t.map(([id, n]) => h('a', { href: `#/gym/play/${id}` }, h('span', { class: 'row', style: { justifyContent: 'space-between' } }, h('b', {}, nameOf(id)), h('span', { class: 'figure' }, String(n))), h('span', { class: 'meter' }, h('div', { style: { width: `${(n / t[0][1]) * 100}%` } }))))) : h('p', { class: 'muted' }, 'Nothing yet.'); } },
};
CARDS.days.name = 'Last 14 weeks';
const FIRST = [['time', 5, 4], ['streak', 5, 4], ['accuracy', 5, 4], ['reviews', 5, 4], ['start', 7, 8], ['five', 8, 8], ['path', 5, 8], ['trend', 10, 8], ['score', 5, 8], ['weak', 5, 8]].map(([id, w, x]) => ({ id, w, h: x }));

export async function renderHome(view) {
  let range = 90; try { range = Number(localStorage.getItem('gym.days')) || 90; } catch { /* fine */ }
  const cards = Object.fromEntries(Object.entries(CARDS).map(([id, c]) => [id, { ...c, part: (d) => [d.range, d.stamp] }]));
  const board = makeBoard({ id: 'gym-home', cards, first: FIRST });
  const d = await load();
  if (!d.sum.totals.games && !d.days.some((x) => x.reviews || x.practice)) { // nothing to count yet: something to do instead of eight empty cards
    view.append(h('div', { class: 'page wide fills five-page first-home' }, pageHead('Gym', 'Five short games to begin with. Pick one, or play all five.'), h('div', { class: 'five-row' }, todaysFive().map((s) => fiveCard(s, { how: true, href: `#/gym/play/${s.gameId}` }))),
      h('div', { class: 'five-low' }, h('section', { class: 'lg-card five-sum' }, h('div', {}, h('h2', {}, 'Today’s five, in a row'), h('p', { class: 'muted' }, 'About ten minutes. The same five for everyone who plays today.')), h('div', { class: 'row' }, h('a', { class: 'btn primary big-btn', href: '#/gym/five?go=1' }, 'Play all five', icon('arrow')))),
        h('section', { class: 'lg-card five-sum' }, h('div', {}, h('h2', {}, 'Or your own way'), h('p', { class: 'muted' }, 'A session made for you, one skill at a time, or chess from the very first move. After one round this page fills with your numbers.')), h('div', { class: 'row' }, goTo(`Today’s ${d.session} minutes`, '#/gym/train'), goTo('Skill paths', '#/gym/train/paths'), goTo('Chess lessons', '#/gym/chess'), goTo(`All ${GAMES.length} games`, '#/gym/games'))))));
    return null;
  }
  Object.assign(d, { range, stamp: 0, setRange(n) { d.range = n; try { localStorage.setItem('gym.days', n); } catch { /* fine */ } board.update(d); } });
  view.append(h('div', { class: 'page wide home' }, pageHead('Gym', d.sum.totals.games ? `${plural(d.sum.totals.games, 'round')} and ${fmtMinutes(d.sum.totals.ms)} of thinking so far.` : 'Your brain’s gym. Every number here starts with your first round.', pill('Games', () => { location.hash = '#/gym/games'; }), pill('Stats', () => { location.hash = '#/gym/stats'; }), board.button), board.el));
  board.update(d);
  return () => board.stop();
}
