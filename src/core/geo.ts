/** Transverse Mercator on WGS84, k = 1, centred on Al Karama. Must match pipeline/config.py. */
const A = 6378137, F = 1 / 298.257223563, E2 = F * (2 - F), LON0 = 55.3 * Math.PI / 180, LAT0 = 25.245 * Math.PI / 180;
const M = (p: number) => A * ((1 - E2 / 4 - 3 * E2 ** 2 / 64 - 5 * E2 ** 3 / 256) * p - (3 * E2 / 8 + 3 * E2 ** 2 / 32 + 45 * E2 ** 3 / 1024) * Math.sin(2 * p) + (15 * E2 ** 2 / 256 + 45 * E2 ** 3 / 1024) * Math.sin(4 * p) - 35 * E2 ** 3 / 3072 * Math.sin(6 * p));
export function toLocal(lon: number, lat: number): [number, number] {
  const p = lat * Math.PI / 180, l = lon * Math.PI / 180, ep = E2 / (1 - E2), s = Math.sin(p), c = Math.cos(p), t = Math.tan(p) ** 2, C = ep * c * c, a = (l - LON0) * c, N = A / Math.sqrt(1 - E2 * s * s);
  return [N * (a + (1 - t + C) * a ** 3 / 6 + (5 - 18 * t + t * t + 72 * C - 58 * ep) * a ** 5 / 120), M(p) - M(LAT0) + N * Math.tan(p) * (a * a / 2 + (5 - t + 9 * C + 4 * C * C) * a ** 4 / 24 + (61 - 58 * t + t * t + 600 * C - 330 * ep) * a ** 6 / 720)];
}
export function toLonLat(x: number, y: number): [number, number] { let lat = 25.245 + y / 110800, lon = 55.3 + x / 100700; for (let i = 0; i < 6; i++) { const [a, b] = toLocal(lon, lat); lat += (y - b) / 110800; lon += (x - a) / 100700; } return [lon, lat]; }
