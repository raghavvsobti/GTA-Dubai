/** Light of the city in the night sky. Centres: map x, y in metres, strength, radius in metres. Strength follows how tall and dense the quarter is built, chosen by eye, not measured. */
const TOWN: [number, number, number, number][] = [
  [-2400, -5500, 1.1, 2200], [-3100, -7100, .5, 1800], [-1700, -3000, .7, 1800], [200, 600, .6, 2200], [1000, 3300, .65, 2500], [6500, 1700, .45, 3000], [-16500, -18400, .95, 2400], [-16600, -14100, .3, 2500],
  [-10500, -14500, .5, 2600], [-9300, -20900, .35, 2800], [-6000, -9500, .35, 3000], [9500, -13000, .35, 3000], [12000, -3000, .3, 3500], [-12000, -29000, .25, 3500], [13000, 8500, .6, 5000], [83000, -49300, .10, 1500],
];
/** here: 0 in the desert, near 1 in Downtown. x, y, far: where the light of the whole city stands at the horizon, and how strong. */
export function townLight(x: number, y: number) {
  let here = 0, X = 0, Y = 0; for (const [a, b, p, r] of TOWN) { const dx = a - x, dy = b - y, d = Math.hypot(dx, dy) || 1, w = p / (1 + (d / (r * 8)) ** 2) * Math.min(1, d / r); here += p / (1 + (d / r) ** 2); X += dx / d * w; Y += dy / d * w; }
  const m = Math.hypot(X, Y) || 1; return { here: 1 - Math.exp(-1.15 * here), x: X / m, y: Y / m, far: 1 - Math.exp(-m * .55) };
}
