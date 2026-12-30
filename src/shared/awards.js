// Mind's shelf of milestones: real things you did, counted from the rounds that are already there.
// Nothing is stored and nothing can be lost: the shelf is worked out again each time.
import { SKILLS } from './game-contract.js';
import { medal } from './daily-five.js';
import { localDateKey } from './rng.js';
import { GOOD } from './paths.js';

const VERSUS = 'chess-engine connect-four nim reversi checkers mancala go9 gomoku hex dots-boxes ultimate-ttt morris battleship quarto backgammon fox-hounds five-dice'.split(' ');
const won = (r) => VERSUS.includes(r.gameId) && r.accuracy >= 1;
const days = (rounds) => { const first = new Map(); for (const r of rounds) { const k = localDateKey(r.at); if (!first.has(k)) first.set(k, r.at); } return [...first].sort((a, b) => a[1] - b[1]); };
const noon = (key) => Date.parse(`${key}T12:00:00`);

/** When the nth thing in a list happened. */
const nth = (list, n) => ({ have: Math.min(n, list.length), n, at: list.length >= n ? list[n - 1] : null });
const of = (pick) => (n) => (x) => nth(x.rounds.filter(pick).map((r) => r.at), n);
const fresh = (key) => (n) => (x) => { const seen = new Set(); return nth(x.rounds.filter((r) => { const k = key(r); if (seen.has(k)) return false; seen.add(k); return true; }).map((r) => r.at), n); };
const inARow = (n) => (x) => { let run = 0; let best = 0; let before = null; let at = null; for (const [k, t] of days(x.rounds)) { run = before && Math.round((noon(k) - noon(before)) / 86400000) === 1 ? run + 1 : 1; before = k; best = Math.max(best, run); if (run >= n && !at) at = t; } return { have: Math.min(n, best), n, at }; };
const hours = (n) => (x) => { let ms = 0; let at = null; for (const r of x.rounds) { ms += r.timeMs || 0; if (ms >= n * 3600000 && !at) at = r.at; } return { have: Math.min(n, Math.floor(ms / 3600000)), n, at }; };
const rated = (n) => (x) => { const hit = SKILLS.flatMap((s) => (x.ratings[s]?.history || []).filter(([, r]) => r >= n).slice(0, 1).map(([d]) => noon(d))).sort((a, b) => a - b); const top = Math.max(...SKILLS.map((s) => (x.ratings[s]?.n ? x.ratings[s].r : 0))); return { have: Math.min(n, Math.max(0, top)), n, at: hit[0] || null }; };
const listed = (key) => (n) => (x) => nth([...x[key]].sort((a, b) => a - b), n);
const five = (ok) => (n) => (x) => nth(Object.values(x.daily).filter((r) => r.length >= 5 && ok(medal(r))).map((r) => Math.max(...r.map((y) => y.at))).sort((a, b) => a - b), n);
const reviews = (n) => (x) => { let sum = 0; let at = null; for (const d of x.reviews) { sum += d.n; if (sum >= n && !at) at = noon(d.date); } return { have: Math.min(n, sum), n, at }; };

const rows = (group, icon, make, list) => list.map(([id, n, title, text]) => ({ id, group, icon, title, text, count: make(n) }));
const one = (group, icon, id, title, text, count) => ({ id, group, icon, title, text, count });
const win = of(won);

export const AWARDS = [
  ...rows('Rounds', 'games', of(() => true), [['r1', 1, 'The first round', 'You began.'], ['r10', 10, 'Ten rounds', 'You know your way around.'], ['r50', 50, 'Fifty rounds', 'Half a hundred.'], ['r100', 100, 'A hundred rounds', 'That’s a habit.'], ['r250', 250, '250 rounds', 'A quarter of a thousand.'], ['r500', 500, '500 rounds', 'Half a thousand.'], ['r1000', 1000, 'A thousand rounds', 'One after another.'], ['r2500', 2500, '2,500 rounds', 'Few get here.']]),
  ...rows('Days', 'calendar', (n) => (x) => nth(days(x.rounds).map(([, t]) => t), n), [['d3', 3, 'Three days', 'Trained on three different days.'], ['d7', 7, 'Seven days', 'A week’s worth of days.'], ['d30', 30, 'Thirty days', 'A month’s worth.'], ['d100', 100, 'A hundred days', 'One hundred days with a round in them.'], ['d250', 250, '250 days', 'More days than not.'], ['d365', 365, 'A year of days', '365 days with a round.']]),
  ...rows('Days', 'review', inARow, [['s7', 7, 'A week in a row', 'Seven days without a gap.'], ['s14', 14, 'Two weeks in a row', 'Fourteen days without a gap.'], ['s30', 30, 'A month in a row', 'Thirty days without a gap.'], ['s100', 100, 'A hundred in a row', 'One hundred days without a gap.']]),
  ...rows('Time', 'clock', hours, [['h1', 1, 'An hour of thinking', 'All of it your own.'], ['h10', 10, 'Ten hours', 'A long day’s worth.'], ['h50', 50, 'Fifty hours', 'More than a working week.'], ['h100', 100, 'A hundred hours', 'Thinking without help.']]),
  ...rows('Looking around', 'maps', fresh((r) => r.gameId), [['g10', 10, 'Ten different games', 'You try things.'], ['g25', 25, '25 different games', 'You’ve seen a few corners.'], ['g50', 50, 'Fifty different games', 'You’ve seen most corners.'], ['g100', 100, 'A hundred different games', 'Most of them.']]),
  one('Looking around', 'maps', 'gall', 'Every game once', 'All that are in the list now.', (x) => { const list = new Set(x.games); return { ...nth([...new Map(x.rounds.filter((r) => list.has(r.gameId)).reverse().map((r) => [r.gameId, r.at])).values()].sort((a, b) => a - b), list.size), ...(list.size ? {} : { at: null }) }; }),
  one('Looking around', 'maps', 'nine', 'All nine skills', 'A round for each one.', fresh((r) => r.skills?.[0])(9)),
  one('Looking around', 'maps', 'nineweek', 'Nine skills in a week', 'Each skill within the same seven days.', (x) => { let best = 0; let at = null; const last = new Map(); for (const r of x.rounds) { last.set(r.skills?.[0], r.at); const n = SKILLS.filter((s) => last.has(s) && r.at - last.get(s) < 7 * 86400000).length; best = Math.max(best, n); if (n === 9 && !at) at = r.at; } return { have: best, n: 9, at }; }),
  one('Against the computer', 'chess', 'w1', 'The first win', 'Against the computer, at any board game.', win(1)),
  one('Against the computer', 'chess', 'w10', 'Ten wins', 'Against the computer.', win(10)), one('Against the computer', 'chess', 'w50', 'Fifty wins', 'Against the computer.', win(50)),
  ...[['go9', 'Go'], ['chess-engine', 'chess'], ['reversi', 'Reversi'], ['checkers', 'checkers'], ['hex', 'Hex'], ['backgammon', 'backgammon'], ['morris', 'Nine Men’s Morris']].map(([id, name]) => one('Against the computer', 'chess', `w-${id}`, `A win at ${name}`, 'The first one.', of((r) => r.gameId === id && won(r))(1))),
  one('Against the computer', 'chess', 'w7', 'A win at level 7', 'Against a computer that plays well.', of((r) => won(r) && r.difficulty >= 7)(1)),
  one('Hard things', 'target', 'l7', 'A good round at level 7', 'In any game.', of((r) => r.difficulty >= 7 && r.performance >= GOOD)(1)), one('Hard things', 'target', 'l10', 'A good round at level 10', 'As hard as it gets.', of((r) => r.difficulty >= 10 && r.performance >= GOOD)(1)),
  one('Hard things', 'target', 'l7x25', '25 good rounds at level 7', 'Hard is normal now.', of((r) => r.difficulty >= 7 && r.performance >= GOOD)(25)),
  one('Hard things', 'target', 'sudoku', 'A hard Sudoku, no hints', 'Level 7 or above, without a hint or a mistake. Counts since version 4.', of((r) => r.gameId === 'sudoku' && r.difficulty >= 7 && r.accuracy >= 1 && r.hints === 0)(1)),
  one('Hard things', 'target', 'logic8', 'A level 8 puzzle, clean', 'A logic puzzle without one mistake.', of((r) => r.skills?.[0] === 'logic' && r.difficulty >= 8 && r.accuracy >= 1)(1)),
  ...rows('Hard things', 'check', of((r) => r.accuracy >= 1), [['p1', 1, 'Not one mistake', 'A round with everything right.'], ['p25', 25, '25 clean rounds', 'Everything right, 25 times.'], ['p100', 100, 'A hundred clean rounds', 'Everything right, a hundred times.']]),
  ...rows('Ratings', 'stats', rated, [['e1400', 1400, 'A skill at 1400', 'The first big step up.'], ['e1600', 1600, 'A skill at 1600', 'Well above where you began.'], ['e1800', 1800, 'A skill at 1800', 'Very few rounds are easy here.']]),
  ...rows('The daily five', 'spark', five(() => true), [['f1', 1, 'The first daily five', 'All five on one day.'], ['f7', 7, 'Seven daily fives', 'All five, seven times.'], ['f30', 30, 'Thirty daily fives', 'All five, thirty times.']]),
  ...rows('The daily five', 'spark', five((m) => m === 'gold'), [['gold1', 1, 'A gold day', 'Better than your own average.'], ['gold10', 10, 'Ten gold days', 'Better than yourself, ten times.']]),
  ...rows('Learning', 'learn', listed('keywords'), [['k1', 1, 'The first keyword', 'One topic opened.'], ['k25', 25, '25 keywords', '25 topics opened.'], ['k100', 100, 'A hundred keywords', 'A small encyclopedia.']]),
  ...rows('Learning', 'review', reviews, [['c50', 50, 'Fifty reviews', 'Cards you kept from fading.'], ['c500', 500, '500 reviews', 'They stay now.']]),
  one('Learning', 'video', 'v1', 'Watched and remembered', 'A video, with its recall questions.', listed('watched')(1)),
  one('Chess lessons', 'chess', 'a1', 'The first chess lesson', 'In the Academy.', (x) => ({ have: Math.min(1, x.lessons), n: 1, at: null, done: x.lessons >= 1 })), one('Chess lessons', 'chess', 'a10', 'Ten chess lessons', 'In the Academy.', (x) => ({ have: Math.min(10, x.lessons), n: 10, at: null, done: x.lessons >= 10 })), one('Chess lessons', 'chess', 'aall', 'The whole Academy', 'Every lesson.', (x) => ({ have: x.lessons, n: x.lessonsAll, at: null, done: x.lessonsAll > 0 && x.lessons >= x.lessonsAll })),
  one('Small ones', 'sun', 'early', 'Before seven', 'A round while the house is asleep.', of((r) => { const t = new Date(r.at).getHours(); return t >= 4 && t < 7; })(1)),
  one('Small ones', 'review', 'back', 'Back again', 'A round after two weeks away.', (x) => nth(x.rounds.filter((r, i) => i && r.at - x.rounds[i - 1].at >= 14 * 86400000).map((r) => r.at), 1)),
  one('Small ones', 'heart', 'same25', 'A favourite', 'The same game, 25 times.', (x) => { const n = new Map(); let at = null; let best = 0; for (const r of x.rounds) { const k = (n.get(r.gameId) || 0) + 1; n.set(r.gameId, k); best = Math.max(best, k); if (k === 25 && !at) at = r.at; } return { have: Math.min(25, best), n: 25, at }; }),
];

/** Everything on the shelf: { …award, have, n, at, done }. */
export function shelf(records) {
  const x = { rounds: [], ratings: {}, daily: {}, keywords: [], watched: [], reviews: [], lessons: 0, lessonsAll: 0, games: [], ...records };
  x.rounds = [...x.rounds].sort((a, b) => a.at - b.at);
  return AWARDS.map(({ count, ...a }) => { const c = count(x); return { ...a, ...c, done: c.done ?? c.at !== null }; });
}

/** What this round finished, for one quiet line under its result. */
export const reachedBy = (records, at) => shelf(records).filter((a) => a.done && a.at === at);
