// Adding a job: paste the link or the whole advert, check what was read, save. Everything can also be typed.
import { h, fill, plural } from '../ui/dom.js';
import { sheet, choices } from '../ui/kit.js';
import { icon } from '../ui/icons.js';
import { field, field2, reason } from '../ui/forms.js';
import { STAGES, MODES, TYPES, PER, SOURCES, stageName } from '../../shared/work.js';
import { work, ago } from './parts.js';

const input = (attrs) => h('input', { type: 'text', autocomplete: 'off', ...attrs });
let n = 0;

/** job: change this one. Resolves with its id. */
export async function jobForm(job = null) {
  const page = await work.page(); const today = page.today; const list = `src-${++n}`;
  const paste = h('textarea', { rows: 2, autofocus: !job, placeholder: 'Paste the link to the job, or the text of the advert', 'aria-label': 'Link or advert' });
  const said = h('p', { class: 'small muted', role: 'status' }, 'A link is read once, to fill this in for you.'); const read = h('button', { class: 'btn', type: 'button' }, 'Read it');
  const company = input({ value: job?.company || '', maxlength: 120, required: true }); const title = input({ value: job?.title || '', maxlength: 160, required: true, autofocus: Boolean(job) }); const place = input({ value: job?.place || '', maxlength: 160 });
  const url = input({ value: job?.url || '', maxlength: 2000, inputmode: 'url', placeholder: 'https://' }); const source = input({ value: job?.source || '', maxlength: 60, list });
  const date = h('input', { type: 'date', value: today, max: today }); const deadline = h('input', { type: 'date', value: job?.deadline || '' });
  const stage = choices({ label: 'Where it stands', cols: 5, options: STAGES, value: 'applied', onChange: (v) => { dayName.textContent = v === 'saved' ? 'Saved on' : v === 'applied' ? 'Applied on' : `${stageName(v)} since`; } }); const dayName = h('span', {}, 'Applied on');
  const mode = choices({ label: 'Where you work', cols: 3, clear: true, options: MODES, value: job?.mode || null }); const type = choices({ label: 'Kind of contract', cols: 2, clear: true, options: TYPES, value: job?.type || null });
  const min = h('input', { type: 'number', min: 0, step: 'any', value: job?.pay.min ?? '', 'aria-label': 'Pay from', placeholder: 'from' }); const max = h('input', { type: 'number', min: 0, step: 'any', value: job?.pay.max ?? '', 'aria-label': 'Pay to', placeholder: 'to' });
  const cur = input({ value: job?.pay.cur ?? '', maxlength: 5, 'aria-label': 'Currency', placeholder: '$' }); const per = h('select', { 'aria-label': 'Pay per' }, h('option', { value: '' }, 'per…'), PER.map(([v, t]) => h('option', { value: v, selected: job?.pay.per === v }, t)));
  const cvs = page.cvs.filter((c) => !c.off || c.id === job?.cvId); const cv = h('select', {}, h('option', { value: '' }, 'None noted'), cvs.map((c) => h('option', { value: c.id, selected: c.id === job?.cvId }, c.name)), h('option', { value: '+' }, 'A new one…')); const cvName = input({ maxlength: 60, placeholder: 'What you call it, like “Support, short”', 'aria-label': 'Name of the new CV', hidden: true }); cv.addEventListener('change', () => { cvName.hidden = cv.value !== '+'; if (!cvName.hidden) cvName.focus(); });
  const wants = h('textarea', { rows: 4, placeholder: 'One on each line' }); wants.value = (job?.wants || []).map((w) => w.text).join('\n'); const ad = h('textarea', { rows: 5, placeholder: 'Kept with the job, because adverts disappear' }); ad.value = job?.ad || '';
  const more = h('details', { open: Boolean(job) }, h('summary', {}, 'More: pay, contract, CV, what they ask for'), h('div', { class: 'med-form in' }, h('div', { class: 'two' }, field2('Where you work', mode), field2('Contract', type)), h('div', { class: 'two' }, field2('Pay', h('div', { class: 'pay-row' }, cur, min, max, per)), h('div', { class: 'f' }, h('span', {}, 'CV you sent'), cv, cvName)), h('div', { class: 'two' }, field('Link', url), field('Closes on', deadline)), field('What they ask for', wants), field('The advert', ad)));
  const twin = h('div', { class: 'twin', role: 'status', hidden: true }); const msg = h('p', { class: 'g-msg bad', role: 'alert', hidden: true });

  // already here? Asked again whenever the company, the job or the link changes
  let asked = 0; const look = async () => {
    const mine = ++asked; const xs = (await work.like({ company: company.value, title: title.value, url: url.value })).filter((x) => x.id !== job?.id); if (mine !== asked) return; const same = xs.find((x) => x.same); twin.hidden = !xs.length; twin.classList.toggle('same', Boolean(same)); if (!xs.length) return;
    const x = same || xs[0]; fill(twin, icon('info'), h('span', {}, same ? `You already have this one: ${x.title} at ${x.company}, ${stageName(x.stage).toLowerCase()}${x.since ? ` ${ago(x.since, today)}` : ''}.` : `You have ${plural(xs.length, 'other job')} at ${x.company}: ${xs.slice(0, 2).map((y) => `${y.title} (${stageName(y.stage).toLowerCase()})`).join(', ')}.`), same ? h('a', { class: 'btn small', href: `#/work/job/${x.id}` }, 'Open it') : null);
  };
  for (const el of [company, title, url]) el.addEventListener('change', look);

  function put(r) {
    const set = (el, v) => { if (v && !el.value) el.value = v; }; set(company, r.company); set(title, r.title); set(place, r.place); set(source, r.source); set(deadline, r.deadline); if (r.url) url.value = r.url;
    if (r.mode && !mode.value) mode.value = r.mode; if (r.type && !type.value) type.value = r.type; if (r.pay && !min.value && !max.value) { min.value = r.pay.min ?? ''; max.value = r.pay.max ?? ''; cur.value = r.pay.cur || ''; per.value = r.pay.per || ''; }
    if (r.wants?.length && !wants.value.trim()) wants.value = r.wants.join('\n'); set(ad, r.ad); look();
    const got = [r.title && 'the job', r.company && 'the company', r.place && 'the place', r.pay && 'the pay', r.wants?.length && plural(r.wants.length, 'thing they ask for', 'things they ask for')].filter(Boolean); if (got.length > 2 || r.wants?.length) more.open = true;
    return got;
  }
  let busy = false; const go = async () => {
    const v = paste.value.trim(); if (!v || busy) return; busy = true; read.disabled = true; const isLink = /^https?:\/\/\S+$/i.test(v); said.className = 'small muted'; said.textContent = isLink ? 'Reading the page…' : 'Reading…';
    try {
      if (isLink) { const r = await work.readLink(v); if (r.ok) { said.textContent = `Found ${put(r).join(', ')}. Check it before you save.`; paste.value = ''; } else { url.value = r.url; if (!source.value) source.value = r.source; look(); said.className = 'small'; said.textContent = `${r.why} The link is saved. Copy the advert’s text and paste it here, or type the company and the job.`; paste.value = ''; paste.focus(); } }
      else { const got = put(await work.readText(v)); said.textContent = got.length ? `Found ${got.join(', ')}. Check it before you save.` : 'Kept as the advert. Type the company and the job.'; paste.value = ''; (company.value ? title.value ? read : title : company).focus(); }
    } catch (err) { said.className = 'g-msg bad'; said.textContent = reason(err); }
    busy = false; read.disabled = false;
  };
  read.addEventListener('click', go); paste.addEventListener('paste', () => setTimeout(go, 0)); paste.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); go(); } });

  return sheet((close) => {
    const save = async (e) => {
      e.preventDefault(); if (busy) return;
      try {
        if (paste.value.trim()) await go(); // pasted and not read yet
        const cvId = cv.value === '+' ? (cvName.value.trim() ? await work.saveCv({ name: cvName.value }) : null) : cv.value || null;
        const v = { company: company.value, title: title.value, place: place.value, url: url.value.trim(), source: source.value, mode: mode.value, type: type.value, pay: { min: min.value, max: max.value, cur: cur.value, per: per.value }, cvId, deadline: deadline.value || null, wants: wants.value.split('\n'), ad: ad.value };
        if (job) { await work.edit(job.id, v); close(job.id); } else close(await work.add({ ...v, stage: stage.value, date: date.value }));
      } catch (err) { msg.textContent = reason(err); msg.hidden = false; msg.scrollIntoView({ block: 'nearest' }); }
    };
    twin.addEventListener('click', (e) => { if (e.target.closest('a')) close(); });
    return h('form', { class: 'med-form job-form', onsubmit: save }, h('h2', {}, job ? 'Change this job' : 'New job'), h('datalist', { id: list }, [...new Set([...page.sources, ...SOURCES])].map((s) => h('option', { value: s }))),
      h('div', { class: 'paste' }, paste, read), said, twin, h('div', { class: 'two' }, field('Company', company), field('Job', title)), h('div', { class: 'two' }, field('Place', place), field('Found on', source)),
      job ? null : h('div', { class: 'two stand' }, field2('Where it stands', stage), h('label', { class: 'f' }, dayName, date)), more, msg,
      h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'), h('button', { class: 'btn primary', type: 'submit' }, 'Save')));
  }, { label: job ? 'Change this job' : 'New job', cls: 'wide-sheet' });
}
