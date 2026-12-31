// Small things every Work page uses.
import { h, fill, toast, plural } from '../ui/dom.js';
import { sheet, choices } from '../ui/kit.js';
import { icon } from '../ui/icons.js';
import { act, field, field2, undoToast, reason } from '../ui/forms.js';
import { STAGES, ENDS, REASONS, TALKS, stageName, modeName, payText, isEnd } from '../../shared/work.js';
import { addDays, daysBetween } from '../../shared/recurrence.js';

export const work = window.api.work;
export const short = (d) => (d ? new Date(`${d}T12:00`).toLocaleDateString('en', { day: 'numeric', month: 'short', ...(d.slice(0, 4) !== String(new Date().getFullYear()) && { year: 'numeric' }) }) : '');
export const ago = (d, today) => { const n = daysBetween(d, today); return n < 0 ? (n === -1 ? 'tomorrow' : `in ${-n} days`) : n === 0 ? 'today' : n === 1 ? 'yesterday' : `${n} days ago`; };
export const when = (t, today) => `${ago(t.date, today)}${t.time ? ` at ${t.time}` : ''}`;
export const whereText = (j) => [j.place, modeName(j.mode)].filter(Boolean).join(', ');
export const factsText = (j) => [whereText(j), payText(j.pay)].filter(Boolean).join(' · ');
export const stageChip = (stage) => h('span', { class: `stage s-${stage}` }, stageName(stage));
/** A letter on a colour of its own, always the same for a company. Nothing is fetched for it. */
const hue = (t) => { let n = 7; for (const c of t.toLowerCase()) n = (n * 31 + c.codePointAt(0)) % 3600; return n % 360; };
export const mark = (name, cls = '') => h('span', { class: `initial ${cls}`.trim(), 'aria-hidden': 'true', style: { '--hue': hue(name) } }, (name.match(/[\p{L}\p{N}]/u)?.[0] || '?').toUpperCase());
export const fitBar = (fit) => (fit ? h('span', { class: 'match', title: `You have ${fit.yes} of the ${fit.n} things they ask for${fit.partly ? `, and ${fit.partly} partly` : ''}` }, h('i', { 'aria-hidden': 'true' }, h('b', { style: { width: `${Math.round(fit.share * 100)}%` } })), h('span', {}, `${fit.yes} of ${fit.n}`)) : null);

/** The next step of a job, in words, with the button for it. → { ic, title, text, label, go, later } or null when it's over */
export function stepOf(j, today) {
  const s = j.step; if (!s) return null; const noted = (kind, text) => act(async () => { const n = await work.note(j.id, { kind }); undoToast(text, () => work.removeNote(n)); });
  const later = act(async () => { await work.edit(j.id, { quietUntil: addDays(today, 7) }); undoToast('Asks again in a week.', () => work.edit(j.id, { quietUntil: j.quietUntil || null })); }); const days = plural(s.days ?? 0, 'day'); const day = s.on ? ago(s.on, today) : '';
  return {
    offer: { ic: 'sparkles', title: 'An offer', text: s.on ? `They want an answer by ${short(s.on)}, ${ago(s.on, today)}.` : 'Yours if you want it.', label: 'I accept', go: act(() => moveTo(j, 'accepted')) },
    talk: { ic: 'interviews', title: `${cap(day)}: interview`, text: s.left ? `${plural(s.left, 'thing')} left to prepare.` : 'Everything on your list is prepared.', label: 'Prepare', go: () => { location.hash = `#/work/interviews?id=${s.id}`; } },
    thanks: { ic: 'heart', title: 'Say thank you', text: `You spoke with them ${day}. A short thank you keeps you in mind.`, label: 'I thanked them', go: noted('thanks', 'Noted.'), later },
    followup: { ic: 'send', title: 'Follow up', text: `No word for ${days}. A friendly question is normal now.`, label: 'I followed up', go: noted('followup', 'Noted. Forty asks again if they stay silent.'), later },
    silent: { ic: 'moon', title: 'Still nothing', text: `No word for ${days}. Most answers come sooner than this.`, label: 'No answer', go: act(() => moveTo(j, 'silent')), later },
    closing: { ic: 'clock', title: s.days ? `Closes in ${days}` : 'Closes today', text: `The last day is ${short(s.on)}.`, label: 'I applied', go: act(() => moveTo(j, 'applied')) },
    apply: { ic: 'pen-line', title: s.over ? 'It closed' : 'Not sent yet', text: s.over ? 'The last day to apply has passed.' : s.on ? `Open until ${short(s.on)}.` : 'Mark what you have, choose a CV, and send it.', label: s.over ? 'Let it go' : 'I applied', go: act(() => moveTo(j, s.over ? 'withdrew' : 'applied')) },
    wait: { ic: 'clock', title: 'Waiting for them', text: `${s.days ? `${cap(stageName(j.stage).toLowerCase())} since ${days}.` : `${stageName(j.stage)} today.`}${s.on ? ` If nobody writes, Forty asks you on ${short(s.on)}.` : ''}`, wait: true },
  }[s.kind];
}
const CHIP = { thanks: 'Say thank you', followup: 'Follow up', silent: 'Still nothing' };
/** On a card: the one thing worth a word. What you can do about it is a button. */
export function stepChip(j, today) {
  const s = j.step; if (!s) return null;
  if (s.kind === 'talk') return h('span', { class: 'due d-next' }, `${j.next.name} ${when(j.next, today)}`);
  if (CHIP[s.kind]) { const x = stepOf(j, today); const say = `${CHIP[s.kind]}${s.kind === 'thanks' ? '' : `, ${plural(s.days, 'day')}`}`; return h('button', { type: 'button', class: `due d-${s.kind}`, title: `${x.text} Press when it’s done.`, 'aria-label': `${say}: ${j.company}. ${x.label}`, onclick: x.go }, say, icon('check')); }
  if (s.kind === 'closing' || (s.kind === 'apply' && (s.on || s.over))) return h('span', { class: `due ${s.over ? '' : 'd-followup'}` }, s.over ? 'Closed' : `Closes ${ago(s.on, today)}`);
  return null;
}
export const cap = (t) => t && t[0].toUpperCase() + t.slice(1);

const whyBox = (stage, onChange, value = null) => choices({ label: 'Reason', cols: 4, clear: true, value, options: REASONS[stage].map((r) => [r, r]), onChange });

/** Moves a job. "Rejected" and "I withdrew" ask why, in one tap, and that can be skipped. → true when it moved */
export async function moveTo(job, stage, why = null) {
  if (stage === job.stage) return false;
  if (REASONS[stage] && why === null) {
    why = await sheet((close) => [h('h2', {}, stage === 'rejected' ? `${job.company} said no` : 'Why did you withdraw?'), h('p', { class: 'muted' }, stage === 'rejected' ? 'Did they say why? Your reports show what comes back often.' : 'It helps you see what you turn down.'), whyBox(stage, (v) => close(v || '')),
      h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close(null) }, 'Cancel'), h('button', { class: 'btn', type: 'button', autofocus: true, onclick: () => close('') }, 'Skip'))], { label: 'Reason', cls: 'wide-sheet' }) ?? null;
    if (why === null) return false;
  }
  const id = await work.move(job.id, stage, { reason: why || '' }); if (!id) return false;
  undoToast(`${job.company}: ${stageName(stage)}.`, () => work.undoMove(id));
  if (stage === 'accepted') toast(`Congratulations. ${job.title} at ${job.company}.`, 6000);
  return true;
}

/** Every place a job can go, for the keyboard and for a tap instead of a drag. The reasons open in the same window. */
export async function moveSheet(job) {
  const to = await sheet((close) => {
    let stage = null; let why = ''; const box = h('div', { class: 'why' }); const save = h('button', { class: 'btn primary', type: 'button', hidden: true, onclick: () => close([stage, why]) }, 'Move it');
    const pick = (x) => { if (x === job.stage) return; if (!REASONS[x]) { close([x, '']); return; } stage = x; why = ''; for (const c of [on, off]) if (c.value !== x) c.value = null; fill(box, field2(x === 'rejected' ? 'Did they say why?' : 'Why?', whyBox(x, (v) => { why = v || ''; }))); box.classList.add('on'); save.hidden = false; };
    const on = choices({ label: 'Going on', cols: 5, clear: true, options: STAGES, value: job.stage, onChange: (v, x) => pick(x) }); const off = choices({ label: 'Finished', cols: 4, clear: true, options: ENDS, value: job.stage, onChange: (v, x) => pick(x) });
    return [h('div', { class: 'move-who' }, mark(job.company), h('div', {}, h('h2', {}, job.company), h('p', { class: 'muted' }, job.title))), field2('Going on', on), field2('Finished', off), box, h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'), save)];
  }, { label: 'Where does it stand?', cls: 'wide-sheet' });
  if (to) await moveTo(job, ...to);
}

/** Adds an interview or changes one. jobs: to choose from when it isn't known yet. */
export function talkForm(jobId, t = null, jobs = null) {
  const today = new Date(); const day = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const pick = jobs ? h('select', { required: true, autofocus: true }, h('option', { value: '' }, 'Choose…'), jobs.map((j) => h('option', { value: j.id }, `${j.company}: ${j.title}`))) : null;
  const kind = choices({ label: 'What kind', cols: 4, options: TALKS, value: t?.kind || 'video' });
  const date = h('input', { type: 'date', value: t?.date || day, required: true }); const time = h('input', { type: 'time', value: t?.time || '' }); const minutes = h('input', { type: 'number', min: 5, max: 600, step: 5, value: t?.minutes || '', placeholder: '45' });
  const who = h('input', { type: 'text', value: t?.who || '', maxlength: 120, placeholder: 'Their name and what they do' }); const place = h('input', { type: 'text', value: t?.place || '', maxlength: 500, placeholder: 'A meeting link, a phone number or an address' }); const msg = h('p', { class: 'g-msg bad', role: 'alert', hidden: true });
  return sheet((close) => h('form', { class: 'med-form', onsubmit: async (e) => {
    e.preventDefault(); const v = { ...(t || {}), kind: kind.value, date: date.value, time: time.value, minutes: minutes.value || null, who: who.value, place: place.value };
    try { const r = await work.saveTalk(t?.jobId || jobId || pick.value, v); if (r.moved) undoToast(`Moved to ${r.moved.name}.`, () => work.undoMove(r.moved.id)); close(r.id); } catch (err) { msg.textContent = reason(err); msg.hidden = false; }
  } }, h('h2', {}, t ? 'Change this interview' : 'New interview'), pick ? field('Which job?', pick) : null, field2('What kind', kind), h('div', { class: 'two three' }, field('Day', date), field('Time', time), field('Minutes', minutes)), field('With whom', who), field('Where', place), msg,
  h('div', { class: 'actions' }, t ? h('button', { class: 'btn danger', type: 'button', style: { marginRight: 'auto' }, onclick: act(async () => { const was = await work.removeTalk(t.id); close(); if (was) undoToast('Interview deleted.', () => work.restoreTalk(was)); }) }, 'Delete') : null, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'), h('button', { class: 'btn primary', type: 'submit' }, 'Save'))), { label: 'Interview' });
}

/** Draws now and after every change, but never over something you're typing. draw() gets fresh data; load() fetches it. */
export async function live(page, load, draw) {
  let gone = false; let sig = ''; let waiting = false;
  const go = async () => {
    const d = await load(); if (gone) return; const now = JSON.stringify(d); if (now === sig) return;
    const a = document.activeElement; if (page.contains(a) && a.matches('input[type="text"], textarea') && a.value !== a.defaultValue) { waiting = true; return; }
    const name = page.contains(a) ? a.getAttribute('aria-label') : null; const down = [...page.querySelectorAll('[data-scroll]')].map((x) => [x.dataset.scroll, x.scrollTop]);
    sig = now; waiting = false; draw(d);
    for (const [k, y] of down) { const x = page.querySelector(`[data-scroll="${k}"]`); if (x) x.scrollTop = y; }
    if (name && !page.contains(document.activeElement)) [...page.querySelectorAll('[aria-label]')].find((x) => x.getAttribute('aria-label') === name)?.focus({ preventScroll: true });
  };
  page.addEventListener('focusout', () => { if (waiting) setTimeout(() => go().catch(() => {}), 50); });
  await go(); const off = window.api.onWorkChanged(() => go().catch(() => {}));
  return () => { gone = true; off(); };
}
export { act, field, field2, undoToast, reason, h, fill, toast, plural, isEnd };
