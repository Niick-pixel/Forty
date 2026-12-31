// Cards: what you want to keep. A question, you answer in your head, turn it over, say how it went.
// The scheduler (FSRS) brings each card back just before you'd forget it.
import { h, fill, toast, plural, pct } from '../../ui/dom.js';
import { icon } from '../../ui/icons.js';
import { segmented, iconButton, pill, sheet } from '../../ui/kit.js';
import { barsChart } from '../../ui/charts.js';
import { calm } from '../../ui/glass/quality.js';
import { undoToast } from '../../ui/forms.js';
import { ask } from '../../views/data.js';
import { learnHead, errText } from './learn.js';

const KIND = { fact: 'From a topic', video: 'From a video', vocab: 'A word', keyword: 'A topic' };
const GRADES = [[1, 'Again'], [2, 'Hard'], [3, 'Good'], [4, 'Easy']];
const SOFT = 'cubic-bezier(.2, 1.12, .32, 1)';

/**
 * Goes through the cards that are due. Used here and as a step of a session.
 * @param opts { limit?, onDone?(summary), onGrade?(), practise?: cards to go through without changing their dates }
 * @returns cleanup
 */
export function reviewSession(el, { limit = 50, onDone = null, onGrade = null, practise = null } = {}) {
  let queue = []; let i = 0; let shownAt = 0; let turned = false; let busy = false; let done = false; const tally = { again: 0, total: 0, missed: [] };
  const line = h('div', { class: 'rv-line', 'aria-hidden': 'true' }, h('i', {})); const where = h('span', { class: 'label' }); const pile = h('div', { class: 'rv-pile' }); const foot = h('div', { class: 'rv-foot' }); const box = h('section', { class: 'lg-card rv' }, line, h('div', { class: 'rv-meta' }, where), pile, foot); el.append(box);
  (practise ? Promise.resolve(practise.map((c) => ({ ...c, type: c.type || 'fact', next: null }))) : window.api.reviewQueue(limit)).then((q) => { queue = q; if (queue.length) show(); else finish(true); }).catch((err) => fill(pile, h('p', { class: 'g-msg bad' }, errText(err))));

  const source = (c) => (c.source ? (c.source.startsWith('https://') ? h('button', { class: 'btn small', type: 'button', onclick: (e) => { e.stopPropagation(); window.api.openExternal(c.source); } }, 'Read more') : h('span', { class: 'label' }, c.source)) : null);
  function show() {
    turned = false; busy = false; shownAt = performance.now(); const c = queue[i]; line.firstChild.style.scale = `${i / queue.length} 1`; where.textContent = [KIND[c.type] || 'A card', c.state === 'new' ? 'new' : null, `${i + 1} of ${queue.length}`].filter(Boolean).join(', ');
    const long = (t) => (t.length > 190 ? 'long' : t.length > 90 ? 'mid' : null);
    const card = h('div', { class: 'rv-card', onclick: () => { if (!turned) turn(); } }, h('div', { class: 'rv-face' }, h('h2', { class: long(c.front) }, c.front), h('p', { class: 'muted' }, 'Say the answer first, in your head or out loud.')), h('div', { class: 'rv-face rv-back', 'aria-hidden': 'true' }, h('p', { class: 'rv-q muted' }, c.front), h('div', { class: `rv-a ${long(c.back) || ''}`, 'data-scroll': '' }, c.back), source(c)));
    fill(pile, i + 2 < queue.length ? h('div', { class: 'rv-under two', 'aria-hidden': 'true' }) : null, i + 1 < queue.length ? h('div', { class: 'rv-under', 'aria-hidden': 'true' }) : null, card); if (i && !calm.matches) card.animate([{ translate: '0 26px', scale: '.95', opacity: 0.4 }, { translate: '0 0', scale: '1', opacity: 1 }], { duration: 260, easing: SOFT });
    const b = h('button', { class: 'btn primary big-btn', type: 'button', onclick: turn }, 'Turn it over'); fill(foot, b); b.focus({ preventScroll: true });
  }
  function turn() {
    if (turned || busy || done) return; turned = true; const c = queue[i]; const card = pile.querySelector('.rv-card'); card.classList.add('turned'); card.querySelector('.rv-back').removeAttribute('aria-hidden'); card.firstChild.setAttribute('aria-hidden', 'true');
    const grades = h('div', { class: 'choices rv-grades', role: 'group', 'aria-label': 'How did it go?', style: { '--cols': 4 } }, GRADES.map(([g, label]) => h('button', { type: 'button', class: `g${g}`, onclick: () => grade(g) }, h('strong', {}, label), h('span', { class: 'label' }, c.next ? c.next[g] : ['', 'not yet', 'nearly', 'yes', 'at once'][g])))); fill(foot, grades); grades.children[2].focus({ preventScroll: true });
    if (!calm.matches) grades.animate([{ translate: '0 14px', opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 260, delay: 120, easing: SOFT, fill: 'backwards' });
  }
  async function grade(g) {
    if (!turned || busy || done) return; busy = true; const c = queue[i]; const ms = performance.now() - shownAt;
    const card = pile.querySelector('.rv-card'); const away = { 1: { translate: '0 60px', scale: '.86', opacity: 0 }, 2: { translate: '46% 6%', rotate: '6deg', opacity: 0 }, 3: { translate: '60% 0', rotate: '4deg', opacity: 0 }, 4: { translate: '0 -70%', opacity: 0 } }[g];
    const fly = calm.matches ? null : card.animate([{ translate: '0 0' }, away], { duration: 240, easing: 'ease-in', fill: 'forwards' }).finished.catch(() => {});
    if (!practise) try { await window.api.reviewCard(c.id, g, ms); onGrade?.(); } catch (err) { toast(`Couldn’t save that: ${errText(err)}`); }
    await fly; if (done) return; tally.total += 1; if (g === 1) { tally.again += 1; tally.missed.push(c); } i += 1; if (i < queue.length) show(); else finish(false);
  }
  async function finish(empty) {
    done = true; const st = await window.api.srsStats(); line.firstChild.style.scale = queue.length ? '1 1' : '0 1'; where.textContent = ''; const summary = { reviewed: tally.total, again: tally.again }; const at = st.forecast.findIndex((n, d) => d > 0 && n > 0);
    const next = at > 0 ? `${plural(st.forecast[at], 'card')} ${st.forecast[at] === 1 ? 'comes' : 'come'} back ${at === 1 ? 'tomorrow' : `in ${at} days`}.` : ''; const good = tally.total - tally.again;
    const last = h('div', { class: 'rv-card' }, h('div', { class: 'rv-face' }, h('span', { class: 'rv-tick' }, icon('check')), h('h2', {}, practise ? 'Gone through them' : empty ? 'Nothing is due' : 'Done for today'), h('p', {}, empty ? '' : `You remembered ${good} of ${tally.total}.`), h('p', { class: 'muted' }, practise ? 'Their dates stay as they were.' : [st.forecast[0] ? `${plural(st.forecast[0], 'card')} you’re still learning ${st.forecast[0] === 1 ? 'comes' : 'come'} back later today.` : '', next].filter(Boolean).join(' ') || 'New cards come from the topics you explore.'))); fill(pile, last); if (!empty && !calm.matches) last.animate([{ scale: '.92', opacity: 0 }, { scale: '1', opacity: 1 }], { duration: 320, easing: SOFT });
    const again = (xs, text) => pill(text, () => { stop(); box.remove(); stop = reviewSession(el, { onDone, practise: xs }); }, { ic: 'repeat' }); const hard = onDone || practise ? [] : (await window.api.allCards()).filter((c) => c.hard).slice(0, 12);
    fill(foot, onDone ? h('button', { class: 'btn primary big-btn', type: 'button', onclick: () => onDone(summary) }, 'Go on') : practise ? h('a', { class: 'btn', href: '#/gym/home' }, 'Done') : [tally.missed.length ? again(tally.missed, 'Once more, the ones you missed') : hard.length ? again(hard, 'Practise the hard ones') : null, h('a', { class: 'btn small', href: '#/gym/learn/map' }, 'Explore a topic')]); if (onDone) foot.querySelector('button').focus();
  }
  const onKey = (e) => { if (done || document.querySelector('dialog[open]') || /^(INPUT|TEXTAREA)$/.test(e.target.tagName) || (e.target.closest('button, a, summary') && !box.contains(e.target)) || e.ctrlKey || e.metaKey) return; if (!turned && (e.key === ' ' || e.key === 'Enter') && queue.length) { e.preventDefault(); turn(); return; } const n = Number(e.key); if (turned && n >= 1 && n <= 4) { e.preventDefault(); grade(n); } };
  document.addEventListener('keydown', onKey); let stop = () => { done = true; document.removeEventListener('keydown', onKey); }; return () => stop();
}

/** An example you can turn over, until there are cards of your own. */
function example() {
  const card = h('div', { class: 'rv-card', onclick: () => flip() }, h('div', { class: 'rv-face' }, h('h2', {}, 'Which planet has the longest day?'), h('p', { class: 'muted' }, 'Say the answer first, then turn it over.')), h('div', { class: 'rv-face rv-back' }, h('p', { class: 'rv-q muted' }, 'Which planet has the longest day?'), h('div', { class: 'rv-a' }, 'Venus. It takes 243 days to turn once.'))); const flip = () => card.classList.toggle('turned');
  return h('section', { class: 'lg-card rv alone' }, h('div', { class: 'rv-meta' }, h('span', { class: 'label' }, 'An example')), h('div', { class: 'rv-pile' }, card), h('div', { class: 'rv-foot' }, h('p', { class: 'muted' }, 'Cards come from the topics you explore and the videos you watch. Forty shows each one again just before you’d forget it.'), h('button', { class: 'btn', type: 'button', onclick: flip }, 'Turn it over'), h('a', { class: 'btn primary', href: '#/gym/learn/map' }, 'Explore a topic')));
}

export async function renderCards(view) {
  let [st, cards] = await Promise.all([window.api.srsStats(), window.api.allCards()]); const page = h('div', { class: 'page wide fills learn' }); view.append(page); const due = st.dueNow + st.newAvailable;
  if (!cards.length) { fill(page, learnHead('cards', 'What you want to keep'), h('div', { class: 'ln-cards alone' }, example())); return null; }
  const ahead = h('section', { class: 'lg-card' }); const sticks = h('section', { class: 'lg-card' }); const all = h('section', { class: 'lg-card cd-all' }); const room = h('div', { class: 'rv-room' }); const small = matchMedia('(max-height: 860px)'); const side = h('div', { class: 'cd-side' }); let tab = 'ahead';
  const drawAhead = () => fill(ahead, h('h2', {}, 'Coming up'), h('div', { class: 'chart-room' }, barsChart(st.forecast.map((v, i) => ({ value: v, label: i === 0 ? 'Today' : new Date(Date.now() + i * 86400000).toLocaleDateString('en', { weekday: 'short', day: 'numeric' }) })), { name: 'Cards', ariaLabel: 'Cards that come back on each of the next 14 days', labelEvery: 5 })));
  const drawSticks = () => { const b = st.byState; const known = st.mature; const parts = [['new', 'New', b.new], ['now', 'Learning', b.learning + b.relearning], ['young', 'Young', b.review - known], ['known', 'Well known', known]].filter((x) => x[2] > 0); const small2 = (x, text) => (x ? h('div', {}, h('span', { class: 'figure' }, pct(x.share)), h('span', { class: 'label' }, text)) : null);
    fill(sticks, h('h2', {}, 'How well it sticks'), h('div', { class: 'cd-nums' }, st.retention30d === null ? h('p', { class: 'muted' }, 'After your first repeats you see here how much you remember.') : [h('div', { class: 'cd-main' }, h('span', { class: 'figure' }, pct(st.retention30d)), h('span', { class: 'label' }, 'remembered in 30 days')), small2(st.young30d, 'of young cards'), small2(st.known30d, 'of well known ones')]), h('div', { class: 'cd-parts', role: 'img', 'aria-label': parts.map(([, l, n]) => `${l} ${n}`).join(', ') }, parts.map(([k, , n]) => h('i', { class: k, style: { flexGrow: n } }))), h('div', { class: 'cd-legend' }, parts.map(([k, l, n]) => h('span', {}, h('i', { class: k }), `${l} ${n}`)))); };
  const refresh = async () => { [st, cards] = await Promise.all([window.api.srsStats(), window.api.allCards()]); if (!page.isConnected) return; drawAhead(); drawSticks(); drawList(); };

  // ---- all of them
  let show = 'all'; let open = null; const find = h('input', { type: 'search', placeholder: 'Find a card', 'aria-label': 'Find a card', oninput: () => drawList() }); const list = h('div', { class: 'cd-list', 'data-scroll': '' });
  const when = (c) => { if (!c.due) return 'new'; const n = Math.ceil((Date.parse(c.due) - Date.now()) / 86400000); return n <= 0 ? 'due' : n === 1 ? 'tomorrow' : n < 45 ? `in ${n} days` : new Date(c.due).toLocaleDateString('en', { month: 'long', year: 'numeric' }); };
  const edit = (c) => sheet((close) => { const f = h('textarea', { rows: 3, 'aria-label': 'Question' }, c.front); const b = h('textarea', { rows: 4, 'aria-label': 'Answer' }, c.back); f.value = c.front; b.value = c.back; return [h('h2', {}, 'Edit the card'), h('label', { class: 'cd-field' }, 'Question', f), h('label', { class: 'cd-field' }, 'Answer', b), h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: async () => { try { await window.api.editCard(c.id, f.value, b.value); close(); refresh(); } catch (err) { toast(errText(err)); } } }, 'Save'), h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'))]; }, { cls: 'cd-edit', label: 'Edit the card' });
  const gone = async (c) => { if (!await ask('Delete this card?', c.front, 'Delete')) return; await window.api.deleteCard(c.id); await refresh(); undoToast('The card is gone.', async () => { await window.api.undeleteCard(c.id); await refresh(); }); };
  function drawList() {
    const q = find.value.trim().toLowerCase(); const now = Date.now(); const xs = cards.filter((c) => (!q || `${c.front} ${c.back}`.toLowerCase().includes(q)) && (show === 'all' || (show === 'due' ? c.due && Date.parse(c.due) <= now : show === 'hard' ? c.hard : !c.due))); const top = list.scrollTop;
    fill(list, xs.length ? xs.slice(0, 200).map((c) => h('div', { class: `cd ${open === c.id ? 'open' : ''}` }, h('button', { type: 'button', class: 'cd-q', 'aria-expanded': String(open === c.id), onclick: () => { open = open === c.id ? null : c.id; drawList(); } }, h('span', {}, c.front), h('span', { class: 'label' }, when(c))), open === c.id ? h('div', { class: 'cd-a' }, h('p', {}, c.back), iconButton('settings', 'Edit', () => edit(c), { class: 'icon-btn mini' }), iconButton('trash', 'Delete', () => gone(c), { class: 'icon-btn mini' })) : null)) : h('p', { class: 'muted' }, q ? 'No card has those words.' : { due: 'Nothing is due.', hard: 'No card is hard for you right now.', new: 'No new cards.' }[show] || 'No cards.')); list.scrollTop = top;
  }
  fill(all, h('header', { class: 'row' }, h('h2', { class: 'grow' }, 'All cards'), h('span', { class: 'label' }, plural(cards.length, 'card'))), h('div', { class: 'row cd-tools' }, segmented({ label: 'Which cards', options: [['all', 'All'], ['due', 'Due'], ['hard', 'Hard'], ['new', 'New']], value: show, onChange: (v) => { show = v; drawList(); } }), find), list);
  const drawSide = () => { if (small.matches) fill(side, segmented({ label: 'Beside the card', options: [['ahead', 'Coming up'], ['sticks', 'Memory'], ['all', 'All cards']], value: tab, onChange: (v) => { tab = v; drawSide(); } }), { ahead, sticks, all }[tab]); else fill(side, ahead, sticks, all); };
  drawAhead(); drawSticks(); drawList(); drawSide(); small.addEventListener('change', drawSide);
  fill(page, learnHead('cards', due ? `${plural(due, 'card')} for now` : 'Nothing due'), h('div', { class: 'ln-cards' }, room, side)); const stop = reviewSession(room, { onGrade: () => refresh() });
  return () => { stop(); small.removeEventListener('change', drawSide); };
}
