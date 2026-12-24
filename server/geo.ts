/** WGS84 to world metres and back. Same projection as pipeline/config.py: transverse Mercator, k = 1, origin Al Karama.
 *  No imports, so the browser can use it too. Matches pyproj to better than 1 mm inside the emirate. */
const A = 6378137, F = 1 / 298.257223563, E2 = F * (2 - F), EP2 = E2 / (1 - E2), D = Math.PI / 180;
export const ORIGIN: readonly [lon: number, lat: number] = [55.3, 25.245];
/** Rough box around the UAE. Used to reject bad input, not to define a border. */
export const UAE = { minLon: 51, maxLon: 56.6, minLat: 22.4, maxLat: 26.5 } as const;

const arc = (p: number) => A * ((1 - E2 / 4 - 3 * E2 ** 2 / 64 - 5 * E2 ** 3 / 256) * p - (3 * E2 / 8 + 3 * E2 ** 2 / 32 + 45 * E2 ** 3 / 1024) * Math.sin(2 * p)
  + (15 * E2 ** 2 / 256 + 45 * E2 ** 3 / 1024) * Math.sin(4 * p) - 35 * E2 ** 3 / 3072 * Math.sin(6 * p));
const M0 = arc(ORIGIN[1] * D);

export function toWorld(lon: number, lat: number): [x: number, y: number] {
  const p = lat * D, sn = Math.sin(p), cs = Math.cos(p), T = Math.tan(p) ** 2, C = EP2 * cs * cs, a = (lon - ORIGIN[0]) * D * cs, N = A / Math.sqrt(1 - E2 * sn * sn);
  return [
    N * (a + (1 - T + C) * a ** 3 / 6 + (5 - 18 * T + T * T + 72 * C - 58 * EP2) * a ** 5 / 120),
    arc(p) - M0 + N * Math.tan(p) * (a * a / 2 + (5 - T + 9 * C + 4 * C * C) * a ** 4 / 24 + (61 - 58 * T + T * T + 600 * C - 330 * EP2) * a ** 6 / 720),
  ];
}

export function toLonLat(x: number, y: number): [lon: number, lat: number] {
  const mu = (M0 + y) / (A * (1 - E2 / 4 - 3 * E2 ** 2 / 64 - 5 * E2 ** 3 / 256)), e1 = (1 - Math.sqrt(1 - E2)) / (1 + Math.sqrt(1 - E2));
  const p = mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * Math.sin(2 * mu) + (21 * e1 ** 2 / 16 - 55 * e1 ** 4 / 32) * Math.sin(4 * mu) + 151 * e1 ** 3 / 96 * Math.sin(6 * mu) + 1097 * e1 ** 4 / 512 * Math.sin(8 * mu);
  const sn = Math.sin(p), cs = Math.cos(p), C = EP2 * cs * cs, T = Math.tan(p) ** 2, w = 1 - E2 * sn * sn, N = A / Math.sqrt(w), R = A * (1 - E2) / w ** 1.5, d = x / N;
  return [
    ORIGIN[0] + (d - (1 + 2 * T + C) * d ** 3 / 6 + (5 - 2 * C + 28 * T - 3 * C * C + 8 * EP2 + 24 * T * T) * d ** 5 / 120) / cs / D,
    (p - N * Math.tan(p) / R * (d * d / 2 - (5 + 3 * T + 10 * C - 4 * C * C - 9 * EP2) * d ** 4 / 24 + (61 + 90 * T + 298 * C + 45 * T * T - 252 * EP2 - 3 * C * C) * d ** 6 / 720)) / D,
  ];
}
export const inUae = (lon: number, lat: number) => lon >= UAE.minLon && lon <= UAE.maxLon && lat >= UAE.minLat && lat <= UAE.maxLat;
