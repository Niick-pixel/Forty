// Applications to and from a CSV file: what Excel opens, and what people kept before Forty.
const { isDate } = require('../../shared/recurrence.js');
const { stageName, modeName, typeName, plainName, isEnd } = require('../../shared/work.js');

const cell = (v) => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+([.,]\d+)?$/.test(s)) s = `'${s}`; return /[",;\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }; // a leading ' keeps Excel from running it as a formula
const HEADS = ['Company', 'Job', 'Status', 'Applied on', 'Status since', 'Reason', 'Place', 'Where', 'Type', 'Pay from', 'Pay to', 'Currency', 'Pay per', 'Found on', 'CV', 'Link', 'Asked for', 'Missing', 'Notes'];
function toCsv(jobs) {
  const rows = jobs.map((j) => [j.company, j.title, stageName(j.stage), j.appliedOn, j.since, j.reason, j.place, modeName(j.mode), typeName(j.type), j.pay.min, j.pay.max, j.pay.cur, j.pay.per, j.source, j.cv, j.url, j.wants.map((w) => w.text).join('\n'), j.wants.filter((w) => w.have === 'no').map((w) => w.text).join('\n'), j.notes]);
  return `\ufeff${[HEADS, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')}\r\n`;
}

/** Any of , ; or tab, with quotes. → rows of cells */
function parse(text) {
  const s = String(text).replace(/^\ufeff/, ''); let head = ''; let q = false; for (const c of s) { if (c === '"') q = !q; else if (c === '\n' && !q) break; if (!q) head += c; }
  const by = [',', ';', '\t'].map((d) => [head.split(d).length, d]).sort((a, b) => b[0] - a[0])[0][1];
  const rows = []; let row = []; let x = ''; let inside = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inside) { if (c === '"') { if (s[i + 1] === '"') { x += '"'; i++; } else inside = false; } else x += c; } else if (c === '"' && !x.trim()) { inside = true; x = ''; } else if (c === by) { row.push(x); x = ''; } else if (c === '\n') { row.push(x.replace(/\r$/, '')); rows.push(row); row = []; x = ''; } else x += c;
  }
  if (x || row.length) { row.push(x); rows.push(row); }
  return rows.map((r) => r.map((v) => v.trim().replace(/^'(?=[=+\-@])/, ''))).filter((r) => r.some(Boolean));
}

const COLS = {
  company: 'company|employer|organisation|organization|company name|empresa|compania', title: 'job|title|job title|position|role|puesto|cargo|vacante', status: 'status|stage|state|estado|etapa|result', applied: 'applied on|date applied|applied|application date|date|fecha|fecha de aplicacion|applied date', since: 'status since|last update|updated|updated on', reason: 'reason|motivo',
  place: 'place|location|city|ubicacion|lugar|ciudad', mode: 'where|remote|work type|workplace|modalidad', type: 'type|job type|employment type|tipo', min: 'pay from|salary min|min salary|minimum salary', max: 'pay to|salary max|max salary|maximum salary', pay: 'pay|salary|compensation|salario|sueldo', cur: 'currency|moneda', per: 'pay per', source: 'found on|source|site|platform|fuente|job board', cv: 'cv|resume|cv version|resume version|curriculum',
  url: 'link|url|job link|job url|posting|job posting|enlace', wants: 'asked for|requirements|skills|requisitos', missing: 'missing', notes: 'notes|note|comments|notas|comentarios', ad: 'description|job description|descripcion',
};
const STATUS = [['accepted', /accept|hired|aceptad|contratad/], ['withdrew', /withdr|declined (?:by me|offer)|retirad|not interested/], ['silent', /no (?:answer|response|reply)|ghost|sin respuesta/], ['rejected', /reject|declin|not selected|denied|closed|rechazad|descartad/], ['offer', /offer|oferta/], ['screening', /screen|phone|recruiter|assessment|test|filtro/], ['interview', /interview|onsite|entrevista/], ['saved', /saved|wish|bookmark|to apply|not applied|interested|guardad|por aplicar/], ['applied', /appl|sent|submitted|waiting|pending|enviad|aplicad|postulad|proceso/]];
const pad = (n) => String(n).padStart(2, '0');

/** Which of 3/4/2026 is the month? The whole column decides; if it can't, day first, like most of the world. */
function dateReader(values) {
  const parts = values.map((v) => /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})\b/.exec(v)).filter(Boolean); const monthFirst = parts.some((p) => +p[2] > 12) && !parts.some((p) => +p[1] > 12); const unsure = parts.length > 0 && !parts.some((p) => +p[2] > 12 || +p[1] > 12);
  const read = (v) => {
    let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(v); let out = m ? `${m[1]}-${pad(m[2])}-${pad(m[3])}` : null;
    if (!out && (m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})\b/.exec(v))) { const [d, mo] = monthFirst ? [m[2], m[1]] : [m[1], m[2]]; out = `${m[3].length === 2 ? `20${m[3]}` : m[3]}-${pad(mo)}-${pad(d)}`; }
    if (!out && /[a-z]{3}/i.test(v)) { const d = new Date(v); if (!Number.isNaN(d.getTime()) && d.getFullYear() > 1990) out = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
    return isDate(out) ? out : null;
  };
  return { read, unsure };
}

/** A file's text → { jobs: what add() takes, skipped, columns, unsure }. Throws when it isn't a list of jobs. */
function fromCsv(text) {
  const [head, ...rows] = parse(text); if (!head) throw new Error('This file is empty.');
  const names = head.map(plainName); const col = {}; for (const [k, words] of Object.entries(COLS)) for (const w of words.split('|')) { const i = names.findIndex((n, x) => (n === w || n === plainName(w)) && !Object.values(col).includes(x)); if (i >= 0) { col[k] = i; break; } }
  if (col.company === undefined && col.title === undefined) throw new Error('There’s no column for the company or the job. The first row has to name the columns, for example Company, Job, Status, Applied on.');
  const get = (r, k) => (col[k] === undefined ? '' : r[col[k]] || ''); const dates = dateReader(rows.flatMap((r) => [get(r, 'applied'), get(r, 'since')])); const jobs = []; let skipped = 0;
  for (const r of rows) {
    const company = get(r, 'company'); const title = get(r, 'title'); if (!company && !title) { skipped++; continue; }
    const s = get(r, 'status').toLowerCase(); const applied = dates.read(get(r, 'applied')); const stage = STATUS.find(([, re]) => re.test(s))?.[0] || (applied || !s ? 'applied' : 'saved'); const money = (v) => { const n = Number(String(v).replace(/[^\d.]/g, '')); return n || null; };
    const where = `${get(r, 'mode')} ${get(r, 'place')}`; const kind = get(r, 'type').toLowerCase(); const url = get(r, 'url'); const wants = get(r, 'wants'); const gone = new Set(get(r, 'missing').split('\n').map((x) => x.trim()).filter(Boolean));
    jobs.push({ company: company || 'Unknown company', title: title || 'Unknown job', stage, applied, date: ['saved', 'applied'].includes(stage) ? applied : dates.read(get(r, 'since')) || applied, reason: isEnd(stage) ? get(r, 'reason') : '', place: get(r, 'place'), mode: /hybrid|hibrid/i.test(where) ? 'hybrid' : /remot|^yes|^true/i.test(where) ? 'remote' : /office|on.?site|presencial/i.test(where) ? 'office' : null, type: /intern/.test(kind) ? 'intern' : /part|medio/.test(kind) ? 'part' : /contract|freelance|temp/.test(kind) ? 'contract' : /full|complet/.test(kind) ? 'full' : null,
      pay: { min: money(get(r, 'min')), max: money(get(r, 'max')), cur: get(r, 'cur') || null, per: ['hour', 'day', 'month', 'year'].find((p) => get(r, 'per').toLowerCase().includes(p)) || null }, source: get(r, 'source'), cv: get(r, 'cv'), url: /^https?:\/\//i.test(url) ? url : '', wants: wants ? wants.split(/\n|;\s*/).map((x) => x.trim()).filter(Boolean) : [], missing: [...gone], notes: [get(r, 'notes'), get(r, 'pay') && `Pay: ${get(r, 'pay')}`].filter(Boolean).join('\n'), ad: get(r, 'ad') });
  }
  if (!jobs.length) throw new Error('There are no jobs in this file.');
  return { jobs, skipped, columns: Object.keys(col).length, unsure: dates.unsure };
}
module.exports = { toCsv, fromCsv, parse };
