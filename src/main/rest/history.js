// How much you rested, stood and sat at the screen: small totals per day, in rest.json. From Focus Point's stats.
const MAX_TICK_MS = 5000; // a longer gap was sleep, not screen time
const FIELDS = ['restMs', 'workMs', 'completed', 'skipped', 'snoozed', 'standMs', 'stands'];
const DAY = /^\d{4}-\d{2}-\d{2}$/;

const pad = (n) => String(n).padStart(2, '0');
const dayKey = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const cleanDay = (d) => Object.fromEntries(FIELDS.map((f) => [f, Math.max(0, Number(d?.[f]) || 0)]));

class History {
  constructor({ days = {}, now = Date.now, save = () => {} } = {}) { Object.assign(this, { now, save }); this.days = {}; this.add(days); this.started = null; this.last = null; }

  #day(ms) { const k = dayKey(ms); return (this.days[k] ||= cleanDay()); }

  /** Days from elsewhere (Focus Point, or a file). The bigger number wins, so bringing them twice changes nothing. */
  add(days) {
    for (const [k, d] of Object.entries(days && typeof days === 'object' ? days : {})) if (DAY.test(k)) { const a = this.days[k] ||= cleanDay(); const b = cleanDay(d); for (const f of FIELDS) a[f] = Math.max(a[f], b[f]); }
  }

  attach(timer) {
    timer.on('break-start', () => { this.started = this.now(); });
    timer.on('break-end', ({ reason }) => {
      const at = this.started ?? this.now(); this.started = null; const d = this.#day(at); d.restMs += Math.max(0, this.now() - at);
      if (reason in { completed: 1, skipped: 1, snoozed: 1 }) d[reason] += 1;
      this.save();
    });
    timer.on('state', ({ phase }) => this.tick(phase));
  }

  stood(ms) { const d = this.#day(this.now()); d.standMs += Math.max(0, ms); d.stands += 1; this.save(); }

  tick(phase) {
    const now = this.now(); const counting = phase === 'working' || phase === 'deferred';
    if (counting && this.last !== null) { const gap = now - this.last; if (gap > 0 && gap <= MAX_TICK_MS) this.#day(now).workMs += gap; }
    this.last = counting ? now : null;
  }

  stands() { return Object.values(this.days).reduce((n, d) => n + d.stands, 0); }

  get() { return this.days; }

  clear() { this.days = {}; this.save(); }
}

module.exports = { History, dayKey };
