// The changelog, split into versions. Pure, used by What's new and by the tests.

/** [{ title, body: string[] }], newest first, as it's written in CHANGELOG.md. */
export function parseChangelog(md) {
  const out = [];
  for (const line of String(md || '').split('\n')) {
    const m = /^## (.+)$/.exec(line);
    if (m) out.push({ title: m[1].trim(), body: [] });
    else if (out.length) out.at(-1).body.push(line);
  }
  return out;
}
