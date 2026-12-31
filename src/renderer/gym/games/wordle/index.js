import { meta, score, MAX_TRIES } from './logic.js';
import { loadWordPack } from '../_engine/words.js';
import { h, clear, fill } from '../../../ui/dom.js';
import { clock, waits } from '../_engine/common.js';
import { places } from '../../stage/stage.js';
import { flip, refuse, still } from '../../stage/pieces.js';

export { meta };
const MARK = { hit: '✓', near: '~', miss: '·' };

export function start(root, ctx) {
  const time = clock(); const wait = waits(); let paused = false; let over = false; let busy = false; let onKey = null;
  const at = places(root, ctx, 'wd-root'); const { s: stage, msg, sound } = at; at.board.append(h('p', { class: 'muted' }, 'Loading words…')); const say = (t, cls = '') => { msg.textContent = t; msg.className = `g-msg ${cls}`; };

  loadWordPack().then((pack) => {
    if (over) return; const answer = ctx.rng.pick(pack.common5); const valid = new Set(pack.valid5); const rows = []; let current = ''; const known = {};
    const tiles = Array.from({ length: MAX_TRIES }, () => Array.from({ length: 5 }, () => h('span', { class: 'wd-cell' }))); const lines = tiles.map((t) => h('div', { class: 'wd-row' }, t));
    const keys = {}; const key = (k, label = k.toUpperCase(), cls = '') => (keys[k] = h('button', { class: `kb-key ${cls}`, type: 'button', tabindex: cls ? null : '-1', onclick: () => press(k) }, label));
    const kb = h('div', { class: 'kb' }, ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'].map((line, i) => h('div', { class: 'kb-row' }, i === 2 ? key('Enter', 'Enter', 'wide') : null, [...line].map((k) => key(k)), i === 2 ? key('Backspace', 'Delete', 'wide') : null)));
    fill(at.board, h('div', { class: 'wd-all' }, h('div', { class: 'wd-felt m-felt' }, lines), kb)); stage?.grid(5, MAX_TRIES, { cap: 108, frame: 22, under: Math.min(230, stage.size().h * 0.27) }); say('Type a five-letter word.');

    const write = (el, ch) => { el.textContent = ch ? ch.toUpperCase() : ''; el.classList.toggle('full', Boolean(ch)); el.setAttribute('aria-label', ch || 'empty'); };
    function press(k) {
      if (over || paused || busy) return; if (k === 'Enter') { submit(); return; } const row = tiles[rows.length];
      if (k === 'Backspace') { if (!current) return; current = current.slice(0, -1); write(row[current.length], ''); sound('paper'); } else if (/^[a-z]$/.test(k) && current.length < 5) { const el = row[current.length]; current += k; write(el, k); sound('tap'); if (!still()) el.animate([{ scale: '.86' }, { scale: '1.1', offset: 0.5 }, { scale: '1' }], { duration: 120, easing: 'ease-out' }); } else return; say('');
    }
    function submit() {
      const line = lines[rows.length]; if (current.length < 5) { say('Five letters, please.'); refuse(line); sound('no'); return; } if (!valid.has(current)) { say(`“${current}” isn’t in the word list.`, 'bad'); refuse(line); return; }
      const word = current; const res = score(answer, word); const row = tiles[rows.length]; rows.push({ word, res }); current = ''; busy = true; const gap = still() ? 0 : 180; const turn = still() ? 0 : 480;
      row.forEach((el, i) => { const show = () => { el.classList.add(res[i]); el.append(h('small', {}, MARK[res[i]])); el.setAttribute('aria-label', `${word[i]}: ${{ hit: 'right place', near: 'other place', miss: 'not in the word' }[res[i]]}`); }; flip(el, show, { delay: i * gap, ms: turn, axis: 'x' }); sound(res[i] === 'miss' ? 'wood' : 'note', { note: res[i] === 'hit' ? 4 + i : 1, after: (i * gap + turn / 2) / 1000 }); });
      wait.after(4 * gap + turn + 60, () => { busy = false; [...word].forEach((ch, i) => { const rank = { miss: 1, near: 2, hit: 3 }; if (!known[ch] || rank[res[i]] > rank[known[ch]]) { keys[ch].classList.remove(known[ch]); known[ch] = res[i]; keys[ch].classList.add(res[i]); keys[ch].setAttribute('aria-label', `${ch.toUpperCase()}, ${{ hit: 'right place', near: 'in the word', miss: 'not in the word' }[res[i]]}`); } }); if (word === answer || rows.length >= MAX_TRIES) finish(word === answer, row); else say(''); });
    }
    function finish(won, row) {
      over = true; time.pause(); say(won ? `Got it in ${rows.length}!` : `The word was ${answer.toUpperCase()}.`, won ? 'ok' : 'bad'); if (won && !still()) row.forEach((el, i) => el.animate([{ translate: '0 0' }, { translate: '0 -34%' }, { translate: '0 6%' }, { translate: '0 0' }], { duration: 460, delay: i * 90, easing: 'ease-out' })); stage?.celebrate(won, { colors: ['#0072B2', '#E69F00', '#fdfaf0'] });
      const performance = won ? Math.min(1, 0.4 + (MAX_TRIES - rows.length + 1) * 0.12) : 0; wait.after(won ? 1700 : 2400, () => ctx.onFinish({ score: Math.round(performance * 600), accuracy: won ? 1 : 0, performance, timeMs: time.ms(), difficulty: ctx.difficulty }));
    }
    onKey = (e) => { if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('dialog, input')) return; if (e.key === 'Enter' && e.target.closest?.('button:not(.kb-key)')) return; if (e.key === 'Enter' || e.key === 'Backspace') { e.preventDefault(); press(e.key); } else if (/^[a-zA-Z]$/.test(e.key)) press(e.key.toLowerCase()); };
    document.addEventListener('keydown', onKey);
  });

  return {
    pause() { paused = true; time.pause(); wait.pause(); root.style.visibility = 'hidden'; }, resume() { paused = false; if (!over) time.resume(); wait.resume(); root.style.visibility = ''; },
    destroy() { over = true; wait.clear(); if (onKey) document.removeEventListener('keydown', onKey); },
  };
}
