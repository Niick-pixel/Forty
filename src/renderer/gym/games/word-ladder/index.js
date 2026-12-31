import { meta, genLadder, buildGraph, shortestPath, oneLetterApart, wordLength, scoreRound } from './logic.js';
import { h, fill } from '../../../ui/dom.js';
import { loadPack, clock } from '../_engine/common.js';
import { places, showHud, tool, waiting } from '../../stage/stage.js';
import { still, refuse } from '../../stage/pieces.js';

export { meta };
const graphCache = {}; const validCache = {}; const fullGraphCache = {}; const KEYS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];

export function start(root, ctx) {
  let gone = false; let api = null; let paused = false; const at = places(root, ctx, 'wl-game'); at.msg.textContent = 'Loading words…'; const ready = waiting(at);
  loadPack('words-en').then((pack) => { if (gone) return; ready(); at.msg.textContent = ''; api = run(at, ctx, pack); if (paused) api.pause(); }).catch((err) => { ready(); at.msg.textContent = `Could not load the word list: ${err.message}`; });
  return { pause() { paused = true; root.style.visibility = 'hidden'; api?.pause(); }, resume() { paused = false; root.style.visibility = ''; api?.resume(); }, destroy() { gone = true; api?.destroy(); } };
}

/** A ladder of letter tiles. Choose a tile, then the letter that takes its place: the next rung drops in. */
function run(at, ctx, pack) {
  const len = wordLength(ctx.difficulty); const ladder = genLadder(ctx.rng, ctx.difficulty, pack, graphCache); const valid = validCache[len] ||= new Set(pack[`valid${len}`]); const full = fullGraphCache[len] ||= buildGraph(valid);
  const path = [ladder.start]; const time = clock(); let sel = 0; let hints = 0; let done = false; let tip = null; let paused = false; let end = 0; const { sound } = at; at.s?.low(2.6);
  const say = (t, cls = '') => { at.msg.textContent = t; at.msg.className = `g-msg ${cls}`; }; const now = () => path[path.length - 1];
  const rungs = h('div', { class: 'wl-ladder' }); const keys = h('div', { class: 'wl-keys', role: 'group', 'aria-label': 'Letters' }, KEYS.map((r) => h('div', {}, [...r].map((c) => h('button', { type: 'button', class: 'wl-k', 'data-c': c, tabindex: '-1', 'aria-label': c.toUpperCase(), onclick: () => put(c) }, c.toUpperCase()))))); at.board.append(h('div', { class: 'wl' }, rungs, keys));
  const undo = tool('undo', 'Undo a step', back); const help = tool('spark', 'Hint', hint); const show = tool('key', 'Show solution', giveUp); at.tools.append(undo, help, show); const word = (b, t) => { (b.querySelector('span') || b).textContent = t; };
  function draw(fresh) {
    const tiles = (w, prev, live) => [...w].map((c, k) => h(live ? 'button' : 'span', { ...(live ? { type: 'button', 'aria-pressed': String(k === sel), 'aria-label': `Letter ${k + 1}: ${c.toUpperCase()}`, onclick: () => { sel = k; tip = null; draw(); } } : {}), class: `wl-t m-tile${prev && prev[k] !== c ? ' changed' : ''}${live && k === sel ? ' sel' : ''}` }, c.toUpperCase())); const last = path.length - 1; const there = now() === ladder.end;
    fill(rungs, path.map((w, i) => h('div', { class: `wl-rung${i === last && !there ? ' live' : ''}${w === ladder.end ? ' end' : ''}` }, tiles(w, path[i - 1], i === last && !done && !there))), there ? null : [h('div', { class: 'wl-gap', 'aria-hidden': 'true' }), h('div', { class: 'wl-rung end' }, tiles(ladder.end))]);
    if (fresh && !still()) { const el = rungs.children[last]; el.animate([{ opacity: 0, translate: '0 -40%' }, { opacity: 1, translate: '0 0' }], { duration: 220, easing: 'ease-out' }); el.querySelector('.changed')?.animate([{ transform: 'rotateX(-90deg)' }, { transform: 'rotateX(0)' }], { duration: 260, delay: 90, fill: 'backwards', easing: 'ease-out' }); }
    keys.querySelectorAll('.wl-k').forEach((b) => { b.disabled = done || there; b.classList.toggle('tip', tip === b.dataset.c); }); showHud(at.hud, [['Steps', path.length - 1], ['Fewest', ladder.steps]]); undo.disabled = done || path.length < 2; at.note.textContent = there ? '' : 'Choose a letter, then the one that replaces it. Every step must be a word.';
  }
  function put(c) {
    if (done || paused || now() === ladder.end) return; const w = [...now()]; if (w[sel] === c) { refuse(rungs.children[path.length - 1].children[sel]); return; } w[sel] = c; const next = w.join('');
    const no = !valid.has(next) ? `“${next.toUpperCase()}” isn’t in the word list.` : path.includes(next) ? 'You already used that word.' : ''; if (no) { say(no, 'bad'); sound('no'); refuse(rungs.children[path.length - 1]); return; }
    path.push(next); tip = null; say(''); sound('stone', { note: path.length }); if (next !== ladder.end && oneLetterApart(next, ladder.end)) path.push(ladder.end); // the last step is obvious
    const i = [...next].findIndex((x, k) => x !== ladder.end[k] && k !== sel); if (i >= 0) sel = i; draw(true); if (now() === ladder.end) finish(false);
  }
  function back() { if (done || path.length < 2) return; path.pop(); tip = null; say(''); sound('paper'); draw(); }
  function hint() { if (ctx.hints.lockedFor() > 0 || done || paused) return; const p = shortestPath(full, now(), ladder.end); if (!p || p.length < 2) { say('No way on from here. Undo a step.', 'bad'); return; } hints++; sel = [...p[1]].findIndex((c, k) => c !== now()[k]); tip = p[1][sel]; say(`Try ${p[1].toUpperCase()}.`, 'ok'); draw(); }
  function giveUp() { if (ctx.hints.lockedFor() > 0 || done) return; path.splice(0, path.length, ...ladder.solution); draw(); finish(true); }
  function finish(gaveUp) { done = true; clearInterval(tick); time.pause(); locks(); draw(); say(gaveUp ? 'This is one way.' : `There, in ${path.length - 1} steps${path.length - 1 === ladder.steps ? ': as few as possible!' : `. ${ladder.steps} is the fewest.`}`, gaveUp ? '' : 'ok'); at.s?.celebrate(!gaveUp, { cells: gaveUp ? [] : [...rungs.querySelectorAll('.wl-t')] }); const used = gaveUp ? 0 : path.length - 1; end = setTimeout(() => ctx.onFinish({ ...scoreRound({ steps: ladder.steps, used, hints, gaveUp, difficulty: ctx.difficulty }), timeMs: time.ms(), difficulty: ctx.difficulty }), gaveUp ? 2600 : 1600); }
  function locks() { const left = Math.ceil(ctx.hints.lockedFor() / 1000); for (const [b, t] of [[help, 'Hint'], [show, 'Show solution']]) { b.disabled = done || left > 0; word(b, left > 0 && !done ? `${t} (${left}s)` : t); } }
  const onKey = (e) => { if (paused || done || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, textarea, dialog')) return; if (/^[a-z]$/i.test(e.key)) { e.preventDefault(); put(e.key.toLowerCase()); } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); sel = (sel + (e.key === 'ArrowLeft' ? len - 1 : 1)) % len; draw(); } else if (e.key === 'Backspace') { e.preventDefault(); back(); } };
  document.addEventListener('keydown', onKey); const tick = setInterval(locks, 250); locks(); draw();
  return { pause() { paused = true; time.pause(); }, resume() { paused = false; if (!done) time.resume(); }, destroy() { done = true; clearInterval(tick); clearTimeout(end); document.removeEventListener('keydown', onKey); } };
}
