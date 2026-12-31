// The first run: five short steps over the whole window, with a small Forty on the right that answers to every choice.
// Every step can be skipped, and everything here has its own place later.
import { h, fill, toast, plural } from '../ui/dom.js';
import { icon, logo } from '../ui/icons.js';
import { keyOf } from '../../shared/recurrence.js';
import { state, lifeStart } from '../state.js';
import { choices, ring } from '../ui/kit.js';
import { themeRow, wallRow } from '../ui/themes.js';
import { motion } from '../ui/motion.js';
import { addTyped, howOften, soundTest } from '../life/meds.js';

const { life, meds } = window.api;
const said = (err) => toast(String(err.message).replace(/^.*?Error: /, ''), 6000);
const mins = (t) => (t ? Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)) : 0);

export async function renderWelcome(view) {
  const { GAMES } = await import('../gym/games/registry.js');
  const [stats, cards, streak, info] = await Promise.all([window.api.statsSummary(), window.api.cardCount(), window.api.streak(), window.api.info()]);
  let d = null; try { d = await life.today(); } catch { /* the Life database didn't open: only the look makes sense */ }
  const lessons = Object.values(state.settings.chessProgress || {}).filter((x) => x.done).length;
  const had = [stats.totals.games && plural(stats.totals.games, 'round'), cards && plural(cards, 'review card'), stats.totals.keywords && plural(stats.totals.keywords, 'topic'), lessons && plural(lessons, 'chess lesson'), streak.current > 1 && `a ${streak.current}-day streak`].filter(Boolean);
  const list = had.length > 1 ? `${had.slice(0, -1).join(', ')} and ${had.at(-1)}` : had[0];
  // what the small Forty shows: kept here, so it's the same from step to step
  const now = { name: d?.me.name || '', wake: d?.me.wake || '07:00', bed: d?.me.bed || '23:00', water: d?.goals.water || 8, off: new Set(state.settings.spacesOff || []), looks: new Map([['checkIn', d?.me.checkIn], ['midday', d?.me.midday], ['closeOut', d?.me.closeOut]].filter(([, t]) => t)) };
  let at = 0; let busy = false;

  // --- the small Forty
  const live = h('div', { class: 'wl-live', 'aria-hidden': 'true' });
  function picture() {
    const a = mins(now.wake); let b = mins(now.bed); if (b <= a) b += 1440; const pos = (t) => Math.max(0, Math.min(100, ((mins(t) + (mins(t) < a ? 1440 : 0) - a) / (b - a)) * 100));
    const card = (space, name, ic, text, body) => h('div', { class: `lp-card ${now.off.has(space) ? 'gone' : ''}`, 'data-space': space }, h('b', {}, icon(ic), name), body, h('span', { class: 'small' }, text));
    fill(live, h('div', { class: 'lp-bar' }, [['life', 'Life'], ['work', 'Work'], ['gym', 'Mind']].filter(([s]) => !now.off.has(s)).map(([, n], i) => h('i', { class: i ? '' : 'on' }, n))),
      h('div', { class: 'wl-hello' }, h('span', { class: 'figure' }, `Good morning${now.name ? `, ${now.name}` : ''}`), h('div', { class: 'wl-day' }, h('span', { class: 'label' }, now.wake), h('div', { class: 'wl-track' }, [...now.looks].map(([k, t]) => h('i', { style: { left: `${pos(t)}%` }, 'data-k': k }, icon('bell')))), h('span', { class: 'label' }, now.bed))),
      h('div', { class: 'lp-cards' }, card('life', 'Life', 'today', `${plural(now.water, 'glass', 'glasses')} of water`, h('div', { class: 'lp-ring' }, ring(0.6, '', h('span', { class: 'figure' }, `${Math.round(now.water * 0.6)}/${now.water}`)))),
        card('work', 'Work', 'jobs', 'Where every job stands', h('div', { class: 'lp-bars' }, [90, 62, 40, 22, 12].map((n) => h('i', { style: { height: `${n}%` } })))), card('gym', 'Mind', 'train', `${GAMES.length} games, chess, topics`, h('div', { class: 'lp-lines' }, [92, 70, 80, 46].map((n) => h('i', { style: { width: `${n}%` } }))))));
  }

  const steps = [
    () => ({
      title: 'Make it look like yours',
      body: [h('p', { class: 'muted' }, 'When your mind says you’re done, you’re at 40 %. Forty is for the rest.'), themeRow(), h('h3', {}, 'Wallpaper'), wallRow(),
        h('p', { class: 'safe' }, icon('check'), list ? `Mind Gym is now called Forty. Your old training data is safe in Mind: ${list}.` : 'Everything stays on this PC. No account, no tracking.')],
    }),
    () => {
      const name = h('input', { type: 'text', value: now.name, maxlength: 60, autocomplete: 'off', placeholder: 'Optional', oninput: () => { now.name = name.value.trim(); picture(); } });
      const time = (k) => h('input', { type: 'time', value: now[k], onchange: (e) => { if (e.target.value) { now[k] = e.target.value; picture(); } } }); const wake = time('wake'); const bed = time('bed');
      const f = (label, el) => h('label', { class: 'f' }, h('span', {}, label), el);
      return {
        title: 'You, on a normal day',
        body: [f('What should Forty call you?', name), h('div', { class: 'four' }, f('You get up at', wake), f('You go to bed at', bed)), h('div', { class: 'f' }, h('span', {}, 'Glasses of water a day'), choices({ label: 'Glasses of water a day', cols: 5, value: now.water, options: [...new Set([4, 6, 8, 10, 12, now.water])].sort((x, y) => x - y).map((n) => [n, String(n)]), onChange: (v) => { now.water = v; picture(); } })), h('p', { class: 'muted small' }, 'Only starting points. They’re in Settings, Life.')],
        save: async () => { await life.goals({ water: now.water }); await life.me({ name: name.value, wake: wake.value, bed: bed.value }); d = await life.today(); },
      };
    },
    () => {
      const box = h('div', { class: 'wl-spaces', role: 'group', 'aria-label': 'What do you want to use?' });
      const cell = (id, name, ic, text, fixed) => h('button', { type: 'button', 'aria-pressed': String(!now.off.has(id)), disabled: fixed || null, onclick: (e) => { if (!now.off.delete(id)) now.off.add(id); e.currentTarget.setAttribute('aria-pressed', String(!now.off.has(id))); picture(); } }, icon(ic), h('b', {}, name), h('span', { class: 'small' }, text), fixed ? h('span', { class: 'label' }, 'Always there') : null);
      box.append(cell('life', 'Life', 'today', 'To-dos, habits, reminders and medicine. The medicine alarm keeps ringing until you answer it.', true), cell('work', 'Work', 'jobs', 'Every job you apply for: where it stands, your interviews, and who answers.'), cell('gym', 'Mind', 'train', `All ${GAMES.length} games, chess, topics and reviews. None of it shows up in Life.`));
      return { title: 'What do you want to use?', body: [h('p', { class: 'muted' }, 'Tap one to leave it out. Nothing is deleted, and it’s back with one switch in Settings, Bar and pages.'), box], save: async () => { state.settings = await window.api.setSettings({ spacesOff: [...now.off] }); } };
    },
    () => {
      const LOOKS = [['checkIn', 'Morning', '08:00'], ['midday', 'Midday', '13:00'], ['closeOut', 'Evening', '21:00']]; const on = new Set(now.looks.keys());
      return {
        title: 'When should Forty remind you?',
        body: [h('p', {}, 'In the morning: how you feel and what’s on. At midday: what’s left. In the evening: what moves to tomorrow. Tap to turn one on or off.'),
          choices({ label: 'Daily reminders', many: true, value: on, options: LOOKS.map(([k, name, t]) => [k, `${name}, ${d.me[k] || t}`]), onChange: () => { now.looks = new Map(LOOKS.filter(([k]) => on.has(k)).map(([k, , t]) => [k, d.me[k] || t])); picture(); } }),
          h('p', { class: 'muted small' }, 'Your to-dos can have their own reminders too. All of them are in Settings, Reminders.')],
        save: async () => { await life.me(Object.fromEntries(LOOKS.map(([k, , t]) => [k, on.has(k) ? d.me[k] || t : '']))); d = await life.today(); },
      };
    },
    () => {
      const have = h('ul', { class: 'have' }); const heard = h('span', { class: 'small', role: 'status' });
      const line = h('input', { type: 'text', maxlength: 300, placeholder: 'Name 50 mg, 1 tablet every day at 8am', 'aria-label': 'A medicine and when you take it', autocomplete: 'off' });
      const draw = async () => { const p = await meds.page(); fill(have, p.medicines.map((m) => h('li', {}, h('b', {}, m.name), ` ${howOften(m.schedule).toLowerCase()}${m.status === 'draft' ? ' (a draft, it doesn’t ring yet)' : ''}`))); if (p.settings.soundTestedAt) heard.textContent = 'You heard the alarm on this PC.'; return p; };
      draw().catch(said);
      return {
        title: 'Do you take any medicine?',
        body: [h('p', {}, 'If not, you’re done. If you do, type it and check what was understood. At that time a soft bell rings. If you don’t answer it, an alarm follows and rings until you say you took it.'),
          h('form', { class: 'row', onsubmit: async (e) => { e.preventDefault(); try { if (await addTyped(await meds.page(), line.value)) { line.value = ''; await draw(); } } catch (err) { said(err); } } }, line, h('button', { class: 'btn', type: 'submit' }, 'Add')),
          have, h('div', { class: 'row' }, h('button', { class: 'btn', type: 'button', onclick: async () => { try { const yes = await soundTest(); heard.textContent = yes ? 'Good, you heard it.' : ''; } catch (err) { said(err); } } }, icon('bell'), 'Ring a test alarm'), heard),
          h('p', { class: 'muted small' }, 'Forty has to be running, and the PC on, for the alarm to ring. It doesn’t give medical advice.')],
      };
    },
  ];
  const n = d ? steps.length : 1;
  const finish = async () => {
    if (busy) return; busy = true;
    try { state.settings = await window.api.setSettings({ welcomed: true, knowsName: true, lastSeenVersion: info.version, persistNotice: false, helloOn: keyOf(new Date()) }); } catch (err) { said(err); }
    motion.run([left], { opacity: [1, 0], translateX: [0, -60], duration: 260, ease: 'inCubic' }); // the small Forty grows into the real one
    await Promise.race([motion.run([live], { scale: [1, 1.5], opacity: [1, 0], duration: 620, ease: 'inOutCubic' }), new Promise((r) => { setTimeout(r, 700); })]); location.hash = `#${lifeStart()}`;
  };
  let step = null; const go = async (by) => { if (busy) return; busy = true; try { if (by > 0) await step.save?.(); at += by; busy = false; if (at >= n) await finish(); else draw(by); } catch (err) { said(err); } finally { if (at < n) busy = false; } };
  const left = h('section', { class: 'lg-card welcome' }); const dots = h('ol', { class: 'wl-dots', 'aria-hidden': 'true' }, Array.from({ length: n }, () => h('li', {})));
  function draw(by = 0) {
    step = steps[at](); const title = h('h1', { tabindex: -1 }, step.title); const body = h('div', { class: 'wl-body' }, title, step.body); [...dots.children].forEach((x, i) => { x.className = i === at ? 'on' : i < at ? 'past' : ''; });
    fill(left, h('div', { class: 'wl-top' }, logo(), h('span', { class: 'label' }, `${at + 1} of ${n}`), dots), body,
      h('div', { class: 'actions' }, h('button', { class: 'btn ghost', type: 'button', onclick: finish }, at === n - 1 ? 'Skip' : 'Skip the rest'), h('span', { class: 'grow' }), at ? h('button', { class: 'btn', type: 'button', onclick: () => go(-1) }, 'Back') : null, h('button', { class: 'btn primary', type: 'button', onclick: () => go(1) }, at === n - 1 ? 'Start' : 'Next')));
    picture(); title.focus({ preventScroll: true }); if (by) motion.run([body], { translateX: [by * 60, 0], opacity: [0, 1], duration: 320, ease: 'outCubic' });
  }
  const keys = (e) => { if (document.querySelector('dialog[open]') || e.target.closest?.('input, textarea, [role="radio"], .choices, .looks')) return; if (e.key === 'ArrowRight') go(1); else if (e.key === 'ArrowLeft' && at) go(-1); };
  document.addEventListener('keydown', keys); document.documentElement.classList.add('in-welcome');
  view.append(h('div', { class: 'page welcome-page fills' }, left, live));
  draw();
  return () => { document.removeEventListener('keydown', keys); document.documentElement.classList.remove('in-welcome'); };
}
