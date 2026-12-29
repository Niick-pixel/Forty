// The light that follows the day: a thin colour over the background, never over the page. It's weak on purpose, so
// every text stays as readable as it was, and it's nothing at all in the middle of the day.
const POINTS = [ // hour, r, g, b, how much
  [0, 40, 30, 90, 0.07], [5, 40, 30, 90, 0.07], [7, 255, 214, 150, 0.14], [9, 255, 244, 214, 0.12], [12, 255, 255, 255, 0], [16, 255, 255, 255, 0],
  [18.5, 255, 170, 90, 0.12], [21, 255, 140, 70, 0.16], [23, 90, 50, 90, 0.10], [24, 40, 30, 90, 0.07],
];

/** @returns {{ r, g, b, a }} for an hour with a fraction, 0 to 24 */
export function lightAt(hour) {
  const x = ((Number(hour) || 0) % 24 + 24) % 24; const i = Math.max(0, POINTS.findIndex((p, n) => n < POINTS.length - 1 && x >= p[0] && x < POINTS[n + 1][0])); const [a, b] = [POINTS[i], POINTS[i + 1]]; const t = (x - a[0]) / (b[0] - a[0]);
  const mix = (k) => a[k] + (b[k] - a[k]) * t; return { r: Math.round(mix(1)), g: Math.round(mix(2)), b: Math.round(mix(3)), a: Math.round(mix(4) * 1000) / 1000 };
}
