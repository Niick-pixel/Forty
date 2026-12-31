// Work: every job you applied for, and what became of it. In life.db, in tables of its own (migration 010).
const crypto = require('crypto');
const { addDays, daysBetween, isDate, keyOf, weekday } = require('../../shared/recurrence.js');
const { STAGES, ENDS, MODES, TYPES, PER, TALKS, HAVE, REASONS, RULES, isStage, isEnd, stageName, talkName, standing, due, nextStep, fitOf, plainName } = require('../../shared/work.js');
const { report } = require('./report');
const { cleanLink, sourceOf, skillsIn } = require('./ad');

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const LIMIT = 5000; const KEEP = 30;
const str = (v, n = 200) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
const one = (list, v) => (list.some(([k]) => k === v) ? v : null);
const amount = (v) => { const n = Number(v); return v !== '' && v != null && Number.isFinite(n) && n >= 0 && n < 1e10 ? n : null; };
const PREP = { call: ['What the company does, in one sentence', 'Why this job', 'The pay you want', 'Two questions for them'], video: ['Read the advert again', 'What the company does', 'Two stories about your work', 'Camera, sound and link', 'Questions for them'], person: ['Read the advert again', 'Two stories about your work', 'The way there', 'Questions for them'], test: ['What they will test', 'Where and how to hand it in', 'Set aside enough time'] };

const NOTED = ['answer', 'ask', 'asked']; // besides things to prepare: your answer to something they may ask, what you want to ask, what they asked

class Work {
  /** @param {{ life: LifeDb, now?: () => number, changed?: () => void }} deps  life: the open database, nothing more */
  constructor({ life, now = Date.now, changed = () => {} }) {
    Object.assign(this, { life, db: life.db, now, changed }); this.st = new Map();
    this.#q('DELETE FROM work_jobs WHERE removed_at < ?').run(now() - KEEP * 86400000);
  }

  #q(sql) { let s = this.st.get(sql); if (!s) { s = this.db.prepare(sql); this.st.set(sql, s); } return s; }

  #all(sql, ...a) { return this.#q(sql).all(...a).map((r) => ({ ...r })); }

  today() { return keyOf(new Date(this.now())); }

  // --- your choices

  rules() { return { ...RULES, ...this.life.getSetting('work', {}) }; }

  setRules(p) {
    const r = this.rules(); const n = (v, was, lo, hi) => (Number.isFinite(Number(v)) && v !== null && v !== undefined ? Math.min(hi, Math.max(lo, Math.round(Number(v)))) : was);
    r.followDays = n(p.followDays, r.followDays, 0, 60); r.silentDays = n(p.silentDays, r.silentDays, 0, 180); r.before = n(p.before, r.before, 0, 240);
    for (const k of ['thanks', 'dayBefore', 'inLife']) if (typeof p[k] === 'boolean') r[k] = p[k];
    this.life.setSetting('work', r); this.changed(); return r;
  }

  // --- jobs

  #load(where = 'removed_at IS NULL', ...args) {
    const jobs = this.#all(`SELECT * FROM work_jobs WHERE ${where}`, ...args); if (!jobs.length) return []; const today = this.today(); const rules = this.rules();
    const by = (t, order) => { const m = new Map(); for (const r of jobs.length === 1 ? this.#all(`SELECT * FROM ${t} WHERE job_id = ? ORDER BY ${order}`, jobs[0].id) : this.#all(`SELECT * FROM ${t} ORDER BY ${order}`)) { if (!m.has(r.job_id)) m.set(r.job_id, []); m.get(r.job_id).push(r); } return m; };
    const moves = by('work_moves', 'date, at'); const wants = by('work_wants', 'position'); const talks = by('work_talks', 'date, time'); const log = by('work_log', 'date, at'); const people = by('work_people', 'created_at');
    const cvs = new Map(this.#all('SELECT id, name FROM work_cvs').map((c) => [c.id, c.name]));
    return jobs.map((j) => {
      const s = standing((moves.get(j.id) || []).map(({ id, stage, date, reason, at }) => ({ id, stage, date, reason, at })));
      const job = { id: j.id, company: j.company, title: j.title, place: j.place, mode: j.mode, type: j.type, pay: { min: j.pay_min, max: j.pay_max, cur: j.pay_cur, per: j.pay_per }, url: j.url, source: j.source, cvId: j.cv_id, cv: cvs.get(j.cv_id) || '', ad: j.ad, notes: j.notes, star: Boolean(j.star), deadline: j.deadline, quietUntil: j.quiet_until, createdAt: j.created_at, removedAt: j.removed_at, ...s,
        wants: (wants.get(j.id) || []).map(({ id, text, have }) => ({ id, text, have })), talks: (talks.get(j.id) || []).map((t) => this.#talk(t)), log: (log.get(j.id) || []).map(({ id, kind, date, text }) => ({ id, kind, date, text })), people: (people.get(j.id) || []).map(({ id, name, role, contact }) => ({ id, name, role, contact })) };
      job.due = due(job, today, rules); job.step = nextStep(job, today, rules); return job;
    });
  }

  #talk(t) { return { id: t.id, jobId: t.job_id, kind: t.kind, name: talkName(t.kind), date: t.date, time: t.time, minutes: t.minutes, who: t.who, place: t.place, prep: JSON.parse(t.prep_json), how: t.how, notes: t.notes }; }

  /** Everything the board and the list show. The advert's text stays behind: it can be long. */
  page() {
    const jobs = this.#load().map(({ ad, notes, log, people, path, wants, talks, ...j }) => ({ ...j, hasAd: Boolean(ad), moves: path.length, wants: { n: wants.length, yes: wants.filter((w) => w.have === 'yes').length, no: wants.filter((w) => w.have === 'no').length }, fit: fitOf(wants), next: talks.find((t) => t.date >= this.today()) || null }));
    return { today: this.today(), jobs, cvs: this.cvs(), rules: this.rules(), sources: [...new Set(jobs.map((j) => j.source).filter(Boolean))].sort() };
  }

  job(id) { const [j] = this.#load('id = ? AND removed_at IS NULL', str(id, 60)); if (!j) throw new Error('This job isn’t here any more.'); return { ...j, today: this.today(), cvs: this.cvs(), also: this.like(j).filter((x) => x.id !== j.id) }; }

  /** Others at the same company. same: the same job too, by its link or its title. */
  like({ company, title = '', url = '' }) {
    const c = plainName(company); const t = plainName(title); const link = cleanLink(url); if (!c && !link) return [];
    return this.#load().filter((j) => (c && plainName(j.company) === c) || (link && j.url === link)).map((j) => ({ id: j.id, company: j.company, title: j.title, stage: j.stage, since: j.since, appliedOn: j.appliedOn, same: Boolean(link && j.url === link) || (Boolean(t) && plainName(j.title) === t) }));
  }

  #clean(x, was = {}) {
    const has = (k) => x[k] !== undefined; const pick = (k, f) => (has(k) ? f(x[k]) : was[k]);
    const v = { company: pick('company', (s) => str(s, 120)), title: pick('title', (s) => str(s, 160)), place: pick('place', (s) => str(s, 160)) ?? '', mode: pick('mode', (m) => one(MODES, m)) ?? null, type: pick('type', (t) => one(TYPES, t)) ?? null, source: pick('source', (s) => str(s, 60)) ?? '', cv_id: has('cvId') ? (x.cvId && this.#q('SELECT 1 FROM work_cvs WHERE id = ?').get(str(x.cvId, 60)) ? x.cvId : null) : was.cv_id ?? null,
      ad: pick('ad', (s) => str(s, 40000)) ?? '', notes: pick('notes', (s) => str(s, 20000)) ?? '', star: has('star') ? (x.star ? 1 : 0) : was.star ?? 0, deadline: pick('deadline', (d) => (isDate(d) ? d : null)) ?? null, quiet_until: has('quietUntil') ? (isDate(x.quietUntil) ? x.quietUntil : null) : was.quiet_until ?? null };
    if (!v.company) throw new Error('Which company is it?'); if (!v.title) throw new Error('What’s the job called?');
    v.url = has('url') ? (x.url ? cleanLink(x.url) : '') : was.url ?? ''; if (v.url === null) throw new Error('That link can’t be used. It should start with https://');
    if (has('pay')) { const p = x.pay || {}; let [a, b] = [amount(p.min), amount(p.max)]; if (a !== null && b !== null && a > b) [a, b] = [b, a]; Object.assign(v, { pay_min: a, pay_max: b, pay_cur: str(p.cur, 5) || null, pay_per: one(PER, p.per) }); } else Object.assign(v, { pay_min: was.pay_min ?? null, pay_max: was.pay_max ?? null, pay_cur: was.pay_cur ?? null, pay_per: was.pay_per ?? null });
    if (!v.source && v.url && !was.id) v.source = sourceOf(v.url);
    return v;
  }

  /** x: the form, with { stage, date, wants: [text] }. → its id */
  add(x) {
    const v = this.#clean(x); const stage = isStage(x.stage) ? x.stage : 'applied'; const date = this.#day(x.date);
    if (this.#q('SELECT count(*) n FROM work_jobs').get().n >= LIMIT) throw new Error(`${LIMIT} jobs is the limit.`);
    const id = crypto.randomUUID(); const now = this.now(); const cols = Object.keys(v);
    return this.life.tx(() => {
      this.#q(`INSERT INTO work_jobs (id, ${cols.join(', ')}, created_at, edited_at) VALUES (?, ${cols.map(() => '?').join(', ')}, ?, ?)`).run(id, ...Object.values(v), now, now);
      if (isEnd(stage) && stage !== 'withdrew') this.#move(id, 'applied', isDate(x.applied) && x.applied <= date ? x.applied : date); else if (isDate(x.applied) && !['saved', 'applied'].includes(stage) && x.applied <= date) this.#move(id, 'applied', x.applied);
      this.#move(id, stage, date, x.reason); this.#setWants(id, Array.isArray(x.wants) ? x.wants : []); this.#answers(id, x.have); this.changed(); return id;
    });
  }

  edit(id, x) {
    const was = this.#row(id); const v = this.#clean(x, was); const cols = Object.keys(v);
    this.life.tx(() => { this.#q(`UPDATE work_jobs SET ${cols.map((c) => `${c} = ?`).join(', ')}, edited_at = ? WHERE id = ?`).run(...Object.values(v), this.now(), was.id); if (Array.isArray(x.wants)) this.#setWants(was.id, x.wants); this.#answers(was.id, x.have); }); this.changed();
  }

  #row(id) { const r = this.#q('SELECT * FROM work_jobs WHERE id = ?').get(str(id, 60)); if (!r) throw new Error('This job isn’t here any more.'); return r; }

  #day(d) { const t = this.today(); if (!isDate(d)) return t; return d > t ? t : d; }

  remove(id) { this.#q('UPDATE work_jobs SET removed_at = ? WHERE id = ?').run(this.now(), this.#row(id).id); this.changed(); }

  restore(id) { this.#q('UPDATE work_jobs SET removed_at = NULL WHERE id = ?').run(this.#row(id).id); this.changed(); }

  removed() { return this.#all('SELECT id, company, title, removed_at FROM work_jobs WHERE removed_at IS NOT NULL ORDER BY removed_at DESC').map((r) => ({ id: r.id, name: `${r.title}, ${r.company}`, at: r.removed_at })); }

  // --- where it stands

  #move(id, stage, date, reason = '') { const m = crypto.randomUUID(); const last = this.#q('SELECT max(at) a FROM work_moves WHERE job_id = ?').get(id).a || 0; this.#q('INSERT INTO work_moves (id, job_id, stage, date, reason, at) VALUES (?, ?, ?, ?, ?, ?)').run(m, id, stage, date, str(reason, 120), Math.max(this.now(), last + 1)); return m; }

  /** → the move's id, so it can be taken back. */
  move(id, stage, { date, reason } = {}) {
    if (!isStage(stage)) throw new Error('That isn’t a stage.'); const row = this.#row(id); const [job] = this.#load('id = ?', row.id); if (job.stage === stage) return null;
    let on = this.#day(date); if (job.since && on < job.since) on = job.since; // a step can't come before the last one
    const m = this.#move(row.id, stage, on, reason); this.changed(); return m;
  }

  editMove(moveId, { date, reason }) { const m = this.#q('SELECT * FROM work_moves WHERE id = ?').get(str(moveId, 60)); if (!m) return; this.#q('UPDATE work_moves SET date = ?, reason = ? WHERE id = ?').run(date === undefined ? m.date : this.#day(date), reason === undefined ? m.reason : str(reason, 120), m.id); this.changed(); }

  /** The only step of a job stays: without one it wouldn't be anywhere. */
  undoMove(moveId) { const m = this.#q('SELECT * FROM work_moves WHERE id = ?').get(str(moveId, 60)); if (!m || this.#q('SELECT count(*) n FROM work_moves WHERE job_id = ?').get(m.job_id).n < 2) return false; this.#q('DELETE FROM work_moves WHERE id = ?').run(m.id); this.changed(); return true; }

  // --- what they ask for

  /** Lines that stay keep their answer. */
  #setWants(id, texts) {
    const had = new Map(this.#all('SELECT * FROM work_wants WHERE job_id = ?', id).map((w) => [w.text.toLowerCase(), w])); const seen = new Set();
    const list = texts.map((t) => str(t, 200)).filter((t) => t && !seen.has(t.toLowerCase()) && seen.add(t.toLowerCase())).slice(0, 40);
    for (const [k, w] of had) if (!seen.has(k)) this.#q('DELETE FROM work_wants WHERE id = ?').run(w.id);
    list.forEach((t, i) => { const w = had.get(t.toLowerCase()); if (w) this.#q('UPDATE work_wants SET text = ?, position = ? WHERE id = ?').run(t, i, w.id); else this.#q('INSERT INTO work_wants (id, job_id, text, have, position) VALUES (?, ?, ?, ?, ?)').run(crypto.randomUUID(), id, t, this.#known(t), i); });
  }

  /** have: { 'SQL': 'yes' | 'partly' | 'no' | null }, what you tapped in the form. */
  #answers(id, have) { if (have && typeof have === 'object') for (const [t, v] of Object.entries(have)) this.#q('UPDATE work_wants SET have = ? WHERE job_id = ? AND text = ?').run(one(HAVE, v), id, str(t, 200)); }

  /** The same for a whole list, before it's saved. */
  known(texts) { return (Array.isArray(texts) ? texts : []).slice(0, 40).map((t) => this.#known(str(t, 200))); }

  /** What you said last time about the same skill, so you don't answer "Excel" forty times. */
  #known(text) {
    const mine = skillsIn(text); if (!mine.length) return null;
    const said = this.#all('SELECT w.text, w.have FROM work_wants w JOIN work_jobs j ON j.id = w.job_id WHERE w.have IS NOT NULL ORDER BY j.created_at DESC LIMIT 400');
    for (const s of said) { const theirs = skillsIn(s.text); if (theirs.length === mine.length && theirs.every((x) => mine.includes(x))) return s.have; } return null;
  }

  want(wantId, have) { this.#q('UPDATE work_wants SET have = ? WHERE id = ?').run(one(HAVE, have), str(wantId, 60)); this.changed(); }

  // --- people, notes, interviews

  savePerson(jobId, x) {
    const name = str(x.name, 80); if (!name) throw new Error('What’s their name?'); const v = [name, str(x.role, 80), str(x.contact, 160)];
    if (x.id) this.#q('UPDATE work_people SET name = ?, role = ?, contact = ? WHERE id = ?').run(...v, str(x.id, 60)); else this.#q('INSERT INTO work_people (id, job_id, name, role, contact, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(crypto.randomUUID(), this.#row(jobId).id, ...v, this.now()); this.changed();
  }

  removePerson(id) { this.#q('DELETE FROM work_people WHERE id = ?').run(str(id, 60)); this.changed(); }

  /** kind: followup (you wrote again), thanks, reply (they wrote), note */
  note(jobId, { kind, date, text }) { const id = crypto.randomUUID(); this.#q('INSERT INTO work_log (id, job_id, kind, date, text, at) VALUES (?, ?, ?, ?, ?, ?)').run(id, this.#row(jobId).id, ['followup', 'thanks', 'reply', 'note'].includes(kind) ? kind : 'note', this.#day(date), str(text, 2000), this.now()); this.changed(); return id; }

  removeNote(id) { this.#q('DELETE FROM work_log WHERE id = ?').run(str(id, 60)); this.changed(); }

  /** Saves an interview. A new one also moves the job on to Screening or Interview, if it wasn't there. → { id, moved } */
  saveTalk(jobId, x) {
    if (!isDate(x.date)) throw new Error('On which day is it?'); const kind = one(TALKS, x.kind) || 'video';
    const v = { kind, date: x.date, time: TIME.test(x.time || '') ? x.time : null, minutes: amount(x.minutes) ? Math.min(600, Math.round(Number(x.minutes))) : null, who: str(x.who, 120), place: str(x.place, 500), notes: str(x.notes, 10000), how: Number.isInteger(x.how) && x.how >= 1 && x.how <= 3 ? x.how : null };
    const prep = Array.isArray(x.prep) ? x.prep.map((p) => ({ text: str(p?.text, 200), done: p?.done === true, ...(NOTED.includes(p?.k) && { k: p.k }), ...(p?.k === 'answer' && { note: str(p.note, 2000) }) })).filter((p) => p.text).slice(0, 60) : PREP[kind].map((text) => ({ text, done: false }));
    if (x.id) { this.#q('UPDATE work_talks SET kind = ?, date = ?, time = ?, minutes = ?, who = ?, place = ?, notes = ?, how = ?, prep_json = ? WHERE id = ?').run(...Object.values(v), JSON.stringify(prep), str(x.id, 60)); this.changed(); return { id: x.id, moved: null }; }
    const row = this.#row(jobId); const id = crypto.randomUUID();
    return this.life.tx(() => {
      this.#q('INSERT INTO work_talks (id, job_id, kind, date, time, minutes, who, place, notes, how, prep_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(id, row.id, ...Object.values(v), JSON.stringify(prep), this.now());
      const [job] = this.#load('id = ?', row.id); const to = kind === 'call' ? 'screening' : 'interview'; const at = (s) => STAGES.findIndex(([k]) => k === s); let moved = null;
      if ((job.open || job.stage === 'silent') && at(isEnd(job.stage) ? job.reached : job.stage) < at(to)) moved = { stage: to, name: stageName(to), id: this.#move(row.id, to, [job.since || '', this.#day(x.date > this.today() ? null : x.date)].sort().at(-1)) };
      this.changed(); return { id, moved };
    });
  }

  editTalk(id, patch) { const t = this.#q('SELECT * FROM work_talks WHERE id = ?').get(str(id, 60)); if (!t) throw new Error('This interview isn’t here any more.'); this.saveTalk(t.job_id, { ...this.#talk(t), ...patch, id: t.id }); }

  removeTalk(id) { const r = this.#q('SELECT * FROM work_talks WHERE id = ?').get(str(id, 60)); this.#q('DELETE FROM work_talks WHERE id = ?').run(str(id, 60)); this.changed(); return r ? this.#talk(r) : null; }

  restoreTalk(t) { this.life.tx(() => { const { id } = this.saveTalk(t.jobId, { ...t, id: undefined }); return id; }); }

  talks() {
    const today = this.today(); const all = this.#load().flatMap((j) => j.talks.map((t) => ({ ...t, job: { id: j.id, company: j.company, title: j.title, stage: j.stage, open: j.open, wants: j.wants.filter((w) => w.have !== 'yes').map((w) => w.text).slice(0, 8), reached: j.reached, people: j.people, hasAd: Boolean(j.ad), url: Boolean(j.url) }, thanked: j.log.some((l) => l.kind === 'thanks' && l.date >= t.date) })));
    const key = (t) => `${t.date} ${t.time || '99'}`; return { today, next: all.filter((t) => t.date >= today).sort((a, b) => key(a).localeCompare(key(b))), past: all.filter((t) => t.date < today).sort((a, b) => key(b).localeCompare(key(a))), asked: this.#asked(all) };
  }

  /** Every question you noted after a talk, the newest first and each one once: they come back as preparation. */
  #asked(all) {
    const out = new Map(); for (const t of [...all].sort((a, b) => b.date.localeCompare(a.date))) for (const p of t.prep) if (p.k === 'asked' && !out.has(p.text.toLowerCase())) out.set(p.text.toLowerCase(), { text: p.text, at: t.job.company, on: t.date, talk: t.id });
    return [...out.values()].slice(0, 30);
  }

  // --- the CVs you send

  cvs() { return this.#all('SELECT c.id, c.name, c.note, c.archived_at, (SELECT count(*) FROM work_jobs j WHERE j.cv_id = c.id AND j.removed_at IS NULL) n FROM work_cvs c ORDER BY c.created_at').map((c) => ({ id: c.id, name: c.name, note: c.note, off: Boolean(c.archived_at), n: c.n })); }

  saveCv({ id, name, note = '', off = false }) {
    const v = str(name, 60); if (!v) throw new Error('What do you call this CV?');
    if (id) this.#q('UPDATE work_cvs SET name = ?, note = ?, archived_at = ? WHERE id = ?').run(v, str(note, 300), off ? this.now() : null, str(id, 60)); else { id = crypto.randomUUID(); this.#q('INSERT INTO work_cvs (id, name, note, created_at) VALUES (?, ?, ?, ?)').run(id, v, str(note, 300), this.now()); } this.changed(); return id;
  }

  removeCv(id) { if (this.#q('SELECT 1 FROM work_jobs WHERE cv_id = ?').get(str(id, 60))) throw new Error('Some applications went out with this CV, so it stays. You can put it away instead.'); this.#q('DELETE FROM work_cvs WHERE id = ?').run(str(id, 60)); this.changed(); }

  // --- what it all says

  report(period = 'all') { const days = { month: 30, quarter: 91, half: 182, year: 365 }[period]; const today = this.today(); return { ...report(this.#load(), { today, from: days ? addDays(today, -days + 1) : null }), period }; }

  /** Every job with everything in it, for a file. */
  all() { return this.#load(); }

  /** From a file. All or nothing. CVs are found by name, or made. */
  addMany(list) {
    const was = this.changed; this.changed = () => {};
    try { return this.life.tx(() => { const cvs = new Map(this.cvs().map((c) => [c.name.toLowerCase(), c.id])); return list.map((x) => { const name = str(x.cv, 60); if (name && !cvs.has(name.toLowerCase())) cvs.set(name.toLowerCase(), this.saveCv({ name })); const id = this.add({ ...x, cvId: name ? cvs.get(name.toLowerCase()) : null }); for (const t of x.missing || []) this.#q("UPDATE work_wants SET have = 'no' WHERE job_id = ? AND text = ?").run(id, str(t, 200)); return id; }); }); } finally { this.changed = was; this.changed(); }
  }

  find(q) { const w = plainName(q); if (!w) return []; return this.#load().filter((j) => plainName(`${j.company} ${j.title} ${j.place} ${j.notes} ${j.people.map((p) => p.name).join(' ')}`).includes(w)).slice(0, 10).map((j) => ({ label: `${j.title}, ${j.company}`, kind: stageName(j.stage), href: `#/work/job/${j.id}` })); }

  link(id) { return this.#row(id).url || null; }
  talkLink(id) { const t = this.#q('SELECT place FROM work_talks WHERE id = ?').get(str(id, 60)); return /^https:\/\/\S+$/.exec(t?.place || '')?.[0] || null; }

  // --- reminders. Life's clock asks for these (see main.js): interviews show in Life's calendar, nothing else does

  events(from, to) {
    if (!this.rules().inLife) return [];
    return this.#all('SELECT t.*, j.company, j.title FROM work_talks t JOIN work_jobs j ON j.id = t.job_id WHERE j.removed_at IS NULL AND t.date BETWEEN ? AND ?', from, to).map((t) => ({ id: `work-${t.id}`, title: `${talkName(t.kind)}: ${t.company}`, date: t.date, time: t.time, durationMin: t.minutes || (t.time ? 60 : 1440), allDay: !t.time, where: t.place, busy: Boolean(t.time), calendar: 'Work' }));
  }

  items() {
    const r = this.rules(); const today = this.today(); const now = this.now(); const out = []; const at = (d, t) => new Date(`${d}T${t}`).getTime(); const midnight = at(addDays(today, 1), '00:00'); const jobs = this.#load();
    for (const j of jobs) for (const t of j.talks) {
      const what = `${t.name} with ${j.company}`; const go = `#/work/interviews?id=${t.id}`; const body = [j.title, t.who && `with ${t.who}`, /^https?:/.test(t.place) ? '' : t.place].filter(Boolean).join(', ');
      if (t.date === today && t.time && r.before) { const start = at(t.date, t.time); out.push({ key: `talk:${t.id}|${t.date}|${t.time}`, level: 'nudge', at: start - r.before * 60000, until: start + 10 * 60000, ignoreQuiet: true, title: `${what} at ${t.time}`, body, done: ['talk', go], open: go, away: true }); }
      if (r.dayBefore && t.date === addDays(today, 1)) { const left = t.prep.filter((p) => !p.done && !p.k).length; out.push({ key: `talkday:${t.id}|${t.date}`, level: 'nudge', at: at(today, '18:00') < now ? Math.max(at(today, '18:00'), now - 60000) : at(today, '18:00'), until: midnight, once: 1, title: `Tomorrow${t.time ? ` at ${t.time}` : ''}: ${what}`, body: left ? `${left} ${left === 1 ? 'thing' : 'things'} left to prepare.` : 'You’re prepared.', done: ['talk', go], open: go, away: true }); }
    }
    const told = this.life.getSetting('workTold', {}); const weekend = [0, 6].includes(weekday(today));
    const list = weekend ? [] : jobs.filter((j) => j.due).map((j) => ({ j, k: `${j.id}|${j.due.kind}|${j.due.on}` })).filter(({ k }) => !told[k] || told[k] === today);
    if (list.length) {
      const [{ j }] = list; const go = list.length === 1 ? `#/work/job/${j.id}` : '#/work/jobs?show=due'; const nine = at(today, '09:30');
      out.push({ key: `chase:${today}`, level: 'nudge', at: Math.max(nine, Math.min(now, at(today, '18:00'))), until: at(today, '20:00'), title: list.length === 1 ? { thanks: `Say thank you to ${j.company}?`, followup: `Follow up with ${j.company}?`, silent: `Still nothing from ${j.company}` }[j.due.kind] : `${list.length} applications could use a word from you`, body: list.length === 1 ? (j.due.kind === 'thanks' ? `You spoke with them ${j.due.days === 1 ? 'yesterday' : `${j.due.days} days ago`}.` : `${j.due.days} days, ${j.title}.`) : [...new Set(list.map((x) => x.j.company))].slice(0, 3).join(', '), done: ['chase', go], open: go, away: true, told: () => { const keep = Object.fromEntries(Object.entries(told).filter(([, d]) => daysBetween(d, today) < 400)); for (const { k } of list) keep[k] = today; this.life.setSetting('workTold', keep); } });
    }
    return out;
  }
}
module.exports = { Work, PREP, REASONS, ENDS };
