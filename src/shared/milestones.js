// Quiet milestones for a habit, and one thing to know after a missed day.
export const MARKS = [7, 21, 50, 100, 365];
const SAY = { 7: 'One week.', 21: 'Three weeks. It’s getting easier.', 50: 'Fifty times in a row.', 100: 'One hundred in a row.', 365: 'A whole year.' };

/** run: { n, unit }. The words for a run that has just reached a mark, or null. Only for runs in days. */
export const milestone = (run) => (run.unit === 'day' && SAY[run.n]) || null;
export const nextMark = (n) => MARKS.find((m) => m > n) ?? Math.ceil((n + 1) / 365) * 365;

/** One missed day after a run: it's the second one that counts. last7: oldest first, today last. */
export const onceMissed = (h) => h.rule.freq === 'daily' && (h.rule.every || 1) === 1 && !h.done && !h.last7.at(-2) && Boolean(h.last7.at(-3) && h.last7.at(-4));
