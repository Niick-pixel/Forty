// Reading a job advert: a web page or a pasted text → what it says about the job. Pure: nothing here goes online.
// It only fills in the form. You see everything before it's saved.
const { skillsIn } = require('./skills');

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: '\'', nbsp: ' ', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', hellip: '…', bull: '•', middot: '·', euro: '€', pound: '£', yen: '¥', copy: '©', reg: '®', trade: '™', aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', ntilde: 'ñ', uuml: 'ü', ouml: 'ö', auml: 'ä', szlig: 'ß' };
const chr = (n) => { try { return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : ''; } catch { return ''; } };
const decode = (s) => String(s ?? '').replace(/&(?:#x([\da-f]{1,6})|#(\d{1,7})|([a-z]{2,8}));/gi, (all, hex, dec, name) => (hex ? chr(parseInt(hex, 16)) : dec ? chr(Number(dec)) : NAMED[name] ?? NAMED[name.toLowerCase()] ?? all));
/** HTML → plain text with its paragraphs and bullets. Only ever shown as text. */
function textOf(html) {
  let s = String(html ?? ''); if (/&lt;\/?[a-z]/i.test(s)) s = decode(s); // some pages escape it twice
  s = s.replace(/<(script|style|svg|noscript|template|head)\b[\s\S]*?<\/\1\s*>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ').replace(/[\r\n\t]+/g, ' ')
    .replace(/<li\b[^>]*>/gi, '\n• ').replace(/<br\b[^>]*>/gi, '\n').replace(/<\/?(p|div|ul|ol|h[1-6]|section|article|header|footer|main|table|tr|dl|dt|dd)\b[^>]*>/gi, '\n').replace(/<[^>]*>/g, ' ');
  return tidy(decode(s));
}
const tidy = (s) => String(s).replace(/\u00a0/g, ' ').split('\n').map((l) => l.replace(/[ \t]+/g, ' ').trim()).join('\n').replace(/•\s*\n+\s*/g, '• ').replace(/\n{3,}/g, '\n\n').trim();
const line = (v, n = 160) => (typeof v === 'string' || typeof v === 'number' ? decode(String(v)).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n) : '');
const list = (v) => (Array.isArray(v) ? v : v == null ? [] : [v]);

const MARK = { '€': '€', '$': '$', '£': '£', '₡': '₡', '¥': '¥', '₹': '₹', EUR: '€', USD: '$', GBP: '£', CRC: '₡', JPY: '¥', INR: '₹' };
const PER = { HOUR: 'hour', DAY: 'day', MONTH: 'month', YEAR: 'year', ANNUAL: 'year' };
const num = (v) => { const n = typeof v === 'number' ? v : Number(String(v ?? '').replace(/[^\d.]/g, '')); return Number.isFinite(n) && n > 0 && n < 1e10 ? n : null; };

/** schema.org's JobPosting, which most job pages carry for Google. */
function posting(html) {
  const found = [];
  for (const m of html.matchAll(/<script\b[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script\s*>/gi)) {
    let x; try { x = JSON.parse(m[1].trim()); } catch { try { x = JSON.parse(m[1].replace(/[\u0000-\u001f]+/g, ' ').trim()); } catch { continue; } }
    const look = (v, deep = 0) => { if (!v || typeof v !== 'object' || deep > 5) return; if (list(v['@type']).includes('JobPosting')) found.push(v); else for (const y of Array.isArray(v) ? v : [v['@graph'], v.mainEntity, v.itemListElement, v.item]) look(y, deep + 1); };
    look(x);
  }
  return found[0] || null;
}
function fromPosting(p) {
  const out = { title: line(p.title || p.name), company: line(p.hiringOrganization?.name ?? p.hiringOrganization), ad: textOf(p.description || '').slice(0, 40000) };
  out.place = [...new Set(list(p.jobLocation).map((l) => { const a = l?.address; return line(typeof a === 'string' ? a : [a?.addressLocality, a?.addressRegion !== a?.addressLocality ? a?.addressRegion : null, a?.addressCountry?.name ?? a?.addressCountry].filter((x) => typeof x === 'string' && x).join(', ')); }).filter(Boolean))].slice(0, 3).join(' or ');
  if (list(p.jobLocationType).some((x) => /TELECOMMUTE/i.test(x))) out.mode = 'remote';
  const t = list(p.employmentType).join(' ').toUpperCase(); out.type = /INTERN/.test(t) ? 'intern' : /CONTRACT|TEMPORARY|FREELANCE/.test(t) ? 'contract' : /PART/.test(t) ? 'part' : /FULL/.test(t) ? 'full' : null;
  const s = p.baseSalary; const v = s?.value ?? s; const min = num(v?.minValue ?? v?.value ?? (typeof v === 'object' ? null : v)); const max = num(v?.maxValue);
  if (min || max) out.pay = { min, max: max ?? min, cur: MARK[line(s?.currency ?? v?.currency, 5)] || line(s?.currency ?? v?.currency, 5), per: PER[line(v?.unitText ?? s?.unitText, 10).toUpperCase()] || null };
  if (/^\d{4}-\d{2}-\d{2}/.test(p.validThrough || '')) out.deadline = p.validThrough.slice(0, 10);
  return out;
}
const meta = (html, name) => { for (const m of html.matchAll(/<meta\b[^>]*>/gi)) if (new RegExp(`(?:property|name)\\s*=\\s*["']${name}["']`, 'i').test(m[0])) return line(/content\s*=\s*"([^"]*)"/i.exec(m[0])?.[1] ?? /content\s*=\s*'([^']*)'/i.exec(m[0])?.[1], 300); return ''; };

/** "Data analyst at Acme | LinkedIn" → { title, company } */
function splitTitle(t, site = '') {
  let s = line(t, 300).replace(/^(job application for|apply for|job opening:?|vacancy:?|vacante:?)\s+/i, '');
  const bits = s.split(/\s+[|–—·]\s+|\s+-\s+/).filter((x) => x && x.toLowerCase() !== site.toLowerCase() && !/^(linkedin|indeed|glassdoor|jobs?|careers?|empleos?|trabajo)(\.\w+)?$/i.test(x)); s = bits[0] || s;
  const hiring = /^(.{2,80}?) (?:is hiring|hiring|busca|contrata)(?: an?)? (.{3,120}?)(?: in (.{2,80}))?$/i.exec(s); if (hiring) return { company: hiring[1], title: hiring[2], place: hiring[3] || '' };
  const at = /^(.{3,120}?) (?:at|@|bei|en) ((?=\p{Lu}).{2,80})$/u.exec(s); if (at) return { title: at[1], company: at[2] };
  return { title: s, company: bits[1] && bits[1].length < 60 && !/\d{3}|,/.test(bits[1]) ? bits[1] : '' };
}

const HEAD = /^(?:the |your |minimum |basic |key |job |our |los |las )?(requirements?|qualifications?|must[- ]haves?|what (?:you(?:'|’)ll need|you need|you bring|you(?:'|’)ll bring|we need|we(?:'|’)re looking for|we are looking for|we expect)|who you are|about you|you have|skills?(?: (?:and|&) \w+)?|(?:required |preferred |minimum |basic )?(?:skills|qualifications|experience)|your profile|requisitos|requerimientos|qu[eé] buscamos|qu[eé] necesitas|perfil|conocimientos|habilidades|experiencia requerida)\b.{0,40}$/i;
const STOP = /^(?:the |our |your )?(responsibilities|duties|benefits|perks|what we offer|we offer|about (?:us|the)|how to apply|what you(?:'|’)ll do|the role|compensation|salary|pay|our (?:culture|values|process)|equal opportunit|funciones|responsabilidades|beneficios|ofrecemos|qu[eé] ofrecemos|sobre nosotros|c[oó]mo aplicar|salario)\b/i;
const BULLET = /^\s*(?:[•▪●◦‣·*✓✔➢–-]|\d{1,2}[.)])\s+/;
/** The list below "Requirements", or whatever the advert calls it. */
function wants(text) {
  const out = []; let on = false;
  for (const raw of String(text).split('\n')) {
    const l = raw.trim(); if (!l) continue; const bare = l.replace(/^[^\p{L}\p{N}]+/u, '').replace(/[:.\s]+$/, '');
    if (!BULLET.test(raw) && bare.length < 70 && STOP.test(bare)) { on = false; continue; }
    if (!BULLET.test(raw) && bare.length < 70 && HEAD.test(bare)) { on = true; continue; }
    if (!on) continue;
    const t = l.replace(BULLET, '').replace(/\s+/g, ' ').replace(/[;.,]+$/, '').trim();
    if (BULLET.test(raw) ? t.length > 1 : t.length < 140 && t.length > 2) { if (!out.some((x) => x.toLowerCase() === t.toLowerCase())) out.push(t.slice(0, 200)); } else if (out.length && l.length > 200) on = false;
    if (out.length >= 25) break;
  }
  return out;
}
const PAY = /(US\$|€|\$|£|₡|₹|\b(?:EUR|USD|GBP|CRC)\b)\s?(\d[\d.,\u00a0 ]*\d|\d)\s?([kK])?(?:\s*(?:-|–|—|to|a|hasta)\s*(?:US\$|€|\$|£|₡|₹|EUR|USD|GBP|CRC)?\s?(\d[\d.,\u00a0 ]*\d|\d)\s?([kK])?)?(.{0,40})/;
const money = (s, k) => { if (!s) return null; const t = s.replace(/[\u00a0 ]/g, '').replace(/[.,](?=\d{3}(?:\D|$))/g, '').replace(',', '.'); const n = Number(t); return Number.isFinite(n) && n > 0 ? (k ? n * 1000 : n) : null; };
function pay(text) {
  for (const l of String(text).split('\n')) {
    const m = PAY.exec(l); if (!m) continue; let min = money(m[2], m[3]); const max = money(m[4], m[5]); if (!min) continue; if (max && m[5] && !m[3] && min < 1000) min *= 1000; // 45-55k
    const near = `${m[6]} ${l}`; const per = /per hour|an hour|hourly|\/\s?h(ou)?r?\b|por hora/i.test(near) ? 'hour' : /per day|daily|a day|por d[ií]a/i.test(near) ? 'day' : /month|mensual|al mes|por mes/i.test(near) ? 'month' : /year|annual|annum|\/\s?yr|anual|al año/i.test(near) ? 'year' : null;
    if (!per && !/salary|pay|compensation|salario|sueldo|range/i.test(l)) continue; // some other amount
    if (max && max < min) continue; return { min, max: max ?? min, cur: MARK[m[1]] || (m[1] === 'US$' ? '$' : m[1]), per };
  }
  return null;
}
const mode = (t) => (/\bhybrid\b|h[ií]brid[oa]/i.test(t) ? 'hybrid' : /\b(?:fully |100 ?% )?remote\b|work from home|teletrabajo|\bremot[oa]\b/i.test(t) && !/not (?:a )?remote|no remote/i.test(t) ? 'remote' : /\bon-?site\b|in[- ]office|presencial/i.test(t) ? 'office' : null);
const type = (t) => (/\bintern(ship)?\b|pasant[ií]a|pr[aá]ctica profesional/i.test(t) ? 'intern' : /\bpart[- ]time\b|medio tiempo|media jornada/i.test(t) ? 'part' : /\bcontract(or)?\b(?! law)|freelance|temporary/i.test(t) ? 'contract' : /\bfull[- ]time\b|tiempo completo|jornada completa/i.test(t) ? 'full' : null);
const named = (text, words) => { const m = new RegExp(`^\\s*(?:${words})\\s*:\\s*(.{2,120})$`, 'im').exec(text); return m ? line(m[1]) : ''; };

/** A pasted advert. */
function readText(v) {
  const text = tidy(String(v ?? '').slice(0, 60000)); const lines = text.split('\n').filter(Boolean); const top = lines.slice(0, 6).filter((l) => l.length < 110 && !BULLET.test(l) && !/^https?:/i.test(l) && !/:$/.test(l));
  const first = splitTitle(top[0] || ''); const where = top.slice(1, 5).find((l) => l.length < 70 && /^\p{Lu}[\p{L} .'-]+, \p{Lu}/u.test(l) && !/[.!?]$/.test(l));
  return { title: named(text, 'job title|title|position|role|puesto|cargo') || first.title, company: named(text, 'company|employer|empresa|compañ[ií]a') || first.company || (top[1] && top[1].length < 60 && !/[.!?]$/.test(top[1]) ? line(top[1].split(/\s+[·|]\s+/)[0], 60) : ''),
    place: named(text, 'location|place|ubicaci[oó]n|lugar') || first.place || line(where, 80).replace(/\s*[([·|].*$/, ''), mode: mode(text.slice(0, 6000)), type: type(text.slice(0, 6000)), pay: pay(text), ad: text.slice(0, 40000), wants: wants(text) };
}

/** A web page. { ok } says whether there's a job on it. */
function readPage(html, url) {
  const page = String(html ?? ''); const p = posting(page); const site = meta(page, 'og:site_name'); let r = p ? fromPosting(p) : null;
  if (!r) {
    const t = meta(page, 'og:title') || line(/<title[^>]*>([\s\S]*?)<\/title/i.exec(page)?.[1], 300); const main = /<(main|article)\b[\s\S]*<\/\1>/i.exec(page)?.[0] || /<body[\s\S]*/i.exec(page)?.[0] || ''; const ad = textOf(main).slice(0, 40000);
    r = { ...splitTitle(t, site), place: '', ad }; r.wants = wants(ad); r.ok = Boolean(r.title) && (r.wants.length > 0 || /\b(apply|vacanc|salary|requirements|responsibilit|qualification|postul|requisitos|aplicar)\w*/i.test(ad)) && ad.length > 300;
  } else r.ok = Boolean(r.title);
  if (!r.ok) return { ok: false, title: '', company: '' };
  return { ...r, wants: r.wants || wants(r.ad), mode: r.mode || mode(`${r.title}\n${r.place}\n${r.ad.slice(0, 6000)}`), type: r.type || type(`${r.title}\n${r.ad.slice(0, 6000)}`), pay: r.pay || pay(r.ad), source: sourceOf(url) };
}

/** Where a link is from, for "Found on". */
function sourceOf(url) {
  let host; try { host = new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; }
  const known = { 'linkedin.com': 'LinkedIn', 'indeed.com': 'Indeed', 'glassdoor.com': 'Glassdoor', 'computrabajo.com': 'Computrabajo', 'elempleo.com': 'elempleo', 'infojobs.net': 'InfoJobs', 'monster.com': 'Monster', 'ziprecruiter.com': 'ZipRecruiter', 'wellfound.com': 'Wellfound', 'weworkremotely.com': 'We Work Remotely', 'remoteok.com': 'Remote OK', 'stepstone.de': 'StepStone', 'xing.com': 'Xing', 'bumeran.com': 'Bumeran' };
  for (const [h, name] of Object.entries(known)) if (host === h || host.endsWith(`.${h}`)) return name;
  return 'Company site';
}

/** What someone pastes → the address to keep, without what only follows you around. */
function cleanLink(v) {
  let u; try { u = new URL(String(v ?? '').trim()); } catch { return null; }
  if (!['https:', 'http:'].includes(u.protocol) || u.username || u.password) return null;
  const id = u.searchParams.get('currentJobId'); if (/(^|\.)linkedin\.com$/.test(u.hostname) && /^\d+$/.test(id || '')) return `https://www.linkedin.com/jobs/view/${id}`;
  for (const k of [...u.searchParams.keys()]) if (/^(utm_\w+|fbclid|gclid|trk|trackingId|refId|ref|mc_[ce]id|msclkid|lipi|originalSubdomain)$/i.test(k)) u.searchParams.delete(k);
  return u.href.slice(0, 2000);
}
module.exports = { readPage, readText, textOf, wants, pay, sourceOf, cleanLink, skillsIn };
