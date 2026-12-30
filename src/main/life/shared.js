// What Life and Work share with your other computers, for core/sync. Every table is shared unless it's named here,
// and test/sync.test.mjs fails when a new table is in neither list.
const LOCAL = new Set(['app_log']); // what happened on this computer
const NO_NUMBER = new Set(['dose_events', 'item_alarms']); // they have an id; seq only counts on this computer
const GROWS = new Set(['dose_events']);
const FIXED = new Set(['pictures']); // big, and never changed: read once
// settings of this computer: what's running right now, and how loud the alarm is here
const LOCAL_SETTINGS = new Set(['focus', 'routine']);
const ALARM = ['maxSnoozes', 'bellMin', 'pause'];

const text = (v) => (v instanceof Uint8Array ? { $b: Buffer.from(v).toString('base64') } : v);
const plain = (v) => (v && typeof v === 'object' && typeof v.$b === 'string' ? Buffer.from(v.$b, 'base64') : v === undefined ? null : v);
const pickKeys = (o, keys) => Object.fromEntries(keys.filter((k) => k in (o || {})).map((k) => [k, o[k]]));

// settings of which only a part is shared: out → what others see, in → put into what's here
const PARTLY = {
  alarm: { out: (v) => pickKeys(v, ALARM), in: (v, here) => ({ ...here, ...pickKeys(v, ALARM) }) },
  // a reminder you put off stays quiet everywhere; how often it was said is each computer's own
  nags: {
    out: (v) => Object.fromEntries(Object.entries(v || {}).filter(([, x]) => x?.snoozed).map(([k, x]) => [k, x.snoozed]).sort(([a], [b]) => (a < b ? -1 : 1))),
    in: (v, here) => { const o = { ...here }; for (const [k, snoozed] of Object.entries(v || {})) o[k] = { ...(o[k] || { n: 0, last: 0 }), snoozed }; return o; },
  },
};

const NAMES = {
  plans: ['Plan', 'title'], notes: ['Note', 'title', 'body'], habits: ['Habit', 'name'], medicines: ['Medicine', 'name'], med_schedules: ['Medicine times', 'amount'], goals: ['Goal', 'title'], goal_steps: ['Goal step', 'title'],
  projects: ['Project', 'title'], project_tasks: ['Task', 'title'], lists: ['List', 'name'], list_items: ['To-do', 'text'], maps: ['Map', 'title'], map_nodes: ['Map', 'text'], books: ['Book', 'title'], routines: ['Routine', 'name'],
  trackers: ['Tracker', 'name'], appointments: ['Doctor visit', 'title', 'notes'], doctor_questions: ['Question for the doctor', 'text', 'answer'], important_dates: ['Date', 'title'], daily_line: ['Line of the day', 'text'], metrics: ['Number of the day', 'kind', 'value'],
  weekly_reviews: ['Weekly review', 'well', 'slipped'], monthly_reviews: ['Monthly review', 'change'], top_three: ['Top three', 'text'], week_three: ['Week', 'text'], work_jobs: ['Job', 'company', 'title'], work_moves: ['Step of a job', 'stage', 'date'],
  work_talks: ['Interview', 'who', 'date'], work_people: ['Contact', 'name', 'role'], work_wants: ['What a job asks for', 'text'], work_log: ['Note on a job', 'text'], work_cvs: ['CV', 'name'], again_lists: ['List to reuse', 'name'], years: ['Year', 'word'], settings: ['Setting', 'key'],
};

const quote = (n) => `"${n}"`;
const tenth = (n) => Math.round(n * 10) / 10;

/** @param {{ life: import('./db').LifeDb, version: number }} deps */
function lifePart({ life, version }) {
  const { db } = life; const { q, tables } = describe(db);
  const parse = (k) => { const i = k.indexOf('/'); const t = tables.get(k.slice(0, i)); if (!t) return null; let id; try { id = JSON.parse(k.slice(i + 1)); } catch { return null; } return Array.isArray(id) && id.length === t.key.length ? { t, id } : null; };
  const water = () => { const w = new Map(q('SELECT date, value v FROM metrics WHERE kind = \'water\'').all().map((r) => [r.date, r.v])); return new Map(q('SELECT date, sum(glasses) n FROM drinks GROUP BY date').all().map((r) => [r.date, { sum: tenth(r.n), shown: w.get(r.date) ?? 0 }])); };

  function put(t, id, v) {
    let row = JSON.parse(v);
    if (t.name === 'settings') {
      const key = String(id[0]); if (LOCAL_SETTINGS.has(key)) return;
      if (PARTLY[key]) { row = { value_json: JSON.stringify(PARTLY[key].in(JSON.parse(row.value_json), life.getSetting(key, {}))) }; }
      JSON.parse(row.value_json); // never put something in place that can't be read again
    }
    if (t.name === 'dose_events') { if (!q('SELECT 1 FROM dose_events WHERE id = ?').get(id[0])) life.addDoseEvent({ ...row, id: id[0] }); return; }
    const cols = t.rest.filter((c) => c in row); const all = [...t.key, ...cols];
    q(`INSERT INTO ${quote(t.name)} (${all.map(quote).join(', ')}) VALUES (${all.map(() => '?').join(', ')}) ON CONFLICT (${t.key.map(quote).join(', ')}) DO ${cols.length ? `UPDATE SET ${cols.map((c) => `${quote(c)} = excluded.${quote(c)}`).join(', ')}` : 'NOTHING'}`).run(...id, ...cols.map((c) => plain(row[c])));
  }

  /** Two computers each began the note of the same day: both stay, and one of them keeps the day. */
  function sameDay(id, v) {
    const row = JSON.parse(v); const other = row.daily_date && q('SELECT id, title FROM notes WHERE daily_date = ? AND id <> ?').get(row.daily_date, id[0]); if (!other) return false;
    const name = (title) => title || `Daily note, ${row.daily_date}`;
    if (id[0] < other.id) { q('UPDATE notes SET daily_date = NULL, title = ? WHERE id = ?').run(name(other.title), other.id); put(tables.get('notes'), id, v); } else put(tables.get('notes'), id, JSON.stringify({ ...row, daily_date: null, title: name(row.title) }));
    return true;
  }

  return {
    name: 'life', version,
    token: () => q('SELECT total_changes() n').get().n,
    read(ctx) {
      const out = new Map();
      for (const t of tables.values()) {
        if (FIXED.has(t.name)) {
          for (const r of q(`SELECT ${t.key.map(quote).join(', ')} FROM ${quote(t.name)}`).all()) {
            const k = `${t.name}/${JSON.stringify(t.key.map((c) => r[c]))}`; if (ctx.knows(k)) { out.set(k, ctx.same); continue; }
            const full = q(`SELECT * FROM ${quote(t.name)} WHERE ${t.key.map((c) => `${quote(c)} = ?`).join(' AND ')}`).get(...t.key.map((c) => r[c])); out.set(k, JSON.stringify(Object.fromEntries(t.rest.map((c) => [c, text(full[c])]))));
          }
          continue;
        }
        for (const r of q(`SELECT * FROM ${quote(t.name)}`).all()) {
          if (t.name === 'settings') {
            if (LOCAL_SETTINGS.has(r.key)) continue; const part = PARTLY[r.key];
            if (part) { let v; try { v = part.out(JSON.parse(r.value_json)); } catch { continue; } if (Object.keys(v).length) out.set(`settings/${JSON.stringify([r.key])}`, JSON.stringify({ value_json: JSON.stringify(v) })); continue; }
          }
          out.set(`${t.name}/${JSON.stringify(t.key.map((c) => r[c]))}`, JSON.stringify(Object.fromEntries(t.rest.map((c) => [c, text(r[c])]))));
        }
      }
      return out;
    },
    /** In any order: what fails because something else has to come first is tried again after it. */
    apply(list) {
      const held = [];
      life.tx(() => {
        const before = water(); const days = new Set();
        let left = list.map(({ k, v }) => ({ k, v, at: parse(k) }));
        for (const x of left) if (x.at?.t.name === 'drinks') { const d = x.v ? JSON.parse(x.v).date : q('SELECT date FROM drinks WHERE id = ?').get(x.at.id[0])?.date; if (d) days.add(d); }
        for (;;) {
          const again = [];
          for (const pass of [false, true]) { // new and changed first, then what goes: something may have moved out of it
            for (const x of left) {
              if ((x.v === null) !== pass) continue; if (!x.at) { held.push(x.k); continue; }
              const { t, id } = x.at;
              try {
                if (x.v !== null) put(t, id, x.v);
                else if (GROWS.has(t.name)) continue;
                else if (!(t.name === 'settings' && (LOCAL_SETTINGS.has(id[0]) || PARTLY[id[0]]))) q(`DELETE FROM ${quote(t.name)} WHERE ${t.key.map((c) => `${quote(c)} = ?`).join(' AND ')}`).run(...id);
              } catch (err) { x.why = err; again.push(x); }
            }
          }
          if (!again.length) break;
          if (again.length === left.length) {
            const rest = again.filter((x) => !(x.v !== null && x.at.t.name === 'notes' && sameDay(x.at.id, x.v)));
            if (rest.length === again.length) { for (const x of rest) { held.push(x.k); if (!/FOREIGN KEY/.test(x.why.message)) console.error('sync: could not place', x.at.t.name, x.why.message); } break; }
            left = rest; if (!left.length) break; continue;
          }
          left = again;
        }
        // glasses from two computers add up, if the day's number was the sum of its drinks before
        const after = water();
        for (const d of days) { const b = before.get(d); const s = after.get(d)?.sum ?? 0; if (!b || Math.abs(b.sum - b.shown) > 0.05) continue; if (s > 0) q('INSERT INTO metrics (date, kind, value, updated_at) VALUES (?, \'water\', ?, ?) ON CONFLICT(date, kind) DO UPDATE SET value = excluded.value').run(d, s, Date.now()); else q('DELETE FROM metrics WHERE date = ? AND kind = \'water\'').run(d); }
      });
      return held;
    },
    keeps: (k) => GROWS.has(k.slice(0, k.indexOf('/'))),
    quiet: (k) => /^(settings|pictures|dose_events|item_alarms)\//.test(k) || (k.startsWith('metrics/') && k.includes('"water"')),
    merge(k, mine, theirs) {
      if (k !== 'settings/["armed"]') return null; // when each alarm was set: the latest of both
      const a = JSON.parse(JSON.parse(mine).value_json); const b = JSON.parse(JSON.parse(theirs).value_json); const o = {};
      for (const id of [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()) o[id] = Math.max(a[id] || 0, b[id] || 0);
      return JSON.stringify({ value_json: JSON.stringify(o) });
    },
    label(k, v) {
      const at = parse(k); const [what, ...cols] = NAMES[at.t.name] || [at.t.name.replaceAll('_', ' ')]; const row = { ...Object.fromEntries(at.t.key.map((c, i) => [c, at.id[i]])), ...v };
      const [name, detail] = cols.map((c) => String(row[c] ?? '').replace(/\s+/g, ' ').trim().slice(0, 120));
      return { what, name: name || detail || row.date || '', detail: name ? detail : '' };
    },
  };
}

function describe(db) {
  const cache = new Map(); const q = (sql) => { let s = cache.get(sql); if (!s) cache.set(sql, s = db.prepare(sql)); return s; };
  const tables = new Map();
  for (const { name } of db.prepare("SELECT name FROM sqlite_schema WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE 'notes_fts%' ORDER BY rowid").all()) {
    if (LOCAL.has(name)) continue;
    const cols = db.prepare(`PRAGMA table_info(${quote(name)})`).all(); const key = NO_NUMBER.has(name) ? ['id'] : cols.filter((c) => c.pk).sort((a, b) => a.pk - b.pk).map((c) => c.name);
    tables.set(name, { name, key, rest: cols.map((c) => c.name).filter((c) => !key.includes(c) && !(NO_NUMBER.has(name) && c === 'seq')) });
  }
  return { q, tables };
}

module.exports = { lifePart, describe, LOCAL };
