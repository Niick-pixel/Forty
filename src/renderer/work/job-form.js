// Adding a job: paste the link or the whole advert and watch it fill in, or tap and type it. The card grows beside it.
import { h, fill, plural } from '../ui/dom.js';
import { sheet, choices, segmented, iconButton, nothing } from '../ui/kit.js';
import { icon } from '../ui/icons.js';
import { calm } from '../ui/glass/quality.js';
import { field, field2, reason, undoToast } from '../ui/forms.js';
import { STAGES, MODES, TYPES, PER, SOURCES, HAVE, stageName, payText, fitOf } from '../../shared/work.js';
import { addDays } from '../../shared/recurrence.js';
import { work, ago, short, mark, fitBar } from './parts.js';

const input = (attrs) => h('input', { type: 'text', autocomplete: 'off', ...attrs });
const WORD = { yes: 'Have it', partly: 'Partly', no: 'Missing' };
/** Where the card was when you saved, so the board can let it fly from there into its column. */
export const landing = { at: null, take(jobs) { const x = this.at; const j = x && [...jobs].sort((a, b) => b.createdAt - a.createdAt)[0]; if (!j || Date.now() - j.createdAt > 5000) return null; this.at = null; return { id: j.id, rect: x.rect }; } };

/** job: change this one. text: read this straight away. Resolves with its id. */
export async function jobForm(job = null, { text = '' } = {}) {
  const page = await work.page(); const today = page.today;
  const paste = h('textarea', { rows: 1, autofocus: !job && !text, placeholder: 'Paste the link to the job, or the text of the advert', 'aria-label': 'Link or advert' });
  const said = h('p', { class: 'small muted', role: 'status' }, 'A link is read once, to fill this in for you.'); const read = h('button', { class: 'btn', type: 'button' }, 'Read it');
  const company = input({ value: job?.company || '', maxlength: 120 }); const title = input({ value: job?.title || '', maxlength: 160, autofocus: Boolean(job) }); const place = input({ value: job?.place || '', maxlength: 160, placeholder: 'City, country' });
  const url = input({ value: job?.url || '', maxlength: 2000, inputmode: 'url', placeholder: 'https://' }); const deadline = h('input', { type: 'date', value: job?.deadline || '' });
  // where you found it: the ones you use, and a field for any other
  const usual = [...new Set([...page.jobs.map((j) => j.source).filter(Boolean), ...SOURCES])].slice(0, 5); const source = input({ value: job?.source || '', maxlength: 60, placeholder: 'Where?', 'aria-label': 'Found on' });
  const from = choices({ label: 'Found on', cols: 6, clear: true, options: [...usual.map((s) => [s, s]), ['+', 'Other']], value: null, onChange: (v) => { source.value = v && v !== '+' ? v : ''; showFrom(); if (v === '+') source.focus(); card(); } }); const showFrom = () => { const own = source.value && !usual.includes(source.value); if (own) from.value = '+'; else if (source.value) from.value = source.value; source.hidden = from.value !== '+'; }; showFrom();
  const stage = choices({ label: 'Where it stands', cols: 5, options: STAGES, value: 'applied', onChange: (v) => { dayName.textContent = v === 'saved' ? 'Saved' : v === 'applied' ? 'Applied' : `${stageName(v)} since`; card(); } }); const dayName = h('span', {}, 'Applied');
  const date = h('input', { type: 'date', value: today, max: today, 'aria-label': 'Which day', hidden: true, onchange: () => card() }); const day = choices({ label: 'When', cols: 3, options: [['0', 'Today'], ['1', 'Yesterday'], ['+', 'Another day']], value: '0', onChange: (v) => { date.hidden = v !== '+'; if (v !== '+') date.value = addDays(today, -Number(v)); else date.focus(); card(); } });
  const mode = choices({ label: 'Where you work', cols: 3, clear: true, options: MODES, value: job?.mode || null, onChange: () => card() }); const type = choices({ label: 'Kind of contract', cols: 4, clear: true, options: TYPES, value: job?.type || null });
  const min = h('input', { type: 'number', min: 0, step: 'any', value: job?.pay.min ?? '', 'aria-label': 'Pay from', placeholder: 'from' }); const max = h('input', { type: 'number', min: 0, step: 'any', value: job?.pay.max ?? '', 'aria-label': 'Pay to', placeholder: 'to' });
  const lastCur = page.jobs.find((j) => j.pay.cur)?.pay.cur || ''; const cur = input({ value: job?.pay.cur ?? '', maxlength: 5, 'aria-label': 'Currency', placeholder: lastCur || '$' }); const per = choices({ label: 'Pay per', cols: 4, clear: true, options: PER, value: job?.pay.per || null, onChange: () => card() });
  // the CV: a tap on its name, or a new one
  let cvId = job?.cvId || null; const cvs = page.cvs.filter((c) => !c.off || c.id === job?.cvId).sort((a, b) => b.n - a.n).slice(0, 4); const cvName = input({ maxlength: 60, placeholder: 'What you call it, like “Support, short”', 'aria-label': 'Name of the new CV', hidden: true });
  const cv = choices({ label: 'CV you sent', cols: 5, clear: true, options: [...cvs.map((c) => [c.id, c.name]), ['+', cvs.length ? 'A new one' : 'Name your CV']], value: cvId, onChange: (v) => { cvId = v; cvName.hidden = v !== '+'; if (v === '+') cvName.focus(); } });
  const ad = h('textarea', { placeholder: 'Kept with the job, because adverts disappear', 'aria-label': 'The advert' }); ad.value = job?.ad || '';
  let wants = (job?.wants || []).map((w) => ({ text: w.text, have: w.have })); const twin = h('div', { class: 'twin', role: 'status', hidden: true }); const msg = h('p', { class: 'g-msg bad', role: 'alert', hidden: true }); const need = h('span', { class: 'small muted need', role: 'status' });

  // --- at the right: the card as it will look, and what they ask for

  const live = h('div', { class: 'form-card' }); const payNow = () => ({ min: min.value === '' ? null : Number(min.value), max: max.value === '' ? null : Number(max.value), cur: cur.value, per: per.value });
  function card() {
    const name = company.value.trim(); const chip = stage.value === 'saved' ? (deadline.value ? `Closes ${ago(deadline.value, today)}` : null) : null;
    fill(live, h('span', { class: `stage s-${job?.stage || stage.value}` }, stageName(job?.stage || stage.value)), h('article', { class: 'job-card' }, name ? mark(name) : h('span', { class: 'initial none', 'aria-hidden': 'true' }), h('div', { class: 'who' }, h('b', { class: name ? null : 'muted' }, name || 'The company'), h('span', { class: title.value.trim() ? null : 'muted' }, title.value.trim() || 'The job')), h('div', { class: 'job-line small muted' }, h('span', {}, [place.value.trim(), MODES.find(([k]) => k === mode.value)?.[1], payText(payNow())].filter(Boolean).join(' · ') || 'Place and pay'), job ? null : h('span', {}, date.value === today ? 'today' : short(date.value || today))), h('div', { class: 'job-foot' }, fitBar(fitOf(wants)), chip ? h('span', { class: 'due' }, chip) : null)));
    const miss = [!name && 'the company', !title.value.trim() && 'the job'].filter(Boolean); need.textContent = miss.length ? `Still needed: ${miss.join(' and ')}.` : 'Ready.'; need.classList.toggle('ok', !miss.length);
  }
  const rows = h('div', { class: 'form-wants', 'data-scroll': 'wants' }); const more = input({ maxlength: 2000, placeholder: 'Something they ask for', 'aria-label': 'Add something they ask for' });
  const put1 = () => { const v = more.value.split(/\n|•|;/).map((x) => x.trim()).filter(Boolean); if (!v.length) return; more.value = ''; wants = [...wants, ...v.filter((x) => !wants.some((w) => w.text.toLowerCase() === x.toLowerCase())).map((x) => ({ text: x.slice(0, 200), have: null }))]; paintWants(); rows.scrollTop = 1e6; };
  function paintWants(grow = false) {
    fill(rows, wants.length ? wants.map((w, i) => h('div', { class: `want ${w.have || ''}` }, h('span', {}, w.text), choices({ label: w.text, cols: 3, clear: true, options: HAVE.map(([v]) => [v, WORD[v]]), value: w.have, onChange: (v) => { w.have = v; rows.children[i].className = `want ${v || ''}`; card(); } }), iconButton('close', `Remove “${w.text}”`, () => { wants = wants.filter((x) => x !== w); paintWants(); }, { class: 'icon-btn mini' }))) : nothing('What the advert asks for comes here. Mark what you have and you see how well you fit.', null, 'meters'));
    if (grow && !calm.matches) [...rows.children].forEach((el, i) => el.animate([{ opacity: 0, translate: '0 8px' }, { opacity: 1, translate: '0 0' }], { duration: 260, delay: 160 + i * 70, easing: 'ease-out', fill: 'backwards' })); card();
  }
  const side = h('div', { class: 'form-side' }); const tabs = segmented({ label: 'Beside the form', options: [['wants', 'What they ask for'], ['ad', 'The advert']], value: 'wants', onChange: (v) => showSide(v) }); const showSide = (v) => { fill(side, v === 'wants' ? [rows, h('div', { class: 'quick' }, more, h('button', { class: 'btn', type: 'button', onclick: put1 }, 'Add'))] : ad); }; more.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); put1(); } }); showSide('wants'); paintWants();

  // already here? Asked again whenever the company, the job or the link changes
  let asked = 0; const look = async () => {
    const mine = ++asked; const xs = (await work.like({ company: company.value, title: title.value, url: url.value })).filter((x) => x.id !== job?.id); if (mine !== asked) return; const same = xs.find((x) => x.same); twin.hidden = !xs.length; twin.classList.toggle('same', Boolean(same)); if (!xs.length) return;
    const x = same || xs[0]; fill(twin, icon('info'), h('span', {}, same ? `You already have this one: ${x.title} at ${x.company}, ${stageName(x.stage).toLowerCase()}${x.since ? ` ${ago(x.since, today)}` : ''}.` : `You have ${plural(xs.length, 'other job')} at ${x.company}: ${xs.slice(0, 2).map((y) => `${y.title} (${stageName(y.stage).toLowerCase()})`).join(', ')}.`), same ? h('a', { class: 'btn small', href: `#/work/job/${x.id}` }, 'Open it') : null);
  };
  for (const el of [company, title, url]) el.addEventListener('change', look); for (const el of [company, title, place, min, max, cur, source, deadline]) el.addEventListener('input', card);

  let lit = 0; const glow = (el) => { if (calm.matches) return; el.animate([{ boxShadow: '0 0 0 3px color-mix(in srgb, var(--accent) 60%, transparent)' }, { boxShadow: '0 0 0 3px transparent' }], { duration: 900, delay: lit++ * 90, fill: 'backwards', easing: 'ease-out' }); };
  async function put(r) {
    lit = 0; const set = (el, v) => { if (v && !el.value) { el.value = v; glow(el); } }; set(company, r.company); set(title, r.title); set(place, r.place); if (r.source && !source.value) { source.value = r.source; showFrom(); glow(from); } set(deadline, r.deadline); if (r.url) { url.value = r.url; glow(url); }
    if (r.mode && !mode.value) { mode.value = r.mode; glow(mode); } if (r.type && !type.value) { type.value = r.type; glow(type); } if (r.pay && !min.value && !max.value) { min.value = r.pay.min ?? ''; max.value = r.pay.max ?? ''; cur.value = r.pay.cur || ''; per.value = r.pay.per || null; glow(min); glow(max); }
    if (r.wants?.length && !wants.length) { const known = await work.known(r.wants); wants = r.wants.map((t, i) => ({ text: t, have: known[i] })); paintWants(true); } set(ad, r.ad); look(); card();
    return [r.title && 'the job', r.company && 'the company', r.place && 'the place', r.pay && 'the pay', r.wants?.length && plural(r.wants.length, 'thing they ask for', 'things they ask for')].filter(Boolean);
  }
  let busy = null; const go = () => { const v = paste.value.trim(); if (!v || busy) return busy; busy = reading(v).finally(() => { busy = null; read.disabled = false; }); return busy; };
  async function reading(v) {
    read.disabled = true; const isLink = /^https?:\/\/\S+$/i.test(v); said.className = 'small muted'; said.textContent = isLink ? 'Reading the page…' : 'Reading…';
    try {
      if (isLink) { const r = await work.readLink(v); if (r.ok) { said.textContent = `Found ${(await put(r)).join(', ')}. Check it before you save.`; paste.value = ''; } else { url.value = r.url; if (!source.value) { source.value = r.source; showFrom(); } look(); said.className = 'small'; said.textContent = `${r.why} The link is saved. Copy the advert’s text and paste it here, or type the company and the job.`; paste.value = ''; paste.focus(); } }
      else { const got = await put(await work.readText(v)); said.textContent = got.length ? `Found ${got.join(', ')}. Check it before you save.` : 'Kept as the advert. Type the company and the job.'; paste.value = ''; (company.value ? title.value ? save : title : company).focus(); }
    } catch (err) { said.className = 'g-msg bad'; said.textContent = reason(err); }
  }
  read.addEventListener('click', go); paste.addEventListener('paste', () => setTimeout(go, 0)); paste.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); go(); } });
  if (text) { paste.value = text; setTimeout(go, 260); }
  const save = h('button', { class: 'btn primary big', type: 'submit' }, 'Save');

  const id = await sheet((close) => {
    const send = async (e) => {
      e.preventDefault(); if (busy) await busy; if (paste.value.trim()) await go(); // pasted and not read yet
      const miss = !company.value.trim() ? company : !title.value.trim() ? title : null; if (miss) { miss.focus(); if (!calm.matches) miss.animate([{ translate: '0' }, { translate: '-6px' }, { translate: '6px' }, { translate: '-3px' }, { translate: '0' }], { duration: 240 }); need.classList.add('bad'); return; }
      try {
        const newCv = cvId === '+' ? (cvName.value.trim() ? await work.saveCv({ name: cvName.value }) : null) : cvId; put1();
        const v = { company: company.value, title: title.value, place: place.value, url: url.value.trim(), source: source.value, mode: mode.value, type: type.value, pay: payNow(), cvId: newCv, deadline: deadline.value || null, wants: wants.map((w) => w.text), have: Object.fromEntries(wants.map((w) => [w.text, w.have])), ad: ad.value };
        const r = live.querySelector('.job-card').getBoundingClientRect();
        if (job) { await work.edit(job.id, v); close(job.id); } else { landing.at = { rect: r }; const got = await work.add({ ...v, stage: stage.value, date: date.value }); close(got); }
      } catch (err) { landing.at = null; msg.textContent = reason(err); msg.hidden = false; }
    };
    twin.addEventListener('click', (e) => { if (e.target.closest('a')) close(); });
    return h('form', { class: 'job-form', novalidate: true, onsubmit: send, onkeydown: (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); e.currentTarget.requestSubmit(); } } },
      h('header', {}, h('h2', {}, job ? 'Change this job' : 'New job'), iconButton('close', 'Close', () => close())),
      h('div', { class: 'job-form-body' },
        h('div', { class: 'form-main' }, h('div', { class: 'form-paste' }, icon('clipboard-paste'), h('div', { class: 'paste' }, paste, read), said),
          h('div', { class: 'two' }, field('Company', company), field('Job', title)), h('div', { class: 'two wide2' }, field('Place', place), field2('Found on', h('div', { class: 'or-own' }, from, source))),
          job ? null : h('div', { class: 'two wide1' }, field2('Where it stands', stage), h('div', { class: 'f' }, dayName, h('div', { class: 'or-own' }, day, date))),
          h('div', { class: 'two' }, field2('Where you work', mode), field2('Contract', type)), h('div', { class: 'two' }, field2('Pay', h('div', { class: 'pay-row' }, cur, min, max)), field2('Per', per)),
          field2('CV you sent', h('div', { class: 'or-own' }, cv, cvName)), h('div', { class: 'two wide1' }, field('Link', url), field('Closes on', deadline))),
        h('div', { class: 'form-aside' }, live, tabs, side)),
      h('footer', {}, need, h('div', { class: 'grow' }, twin, msg), h('button', { class: 'btn big', type: 'button', onclick: () => close() }, 'Cancel'), save));
  }, { label: job ? 'Change this job' : 'New job', cls: 'job-sheet' });
  if (id && !job) { if (location.hash.split('?')[0] !== '#/work/jobs') location.hash = '#/work/jobs'; undoToast([`${company.value.trim()} is on your board. `, h('a', { href: `#/work/job/${id}` }, 'Open it')], () => work.remove(id)); }
  return id;
}
