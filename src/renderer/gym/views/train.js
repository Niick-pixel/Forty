// Train: every way to train on one page. Choose how, see the queue, change it, press Start.
import { h, fill, plural, toast } from '../../ui/dom.js';
import { icon } from '../../ui/icons.js';
import { segmented, choices, iconButton, pill } from '../../ui/kit.js';
import { pageHead } from '../../ui/board.js';
import { flip } from '../../ui/deck.js';
import { calm } from '../../ui/glass/quality.js';
import { undoToast } from '../../ui/forms.js';
import { byId } from '../games/registry.js';
import { gameCover, coverRoom } from '../cover.js';
import { pickGame } from '../pick-game.js';
import { state } from '../../state.js';
import { SKILLS, SKILL_LABELS } from '../../../shared/game-contract.js';
import { LEVELS } from '../../../shared/paths.js';
import { allPaths } from './paths.js';
import { stepName, stepPicture } from './run.js';
import { prefs, prefer, todaysMix, skillQueue, marathon, playlistQueue, surprise, swapStep, start, minutes, secOf } from '../queue.js';

const MODES = [['mix', 'Mix'], ['skill', 'One skill'], ['playlist', 'Playlist'], ['marathon', 'Marathon'], ['surprise', 'Surprise']];
const lists = () => state.settings.playlists || []; const save = async (patch) => { state.settings = await window.api.setSettings(patch); };
let uid = 0; const mark = (q) => { for (const s of q.steps) s.uid ??= ++uid; return q; };

export async function renderTrain(view, params) {
  const [sum, rec, reminders] = await Promise.all([window.api.statsSummary(), window.api.gymRecords(), window.api.reminderStatus().catch(() => null)]); const s = () => state.settings;
  const paths = allPaths(rec.rounds); const low = SKILLS.reduce((a, b) => ((sum.ratings[b].n ? sum.ratings[b].r : 1201) < (sum.ratings[a].n ? sum.ratings[a].r : 1201) ? b : a)); let mode = MODES.some(([m]) => m === params.mode) ? params.mode : prefs.mode; let skill = params.mode === 'skill' && SKILLS.includes(params.id) ? params.id : prefs.skill || low; let list = lists().find((p) => p.id === params.id)?.id || lists()[0]?.id || null; let q = { steps: [] }; let turn = 0; let shown = false;
  const queue = h('section', { class: 'lg-card tr-queue' }); const side = h('section', { class: 'lg-card tr-side' }); const page = h('div', { class: 'page wide fills train' });
  const chosen = () => lists().find((p) => p.id === list);

  const make = { mix: todaysMix, skill: () => skillQueue(skill, prefs.rounds), playlist: () => (chosen() ? playlistQueue(chosen()) : { title: 'Your own', steps: [] }), marathon: () => marathon(prefs.stop), surprise };
  /** A new queue. way: the side it comes in from. */
  async function load(way = 1) {
    const mine = ++turn; if (mode === 'surprise') shown = false; let made; try { made = mark(await make[mode]()); } catch (err) { if (mine === turn) fill(queue, h('p', { class: 'muted' }, `Couldn’t plan that: ${err.message}`)); return; } if (mine !== turn || !page.isConnected) return;
    const old = [...queue.querySelectorAll('.q-tile')]; if (way && old.length && !calm.matches) await Promise.all(old.map((x, i) => x.animate([{ translate: '0', opacity: 1 }, { translate: `${-24 * way}px`, opacity: 0 }], { duration: 120, delay: i * 12, fill: 'forwards' }).finished.catch(() => {}))); if (mine !== turn) return;
    q = made; draw(); if (way && !calm.matches) [...queue.querySelectorAll('.q-tile')].forEach((x, i) => x.animate([{ translate: `${24 * way}px`, opacity: 0 }, { translate: '0', opacity: 1 }], { duration: 260, delay: i * 25, easing: 'cubic-bezier(.2, 1.12, .32, 1)', fill: 'backwards' }));
  }
  const go = () => { if (!q.steps.length) return; start(q); };

  // ---- the queue
  const moved = () => { if (mode === 'playlist' && chosen()) save({ playlists: lists().map((p) => (p.id === list ? { ...p, games: q.steps.map((x) => x.gameId) } : p)) }).catch((err) => toast(err.message)); };
  function change(fn, focus = null) { const play = flip(queue); fn(); draw(); play(); moved(); if (focus) queue.querySelector(`[data-flip="${focus.uid}"] ${focus.on}`)?.focus({ preventScroll: true }); }
  const shift = (st, by) => { const i = q.steps.indexOf(st); const to = i + by; if (to < 0 || to >= q.steps.length) return; change(() => { q.steps.splice(i, 1); q.steps.splice(to, 0, st); }, { uid: st.uid, on: '.q-hold' }); };
  const drop = (st) => { const i = q.steps.indexOf(st); change(() => q.steps.splice(i, 1)); undoToast(`${stepName(st)} is out.`, () => change(() => q.steps.splice(i, 0, st))); };
  async function add() { const id = await pickGame('Add a game'); if (!id) return; if (mode === 'playlist' && !chosen()) { await newList([id]); return; } change(() => { const { meta } = byId(id); q.steps.push({ kind: 'game', gameId: id, label: SKILL_LABELS[meta.skills[0]], skill: meta.skills[0], uid: ++uid }); }); }
  async function other(st) { const i = q.steps.indexOf(st); const ok = await swapStep(q, i); if (!ok) { toast('There’s no other game like it.'); return; } q.steps[i].uid = st.uid; const el = queue.querySelector(`[data-flip="${st.uid}"]`); if (el && !calm.matches) await el.animate([{ rotate: 'y 0deg' }, { rotate: 'y 90deg' }], { duration: 150, easing: 'ease-in' }).finished.catch(() => {}); draw(); moved(); const now = queue.querySelector(`[data-flip="${st.uid}"]`); if (now && !calm.matches) now.animate([{ rotate: 'y -90deg' }, { rotate: 'y 0deg' }], { duration: 230, easing: 'cubic-bezier(.2, 1.12, .32, 1)' }); now?.querySelector('.q-swap')?.focus({ preventScroll: true }); }

  /** Pulls a cover to another place; the others make room as you pass them. */
  function drag(e, st) {
    if (e.button || e.target.closest('button:not(.q-hold)')) return; const el0 = e.currentTarget; const x0 = e.clientX; const y0 = e.clientY; let on = false; let dx = 0; let dy = 0; let home = el0.getBoundingClientRect(); let el = el0;
    const move = (m) => { dx = m.clientX - x0; dy = m.clientY - y0; if (!on && Math.hypot(dx, dy) < 6) return; if (!on) { on = true; el.classList.add('held'); queue.classList.add('moving'); } el.style.translate = `${dx + home0.left - home.left}px ${dy + home0.top - home.top}px`;
      const over = [...queue.querySelectorAll('.q-tile[data-flip]')].find((x) => { if (x === el) return false; const r = x.getBoundingClientRect(); return m.clientX > r.left && m.clientX < r.right && m.clientY > r.top && m.clientY < r.bottom; }); if (!over || busy > performance.now()) return;
      busy = performance.now() + 180; const to = q.steps.findIndex((x) => String(x.uid) === over.dataset.flip); const from = q.steps.indexOf(st); q.steps.splice(from, 1); q.steps.splice(to, 0, st); const was = [...queue.querySelectorAll('.q-tile[data-flip]')].filter((x) => x !== el).map((x) => [x, x.getBoundingClientRect()]);
      el.style.translate = ''; if (to > from) over.after(el); else over.before(el); home = el.getBoundingClientRect(); el.style.translate = `${dx + home0.left - home.left}px ${dy + home0.top - home.top}px`; numbers(); if (!calm.matches) for (const [x, r] of was) { const n = x.getBoundingClientRect(); if (n.left !== r.left || n.top !== r.top) x.animate([{ translate: `${r.left - n.left}px ${r.top - n.top}px` }, { translate: '0 0' }], { duration: 260, easing: 'cubic-bezier(.2, 1.12, .32, 1)' }); } };
    const home0 = home; let busy = 0;
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); if (!on) return; queue.classList.remove('moving'); el.classList.remove('held'); const at = el.style.translate; el.style.translate = ''; if (!calm.matches) el.animate([{ translate: at }, { translate: '0 0' }], { duration: 260, easing: 'cubic-bezier(.2, 1.12, .32, 1)' }); const hush = (c) => { c.preventDefault(); c.stopPropagation(); }; addEventListener('click', hush, { capture: true, once: true }); setTimeout(() => removeEventListener('click', hush, true), 60); moved(); };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }
  const numbers = () => queue.querySelectorAll('.q-tile[data-flip] .q-n').forEach((x, i) => { x.textContent = i + 1; });

  function tile(st, i) {
    const game = st.kind === 'game'; const sec = secOf(st); const name = stepName(st);
    return h('div', { class: 'q-tile', 'data-flip': st.uid, onpointerdown: (e) => drag(e, st) },
      h('button', { class: 'q-hold', type: 'button', 'aria-label': `${name}, ${i + 1} of ${q.steps.length}. Arrow keys move it`, onkeydown: (e) => { const by = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key]; if (by) { e.preventDefault(); shift(st, by); } else if (e.key === 'Delete') drop(st); } }, stepPicture(st), h('i', { class: 'q-n', 'aria-hidden': 'true' }, i + 1)),
      h('strong', { title: game ? byId(st.gameId).meta.blurb : null }, name), h('span', { class: 'label' }, [st.label === name || mode === 'skill' ? null : st.label, `${Math.max(1, Math.round(sec / 60))} min`].filter(Boolean).join(', ')),
      q.more ? null : h('span', { class: 'q-do' }, game ? iconButton('shuffle', `Another game instead of ${name}`, () => other(st), { class: 'icon-btn mini q-swap' }) : null, iconButton('close', `Take ${name} out`, () => drop(st), { class: 'icon-btn mini' })));
  }
  function foot(label, text) { return h('footer', { class: 'tr-foot' }, h('p', {}, text), mode !== 'surprise' && !q.more && q.steps.length ? pill('Add a game', add, { ic: 'plus' }) : null, h('button', { class: 'btn primary big-btn tr-start', type: 'button', onclick: go, disabled: !q.steps.length || null }, label, icon('arrow'))); }
  function draw() {
    drawWhat();
    const done = sum.today.ms >= s().dailyGoalMinutes * 60000; const n = minutes(q.steps);
    if (mode === 'surprise') { fill(queue, h('div', { class: 'tr-card-room' }, h('button', { class: `tr-card ${shown ? 'open' : ''}`, type: 'button', onclick: turnCard, 'aria-label': shown ? `${stepName(q.steps[0])}. Draw again` : 'Turn the card over' }, h('span', { class: 'tr-back', 'aria-hidden': 'true' }, icon('shuffle')), h('span', { class: 'tr-front', 'aria-hidden': String(!shown) }, stepPicture(q.steps[0]), h('strong', {}, stepName(q.steps[0])), h('span', { class: 'muted small' }, q.steps[0].kind === 'game' ? byId(q.steps[0].gameId).meta.blurb : 'A topic you didn’t ask for')))), shown ? foot('Play it', 'Tap the card to draw another one.') : h('footer', { class: 'tr-foot' }, h('p', {}, 'A game or a topic you didn’t choose. Tap the card.'))); return; }
    fill(queue, coverRoom(h('div', { class: 'q-row' }, q.steps.map(tile), q.more ? h('div', { class: 'q-tile q-on' }, h('span', { class: 'q-sign' }, icon('more')), h('strong', {}, 'And on'), h('span', { class: 'label' }, prefs.stop ? `for ${prefs.stop} minutes` : 'until you stop')) : q.steps.length ? null : h('button', { class: 'q-tile q-add', type: 'button', onclick: add }, h('span', { class: 'q-sign' }, icon('plus')), h('strong', {}, 'Add a game'))), { least: 3, max: 460 }),
      foot(q.more ? 'Start' : done ? `Another ${n} minutes` : 'Start', q.more ? 'Weaker skills come more often. You can stop after any round.' : q.steps.length ? `About ${plural(n, 'minute')}. ${done ? 'Today’s goal is met already.' : 'Drag to change the order.'}` : mode === 'playlist' && !list ? 'Add the games you like to play in a row. They’re kept as a playlist.' : 'Nothing in it yet.'));
  }
  async function turnCard() {
    const card = queue.querySelector('.tr-card'); if (!shown) { shown = true; card.classList.add('open'); setTimeout(() => { if (mode === 'surprise' && page.isConnected) { draw(); queue.querySelector('.tr-start')?.focus({ preventScroll: true }); } }, calm.matches ? 0 : 460); return; }
    card.classList.remove('open'); await new Promise((r) => { setTimeout(r, calm.matches ? 0 : 260); }); q = mark(await surprise()); if (mode !== 'surprise') return; draw(); setTimeout(() => queue.querySelector('.tr-card')?.classList.add('open'), 40);
  }

  // ---- how this session is made
  const block = (title, ...x) => h('div', { class: 'tr-set' }, h('h3', {}, title), x);
  const onoff = (key, text) => h('label', { class: 'tr-switch' }, h('span', {}, text), h('input', { type: 'checkbox', class: 'switch', role: 'switch', checked: prefs[key], onchange: (e) => { prefer({ [key]: e.target.checked }); load(0); } }));
  async function newList(games) { const p = { id: `list-${Date.now().toString(36)}`, name: `My playlist${lists().length ? ` ${lists().length + 1}` : ''}`, games }; try { await save({ playlists: [...lists(), p] }); } catch (err) { toast(err.message); return; } list = p.id; bar.set('playlist'); mode = 'playlist'; drawSide(); await load(); side.querySelector('.tr-list.on input')?.select(); }
  const SIDE = {
    mix: () => [block('How long', choices({ label: 'Minutes', cols: 4, options: [[5, '5 min'], [10, '10 min'], [20, '20 min'], [30, '30 min']], value: s().sessionMinutes, onChange: async (v) => { await save({ sessionMinutes: v }); load(); } })), block('Lean towards', choices({ label: 'Lean towards', cols: 3, options: [['weak', 'Weaker skills'], ['all', 'Everything'], ['fav', 'Favourites']], value: prefs.lean, onChange: (v) => { prefer({ lean: v }); load(); } })), block('Put in', onoff('cards', 'Cards that are due'), onoff('keyword', 'A keyword, and something to watch'))],
    skill: () => [block('Which one', choices({ label: 'Skill', cols: 3, cls: 'tr-skills', options: SKILLS.map((k) => [k, `${SKILL_LABELS[k]} ${sum.ratings[k].n ? Math.round(sum.ratings[k].r) : ''}`.trim()]), value: skill, onChange: (v) => { skill = v; prefer({ skill: v }); load(); } })), block('Rounds', choices({ label: 'Rounds', cols: 3, options: [[3, '3'], [5, '5'], [8, '8']], value: prefs.rounds, onChange: (v) => { prefer({ rounds: v }); load(); } })), pill('Other games', () => load(), { ic: 'shuffle' })],
    playlist: () => [h('div', { class: 'tr-lists', 'data-scroll': '' }, lists().length ? lists().map((p) => h('div', { class: `tr-list ${p.id === list ? 'on' : ''}` }, p.id === list ? h('input', { type: 'text', value: p.name, 'aria-label': 'Name of this playlist', maxlength: 40, onchange: (e) => save({ playlists: lists().map((x) => (x.id === p.id ? { ...x, name: e.target.value.trim() || x.name } : x)) }) }) : h('button', { class: 'tr-open', type: 'button', onclick: () => { list = p.id; drawSide(); load(); } }, p.name), h('span', { class: 'tr-minis', 'aria-hidden': 'true' }, p.games.map(byId).filter(Boolean).slice(0, 4).map((g) => gameCover(g.meta, true))), h('span', { class: 'label' }, plural(p.games.length, 'game')), p.id === list ? iconButton('trash', `Delete ${p.name}`, async () => { const old = lists(); await save({ playlists: old.filter((x) => x.id !== p.id) }); list = lists()[0]?.id || null; drawSide(); load(); undoToast(`“${p.name}” is gone.`, async () => { await save({ playlists: old }); list = p.id; drawSide(); load(); }); }, { class: 'icon-btn mini' }) : null)) : h('p', { class: 'muted' }, 'A playlist is your own games, in your order. Add the first one on the left.')), pill('New playlist', async () => { const id = await pickGame('The first game of the list'); if (id) newList([id]); }, { ic: 'plus' })],
    marathon: () => { const runs = rec.rounds.length ? longest(rec.rounds) : null; return [block('Stop after', choices({ label: 'Stop after', cols: 2, options: [[15, '15 min'], [30, '30 min'], [45, '45 min'], [0, 'When I say so']], value: prefs.stop, onChange: (v) => { prefer({ stop: v }); load(); } })), runs && runs.n > 3 ? block('Your longest', h('p', { class: 'tr-best' }, h('span', { class: 'figure' }, String(runs.n)), ` rounds without a break, ${new Date(runs.at).toLocaleDateString('en', { day: 'numeric', month: 'long' })}`)) : null, pill('Other games', () => load(), { ic: 'shuffle' })]; },
    surprise: () => [block('What can come', h('p', { class: 'muted' }, 'Mostly a game, sometimes a topic to explore. Nothing you put away.')), h('a', { class: 'btn small', href: '#/gym/games' }, 'Choose a game yourself')],
  };
  /** What the queue in front of you trains, in minutes: so the choices above show what they do. */
  const what = h('div', { class: 'tr-what' });
  function drawWhat() {
    const by = new Map(); for (const st of q.steps) { const k = st.kind === 'game' ? SKILL_LABELS[byId(st.gameId).meta.skills[0]] : { review: 'Cards', keyword: 'A topic', videos: 'Something to watch' }[st.kind]; by.set(k, (by.get(k) || 0) + secOf(st) / 60); } const rows = [...by].sort((a, b) => b[1] - a[1]); const most = Math.max(1, ...rows.map((r) => r[1]));
    what.hidden = mode === 'playlist' || mode === 'surprise' || rows.length < 2; fill(what, h('h3', {}, 'What it trains'), h('div', { class: 'tr-bars' }, rows.map(([k, n]) => h('div', {}, h('span', {}, k), h('span', { class: 'meter' }, h('div', { style: { width: `${(n / most) * 100}%` } })), h('span', { class: 'label' }, `${Math.max(1, Math.round(n))} min`)))));
  }
  function drawSide() {
    const times = reminders?.activeToday && reminders.slots.length ? h('div', { class: 'tr-times' }, h('h3', {}, 'Check-ins today'), h('div', { class: 'checkin-slots' }, reminders.slots.map((x) => h('span', { class: `slot ${x.state}`, title: `${x.time}: ${x.state}` }, x.state === 'done' ? icon('check') : null, x.time))), reminders.due ? h('a', { class: 'btn small', href: '#/gym/train/checkin' }, `Start the ${reminders.due.time} one`) : null) : null;
    fill(side, h('h2', {}, { mix: 'This mix', skill: 'This skill', playlist: 'Your playlists', marathon: 'This marathon', surprise: 'Surprise' }[mode]), ...SIDE[mode](), mode === 'playlist' ? null : what, times); drawWhat();
  }

  // ---- the nine paths
  const path = (p) => { const l = p.levels[Math.min(p.level, LEVELS - 1)]; return h('a', { class: `tr-path ${p.skill === low ? 'low' : ''}`, href: `#/gym/train/path/${p.skill}`, title: p.next ? `Next: ${byId(p.next).meta.name}` : 'Finished' }, p.next ? gameCover(byId(p.next).meta, true) : h('span', { class: 'q-sign' }, icon('check')), h('strong', {}, SKILL_LABELS[p.skill]), h('span', { class: 'path-steps', role: 'img', 'aria-label': `Level ${p.level} of ${LEVELS}` }, p.levels.map((x) => h('i', { class: x.done ? 'on' : x.n === p.level + 1 ? 'now' : '' }))), h('span', { class: 'label' }, p.next ? `Level ${l.n}, ${l.have} of ${l.need}` : 'Finished')); };
  const bar = segmented({ label: 'How to train', options: MODES, value: mode, onChange: (v) => { const way = Math.sign(MODES.findIndex(([m]) => m === v) - MODES.findIndex(([m]) => m === mode)); mode = v; prefer({ mode: v }); drawSide(); load(way || 1); } });
  fill(page, pageHead('Train', sum.today.games ? `${plural(Math.floor(sum.today.ms / 60000), 'minute')} today, your goal is ${s().dailyGoalMinutes}.` : 'Choose how, look at the queue, press Start.', bar), askCount(s()), h('div', { class: 'tr-main' }, queue, side),
    h('section', { class: 'lg-card tr-paths' }, h('header', { class: 'row' }, h('h2', { class: 'grow' }, 'Skill paths'), h('a', { class: 'btn small', href: '#/gym/train/paths' }, 'All paths')), h('div', { class: 'tr-path-row' }, paths.map(path))));
  view.append(page); drawSide(); load(0);
}

/** The most rounds you ever played with less than half an hour between them. */
function longest(rounds) { let best = { n: 0, at: 0 }; let n = 0; let was = 0; for (const r of [...rounds].sort((a, b) => a.at - b.at)) { n = r.at - was < 1800000 ? n + 1 : 1; was = r.at; if (n > best.n) best = { n, at: r.at }; } return best; }

/** Asked once: Life has reminders of its own now, so are several training check-ins still right? */
function askCount(s) {
  if (s.checkinCountAsked || !s.dailyReminder || s.reminderTimes.length < 2) return null;
  const n = s.reminderTimes.length; const words = { 2: 'two', 3: 'three' }[n] || n; const el = h('section', { class: 'lg-card q-strip' });
  const save = async (patch, said) => { try { state.settings = await window.api.setSettings({ checkinCountAsked: true, ...patch }); el.remove(); toast(said, 5000); } catch (err) { toast(`Couldn’t save that: ${err.message}`); } };
  fill(el, icon('bell'), h('span', { class: 'grow' }, `Still ${words} training check-ins a day? Life has reminders of its own now, so one may be enough.`), ...s.reminderTimes.map((t) => pill(`Only ${t}`, () => save({ reminderTimes: [t] }, `One check-in a day, at ${t}.`))), pill(`Keep all ${words}`, () => save({}, `Keeping all ${words}.`)));
  return el;
}
