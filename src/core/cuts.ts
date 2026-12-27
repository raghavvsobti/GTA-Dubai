/** Openings in the landmark models where a road runs through them. One rule for the picture (src/render/models/landmarks.ts), the list of solids (tools/solidModels.mjs) and the test. No imports: Node reads this file as it is. */

/** One straight piece of road in the frame of a model (x forward, y up from its ground, z right): from x, z, road height to x, z, road height, then half the width that stays free and the free height. A ninth number marks a box of parts that lost their support (tests/support.ts): it is taken exactly as it is. */
export type Seg = number[];
/** public/world/cuts.json.gz of tools/landmarkCuts.ts, per landmark: the pieces of road, and the walls and ceilings that close each opening, as flat polygons. */
export interface CutFile { note?: string; cuts: Record<string, { s: Seg[]; q: number[][] }> }
/** An opening takes everything from just under the road up, also a flat slab that lies on it. */ export const LIP = -.05;
/** A model stands in a lane when it rises higher than this over the road: what is flatter is paving, and alone no reason to open it. */ export const PAVE = .1;

type Plane = [number, number, number, number];
/** Inside is where a x + b y + c z + d > 0 for all of them. */
export function planes([u0, v0, y0, u1, v1, y1, half, top, exact]: Seg, e = .6, lip = LIP): Plane[] {
  if (exact) e = lip = 0;
  const L = Math.hypot(u1 - u0, v1 - v0) || 1e-6, x = (u1 - u0) / L, z = (v1 - v0) / L, k = (y1 - y0) / L, t = -u0 * x - v0 * z, l = u0 * z - v0 * x;
  return [[x, 0, z, t + e], [-x, 0, -z, L + e - t], [-z, 0, x, half + l], [z, 0, -x, half - l], [-k * x, 1, -k * z, -y0 - k * t - lip], [k * x, -1, k * z, y0 + k * t + top]];
}
const side = (p: Plane, v: ArrayLike<number>) => p[0] * v[0] + p[1] * v[1] + p[2] * v[2] + p[3];
function split(poly: number[][], p: Plane): [number[][], number[][]] {
  const inn: number[][] = [], out: number[][] = [];
  for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], A = side(p, a), B = side(p, b); (A > 0 ? inn : out).push(a); if (A > 0 !== B > 0) { const u = A / (A - B), c = a.map((q, k) => q + (b[k] - q) * u); inn.push(c); out.push(c); } }
  return [inn, out];
}
/** What of a flat polygon lies outside of an opening, as polygons. null when the opening does not touch it. A corner holds x, y, z and then whatever goes with it. */
export function cutPoly(poly: number[][], P: Plane[]): number[][][] | null {
  for (const p of P) if (poly.every(v => side(p, v) <= 1e-4)) return null;
  const out: number[][][] = []; let rest = poly; for (const p of P) { const [inn, o] = split(rest, p); if (o.length > 2) out.push(o); rest = inn; if (rest.length < 3) return null; } return out;
}
const boxes = (segs: readonly Seg[], lip: number) => segs.map(s => ({ P: planes(s, .6, lip), x0: Math.min(s[0], s[3]) - s[6] - .6, x1: Math.max(s[0], s[3]) + s[6] + .6, z0: Math.min(s[1], s[4]) - s[6] - .6, z1: Math.max(s[1], s[4]) + s[6] + .6, y0: Math.min(s[2], s[5]), y1: Math.max(s[2], s[5]) + s[7] }));
/** Cuts all openings out of a mesh. get(i) gives corner i, position first. Returns the new list of corners per triangle: an old number, or a new corner added to `more`. null when nothing was cut. */
export function cutMesh(index: ArrayLike<number>, get: (i: number) => number[], at: (i: number, k: number) => number, n: number, segs: readonly Seg[], lip = LIP): { index: number[]; more: number[][] } | null {
  const B = boxes(segs, lip), out: number[] = [], more: number[][] = []; let cut = false;
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i], b = index[i + 1], c = index[i + 2]; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9; for (const j of [a, b, c]) { x0 = Math.min(x0, at(j, 0)); x1 = Math.max(x1, at(j, 0)); y0 = Math.min(y0, at(j, 1)); y1 = Math.max(y1, at(j, 1)); z0 = Math.min(z0, at(j, 2)); z1 = Math.max(z1, at(j, 2)); }
    let polys: number[][][] | null = null;
    for (const q of B) { if (x1 < q.x0 || x0 > q.x1 || z1 < q.z0 || z0 > q.z1 || y1 < q.y0 + Math.min(0, lip) || y0 > q.y1) continue; const list: number[][][] = polys ?? [[get(a), get(b), get(c)]], next: number[][][] = []; let hit = false; for (const p of list) { const r = cutPoly(p, q.P); if (r) { hit = true; next.push(...r); } else next.push(p); } if (hit) polys = next; }
    if (!polys) { out.push(a, b, c); continue; } cut = true;
    for (const p of polys) { const s = n + more.length; more.push(...p); for (let k = 2; k < p.length; k++) out.push(s, s + k - 1, s + k); }
  }
  return cut ? { index: out, more } : null;
}
/** The same triangles with the openings cut out. */
export function cutTriangles(t: Float32Array, segs: readonly Seg[], lip = LIP): Float32Array {
  const n = t.length / 3, r = cutMesh(Array.from({ length: n }, (_, i) => i), i => [t[i * 3], t[i * 3 + 1], t[i * 3 + 2]], (i, k) => t[i * 3 + k], n, segs, lip); if (!r) return t;
  return Float32Array.from(r.index.flatMap(i => i < n ? [t[i * 3], t[i * 3 + 1], t[i * 3 + 2]] : r.more[i - n]));
}
/** A model as the game draws it: with its openings cut out, and their walls and ceilings. */
export function cutModel(t: Float32Array, own: CutFile['cuts'][string], lip = LIP): Float32Array {
  const walls: number[] = []; for (const c of own.q) for (let i = 6; i < c.length; i += 3) walls.push(c[0], c[1], c[2], c[i - 3], c[i - 2], c[i - 1], c[i], c[i + 1], c[i + 2]);
  const a = cutTriangles(t, own.s, lip), out = new Float32Array(a.length + walls.length); out.set(a); out.set(walls, a.length); return out;
}
