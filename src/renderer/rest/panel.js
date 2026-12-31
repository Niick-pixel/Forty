// The round cup at the bottom left, and the menu behind it: breaks, standing, sounds and your week. What it does runs in main/rest.
import { h, fill, toast } from '../ui/dom.js';
import { choices, iconButton, pill, ring, sheet, slider } from '../ui/kit.js';
import { icon } from '../ui/icons.js';
import { columnChart } from '../ui/charts.js';
import { ask } from '../views/data.js';
import { SoundEngine } from './engine.js';
import { levelFor } from './stand/exercises.js';

const api = () => window.api.rest;
export const plain = (err) => String(err.message).replace(/^.*?Error: /, '');
const hm = (ms) => new Date(ms).toTimeString().slice(0, 5);
const mmss = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const long = (ms) => { const m = Math.round(ms / 60000); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60}` : ''}`; };

let v = null; const watchers = new Set();
const got = (x) => { if (x?.timer) { v = x; watchers.forEach((f) => f()); } return x; };

const WAITS = { medicine: 'Waits until you’ve answered your medicine.', focus: 'Waits until your focus session is over.', game: 'Waits until your round is over.', fullscreen: 'Waits until the fullscreen app is closed.', standing: 'You’re standing, so the break waits.', 'stand-first': 'Standing comes first this time.', spacing: 'Not so soon after the last one.' };
/** What's going on, as a title and a line. */
function says() {
  const t = v.timer; const st = v.stand; const s = v.settings; if (!v.on) return ['Breaks are off', 'A short rest every now and then: you breathe, your eyes get to move, and if you like you stand up for a while.']; if (v.other) return ['Focus Point does it', 'Forty holds back while it’s open.'];
  const stand = !s.standEnabled ? '' : st.phase === 'sitting' ? (st.held ? ' Standing waits.' : ` Standing at ${hm(st.dueAt)}.`) : st.phase === 'standing' ? ` You’re standing until ${hm(st.standingEndsAt)}.` : '';
  if (t.phase === 'working') return [`${t.nextIsLong ? 'Long break' : 'Break'} at ${hm(t.endsAt)}`, `${long((t.nextIsLong ? s.longBreakMinutes : s.breakMinutes) * 60000)} of rest.${stand}`]; if (t.phase === 'break') return ['You’re on a break', '']; if (t.phase === 'waiting') return ['The break is over', ''];
  if (t.phase === 'paused') return [t.endsAt ? `Paused until ${hm(t.endsAt)}` : 'Paused', `No breaks until then.${stand}`.replace(t.endsAt ? '' : ' until then', '')]; if (t.phase === 'away') return ['You were away', 'The time starts again when you touch the mouse or a key.'];
  return ['A break is waiting', t.deferReason === 'zone' && t.zone ? `${t.zone.label} until ${hm(t.zone.endsAt)}.` : WAITS[t.deferReason] || 'It comes in a moment.'];
}
/** How much of the work time is over, 0 to 1; and what the middle of the ring shows. */
const share = () => { const t = v.timer; return v.on && !v.other && t.endsAt && t.totalMs ? 1 - Math.max(0, t.endsAt - Date.now()) / t.totalMs : 0; };

// ---- the button
export function restButton() {
  const NS = 'http://www.w3.org/2000/svg'; const arc = document.createElementNS(NS, 'svg'); arc.setAttribute('viewBox', '0 0 40 40'); arc.setAttribute('class', 'rs-arc'); arc.setAttribute('aria-hidden', 'true'); const c = document.createElementNS(NS, 'circle'); const L = 2 * Math.PI * 18; for (const [k, x] of Object.entries({ cx: 20, cy: 20, r: 18, 'stroke-dasharray': L, 'stroke-dashoffset': L })) c.setAttribute(k, x); arc.append(c);
  const b = iconButton('coffee', 'Breather', () => openRest(), { class: 'icon-btn rs-btn', dataset: { look: 'off' } }); b.append(arc);
  const paint = () => { if (!v || document.hidden) return; const p = v.timer.phase === 'working' ? share() : 0; b.dataset.look = !v.on ? 'off' : v.other ? 'other' : v.timer.phase === 'deferred' ? 'wait' : p ? 'on' : 'off'; c.setAttribute('stroke-dashoffset', L * (1 - p)); const name = v.on ? `Breather: ${says()[0]}` : 'Breather'; if (b.title !== name) { b.title = name; b.setAttribute('aria-label', name); } };
  watchers.add(paint); window.api.onRestChanged(got); api().get().then(got).catch(() => {}); setInterval(paint, 10000); document.addEventListener('visibilitychange', paint); return b;
}

// ---- the menu
const MIXES = [['Rainy night', { rain: 0.7, dream: 0.5 }, 'drop'], ['Dreamscape', { dream: 0.9, wind: 0.15 }, 'moon-star'], ['Seaside', { dream: 0.25, ocean: 0.85, wind: 0.25 }, 'waves'], ['Cabin', { rain: 0.45, wind: 0.25, fire: 0.7 }, 'flame'], ['Storm', { rain: 0.95, wind: 0.6 }, 'wind'], ['My music', { custom: 0.9 }, 'star']];
const LAYERS = [['rain', 'Rain', 'drop'], ['dream', 'Dream', 'moon-star'], ['ocean', 'Ocean', 'waves'], ['wind', 'Wind', 'wind'], ['fire', 'Fire', 'flame'], ['custom', 'My music', 'star']];
const whole = (mix) => Object.fromEntries(LAYERS.map(([id]) => [id, mix[id] || 0]));
const DAYS = [[1, 'M'], [2, 'T'], [3, 'W'], [4, 'T'], [5, 'F'], [6, 'S'], [0, 'S']]; const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
/** The usual lengths, with yours among them if it's another one. */
const lengths = (list, mine, unit = 'min') => [...new Set([...list, mine])].sort((a, b) => a - b).map((n) => [n, n === 0 ? 'None' : n < 1 ? `${Math.round(n * 60)} s` : `${n}${list.length > 6 ? '' : ` ${unit}`}`]);

let isOpen = false; let lastTab = 'rhythm';
export async function openRest() {
  if (isOpen || document.querySelector('dialog[open]')) return; isOpen = true; let engine = null; let clock = 0; let paint = null; let offAlarm = null;
  try {
    got(await api().get());
    await sheet((close) => {
      const set = async (patch) => { try { got(await api().set(patch)); } catch (err) { toast(plain(err), 5000); } return v; };
      const act = async (what, arg) => { try { got(await api().do(what, arg)); return true; } catch (err) { toast(plain(err), 5000); return false; } };
      const row = (label, box, cls = '') => h('div', { class: `rs-row ${cls}`.trim() }, h('span', {}, label), box);
      const pick = (key, label, options, o = {}) => choices({ label, options, value: v.settings[key], cols: options.length, onChange: (x) => { set({ [key]: x }); o.then?.(x); } });
      const flags = (label, list) => choices({ label, many: true, cols: list.length, options: list.map(([k, text]) => [k, text]), value: new Set(list.map(([k]) => k).filter((k) => v.settings[k])), onChange: (on, k) => set({ [k]: on.has(k) }) });
      const yes = (key, label, off = 'Off', on = 'On', then) => pick(key, label, [[false, off], [true, on]], { then });
      const s = v.settings;

      // what's going on
      const big = h('span', { class: 'figure' }); const dial = ring(0, 'Time until the break', big); const title = h('h2', {}); const line = h('p', { class: 'small muted' }); const acts = h('div', { class: 'rs-acts' }); const power = h('button', { class: 'btn small ghost', type: 'button', onclick: () => set({ enabled: false }) }, 'Turn off'); const again = h('button', { class: 'btn small ghost', type: 'button', onclick: () => act('restart') }, icon('rotate-ccw'), 'Start again');
      const PAUSES = [[15, '15 min'], [30, '30 min'], [60, '1 h'], [120, '2 h'], [null, 'Until I go on']]; const pause = h('div', { class: 'rs-pause', role: 'group', 'aria-label': 'Pause' }, h('span', {}, 'Pause'), PAUSES.map(([m, text]) => h('button', { type: 'button', onclick: () => act('pause', m) }, text)));
      const note = h('div', { class: 'rs-note', hidden: true }); let shown = '';
      paint = () => {
        const [a, b] = says(); if (title.textContent !== a) title.textContent = a; if (line.textContent !== b) line.textContent = b; const t = v.timer; const busy = v.on && !v.other; const count = busy && t.endsAt ? mmss(t.endsAt - Date.now()) : null; dial.set(share()); if (count) { if (big.textContent !== count) big.textContent = count; } else if (!big.querySelector('.icon')) fill(big, icon('coffee'));
        power.hidden = !v.on; again.hidden = !(v.on && !v.other && t.phase === 'working'); pause.hidden = !v.on || v.other || t.phase === 'paused'; const key = JSON.stringify([v.on, v.other, t.phase, s.standEnabled, v.stand.phase, v.settings.standEnabled]); if (key === shown) return; shown = key;
        const rest = async (what) => { if (await act(what)) close(); };
        fill(acts, !v.on ? h('button', { class: 'btn primary', type: 'button', autofocus: true, onclick: () => set({ enabled: true }) }, icon('play'), 'Start') : v.other ? null : [
          h('button', { class: 'btn primary small', type: 'button', onclick: () => rest('breakNow') }, 'Rest now'), v.settings.standEnabled && v.stand.phase === 'sitting' ? h('button', { class: 'btn small', type: 'button', onclick: () => rest('standNow') }, 'Stand now') : null, v.stand.phase === 'standing' ? null : null,
          t.phase === 'paused' ? h('button', { class: 'btn small', type: 'button', onclick: () => act('resume') }, icon('play'), 'Go on') : null]);
        const seen = localStorage.getItem('rest.brought'); note.hidden = !(v.on && v.other) && !(v.brought && !seen); note.classList.toggle('quiet', !v.other);
        if (v.other && v.on) fill(note, h('p', {}, h('b', {}, 'Focus Point is still open. '), 'You’d get every break twice, so Forty waits. Quit it in its own tray menu, then uninstall it: your settings and your days are already here.'), h('button', { class: 'btn small', type: 'button', onclick: () => api().apps() }, 'Windows’ app list'));
        else if (!note.hidden) fill(note, h('p', {}, h('b', {}, 'Everything from Focus Point is here: '), 'your times, sounds, quiet times and days. You can uninstall it now.'), h('button', { class: 'btn small', type: 'button', onclick: () => { try { localStorage.setItem('rest.brought', '1'); } catch { /* it's said again */ } note.hidden = true; } }, 'Good'));
      };

      // how often
      const rhythm = () => [
        row('Work for', pick('workMinutes', 'Work for, minutes', lengths([20, 25, 30, 45, 50, 60, 90], s.workMinutes))), row('Then rest for', pick('breakMinutes', 'Rest for, minutes', lengths([0.5, 1, 2, 3, 5, 10], s.breakMinutes))),
        row('A longer one', choices({ label: 'A longer break', cols: 5, options: [[0, 'Never'], ...[...new Set([2, 3, 4, 6, s.longBreakEvery])].sort((a, b) => a - b).map((n) => [n, `Every ${n}${n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`])], value: s.longBreakEnabled ? s.longBreakEvery : 0, onChange: (n) => { set(n ? { longBreakEnabled: true, longBreakEvery: n } : { longBreakEnabled: false }); longer.classList.toggle('dim', !n); } })), longer,
        row('Told before', pick('warningSeconds', 'A card before the break', [...new Set([0, 30, 60, 120, s.warningSeconds])].sort((a, b) => a - b).map((n) => [n, n === 0 ? 'Not at all' : n < 60 ? `${n} s` : `${Math.round(n / 6) / 10} min`]))), row('Away counts', pick('idleResetMinutes', 'Time away that counts as a rest', [[0, 'Never'], ...lengths([3, 5, 10], s.idleResetMinutes || 5)])),
        h('div', { class: 'rs-line' }, h('p', { class: 'small muted' }, 'No mouse and no keys for that long was a rest already, so the time starts again. Locking the PC always counts.'), pill('Standard settings', async () => { if (await ask('Back to the standard settings?', 'Rhythm, break, standing and sound go back to how they came. Your quiet times, tips and music stay.', 'Set them back') && await act('reset')) { close(); setTimeout(openRest, 80); } }))];
      const longer = row('It lasts', pick('longBreakMinutes', 'Long break, minutes', lengths([5, 10, 15, 20, 30], s.longBreakMinutes)), s.longBreakEnabled ? '' : 'dim');

      // the break itself
      const may = row('You may', flags('You may', [['allowSkip', 'Skip it'], ['allowSnooze', 'Move it']])); const later = row('Move it by', pick('snoozeMinutes', 'Move it by, minutes', lengths([3, 5, 10, 15], s.snoozeMinutes))); const strict = (on) => { may.classList.toggle('dim', on); later.classList.toggle('dim', on); }; strict(s.strictMode);
      const screen = () => [row('On the screen', pick('breakActivity', 'On the screen', [['breathe', 'Breathe'], ['eyes', 'Eyes'], ['alternate', 'In turn'], ['none', 'Quiet']])), row('It also', flags('A break also', [['pauseMedia', 'Pauses videos and music'], ['showTips', 'Shows a tip']])), may, later, row('Strict', yes('strictMode', 'Strict', 'Off', 'Strict', strict)), row('At the end', yes('confirmEnd', 'At the end', 'Closes itself', 'Waits for me')),
        h('div', { class: 'rs-line' }, h('p', { class: 'small muted' }, 'Strict: no skipping, and Alt+Tab and the Windows key rest too. Holding Esc for 5 seconds always gets you out, and so does a medicine.'), pill('Your tips', () => editTips()))];
      const editTips = () => sheet((shut) => { const box = h('textarea', { 'aria-label': 'Your tips, one on each line', spellcheck: 'false' }, v.settings.tips.join('\n')); return [h('h2', {}, 'Your tips'), h('p', { class: 'small muted' }, 'One on each line. A break shows one of them.'), box, h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => shut() }, 'Cancel'), h('button', { class: 'btn primary', type: 'button', onclick: async () => { await set({ tips: box.value.split('\n') }); shut(); } }, 'Save'))]; }, { cls: 'rs-tips', label: 'Your tips' });

      // standing
      const learned = () => { const l = v.learned; return l.learning ? 'Smart order: never a break and a stand at once. It’s still learning which you’d rather do.' : `Smart order: at least ${l.gapMin} minutes between a break and a stand. In the ${l.part} you’d rather ${l.prefer === 'stand' ? 'stand' : 'rest'} first.`; };
      const standRows = [row('Every', pick('standEveryMinutes', 'Stand every, minutes', lengths([30, 45, 60, 90, 120], s.standEveryMinutes))), row('Stay up for', pick('standMinutes', 'Stay standing for, minutes', lengths([5, 10, 15, 20, 30], s.standMinutes))), row('Moves', pick('standRoutine', 'Moves while you stand', [['short', 'Pelvic floor'], ['full', 'Longer'], ['stretch', 'Stretch'], ['mix', 'Both'], ['none', 'None']])), row('Also', flags('Also', [['standVoice', 'Spoken cues'], ['smartOrder', 'Smart order']]))]; const dim = (on) => standRows.forEach((r) => r.classList.toggle('dim', !on)); dim(s.standEnabled);
      const standing = () => [row('Stand up', yes('standEnabled', 'Remind me to stand', 'Off', 'Remind me', dim)), ...standRows, h('p', { class: 'small muted' }, 'When it’s time: follow the moves on the whole screen, or keep working with one small move in the corner every few minutes.'), h('div', { class: 'rs-line' }, h('p', { class: 'small muted' }, learned(), stands ? ` You’re at level ${levelFor(stands)} of 3 after ${stands} stands.` : ''), pill('Pelvic floor guide', () => api().guide())), h('p', { class: 'small muted' }, 'For wellness, not medical advice. With pain, or after surgery, ask a physiotherapist first.')];

      // sound
      const bars = {}; const mixNow = () => v.settings.mix; const same = () => MIXES.find(([, m]) => LAYERS.every(([id]) => Math.abs((m[id] || 0) - mixNow()[id]) < 0.02))?.[0] ?? null;
      const presets = choices({ label: 'Mixes', cls: 'rs-mixes', cols: 6, options: MIXES.map(([n]) => [n, n]), value: same(), onChange: async (n) => { const m = whole(MIXES.find(([x]) => x === n)[1]); for (const [id] of LAYERS) { bars[id].value = m[id]; bars[id].style.setProperty('--at', `${m[id] * 100}%`); } engine?.setMix(m); await set({ mix: m }); if (n === 'My music' && !v.music.length) toast('Add your music below first.'); } });
      const bar = (id, label, ic, value, live, keep) => { const b = bars[id] = slider({ label, min: 0, max: 1, step: 0.01, value, onInput: live }); b.addEventListener('change', () => keep(Number(b.value))); return h('label', {}, icon(ic), label, b); };
      const listen = h('button', { class: 'btn small', type: 'button', onclick: () => (engine ? quiet() : hear()) }, icon('play'), 'Listen'); const quiet = () => { engine?.stop(0.6); engine = null; fill(listen, icon('play'), 'Listen'); };
      const hear = () => { engine = new SoundEngine(); fill(listen, icon('pause'), 'Stop'); engine.start({ ...v.sound, fadeIn: 0.8 }).catch((err) => { quiet(); toast(plain(err), 5000); }); };
      const files = h('div', { class: 'rs-files' }); const showFiles = () => { fill(files, v.music.map((name, i) => h('span', { class: 'chip' }, h('span', { title: name }, name), h('button', { type: 'button', 'aria-label': `Take ${name} out`, onclick: async () => { got(await api().removeMusic(i)); showFiles(); engine?.setCustom(v.sound.customUrls); } }, icon('close'))))); files.hidden = !v.music.length; };
      const sound = () => { showFiles(); return [row('In a break', yes('soundEnabled', 'Sound in a break', 'Silent', 'Sound')), presets, h('div', { class: 'rs-mix' }, LAYERS.map(([id, label, ic]) => bar(id, label, ic, s.mix[id], (x) => engine?.setMix({ [id]: x }), async (x) => { await set({ mix: { [id]: x } }); presets.value = same(); }))),
        h('div', { class: 'rs-mix' }, bar('volume', 'Volume', 'volume-2', s.masterVolume, (x) => engine?.setMaster(x), (x) => set({ masterVolume: x })), h('div', { class: 'rs-line' }, listen, pill('Add music', async () => { got(await api().addMusic()); showFiles(); engine?.setCustom(v.sound.customUrls); }, { ic: 'plus' }))), files, row('Your music', yes('customShuffle', 'Order of your music', 'In order', 'Shuffled'))]; };

      // what a break waits for
      const list = h('div', { class: 'rs-zones' });
      const showZones = () => { const zones = v.settings.zones; const change = async (i, patch) => { await set({ zones: zones.map((z, k) => (k === i ? { ...z, ...patch } : z)) }); };
        fill(list, zones.map((z, i) => { const days = choices({ label: `Days of ${z.label || 'this time'}`, many: true, cols: 7, options: DAYS.map(([d, t]) => [d, t]), value: new Set(z.days), onChange: (on) => change(i, { days: [...on] }).then(() => { zones[i].days = [...on]; }) }); [...days.children].forEach((b, k) => b.setAttribute('aria-label', DAY_NAMES[DAYS[k][0]]));
          const time = (key, label) => h('input', { type: 'time', 'aria-label': label, value: z[key], onchange: (e) => { if (e.target.value) { zones[i][key] = e.target.value; change(i, { [key]: e.target.value }); } } });
          return h('div', { class: `rs-zone ${z.enabled ? '' : 'off'}`.trim() }, h('input', { type: 'text', 'aria-label': 'Name', placeholder: 'Name', maxlength: 60, value: z.label, onchange: (e) => { zones[i].label = e.target.value; change(i, { label: e.target.value }); } }), days, h('span', {}, time('start', 'From'), time('end', 'Until')), iconButton('eye', z.enabled ? 'It counts. Leave it out for now' : 'Left out for now. Let it count again', async () => { await change(i, { enabled: !z.enabled }); showZones(); }, { 'aria-pressed': String(z.enabled) }), iconButton('close', `Take ${z.label || 'this time'} out`, async () => { await set({ zones: zones.filter((_, k) => k !== i) }); showZones(); })); })); };
      const waits = () => { showZones(); return [row('Wait for', flags('Breaks wait for', [['holdForFocus', 'Focus sessions'], ['holdForGames', 'Games in Mind'], ['holdForFullscreen', 'Fullscreen apps']])), row('Fullscreen, up to', pick('fullscreenMaxWaitMinutes', 'Wait for a fullscreen app, at most', [[0, 'No limit'], ...lengths([15, 30, 60, 90], s.fullscreenMaxWaitMinutes || 30)])),
        h('div', { class: 'rs-line' }, h('b', {}, 'Quiet times'), h('p', { class: 'small muted' }, 'A class, a meeting: breaks and standing wait until it’s over.'), pill('Add', async () => { await set({ zones: [...v.settings.zones, { label: 'Meeting', days: [1, 2, 3, 4, 5], start: '09:00', end: '10:00', enabled: true }] }); showZones(); list.lastElementChild?.querySelector('input')?.select(); }, { ic: 'plus' })), list, h('p', { class: 'small muted' }, 'A game holds a break for 15 minutes at most. A medicine always comes first: a break closes at once when one is due.')]; };

      // your week
      let days = {}; let stands = 0; let back = 0; const weekBox = h('div', { class: 'rs-part' }); const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const drawWeek = () => {
        const from = new Date(); from.setHours(12, 0, 0, 0); from.setDate(from.getDate() - ((from.getDay() + 6) % 7) - back * 7); const week = Array.from({ length: 7 }, (_, i) => { const d = new Date(from); d.setDate(d.getDate() + i); return { d, x: days[key(d)] || {} }; }); const sum = (f) => week.reduce((n, w) => n + (w.x[f] || 0), 0); const work = sum('workMs'); const rested = sum('restMs'); const older = Object.keys(days).some((k) => k < key(from));
        const before = Array.from({ length: back ? 7 : week.findIndex((w) => key(w.d) === key(new Date())) + 1 }, (_, i) => { const d = new Date(from); d.setDate(d.getDate() - 7 + i); return days[key(d)]?.restMs || 0; }).reduce((a, b) => a + b, 0); const diff = rested - before; const than = back ? 'the week before' : 'this time last week';
        const versus = !before ? '' : Math.abs(diff) < 60000 ? `As much as ${than}. ` : `${long(Math.abs(diff))} ${diff > 0 ? 'more' : 'less'} than ${than}. `;
        const short = (d) => d.toLocaleDateString('en', { day: 'numeric', month: 'short' }); const tile = (value, label) => h('div', {}, h('b', {}, value), h('span', {}, label)); const none = !week.some((w) => w.x.workMs || w.x.restMs || w.x.standMs);
        fill(weekBox, h('div', { class: 'rs-week' }, iconButton('left', 'The week before', () => { back += 1; drawWeek(); }, { disabled: !older }), h('b', {}, `${back === 0 ? 'This week' : back === 1 ? 'Last week' : `${short(week[0].d)} to ${short(week[6].d)}`}: ${long(rested)} of rest`), iconButton('right', 'The week after', () => { back -= 1; drawWeek(); }, { disabled: back === 0 })),
          columnChart(week.map(({ d, x }) => ({ label: d.toLocaleDateString('en', { weekday: 'long' }), short: d.toLocaleDateString('en', { weekday: 'short' }), value: Math.round((x.restMs || 0) / 6000) / 10, detail: `${d.toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long' })}: ${x.completed || 0} breaks, ${long(x.standMs || 0)} standing` })), { width: 620, height: 170, format: (n) => String(n), name: 'Rested', max: 10, ariaLabel: 'Minutes of rest on each day of the week', table: false }),
          h('div', { class: 'rs-tiles' }, tile(String(sum('completed')), 'breaks taken'), tile(String(sum('skipped') + sum('snoozed')), 'skipped or moved'), tile(long(sum('standMs')), `standing, ${sum('stands')} times`), tile(long(work), 'at the screen'), tile(work > 0 ? `${Math.round((rested / (work / 3600000)) / 6000) / 10} min` : '–', 'rest per hour')),
          h('div', { class: 'rs-line' }, h('p', { class: 'small muted' }, `${none ? 'Nothing in this week yet: your first break fills it. ' : `${versus}Minutes of rest, day by day. `}These days stay on this PC, and your backups have them.`), Object.keys(days).length ? pill('Clear', async () => { if (await ask('Clear these days?', 'Every day of breaks and standing is deleted from this PC. A backup from before still has them.', 'Clear them')) { await api().clearDays(); days = {}; back = 0; drawWeek(); } }, { cls: 'ghost' }) : null));
      };

      const TABS = [['rhythm', 'Rhythm', rhythm], ['break', 'Break', screen], ['stand', 'Standing', standing], ['sound', 'Sound', sound], ['waits', 'Waits', waits], ['week', 'Week', null]];
      const parts = Object.fromEntries(TABS.map(([id, label, make]) => [id, make ? h('div', { class: 'rs-part', role: 'group', 'aria-label': label }, make()) : weekBox])); drawWeek();
      const show = (id) => { lastTab = id; for (const [k, el] of Object.entries(parts)) el.toggleAttribute('inert', k !== id); }; show(lastTab);
      api().days().then((d) => { days = d; stands = Object.values(d).reduce((n, x) => n + (x.stands || 0), 0); drawWeek(); if (stands) fill(parts.stand, standing()); });
      paint(); watchers.add(paint); clock = setInterval(paint, 1000); offAlarm = window.api.onAlarmActive((on) => { if (on) quiet(); });
      return [h('div', { class: 'rs-name' }, h('span', { class: 'rs-mark' }, icon('coffee')), h('h1', {}, 'Breather'), h('p', { class: 'small muted' }, 'Breaks and standing'), again, power, iconButton('close', 'Close', () => close())),
        h('div', { class: 'rs-head' }, dial, h('div', {}, title, line, acts, pause)), note, h('div', { class: 'rs-tabs' }, choices({ label: 'What to change', cols: 6, options: TABS.map(([id, label]) => [id, label]), value: lastTab, onChange: show })), h('div', { class: 'rs-body' }, Object.values(parts))];
    }, { cls: 'rest-sheet', label: 'Breather' });
  } catch (err) { toast(plain(err), 5000); } finally { isOpen = false; clearInterval(clock); watchers.delete(paint); engine?.stop(0.3); offAlarm?.(); }
}
