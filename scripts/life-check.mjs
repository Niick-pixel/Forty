// npm run life:check: all fourteen parts of the Life check, in three waves, each part in its own folder.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const electron = createRequire(import.meta.url)('electron');
const run = (part) => new Promise((done) => {
  let out = ''; const p = spawn(electron, [...(process.platform === 'linux' ? ['--no-sandbox'] : []), '-r', './scripts/life-check.cjs', '.'], { env: { ...process.env, PART: part } });
  p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; });
  p.on('close', (code) => { const ok = code === 0 && /^done: /m.test(out); console.log(out.split('\n').filter((l) => /^(ok|BAD|page:|FAIL|TIMEOUT|done)/.test(l)).join('\n')); if (!ok) console.log(`FAIL part ${part}, exit ${code}`, /^done: /m.test(out) ? '' : out.slice(-1500)); done(ok); });
});
// Three waves: nine at once is too much for a small machine, and a window that opens later takes the keyboard from
// the ones already at work, so a wave starts together and the next one waits for all of it.
let good = true;
for (const wave of [['1', '2', '4', '6', '8'], ['3', '5', '7', '9', '10', '11'], ['12', '13', '14', '15']]) good = (await Promise.all(wave.map(run))).every(Boolean) && good;
process.exit(good ? 0 : 1);
