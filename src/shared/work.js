// Work: the words for a job application, and where it stands. Pure, used by both sides.
import { addDays, daysBetween } from './recurrence.js';

export const STAGES = [['saved', 'Saved'], ['applied', 'Applied'], ['screening', 'Screening'], ['interview', 'Interview'], ['offer', 'Offer']];
export const ENDS = [['accepted', 'Accepted'], ['rejected', 'Rejected'], ['silent', 'No answer'], ['withdrew', 'I withdrew']];
const NAMES = Object.fromEntries([...STAGES, ...ENDS]);
export const ORDER = STAGES.map(([id]) => id);
export const isStage = (s) => s in NAMES;
export const isEnd = (s) => ENDS.some(([id]) => id === s);
export const stageName = (s) => NAMES[s] || s;

export const MODES = [['office', 'Office'], ['hybrid', 'Hybrid'], ['remote', 'Remote']];
export const TYPES = [['full', 'Full time'], ['part', 'Part time'], ['contract', 'Contract'], ['intern', 'Internship']];
export const PER = [['hour', 'an hour'], ['day', 'a day'], ['month', 'a month'], ['year', 'a year']];
export const SOURCES = ['LinkedIn', 'Indeed', 'Company site', 'Referral', 'Recruiter', 'Job board', 'Email'];
export const REASONS = {
  rejected: ['No reason given', 'Someone else fitted better', 'Experience', 'A skill was missing', 'Pay', 'Place or permit', 'Position closed'],
  withdrew: ['Pay', 'Place', 'Not the right job', 'Took another job', 'It took too long'],
};
export const TALKS = [['call', 'Phone call'], ['video', 'Video call'], ['person', 'In person'], ['test', 'Test or task']];
export const HAVE = [['yes', 'Have it'], ['partly', 'Partly'], ['no', 'Missing']];
const label = (list, id) => list.find(([k]) => k === id)?.[1] || '';
export const modeName = (m) => label(MODES, m);
export const typeName = (t) => label(TYPES, t);
export const talkName = (t) => label(TALKS, t) || 'Interview';

const figure = (n) => (n >= 10000 ? `${Number((n / 1000).toFixed(1))}k` : new Intl.NumberFormat('en').format(n));
/** "€ 45k to 55k a year", or nothing when the ad didn't say. */
export function payText({ min, max, cur, per } = {}) {
  if (min == null && max == null) return '';
  const what = min != null && max != null && min !== max ? `${figure(min)} to ${figure(max)}` : max != null && min == null ? `up to ${figure(max)}` : figure(min ?? max);
  return [cur, what, label(PER, per)].filter(Boolean).join(' ');
}

/**
 * The steps that count, from everything that was ever moved. Going back to an earlier stage takes the later ones out
 * (it was a mistake, or they changed their mind), and an answer after "No answer" takes that away.
 * moves: [{ id, stage, date, reason, at }]
 */
export function steps(moves) {
  const out = [];
  for (const m of [...moves].sort((a, b) => a.date.localeCompare(b.date) || a.at - b.at)) {
    if (out.length && isEnd(out.at(-1).stage)) out.pop();
    if (!isEnd(m.stage)) while (out.length && ORDER.indexOf(out.at(-1).stage) >= ORDER.indexOf(m.stage)) out.pop();
    out.push(m);
  }
  return out;
}

/** What follows from the steps: { stage, since, appliedOn, reached, answeredOn, open } */
export function standing(moves) {
  const path = steps(moves); const last = path.at(-1); const sent = path.find((m) => m.stage !== 'saved'); // straight from saved to an interview: they found you
  const real = path.filter((m) => !isEnd(m.stage));
  const appliedOn = sent && !(isEnd(sent.stage) && real.at(-1)?.stage === 'saved') ? sent.date : null; // given up before applying: never sent
  const answer = appliedOn ? path.find((m) => m.stage !== 'saved' && m.stage !== 'applied' && !['silent', 'withdrew'].includes(m.stage)) : null;
  return { path, stage: last?.stage || 'saved', since: last?.date || null, appliedOn, reached: real.at(-1)?.stage || 'saved', answeredOn: answer?.date || null, open: Boolean(last) && !isEnd(last.stage), reason: last?.reason || '' };
}

export const RULES = { followDays: 7, silentDays: 30, thanks: true, dayBefore: true, before: 60, inLife: true, currency: '' };
/** What an application needs from you now, or null. job: { stage, since, open, talks, log, quietUntil } */
export function due(job, today, rules = RULES) {
  if (!job.open || job.stage === 'saved') return null;
  if (job.quietUntil && job.quietUntil > today) return null;
  const after = (from) => daysBetween(from, today); const done = job.talks.filter((t) => t.date < today); const last = done.map((t) => t.date).sort().at(-1);
  if (job.talks.some((t) => t.date >= today)) return null; // there's a date: nothing to chase
  if (rules.thanks && last && after(last) <= 4 && !job.log.some((l) => l.kind === 'thanks' && l.date >= last)) return { kind: 'thanks', on: last, days: after(last) };
  const theirs = [job.since, last, ...job.log.filter((l) => l.kind === 'reply').map((l) => l.date)].filter(Boolean).sort().at(-1);
  if (rules.silentDays && after(theirs) >= rules.silentDays && job.stage !== 'offer') return { kind: 'silent', on: theirs, days: after(theirs) };
  const mine = job.log.filter((l) => l.kind === 'followup' && l.date >= theirs).map((l) => l.date).sort(); const from = mine.at(-1) || theirs;
  if (rules.followDays && mine.length < 2 && after(from) >= rules.followDays) return { kind: 'followup', on: from, days: after(from), n: mine.length };
  return null;
}
/**
 * The one thing to do next, or what it's waiting for. One rule for the board, the job's page and the reports.
 * kind: offer, thanks, closing, followup, silent, talk (there's a date), apply (saved, not sent), wait (nothing to do until `on`)
 */
export function nextStep(job, today, rules = RULES) {
  if (!job.open) return null; const talk = job.talks.filter((t) => t.date >= today).sort((a, b) => `${a.date}${a.time || '99'}`.localeCompare(`${b.date}${b.time || '99'}`))[0];
  if (job.stage === 'offer') return { kind: 'offer', on: job.deadline && job.deadline >= today ? job.deadline : null, days: daysBetween(job.since, today) };
  if (talk) return { kind: 'talk', on: talk.date, id: talk.id, days: daysBetween(today, talk.date), left: talk.prep.filter((p) => !p.done && !p.k).length };
  const d = due(job, today, rules); if (d) return d;
  if (job.stage === 'saved') return job.deadline && job.deadline >= today && daysBetween(today, job.deadline) <= 7 ? { kind: 'closing', on: job.deadline, days: daysBetween(today, job.deadline) } : { kind: 'apply', on: job.deadline && job.deadline >= today ? job.deadline : null, over: Boolean(job.deadline && job.deadline < today) };
  const heard = [job.since, ...job.talks.map((t) => t.date), ...job.log.filter((l) => ['reply', 'followup'].includes(l.kind)).map((l) => l.date)].filter(Boolean).sort().at(-1); const mine = job.log.filter((l) => l.kind === 'followup').length;
  const n = mine < 2 && rules.followDays ? rules.followDays : rules.silentDays; const on = n ? addDays(heard, n) : null;
  return { kind: 'wait', on: [on, job.quietUntil].filter(Boolean).sort().at(-1) || null, days: daysBetween(job.since, today) };
}
/** What asks for you today, the most pressing first: 0 to 5. null: it can wait. */
export const pressing = (s) => { const i = s ? ['offer', 'thanks', 'closing', 'followup', 'silent', 'talk'].indexOf(s.kind) : -1; return i < 0 || (s.kind === 'closing' && s.days > 3) || (s.kind === 'talk' && s.days > 1) ? null : i; };
/** How well you fit, from your own answers. null until you gave one. */
export function fitOf(wants) { const said = wants.filter((w) => w.have); if (!said.length) return null; const yes = wants.filter((w) => w.have === 'yes').length; const partly = wants.filter((w) => w.have === 'partly').length; return { yes, partly, n: wants.length, share: (yes + partly / 2) / wants.length }; }

export const DUE = { thanks: ['Say thank you', 'You spoke with them'], followup: ['Follow up', 'No word for'], silent: ['Still nothing', 'No word for'] };

/** "Acme, Inc." and "ACME" are the same company. */
export const plainName = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/\b(inc|llc|ltd|gmbh|corp|corporation|company|co|sa|s a|srl|s r l|ag|bv|plc|limited)\b/g, ' ').replace(/\s+/g, ' ').trim();
