// Watch: something good to watch next, from your channels and close to what you explore. After watching, three questions.
import { h, fill, toast, plural } from '../../ui/dom.js';
import { icon } from '../../ui/icons.js';
import { choices, iconButton, pill } from '../../ui/kit.js';
import { pageHead } from '../../ui/board.js';
import { undoToast } from '../../ui/forms.js';
import { loadTopics } from '../topics.js';
import { learnHead, errText } from './learn.js';
import { videoCard, thumb, saveVideo, keyOf, when } from './video.js';

let feed = null; // the videos found last, for a quarter of an hour
async function look(domain) { if (feed && feed.domain === domain && Date.now() - feed.at < 900000) return feed.r; const r = await window.api.latestVideos({ domain: domain || null }); if (r.videos.length) feed = { domain, at: Date.now(), r }; return r; }

export async function renderWatch(view) {
  const [d, all] = await Promise.all([loadTopics(), window.api.watchList()]); let list = all; let domain = ''; let at = 0; let videos = []; let turn = 0;
  const fields = d.domains.filter((x) => x.seen).sort((a, b) => b.seen - a.seen); const known = new Map(fields.map((x) => [x.id, x]));
  const main = h('section', { class: 'lg-card wt-main' }); const row = h('section', { class: 'lg-card wt-more' }); const mine = h('section', { class: 'lg-card wt-list' }); const quiz = h('section', { class: 'lg-card wt-quiz' }); const side = h('div', { class: 'wt-side' });
  const why = (v) => { const x = (v.domains || []).map((id) => known.get(id)).filter(Boolean).sort((a, b) => b.seen - a.seen)[0]; return x ? `You’ve explored ${plural(x.seen, 'topic')} in ${x.label}.` : `New from ${v.channel}, one of your channels.`; };
  const has = (v) => list.some((x) => keyOf(x) === keyOf(v));
  function drawMain() {
    const v = videos[at]; if (!v) return; const saved = has(v);
    fill(main, h('button', { class: 'vid-open', type: 'button', 'aria-label': `Watch “${v.title}”`, onclick: () => window.api.openExternal(v.url) }, thumb(v)), h('div', { class: 'wt-text' }, h('span', { class: 'label' }, 'Watch this next'), h('h2', {}, v.title), h('p', { class: 'muted' }, [v.channel, when(v.published), v.license].filter(Boolean).join(', ')), h('p', {}, why(v)), h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: async () => { window.api.openExternal(v.url); if (!has(v)) { await saveVideo(v); reload(); } } }, icon('play'), 'Watch it'), pill(saved ? 'In your list' : 'Later', async () => { if (await saveVideo(v)) reload(); }, { ic: saved ? 'check' : 'plus', disabled: saved || null }), pill('Another', () => { at = (at + 1) % videos.length; drawMain(); }, { ic: 'shuffle' }))));
  }
  function drawRow() { const rest = videos.filter((_, i) => i !== at).slice(0, 30).map((v) => videoCard({ ...v, saved: has(v) }, { onSaved: reload })); fill(row, h('header', { class: 'row' }, h('h2', { class: 'grow' }, 'More from your channels'), fields.length > 1 ? h('select', { 'aria-label': 'Field', onchange: (e) => { domain = e.target.value; load(); } }, h('option', { value: '' }, 'Every field'), d.domains.map((x) => h('option', { value: x.id, selected: x.id === domain || null }, x.label))) : null, iconButton('settings', 'Choose channels', () => { location.hash = '#/settings/channels'; })), rest.length ? h('div', { class: 'wt-strip', 'data-scroll': '', role: 'group', 'aria-label': 'More videos', onwheel: (e) => { const x = e.currentTarget; if (!e.deltaX && x.scrollWidth > x.clientWidth) { e.preventDefault(); x.scrollBy({ left: e.deltaY * 1.4 }); } } }, rest) : h('p', { class: 'muted' }, 'Nothing more in this field right now.')); }
  async function load() {
    const mineTurn = ++turn; fill(main, h('p', { class: 'muted wt-wait' }, 'Looking for something good…')); fill(row); row.hidden = true; let r = null; let bad = ''; try { r = await look(domain); } catch (err) { bad = errText(err); } if (mineTurn !== turn || !page.isConnected) return;
    videos = (r?.videos || []).filter((v) => !list.some((x) => x.watchedAt && keyOf(x) === keyOf(v))).sort((a, b) => Number((b.domains || []).some((x) => known.has(x))) - Number((a.domains || []).some((x) => known.has(x)))); at = 0; page.classList.toggle('no-feed', !videos.length);
    if (videos.length) { drawMain(); row.hidden = false; drawRow(); } else fill(main, h('div', { class: 'wt-none' }, h('h2', {}, 'Can’t look for videos now'), h('p', { class: 'muted' }, bad || (r?.failed?.length ? 'Your channels didn’t answer. You may be offline.' : 'None of your channels has something in this field.')), h('div', { class: 'row' }, h('button', { class: 'btn', type: 'button', onclick: () => { feed = null; load(); } }, 'Try again'), h('a', { class: 'btn', href: '#/settings/channels' }, 'Choose channels'))));
  }
  const seenOne = (key) => { location.hash = `#/gym/learn/watch/recall/${encodeURIComponent(key)}`; };
  function drawSide() {
    const open = list.filter((x) => !x.watchedAt).sort((a, b) => b.addedAt - a.addedAt); const done = list.filter((x) => x.watchedAt).sort((a, b) => b.watchedAt - a.watchedAt);
    fill(mine, h('header', { class: 'row' }, h('h2', { class: 'grow' }, 'Your list'), h('span', { class: 'label' }, open.length ? plural(open.length, 'video') : '')), open.length ? h('div', { class: 'wt-rows', 'data-scroll': '' }, open.map((v) => videoCard({ ...v, saved: true }, { onWatched: seenOne, onRemove: async (key) => { await window.api.removeFromWatch(key); await reload(); undoToast('It’s out of your list.', async () => { await window.api.addToWatch(v, v.keywordId); await reload(); }); } }))) : h('p', { class: 'muted' }, 'Keep a video for later with the plus on it.'));
    fill(quiz, h('header', { class: 'row' }, h('h2', { class: 'grow' }, 'Watched'), h('a', { class: 'btn small', href: '#/gym/learn/keywords?show=mine' }, 'All you’ve learned')), h('div', { class: 'wt-rows', 'data-scroll': '' }, done.map((v) => h('div', { class: 'wt-done' }, h('strong', {}, v.title), v.recall?.main ? h('p', { class: 'muted' }, v.recall.main) : h('button', { class: 'btn small', type: 'button', onclick: () => seenOne(keyOf(v)) }, 'Answer three questions')))));
    fill(side, mine, done.length ? quiz : null);
  }
  async function reload() { list = await window.api.watchList(); if (!page.isConnected) return; drawSide(); if (videos.length) drawMain(); }
  const page = h('div', { class: 'page wide fills learn' }, learnHead('watch', 'Videos open in your browser'), h('div', { class: 'ln-main wt' }, h('div', { class: 'wt-left' }, main, row), side)); view.append(page); drawSide(); load();
}

/** Three questions after watching: finding it again in your head once is what makes it stay. */
export async function renderRecall(view, params) {
  const key = decodeURIComponent(params.id || ''); const page = h('div', { class: 'page wide fills learn' }); view.append(page); let data;
  try { data = await window.api.recallQuestions(key, String(Date.now())); } catch (err) { fill(page, h('p', { class: 'g-msg bad' }, errText(err)), h('a', { href: '#/gym/learn/watch' }, 'Back')); return; }
  const { item, questions } = data; const answers = {};
  const blocks = questions.map((q) => {
    if (q.kind === 'text') { const box = h('textarea', { rows: 3, 'aria-label': q.prompt, oninput: () => { answers[q.id] = box.value; } }); return h('div', { class: 'rc-q' }, h('h3', {}, q.prompt), box); }
    const msg = h('p', { class: 'g-msg', 'aria-live': 'polite' }); const box = h('div', { class: 'choices', role: 'group', 'aria-label': q.prompt, style: { '--cols': 2 } }, q.options.map((o, k) => h('button', { type: 'button', onclick: () => { if (answers.topicCorrect !== undefined) return; answers.topicCorrect = k === q.answer; answers.keywordId = q.keywordId; [...box.children].forEach((b, j) => { b.disabled = true; if (j === q.answer) b.classList.add('right'); else if (j === k) b.classList.add('wrong'); }); msg.textContent = k === q.answer ? 'Right.' : `It was “${q.options[q.answer]}”.`; } }, h('span', {}, o))));
    return h('div', { class: 'rc-q' }, h('h3', {}, q.prompt), box, msg);
  });
  const save = h('button', { class: 'btn primary big-btn', type: 'button', onclick: async () => { if (!(answers.main || '').trim()) { toast('Write the main idea first. That’s the one that matters.'); page.querySelector('textarea').focus(); return; } save.disabled = true; try { const r = await window.api.markWatched(key, answers); toast(r.cards ? 'Kept, with a card for later.' : 'Kept.'); location.hash = '#/gym/learn/keywords?show=mine'; } catch (err) { save.disabled = false; toast(errText(err)); } } }, 'Keep it');
  fill(page, pageHead('What stayed?', [item.title, item.channel].filter(Boolean).join(', ')), h('div', { class: 'rc-room' }, h('section', { class: 'lg-card rc' }, h('p', { class: 'muted' }, 'From memory, without watching again. Short is fine.'), blocks, h('div', { class: 'rc-q' }, h('h3', {}, 'How well do you remember it?'), choices({ label: 'How well do you remember it?', cols: 3, options: [[1, 'Barely'], [2, 'Partly'], [3, 'Well']], onChange: (v) => { answers.confidence = v; } })), h('div', { class: 'row' }, save, h('a', { class: 'btn', href: '#/gym/learn/watch' }, 'Not now'))))); page.querySelector('textarea')?.focus();
}
