// Mind's Home: streak, time, accuracy, what's due, and the skills that want attention.
import { h, fill, fmtMinutes, plural, pct } from '../../ui/dom.js';
import { ring, segmented, nothing, goTo } from '../../ui/kit.js';
import { icon } from '../../ui/icons.js';
import { makeBoard, pageHead, kpi } from '../../ui/board.js';
import { areaChart, spark, barsChart } from '../../ui/charts.js';
import { scoreCard } from '../../ui/score.js';
import { SKILLS, SKILL_LABELS } from '../../../shared/game-contract.js';
import { gymScore } from '../../../shared/score.js';
import { BASE, GAMES, byId } from '../games/registry.js';
import { state, continueAt } from '../../state.js';
import { todaysFive, medalPic } from './five.js';
import { allPaths } from './paths.js';
import { medal } from '../../../shared/daily-five.js';
import { weakest, LEVELS } from '../../../shared/paths.js';
import { shelf } from '../../../shared/awards.js';
import { localDateKey } from '../../../shared/rng.js';
import { gameCover, coverRoom } from '../cover.js';
import { todaysMix, swapStep, start as play, minutes as minutesFor, secOf } from '../queue.js';
import { stepName, stepPicture } from './run.js';
import { iconButton } from '../../ui/kit.js';
import { calm } from '../../ui/glass/quality.js';
import { LESSONS } from '../academy/lessons.js';

const date = (key, o = { day: 'numeric', month: 'short' }) => new Date(`${key}T12:00`).toLocaleDateString('en', { weekday: 'short', ...o });
const minutes = (d) => Math.round(d.ms / 60000);
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const TRAIN = () => goTo('Train', '#/gym/train/mix?go=1');
const noWeek = (d) => !d.days.slice(-7).some((x) => x.ms); const noDays = (d) => !d.days.slice(-98).some((x) => x.games || x.reviews); const noRounds = (d) => !SKILLS.some((k) => d.sum.ratings[k].n);
const trained = (d) => d.days.filter((x) => x.games || x.reviews).length; const START = 1; // days before a line means something
const since = (d) => { const from = d.days.findIndex((x) => x.ms); return from < 0 ? 0 : d.days.length - from; };
const nameOf = (id) => byId(id)?.meta.name || 'Keyword session';

export async function load() {
  const [rec, sum, home, streak, srs, extra, reminders] = await Promise.all([window.api.gymRecords(), window.api.statsSummary(), window.api.gymHome(), window.api.streak(), window.api.srsStats(), window.api.statsExtra(), window.api.reminderStatus().catch(() => null)]); const [mix, topic] = await Promise.all([todaysMix().catch(() => null), window.api.keywordOfTheDay().catch(() => null)]);
  const s = state.settings; const month = home.days.slice(-28);
  const score = gymScore({ days: month, goalMinutes: s.dailyGoalMinutes, rest: s.restDaysPerWeek, skills: SKILLS, ratings: sum.ratings, rounds: home.rounds, retention: srs.retention30d ?? null, reviews: month.reduce((a, d) => a + (d.reviews || 0), 0) });
  return { mix, topic, rec, sum, days: home.days, rounds: home.rounds, streak, srs, extra, reminders, score, goal: s.dailyGoalMinutes, showStreaks: s.showStreaks, session: s.sessionMinutes };
}

export const CARDS = {
  time: { name: 'Time today', w: 5, h: 4, quiet: true, draw(d) { const m = d.sum.today.ms / 60000; const same = d.days.slice(0, -1).filter((_, i, xs) => (xs.length - i) % 7 === 0).slice(-8).map(minutes).filter(Boolean); const more = same.length >= 4 ? Math.round(m - mean(same)) : null; const wd = new Date().toLocaleDateString('en', { weekday: 'long' });
    return kpi('Trained today', [String(Math.floor(m)), h('small', {}, ` of ${d.goal} min`)], more > 0 ? `${more} more than on most ${wd}s` : m >= d.goal ? 'Goal reached' : d.sum.today.games ? plural(d.sum.today.games, 'round') : 'Nothing yet today', ring(m / d.goal, 'Today’s goal')); } },
  streak: { name: 'Streak', w: 5, h: 4, quiet: true, draw: (d) => kpi('Streak', d.showStreaks ? [String(d.streak.current), h('small', {}, d.streak.current === 1 ? ' day' : ' days')] : 'Off', !d.showStreaks ? 'You turned streaks off' : d.streak.current ? `best ${d.streak.best}${d.streak.trainedToday ? '' : ', train today to keep it'}` : 'Train today to start one', h('div', { class: 'dots wide', role: 'img', 'aria-label': 'The last 14 days' }, d.days.slice(-14).map((x, i) => h('i', { class: [x.games || x.reviews ? 'on' : '', i === 13 ? 'today' : ''].filter(Boolean).join(' ') || null })))) },
  accuracy: { name: 'Accuracy', w: 5, h: 4, quiet: true, draw(d) { const r = d.rounds; if (!r.length) return [h('h2', {}, 'Accuracy, four weeks'), nothing('It shows here after your first round.', goTo('Pick a game', '#/gym/games'), 'line')]; const steps = r.length >= 8 ? Array.from({ length: 8 }, (_, i) => { const a = r.slice(Math.floor((i * r.length) / 8), Math.floor(((i + 1) * r.length) / 8)); return mean(a.map((x) => x.accuracy)); }) : [];
    return kpi('Accuracy, four weeks', [`${Math.round(mean(r.map((x) => x.accuracy)) * 100)}`, h('small', {}, ' %')], `over ${plural(r.length, 'round')}`, spark(steps, 'Accuracy over the last four weeks')); } },
  reviews: { name: 'Cards', w: 5, h: 4, quiet: true, draw(d) { const due = d.srs.dueNow + d.srs.newAvailable; const week = d.srs.forecast.slice(0, 7); const most = Math.max(1, ...week);
    return h('a', { class: 'kpi-link', href: '#/gym/learn/cards', 'aria-label': `Cards due, ${due}. Open them` }, kpi('Cards due', String(due), due ? d.srs.retention30d == null ? 'Tap to go through them' : `${pct(d.srs.retention30d)} remembered lately` : d.srs.total ? 'All done for now' : 'They come from topics you explore', d.srs.total ? h('div', { class: 'wk-bars', role: 'img', 'aria-label': `Coming back in the next seven days: ${week.join(', ')}` }, week.map((n, i) => h('i', { class: i ? null : 'now', style: { height: `${Math.max(6, (n / most) * 100)}%` } }))) : null)); } },

  five: { name: 'The daily five', w: 8, h: 9, draw(d) { const mine = d.rec.daily[localDateKey()] || []; const won = medal(mine); const plan = todaysFive(undefined, mine); const back = (n) => { const x = new Date(); x.setDate(x.getDate() - n); return localDateKey(x); }; const lead = (new Date().getDay() + 6) % 7; const past = Array.from({ length: 28 + lead + 1 }, (_, i) => back(28 + lead - i)); const some = past.some((k) => d.rec.daily[k]?.length);
    return h('div', { class: 'hm-five' }, h('div', { class: 'hm-covers' }, plan.map((s) => { const r = mine.find((x) => x.gameId === s.gameId); const { meta } = byId(s.gameId); return h('div', { class: 'hm-one', title: meta.name }, gameCover(meta, true), h('span', { class: 'hm-name' }, meta.name), r ? medalPic(medal([r, r, r, r, r]), 'small') : h('span', { class: 'medal small none', 'aria-label': 'Not played yet', role: 'img' })); })),
      some ? h('div', { class: 'hm-weeks', role: 'img', 'aria-label': `The last five weeks: ${past.filter((k) => medal(d.rec.daily[k] || [])).length} medals` }, past.map((k) => { const x = d.rec.daily[k] || []; const m = medal(x); return h('i', { class: `${m || (x.length ? 'part' : 'none')} ${k === localDateKey() ? 'today' : ''}`, title: `${date(k)}: ${m || (x.length ? `${x.length} of 5` : 'not played')}` }); })) : null,
      h('div', { class: 'row' }, h('a', { class: `btn ${won ? '' : 'primary'}`, href: won ? '#/gym/five' : '#/gym/five?go=1' }, won ? `${{ gold: 'Gold', silver: 'Silver', bronze: 'Bronze' }[won]} today. See the days` : mine.length ? `Go on, ${5 - mine.length} left` : 'Play today’s five'), h('span', { class: 'small muted' }, won ? 'A new five tomorrow.' : 'One try each.'))); } },
  path: { name: 'Your next level', w: 5, h: 8, draw(d) { const paths = allPaths(d.rec.rounds); const p = weakest(paths, d.sum.ratings); if (!p) return nothing('Every path is finished.', goTo('See them', '#/gym/train/paths')); const l = p.levels[p.level]; const g = GAMES.find((x) => x.meta.id === p.next).meta;
    return h('div', { class: 'path-mini' }, gameCover(g, true), h('strong', {}, `${SKILL_LABELS[p.skill]}, level ${l.n} of ${LEVELS}`), h('p', { class: 'small muted' }, `${l.have} of ${l.need} good rounds. Next, ${g.name}.`), h('div', { class: 'row' }, h('a', { class: 'btn small primary', href: `#/gym/play/${g.id}?d=${l.n}` }, 'Play'), h('a', { class: 'btn small', href: '#/gym/train/paths' }, 'All paths'))); } },
  stones: { name: 'Milestones', w: 5, h: 8, draw(d) { const all = shelf({ ...d.rec, games: BASE.map((g) => g.meta.id), lessonsAll: LESSONS.length }); const got = all.filter((a) => a.done).sort((a, b) => (b.at || 0) - (a.at || 0)); const near = all.filter((a) => !a.done).sort((a, b) => b.have / b.n - a.have / a.n).slice(0, 3);
    return h('div', { class: 'weak' }, h('p', { class: 'small muted' }, `${got.length} of ${all.length} reached${got[0] ? `. The last one: ${got[0].title}` : ''}`), near.map((a) => h('a', { href: '#/gym/stats/milestones', title: a.text }, h('b', {}, a.title), h('span', { class: 'meter' }, h('div', { style: { width: `${(a.have / a.n) * 100}%` } })), h('span', { class: 'small muted' }, `${a.have} of ${a.n}`)))); } },
  start: { name: 'Train', w: 12, h: 9, quiet: true, draw(d, keep, size) { const done = d.sum.today.ms >= d.goal * 60000; const c = continueAt.get(); const due = d.reminders?.due; const q = d.mix; if (!q?.steps.length) return nothing('Choose what to train.', goTo('Train', '#/gym/train'), 'list'); const row = coverRoom(h('div', { class: 'q-row' }), { least: 4, max: 250 });
    const go = h('button', { class: 'btn primary big-btn', type: 'button', onclick: () => play({ ...q, steps: q.steps.slice() }) }); const paint = () => { fill(go, done ? `Another ${minutesFor(q.steps)} minutes` : `Start, ${minutesFor(q.steps)} minutes`, icon('arrow')); fill(row, q.steps.map((s) => h('div', { class: 'q-tile' }, h('div', { class: 'q-hold' }, stepPicture(s)), h('strong', {}, stepName(s)), h('span', { class: 'label' }, [s.label === stepName(s) ? null : s.label, `${Math.max(1, Math.round(secOf(s) / 60))} min`].filter(Boolean).join(', ')),
      h('span', { class: 'q-do' }, s.kind === 'game' ? iconButton('shuffle', `Another game instead of ${stepName(s)}`, async (e) => { const el = e.currentTarget.closest('.q-tile'); if (!await swapStep(q, q.steps.indexOf(s))) return; if (!calm.matches) await el.animate([{ rotate: 'y 0deg' }, { rotate: 'y 90deg' }], { duration: 140, easing: 'ease-in' }).finished.catch(() => {}); paint(); }, { class: 'icon-btn mini' }) : null, q.steps.length > 1 ? iconButton('close', `Take ${stepName(s)} out`, () => { q.steps.splice(q.steps.indexOf(s), 1); paint(); }, { class: 'icon-btn mini' }) : null)))); row.lay(); }; paint();
    return h('div', { class: `hm-start ${size}` }, h('div', { class: 'hm-text' }, h('h2', {}, done ? 'Goal reached. One more?' : 'Ready when you are'), h('p', { class: 'muted' }, 'Made for today, with more of what you find hard.'), go, h('div', { class: 'row' }, due ? h('a', { class: 'btn small', href: '#/gym/train/checkin' }, `The ${due.time} check-in`) : null, c ? h('a', { class: 'btn small', href: `#${c.path}` }, `Continue: ${c.label}`) : null, h('a', { class: 'btn small', href: '#/gym/train' }, 'Change it'))), row); } },
  trend: { name: 'Minutes', w: 13, h: 9, actions: (d) => { if (since(d) <= 30 || trained(d) < START) return null; const seg = segmented({ label: 'Time', options: [['30', '30 days'], ['90', '90 days'], ['365', 'A year']], value: String(d.range), onChange: (v) => d.setRange(Number(v)) }); return seg; }, draw(d) {
    if (trained(d) < START) return nothing(`Your minutes add up here after ${START} days of training. ${plural(START - trained(d), 'day')} to go.`, TRAIN(), 'line');
    const from = d.days.findIndex((x) => x.ms); const all = from < 0 ? [] : d.days.slice(Math.max(0, Math.min(from, d.days.length - 7), d.days.length - d.range)); /* a week at least, so one day is already a line */ let sum = 0; const data = all.map((x) => ({ label: date(x.date), value: (sum += minutes(x)) })); const active = all.filter((x) => x.games || x.reviews).length;
    return h('div', { class: 'trend-card' }, h('div', { class: 'trend-sum' }, h('span', { class: 'figure' }, fmtMinutes(sum * 60000)), h('span', { class: 'label' }, `added up over ${plural(active, 'active day')}`)), h('div', { class: 'trend-box' }, areaChart(data, { format: (v) => `${v}`, ariaLabel: 'Minutes trained, added up. Arrow keys read a day.' }))); } },
  score: { name: 'Forty score', w: 5, h: 9, draw: (d) => scoreCard(d.score) },
  skills: { name: 'Skills', w: 6, h: 9, draw(d) { const ago = localDateKey(new Date(Date.now() - 30 * 86400000)); const rows = SKILLS.map((k) => { const x = d.sum.ratings[k]; const was = x.history.filter(([t]) => t <= ago).at(-1)?.[1]; return { k, r: x.r, n: x.n, line: x.history.slice(-30).map(([, v]) => v), by: was === undefined || !x.n ? null : Math.round(x.r - was) }; }); const low = [...rows].sort((a, b) => a.r - b.r).slice(0, 2).map((x) => x.k);
    return h('div', { class: 'hm-skills' }, rows.map((x) => h('a', { href: `#/gym/train/skill/${x.k}`, class: low.includes(x.k) ? 'low' : null, title: low.includes(x.k) ? 'One of your two weakest. Tap to train it' : 'Tap to train it' }, h('b', {}, SKILL_LABELS[x.k]), x.line.length > 1 ? spark(x.line, `${SKILL_LABELS[x.k]} over its last rounds`) : h('span', {}), h('span', { class: 'figure' }, x.n ? String(Math.round(x.r)) : '–'), h('span', { class: `label ${x.by > 0 ? 'up' : ''}` }, x.by === null ? '' : x.by > 0 ? `+${x.by}` : x.by < 0 ? `−${-x.by}` : '0')))); } },
  topic: { name: 'Today’s topic', w: 6, h: 9, draw: (d) => (d.topic ? h('div', { class: 'hm-topic' }, h('span', { class: 'label' }, d.topic.domainLabel), h('strong', {}, d.topic.term), h('p', { class: 'muted' }, 'Guess, read, get asked, explain it back. About ten minutes.'), h('div', { class: 'row' }, h('a', { class: 'btn small primary', href: `#/gym/learn/keyword/${d.topic.id}` }, 'Explore it'), h('a', { class: 'btn small', href: '#/gym/learn/map' }, 'The sky'))) : nothing('No topic today.', goTo('Topics', '#/gym/learn/keywords'), 'list')) },
  week: { name: 'Last seven days', w: 5, h: 9, draw: (d) => noWeek(d) ? nothing('Nothing trained this week yet.', TRAIN(), 'bars') : barsChart(d.days.slice(-7).map((x) => ({ label: date(x.date), short: date(x.date, {}), value: minutes(x), detail: `${date(x.date)}: ${plural(x.games, 'round')}` })), { format: (v) => `${v}`, ariaLabel: 'Minutes per day, last seven days' }) },
  days: { name: 'Last 20 weeks', w: 5, h: 9, draw(d) { if (noDays(d)) return nothing('Each day you train gets a square here.', TRAIN(), 'heat'); const lead = (new Date(`${d.days.at(-1).date}T12:00`).getDay() + 6) % 7; const xs = d.days.slice(-(13 * 7 + lead + 1)); const lv = (m) => (!m ? 0 : m < d.goal / 2 ? 1 : m < d.goal ? 2 : m < d.goal * 2 ? 3 : 4); const active = xs.filter((x) => x.games || x.reviews).length;
    return [h('div', { class: 'heat heat-14', role: 'img', 'aria-label': `${active} active days in the last 14 weeks` }, xs.map((x) => h('i', { class: `l${x.ms || !x.reviews ? lv(minutes(x)) : 1}`, title: `${date(x.date)}: ${fmtMinutes(x.ms)}` }))), h('p', { class: 'small muted', style: { margin: '12px 0 0' } }, `${plural(active, 'active day')}. Full colour is twice your goal.`)]; } },
  top: { name: 'Most played', w: 5, h: 9, draw(d) { const t = Object.entries(d.extra.gameCounts).filter(([id]) => id !== 'keyword-session').sort((a, b) => b[1] - a[1]).slice(0, 7); return t.length ? h('div', { class: 'weak' }, t.map(([id, n]) => h('a', { href: `#/gym/play/${id}` }, h('span', { class: 'row', style: { justifyContent: 'space-between' } }, h('b', {}, nameOf(id)), h('span', { class: 'figure' }, String(n))), h('span', { class: 'meter' }, h('div', { style: { width: `${(n / t[0][1]) * 100}%` } }))))) : h('p', { class: 'muted' }, 'Nothing yet.'); } },
};
CARDS.days.name = 'Last 14 weeks';
const FIRST = [['time', 5, 4], ['streak', 5, 4], ['accuracy', 5, 4], ['reviews', 5, 4], ['start', 12, 9], ['five', 8, 9], ['trend', 8, 8, ['week', 'days', 'top']], ['skills', 6, 8, ['score']], ['path', 6, 8, ['topic', 'stones']]].map(([id, w, x, under]) => ({ id, w, h: x, ...(under && { under }) }));

/** The first visit: five games to begin with, and one for every skill. */
function firstTime() {
  const five = todaysFive(); const nine = SKILLS.map((k) => ({ k, g: GAMES.filter((x) => x.meta.skills[0] === k && x.meta.offline !== false).sort((a, b) => a.meta.name.length - b.meta.name.length)[0]?.meta })).filter((x) => x.g);
  const tell = [['play', 'You play', 'About ten minutes a day, games made for thinking.'], ['stats', 'It learns your level', 'Every game gets as hard as you are good.'], ['review', 'It brings things back', 'What you learn returns just before you forget it.']];
  return h('div', { class: 'page wide fills hm-first' }, pageHead('Mind', 'Your first round is one tap away'),
    h('div', { class: 'hm-f1' }, h('section', { class: 'lg-card hm-hero' }, h('h2', {}, 'Your first five'), h('p', { class: 'muted' }, 'Five short games, one try each. They show where you stand.'), h('div', { class: 'hm-covers' }, five.map((s) => { const { meta } = byId(s.gameId); return h('a', { class: 'hm-one', href: `#/gym/play/${meta.id}` }, gameCover(meta, true), h('strong', {}, meta.name), h('span', { class: 'small muted' }, meta.howTo[0])); })), h('a', { class: 'btn primary big-btn', href: '#/gym/five?go=1' }, 'Play the first', icon('arrow'))),
      h('section', { class: 'lg-card hm-tell' }, h('h2', {}, 'What happens here'), tell.map(([ic, t, x]) => h('div', {}, h('span', { class: 'hm-ic' }, icon(ic)), h('div', {}, h('strong', {}, t), h('p', { class: 'muted' }, x)))), h('a', { class: 'btn small', href: '#/gym/chess' }, 'Or learn chess, from the first move'))),
    h('section', { class: 'lg-card hm-nine' }, h('h2', {}, 'Or start with a skill'), h('div', { class: 'tr-path-row' }, nine.map(({ k, g }) => h('a', { class: 'tr-path', href: `#/gym/play/${g.id}`, title: g.blurb }, gameCover(g, true), h('strong', {}, SKILL_LABELS[k]), h('span', { class: 'label' }, g.name))))));
}

export async function renderHome(view) {
  let range = 90; try { range = Number(localStorage.getItem('gym.days')) || 90; } catch { /* fine */ }
  const cards = Object.fromEntries(Object.entries(CARDS).map(([id, c]) => [id, { ...c, part: (d) => [d.range, d.stamp] }]));
  const d = await load(); if (!d.sum.totals.games && !d.days.some((x) => x.reviews || x.practice)) { view.append(firstTime()); return null; } // nothing to count yet
  const board = makeBoard({ id: 'mind-home', cards, first: FIRST }); Object.assign(d, { range, stamp: 0, setRange(n) { d.range = n; try { localStorage.setItem('gym.days', n); } catch { /* fine */ } board.update(d); } });
  view.append(h('div', { class: 'page wide home' }, pageHead('Mind', `${plural(d.sum.totals.games, 'round')} and ${fmtMinutes(d.sum.totals.ms)} of thinking so far.`, board.button), board.el)); board.update(d); return () => board.stop();
}
