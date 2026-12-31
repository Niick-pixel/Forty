// One job: where it stands, what they ask for, and everything you want to find back before you speak with them.
import { h, fill, plural } from '../ui/dom.js';
import { sheet, choices, segmented, iconButton, nothing, pill, ring } from '../ui/kit.js';
import { icon } from '../ui/icons.js';
import { pageHead } from '../ui/board.js';
import { STAGES, ENDS, HAVE, REASONS, typeName, stageName, payText } from '../../shared/work.js';
import { addDays, daysBetween } from '../../shared/recurrence.js';
import { work, live, act, field, field2, undoToast, moveTo, talkForm, short, ago, when, whereText, reason, mark, stepOf, moveSheet } from './parts.js';
import { jobForm } from './job-form.js';

const LOG = { followup: 'You followed up', thanks: 'You said thank you', reply: 'They wrote', note: 'Note' };

export async function renderJob(view, params) {
  const id = params.id; const page = h('div', { class: 'life work job-page fills' }); view.append(page); const today = () => d.today; let d = null;

  const edited = (m) => sheet((close) => { // the day of a step, and why
    const on = h('input', { type: 'date', value: m.date, max: today(), required: true, autofocus: true }); const why = REASONS[m.stage] ? choices({ label: 'Reason', cols: 2, clear: true, options: REASONS[m.stage].map((r) => [r, r]), value: m.reason || null }) : null;
    return h('form', { class: 'med-form', onsubmit: act(async (e) => { e.preventDefault(); await work.editMove(m.id, { date: on.value, ...(why && { reason: why.value || '' }) }); close(); }) }, h('h2', {}, stageName(m.stage)), field('On which day?', on), why ? field2('Reason', why) : null,
      h('div', { class: 'actions' }, d.path.length > 1 ? h('button', { class: 'btn danger', type: 'button', style: { marginRight: 'auto' }, onclick: act(async () => { await work.undoMove(m.id); close(); }) }, 'Take this step out') : null, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'), h('button', { class: 'btn primary', type: 'submit' }, 'Save')));
  }, { label: stageName(m.stage) });
  const logSheet = (kind) => sheet((close) => {
    const text = h('textarea', { rows: 4, autofocus: true, placeholder: { followup: 'What did you write? (optional)', reply: 'What did they say?', note: 'Anything worth keeping', thanks: 'Optional' }[kind] }); const on = h('input', { type: 'date', value: today(), max: today() });
    return h('form', { class: 'med-form', onsubmit: act(async (e) => { e.preventDefault(); await work.note(id, { kind, date: on.value, text: text.value }); close(); }) }, h('h2', {}, LOG[kind]), field('What', text), field('When', on), h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'), h('button', { class: 'btn primary', type: 'submit' }, 'Save')));
  }, { label: LOG[kind] });
  const personSheet = (p) => sheet((close) => {
    const name = h('input', { type: 'text', value: p?.name || '', maxlength: 80, required: true, autofocus: true }); const role = h('input', { type: 'text', value: p?.role || '', maxlength: 80, placeholder: 'Recruiter, team lead…' }); const contact = h('input', { type: 'text', value: p?.contact || '', maxlength: 160, placeholder: 'Email, phone or profile' });
    return h('form', { class: 'med-form', onsubmit: act(async (e) => { e.preventDefault(); await work.savePerson(id, { id: p?.id, name: name.value, role: role.value, contact: contact.value }); close(); }) }, h('h2', {}, p ? 'Change' : 'Someone there'), field('Name', name), field('What they do', role), field('How to reach them', contact),
      h('div', { class: 'actions' }, p ? h('button', { class: 'btn danger', type: 'button', style: { marginRight: 'auto' }, onclick: act(async () => { await work.removePerson(p.id); close(); undoToast('Removed.', () => work.savePerson(id, { name: p.name, role: p.role, contact: p.contact })); }) }, 'Delete') : null, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'), h('button', { class: 'btn primary', type: 'submit' }, 'Save')));
  }, { label: 'Someone there' });
  const menu = () => sheet((close) => [h('h2', {}, d.company), h('div', { class: 'menu-list' }, h('button', { type: 'button', onclick: () => { close(); act(moveSheet)(d); } }, icon('arrow'), 'Move it to…'), h('button', { type: 'button', onclick: () => { close(); act(jobForm)(d); } }, icon('pen-line'), 'Change everything'), h('button', { type: 'button', class: 'bad', onclick: act(async () => { close(); location.hash = '#/work/jobs'; await work.remove(id); undoToast(`${d.title} at ${d.company} deleted.`, () => work.restore(id)); }) }, icon('trash'), 'Delete')), h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Close'))], { label: 'More' });

  /** The way from Saved to Offer, with the days between, and how it can end. */
  function stand() {
    const done = new Map(d.path.map((m) => [m.stage, m])); const at = STAGES.findIndex(([s]) => s === d.reached); let before = null;
    const steps = STAGES.map(([s, name], i) => { const m = done.get(s); const gap = m && before ? daysBetween(before.date, m.date) : null; if (m) before = m; return h('button', { type: 'button', class: [i < at || (i === at && !d.open) ? 'past' : '', s === d.stage ? 'now' : ''].join(' ').trim() || null, 'aria-pressed': String(s === d.stage), onclick: () => act(moveTo)(d, s) }, h('b', {}, name), h('span', { class: 'small' }, m ? `${short(m.date)}${gap ? `, after ${plural(gap, 'day')}` : ''}` : '')); });
    return h('section', { class: 'lg-card job-stand' }, h('div', { class: 'steps', role: 'group', 'aria-label': 'Where it stands' }, steps), h('div', { class: 'ends' }, choices({ label: 'How it ended', cols: 4, clear: true, options: ENDS, value: d.open ? null : d.stage, onChange: act(async (_v, x) => { if (x === d.stage || !await moveTo(d, x)) paint(); }) }), d.open ? null : h('span', { class: 'small muted' }, `${short(d.since)}${d.reason ? `: ${d.reason.toLowerCase()}` : ''}`)));
  }

  function step() {
    const s = stepOf(d, today()); if (!s) return h('section', { class: 'lg-card job-step over' }, h('span', { class: 'num-ic off' }, icon(d.stage === 'accepted' ? 'trophy' : 'flag')), h('div', {}, h('h2', {}, d.stage === 'accepted' ? 'You got it' : stageName(d.stage)), h('p', {}, d.stage === 'accepted' ? `Since ${short(d.since)}.` : 'If they write after all, tap a step above and it goes on from there.')));
    return h('section', { class: `lg-card job-step ${s.wait ? 'calm' : ''}`.trim() }, h('span', { class: 'num-ic' }, icon(s.ic)), h('div', {}, h('h2', {}, s.title), h('p', {}, s.text)), s.label ? h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: s.go }, s.label), s.later ? h('button', { class: 'btn', type: 'button', onclick: s.later }, 'In a week') : null) : null);
  }

  /** The advert, with what they ask for underlined the way you answered it. */
  function advert() {
    const box = h('div', { class: 'ad-text', tabindex: 0, 'data-scroll': 'ad', role: 'region', 'aria-label': 'The advert' }); const text = d.ad; const low = text.toLowerCase(); const cuts = [];
    for (const w of d.wants) { const t = w.text.toLowerCase(); let i = low.indexOf(t); while (i >= 0 && (/[\p{L}\p{N}]/u.test(low[i - 1] || ' ') || /[\p{L}\p{N}]/u.test(low[i + t.length] || ' '))) i = low.indexOf(t, i + 1); if (i >= 0 && !cuts.some((c) => i < c.b && i + t.length > c.a)) cuts.push({ a: i, b: i + t.length, w }); }
    let at = 0; const parts = []; for (const c of cuts.sort((x, y) => x.a - y.a)) { parts.push(text.slice(at, c.a), h('mark', { class: c.w.have || 'open', 'data-want': c.w.id }, text.slice(c.a, c.b))); at = c.b; } parts.push(text.slice(at)); box.append(...parts);
    const paste = h('textarea', { placeholder: 'Paste the text of the advert', 'aria-label': 'The advert' }); const keepIt = act(async () => { const t = paste.value.trim(); if (!t) return; const r = await work.readText(t); await work.edit(id, { ad: t, ...(!d.wants.length && r.wants?.length && { wants: r.wants }) }); });
    return h('section', { class: 'lg-card job-ad' }, h('header', {}, h('h2', {}, 'The advert'), d.url ? pill('Open the link', act(() => work.openJob(id)), { ic: 'link' }) : null),
      d.ad ? [cuts.length ? h('p', { class: 'small muted ad-key' }, h('mark', { class: 'yes' }, 'you have it'), h('mark', { class: 'partly' }, 'partly'), h('mark', { class: 'no' }, 'missing')) : null, box] : [h('p', { class: 'muted' }, 'Adverts disappear. Paste the text while it’s online, and you can still read it before you speak with them.'), paste, h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: keepIt }, 'Keep it'))]);
  }

  function wants() {
    const word = { yes: 'Have it', partly: 'Partly', no: 'Missing' }; const input = h('input', { type: 'text', maxlength: 200, placeholder: 'Something they ask for', 'aria-label': 'Add something they ask for' }); const n = (h1) => d.wants.filter((w) => w.have === h1).length;
    const row = (w) => h('div', { class: `want ${w.have || ''}`, 'data-want': w.id }, h('span', {}, w.text), choices({ label: w.text, cols: 3, clear: true, options: HAVE.map(([v]) => [v, word[v]]), value: w.have, onChange: (v) => act(work.want)(w.id, v) }), iconButton('close', `Remove “${w.text}”`, act(async () => { const all = d.wants.map((x) => x.text); await work.edit(id, { wants: all.filter((t) => t !== w.text) }); undoToast('Removed.', () => work.edit(id, { wants: all })); }), { class: 'icon-btn mini' }));
    const said = d.wants.some((w) => w.have); const order = { no: 0, partly: 1, yes: 3 }; const list = [...d.wants].sort((a, b) => (order[a.have] ?? 2) - (order[b.have] ?? 2)); // what's missing first
    return h('section', { class: 'lg-card job-wants' }, h('header', {}, h('h2', {}, 'What they ask for'), said ? h('div', { class: 'match-ring' }, h('span', { class: 'label' }, `${n('yes')} of ${d.wants.length} you have${n('no') ? `, ${n('no')} missing` : ''}`), ring((n('yes') + n('partly') / 2) / d.wants.length, 'How well you fit')) : null), d.wants.length ? h('div', { class: 'items', 'data-scroll': 'wants' }, list.map(row)) : nothing(d.ad ? 'Forty found no list in the advert. Add what matters, then mark what you have.' : 'Add what the advert asks for, then mark what you have. Your reports show what comes back often.', null, 'list'),
      h('form', { class: 'quick', onsubmit: act(async (e) => { e.preventDefault(); const t = input.value.trim(); if (!t) return; input.value = ''; await work.edit(id, { wants: [...d.wants.map((w) => w.text), t] }); page.querySelector('.job-wants .quick input')?.focus(); }) }, input, h('button', { class: 'btn', type: 'submit' }, 'Add')));
  }

  function facts() {
    const row = (name, v) => (v ? h('button', { type: 'button', class: 'fact', title: 'Change', onclick: () => jobForm(d) }, h('span', { class: 'small muted' }, name), h('span', {}, v)) : null); const n = d.appliedOn ? daysBetween(d.appliedOn, d.answeredOn || today()) : 0;
    const waited = !d.appliedOn ? null : d.answeredOn ? `After ${plural(n, 'day')}` : d.open && n >= 3 ? `None for ${plural(n, 'day')}` : null;
    return h('section', { class: 'lg-card job-facts', 'data-scroll': 'facts' }, h('header', {}, h('h2', {}, 'The job')), h('div', { class: 'fact-list' }, row('Pay', payText(d.pay)), row('Where', whereText(d)), row('Contract', typeName(d.type)), row('Found on', d.source), row('CV', d.cv), row('Closes', ['saved', 'offer'].includes(d.stage) && d.deadline ? `${short(d.deadline)}, ${ago(d.deadline, today())}` : null), row('Applied', d.appliedOn ? `${short(d.appliedOn)}, ${ago(d.appliedOn, today())}` : null), row('Answer', waited)),
      d.also.length ? h('p', { class: 'small muted' }, 'Also there: ', d.also.slice(0, 3).map((x, i) => [i ? ', ' : '', h('a', { href: `#/work/job/${x.id}` }, x.title), ` (${stageName(x.stage).toLowerCase()})`])) : null);
  }

  let tab = 'people'; // people or notes, in one card
  function extra() {
    const notes = h('textarea', { 'aria-label': 'Notes', placeholder: 'What you want to remember', onchange: act((e) => work.edit(id, { notes: e.target.value })) }); notes.value = d.notes; notes.defaultValue = d.notes; const box = h('div', { class: 'extra-in' });
    const draw = () => fill(box, tab === 'notes' ? notes : [d.people.length ? h('div', { class: 'people', 'data-scroll': 'people' }, d.people.map((p) => h('button', { type: 'button', class: 'person', title: 'Change', onclick: () => personSheet(p) }, mark(p.name, 'round'), h('span', {}, h('b', {}, p.name), h('span', { class: 'small muted' }, [p.role, p.contact].filter(Boolean).join(' · ')))))) : h('p', { class: 'muted' }, 'Who you write to, or who interviews you.'), h('button', { class: 'btn small', type: 'button', onclick: () => personSheet() }, icon('plus'), 'Add someone')]); draw();
    return h('section', { class: 'lg-card job-extra' }, segmented({ label: 'People or notes', options: [['people', `People${d.people.length ? ` ${d.people.length}` : ''}`], ['notes', d.notes.trim() ? 'Notes •' : 'Notes']], value: tab, onChange: (v) => { tab = v; draw(); } }), box);
  }

  function story() {
    const met = (m) => ['screening', 'interview'].includes(m.stage) && d.talks.some((t) => t.date === m.date); // the talk itself says it
    const all = [...d.path.filter((m) => !met(m)).map((m) => ({ on: m.date, at: 1, name: stageName(m.stage), text: m.reason, cls: `s-${m.stage}`, go: () => edited(m) })), ...d.talks.map((t) => ({ on: t.date, at: 2, name: t.name, text: [t.time, t.who, t.date < today() && t.how ? ['', 'went badly', 'went all right', 'went well'][t.how] : ''].filter(Boolean).join(', '), cls: 'talk', go: () => { location.hash = `#/work/interviews?id=${t.id}`; } })), ...d.log.map((l) => ({ on: l.date, at: 3, name: LOG[l.kind], text: l.text, cls: 'log', del: l }))].sort((a, b) => b.on.localeCompare(a.on) || b.at - a.at);
    return h('section', { class: 'lg-card job-story' }, h('header', {}, h('h2', {}, 'What happened')), h('div', { class: 'row adds' }, pill('Interview', () => talkForm(id), { ic: 'plus' }), pill('I followed up', () => logSheet('followup')), pill('They wrote', () => logSheet('reply')), pill('Note', () => logSheet('note'))),
      h('ol', { class: 'story', 'data-scroll': 'story' }, all.map((x) => h('li', { class: `${x.cls} ${x.on > today() ? 'ahead' : ''}`.trim() }, h('span', { class: 'small muted' }, short(x.on)), h(x.go ? 'button' : 'div', x.go ? { type: 'button', class: 'what', title: x.cls === 'talk' ? 'Open the interview' : 'Change the day', onclick: x.go } : { class: 'what' }, h('b', {}, x.name), x.text ? h('span', { class: 'small' }, x.text) : null), x.del ? iconButton('close', `Remove “${x.name}” of ${short(x.on)}`, act(async () => { await work.removeNote(x.del.id); undoToast('Removed.', () => work.note(id, x.del)); }), { class: 'icon-btn mini' }) : null))));
  }

  // in a low window the three cards at the right share one, with tabs
  const low = matchMedia('(max-height: 860px)'); let side = 'facts'; const right = () => {
    if (!low.matches) return h('div', { class: 'job-three' }, facts(), story(), extra());
    const box = h('div', { class: 'job-three tabbed' }); const draw = () => { tab = side === 'notes' ? 'notes' : 'people'; fill(box, segmented({ label: 'About this job', options: [['facts', 'Facts'], ['story', 'Story'], ['people', 'People'], ['notes', 'Notes']], value: side, onChange: (v) => { side = v; draw(); } }), { facts, story }[side]?.() || extra()); }; draw(); return box;
  };
  function paint() {
    const next = d.talks.find((t) => t.date >= today()); const star = iconButton('star', d.star ? 'You want this one. Press to take the star off' : 'I want this one', act(() => work.edit(id, { star: !d.star })), { class: `icon-btn star-btn ${d.star ? 'on' : ''}`.trim(), 'aria-pressed': String(d.star) });
    fill(page, h('a', { class: 'back small', href: '#/work/jobs' }, '← Applications'), h('div', { class: 'job-head' }, mark(d.company, 'huge'), pageHead(d.company, [d.title, next && `${next.name.toLowerCase()} ${when(next, today())}`].filter(Boolean).join(' · '), star, pill('Change', () => jobForm(d), { ic: 'pen-line' }), iconButton('more', 'More', menu))),
      h('div', { class: 'job-grid' }, stand(), h('div', { class: 'job-one' }, step(), wants()), advert(), right()));
  }
  const hover = (e) => { const x = e.target.closest?.('[data-want]'); for (const y of page.querySelectorAll('.lit')) if (y.dataset.want !== x?.dataset.want) y.classList.remove('lit'); if (x) for (const y of page.querySelectorAll(`[data-want="${x.dataset.want}"]`)) y.classList.add('lit'); }; page.addEventListener('pointerover', hover);
  try { return await live(page, () => work.job(id), (x) => { d = x; paint(); }); } catch (err) { fill(page, h('section', { class: 'lg-card' }, nothing(reason(err), h('a', { class: 'btn', href: '#/work/jobs' }, 'All applications')))); return () => {}; }
}
