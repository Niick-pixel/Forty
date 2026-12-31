// The soft colours behind a break and a stand. A tiny picture, drawn a few times a second and stretched over the screen: until
// 6.1 these were three huge blurred shapes, and blurring them on every frame, on every monitor, made the whole PC slow.
const canvas = document.getElementById('sky'); const g = canvas.getContext('2d', { alpha: false });
const W = canvas.width = 256; const H = canvas.height = 144; const calm = matchMedia('(prefers-reduced-motion: reduce)');
// where each one starts and drifts to (in widths and heights), its size, how strong it is, and how long one way takes
const BLOBS = [[.12, .1, .32, .25, .34, .55, 38], [.86, .92, .68, .8, .34, .55, 44], [.58, .62, .33, .72, .24, .38, 52]];
let paint = null;

function dye() {
  const css = getComputedStyle(document.documentElement); const read = (name) => css.getPropertyValue(name).trim();
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(' ');
  paint = { bg: read('--bg'), veil: read('--overlay'), blobs: [1, 2, 3].map((n) => rgb(read(`--blob-${n}`))) };
}
function draw(sec) {
  g.globalAlpha = 1; g.fillStyle = paint.bg; g.fillRect(0, 0, W, H); g.fillStyle = paint.veil; g.fillRect(0, 0, W, H);
  BLOBS.forEach(([x0, y0, x1, y1, r, strong, time], i) => {
    const p = (1 - Math.cos((sec / time) * Math.PI)) / 2; const x = (x0 + (x1 - x0) * p) * W; const y = (y0 + (y1 - y0) * p) * H; const R = r * W * 1.25;
    const f = g.createRadialGradient(x, y, 0, x, y, R); for (const [at, a] of [[0, 1], [.25, .9], [.5, .55], [.75, .18], [1, 0]]) f.addColorStop(at, `rgb(${paint.blobs[i]} / ${a * strong})`);
    g.fillStyle = f; g.fillRect(0, 0, W, H);
  });
}
const now = () => performance.now() / 1000; dye(); draw(now());
new MutationObserver(() => { dye(); draw(now()); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
// only the screen you look at moves; the others hold still
setInterval(() => { if (!calm.matches && !document.hidden && !document.body.classList.contains('secondary')) draw(now()); }, 80);
