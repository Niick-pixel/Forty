// What the Life pages can ask for. Everything that comes in is checked here or in the module it goes to.
const { story } = require('./story');
const { parseLine } = require('./capture');
const { wakeResult } = require('../core/alarms/windows-helpers');
const { COLOURS, SHAPES } = require('./meds');

/** A QR code as one SVG path, a unit square per dark module. */
function qrPath(text) {
  const qr = require('qrcode-generator')(0, 'M');
  qr.addData(text); qr.make();
  const n = qr.getModuleCount(); let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
  return { size: n, d };
}

const str = (v, max = 200) => (typeof v === 'string' ? v.slice(0, max) : '');
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const answerOpts = (o) => ({ ...(Number.isFinite(obj(o).at) && { at: o.at }), confirmed: obj(o).confirmed === true });

/** Today, plans, habits and the rest. `space` is null when life.db couldn't be opened. */
function registerSpaceIpc({ ipcMain, space, alarms, capture, saveFile, safety = null }) {
  const on = (name, fn, { quiet = false } = {}) => ipcMain.handle(`life:${name}`, async (_e, ...a) => {
    if (!space) throw new Error('Your Life data couldn’t be opened. Me → Your data has your backups.');
    const r = await fn(...a);
    if (!quiet) { space.touch(); alarms.check(); }
    return r;
  });
  const read = (name, fn) => on(name, fn, { quiet: true });
  const { plans, day } = space || {};
  const id = (v) => str(v, 60);

  read('today', () => ({ ...space.today(), dose: alarms.status().next, never: space.neverCount() }));
  read('parse', (t) => space.parse(t));
  read('dump', (t) => space.dump(t));
  on('save', (items) => { const r = space.save(items); return { ...r, undo: r.made.length === 1 && r.made[0][0] === 'plan' ? plans.last() : null }; });
  on('layout', (l) => space.setLayout(l));
  on('todayAll', (what) => space.todayAll(what));
  on('me', (p) => space.setMe(obj(p)));
  on('goals', (p) => day.setGoals(obj(p)));

  read('plans', (from, to) => plans.between(from, to));
  read('week', (start) => space.week(start));
  read('year', (y) => space.yearPage(Math.round(Number(y))));
  read('day', (d) => space.dayView(d));
  on('wheel', (m, scores) => day.setWheel(str(m, 7), obj(scores)));
  on('startYear', (y, o) => { if (obj(o).carry === true) safety?.(); return space.startYear(Math.round(Number(y)), { carry: obj(o).carry === true }); });
  on('undoStartYear', (x) => space.undoStartYear(obj(x)));
  read('newYear', () => space.newYear.page());
  on('saveNewYear', (x) => { safety?.(); return space.newYear.save(obj(x)); }); // a full copy first
  on('undoNewYear', () => space.newYear.undo());
  on('newYearLater', () => space.newYear.later());
  on('newYearNever', () => space.newYear.never());
  read('todo', () => space.todo());
  on('evening', (x) => space.evening(obj(x)));
  read('closePage', () => space.closePage());
  read('trends', (n) => space.trends(n));
  read('find', (q) => space.find(q));
  read('map', (y) => (obj(y).project ? space.maps.forProject(id(y.project)) : space.maps.forYear(Math.min(2200, Math.max(1900, Math.round(Number(y)) || new Date().getFullYear())))));
  read('saveMap', (i, nodes) => space.maps.save(id(i), nodes)); // only the Maps page shows it, so nothing else redraws
  const { notes } = space || {};
  read('notes', (o) => ({ notes: notes.list({ q: str(obj(o).q), tag: str(obj(o).tag, 60) }), tags: notes.tags(), folders: notes.folders() }));
  read('note', (i) => notes.get(id(i)));
  read('addNote', (x) => notes.create(obj(x)));
  read('saveNote', (i, x) => notes.save(id(i), obj(x)));
  read('pinNote', (i, yes) => notes.pin(id(i), yes === true));
  read('dailyNote', (d, t) => notes.daily(d, str(t)));
  read('removeNote', (i) => notes.remove(id(i)));
  read('restoreNote', (n) => notes.restore(obj(n)));
  read('linkNote', (i, k, r) => notes.link(id(i), str(k, 10), id(r)));
  read('unlinkNote', (i, k, r) => notes.unlink(id(i), str(k, 10), id(r)));
  read('notesAbout', (k, r) => notes.about(str(k, 10), id(r)));
  read('linkable', (q) => space.linkable(q));
  read('saveFile', (name, kind, data) => saveFile(str(name, 80), kind, data));
  read('home', () => ({ ...space.home(), dose: alarms.status().next }));
  read('calendar', (m) => space.calendar(str(m, 7)));
  const { goals, focus } = space || {};
  read('path', (i) => ({ ...goals.path(id(i)), today: day.today() }));
  on('addStep', (g, x) => goals.add(id(g), obj(x)));
  on('splitGoal', (g, x) => goals.split(id(g), { ...obj(x), today: day.today() }));
  on('editStep', (i, x) => goals.edit(id(i), obj(x)));
  on('scheduleStep', (i, d) => goals.schedule(id(i), d));
  on('removeStep', (i) => goals.remove(id(i)));
  on('restoreSteps', (rows) => goals.restore(rows));
  const { morning } = space || {};
  read('morning', () => { const m = { ...morning.page(), ...space.body.today(day.today()) }; const had = new Set([...m.top.map((t) => t.text), ...m.ideas.map((x) => x.text)]); return { ...m, load: space.load(m.date), events: space.events(m.date, m.date), ideas: [...m.ideas, ...space.projects.next(m.date).filter((t) => !t.planned && !had.has(t.title)).map((t) => ({ text: t.title, from: t.project }))].slice(0, 10) }; });
  read('morningDue', () => morning.due());
  read('morningOpens', () => morning.opens());
  read('morningLater', () => morning.later());
  on('answer', (d, q, v) => { morning.answer(str(d, 10), str(q, 12), v ?? null); if (q === 'best' && v && v !== 'unsure') space.life.setSetting('bestTime', v); });
  on('undoStartDay', () => morning.undoStart());
  on('startDay', (x) => morning.start(obj(x)));
  on('skipMorning', () => morning.skip());
  on('addActivity', (x) => morning.addActivity(obj(x)));
  on('removeActivity', (i) => morning.removeActivity(id(i)));
  on('restoreMenu', () => morning.restoreMenu());
  read('focus', () => focus.page());
  on('startFocus', (x) => focus.start(obj(x)));
  on('pauseFocus', () => focus.pause());
  on('resumeFocus', () => focus.resume());
  on('extendFocus', (m) => focus.extend(m));
  on('finishFocus', (x) => focus.finish({ done: obj(x).done === true }));
  on('cancelFocus', () => focus.cancel());
  on('removeFocus', (i) => focus.remove(id(i)));
  on('restoreFocus', (r) => focus.restore(obj(r)));
  on('addPlan', (x) => space.addPlan(obj(x)));
  // each change returns its own number, so "Undo" in a message takes back that one
  on('editPlan', (i, d, patch, scope) => { const pid = space.editPlan(id(i), d, obj(patch), scope); return { id: pid, undo: plans.last() }; });
  on('removePlan', (i, d, scope) => { space.removePlan(id(i), d, scope); return plans.last(); });
  on('donePlan', (i, d, yes) => plans.setDone(id(i), d, yes === true));
  on('postpone', (i, d, to) => { plans.postpone(id(i), d, to); return plans.last(); });
  on('undo', (n) => plans.undo(Number.isInteger(n) ? n : null));

  const { body, doctor } = space || {};
  read('body', () => ({ ...space.today(), dose: alarms.status().next, trends: space.trends(365), history: space.history(space.day365(), day.today()), trackers: body.trackers(space.day365()), ...body.page(day.today()), sleepYear: body.sleepTimes(space.day365(), day.today()) }));
  on('drink', (x) => body.drink({ ml: obj(x).ml, kind: str(obj(x).kind, 10), ...(obj(x).on && { on: str(x.on, 10) }) })); on('undrink', (i) => body.undrink(i)); on('drinkSettings', (p) => body.setDrinks(obj(p)));
  on('sleepTimes', (d, bed, up) => body.setSleep(str(d, 10), bed === null ? null : str(bed, 5), str(up, 5)));
  on('addMove', (x) => body.addMove({ kind: str(obj(x).kind, 40), minutes: obj(x).minutes, ...(obj(x).on && { on: str(x.on, 10) }) })); on('removeMove', (i) => body.removeMove(id(i))); on('dropMoveKind', (k) => body.dropMoveKind(str(k, 40)));
  on('tag', (d, t, yes) => body.setTag(str(d, 10), str(t, 40), yes === true)); on('dropTagWord', (t) => body.dropTagWord(str(t, 40)));
  on('addTracker', (x) => body.addTracker(obj(x))); on('editTracker', (i, x) => body.editTracker(id(i), obj(x))); on('archiveTracker', (i, yes) => body.archiveTracker(id(i), yes !== false)); on('track', (i, d, v) => body.logTracker(id(i), str(d, 10), v));
  on('habitValue', (i, d, v) => day.setHabitValue(id(i), str(d, 10), v));
  read('shelf', () => ({ today: day.today(), goal: day.goals().pages, books: day.shelf() })); on('editBook', (i, x) => day.editBook(id(i), obj(x))); on('removeBook', (i) => day.removeBook(id(i))); on('restoreBook', (x) => day.restoreBook(obj(x)));
  read('doctor', () => doctor.list()); on('saveVisit', (x) => doctor.save(obj(x))); on('removeVisit', (i) => doctor.remove(id(i))); on('putBackVisit', (r) => doctor.putBack(obj(r)));
  on('askDoctor', (t) => doctor.ask(str(t, 400))); on('editQuestion', (i, p) => doctor.editQuestion(id(i), obj(p))); on('removeQuestion', (i) => doctor.removeQuestion(id(i))); on('restoreQuestion', (r) => doctor.restoreQuestion(obj(r)));
  on('metric', (d, kind, v) => day.setMetric(d, str(kind, 12), v));
  on('addMetric', (d, kind, by) => day.addMetric(d, str(kind, 12), Number(by) || 0));
  on('addItem', (t, o) => day.addToList(t, { sendTo: obj(o).sendTo }));
  on('editItem', (i, p) => day.editItem(id(i), obj(p)));
  on('removeItem', (i) => day.removeItem(id(i)));
  on('restoreItem', (r) => day.restoreItem(obj(r)));
  on('top', (d, slot, p) => day.setTop(d, slot, obj(p)));
  on('addHabit', (x) => space.addHabit(obj(x)));
  on('editHabit', (i, x) => space.editHabit(id(i), obj(x)));
  on('archiveHabit', (i, yes) => day.archiveHabit(id(i), yes !== false));
  on('habit', (i, d, yes, how) => day.setHabit(id(i), d, yes === true, how === 'small'));
  read('habitPage', (i) => day.habitPage(id(i)));
  read('removed', () => space.removed());
  read('habitDays', (n) => day.habitDays(Math.min(400, Math.max(7, Math.round(Number(n)) || 42))));
  read('daysOff', () => day.daysOff());
  on('addDaysOff', (a, b, why) => day.addDaysOff(a, b, why));
  on('dropDaysOff', (a, b) => day.dropDaysOff(a, b));
  on('putBackDaysOff', (xs) => day.putBackDaysOff(xs));
  read('back', () => space.back.page());
  on('answerBack', (x) => space.back.answer(obj(x)));
  on('undoBack', () => space.back.undo());
  on('letGo', (d) => space.letGo(d));
  on('smaller', (x) => space.smaller(obj(x)));
  const { routines, boards, pictures } = space || {}; const off = () => day.offOn(day.today());
  read('routines', () => ({ today: day.today(), list: routines.list(), current: routines.current(), days: routines.days(14) }));
  on('saveRoutine', (x) => routines.save(obj(x)));
  on('removeRoutine', (i, yes) => routines.remove(id(i), yes !== false));
  on('startRoutine', (i) => routines.start(id(i)));
  on('nextStep', (what) => routines.next(what === 'skip' ? 'skip' : 'done'));
  on('moreTime', (n) => routines.more(n));
  on('stopRoutine', (o) => routines.stop({ keep: obj(o).keep === true }));
  on('removeRun', (i) => routines.removeRun(id(i)));
  on('tickRoutine', (i, d, yes) => routines.tick(id(i), d, yes === true));
  on('addBoard', (x) => { const b = boards.add(obj(x), space.layout()); if (obj(x).use === true) boards.pick(b, day.today(), off()); return b; });
  on('editBoard', (i, x) => boards.edit(id(i), obj(x)));
  on('removeBoard', (i) => boards.remove(id(i)));
  on('restoreBoard', (b) => boards.restore(obj(b)));
  on('pickBoard', (i) => boards.pick(id(i), day.today(), off()));
  on('ownCards', (x) => space.setOwn(obj(x)));
  read('addPicture', (x) => pictures.add(obj(x)));
  read('picture', (i) => pictures.get(id(i)));
  const { projects, dates, reviews } = space || {};
  read('projects', () => ({ today: day.today(), goals: day.year(Number(day.today().slice(0, 4))).goals, projects: projects.list(day.today()) }));
  read('project', (i) => ({ ...projects.get(id(i), day.today()), goals: day.year(Number(day.today().slice(0, 4))).goals }));
  read('projectsOf', (g) => projects.ofGoal(id(g), day.today()));
  on('addProject', (x) => projects.create(obj(x)));
  on('editProject', (i, x) => projects.edit(id(i), obj(x)));
  on('removeProject', (i) => projects.remove(id(i)));
  on('restoreProject', (i) => projects.restore(id(i)));
  on('addTask', (p, t) => projects.addTask(id(p), t));
  on('editTask', (i, x) => projects.editTask(id(i), obj(x)));
  on('scheduleTask', (i, d) => projects.scheduleTask(id(i), d));
  on('removeTask', (i) => projects.removeTask(id(i)));
  on('restoreTask', (r) => projects.restoreTask(obj(r)));
  read('dates', () => dates.list(day.today()));
  on('addDate', (x) => dates.add(obj(x)));
  on('editDate', (i, x) => dates.edit(id(i), obj(x)));
  on('removeDate', (i) => dates.remove(id(i)));
  on('restoreDate', (r) => dates.restore(obj(r)));
  read('dateSeen', (k) => space.dateSeen(k));
  read('review', (w) => reviews.page(str(w, 10) || reviews.weekFor(day.today(), space.me().reviewDay ?? 0), day.today()));
  on('saveReview', (x) => reviews.save(obj(x)));
  on('skipReview', (w) => reviews.skip(w));
  on('weekThree', (w, slot, x) => reviews.setThree(w, slot, obj(x)));
  const cal = () => { if (!space.calendars) throw new Error('Calendars aren’t available right now.'); return space.calendars; };
  read('calendars', () => cal().status());
  on('addCalendar', (link, name) => cal().add(str(link, 2000), str(name, 60)));
  on('editCalendar', (i, x) => cal().edit(id(i), obj(x)));
  on('removeCalendar', (i) => cal().remove(id(i)));
  on('refreshCalendars', () => cal().refreshAll());
  const { todos, again } = space || {}; const kindOf = (r) => ({ kind: str(obj(r).kind, 10), id: str(obj(r).id, 60), ...(obj(r).date && { date: str(r.date, 10) }) });
  on('saveList', (x) => todos.saveList(obj(x))); on('archiveList', (i, yes) => todos.archiveList(id(i), yes !== false));
  on('todoMore', (r, p) => { const k = kindOf(r); const had = todos.more(k.kind, k.id); todos.setMore(k.kind, k.id, obj(p)); return had; });
  on('addTodoStep', (r, t) => { const k = kindOf(r); return todos.addStep(k.kind, k.id, t); }); on('editTodoStep', (i, p) => todos.editStep(id(i), obj(p))); on('removeTodoStep', (i) => todos.removeStep(id(i))); on('restoreTodoStep', (r) => todos.restoreStep(obj(r)));
  on('todos', (refs, what, v) => todos.apply((Array.isArray(refs) ? refs : []).map(kindOf), str(what, 12), v ?? null)); on('undoTodos', (n) => todos.undo(n)); on('turnTodo', (r, x) => todos.turn(kindOf(r), obj(x)));
  read('planForMe', (d) => space.planForMe(str(d, 10))); on('placeTodos', (xs) => todos.place((Array.isArray(xs) ? xs : []).map((x) => ({ ...(obj(x).ref ? { ref: kindOf(x.ref) } : { title: str(obj(x).title, 300) }), date: str(obj(x).date, 10), time: str(obj(x).time, 5), minutes: obj(x).minutes }))));
  on('keepNormal', (d) => space.keepNormal(str(d, 10))); on('putNormal', (xs) => space.putNormal(xs)); on('layNormal', (d) => space.layNormal(str(d, 10)));
  read('again', () => ({ today: day.today(), lists: again.page() })); on('saveAgain', (x) => again.save(obj(x))); on('archiveAgain', (i, yes) => again.archive(id(i), yes !== false)); on('startAgain', (i) => again.start(id(i))); on('tickAgain', (i, n, yes) => again.tick(id(i), Math.round(Number(n)), yes === true)); on('addAgain', (i, t, o) => again.add(id(i), t, { keep: obj(o).keep === true })); on('finishAgain', (i, yes) => again.finish(id(i), yes !== false)); on('dropAgain', (i) => again.drop(id(i))); on('restoreAgain', (r) => again.restore(obj(r)));
  read('dayPage', (d) => space.dayPage(str(d, 10))); read('story', (y) => story(space, Math.round(Number(y)) || 0)); read('monthReview', (m) => space.monthReview(str(m, 7))); on('saveMonth', (m, t) => space.saveMonth(str(m, 7), t)); on('skipMonth', (m) => space.life.setSetting('monthSkipped', str(m, 7)));
  on('setNumber', (g, x) => goals.setNumber(id(g), x ? obj(x) : null)); on('addNumber', (g, v, d) => goals.addNumber(id(g), v, d ? str(d, 10) : undefined)); on('removeNumber', (i) => goals.removeNumber(id(i)));
  on('moveTask', (i, col, before) => projects.moveTask(id(i), str(col, 10), before ? id(before) : null)); on('projectFrom', (x) => projects.fromTemplate(obj(x)));
  on('focusRounds', (x) => focus.setRounds(obj(x))); on('nextRound', () => focus.next()); on('switchFocus', (x) => focus.switchTo(obj(x)));
  read('noteLook', (i, p) => notes.look(id(i), obj(p))); read('noteFolders', () => notes.folders()); read('renameFolder', (a, b) => notes.renameFolder(str(a, 40), str(b, 40)));
  on('addBook', (x) => day.addBook(obj(x)));
  on('read', (i, n) => day.read(id(i), n));
  on('finishBook', (i, yes) => day.finishBook(id(i), yes !== false));
  on('addCounter', (n) => day.addCounter(n));
  on('slip', (i) => day.slip(id(i)));
  on('unslip', (i, at) => day.unslip(id(i), at));
  on('removeCounter', (i) => day.removeCounter(id(i)));
  on('line', (d, t) => day.setLine(d, t));
  on('word', (y, w) => day.setWord(y, w));
  on('saveGoal', (y, x) => day.saveGoal(y, obj(x)));
  on('removeGoal', (i) => day.removeGoal(id(i)));
  on('restoreGoal', (g) => day.restoreGoal(obj(g)));
  on('mainGoal', (y, i) => day.setMainGoal(y, i ? id(i) : null));

  on('snoozeNag', (key, m) => space.snoozeNag(str(key, 120), m));
  on('inBed', () => space.inBed());
  read('captureKey', () => capture.status());
  on('setCaptureKey', (key) => { const r = capture.setKey(str(key, 60)); if (r.ok || !key) space.setMe({ captureKey: str(key, 60) }); return r; });
}

function registerLifeIpc({ ipcMain, meds, alarms, alarmWindows, helpers, health, isWindows, phone, savePdf }) {
  const handle = (channel, fn) => ipcMain.handle(channel, (_e, ...args) => fn(...args));
  const page = () => ({
    medicines: meds.list(), today: meds.day(), unconfirmed: (alarms.state?.unconfirmed || []).filter((d) => !d.medicine_id.includes(':')).map((d) => ({ ...d, ...meds.describe(d) })),
    open: [...(alarms.state?.bell || []), ...(alarms.state?.ringing || []), ...(alarms.state?.snoozed || [])].map((d) => d.key),
    status: alarms.status(), settings: meds.settings(), colours: COLOURS, shapes: SHAPES, isWindows,
  });

  handle('meds:page', page);
  handle('meds:month', (m) => meds.month(str(m, 7)));
  handle('meds:sheet', (n) => meds.sheet(n === 90 ? 90 : 30));
  ipcMain.handle('meds:savePdf', (e, name) => savePdf(e.sender, str(name, 80)));
  handle('meds:health', health);
  handle('meds:save', (input) => { const m = meds.save(obj(input)); alarms.check(); return m; });
  handle('meds:setStatus', (id, status) => { const m = meds.setStatus(str(id, 60), str(status, 10)); alarms.check(); return m; });
  handle('meds:removeDraft', (id) => meds.removeDraft(str(id, 60)));
  handle('meds:taken', (key, o) => alarms.taken(str(key, 120), answerOpts(o)));
  handle('meds:skip', (key, reason) => alarms.skip(str(key, 120), str(reason, 20)));
  handle('meds:takeNow', (id, o) => {
    const s = meds.current(str(id, 60));
    if (s?.kind !== 'as_needed') throw new Error('This medicine has set times. Use the dose in today’s list.');
    return alarms.takeNow(s, answerOpts(o));
  });
  handle('meds:undo', (event) => alarms.undo(str(event, 60)));
  handle('meds:correct', (event) => alarms.correct(str(event, 60)));
  handle('meds:history', (o) => meds.history({ medicineId: str(obj(o).medicineId, 60) || null, before: Number(obj(o).before) || Infinity, limit: 100 }));
  handle('meds:pauseUntil', (t) => alarms.pauseUntil(t == null ? null : Number(t)));
  handle('meds:settings', async (patch) => {
    const p = obj(patch);
    const next = meds.setSettings(Object.fromEntries(['maxSnoozes', 'bellMin', 'volumeCap', 'volumeAssist', 'wake'].filter((k) => k in p).map((k) => [k, p[k]])));
    if ('wake' in p) await helpers.planWake(true);
    alarms.check();
    return next;
  });
  /** One line → a filled-in form. Nothing is saved. */
  handle('meds:parse', (text) => {
    const r = parseLine(str(text, 300));
    if (r.kind === 'medicine') return r;
    return { ...r, kind: 'medicine', medicine: { name: r.title, strength: null, amount: null, instructions: null, times: r.time ? [r.time] : [] } };
  });

  // --- phone backup (optional)
  handle('meds:phoneSetUp', (server) => phone.setUp({ server: server == null ? undefined : str(server, 200) }));
  handle('meds:phoneLink', () => { const l = phone.link(); return { ...l, qr: qrPath(l.open) }; });
  handle('meds:phoneTest', () => phone.test());
  handle('meds:phoneHeard', (yes) => phone.heard(yes === true));
  handle('meds:phoneOn', (yes) => phone.turn(yes === true));
  handle('meds:phoneNew', () => phone.renew());

  // --- checks you can run
  handle('meds:testAlarm', () => { alarms.startTest({ key: 'test', name: 'Test alarm', strength: null, amount: 'Gentle, then louder, then harsh', instructions: null, at: Date.now(), late: false, snoozesLeft: 0 }); return true; });
  handle('meds:hearBell', () => { alarmWindows.bell(); return true; });
  handle('meds:heardIt', (yes) => { meds.setSettings({ soundTestedAt: yes === true ? Date.now() : null }); return true; });
  handle('meds:readVolume', () => helpers.volume.get());
  handle('meds:wakeTest', async () => {
    const planned = Date.now() + 2 * 60 * 1000;
    await helpers.wake.set([planned]);
    helpers.testingWake = { planned, resumed: null };
    meds.setSettings({ wakeTest: { planned, resumed: null, pending: true } });
    helpers.wake.sleep().catch((err) => console.error('sleep:', err.message)); // resolves after waking up
    return true;
  });
  helpers.onResume = () => {
    const t = helpers.testingWake;
    if (!t) return;
    helpers.testingWake = null;
    meds.setSettings({ wakeTest: { at: Date.now(), ...wakeResult({ planned: t.planned, resumed: Date.now() }) } });
    helpers.planWake(true);
  };

  // --- the alarm's own window: only it may use these
  ipcMain.on('alarm:beat', (e, v) => { if (e.sender === alarmWindows.window?.webContents) alarms.heartbeat({ audio: obj(v).audio !== false }); });
  ipcMain.handle('alarm:answer', (e, what, ...a) => {
    if (!alarmWindows.owns(e.sender)) throw new Error('Not allowed.');
    if (alarms.view().test) { if (what === 'taken') alarms.endTest(); return true; }
    switch (what) {
      case 'taken': return alarms.taken(str(a[0], 120), answerOpts(a[1]));
      case 'skip': return alarms.skip(str(a[0], 120), str(a[1], 20));
      case 'undo': return alarms.undo(str(a[0], 60));
      case 'snooze': return alarms.snooze(Number(a[0]));
      case 'call': return alarms.call();
      case 'quiet': return alarms.quiet();
      default: throw new Error('Unknown answer.');
    }
  });
}

module.exports = { registerLifeIpc, registerSpaceIpc };
