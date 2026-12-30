// npm run upgrade:life        FROM=v2.6.0,v3.1.0 for some of them
// Runs real released versions, uses Life in each, then opens the same data with this one. Every row that was in
// life.db has to be there afterwards, with the same values, and every page has to open. Throwaway folders only.
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..', '..'); const electron = createRequire(import.meta.url)('electron'); const REPO = process.env.REPO || root; // where the tags are
const git = (...a) => execFileSync('git', a, { cwd: REPO, stdio: ['ignore', 'pipe', 'ignore'] }); let bad = 0;
const FROM = (process.env.FROM || 'v2.6.0,v2.11.0,v3.0.0,v3.1.0').split(',');
const rows = (file) => { const db = new DatabaseSync(file, { readOnly: true }); const out = {}; for (const { name } of db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '%_fts%'").all()) out[name] = db.prepare(`SELECT * FROM "${name}"`).all().map((r) => ({ ...r })); db.close(); return out; };

for (const tag of FROM) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'forty-upgrade-')); const old = path.join(tmp, tag); const home = path.join(tmp, 'home'); fs.mkdirSync(home); git('worktree', 'add', '--detach', old, tag);
  try {
    fs.symlinkSync(path.join(root, 'node_modules'), path.join(old, 'node_modules'), 'junction');
    const run = (mode, cwd) => new Promise((ok, no) => {
      const out = path.join(tmp, `${mode}.json`); const args = [...(process.platform === 'linux' ? ['--no-sandbox', '--password-store=basic'] : []), '-r', path.join(root, 'scripts', 'upgrade', 'life-probe.cjs'), '.']; let log = '';
      const p = spawn(electron, args, { cwd, env: { ...process.env, UPGRADE: mode, UPGRADE_OUT: out, APPDATA: home, XDG_CONFIG_HOME: home } }); p.stdout.on('data', (x) => { log += x; }); p.stderr.on('data', (x) => { log += x; });
      p.on('close', () => (fs.existsSync(out) ? ok(JSON.parse(fs.readFileSync(out, 'utf8'))) : no(new Error(`${tag} ${mode} failed\n${log}`))));
    });
    const a = await run('write', old); if (a.missed.length) console.log(`  ${tag} couldn’t do: ${a.missed.join(' | ')}`); const before = rows(path.join(a.folder, 'life.db')); const b = await run('read', root); const after = rows(path.join(b.folder, 'life.db')); const lost = [];
    for (const [t, list] of Object.entries(before)) {
      if (t === 'app_log') continue; // what the app itself did, trimmed as it goes
      if (!after[t]) { lost.push(`table ${t}`); continue; }
      const log = (r) => t === 'settings' && ['nags', 'todayFor'].includes(r.key); // when each reminder last came: it goes on counting, so it only has to be there; todayFor says which version arranged Home last
      const cols = Object.keys(list[0] || {}); const left = new Map(); for (const r of after[t]) { const k = JSON.stringify(cols.map((c) => (log(r) && c === 'value_json' ? '' : r[c]))); left.set(k, (left.get(k) || 0) + 1); }
      for (const r of list) { const k = JSON.stringify(cols.map((c) => (log(r) && c === 'value_json' ? '' : r[c]))); if (left.get(k)) left.set(k, left.get(k) - 1); else lost.push(`${t} ${k.slice(0, 160)}`); }
    }
    const used = Object.entries(before).filter(([, l]) => l.length); const n = used.reduce((s, [, l]) => s + l.length, 0); bad += lost.length + b.problems.length;
    console.log(`${lost.length || b.problems.length ? 'BAD ' : 'same'} ${tag}: ${n} rows in ${used.length} tables (${used.map(([t, l]) => `${t} ${l.length}`).join(', ')})`); for (const x of [...lost, ...b.problems].slice(0, 12)) console.log(`     ${x}`);
  } catch (err) { bad++; console.log(`BAD  ${err.message}`); } finally {
    fs.rmSync(path.join(old, 'node_modules'), { force: true, recursive: false }); git('worktree', 'remove', '--force', old); try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* Windows may still hold a file */ }
  }
}
process.exit(bad ? 1 : 0);
