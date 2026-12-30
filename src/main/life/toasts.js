// A reminder as a Windows notification with buttons. The notification's own id says which reminder it
// is, so an answer still finds it after a restart, or from the notification centre hours later.
// Windows allows 64 characters for it, and a reminder's key can be longer, so the id holds its kind and a
// short hash of the key ("nag.plan.3f…"). Never a title.
const { createHash } = require('node:crypto');
const { nagButtons } = require('../../shared/nag-words.js');

const toId = (what, key) => (what === 'nag' ? `nag.${key.split(/[:|]/)[0]}.${createHash('sha256').update(key).digest('hex').slice(0, 32)}` : `${what}.${key}`);
const doseId = (key) => `dose.${createHash('sha256').update(key).digest('hex').slice(0, 32)}`;
/** Windows hands back "type=action&action=1&tag=<id>". */
function readPress(args) {
  const p = Object.fromEntries(String(args || '').split('&').map((x) => { const i = x.indexOf('='); return i < 0 ? [x, ''] : [x.slice(0, i), x.slice(i + 1)]; }));
  const at = Number(p.action); const [, what, rest] = /^(nag|undo|say|dose|back)\.([\w.-]+)$/.exec(p.tag || '') || [];
  return p.type === 'action' && what && /^\d+$/.test(p.action || '') ? { id: p.tag, what, rest, at } : null;
}

class Toasts {
  /** keys(): the reminders there are now; answer(key, what) → { say, undo, go, gone }; takeBack(n); doses(): keys whose bell rang; take(key), untake(event); open(hash); direct: Windows tells us about every press itself. */
  constructor({ make, keys, answer, takeBack, doses = () => [], take, untake, open, direct = false, now = Date.now }) { Object.assign(this, { make, keys, answer, takeBack, doses, take, untake, open, direct, now }); this.live = new Map(); this.last = {}; }

  #show(id, opts, buttons, onClick) {
    let n;
    try { n = this.make({ id, silent: true, ...opts, actions: buttons.map((text) => ({ type: 'button', text })) }); } catch (err) { // better without buttons than not at all
      console.error('reminder without buttons:', err.message); n = this.make({ silent: true, title: opts.title, body: opts.body });
    }
    if (!n) return;
    this.live.set(id, n); // kept: without it Windows forgets what a click means
    n.on('click', onClick);
    if (!this.direct) n.on('action', (e, i) => this.press(`type=action&action=${Number.isInteger(e?.actionIndex) ? e.actionIndex : i}&tag=${id}`));
    n.show();
  }

  /** A nagging one stays on screen until you answer it; the others leave by themselves. */
  remind(it) { this.#show(toId('nag', it.key), { title: it.title, body: it.body, timeoutType: it.level === 'nag' ? 'never' : 'default' }, nagButtons(it.done[0]).map(([, text]) => text), () => this.open(it.open || '#/life/today')); }

  /** Takes away what no longer waits for an answer, also from the notification centre. */
  keep(keys) {
    const ids = new Set(keys.map((k) => toId('nag', k)));
    for (const [id, n] of this.live) if (id.startsWith('nag.') && !ids.has(id)) { this.live.delete(id); try { n.close(); } catch { /* already gone */ } }
  }

  /** The calm start of a dose: what and how much, and a button that says you took it. The alarm follows if nobody answers. */
  dose(list, minutes) {
    for (const d of list) this.#show(doseId(d.key), { title: `${d.name}${d.strength ? ` ${d.strength}` : ''}`, body: `${[d.amount, d.instructions].filter(Boolean).join(', ')}${d.amount || d.instructions ? '. ' : ''}Due ${d.local.slice(11)}. The alarm starts in ${minutes} min.`, timeoutType: 'never' }, ['I took it'], () => this.open('#/life/today'));
  }

  keepDoses(keys) {
    const ids = new Set(keys.map(doseId));
    for (const [id, n] of this.live) if (id.startsWith('dose.') && !ids.has(id)) { this.live.delete(id); try { n.close(); } catch { /* already gone */ } }
  }

  press(args) {
    const p = readPress(args); if (!p) return false;
    // Windows may report one press twice; two glasses of water from one click would be wrong
    if (this.last.args === args && this.now() - this.last.at < 1500) return true;
    this.last = { args, at: this.now() };
    if (p.what === 'undo') { this.#say(this.takeBack(Number(p.rest)) ? 'It’s back where it was.' : 'That can’t be taken back any more. You’ll find it in the week.'); return true; }
    if (p.what === 'back') { this.#say(this.untake(p.rest) ? 'Taken back. It needs an answer again.' : 'You can still correct it on the Meds page.'); return true; }
    if (p.what === 'dose') {
      const key = this.doses().find((k) => doseId(k) === p.id); const r = key ? this.take(key) : { gone: true };
      this.live.delete(p.id);
      if (r.gone) this.#say('That dose was already answered, or its alarm has started. Nothing was changed.');
      else if (r.event) this.#show(`back.${r.event}`, { title: r.say }, ['Undo'], () => this.open('#/life/meds')); else this.#say(r.say);
      return true;
    }
    if (p.what !== 'nag') return false;
    const kind = p.rest.split('.')[0]; const what = nagButtons({ down: 'bed', talkday: 'talk' }[kind] || kind)[p.at]?.[0]; if (!what) return false;
    const key = this.keys().find((k) => toId('nag', k) === p.id); const r = key ? this.answer(key, what) : { gone: true };
    this.live.delete(p.id);
    if (r.gone) this.#say('That reminder is already over. Nothing was changed.');
    else if (r.say) this.#say(r.say, r.undo);
    if (r.go) this.open(r.go);
    return true;
  }

  #say(title, undo = null) {
    this.#show(undo ? toId('undo', String(undo)) : toId('say', '1'), { title }, undo ? ['Undo'] : [], () => this.open('#/life/today'));
  }
}

module.exports = { Toasts, readPress, toId };
