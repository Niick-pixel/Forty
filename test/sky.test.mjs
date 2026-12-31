import test from 'node:test'; import assert from 'node:assert'; import fs from 'node:fs';
import { skyOf } from '../src/shared/sky.js';
const bank = JSON.parse(fs.readFileSync(new URL('../assets/keywords.json', import.meta.url)));
test('the sky: every topic has a place, no islands touch, and it is always the same', () => {
  const t0 = performance.now(); const a = skyOf(bank.domains, bank.keywords); const ms = performance.now() - t0; const b = skyOf(bank.domains, bank.keywords);
  assert.equal(a.at.size, bank.keywords.length); assert.deepEqual([...a.at], [...b.at]); assert.ok(ms < 1500, `${ms} ms`);
  for (const x of a.islands) for (const y of a.islands) if (x !== y) assert.ok(Math.hypot(x.x - y.x, x.y - y.y) > x.r + y.r - 12, `${x.id} and ${y.id} touch`);
  const xs = [...a.at.values()]; for (const [x, y] of xs) assert.ok(Number.isFinite(x) && Number.isFinite(y));
});
test('the sky: a topic of your own moves nothing', () => {
  const a = skyOf(bank.domains, bank.keywords); const b = skyOf(bank.domains, [...bank.keywords, { id: 'mine', domain: 'physics', related: [], user: true }]);
  for (const [id, p] of a.at) assert.deepEqual(b.at.get(id), p); assert.ok(b.at.has('mine'));
});
