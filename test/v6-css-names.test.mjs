// The games and the pages share one window, so a class name of a game must not be one of a page: once, a card of the
// timeline game made the cards of the Chess page three times as wide.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.join(import.meta.dirname, '../src/renderer');
const sheets = fs.readdirSync(root, { recursive: true }).map(String).map((f) => f.replaceAll('\\', '/')).filter((f) => f.endsWith('.css') && !f.includes('vendor'));
const names = (f) => { const out = new Set(); const css = fs.readFileSync(path.join(root, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''); for (const [, sel] of css.matchAll(/([^{}]+)\{/g)) for (const one of sel.split(',')) { const m = /^\s*\.([a-z][\w-]*)\s*$/.exec(one); if (m) out.add(m[1]); } return out; };
const SAME = ['riddle', 'g-big', 'sr-only']; // on purpose: the base look, with more of it in a game
const ofGames = (f) => f.startsWith('gym/stage/') || f.startsWith('gym/games/');

test('no game names a thing like a page does', () => {
  assert.ok(sheets.some(ofGames)); const pages = new Map(); for (const f of sheets.filter((x) => !ofGames(x))) for (const n of names(f)) pages.set(n, f);
  const both = sheets.filter(ofGames).flatMap((f) => [...names(f)].filter((n) => pages.has(n) && !SAME.includes(n)).map((n) => `.${n} in ${f} and ${pages.get(n)}`)); assert.deepEqual(both, []);
});
