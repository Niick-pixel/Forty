// A reminder as a Windows notification with buttons. The notification's own id says which reminder it
// is, so an answer still finds it after a restart, or from the notification centre hours later.
// The id holds a key like "plan:<id>|<date>|<time>", never a title.
const { nagButtons } = require('../../shared/nag-words.js');

const toId = (what, key) => Buffer.from(`${what}|${key}`).toString('base64url');
const fromId = (id) => { const s = Buffer.from(String(id), 'base64url').toString(); const i = s.indexOf('|'); return i > 0 ? [s.slice(0, i), s.slice(i + 1)] : null; };
/** Windows hands back "type=action&action=1&tag=<id>". */
function readPress(args) {
  const p = Object.fromEntries(String(args || '').split('&').map((x) => { const i = x.indexOf('='); return i < 0 ? [x, ''] : [x.slice(0, i), x.slice(i + 1)]; }));
  const at = Number(p.action); const it = p.type === 'action' && p.tag ? fromId(p.tag) : null;
  return it && Number.isInteger(at) && at >= 0 ? { what: it[0], key: it[1], at } : null;
}

class Toasts {
  /** answer(key, what) → { say, undo, go, gone }; takeBack(n); open(hash); direct: Windows tells us about every press itself. */
  constructor({ make, answer, takeBack, open, direct = false, now = Date.now }) { Object.assign(this, { make, answer, takeBack, open, direct, now }); this.live = new Map(); this.last = {}; }

  #show(id, opts, buttons, onClick) {
    const n = this.make({ id, silent: true, ...opts, actions: buttons.map((text) => ({ type: 'button', text })) }); if (!n) return;
    this.live.set(id, n); // kept: without it Windows forgets what a click means
    n.on('click', onClick);
    if (!this.direct) n.on('action', (e, i) => this.press(`type=action&action=${Number.isInteger(e?.actionIndex) ? e.actionIndex : i}&tag=${id}`));
    n.show();
  }

  /** A nagging one stays on screen until you answer it; the others leave by themselves. */
  remind(it) { this.#show(toId('nag', it.key), { title: it.title, body: it.body, timeoutType: it.level === 'nag' ? 'never' : 'default' }, nagButtons(it.done[0]).map(([, text]) => text), () => this.open('#/life/today')); }

  /** Takes away what no longer waits for an answer, also from the notification centre. */
  keep(keys) {
    const ids = new Set(keys.map((k) => toId('nag', k)));
    for (const [id, n] of this.live) if (fromId(id)[0] === 'nag' && !ids.has(id)) { this.live.delete(id); try { n.close(); } catch { /* already gone */ } }
  }

  press(args) {
    const p = readPress(args); if (!p) return false;
    // Windows may report one press twice; two glasses of water from one click would be wrong
    if (this.last.args === args && this.now() - this.last.at < 1500) return true;
    this.last = { args, at: this.now() };
    if (p.what === 'undo') { this.#say(this.takeBack(Number(p.key)) ? 'It’s back where it was.' : 'That can’t be taken back any more. You’ll find it in the week.'); return true; }
    if (p.what !== 'nag') return false;
    const kind = p.key.split(/[:|]/)[0]; const what = nagButtons({ down: 'bed' }[kind] || kind)[p.at]?.[0]; if (!what) return false;
    const r = this.answer(p.key, what);
    this.live.delete(toId('nag', p.key));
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
