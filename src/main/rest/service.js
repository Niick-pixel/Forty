// Breaks and standing: the clocks, what they wait for, and what happens on screen. No Electron in here, so the rules can be tested.
//
// What comes first:
//   1. The medicine alarm. While a dose waits for an answer no break or stand starts, and one that's on screen closes at once.
//   2. Focus Point itself: while the old app is open, Forty's own breaks stand still, so you never get two.
//   3. A focus session, a game in Mind, a fullscreen app and your quiet times: a break waits until they're over.
const path = require('path');
const { RestTimer } = require('./timer');
const { StandTimer } = require('./stand');
const { Coordinator } = require('./coordinator');
const { activeZone } = require('./zones');
const { History } = require('./history');
const { DEFAULTS, clean } = require('./settings');

const LOOK_AGAIN = 10; // seconds between two looks at whether Focus Point is open
const SAVE_EVERY = 5 * 60 * 1000;
const level = (stands) => (stands >= 25 ? 3 : stands >= 10 ? 2 : 1); // same steps as levelFor in renderer/rest/stand/exercises.js

class Rest {
  /**
   * @param {{ load, save, windows, keys, now?, unitMs?, idleSeconds?, isFullscreen?, medicine?, focus?, old?, pauseMedia?, changed?, theme? }} deps
   *   windows  opens and closes the screens (windows.js)         keys  holds the shortcuts back in strict mode (keyblock.js)
   *   medicine is a dose waiting for an answer?                  focus { on, rest } of the running focus session
   *   pauseMedia  pauses videos and music, on Windows
   *   old      Focus Point's own folder (bring.js), or null
   */
  constructor(deps) {
    this.d = { now: Date.now, unitMs: 60000, idleSeconds: () => 0, isFullscreen: () => false, medicine: () => false, focus: () => null, old: null, pauseMedia: () => {}, changed: () => {}, theme: () => 'night', ...deps };
    const saved = this.d.load() || {};
    this.settings = { ...DEFAULTS, ...clean(saved.settings) }; if (saved.version === 1 && this.settings.warningSeconds === 30) this.settings.warningSeconds = 60; // 6.2: half a minute was the old standard, and too short to stop a video
    this.learned = saved.learned || null; this.brought = saved.brought || null;
    this.playing = false; this.other = false; this.looked = 0; this.turn = 0; this.routine = null; this.wasFocusRest = false; this.noted = null; this.savedAt = this.d.now(); this.told = '';
    this.#bring();

    const { now, unitMs } = this.d; const get = () => this.settings;
    this.timer = new RestTimer(get, { now, unitMs, idleSeconds: this.d.idleSeconds, isFullscreen: this.d.isFullscreen, isStanding: () => this.stand.isActive(), holdOther: () => this.#hold(),
      yieldReason: (ms) => this.coord.breakHold(this.stand.state(), ms, Math.max(30, this.settings.warningSeconds) * 1000) });
    this.stand = new StandTimer(() => ({ ...this.settings, standEnabled: this.settings.standEnabled && this.running }), { now, unitMs, holdReason: () => this.#standHold() });
    this.coord = new Coordinator({ now, unitMs, enabled: () => this.settings.smartOrder && this.settings.standEnabled, load: () => this.learned, save: (x) => { this.learned = x; this.save(); } });
    this.coord.attach(this.timer, this.stand);
    this.history = new History({ days: saved.days, now, save: () => this.save() }); this.history.attach(this.timer); this.#bringDays();
    this.#screens();
    this.#look(); this.#run();
  }

  /** On, and nobody else does it already. */
  get running() { return this.settings.enabled && !this.other; }

  // ---- what it waits for

  #hold() {
    if (this.d.medicine()) return 'medicine'; const s = this.settings;
    if (s.holdForFocus && this.d.focus()?.on) return 'focus';
    return s.holdForGames && this.playing ? 'game' : null;
  }

  #standHold() {
    if (this.d.medicine()) return 'medicine'; const s = this.settings; const t = this.timer.state();
    if (t.phase === 'break' || t.phase === 'waiting') return 'break';
    if (t.phase === 'paused' || t.phase === 'away') return t.phase;
    if (activeZone(s.zones, this.d.now())) return 'zone';
    if (s.holdForFullscreen && this.d.isFullscreen()) return 'fullscreen';
    return this.#hold() ?? this.coord.standHold(t);
  }

  // ---- what you see

  #screens() {
    const { windows, keys } = this.d; const { timer, stand } = this; let was = timer.phase; let last = '';
    timer.on('state', (st) => { if ((was === 'away' || was === 'paused') && st.phase === 'working') stand.restartSitting(); was = st.phase; this.#checkNote(); this.#tell(); }); // you weren't sitting all that time
    timer.on('warning', () => this.#note('break', timer.endsAt));
    timer.on('break-start', (info) => { this.#hush(); this.#nextActivity(); if (this.settings.strictMode) keys.start(); windows.openBreak((primary) => this.#breakPage(info, primary)); });
    timer.on('break-waiting', () => { keys.stop(); windows.breakWaits(); });
    timer.on('break-end', ({ completed }) => { if (!(completed && this.settings.confirmEnd)) { keys.stop(); windows.closeBreak(); } });
    timer.on('break-closed', () => { keys.stop(); windows.closeBreak(); });

    stand.on('state', () => { const st = stand.state(); const key = `${st.phase}${st.standingEndsAt}`; if (key !== last) { last = key; windows.standState(st); } this.#checkNote(); this.#tell(); });
    stand.on('warning', () => this.#note('stand', stand.dueAt));
    const page = (mode) => (primary) => this.#standPage(mode, primary);
    stand.on('raise', () => { this.#hush(); windows.openStand(page('raise')); });
    stand.on('exercise', ({ routine }) => { this.routine = routine; windows.closeDock(); windows.openStand(page('exercise')); });
    stand.on('standing', () => { this.routine = null; windows.closeStand(); windows.openDock(page('standing')); });
    stand.on('lower', () => { windows.closeDock(); windows.openStand(page('lower')); });
    stand.on('closed', () => { this.routine = null; windows.closeStand(); windows.closeDock(); });
    stand.on('stood', ({ ms }) => { this.history.stood(ms); this.#tell(true); });
  }

  /** The card in the corner, a minute before. It goes when what it announces does: moved, paused, held back, or here. */
  #note(kind, at) {
    const s = this.settings; const may = kind === 'break' && s.allowSnooze && !s.strictMode; this.noted = { kind, at };
    this.d.windows.openNote({ kind, at, total: Math.max(1000, at - this.d.now()), long: kind === 'break' && Boolean(this.timer.state().nextIsLong), later: may ? s.snoozeMinutes : 0, pauses: s.pauseMedia && process.platform === 'win32', theme: this.d.theme() });
  }

  #checkNote() {
    const n = this.noted; if (!n) return; const near = (at) => Math.abs(at - n.at) < 2000; const { timer, stand } = this;
    if (!this.d.medicine() && (n.kind === 'break' ? timer.phase === 'working' && near(timer.endsAt) : stand.phase === 'sitting' && near(stand.dueAt) && !stand.held)) return;
    this.#hideNote();
  }

  #hideNote() { if (this.noted) { this.noted = null; this.d.windows.closeNote(); } }

  /** Something covers the screen now: a video behind it would play on without you. */
  #hush() { this.#hideNote(); if (this.settings.pauseMedia) Promise.resolve().then(() => this.d.pauseMedia()).catch((err) => console.warn('pausing videos:', err.message)); }

  #nextActivity() { const a = this.settings.breakActivity; this.activity = a === 'alternate' ? (this.turn++ % 2 ? 'eyes' : 'breathe') : a; const tips = this.settings.showTips ? this.settings.tips : []; this.tip = tips.length ? tips[Math.floor(Math.random() * tips.length)] : ''; }

  #breakPage(info, primary) {
    const s = this.settings; const strict = s.strictMode;
    return { ...info, primary, tip: this.tip, theme: this.d.theme(), strict, allowSkip: s.allowSkip && !strict, allowSnooze: s.allowSnooze && !strict, snoozeMinutes: s.snoozeMinutes, activity: this.activity === 'eyes' && !primary ? 'breathe' : this.activity, // the dot is on one screen
      sound: primary && s.soundEnabled ? this.sound() : null };
  }

  sound() { const s = this.settings; return { master: s.masterVolume, mix: s.mix, shuffle: s.customShuffle, customUrls: s.customFiles.map((f, i) => `/rest-music/${i}?${encodeURIComponent(path.basename(f))}`) }; }

  #standPage(mode, primary) {
    const s = this.settings; const st = this.stand.state();
    return { mode, primary, theme: this.d.theme(), routine: this.routine || s.standRoutine, voice: s.standVoice, muted: s.standMuted, level: level(this.history.stands()), guideSeen: s.standGuideSeen, stoodMs: st.standingForMs || 0, paced: st.paced, unitMs: this.d.unitMs, state: st };
  }

  // ---- the clock

  /** Once a second while breaks are on; otherwise only to see whether Focus Point is still open. */
  tick() {
    if (this.d.now() - this.looked >= LOOK_AGAIN * 1000) this.#look();
    if (!this.running) return;
    this.medicine();
    const rest = Boolean(this.d.focus()?.rest); if (rest && !this.wasFocusRest) this.timer.creditRest(); this.wasFocusRest = rest; // the break between two focus rounds is a break
    this.timer.tick(); this.stand.tick();
    if (this.d.now() - this.savedAt >= SAVE_EVERY) this.save();
  }

  /** A dose waits for an answer: everything of ours leaves the screen now, without a fade. */
  medicine() {
    if (!this.d.medicine()) return; this.#hideNote(); if (!this.onScreen()) return;
    this.d.keys.stop(); this.d.windows.clear(); this.timer.interrupt('medicine'); this.stand.interrupt();
  }

  onScreen() { return ['break', 'waiting'].includes(this.timer.phase) || ['raise', 'exercise', 'lower'].includes(this.stand.phase); }

  /** Something you'd lose by a restart right now. */
  busy() { return this.onScreen() || this.stand.isActive(); }

  #look() {
    this.looked = this.d.now(); if (!this.d.old) return; const was = this.other; this.other = this.d.old.running();
    if (this.history) this.#bringDays(); if (this.timer && was !== this.other) this.#run();
  }

  #run() {
    if (this.running) { if (this.timer.phase === 'off') this.timer.startWork(); this.stand.refresh(); } else { this.stand.refresh(); this.timer.stop(); this.d.keys.stop(); }
    this.#tell();
  }

  // ---- Focus Point

  /** The first time only: what you had set there comes along, and breaks go on as they were. */
  #bring() {
    if (this.brought || !this.d.old) return; const x = this.d.old.settings(); if (!x) return;
    this.settings = { ...DEFAULTS, ...x.settings, enabled: true }; this.learned = x.learned; this.brought = { at: this.d.now(), daysAt: 0 };
  }

  /** Its days too, and again when it added some: you may still have used it after Forty came. */
  #bringDays() {
    if (!this.brought || !this.d.old) return; const at = this.d.old.historyAt(); if (!at || at <= this.brought.daysAt) return;
    this.history.add(this.d.old.days()); this.brought.daysAt = at; this.save();
  }

  // ---- what you do

  act(what, arg) {
    const { timer, stand } = this; const minutes = Number.isFinite(arg) && arg > 0 ? Math.min(600, arg) : null;
    const free = () => { if (this.d.medicine()) throw new Error('A medicine waits for your answer first.'); };
    const all = {
      breakNow: () => { free(); if (!stand.isActive()) timer.breakNow(); }, pause: () => timer.pause(minutes), resume: () => timer.resume(), later: () => { if (this.noted?.kind === 'break' && this.settings.allowSnooze && !this.settings.strictMode) timer.later(); }, hideNote: () => this.#hideNote(), restart: () => { if (timer.phase === 'working') timer.startWork(); },
      reset: () => { const { enabled, zones, tips, customFiles, standGuideSeen } = this.settings; this.#change({ ...DEFAULTS, enabled, zones, tips, customFiles, standGuideSeen }); }, // what you wrote or added yourself stays
      skip: () => timer.skipBreak(), snooze: () => timer.snooze(), back: () => timer.confirmBack(),
      standNow: () => { free(); if (this.running && this.settings.standEnabled && !this.onScreen()) stand.standNow(); }, up: () => stand.up(arg === 'mini' ? 'mini' : 'full'), mode: () => stand.setMode('mini'), exercisesDone: () => stand.exercisesDone(),
      notNow: () => stand.notNow(), standSkip: () => stand.skip(), sitNow: () => stand.sitNow(), more: () => stand.moreTime(5), down: () => stand.down(),
    };
    if (!Object.hasOwn(all, what)) throw new Error('Unknown.');
    all[what](); return this.view();
  }

  set(partial) {
    const { customFiles, ...rest } = partial || {}; return this.#change(clean(rest, this.settings)); // files are only added by the file window of Windows
  }

  addMusic(files) { return this.#change(clean({ customFiles: [...this.settings.customFiles, ...files] })); }

  removeMusic(i) { return this.#change({ customFiles: this.settings.customFiles.filter((_, k) => k !== i) }); }

  music(name) { return /^\d{1,3}$/.test(name) ? this.settings.customFiles[Number(name)] || null : null; }

  #change(next) {
    const was = this.settings; this.settings = { ...was, ...next }; const s = this.settings;
    if (s.enabled !== was.enabled) this.#run();
    if (s.workMinutes !== was.workMinutes) this.timer.restartWork();
    if (s.standEnabled !== was.standEnabled) this.stand.refresh(); else if (s.standEveryMinutes !== was.standEveryMinutes) this.stand.restartSitting();
    this.save(); this.#tell(true); return this.view();
  }

  days() { return this.history.get(); }

  clearDays() { this.history.clear(); this.#tell(true); }

  save() { this.savedAt = this.d.now(); this.d.save({ version: 2, settings: this.settings, learned: this.learned, brought: this.brought, days: this.history?.get() || {} }); }

  view() {
    const { customFiles, ...s } = this.settings;
    return { on: s.enabled, other: this.other, brought: Boolean(this.brought), medicine: this.d.medicine(), at: this.d.now(), timer: this.timer.state(), stand: this.stand.state(), learned: this.coord.summary(), settings: s, music: customFiles.map((f) => path.basename(f)), sound: this.sound() };
  }

  /** Only when something is different: a clock that counts down does that by itself on the page. */
  #tell(always = false) {
    const t = this.timer.state(); const st = this.stand.state(); const sec = (x) => (x ? Math.round(x / 1000) : 0);
    const now = JSON.stringify([this.settings.enabled, this.other, t.phase, sec(t.endsAt), t.deferReason, t.zone, st.phase, st.held, sec(st.dueAt), sec(st.standingEndsAt)]);
    if (!always && now === this.told) return; this.told = now; this.d.changed(this.view());
  }

  stop() { this.#hideNote(); this.d.keys.stop(); this.d.windows.clear(); this.save(); }
}

module.exports = { Rest };
