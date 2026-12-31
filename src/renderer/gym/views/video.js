// A video, as a card of its own. Pictures come through the main process (window.api.remoteImage) and load only when
// they scroll into view. Without a picture the card shows its topic's colour, never a grey box.
import { h, toast, plural } from '../../ui/dom.js';
import { icon } from '../../ui/icons.js';
import { iconButton } from '../../ui/kit.js';

const seen = new IntersectionObserver((entries) => { for (const e of entries) { if (!e.isIntersecting) continue; seen.unobserve(e.target); window.api.remoteImage(e.target.dataset.src).then((src) => { if (src) { e.target.src = src; e.target.classList.add('ready'); } }).catch(() => {}); } }, { rootMargin: '200px' });
const hueOf = (s) => { let x = 0; for (const c of String(s)) x = (x * 31 + c.charCodeAt(0)) % 360; return x; };

/** The picture of a video, or its colour with the channel's first letters. */
export function thumb(v) {
  const img = v.thumbnail ? h('img', { alt: '', 'data-src': v.thumbnail }) : null; if (img) seen.observe(img);
  return h('span', { class: 'vid-pic', style: { '--h': hueOf(v.domains?.[0] || v.channel || v.title) } }, h('b', { 'aria-hidden': 'true' }, String(v.channel || v.title || '').replace(/[^\p{L}\p{N} ]/gu, '').split(' ').filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('')), img, h('i', { class: 'vid-play', 'aria-hidden': 'true' }, icon('play')));
}
export const when = (iso) => { if (!iso) return ''; if (/^\d{4}$/.test(iso)) return iso; const d = new Date(iso); if (Number.isNaN(d.getTime())) return ''; const n = Math.floor((Date.now() - d) / 86400000); return n < 1 ? 'today' : n < 14 ? `${plural(n, 'day')} ago` : d.toLocaleDateString('en', { month: 'long', year: 'numeric' }); };
export const keyOf = (v) => v.key || `${v.source}:${v.id}`;
const site = (v) => (v.source === 'archive' ? 'archive.org' : 'YouTube');

export async function saveVideo(v, keywordId = null) {
  try { await window.api.addToWatch({ id: v.id, source: v.source, title: v.title, channel: v.channel, url: v.url, thumbnail: v.thumbnail, published: v.published, license: v.license, domains: v.domains }, keywordId); toast('It’s in your list.'); return true; } catch (err) { toast(`Couldn’t add it: ${String(err.message || err).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')}`); return false; }
}

/** options: { keywordId?, onSaved?(), onWatched?(key), onRemove?(key) }. With onWatched it's a video of your own list. */
export function videoCard(v, { keywordId = null, onSaved = null, onWatched = null, onRemove = null, big = false } = {}) {
  const key = keyOf(v); const save = onWatched ? null : iconButton(v.saved ? 'check' : 'plus', v.saved ? 'In your list' : 'Keep it for later', async () => { if (await saveVideo(v, keywordId)) { save.replaceChildren(icon('check')); save.disabled = true; onSaved?.(); } }, { disabled: v.saved || null });
  return h('article', { class: `vid ${big ? 'big' : ''}` }, h('button', { class: 'vid-open', type: 'button', 'aria-label': `Open “${v.title}” on ${site(v)}`, onclick: () => window.api.openExternal(v.url) }, thumb(v)),
    h('div', { class: 'vid-text' }, h('div', { class: 'grow' }, h('strong', { title: v.title }, v.title), h('span', { class: 'label' }, [v.channel, when(v.published), v.license].filter(Boolean).join(', '))),
      save, onRemove ? iconButton('close', 'Take it out of the list', () => onRemove(key), { class: 'icon-btn mini' }) : null, onWatched ? h('button', { class: 'btn small', type: 'button', onclick: () => onWatched(key) }, 'I’ve seen it') : null));
}
