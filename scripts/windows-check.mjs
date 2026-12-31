// CI only, on Windows: do the PowerShell helpers really run there?
import { createRequire } from 'node:module';
import { execFileSync, spawn } from 'node:child_process';
import path from 'node:path';
import assert from 'node:assert/strict';

const { runner, Wake } = createRequire(import.meta.url)('../src/main/core/alarms/windows-helpers.js');
const run = runner({ scripts: path.resolve(import.meta.dirname, '..', 'assets', 'windows') });
try {
  const v = await run('volume.ps1', ['get'], 60000);
  assert.ok(v.level >= 0 && v.level <= 1 && typeof v.muted === 'boolean');
  await run('volume.ps1', ['raise', '-Level', '60'], 60000);
  const up = await run('volume.ps1', ['get'], 60000);
  await run('volume.ps1', ['restore', '-Level', String(Math.round(v.level * 100)), '-Muted', v.muted ? '1' : '0'], 60000);
  const back = await run('volume.ps1', ['get'], 60000);
  assert.ok(Math.abs(back.level - v.level) < 0.02 && back.muted === v.muted, 'the level goes back');
  console.log('volume helper: works', JSON.stringify({ before: v, raised: up, after: back }));
} catch (err) {
  // build machines have no speaker; anything else is our bug
  if (!/0x80070490|not found|no se encuentra/i.test(err.message)) throw err;
  console.log('volume helper: compiles and runs, but this machine has no speaker:', err.message);
}
const name = 'Mind Gym Preview wake';
const wake = new Wake({ run, name, exe: process.execPath });
await wake.set([Date.now() + 86400000, Date.now() + 2 * 86400000]);
const task = JSON.parse(execFileSync('powershell', ['-NoProfile', '-Command', `$t = Get-ScheduledTask -TaskName '${name}'; @{ wake = $t.Settings.WakeToRun; times = @($t.Triggers).Count; args = $t.Actions[0].Arguments } | ConvertTo-Json -Compress`], { encoding: 'utf8' }));
assert.deepEqual(task, { wake: true, times: 2, args: '--hidden --wake' });
await wake.clear();
assert.throws(() => execFileSync('powershell', ['-NoProfile', '-Command', `Get-ScheduledTask -TaskName '${name}' -ErrorAction Stop`], { stdio: 'pipe' }));
console.log('wake helper: the task is created with two wake-ups, then removed');

// a real player: it's paused, it stays paused, and Forty's own sound is left alone
const player = spawn(createRequire(import.meta.url)('electron'), [path.resolve(import.meta.dirname, 'media-player.cjs')], { stdio: ['ignore', 'pipe', 'inherit'] });
let state = ''; player.stdout.on('data', (b) => { for (const l of String(b).split(/\r?\n/)) if (/^(playing|paused)$/.test(l)) state = l; });
const wait = (ms) => new Promise((r) => setTimeout(r, ms)); const until = async (fn, ms) => { const end = Date.now() + ms; while (Date.now() < end) { if (await fn()) return true; await wait(500); } return false; };
const media = (what, not = '') => run('media.ps1', [what, ...(not ? ['-Not', not] : [])], 60000);
try {
  assert.ok(await until(() => state === 'playing', 30000), 'the test player plays');
  assert.ok(await until(async () => (await media('count')).playing === 1, 40000), 'Windows knows about it');
  assert.deepEqual(await media('pause', 'com.mindgym.mediatest'), { paused: 0 }); await wait(1000); assert.equal(state, 'playing', 'the app itself is left out');
  const t = Date.now(); assert.deepEqual(await media('pause', 'com.mindgym.app'), { paused: 1 }); const took = Date.now() - t; assert.ok(await until(() => state === 'paused', 5000), 'it is paused');
  assert.deepEqual(await media('pause', 'com.mindgym.app'), { paused: 0 }); await wait(1500); assert.equal(state, 'paused', 'a second time starts nothing');
  console.log(`media helper: pauses a real player in ${took} ms, and never starts one`);
} finally { player.kill(); }
