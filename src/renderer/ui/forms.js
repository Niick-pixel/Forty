// What every form needs, in all spaces.
import { h, toast } from './dom.js';

export const reason = (err) => String(err?.message || err).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
export const act = (fn) => async (...a) => { try { return await fn(...a); } catch (err) { toast(reason(err), 6000); return undefined; } };
export const field = (label, control, hint) => h('label', { class: 'f' }, h('span', {}, label), control, hint ? h('small', { class: 'muted' }, hint) : null);
/** The same, around several buttons. */
export const field2 = (label, control) => h('div', { class: 'f' }, h('span', {}, label), control);
export const nice = (date) => new Date(`${date}T12:00`).toLocaleDateString('en', { weekday: 'short', day: 'numeric', month: 'short' });
export const undoToast = (text, undo) => toast([text, ' ', h('button', { class: 'btn small', type: 'button', style: { marginLeft: '10px' }, onclick: (e) => { e.currentTarget.closest('.toast').remove(); act(undo)(); } }, 'Undo')], 7000);
