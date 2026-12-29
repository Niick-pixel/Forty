// Today can have several arrangements. The first one is yours as it always was (the setting `today`) and is
// used on every day no other one asks for; the others have weekdays, or are for days off.
const { cleanBoard } = require('../../shared/look.js');
const { weekday } = require('../../shared/recurrence.js');

const MAX = 6;
const name = (v) => { const s = String(v ?? '').trim().slice(0, 24); if (!s) throw new Error('Give it a name.'); return s; };
const days = (v) => [...new Set((Array.isArray(v) ? v : []).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort((a, b) => a - b);
// what's left on a calm day: how you are, a few lines, and the medicine, which is always there
const CALM = [['hero', 6, 4], ['meds', 8, 4], ['sleep', 6, 4], ['water', 5, 10], ['checkin', 8, 5], ['line', 7, 5], ['reading', 8, 5], ['year', 7, 5]].map(([id, w, h]) => ({ id, w, h }));

class Boards {
  constructor(life) { this.life = life; }

  #get() { const s = this.life.getSetting('todayBoards', null) || {}; return { base: 'Every day', list: [], pick: null, ...s }; }

  #set(s) { this.life.setSetting('todayBoards', s); }

  /** Which one is on that day: what you chose for it, else a day off's, else the weekday's, else the first. null is the first. */
  active(day, off) {
    const s = this.#get(); if (s.pick?.date === day) return s.list.find((b) => b.id === s.pick.id) || null;
    return (off && s.list.find((b) => b.off)) || s.list.find((b) => b.days.includes(weekday(day))) || null;
  }

  /** For the page: every arrangement by name, and which one this is. */
  info(day, off) { const s = this.#get(); const a = this.active(day, off); return { on: a?.id || '', picked: s.pick?.date === day, list: [{ id: '', name: s.base, days: [], off: false }, ...s.list.map(({ cards, ...b }) => b)] }; }

  /** kind: 'copy' of the one that's on now (cards), or 'calm'. */
  add(x, cards) {
    const s = this.#get(); if (s.list.length >= MAX) throw new Error('Six more arrangements is the limit.');
    const id = `b${Math.max(0, ...s.list.map((b) => Number(b.id.slice(1)) || 0)) + 1}`; const b = { id, name: name(x.name), days: days(x.days), off: x.off === true, cards: x.kind === 'calm' ? CALM : cleanBoard(cards) || CALM };
    this.#set({ ...s, list: [...this.#alone(s.list, b), b] }); return id;
  }

  /** A weekday belongs to one arrangement only, and so do days off. */
  #alone(list, b) { return list.filter((x) => x.id !== b.id).map((x) => ({ ...x, days: x.days.filter((d) => !b.days.includes(d)), off: x.off && !b.off })); }

  edit(id, x) {
    const s = this.#get(); if (!id) { this.#set({ ...s, base: name(x.name) }); return; }
    const i = s.list.findIndex((b) => b.id === id); if (i < 0) throw new Error('That arrangement isn’t here any more.');
    const b = { ...s.list[i], ...('name' in x && { name: name(x.name) }), ...('days' in x && { days: days(x.days) }), ...('off' in x && { off: x.off === true }) };
    const list = this.#alone(s.list, b); list.splice(i, 0, b); this.#set({ ...s, list });
  }

  /** Returns it, so it can be put back. */
  remove(id) { const s = this.#get(); const i = s.list.findIndex((b) => b.id === id); if (i < 0) return null; const b = s.list[i]; this.#set({ ...s, list: s.list.filter((x) => x.id !== id), pick: s.pick?.id === id ? null : s.pick }); return { ...b, i }; }

  restore(b) { const cards = cleanBoard(b?.cards); if (!cards || !/^b\d{1,4}$/.test(b.id || '')) throw new Error('That can’t be put back.'); const s = this.#get(); if (s.list.some((x) => x.id === b.id)) return; const x = { id: b.id, name: name(b.name), days: days(b.days), off: b.off === true, cards }; const list = this.#alone(s.list, x); list.splice(Math.max(0, Math.min(list.length, Number(b.i) || 0)), 0, x); this.#set({ ...s, list }); }

  /** Use this one today. The same one that would be on anyway takes the choice back. */
  pick(id, day, off) { const s = this.#get(); if (id && !s.list.some((b) => b.id === id)) throw new Error('That arrangement isn’t here any more.'); this.#set({ ...s, pick: null }); if ((this.active(day, off)?.id || '') !== id) this.#set({ ...s, pick: { date: day, id } }); }

  /** The cards of an arrangement; keep() saves them. */
  keep(id, cards) { const s = this.#get(); this.#set({ ...s, list: s.list.map((b) => (b.id === id ? { ...b, cards } : b)) }); }
}

module.exports = { Boards, CALM };
