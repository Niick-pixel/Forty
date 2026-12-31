// The card a minute before a break or a stand: how long until then, now or later.
const $ = (id) => document.getElementById(id); const L = 2 * Math.PI * 25; let d = null; let clock = 0;
$('ring').setAttribute('stroke-dasharray', L);

function paint() {
  const left = Math.max(0, d.at - Date.now()); const s = Math.ceil(left / 1000);
  $('time').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; $('ring').setAttribute('stroke-dashoffset', L * (1 - Math.min(1, left / d.total)));
}
window.rest.onNote((x) => {
  d = x; document.documentElement.dataset.theme = d.theme; const stand = d.kind === 'stand';
  $('title').textContent = stand ? 'Time to stand soon' : d.long ? 'Long break soon' : 'Break soon';
  $('line').textContent = d.pauses ? 'Videos and music pause by themselves.' : stand ? 'Get ready to raise your desk.' : 'Finish your sentence.';
  $('now').textContent = stand ? 'Stand now' : 'Rest now'; $('later').hidden = !d.later; $('later').textContent = `In ${d.later} min`;
  clearInterval(clock); clock = setInterval(paint, 500); paint();
});
window.rest.onClosing(() => document.body.classList.add('leaving'));
window.rest.onTheme((name) => { document.documentElement.dataset.theme = name; });
$('now').onclick = () => window.rest.act(d.kind === 'stand' ? 'standNow' : 'breakNow');
$('later').onclick = () => window.rest.act('later');
$('shut').onclick = () => window.rest.act('hideNote');
