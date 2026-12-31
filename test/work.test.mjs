// Work: where a job stands, what it needs from you, the reports, reading adverts, CSV files, reminders. Names are made up.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { steps, standing, due, payText, plainName, nextStep, pressing, fitOf, RULES } from '../src/shared/work.js';
import { layoutFlow } from '../src/renderer/work/flow.js';

const require = createRequire(import.meta.url);
const { LifeDb } = require('../src/main/life/db.js'); const { Work } = require('../src/main/work/work.js'); const ad = require('../src/main/work/ad.js'); const csv = require('../src/main/work/csv.js'); const { readLink, isInside } = require('../src/main/work/link.js'); const { registerWorkIpc } = require('../src/main/work/ipc.js');
const NOW = '2026-06-17T10:00'; // a Wednesday
function make(t, when = NOW) { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'work-')); const clock = { now: new Date(when).getTime() }; const life = new LifeDb(dir); const w = new Work({ life, now: () => clock.now }); t.after(() => { life.close?.(); fs.rmSync(dir, { recursive: true, force: true }); }); return { w, clock, life, dir }; }
const mv = (...xs) => xs.map(([stage, date], i) => ({ id: String(i), stage, date, reason: '', at: i }));

test('steps: going back takes the later ones out, and an answer takes “No answer” away', () => {
  const names = (m) => steps(m).map((x) => x.stage).join();
  assert.equal(names(mv(['applied', '2026-05-01'], ['screening', '2026-05-05'], ['interview', '2026-05-09'], ['screening', '2026-05-10'])), 'applied,screening');
  assert.equal(names(mv(['applied', '2026-05-01'], ['silent', '2026-06-01'], ['screening', '2026-06-03'])), 'applied,screening');
  assert.equal(names(mv(['saved', '2026-05-01'], ['applied', '2026-05-01'])), 'saved,applied');
});
test('standing: when it was sent, how far it came, when they answered', () => {
  const s = standing(mv(['saved', '2026-05-01'], ['applied', '2026-05-03'], ['interview', '2026-05-10'], ['rejected', '2026-05-20']));
  assert.deepEqual([s.stage, s.appliedOn, s.reached, s.answeredOn, s.open], ['rejected', '2026-05-03', 'interview', '2026-05-10', false]);
  assert.equal(standing(mv(['saved', '2026-05-01'], ['withdrew', '2026-05-02'])).appliedOn, null, 'given up before applying was never sent');
  assert.equal(standing(mv(['applied', '2026-05-01'], ['silent', '2026-06-01'])).answeredOn, null, 'silence is no answer');
});
test('due: follow up twice at most, thank them, then suggest no answer', () => {
  const job = (o) => ({ stage: 'applied', open: true, since: '2026-06-01', talks: [], log: [], quietUntil: null, ...o });
  assert.equal(due(job(), '2026-06-07'), null); assert.equal(due(job(), '2026-06-08').kind, 'followup');
  const wrote = (...d) => d.map((date) => ({ kind: 'followup', date }));
  assert.equal(due(job({ log: wrote('2026-06-08') }), '2026-06-14'), null); assert.equal(due(job({ log: wrote('2026-06-08') }), '2026-06-15').n, 1); assert.equal(due(job({ log: wrote('2026-06-08', '2026-06-15') }), '2026-06-25'), null, 'not a third time');
  assert.equal(due(job(), '2026-07-01').kind, 'silent'); assert.equal(due(job({ quietUntil: '2026-07-08' }), '2026-07-01'), null); assert.equal(due(job({ stage: 'offer' }), '2026-07-20').kind, 'followup');
  assert.equal(due(job({ talks: [{ date: '2026-06-20' }] }), '2026-06-15'), null, 'with a date there’s nothing to chase');
  assert.equal(due(job({ talks: [{ date: '2026-06-14' }] }), '2026-06-15').kind, 'thanks'); assert.equal(due(job({ talks: [{ date: '2026-06-14' }], log: [{ kind: 'thanks', date: '2026-06-14' }] }), '2026-06-15'), null);
  assert.equal(due(job({ log: [{ kind: 'reply', date: '2026-06-10' }] }), '2026-06-15'), null, 'they wrote: the wait starts again'); assert.equal(due(job(), '2026-06-20', { ...RULES, followDays: 0 }), null); assert.equal(due(job({ stage: 'saved' }), '2026-09-01'), null);
});
test('words: pay, and companies written in two ways', () => {
  assert.equal(payText({ min: 2400, max: 3100, cur: '$', per: 'month' }), '$ 2,400 to 3,100 a month'); assert.equal(payText({}), ''); assert.equal(plainName('Fern & Co, Inc.'), plainName('FERN')); assert.notEqual(plainName('Fern'), plainName('Fernando'));
});

test('jobs: added, moved, taken back, deleted and brought back, with everything in them', (t) => {
  const { w, clock } = make(t); const id = w.add({ company: 'Blue Harbor, Inc.', title: 'Data analyst', url: 'https://jobs.example.com/1?utm_source=x', wants: ['SQL', 'Advanced Excel', 'sql'] });
  assert.equal(w.job(id).stage, 'applied'); assert.equal(w.job(id).since, '2026-06-17'); assert.equal(w.job(id).wants.length, 2, 'the same line once');
  assert.ok(w.like({ company: 'BLUE HARBOR', title: 'data analyst' })[0].same); assert.ok(!w.like({ company: 'Blue Harbor', title: 'Cook' })[0].same);
  const m = w.move(id, 'interview', { date: '2026-06-01' }); assert.equal(w.job(id).since, '2026-06-17', 'a step can’t come before the last one'); assert.ok(w.undoMove(m)); assert.equal(w.job(id).stage, 'applied'); assert.equal(w.undoMove(w.job(id).path[0].id), false, 'the only step stays');
  w.want(w.job(id).wants[1].id, 'yes'); const two = w.add({ company: 'Fern', title: 'Office', wants: ['Excel'] }); assert.equal(w.job(two).wants[0].have, 'yes', 'answered once, known the next time');
  w.edit(id, { wants: ['Advanced Excel', 'Python'] }); assert.deepEqual(w.job(id).wants.map((x) => [x.text, x.have]), [['Advanced Excel', 'yes'], ['Python', null]]);
  w.remove(id); assert.throws(() => w.job(id)); assert.equal(w.page().jobs.length, 1); w.restore(id); assert.equal(w.job(id).wants.length, 2);
  assert.throws(() => w.add({ company: '', title: 'x' })); assert.throws(() => w.add({ company: 'x', title: 'y', url: 'javascript:alert(1)' })); assert.equal(w.page().jobs.length, 2);
  w.remove(id); clock.now += 31 * 86400000; new Work({ life: w.life, now: () => clock.now }); assert.equal(w.removed().length, 0, 'gone for good after 30 days');
});
test('interviews: move the job on, show in Life’s calendar, and can be deleted and put back', (t) => {
  const { w } = make(t); const id = w.add({ company: 'Fern', title: 'Office', date: '2026-06-10' }); const r = w.saveTalk(id, { kind: 'video', date: '2026-06-18', time: '14:30', minutes: 45 });
  assert.equal(r.moved.stage, 'interview'); assert.equal(w.job(id).stage, 'interview'); assert.ok(w.job(id).talks[0].prep.length > 2); w.editTalk(r.id, { how: 3 }); assert.equal(w.job(id).talks[0].minutes, 45);
  assert.deepEqual(w.events('2026-06-18', '2026-06-18').map((e) => [e.title, e.time, e.durationMin]), [['Video call: Fern', '14:30', 45]]); w.setRules({ inLife: false }); assert.deepEqual(w.events('2026-06-18', '2026-06-18'), []);
  const gone = w.removeTalk(r.id); assert.equal(w.talks().next.length, 0); w.restoreTalk(gone); assert.equal(w.talks().next[0].how, 3); assert.equal(w.saveTalk(id, { kind: 'call', date: '2026-06-19' }).moved, null, 'a call doesn’t move it back');
});
test('reminders: the evening before, an hour ahead, and one a day for the rest, never at the weekend', (t) => {
  const { w, clock } = make(t); const id = w.add({ company: 'Fern', title: 'Office', date: '2026-06-01' }); const keys = () => w.items().map((x) => x.key.split(':')[0]).sort().join();
  assert.equal(keys(), 'chase'); const [c] = w.items(); assert.match(c.title, /Follow up with Fern/); assert.ok(c.away); c.told(); assert.equal(w.items().length, 1, 'the same day it stays'); clock.now += 86400000; assert.equal(w.items().length, 0, 'said once is enough');
  w.add({ company: 'Quill', title: 'Support', date: '2026-06-05' }); assert.equal(keys(), 'chase'); clock.now = new Date('2026-06-20T10:00').getTime(); assert.equal(w.items().length, 0, 'Saturday');
  clock.now = new Date('2026-06-23T10:00').getTime(); w.saveTalk(id, { kind: 'call', date: '2026-06-24', time: '09:00' }); assert.ok(keys().includes('talkday')); clock.now = new Date('2026-06-24T08:00').getTime(); const now = w.items().find((x) => x.key.startsWith('talk:')); assert.equal(now.at, clock.now); assert.equal(now.done[0], 'talk');
});
test('report: every application ends in one place, rates wait for ten, groups for five', (t) => {
  const { w } = make(t); const add = (c, from, ...m) => { const id = w.add({ company: c, title: 'Analyst', date: from, source: c < 'F' ? 'LinkedIn' : 'Referral', wants: ['Power BI'] }); for (const [s, d, reason] of m) w.move(id, s, { date: d, reason }); return id; };
  add('A', '2026-04-01', ['rejected', '2026-04-05', 'Pay']); add('B', '2026-04-02', ['screening', '2026-04-08'], ['rejected', '2026-04-20', 'Experience']); add('C', '2026-04-03', ['silent', '2026-05-10']); add('D', '2026-06-01'); let r = w.report();
  assert.equal(r.enough, false); assert.equal(r.need, 6); assert.deepEqual([r.n, r.answered, r.no.n, r.silent, r.waiting], [4, 2, 2, 1, 1]);
  assert.equal(r.flows.filter((f) => f.from === 'applied').reduce((s, f) => s + f.n, 0), r.n, 'all of them leave “applied”'); const ends = r.flows.filter((f) => ['waiting', 'rejected', 'silent', 'withdrew', 'accepted'].includes(f.to)).reduce((s, f) => s + f.n, 0); assert.equal(ends, r.n, 'and all of them arrive');
  assert.deepEqual(r.no.stages.map((s) => [s.id, s.n]), [['applied', 1], ['screening', 1]]); assert.deepEqual(r.no.reasons.map((x) => x.name).sort(), ['Experience', 'Pay']); assert.equal(r.groups.source[0].enough, false); assert.equal(r.days, 5);
  w.add({ company: 'Saved only', title: 'x', stage: 'saved' }); r = w.report(); assert.equal(r.n, 4); assert.equal(r.saved, 1); for (const c of ['E', 'G', 'H', 'I', 'J', 'K']) add(c, '2026-06-02', ['offer', '2026-06-10']); r = w.report(); assert.ok(r.enough && r.groups.source.every((g) => g.enough)); assert.equal(w.report('month').n, 7); assert.equal(r.skills[0].n, 10);
});
test('flow picture: nothing outside, nothing lost', () => {
  const flows = [{ from: 'applied', to: 'screening', n: 5 }, { from: 'applied', to: 'rejected', n: 4 }, { from: 'applied', to: 'silent', n: 9 }, { from: 'screening', to: 'offer', n: 1 }, { from: 'screening', to: 'waiting', n: 4 }, { from: 'offer', to: 'accepted', n: 1 }];
  for (const [W, H] of [[900, 300], [420, 160]]) { const { nodes, bands } = layoutFlow(flows, W, H); assert.equal(bands.length, flows.length); assert.equal(nodes.find((n) => n.id === 'applied').n, 18); for (const n of nodes) assert.ok(n.x >= 0 && n.x + n.w <= W && n.y >= 0 && n.y + n.h <= H + 0.5, `${n.id} at ${W}×${H}: ${JSON.stringify(n)}`); for (const b of bands) assert.ok([b.x0, b.y0, b.x1, b.y1, b.w].every(Number.isFinite)); }
  assert.deepEqual(layoutFlow([], 300, 200), { nodes: [], bands: [] });
});

const POSTING = { '@type': 'JobPosting', title: 'Support engineer &amp; writer', hiringOrganization: { name: 'Quill Systems' }, jobLocation: { address: { addressLocality: 'Heredia', addressCountry: 'CR' } }, employmentType: 'FULL_TIME', jobLocationType: 'TELECOMMUTE', baseSalary: { currency: 'USD', value: { minValue: 2000, maxValue: 2600, unitText: 'MONTH' } }, description: '<p>We help.</p><h3>Requirements</h3><ul><li>Fluent English</li><li>SQL</li></ul><h3>Benefits</h3><ul><li>Fruit</li></ul><script>alert(1)</script>' };
const inPage = (x) => JSON.stringify(x).replaceAll('<', '\\u003c'); // as pages write it, or its own </script> would end it
test('adverts: the structured part of a page, plain text in two languages, and neither guesses', () => {
  const r = ad.readPage(`<html><script type="application/ld+json">${inPage({ '@graph': [{ '@type': 'WebSite' }, POSTING] })}</script></html>`, 'https://jobs.example.com/9');
  assert.ok(r.ok); assert.deepEqual([r.title, r.company, r.mode, r.type, r.pay.min, r.pay.per], ['Support engineer & writer', 'Quill Systems', 'remote', 'full', 2000, 'month']); assert.deepEqual(r.wants, ['Fluent English', 'SQL']); assert.ok(!/alert|</.test(r.ad));
  const s = ad.readText('Puesto: Analista\nEmpresa: Datos SA\nUbicación: Heredia\nRequisitos\n- Inglés\n- Excel\nOfrecemos\n- Seguro'); assert.deepEqual([s.title, s.company, s.place, s.wants.length], ['Analista', 'Datos SA', 'Heredia', 2]);
  assert.ok(!ad.readPage('<html><title>Sign in</title><body>Please sign in</body></html>', 'https://jobs.example.com/9').ok); assert.doesNotThrow(() => ad.readPage('<script type="application/ld+json">{broken', 'https://jobs.example.com/9'));
});
test('links: read once, only from outside, and a page that refuses is said so', async () => {
  const page = (o = {}) => ({ ok: true, status: 200, url: 'https://jobs.example.com/9', headers: new Map([['content-type', 'text/html']]), text: async () => `<script type="application/ld+json">${inPage(POSTING)}</script>`, ...o }); let asked = 0; const f = (o) => ({ fetch: async (_u, opts) => { asked++; assert.equal(opts.credentials, 'omit'); return page(o); } });
  assert.equal((await readLink('https://jobs.example.com/9', f())).company, 'Quill Systems'); assert.equal(asked, 1);
  for (const u of ['http://jobs.example.com/9', 'https://192.168.0.1/x', 'https://printer.local/x', 'https://localhost/x']) assert.equal((await readLink(u, f())).ok, false, u); assert.equal(asked, 1, 'none of these was opened'); assert.ok(isInside('[::1]') && !isInside('jobs.example.com'));
  assert.equal((await readLink('https://jobs.example.com/9', f({ url: 'https://10.0.0.2/a' }))).ok, false, 'nor where it leads'); assert.match((await readLink('https://www.linkedin.com/jobs/view/1', f({ ok: false, status: 999 }))).why, /LinkedIn/); assert.match((await readLink('https://jobs.example.com/9', { ...f(), allowed: () => 'Offline mode is on.' })).why, /Offline/); await assert.rejects(readLink('hello', f()));
});
test('csv: out and in again is the same, other people’s columns, and no formulas', (t) => {
  const { w } = make(t); const cv = w.saveCv({ name: 'Short' }); const a = w.add({ company: '=HYPERLINK("x")', title: 'Lead, "nights"', date: '2026-06-01', cvId: cv.id || cv, wants: ['SQL', 'Excel'], notes: 'two\nlines', pay: { min: 10, max: 12, cur: '$', per: 'hour' } }); w.want(w.job(a).wants[0].id, 'no'); w.move(a, 'rejected', { date: '2026-06-09', reason: 'Pay' });
  const text = csv.toCsv(w.all()); assert.ok(text.includes(`'=HYPERLINK`)); const [j] = csv.fromCsv(text).jobs; assert.deepEqual([j.company, j.title, j.stage, j.applied, j.date, j.reason, j.cv, j.wants.join(), j.missing.join()], ['=HYPERLINK("x")', 'Lead, "nights"', 'rejected', '2026-06-01', '2026-06-09', 'Pay', 'Short', 'SQL,Excel', 'SQL']);
  const o = csv.fromCsv('Company Name;Position;Status;Date Applied\nFern;Clerk;Phone screen;3/14/2026\nQuill;Agent;Ghosted;4/2/2026\n;;;\n'); assert.deepEqual(o.jobs.map((x) => [x.stage, x.applied]), [['screening', '2026-03-14'], ['silent', '2026-04-02']], 'one date decides for all'); assert.throws(() => csv.fromCsv('a,b\n1,2')); assert.throws(() => csv.fromCsv(''));
});
test('bringing in a list: shown first, no doubles, and it can be undone', async (t) => {
  const { w } = make(t); const h = {}; let safe = 0; let opened = null; w.add({ company: 'Fern', title: 'Clerk', date: '2026-03-14' });
  registerWorkIpc({ ipcMain: { handle: (n, f) => { h[n] = (...a) => f(null, ...a); } }, work: w, net: {}, open: (u) => { opened = u; }, saveCsv: async () => 'x.csv', openCsv: async () => ({ name: 'mine.csv', text: 'Company,Job,Status,Applied on\nFern,Clerk,Applied,2026-03-14\nQuill,Agent,Interview,2026-05-01\nQuill,Agent,Interview,2026-05-01\n' }), safety: () => { safe++; } });
  const p = await h['work:pickCsv'](); assert.deepEqual([p.n, p.same], [1, 2]); assert.equal(w.page().jobs.length, 1, 'nothing yet'); assert.equal(await h['work:importCsv'](), 1); assert.equal(safe, 1, 'a backup first'); assert.equal(await h['work:importCsv'](), 0, 'not twice'); await h['work:undoImport'](); assert.equal(w.page().jobs.length, 1);
  await h['work:openJob'](w.page().jobs[0].id); assert.equal(opened, null, 'no link, nothing opens');
});

test('the next step: one per job, and what asks for you today comes first', () => {
  const day = '2026-06-17'; const job = (o) => ({ stage: 'applied', open: true, since: '2026-06-12', talks: [], log: [], quietUntil: null, deadline: null, ...o }); const step = (o) => nextStep(job(o), day, RULES);
  assert.equal(nextStep(job({ open: false }), day), null, 'nothing once it is over');
  assert.deepEqual([step({ stage: 'offer', deadline: '2026-06-10' }).on, step({ stage: 'offer', deadline: '2026-06-20' }).on], [null, '2026-06-20'], 'a day that has passed is not named');
  const talk = step({ stage: 'interview', talks: [{ id: 'a', date: '2026-06-18', time: '09:00', prep: [{ text: 'x', done: false }, { text: 'y', done: true }, { text: 'q', done: false, k: 'ask' }] }] }); assert.deepEqual([talk.kind, talk.days, talk.left], ['talk', 1, 1], 'your questions are not things to prepare');
  assert.equal(step({ stage: 'saved', deadline: '2026-06-19' }).kind, 'closing'); assert.equal(step({ stage: 'saved' }).kind, 'apply'); assert.equal(step({ stage: 'saved', deadline: '2026-06-01' }).over, true);
  const wait = step({}); assert.equal(wait.kind, 'wait'); assert.ok(wait.on > day, 'it says when it will ask'); assert.equal(pressing(wait), null);
  assert.equal(step({ since: '2026-06-01' }).kind, 'followup'); assert.ok(pressing(step({ stage: 'offer' })) < pressing(step({ since: '2026-06-01' })));
  assert.equal(pressing({ kind: 'closing', days: 6 }), null); assert.equal(pressing({ kind: 'talk', days: 5 }), null); assert.equal(pressing(null), null);
});
test('how well you fit: only from your own answers', () => {
  assert.equal(fitOf([{ have: null }, { have: null }]), null); assert.equal(fitOf([]), null);
  const f = fitOf([{ have: 'yes' }, { have: 'partly' }, { have: 'no' }, { have: null }]); assert.deepEqual([f.yes, f.partly, f.n], [1, 1, 4]); assert.ok(f.share > .25 && f.share < .5);
});
test('what you answered in the form is kept, and known for the next advert', (t) => {
  const { w } = make(t); const id = w.add({ company: 'A', title: 'x', wants: ['SQL', 'Power BI'], have: { SQL: 'yes', 'Power BI': 'nonsense' } });
  assert.deepEqual(w.job(id).wants.map((x) => x.have), ['yes', null], 'only the three answers count'); assert.deepEqual(w.known(['Good SQL', 'Juggling']), ['yes', null]); assert.deepEqual(w.known('no list'), []);
  w.edit(id, { wants: ['SQL', 'Power BI'], have: { SQL: 'partly', 'Power BI': 'no' } }); assert.deepEqual(w.job(id).wants.map((x) => x.have), ['partly', 'no']);
});
test('what they asked you comes back before the next interview, and does not count as preparing', (t) => {
  const { w } = make(t); const a = w.add({ company: 'A', title: 'x' }); const b = w.add({ company: 'B', title: 'y' }); const { id: past } = w.saveTalk(a, { date: '2026-06-10', kind: 'call' }); const { id: next } = w.saveTalk(b, { date: '2026-06-18', kind: 'video' });
  w.editTalk(past, { prep: [{ text: 'Why us?', k: 'asked' }, { text: 'why us?', k: 'asked' }] }); w.editTalk(next, { prep: [{ text: 'SQL', k: 'answer', note: 'I built two reports' }, { text: 'odd', k: 'made-up' }] });
  const d = w.talks(); assert.deepEqual(d.asked.map((x) => x.text), ['Why us?'], 'the same question once'); assert.equal(d.next[0].prep[0].note, 'I built two reports'); assert.ok(!d.next[0].prep[1].k);
});
