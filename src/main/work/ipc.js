// What the Work pages can ask for. Everything that comes in is checked here or in the module it goes to.
const { readText } = require('./ad');
const { readLink } = require('./link');
const { toCsv, fromCsv } = require('./csv');
const { plainName } = require('../../shared/work.js');

const str = (v, n = 200) => (typeof v === 'string' ? v.slice(0, n) : '');
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});

/** deps: { work, net: { fetch, allowed }, open(url), saveCsv(text), openCsv() → { name, text }, safety() } */
function registerWorkIpc({ ipcMain, work, net, open, saveCsv, openCsv, safety = () => {} }) {
  const on = (name, fn) => ipcMain.handle(`work:${name}`, async (_e, ...a) => { if (!work) throw new Error('Your Work data couldn’t be opened. Settings, Your data has your backups.'); return fn(...a); });
  let picked = null; let undoImport = [];
  on('page', () => work.page()); on('job', (id) => work.job(id)); on('like', (x) => work.like({ company: str(obj(x).company), title: str(obj(x).title), url: str(obj(x).url, 2000) }));
  on('add', (x) => work.add(obj(x))); on('edit', (id, x) => work.edit(id, obj(x))); on('remove', (id) => work.remove(id)); on('restore', (id) => work.restore(id)); on('removed', () => work.removed());
  on('move', (id, stage, o) => work.move(id, stage, obj(o))); on('editMove', (id, o) => work.editMove(id, obj(o))); on('undoMove', (id) => work.undoMove(id));
  on('known', (texts) => work.known(texts)); on('want', (id, have) => work.want(id, have));
  on('savePerson', (id, x) => work.savePerson(id, obj(x))); on('removePerson', (id) => work.removePerson(id));
  on('note', (id, x) => work.note(id, obj(x))); on('removeNote', (id) => work.removeNote(id));
  on('talks', () => work.talks()); on('saveTalk', (id, x) => work.saveTalk(id, obj(x))); on('editTalk', (id, x) => work.editTalk(id, obj(x))); on('removeTalk', (id) => work.removeTalk(id)); on('restoreTalk', (t) => work.restoreTalk(obj(t)));
  on('cvs', () => work.cvs()); on('saveCv', (x) => work.saveCv(obj(x))); on('removeCv', (id) => work.removeCv(id));
  on('rules', () => work.rules()); on('setRules', (p) => work.setRules(obj(p)));
  on('report', (period) => work.report(str(period, 10))); on('find', (q) => work.find(str(q, 100)));
  on('readLink', (url) => readLink(str(url, 4000), net)); on('readText', (t) => readText(str(t, 60000)));
  // only addresses that are saved with a job or an interview, never one the page makes up
  on('openJob', (id) => { const u = work.link(id); if (u) open(u); return Boolean(u); }); on('openTalk', (id) => { const u = work.talkLink(id); if (u) open(u); return Boolean(u); });

  on('exportCsv', () => saveCsv(toCsv(work.all())));
  on('pickCsv', async () => {
    picked = null; const f = await openCsv(); if (!f) return null; const r = fromCsv(f.text); const had = new Set(work.all().map((j) => `${plainName(j.company)}|${plainName(j.title)}|${j.appliedOn || ''}`)); // the same line twice in one file, or already here
    picked = r.jobs.filter((j) => { const k = `${plainName(j.company)}|${plainName(j.title)}|${j.stage === 'saved' ? '' : j.applied || j.date || ''}`; return !had.has(k) && had.add(k); });
    return { file: f.name, n: picked.length, same: r.jobs.length - picked.length, skipped: r.skipped, unsure: r.unsure, columns: r.columns, first: picked.slice(0, 5).map(({ company, title, stage, applied }) => ({ company, title, stage, applied })) };
  });
  on('importCsv', () => { if (!picked?.length) return 0; safety(); undoImport = work.addMany(picked); picked = null; return undoImport.length; });
  on('undoImport', () => { for (const id of undoImport) work.remove(id); const n = undoImport.length; undoImport = []; return n; });
}
module.exports = { registerWorkIpc };
