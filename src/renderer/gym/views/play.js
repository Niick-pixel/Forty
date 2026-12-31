// One round of a game: the start, playing, a pause and how it went, all on the same stage. Used on its own and by a training session.
import { h, clear, pct, fmtSeconds, toast, fill, plural } from '../../ui/dom.js';
import { byId, canGo, sameSkill } from '../games/registry.js';
import { makeRng, randomSeed, formatSeedCode, parseSeedCode } from '../../../shared/rng.js';
import { SKILL_LABELS } from '../../../shared/game-contract.js';
import { state } from '../../state.js';
import { sheet, pill, iconButton, choices } from '../../ui/kit.js';
import { icon } from '../../ui/icons.js';
import { lastPress, SOFT } from '../../ui/moves.js';
import { putAway } from '../away.js';
import { finished } from './milestones.js';
import { levelName } from '../../../shared/difficulty.js';
import { roundLine } from '../../../shared/round-line.js';
import { gameCover } from '../cover.js';
import { createStage, tool } from '../stage/stage.js';
import { still } from '../stage/pieces.js';
import { FAMILIES, PART_OF } from '../../../shared/retired.js';
import { hush, loudness, setLoudness, say, LEVELS } from '../stage/voice.js';

const MARK = { off: 'eyeoff', soft: 'bell', full: 'bell' };
/** Off, Soft, Full: one tap goes to the next. */
function soundButton() {
  const names = Object.fromEntries(LEVELS.map(([k, n]) => [k, n])); const b = h('button', { type: 'button', class: 'stg-sound', onclick: () => { const next = { soft: 'full', full: 'off', off: 'soft' }[loudness()]; setLoudness(next); draw(); say('note', { note: 3 }); } });
  const draw = () => { const v = loudness(); fill(b, icon(MARK[v] === 'eyeoff' ? 'bell' : MARK[v]), h('span', { class: 'bars', 'aria-hidden': 'true' }, [1, 2].map((i) => h('i', { class: (v === 'full' ? 2 : v === 'soft' ? 1 : 0) >= i ? 'on' : null })))); b.classList.toggle('off', v === 'off'); b.setAttribute('aria-label', `Sound: ${names[v]}. Change it`); b.title = `Sound: ${names[v]}`; };
  draw(); return b;
}

/** A long game that was left in the middle, one for each game, on this computer. The rules and the seed make it whole again. */
const PLACE = (id) => `place.${id}`; const placeOf = (id) => { try { const x = JSON.parse(localStorage.getItem(PLACE(id))); return x?.s && x.seed ? x : null; } catch { return null; } };
const setPlace = (id, x) => { try { if (x) localStorage.setItem(PLACE(id), JSON.stringify(x)); else localStorage.removeItem(PLACE(id)); } catch { /* no room: the game just can't be gone on with */ } };

/**
 * @param {HTMLElement} el
 * @param {{ gameId: string, seed?: string, difficulty?: number, autostart?: boolean,
 *           once?: boolean (one try at a fixed level), onResult?: (result) => Promise,
 *           onDone?: (outcome: object|null) => void, doneLabel?: string, subtitle?: string }} opts
 * @returns {() => void} cleanup
 */
export async function mountGame(el, opts) {
  let stop = () => {}; let turn = 0; // another way to play the same game is another round of another id, on a new stage
  const go = async (gameId, swapped) => { const n = ++turn; stop(true); const off = await mountOne(el, { ...opts, gameId, swapped, swap: opts.once || opts.onDone ? null : (id) => go(id, true) }); if (n === turn) stop = off; else off(true); };
  await go(opts.gameId); return () => { turn++; stop(); };
}
async function mountOne(el, opts) {
  const entry = byId(opts.gameId);
  if (!entry) { el.append(h('p', {}, 'Unknown game.')); return () => {}; }
  const { meta } = entry; const family = opts.swap ? FAMILIES[PART_OF[meta.id]] : null; const [low, high] = meta.difficultyRange; const from = lastPress();
  let difficulty = (!opts.swapped && opts.difficulty) || await window.api.suggestDifficulty(meta.skills, meta.difficultyRange); difficulty = Math.min(high, Math.max(low, difficulty));
  let past = await window.api.gameRounds(meta.id).catch(() => null) || { rounds: 0, last: [], best: null, usualMs: null };
  const day = `day${Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5)}`; const today = () => meta.daily && localStorage.getItem(`daily.${meta.id}`) !== day; let seed = (!opts.swapped && opts.seed) || (today() ? day : randomSeed()); let instance = null; let pausedByBlur = false; let phase = 'intro'; // intro | playing | paused | results
  let cleanups = []; let made = 0;

  const stage = createStage({ label: meta.name }); el.append(stage.el); el.classList.add('fills');
  const under = h('span', { class: 'label' }); const pauseBtn = h('button', { class: 'stg-pause', type: 'button', title: 'Pause (Esc)', 'aria-label': 'Pause', onclick: () => togglePause(), hidden: true }, icon('pause'));
  fill(stage.strip.firstChild, opts.onDone ? null : iconButton('left', 'Back to all games', () => { location.hash = '#/gym/games'; }), h('div', {}, h('h1', {}, family?.name || meta.name), under)); stage.strip.append(h('div', { class: 'stg-keys' }, soundButton(), pauseBtn));
  const label = () => { under.textContent = opts.subtitle || `${family ? `${family.modes[meta.id]}. ` : ''}${levelName(difficulty)}, level ${difficulty}`; };
  const code = () => formatSeedCode({ gameId: meta.id, difficulty, seed });

  /** The round's code: copy it, or type one. The same code is always the same puzzle. */
  const seedSheet = () => { if (phase === 'playing') togglePause(true); sheet((close) => { const box = h('input', { type: 'text', 'aria-label': 'Seed code', value: code(), onfocus: (e) => e.target.select() }); return [h('h2', {}, 'This round’s code'), h('p', { class: 'muted' }, 'With the same code you get exactly the same puzzle. Copy it to play it again or to share it, or paste one here.'), h('form', { class: 'row', onsubmit: (e) => { e.preventDefault(); const x = parseSeedCode(box.value); if (!x || !byId(x.gameId)) { toast('That isn’t a valid code.'); return; } close(); if (!opts.onDone) location.hash = `#/gym/play/${x.gameId}?d=${x.difficulty}&seed=${encodeURIComponent(x.seed)}`; } }, box, h('button', { class: 'btn', type: 'button', onclick: () => { box.select(); document.execCommand('copy'); toast('Copied.'); } }, 'Copy'), opts.onDone ? null : h('button', { class: 'btn primary', type: 'submit' }, 'Play it'))]; }, { label: 'This round’s code' }); };

  /** Your last rounds as small columns; `now` is this one. */
  const rounds = (list, now) => { const top = Math.max(...list.map((r) => r.performance), 0.01); return h('div', { class: 'stg-rounds', role: 'img', 'aria-label': `Your last ${list.length} rounds, from ${pct(list[0].performance)} to ${pct(list.at(-1).performance)}` }, list.map((r) => h('i', { class: r === now ? 'now' : null, title: pct(r.performance), style: { height: `${Math.max(8, (r.performance / top) * 100)}%` } }))); };
  const facts = () => [past.best ? ['Best', String(past.best.score)] : null, past.usualMs ? ['Usual time', fmtSeconds(past.usualMs)] : null, past.rounds ? ['Played', plural(past.rounds, 'time')] : null].filter(Boolean);
  const rules = (open) => h('details', { class: 'stg-rules', open: open || null }, h('summary', {}, 'How to play'), h('ul', {}, meta.howTo.map((x) => h('li', {}, x))));

  // ---- the start: the board's own picture, and one card of choices
  function intro() {
    phase = 'intro'; hush(); pauseBtn.hidden = true; stage.clear(); stage.el.dataset.phase = 'intro'; label();
    const name = h('strong', {}); const bar = opts.once ? h('p', { class: 'label' }, `Level ${difficulty}, ${levelName(difficulty).toLowerCase()}. The same for everyone today.`) : h('div', { class: 'stg-level' }, h('div', { class: 'row' }, h('span', { class: 'label' }, 'Level'), name),
      h('div', { class: 'lv-bar', role: 'radiogroup', 'aria-label': 'Level' }, Array.from({ length: high - low + 1 }, (_, i) => h('button', { type: 'button', role: 'radio', onclick: () => { set(low + i); say('bead', { note: i }); }, onkeydown: (e) => { const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (!by) return; e.preventDefault(); set(difficulty + by); bar.querySelector('[aria-checked="true"]').focus(); } }, String(low + i)))));
    const set = (d) => { difficulty = Math.min(high, Math.max(low, d)); label(); if (opts.once) return; name.textContent = `${levelName(difficulty)}`; bar.querySelectorAll('[role=radio]').forEach((b, i) => { b.setAttribute('aria-checked', String(low + i === difficulty)); b.tabIndex = low + i === difficulty ? 0 : -1; b.classList.toggle('in', low + i <= difficulty); b.setAttribute('aria-label', `${low + i}`); }); };
    const left = opts.once || opts.onDone ? null : placeOf(meta.id); const start = h('button', { class: 'btn primary big stg-go', type: 'button', onclick: () => play(left) }, icon('play'), left ? 'Go on where you left' : 'Start', h('kbd', {}, 'Enter')); const anew = left ? h('button', { class: 'btn', type: 'button', onclick: () => { setPlace(meta.id, null); play(); } }, 'Start a new one') : null; const pic = gameCover(meta, true); const frame = h('div', { class: 'stg-cover' }, pic);
    stage.board.append(frame); const f = facts();
    const ways = family ? choices({ label: 'Way to play', options: Object.entries(family.modes), value: meta.id, onChange: (id) => { if (id !== meta.id) { say('tap'); opts.swap(id); } } }) : null;
    fill(stage.side, ways, h('p', { class: 'stg-goal' }, meta.blurb), f.length ? h('dl', { class: 'stg-facts' }, f.map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, b)))) : null, past.last.length >= 3 ? rounds(past.last.slice(-10)) : null, bar, start, anew, rules(!past.rounds),
      h('div', { class: 'stg-foot' }, pill('Puzzle code', seedSheet, { ic: 'copy' }), opts.once || opts.onDone || !canGo(meta.id) ? null : pill('Put away', async () => { if (await putAway(meta.id, true)) location.hash = '#/gym/games'; }, { ic: 'eyeoff', title: 'Out of the list, mixes and check-ins. Its rounds stay, and Games, Put away has it.' })));
    set(difficulty); start.focus({ preventScroll: true });
    if (!still()) { if (from && !made && !opts.swapped) { const r = frame.getBoundingClientRect(); frame.animate([{ transform: `translate(${from.left + from.width / 2 - r.left - r.width / 2}px, ${from.top + from.height / 2 - r.top - r.height / 2}px) scale(${Math.max(0.1, Math.min(1, from.width / r.width))})`, opacity: 0.4 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: SOFT }); } [...stage.side.children].forEach((x, i) => x.animate([{ opacity: 0, translate: '18px 0' }, { opacity: 1, translate: '0 0' }], { duration: 300, delay: 40 + i * 35, easing: SOFT, fill: 'backwards' })); }
    made += 1;
  }

  // ---- play
  function play(left = null) {
    left = left?.s ? left : null; if (left) { seed = left.seed; difficulty = left.d; }
    stage.clear(); phase = 'playing'; stage.el.dataset.phase = 'playing'; pauseBtn.hidden = false; label(); const board = h('div', { class: 'stg-root' }); stage.board.append(board);
    const f = facts(); fill(stage.side, h('p', { class: 'stg-goal' }, meta.blurb), f.length ? h('dl', { class: 'stg-facts' }, f.map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, b)))) : null, rules(true));
    const lockUntil = performance.now() + state.settings.thinkingTimerSec * 1000; let pausedAt = 0; let pausedTotal = 0;
    const ctx = {
      gameId: meta.id, difficulty, seed, rng: makeRng(`${meta.id}:${difficulty}:${seed}`), settings: { ...state.settings }, stage, past, kept: left, keep: opts.once || opts.onDone ? null : (x) => setPlace(meta.id, { ...x, seed, d: difficulty }),
      hints: { lockedFor: () => Math.max(0, lockUntil + pausedTotal + (pausedAt ? performance.now() - pausedAt : 0) - performance.now()) }, // paused time doesn't count toward thinking time
      onFinish: (r) => results(r),
    };
    ctx._pauseHooks = { pause: () => { pausedAt = performance.now(); }, resume: () => { if (pausedAt) pausedTotal += performance.now() - pausedAt; pausedAt = 0; } };
    entry.load().then((mod) => {
      if (phase !== 'playing') return; instance = (mod.start || mod.game.start)(board, ctx); instance._ctx = ctx; stage.later();
      if (!still()) stage.room.animate([{ opacity: 0, scale: '.975' }, { opacity: 1, scale: '1' }], { duration: 300, easing: SOFT });
    }).catch((err) => { board.append(h('p', { class: 'g-msg bad' }, `Could not start the game: ${err.message}`)); });
  }

  function togglePause(force) {
    if (!instance) return; const want = force ?? phase === 'playing';
    if (want && phase === 'playing') {
      phase = 'paused'; hush(); instance.pause(); instance._ctx._pauseHooks.pause(); stage.freeze(true); stage.el.dataset.phase = 'paused';
      const resume = h('button', { class: 'btn primary big', type: 'button', onclick: () => togglePause(false) }, icon('play'), 'Go on', h('kbd', {}, 'Space'));
      const card = h('div', { class: 'stg-back', dataset: { pause: '1' } }, h('div', { class: 'stg-paused' }, h('h2', {}, 'Paused'), h('p', { class: 'label' }, pausedByBlur ? 'You went to another window, so the round paused. Paused time never counts.' : 'Paused time never counts.'), resume,
        h('div', { class: 'stg-foot' }, pill('Start over', () => { drop(); play(); }, { ic: 'refresh', hidden: opts.once || null }), pill('Puzzle code', seedSheet, { ic: 'copy' }), pill('Leave', quit, { ic: 'close' })), meta.licence ? h('p', { class: 'label' }, meta.licence) : null));
      stage.room.append(card); if (!still()) card.animate([{ transform: 'perspective(1600px) rotateY(-88deg)', opacity: 0.3 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.2, .8, .3, 1)' }); resume.focus();
    } else if (!want && phase === 'paused') {
      phase = 'playing'; pausedByBlur = false; stage.el.dataset.phase = 'playing'; stage.room.querySelector('[data-pause]')?.remove(); instance._ctx._pauseHooks.resume(); stage.freeze(false); instance.resume();
    }
  }
  const drop = () => { hush(); instance?.destroy(); instance = null; };
  function quit() { drop(); stage.room.querySelector('[data-pause]')?.remove(); if (opts.onDone) opts.onDone(null); else intro(); }

  // ---- how it went: beside the finished board, never over it
  async function results(raw) {
    setPlace(meta.id, null);
    phase = 'results'; pauseBtn.hidden = true; const game = instance; instance = null; let saved;
    if (seed === day) localStorage.setItem(`daily.${meta.id}`, day);
    try { saved = await window.api.recordResult({ ...raw, seed }, meta); } catch (err) { toast(`Could not save the result: ${err.message}`); }
    game?.destroy(); await opts.onResult?.(saved?.result || raw); if (phase !== 'results') return;
    const r = saved?.result || raw; const before = past; past = await window.api.gameRounds(meta.id).catch(() => null) || past; if (phase !== 'results') return; stage.el.dataset.phase = 'results'; stage.el.classList.remove('wide'); stage.later();
    const line = h('p', { class: 'stone-line', role: 'status', hidden: true }); if (saved?.at) finished(saved.at).then((xs) => { if (!xs.length) return; line.hidden = false; line.textContent = `Milestone: ${xs.map((a) => a.title.toLowerCase()).join(', ')}.`; }).catch(() => {});
    const change = saved?.changes?.[meta.skills[0]]; const by = change ? change.after - change.before : 0; const best = saved?.newBest && r.score > 0 && before.best;
    const again = h('button', { class: 'btn primary', type: 'button', onclick: () => { seed = randomSeed(); play(); } }, icon('refresh'), 'Play again', opts.onDone ? null : h('kbd', {}, 'Enter')); const buttons = opts.once ? [] : [again];
    if (!opts.once && r.performance >= 0.75 && difficulty < high) buttons.push(h('button', { class: 'btn', type: 'button', onclick: () => { difficulty += 1; seed = randomSeed(); play(); } }, icon('up'), 'Harder')); else if (!opts.once && r.performance < 0.35 && difficulty > low) buttons.push(h('button', { class: 'btn', type: 'button', onclick: () => { difficulty -= 1; seed = randomSeed(); play(); } }, 'Easier'));
    if (!opts.once) buttons.push(h('button', { class: 'btn', type: 'button', title: 'Exactly the same round again', onclick: () => play() }, 'The same one again'));
    if (opts.onDone) { buttons.unshift(h('button', { class: 'btn primary', type: 'button', onclick: () => opts.onDone(saved) }, opts.doneLabel || 'Continue', h('kbd', {}, 'Enter'))); again.classList.remove('primary'); }
    else { const other = sameSkill(meta.id); if (other) buttons.push(h('a', { class: 'btn ghost', href: `#/gym/play/${other.id}` }, `Another like this: ${other.name}`)); }
    const score = h('div', { class: `stg-score ${best ? 'best' : ''}` }, '0'); const good = r.performance >= 0.6;
    fill(stage.side, h('div', { class: 'stg-end' }, h('h2', {}, roundLine({ r, before, best })), h('div', { class: 'stg-sum' }, score, h('dl', { class: 'stg-facts' }, [['Right', pct(r.accuracy)], ['Time', fmtSeconds(r.timeMs)], change ? [SKILL_LABELS[meta.skills[0]], `${change.after} (${by >= 0 ? '+' : '−'}${Math.abs(by)})`] : null].filter(Boolean).map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, b))))), past.last.length >= 3 ? rounds(past.last.slice(-10), past.last.at(-1)) : null, line, h('div', { class: 'stg-next' }, buttons)));
    if (still()) score.textContent = String(r.score); else { const t0 = performance.now(); const go = (t) => { if (!score.isConnected) return; const p = Math.min(1, Math.max(0, (t - t0) / 600)); score.textContent = String(Math.round(r.score * (1 - (1 - p) ** 3))); if (p < 1) requestAnimationFrame(go); }; requestAnimationFrame(go); stage.side.firstChild.animate([{ opacity: 0, translate: '28px 0' }, { opacity: 1, translate: '0 0' }], { duration: 360, easing: SOFT }); }
    if (good && best) say('note', { note: 9 }); buttons[0]?.focus({ preventScroll: true });
  }

  // ---- keys and focus
  const onKey = (e) => {
    if (document.querySelector('dialog[open]')) return; const onButton = ['BUTTON', 'A', 'INPUT', 'SUMMARY'].includes(document.activeElement?.tagName);
    if (e.key === 'Escape' && (phase === 'playing' || phase === 'paused')) { e.preventDefault(); togglePause(); }
    else if (e.key === ' ' && phase === 'paused' && !onButton) { e.preventDefault(); togglePause(false); }
    else if (e.key === 'Enter' && phase === 'intro' && (!onButton || document.activeElement.getAttribute('role') === 'radio')) { e.preventDefault(); play(opts.once || opts.onDone ? null : placeOf(meta.id)); }
  };
  // Pause when the app window loses focus (a break, Alt+Tab…). This comes from the
  // main process, because focus moving into an embedded puzzle frame also blurs the page.
  const onBlur = () => { if (phase === 'playing') { pausedByBlur = true; togglePause(true); } };
  document.addEventListener('keydown', onKey); const offBlur = window.api.onBlur(onBlur);
  const offAlarm = window.api.onAlarmActive((on) => { if (on) onBlur(); }); // a medicine alarm doesn't take the focus, so it pauses the game by itself
  const seen = new MutationObserver(() => window.api.rest.playing(stage.el.dataset.phase === 'playing')); seen.observe(stage.el, { attributes: true, attributeFilter: ['data-phase'] }); // a break waits for the round
  cleanups.push(() => document.removeEventListener('keydown', onKey), offBlur, offAlarm, () => { seen.disconnect(); window.api.rest.playing(false); });

  if (opts.autostart && !opts.swapped) play(); else intro();
  return (whole) => { phase = 'gone'; drop(); stage.stop(); cleanups.forEach((f) => f()); cleanups = []; clear(stage.el); if (whole) stage.el.remove(); };
}

export async function renderPlay(el, params) {
  const page = h('div', { class: 'page wide fills' }); el.append(page); const d = Number(params.get('d'));
  return mountGame(page, { gameId: params.id, seed: params.get('seed') || undefined, difficulty: d >= 1 && d <= 10 ? d : undefined });
}
export { tool };
