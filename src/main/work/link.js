// Opens the page of a job once, when you paste its link, and reads what's on it. Only when you ask, never by itself,
// without cookies, and what comes back is only ever text. Some sites turn away anything that isn't a person: then you paste the advert.
const { readPage, sourceOf, cleanLink } = require('./ad');

const BIG = 5 * 1024 * 1024; const SHY = /(^|\.)(linkedin|indeed|glassdoor|ziprecruiter|xing)\.\w+(\.\w+)?$/;
/** Addresses on your own network aren't job pages. */
const isInside = (host) => /^(localhost|.*\.(local|internal|lan|home|localhost))$/i.test(host) || /^\[|^[\d.]+$|^0x/i.test(host) || !host.includes('.');

async function readLink(v, { fetch, allowed = () => null }) {
  const url = cleanLink(v); if (!url) throw new Error('Paste the whole link. It starts with https://');
  const source = sourceOf(url); const no = (why) => ({ ok: false, url, source, why }); const u = new URL(url); if (u.protocol !== 'https:') return no('This page isn’t protected with https, so Forty won’t read it.'); if (isInside(u.hostname)) return no('That address is on your own network.');
  const off = allowed(); if (off) return no(off);
  const closed = SHY.test(u.hostname) ? `${source} doesn’t let apps read its pages.` : 'This page doesn’t let apps read it.';
  let res; try { res = await fetch(url, { headers: { Accept: 'text/html,application/xhtml+xml', 'Accept-Language': 'en,es;q=0.8' }, credentials: 'omit', signal: AbortSignal.timeout(15000) }); } catch (err) { return no(err?.name === 'TimeoutError' ? 'The page took too long to answer.' : 'The page can’t be reached right now.'); }
  try { const end = new URL(res.url || url); if (end.protocol !== 'https:' || isInside(end.hostname)) return no(closed); } catch { return no(closed); }
  if ([404, 410].includes(res.status)) return no('This page is gone. The job may be closed.');
  if (!res.ok) return no(closed);
  if (!/html/i.test(res.headers.get('content-type') || 'text/html') || Number(res.headers.get('content-length')) > BIG) return no('There’s no job advert Forty can read at this link.');
  let html; try { html = await res.text(); } catch { return no('The page can’t be reached right now.'); }
  if (html.length > BIG) return no('This page is too big to read.');
  const r = readPage(html, url); return r.ok ? { ...r, url } : no(SHY.test(u.hostname) ? closed : 'Forty couldn’t find the job on this page. Many sites draw it only in a browser.');
}
module.exports = { readLink, isInside };
