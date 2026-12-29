// The focus room: it fills the window, everything else goes quiet, and the glass is the timer. It fills while
// you work and is full when the time is up. In a break it empties again and the next task is ready.
import { h, fill } from '../ui/dom.js';
import { choices, pill, slider } from '../ui/kit.js';
import { icon } from '../ui/icons.js';
import { waterGlass } from '../ui/water.js';
import { AMBIENT, ambient, chosen, playing, hush } from '../ui/ambient.js';
import { act, howLong } from './forms.js';
import { stepList, moreOf } from './todo-more.js';
import { finishSession, passed, mmss, tasksOf } from './focus.js';

const life = window.api.life;

/** s: the session. d: life.today(), for the steps and what's next. leave(): back to the page, the session goes on. */
export function focusRoom(s, d, leave) {
  const plan = s.plannedMin * 60000; const share = Math.min(1, passed(s) / plan); const glass = waterGlass({ level: s.rest ? 1 - share : share, label: s.rest ? 'The break' : 'How much of the time has passed' }); const time = h('div', { class: 'figure focus-time' }); const line = h('div', { class: 'room-line', role: 'status' });
  const level = () => { const x = Math.min(1, passed(s) / plan); return s.rest ? 1 - x : x; }; let shown = level();
  const tick = () => {
    const ms = passed(s); const left = plan - ms; time.textContent = mmss(Math.abs(left)); const l = level(); if (Math.abs(l - shown) >= 0.01 || (l === 1 && shown !== 1)) { shown = l; glass.set(l, 0, { still: true }); }
    const say = !s.runningSince ? 'paused' : s.rest ? (left >= 0 ? `break, then round ${s.round + 1} of ${s.rounds}` : `round ${s.round + 1} is ready`) : left >= 0 ? `left of ${howLong(s.plannedMin)}${s.round ? `, round ${s.round} of ${s.rounds}` : ''}` : 'over, take the time you need'; if (line.textContent !== say) line.textContent = say;
  };
  tick(); const timer = setInterval(tick, 500);

  // a thought: one line, kept in Someday, and back to work
  const thought = h('input', { type: 'text', maxlength: 500, placeholder: 'A thought came up', 'aria-label': 'A thought came up', autocomplete: 'off' }); const kept = h('span', { class: 'small', role: 'status' }); let fade = 0;
  const catchIt = act(async (e) => { e.preventDefault(); const t = thought.value.trim(); if (!t) return; await life.addItem(t); thought.value = ''; kept.textContent = 'Kept in Someday. Back to it.'; clearTimeout(fade); fade = setTimeout(() => { kept.textContent = ''; }, 3500); });

  const c = chosen(); let kind = c.kind; let volume = c.volume;
  const loud = slider({ label: 'Volume of the sound', min: 0, max: 100, step: 5, value: Math.round(volume * 100), onInput: (v) => { volume = v / 100; ambient(kind, volume); } }); const loudRow = h('label', { class: 'row room-loud', hidden: kind === 'none' }, icon('bell'), loud);
  const sound = choices({ label: 'Sound', options: AMBIENT, value: kind, cols: 5, onChange: (v) => { kind = v; loudRow.hidden = v === 'none'; ambient(v, volume); } });
  if (!s.runningSince) hush(); else if (kind !== 'none' && playing() !== kind) ambient(kind, volume, { save: false });

  const m = !s.rest && s.kind && ['plan', 'list'].includes(s.kind) ? moreOf(d, s.kind === 'list' ? 'item' : 'plan', s.refId) : null;
  const next = s.rest ? tasksOf(d).filter((t) => !(t.kind === s.kind && t.refId === s.refId)).slice(0, 5) : [];
  const dots = s.round ? h('div', { class: 'room-rounds', role: 'img', 'aria-label': `Round ${s.round} of ${s.rounds}` }, Array.from({ length: s.rounds }, (_, i) => h('i', { class: i + 1 < s.round || (s.rest && i + 1 === s.round) ? 'done' : i + 1 === s.round ? 'now' : '' }))) : null;
  const go = s.rest
    ? [h('button', { class: 'btn primary', type: 'button', onclick: act(() => life.nextRound()) }, icon('play'), `Start round ${s.round + 1}`), pill('+5 min', act(() => life.extendFocus(5))), pill('That’s enough', () => finishSession(false), { cls: 'ghost' })]
    : [h('button', { class: 'btn primary', type: 'button', onclick: () => finishSession(true) }, s.kind && s.kind !== 'project' ? 'Done, tick it' : 'Done'), h('button', { class: 'btn', type: 'button', onclick: act(() => (s.runningSince ? life.pauseFocus() : life.resumeFocus())) }, s.runningSince ? 'Pause' : 'Go on'), s.round ? pill('Break now', act(() => life.nextRound())) : null, pill('+5 min', act(() => life.extendFocus(5))), pill('Stop here', () => finishSession(false), { cls: 'ghost' })];
  const el = h('section', { class: `focus-room ${s.rest ? 'rest' : ''}`, 'aria-label': 'Focus room' }, h('button', { class: 'btn small room-out', type: 'button', title: 'Esc', onclick: leave }, 'Leave the room'),
    h('div', { class: 'focus-now room-now' }, h('div', { class: 'room-glass' }, glass.el, h('div', { class: 'room-time' }, time)), h('div', { class: 'focus-side' }, dots, h('b', { class: 'focus-title' }, s.rest ? 'Take a break' : s.title), line, h('div', { class: 'row' }, go),
      m?.steps.length ? h('div', { class: 'room-steps' }, stepList({ kind: s.kind === 'list' ? 'item' : 'plan', id: s.refId }, m.steps, { day: s.kind === 'plan' ? s.refDate : null })) : null,
      s.rest ? h('div', { class: 'room-next' }, h('span', { class: 'small muted' }, 'Next round'), h('div', { class: 'items' }, h('button', { class: 'task-pick', type: 'button', 'aria-pressed': 'true' }, h('span', { class: 'grow' }, s.title), h('span', { class: 'label' }, 'go on with it')), next.map((t) => h('button', { class: 'task-pick', type: 'button', 'aria-pressed': 'false', onclick: act(() => life.switchFocus({ title: t.title, kind: t.kind, refId: t.refId, refDate: t.refDate })) }, h('span', { class: 'grow' }, t.title), h('span', { class: 'label' }, t.from))))) : null)),
    h('div', { class: 'room-foot' }, h('form', { class: 'room-thought', onsubmit: catchIt }, thought, kept), h('div', { class: 'room-sound' }, sound, loudRow)));
  const keys = (e) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) { e.preventDefault(); if (document.activeElement === thought && thought.value) { thought.value = ''; return; } leave(); } }; document.addEventListener('keydown', keys); document.documentElement.classList.add('in-room');
  return { el, thought, stop() { clearInterval(timer); clearTimeout(fade); glass.stop(); document.removeEventListener('keydown', keys); document.documentElement.classList.remove('in-room'); } };
}
