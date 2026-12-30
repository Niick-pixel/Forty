// Small things every Work page uses.
import { h, fill, toast, plural } from '../ui/dom.js';
import { sheet, choices } from '../ui/kit.js';
import { act, field, field2, undoToast, reason } from '../ui/forms.js';
import { STAGES, ENDS, REASONS, TALKS, DUE, stageName, modeName, payText, isEnd } from '../../shared/work.js';
import { daysBetween } from '../../shared/recurrence.js';

export const work = window.api.work;
export const short = (d) => new Date(`${d}T12:00`).toLocaleDateString('en', { day: 'numeric', month: 'short', ...(d.slice(0, 4) !== String(new Date().getFullYear()) && { year: 'numeric' }) });
export const ago = (d, today) => { const n = daysBetween(d, today); return n < 0 ? (n === -1 ? 'tomorrow' : `in ${-n} days`) : n === 0 ? 'today' : n === 1 ? 'yesterday' : `${n} days ago`; };
export const when = (t, today) => `${ago(t.date, today)}${t.time ? ` at ${t.time}` : ''}`;
export const whereText = (j) => [j.place, modeName(j.mode)].filter(Boolean).join(', ');
export const factsText = (j) => [whereText(j), payText(j.pay)].filter(Boolean).join(' · ');
export const stageChip = (stage) => h('span', { class: `stage s-${stage}` }, stageName(stage));
export const dueChip = (due) => (due ? h('span', { class: `due d-${due.kind}` }, due.kind === 'thanks' ? DUE.thanks[0] : `${DUE[due.kind][0]}, ${due.days} days`) : null);
export const cap = (t) => t && t[0].toUpperCase() + t.slice(1);

/** Moves a job. "Rejected" and "I withdrew" ask why, in one tap, and that can be skipped. → true when it moved */
export async function moveTo(job, stage) {
  if (stage === job.stage) return false;
  let why = '';
  if (REASONS[stage]) {
    why = await sheet((close) => [h('h2', {}, stage === 'rejected' ? `${job.company} said no` : 'Why did you withdraw?'), h('p', { class: 'muted' }, stage === 'rejected' ? 'Did they say why? Your reports show what comes back often.' : 'It helps you see what you turn down.'), choices({ label: 'Reason', cols: 2, clear: true, options: REASONS[stage].map((r) => [r, r]), onChange: (v) => close(v || '') }),
      h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close(null) }, 'Cancel'), h('button', { class: 'btn', type: 'button', autofocus: true, onclick: () => close('') }, 'Skip'))], { label: 'Reason' }) ?? null;
    if (why === null) return false;
  }
  const id = await work.move(job.id, stage, { reason: why }); if (!id) return false;
  undoToast(`${job.company}: ${stageName(stage)}.`, () => work.undoMove(id));
  if (stage === 'accepted') toast(`Congratulations. ${job.title} at ${job.company}.`, 6000);
  return true;
}

/** Every place a job can go, for the keyboard and for a tap instead of a drag. */
export async function moveSheet(job) {
  const to = await sheet((close) => [h('h2', {}, 'Where does it stand?'), h('p', { class: 'muted' }, `${job.title}, ${job.company}`), field2('Going on', choices({ label: 'Going on', cols: 5, clear: true, options: STAGES, value: job.stage, onChange: (v, x) => close(x) })), field2('Finished', choices({ label: 'Finished', cols: 4, clear: true, options: ENDS, value: job.stage, onChange: (v, x) => close(x) })),
    h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'))], { label: 'Where does it stand?', cls: 'wide-sheet' });
  if (to) await moveTo(job, to);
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
