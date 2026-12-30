// The first run of 2.0: four short steps, each of which can be skipped. Everything here can also be
// changed later in its own place.
import { h, fill, toast, plural } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { state, lifeStart } from '../state.js';
import { choices } from '../ui/kit.js';
import { addTyped, howOften, soundTest } from '../life/meds.js';

const { life, meds } = window.api;
const said = (err) => toast(String(err.message).replace(/^.*?Error: /, ''), 6000);

export async function renderWelcome(view) {
  const { GAMES } = await import('../gym/games/registry.js');
  const [stats, cards, streak, info] = await Promise.all([window.api.statsSummary(), window.api.cardCount(), window.api.streak(), window.api.info()]);
  let d = null; try { d = await life.today(); } catch { /* the Life database didn't open: only the first step makes sense */ }
  const lessons = Object.values(state.settings.chessProgress || {}).filter((x) => x.done).length;
  const had = [stats.totals.games && plural(stats.totals.games, 'round'), cards && plural(cards, 'review card'), stats.totals.keywords && plural(stats.totals.keywords, 'topic'), lessons && plural(lessons, 'chess lesson'), streak.current > 1 && `a ${streak.current}-day streak`].filter(Boolean);
  const list = had.length > 1 ? `${had.slice(0, -1).join(', ')} and ${had.at(-1)}` : had[0];
  let at = 0;
  const box = h('section', { class: 'lg-card hero welcome' });
  const finish = async () => { try { state.settings = await window.api.setSettings({ welcomed: true, knowsName: true, lastSeenVersion: info.version, persistNotice: false }); } catch (err) { said(err); } location.hash = `#${lifeStart()}`; };

  const steps = [
    () => ({
      title: 'Your day, your job search and your training',
      body: [h('p', { class: 'muted' }, 'When your mind says you’re done, you’re at 40 %. Forty is for the rest.'), h('div', { class: 'two-spaces' },
        h('div', {}, h('h3', {}, icon('today'), 'Life'), h('p', {}, 'Your to-dos, habits, reminders and medicine. The medicine alarm keeps ringing until you answer it.')),
        h('div', {}, h('h3', {}, icon('jobs'), 'Work'), h('p', {}, 'Every job you apply for: what they ask for, where it stands, your interviews, and who answers.')),
        h('div', {}, h('h3', {}, icon('train'), 'Mind'), h('p', {}, `All ${GAMES.length} games, chess, keywords and reviews. None of it shows up in Life.`))),
      h('p', { class: 'safe' }, icon('check'), list ? `Mind Gym is now called Forty. Your old training data is safe in Mind: ${list}.` : 'Everything stays on this PC. No account, no tracking.'),
      h('p', { class: 'muted small' }, 'Switch at the top left, or with Ctrl+Tab.')],
    }),
    () => {
      const name = h('input', { type: 'text', value: d.me.name || '', maxlength: 60, autocomplete: 'off', placeholder: 'Optional' });
      const num = (v, lo, hi, step = 1) => h('input', { type: 'number', value: v, min: lo, max: hi, step });
      const g = { water: num(d.goals.water, 1, 30), sleep: num(d.goals.sleepMin / 60, 3, 15, 0.5), };
      const time = (k) => h('input', { type: 'time', value: d.me[k] }); const wake = time('wake'); const bed = time('bed');
      const f = (label, el, unit) => h('label', { class: 'f' }, h('span', {}, label), h('span', { class: 'row' }, el, unit ? h('span', { class: 'muted small' }, unit) : null));
      return {
        title: 'You, on a normal day',
        body: [h('label', { class: 'f' }, h('span', {}, 'What should Forty call you?'), name), h('div', { class: 'four' }, f('Water', g.water, 'glasses'), f('Sleep', g.sleep, 'hours'), f('You get up at', wake), f('You go to bed at', bed)), h('p', { class: 'muted small' }, 'These are only starting points. You can change them in Settings.')],
        save: async () => { await life.goals({ water: g.water.value, sleepMin: Number(g.sleep.value) * 60 }); await life.me({ name: name.value, wake: wake.value, bed: bed.value }); d = await life.today(); },
      };
    },
    () => {
      const have = h('ul', { class: 'have' }); const heard = h('span', { class: 'small', role: 'status' });
      const line = h('input', { type: 'text', maxlength: 300, placeholder: 'Name 50 mg, 1 tablet every day at 8am', 'aria-label': 'A medicine and when you take it', autocomplete: 'off' });
      const draw = async () => { const p = await meds.page(); fill(have, p.medicines.map((m) => h('li', {}, h('b', {}, m.name), ` ${howOften(m.schedule).toLowerCase()}${m.status === 'draft' ? ' (a draft, it doesn’t ring yet)' : ''}`))); if (p.settings.soundTestedAt) heard.textContent = 'You heard the alarm on this PC.'; return p; };
      draw().catch(said);
      return {
        title: 'Do you take any medicine?',
        body: [h('p', {}, 'If not, go on. If you do, type it and check what was understood. At that time a soft bell rings. If you don’t answer it, an alarm follows and rings until you say you took it.'),
          h('form', { class: 'row', onsubmit: async (e) => { e.preventDefault(); try { if (await addTyped(await meds.page(), line.value)) { line.value = ''; await draw(); } } catch (err) { said(err); } } }, line, h('button', { class: 'btn', type: 'submit' }, 'Add')),
          have, h('div', { class: 'row' }, h('button', { class: 'btn', type: 'button', onclick: async () => { try { const yes = await soundTest(); heard.textContent = yes ? 'Good, you heard it.' : ''; } catch (err) { said(err); } } }, icon('bell'), 'Ring a test alarm'), heard),
          h('p', { class: 'muted small' }, 'Forty has to be running, and the PC on, for the alarm to ring. It doesn’t give medical advice.')],
      };
    },
    () => {
      const LOOKS = [['checkIn', 'Morning', '08:00'], ['midday', 'Midday', '13:00'], ['closeOut', 'Evening', '21:00']]; const on = new Set(LOOKS.filter(([k]) => d.me[k]).map(([k]) => k));
      return {
        title: 'When should Forty remind you?',
        body: [h('p', {}, 'Once a day: a small window for how you slept, how you feel and what’s on. At midday: what’s left. In the evening: what moves to tomorrow. Tap to turn one on or off.'),
          choices({ label: 'Daily reminders', many: true, value: on, options: LOOKS.map(([k, name, at]) => [k, `${name}, ${d.me[k] || at}`]) }),
          h('p', { class: 'muted small' }, 'Your to-dos can have their own reminders too. The times are in Settings.')],
        save: async () => { await life.me(Object.fromEntries(LOOKS.map(([k, , at]) => [k, on.has(k) ? d.me[k] || at : '']))); d = await life.today(); },
      };
    },
  ];
  const n = d ? steps.length : 1;

  function draw() {
    const s = steps[at]();
    const go = (by) => async (e) => { const b = e.currentTarget; b.disabled = true; try { await s.save?.(); at += by; if (at >= n) await finish(); else draw(); } catch (err) { said(err); b.disabled = false; } };
    const title = h('h1', { tabindex: -1 }, s.title);
    fill(box, h('p', { class: 'label' }, `${at + 1} of ${n}`), title, s.body,
      h('div', { class: 'actions' }, h('button', { class: 'btn ghost', type: 'button', onclick: finish }, 'Skip the rest'), h('span', { class: 'grow' }),
        at ? h('button', { class: 'btn', type: 'button', onclick: go(-1) }, 'Back') : null,
        h('button', { class: 'btn primary', type: 'button', onclick: go(1) }, at === n - 1 ? 'Start' : 'Next')));
    title.focus({ preventScroll: true });
  }
  view.append(h('div', { class: 'page welcome-page' }, box));
  draw();
}
