// Life, Work and Gym are divided: none imports another, and the shared parts know about none of them.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const SRC = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(SRC, { recursive: true }).map(String).map((f) => f.split(path.sep).join('/')).filter((f) => f.endsWith('.js'));
const area = (f) => (/^(main|renderer)\/life\//.test(f) ? 'life' : /^(main|renderer)\/gym\//.test(f) ? 'gym' : /^(main|renderer)\/work\//.test(f) ? 'work' : /^(shared|main\/core|renderer\/ui)\//.test(f) ? 'common' : 'wiring');

function imports(file) {
  const s = fs.readFileSync(path.join(SRC, file), 'utf8');
  return [...s.matchAll(/(?:from\s+|import\(\s*|import\s+|require\(\s*)['"](\.{1,2}\/[^'"]+)['"]/g)]
    .map((m) => path.posix.normalize(path.posix.join(path.posix.dirname(file), m[1])));
}

test('boundaries: Life, Work and Gym never import each other; core, ui and shared import none of them', () => {
  const FORBIDDEN = { life: ['gym', 'work'], gym: ['life', 'work'], work: ['life', 'gym'], common: ['life', 'gym', 'work'] };
  const bad = [];
  for (const f of files) for (const to of imports(f)) if ((FORBIDDEN[area(f)] || []).includes(area(to.endsWith('.js') ? to : `${to}/`))) bad.push(`${f} → ${to}`);
  assert.deepEqual(bad, []);
  assert.ok(files.filter((f) => area(f) === 'gym').length > 100 && ['life', 'work'].every((a) => files.some((f) => area(f) === a)), 'the check sees all three');
});

test('boundaries: every relative import points at a real file', () => {
  const missing = [];
  for (const f of files) for (const to of imports(f)) {
    if (to.startsWith('renderer/vendor/') || to.startsWith('renderer/shared/')) continue; // served by core/protocol.js
    if (![to, `${to}.js`].some((c) => fs.existsSync(path.join(SRC, c)))) missing.push(`${f} → ${to}`);
  }
  assert.deepEqual(missing, []);
});
