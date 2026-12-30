// The shared folder, e.g. inside OneDrive. Each computer writes only in its own part, so two computers never
// touch the same file and OneDrive has nothing to argue about:
//
//   Forty/READ ME.txt
//   Forty/pc-<id>/all-00000012.gz   everything this computer knows
//   Forty/pc-<id>/new-00000031.gz   its own changes since then
//
// A file never changes once it has its name. The next one gets a higher number, then the old one goes. Every
// "all" file is complete, so one computer's part is enough to rebuild everything.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { promisify } = require('util');

const gzip = promisify(zlib.gzip); const gunzip = promisify(zlib.gunzip);
const FORMAT = 1;
const NAME = /^(all|new)-(\d{8})\.gz$/; const PC = /^pc-([a-f0-9]{16})$/;
const MAX = 400e6; // unpacked; a real one is a few MB
const SLOW = 60 * 1000; // OneDrive may have to download a file first
const README = [
  'This folder keeps Forty the same on all your computers.', '',
  'Each computer has its own part (pc-...). Forty looks after them: please don’t rename, edit or move the files.',
  'They aren’t encrypted, and they include your medicines, mood, notes and job applications. Don’t share this folder with anyone.', '',
  'To use it on another computer: install Forty, then Settings, Your data, and choose this folder.', '',
].join('\r\n');

const numberOf = (n) => String(n).padStart(8, '0');

function pack(head, entries) {
  const lines = [JSON.stringify({ format: FORMAT, ...head })];
  for (const e of entries) lines.push(`{"k":${JSON.stringify(e.k)},"t":${e.t},"d":"${e.d}"${e.bd ? `,"b":[${e.bt},"${e.bd}"]` : ''},"v":${e.v ?? 'null'}}`);
  lines.push(JSON.stringify({ end: entries.length }));
  return Buffer.from(lines.join('\n'));
}

/** Throws if anything is off: half a file is no file. */
function unpack(buf) {
  const lines = buf.toString('utf8').split('\n'); const head = JSON.parse(lines[0]);
  if (!Number.isInteger(head.format)) throw new Error('not a file of Forty');
  if (head.format > FORMAT) return { head, entries: [], newer: true };
  if (JSON.parse(lines.at(-1)).end !== lines.length - 2) throw new Error('incomplete');
  const entries = lines.slice(1, -1).map((l) => {
    const x = JSON.parse(l); const b = Array.isArray(x.b) ? x.b : [null, null];
    if (typeof x.k !== 'string' || x.k.length > 2000 || !(Number.isSafeInteger(x.t) && x.t > 0) || !/^[a-f0-9]{16}$/.test(x.d)) throw new Error('unknown entry');
    return { k: x.k, v: x.v === null || x.v === undefined ? null : JSON.stringify(x.v), t: x.t, d: x.d, bt: Number.isSafeInteger(b[0]) ? b[0] : null, bd: typeof b[1] === 'string' ? b[1] : null };
  });
  return { head, entries };
}

const within = (p, ms) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(Object.assign(new Error('slow'), { code: 'ESLOW' })), ms); })]).finally(() => clearTimeout(t)); };

class Folder {
  constructor(dir, me, { slow = SLOW } = {}) { Object.assign(this, { dir, me, slow }); this.mine = path.join(dir, `pc-${me}`); this.stuck = null; }

  /** One thing at a time: a file that OneDrive is still fetching must not take every thread with it. */
  async #do(fn) {
    if (this.stuck) throw Object.assign(new Error('slow'), { code: 'ESLOW' });
    const p = fn(); this.stuck = p.catch(() => {}).finally(() => { this.stuck = null; });
    return within(p, this.slow);
  }

  /** The newest files of each computer: [{ pc, all: [number, …], new: [number, …] }], highest number first. */
  async list() {
    return this.#do(async () => {
      const out = [];
      for (const d of await fs.promises.readdir(this.dir)) {
        const pc = PC.exec(d)?.[1]; if (!pc) continue;
        const names = (await fs.promises.readdir(path.join(this.dir, d)).catch(() => [])).map((n) => NAME.exec(n)).filter(Boolean);
        const of = (kind) => names.filter((m) => m[1] === kind).map((m) => Number(m[2])).sort((a, b) => b - a);
        out.push({ pc, all: of('all'), new: of('new') });
      }
      return out;
    });
  }

  async read(pc, kind, n) {
    return this.#do(async () => unpack(await gunzip(await fs.promises.readFile(path.join(this.dir, `pc-${pc}`, `${kind}-${numberOf(n)}.gz`)), { maxOutputLength: MAX })));
  }

  async write(kind, n, head, entries) {
    const data = await gzip(pack(head, entries));
    return this.#do(async () => {
      await fs.promises.mkdir(this.mine, { recursive: true });
      const file = path.join(this.mine, `${kind}-${numberOf(n)}.gz`); const tmp = path.join(this.mine, `~${kind}.tmp`);
      const f = await fs.promises.open(tmp, 'w'); try { await f.writeFile(data); await f.sync(); } finally { await f.close(); }
      await fs.promises.rename(tmp, file);
      const readme = path.join(this.dir, 'READ ME.txt'); if (!fs.existsSync(readme)) await fs.promises.writeFile(readme, README).catch(() => {});
      return data.length;
    });
  }

  /** Mine only, and only what a newer file of mine replaced. A file in use goes next time. */
  async tidy(all, latest) {
    return this.#do(async () => {
      for (const n of await fs.promises.readdir(this.mine)) {
        const m = NAME.exec(n); if (m && (m[1] === 'all' ? Number(m[2]) < all : Number(m[2]) < Math.max(all, latest))) await fs.promises.rm(path.join(this.mine, n), { force: true }).catch(() => {});
      }
    });
  }

  /** At quitting, when there's no time to wait for anything. */
  writeNow(kind, n, head, entries) {
    fs.mkdirSync(this.mine, { recursive: true }); const tmp = path.join(this.mine, `~${kind}.tmp`);
    fs.writeFileSync(tmp, zlib.gzipSync(pack(head, entries))); fs.renameSync(tmp, path.join(this.mine, `${kind}-${numberOf(n)}.gz`));
  }
}

/** The folder to use when you pick one: itself if it's Forty's or empty, otherwise a new "Forty" inside. */
function settle(picked) {
  if (!fs.existsSync(picked)) return picked;
  const names = fs.readdirSync(picked).filter((n) => !/^(desktop\.ini|\.ds_store|\.\w+)$/i.test(n));
  if (!names.length || names.some((n) => PC.test(n))) return picked;
  return path.join(picked, 'Forty');
}

module.exports = { Folder, settle, pack, unpack, FORMAT };
