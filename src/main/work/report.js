// What your applications say, taken together. Pure: the jobs in, the numbers out. Nothing is stored.
// A rate from a handful of applications is mostly luck, so every group says how many it stands on and `enough` says when to believe it.
const { addDays, daysBetween, weekStart, weekday } = require('../../shared/recurrence.js');
const { ORDER, stageName, modeName } = require('../../shared/work.js');
const { skillsIn } = require('./skills');

const FEW = 10; const GROUP = 5;
const at = (s) => ORDER.indexOf(s);
const middle = (xs) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2); };

/** Did they answer, did it come to an interview, was there an offer. */
const facts = (j) => ({ answered: Boolean(j.answeredOn), talked: at(j.reached) >= at('interview'), offered: at(j.reached) >= at('offer') || j.stage === 'accepted' });
function rates(jobs) { const f = jobs.map(facts); const n = jobs.length; const c = (k) => f.filter((x) => x[k]).length; return { n, answered: c('answered'), talked: c('talked'), offered: c('offered'), enough: n >= GROUP }; }

/** For the flow picture: [{ from, to, n }]. Every application starts at Applied and ends somewhere, "waiting" included. */
function flows(jobs) {
  const m = new Map(); const put = (a, b) => m.set(`${a}>${b}`, (m.get(`${a}>${b}`) || 0) + 1);
  for (const j of jobs) {
    let from = 'applied'; for (const s of j.path) { if (['saved', 'applied'].includes(s.stage)) continue; put(from, s.stage); from = s.stage; }
    if (j.open) put(from, 'waiting');
  }
  return [...m].map(([k, n]) => { const [from, to] = k.split('>'); return { from, to, n }; });
}

function group(jobs, by) {
  const m = new Map(); for (const j of jobs) { const k = by(j); if (!k) continue; if (!m.has(k)) m.set(k, []); m.get(k).push(j); }
  return [...m].map(([name, xs]) => ({ name, ...rates(xs) })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
}

function report(all, { today, from = null }) {
  const jobs = all.filter((j) => j.appliedOn && (!from || j.appliedOn >= from)); const r = rates(jobs);
  const no = jobs.filter((j) => j.stage === 'rejected').sort((a, b) => b.since.localeCompare(a.since)); const count = (xs) => [...xs.reduce((m, x) => m.set(x, (m.get(x) || 0) + 1), new Map())].map(([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n);
  const waits = jobs.filter((j) => j.answeredOn).map((j) => daysBetween(j.appliedOn, j.answeredOn));
  // the last twelve weeks, or from the first application on when that's shorter ago
  const first = jobs.map((j) => j.appliedOn).sort()[0]; const now = weekStart(today); const span = first ? Math.min(12, Math.max(4, daysBetween(weekStart(first), now) / 7 + 1)) : 0;
  const weeks = Array.from({ length: span }, (_, i) => { const start = addDays(now, -7 * (span - 1 - i)); const end = addDays(start, 6); return { start, n: jobs.filter((j) => j.appliedOn >= start && j.appliedOn <= end).length }; });
  const asked = new Map(); // every job counts a skill once, with the best answer you gave there
  for (const j of all.filter((x) => !from || (x.appliedOn || x.since) >= from)) {
    const mine = new Map(); const rank = { yes: 3, partly: 2, no: 1 };
    for (const w of j.wants) for (const s of skillsIn(w.text)) if (!mine.has(s) || (rank[w.have] || 0) > (rank[mine.get(s)] || 0)) mine.set(s, w.have);
    for (const [s, have] of mine) { const a = asked.get(s) || { name: s, n: 0, yes: 0, partly: 0, no: 0 }; a.n++; if (have) a[have]++; asked.set(s, a); }
  }
  const skills = [...asked.values()].sort((a, b) => b.n - a.n || b.no - a.no || a.name.localeCompare(b.name));
  return {
    today, from, ...r, enough: r.n >= FEW, need: Math.max(0, FEW - r.n), saved: all.filter((j) => j.stage === 'saved').length, waiting: jobs.filter((j) => j.open).length, accepted: jobs.filter((j) => j.stage === 'accepted').length, silent: jobs.filter((j) => j.stage === 'silent').length, days: middle(waits), answers: waits.length, waits: [...waits].sort((a, b) => a - b),
    byDay: jobs.filter((j) => j.answeredOn).reduce((a, j) => { a[(weekday(j.answeredOn) + 6) % 7]++; return a; }, [0, 0, 0, 0, 0, 0, 0]), // Monday first
    reached: ['applied', 'screening', 'interview', 'offer'].map((s) => ({ id: s, name: stageName(s), n: jobs.filter((j) => at(j.reached) >= at(s) || s === 'applied' || j.stage === 'accepted').length })), 
    flows: flows(jobs), weeks,
    no: { n: no.length, stages: ORDER.filter((s) => s !== 'saved').map((s) => ({ id: s, name: stageName(s), n: no.filter((j) => j.reached === s || (s === 'applied' && j.reached === 'saved')).length })).filter((x) => x.n), reasons: count(no.map((j) => j.reason).filter(Boolean)), list: no.slice(0, 200).map((j) => ({ id: j.id, company: j.company, title: j.title, at: stageName(j.reached === 'saved' ? 'applied' : j.reached), on: j.since, days: daysBetween(j.appliedOn, j.since), reason: j.reason })) },
    ahead: jobs.filter((j) => (j.open && at(j.stage) > at('applied')) || j.stage === 'accepted').sort((a, b) => at(b.reached) - at(a.reached) || b.since.localeCompare(a.since)).map((j) => ({ id: j.id, company: j.company, title: j.title, stage: j.stage, name: stageName(j.stage), on: j.since })),
    groups: { source: group(jobs, (j) => j.source), cv: group(jobs, (j) => j.cv), mode: group(jobs, (j) => modeName(j.mode)) },
    skills: skills.slice(0, 40), missing: skills.filter((s) => s.no || s.partly).sort((a, b) => b.no + b.partly / 2 - (a.no + a.partly / 2) || b.n - a.n).slice(0, 12),
  };
}
module.exports = { report, flows, FEW, GROUP };
