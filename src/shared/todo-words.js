// What you can type into a to-do besides its name: "!" to "!!!" for how important, "20 min" or "1h" for how
// long, "#home" for a list you have. Whatever isn't sure stays part of the name.
export function todoWords(text, lists = []) {
  const out = { title: String(text || ''), priority: 0, minutes: null, list: null }; const cut = (re, fn) => { const m = re.exec(out.title); if (m && fn(m) !== false) out.title = `${out.title.slice(0, m.index)} ${out.title.slice(m.index + m[0].length)}`.replace(/\s+/g, ' ').trim(); };
  cut(/(?:^|\s)(!{1,3})(?=\s|$)/, (m) => { out.priority = m[1].length; });
  cut(/(?:^|\s)#([\p{L}\p{N}_-]+)(?=\s|$)/u, (m) => { const want = m[1].toLowerCase(); const l = lists.find((x) => x.name.toLowerCase().replace(/\s+/g, '-') === want) || lists.find((x) => x.name.toLowerCase().startsWith(want)); if (!l) return false; out.list = l.id; return true; });
  cut(/(?:^|\s)(?:for |~)?(\d{1,3})\s?(min|mins|minutes|h|hour|hours)(?=\s|$)/i, (m) => { const n = Number(m[1]) * (/^h/i.test(m[2]) ? 60 : 1); if (n < 5 || n > 720) return false; out.minutes = n; return true; });
  return out;
}
