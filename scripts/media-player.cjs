// For windows-check.mjs: a window that plays a minute of a soft tone, like a video in a browser, and says whether it plays.
const { app, BrowserWindow } = require('electron'); const fs = require('fs'); const os = require('os'); const path = require('path');
app.setAppUserModelId('com.mindgym.mediatest'); app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mgp-')); app.setPath('userData', dir);
const N = 8000 * 120; const wav = Buffer.alloc(44 + N); wav.write('RIFF', 0); wav.writeUInt32LE(36 + N, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(8000, 24); wav.writeUInt32LE(8000, 28); wav.writeUInt16LE(1, 32); wav.writeUInt16LE(8, 34); wav.write('data', 36); wav.writeUInt32LE(N, 40);
for (let i = 0; i < N; i++) wav[44 + i] = 128 + Math.round(20 * Math.sin(i / 6));
fs.writeFileSync(path.join(dir, 'tone.wav'), wav); fs.writeFileSync(path.join(dir, 'player.html'), '<!doctype html><title>Player</title><audio id="a" src="tone.wav" controls loop></audio><script>for (const e of ["playing", "pause"]) a.addEventListener(e, () => console.log(a.paused ? "paused" : "playing")); a.play().catch((e) => console.log(String(e)));</script>');
app.whenReady().then(() => { const w = new BrowserWindow({ width: 500, height: 300 }); w.webContents.on('console-message', (m) => console.log(m.message)); w.loadFile(path.join(dir, 'player.html')); setTimeout(() => app.exit(1), 240000); });
