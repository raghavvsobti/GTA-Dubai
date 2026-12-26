import earcut from 'earcut';
import { EF, type Edge, type Fine, type Tile, type Building } from '../core/types';
import { laneCentre, terrainAt } from '../core/world';
import { duneAt, roughAt } from '../core/dunes';
import { paints } from '../core/mesh-paint';
import { deckAt, sandy } from '../core/roadside';
import { grown } from '../core/tapers';

/** Plain buffers. Built in a worker, uploaded on the main thread. x east, y up, z south, relative to the tile corner. */
export interface Geo { pos: Float32Array; nor?: Float32Array; idx: Uint32Array; attrs: Record<string, { size: number; data: Float32Array }>; box: [number, number, number, number, number, number] }
export interface TileMeshes { ground: Geo | null; water: Geo | null; road: Geo | null; walk: Geo | null; wall: Geo | null; decal: Geo | null; buildings: Geo[]; balconies: Balconies[]; splat: ImageBitmap | null }
/** Balconies of one 250 m cell as instances: matrix, colour, railing type. */
export interface Balconies { x: number; y: number; z: number; r: number; m: Float32Array; c: Float32Array; t: Float32Array }

const GROUND_DROP = .12, KERB = .15;

class Builder {
  p: number[] = []; n: number[] = []; i: number[] = []; a: Record<string, number[]> = {};
  constructor(private spec: Record<string, number>, private normals = true) { for (const k in spec) this.a[k] = []; }
  get count() { return this.p.length / 3; }
  v(x: number, y: number, z: number, nx: number, ny: number, nz: number, at: Record<string, number[]>) {
    this.p.push(x, y, z); if (this.normals) this.n.push(nx, ny, nz); for (const k in this.spec) this.a[k].push(...at[k]); return this.count - 1;
  }
  quad(a: number, b: number, c: number, d: number) { this.i.push(a, b, c, a, c, d); }
  done(): Geo | null {
    if (!this.i.length) return null;
    const box: Geo['box'] = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    for (let k = 0; k < this.p.length; k += 3) for (let d = 0; d < 3; d++) { box[d] = Math.min(box[d], this.p[k + d]); box[d + 3] = Math.max(box[d + 3], this.p[k + d]); }
    return { pos: Float32Array.from(this.p), nor: this.normals ? Float32Array.from(this.n) : undefined, idx: Uint32Array.from(this.i), attrs: Object.fromEntries(Object.entries(this.a).map(([k, d]) => [k, { size: this.spec[k], data: Float32Array.from(d) }])), box };
  }
}

const flatten = (rings: Float32Array[]) => {
  let n = 0; for (const r of rings) n += r.length; const o = new Float64Array(n), h: number[] = []; let k = 0;
  rings.forEach((r, i) => { if (i) h.push(k / 2); o.set(r, k); k += r.length; }); return { o, h };
};
export const area2 = (r: ArrayLike<number>) => { let a = 0; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) a += r[j] * r[i + 1] - r[i] * r[j + 1]; return a; };

/** Road height for points beside a road: nearest edge offset on top of the terrain. */
class HeightField {
  private cells = new Map<number, Edge[]>();
  constructor(private t: Tile) {
    for (const e of t.edges) if (e.o.some(v => Math.abs(v) > .02)) {
      const s = new Set<number>();
      for (let i = 1; i < e.x.length; i++) for (let a = Math.floor((Math.min(e.x[i], e.x[i - 1]) - t.ox - 12) / 40); a <= Math.floor((Math.max(e.x[i], e.x[i - 1]) - t.ox + 12) / 40); a++)
        for (let b = Math.floor((Math.min(e.y[i], e.y[i - 1]) - t.oy - 12) / 40); b <= Math.floor((Math.max(e.y[i], e.y[i - 1]) - t.oy + 12) / 40); b++) s.add(a * 1000 + b);
      for (const k of s) (this.cells.get(k) ?? this.cells.set(k, []).get(k)!).push(e);
    }
  }
  at(lx: number, ly: number): number {
    const g = terrainAt(this.t, lx, ly), l = this.cells.get(Math.floor(lx / 40) * 1000 + Math.floor(ly / 40)); if (!l) return g;
    let best = 12, o = 0; const x = lx + this.t.ox, y = ly + this.t.oy;
    for (const e of l) for (let i = 1; i < e.x.length; i++) {
      const dx = e.x[i] - e.x[i - 1], dy = e.y[i] - e.y[i - 1], u = Math.max(0, Math.min(1, ((x - e.x[i - 1]) * dx + (y - e.y[i - 1]) * dy) / (dx * dx + dy * dy || 1))), d = Math.max(0, Math.hypot(e.x[i - 1] + dx * u - x, e.y[i - 1] + dy * u - y) - e.hw), v = e.o[i - 1] + (e.o[i] - e.o[i - 1]) * u;
      if (d < best && Math.abs(v) < 1.6) { best = d; o = v; }
    }
    return g + o * Math.max(0, 1 - best / 12);
  }
}

interface Station { x: number; y: number; o: number; s: number; tx: number; ty: number; k: number }
/** Even stations with mitred normals. */
function stations(e: Edge, t: Tile, step: number): Station[] {
  const out: Station[] = [], n = e.x.length;
  const tan = (i: number) => { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), h0 = i ? norm(e.x[i] - e.x[i - 1], e.y[i] - e.y[i - 1]) : null, h1 = i < n - 1 ? norm(e.x[i + 1] - e.x[i], e.y[i + 1] - e.y[i]) : null; void a; void b;
    if (!h0) return { x: h1![0], y: h1![1], k: 1 }; if (!h1) return { x: h0[0], y: h0[1], k: 1 };
    const m = norm(h0[0] + h1[0], h0[1] + h1[1]), c = m[0] * h1[0] + m[1] * h1[1]; return { x: m[0], y: m[1], k: Math.min(1.5, 1 / Math.max(c, .5)) }; };
  for (let i = 0; i < n; i++) {
    const q = tan(i); out.push({ x: e.x[i] - t.ox, y: e.y[i] - t.oy, o: e.o[i], s: e.s[i], tx: q.x, ty: q.y, k: q.k });
    if (i < n - 1) { const d = e.s[i + 1] - e.s[i], m = Math.ceil(d / step), h = norm(e.x[i + 1] - e.x[i], e.y[i + 1] - e.y[i]);
      for (let j = 1; j < m; j++) { const u = j / m; out.push({ x: e.x[i] + (e.x[i + 1] - e.x[i]) * u - t.ox, y: e.y[i] + (e.y[i + 1] - e.y[i]) * u - t.oy, o: e.o[i] + (e.o[i + 1] - e.o[i]) * u, s: e.s[i] + d * u, tx: h[0], ty: h[1], k: 1 }); } }
  }
  return out;
}
const norm = (x: number, y: number): [number, number] => { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };

/** Light of the street lamps on a road piece: 0 = lamps with darker road between, 1 = the even light of a motorway, 2 = no lamps, 3 = a tunnel. */
export const lampKind = (e: Edge) => e.flags & EF.TUNNEL ? 3 : e.cls > 8 || e.flags & EF.UNPAVED ? 2 : e.cls <= 1 ? 1 : 0;
/** What the lamp light of a piece fades to at each end, so the pieces that meet there agree: [a end, b end]. A dark lane counts only where it goes on as the same road, not where it meets a lit one from the side. */
export function lampEnds(t: Tile) {
  const at = new Map<number, number[]>(); for (const e of t.edges) for (const n of [e.a, e.b]) (at.get(n) ?? at.set(n, []).get(n)!).push(lampKind(e));
  const level = (n: number) => { const l = at.get(n)!; return Math.max(0, ...l.length > 2 ? l.filter(k => k !== 2) : l); };
  return (e: Edge): [number, number] => [level(e.a), level(e.b)];
}
export function buildTile(t: Tile, detail: number, seen: Uint8ClampedArray | null = null): TileMeshes {
  const H = new HeightField(t);
  const road = new Builder({ aRoad: 4, aLane: 4, aMisc: 4 }), wall = new Builder({ aWall: 3 }) /* kind, metres along the road, height over the road or offset from its middle */, decal = new Builder({ uv: 2 });
  const sigEdge = new Map<string, number>(); for (const s of t.signals) for (const a of s.ap) sigEdge.set(a.edge + '_' + a.dir, a.s);

  const edgeCells = new Map<number, Edge[]>();
  for (const e of t.edges) { const s = new Set<number>(); for (let i = 1; i < e.x.length; i++) for (let a = Math.floor((Math.min(e.x[i], e.x[i - 1]) - t.ox - e.hw) / 50); a <= Math.floor((Math.max(e.x[i], e.x[i - 1]) - t.ox + e.hw) / 50); a++) for (let b = Math.floor((Math.min(e.y[i], e.y[i - 1]) - t.oy - e.hw) / 50); b <= Math.floor((Math.max(e.y[i], e.y[i - 1]) - t.oy + e.hw) / 50); b++) s.add(a * 100 + b); for (const k of s) (edgeCells.get(k) ?? edgeCells.set(k, []).get(k)!).push(e); }

  const ends = lampEnds(t);
  for (const e of t.edges) {
    const st = stations(e, t, 14), under = new Set<Station>(), W = e.hw, base = road.count, unp = e.flags & EF.UNPAVED ? 1 : 0;
    // Lower classes sit a hair lower so a main road covers a side road at the junction.
    const lift = .03 - e.cls * .003 - (e.flags & EF.LINK ? .002 : 0);
    const [la, lb] = ends(e), lit = lampKind(e) < 2 ? (e.id * 7 % 20) + 6 + 32 * la + 128 * lb : -1; /* place of the first lamp and the light at both ends */
    const zAt = (q: Station, lat: number) => { const c = terrainAt(t, q.x, q.y), w = Math.min(1, Math.abs(q.o) / .5), x = q.x + q.ty * lat, y = q.y - q.tx * lat; return (w >= 1 ? c : c * w + terrainAt(t, x, y) * (1 - w)) + q.o + lift; };
    const paint = paints(e) ? 1 : 0, flags = (e.flags & EF.ONEWAY ? 1 : 0) + (paint ? 2 : 0) + (unp ? 4 : 0) + (e.cls <= 1 ? 8 : 0) + (sigEdge.has(e.id + '_1') ? 16 : 0) + (sigEdge.has(e.id + '_-1') ? 32 : 0) + (e.flags & EF.TUNNEL ? 64 : 0) + (e.cls >= 8 ? 128 : 0);
    // Pieces of a motorway reach under each other at a joint, where their ends are not quite parallel.
    if (e.cls < 2 && st.length > 1) for (const [q, d] of [[st[0], -.4], [st[st.length - 1], .4]] as const) if (!(d < 0 ? e.trimA : e.trimB)) { const r = { ...q, x: q.x + q.tx * d, y: q.y + q.ty * d, s: q.s + d }; under.add(r); if (d < 0) st.unshift(r); else st.push(r); }
    // Where the road opens on the right it needs a seam in the middle, because the shader reads the width of each side.
    const open = !!e.grow && (e.grow[0] > 0 || e.grow[2] > 0), cols = open ? 4 : 2;
    for (const q of st) for (const [lat, H] of open ? [[-W, W], [0, W], [0, W + grown(e, q.s)], [W + grown(e, q.s), W + grown(e, q.s)]] : [[-W, W], [W, W]]) {
      const L = lat * q.k + Math.sign(lat) * .05; // The overlap closes hairlines between neighbours.
      road.v(q.x + q.ty * L, zAt(q, L) - (under.has(q) ? .008 : 0), -(q.y - q.tx * L), 0, 1, 0, { aRoad: [lat, q.s, e.len, H], aLane: [e.lf, e.lb, e.lw, flags], aMisc: [e.trimA, e.trimB, lit, e.id % 97] });
    }
    for (let i = 0; i < st.length - 1; i++) for (let c = 0; c < cols; c += 2) { const a = base + i * cols + c; road.quad(a, a + 1, a + cols + 1, a + cols); }
    if (e.o.some(v => Math.abs(v) > .3) || e.flags & EF.TUNNEL) structure(e, st, W, zAt);
    if (e.cls <= 7 && !unp) paintDecals(e);
  }

  function structure(e: Edge, st: Station[], W: number, zAt: (q: Station, l: number) => number) {
    const tint = sandy(e) ? .2 : 0, Ws = (q: Station, side: number) => side > 0 ? W + grown(e, q.s) : W, tun = !!(e.flags & (EF.TUNNEL | EF.COVERED)), hR = 5.6, inside = Math.hypot(e.x[0] + 1100, e.y[0] + 1700) < 600 ? 2.3 : 2; // the tunnel at the Trade Centre has a painted wall
    /** A tunnel roof stays under the ground above it where 4.5 m of air remain. */ const roofAt = (z: number, x: number, y: number) => Math.max(z + 4.5, Math.min(z + hR, terrainAt(t, x, y) - .15));
    for (const side of [-1, 1]) {
      for (let i = 0; i < st.length - 1; i++) {
        const a = st[i], b = st[i + 1], up = Math.max(a.o, b.o), dn = Math.min(a.o, b.o);
        if (up < .3 && dn > -.3) continue;
        const L0 = side * (Ws(a, side) + .02) * a.k, L1 = side * (Ws(b, side) + .02) * b.k, x0 = a.x + a.ty * L0, y0 = a.y - a.tx * L0, x1 = b.x + b.ty * L1, y1 = b.y - b.tx * L1, z0 = zAt(a, L0), z1 = zAt(b, L1), g0 = terrainAt(t, x0, y0), g1 = terrainAt(t, x1, y1);
        // Skip barriers where another road joins at the same height.
        if (joins(e, (x0 + x1) / 2 + a.ty * side * .8, (y0 + y1) / 2 - a.tx * side * .8, (a.o + b.o) / 2)) continue;
        const nx = a.ty * side, nz = a.tx * side, th = .35, k = (n: number) => [n, a.s];
        const face = (X0: number, Y0: number, X1: number, Y1: number, lo0: number, lo1: number, hi0: number, hi1: number, sx: number, kind: number) => {
          const n = [nx * sx, 0, nz * sx], v = wall.count; const F = (x: number, z: number, y: number, s: number, h: number) => wall.v(x, z, -y, n[0], n[1], n[2], { aWall: [kind > 3.5 ? kind + tint : kind, s, z - h] });
          F(X0, lo0, Y0, a.s, z0); F(X1, lo1, Y1, b.s, z1); F(X1, hi1, Y1, b.s, z1); F(X0, hi0, Y0, a.s, z0);
          if (side * sx > 0) wall.quad(v, v + 1, v + 2, v + 3); else wall.quad(v + 1, v, v + 3, v + 2);
        };
        const ox0 = x0 + nx * th, oy0 = y0 - nz * th, ox1 = x1 + nx * th, oy1 = y1 - nz * th; void k;
        if (dn <= -.3 && (tun || up <= .3)) {
          const top0 = tun ? roofAt(z0, x0, y0) : g0 + .9, top1 = tun ? roofAt(z1, x1, y1) : g1 + .9;
          face(x0, y0, x1, y1, z0 - .1, z1 - .1, top0, top1, -1, tun ? inside : 1);
          if (!tun) { face(ox0, oy0, ox1, oy1, g0 - .3, g1 - .3, top0, top1, 1, 1); cap(x0, y0, x1, y1, ox0, oy0, ox1, oy1, top0, top1, side, a.s); }
        } else if (up >= .3) {
          const h = .95, ground = up < 4.2 && !(e.flags & EF.BRIDGE && e.lev > 0 && up > 3), lo0 = g0 - .4, lo1 = g1 - .4;
          // The wall towards the traffic is the precast barrier of src/render/roadside.ts. Here is its back, with ribs, and the edge of the deck.
          const out = (q: Station, d: number) => { const L = side * (Ws(q, side) + d) * q.k; return [q.x + q.ty * L, q.y - q.tx * L]; }, [ax, ay] = out(a, .66), [bx, by] = out(b, .66), [cx, cy] = out(a, .4), [dx, dy] = out(b, .4);
          face(ax, ay, bx, by, z0 - .05, z1 - .05, z0 + h, z1 + h, 1, ground ? 0 : 5); cap(cx, cy, dx, dy, ax, ay, bx, by, z0 + h, z1 + h, side, a.s); face(cx, cy, dx, dy, z0 + .2, z1 + .2, z0 + h, z1 + h, -1, 4); face(ax, ay, bx, by, ground ? lo0 : z0 - .4, ground ? lo1 : z1 - .4, z0 - .05, z1 - .05, 1, ground && e.cls > 1 && !(e.flags & EF.LINK) ? 1 : 4);
        }
      }
    }
    // Deck underside and tunnel ceiling
    for (let i = 0; i < st.length - 1; i++) {
      const a = st[i], b = st[i + 1], deck = Math.min(a.o, b.o) > 3; if (!deck && !tun) continue;
      if (tun && !deck && Math.max(a.o, b.o) > -2) continue;
      if (deck) {
        // Box girder: thin edges, sides that curve in, a flat belly. All edges are shared, so the light runs over it without a seam.
        const cut = Math.min(2, W * .3), prof = (D: number) => [[W + .66, -.4], [W - cut * .35, -.40 - (D - .4) * .2], [W - cut * .8, -.4 - (D - .4) * .5], [W - cut, -D]], N = [[.12, -1], [.3, -.95], [.92, -.4], [.7, -.7]], round = (D: number) => { const P = prof(D); return [...P.map(([l, z], j) => [l, z, N[j][0], N[j][1]]), [W - cut, -D, 0, -1], ...[...P.map(([l, z], j) => [-l, z, -N[j][0], N[j][1]]), [-(W - cut), -D, 0, -1]].reverse()]; }, v = wall.count, n = 10;
        for (const q of [a, b]) for (const [l, z, nl, nz] of round(deckAt(q.o))) { const L = (l > 0 ? l + Ws(q, 1) - W : l) * q.k; wall.v(q.x + q.ty * L, zAt(q, 0) + z, -(q.y - q.tx * L), q.ty * nl, nz, q.tx * nl, { aWall: [4 + tint, q.s, 0] }); }
        for (let j = 0; j + 1 < n; j++) { wall.quad(v + j, v + j + 1, v + n + j + 1, v + n + j); } continue;
      }
      // The ceiling in two halves, each with the distance from its wall, where the row of lamps hangs.
      for (const side of [-1, 1]) { const v = wall.count; for (const [q, m] of [[a, 1], [a, 0], [b, 0], [b, 1]] as [Station, number][]) { const L = m * side * (Ws(q, side) + .35) * q.k, X = q.x + q.ty * L, Y = q.y - q.tx * L, z = zAt(q, 0); wall.v(X, roofAt(z, X, Y), -Y, 0, -1, 0, { aWall: [2, q.s, m ? 0 : Ws(q, side) + .35] }); } if (side < 0) wall.quad(v, v + 3, v + 2, v + 1); else wall.quad(v, v + 1, v + 2, v + 3); }
    }
  }
  function cap(x0: number, y0: number, x1: number, y1: number, a0: number, b0: number, a1: number, b1: number, z0: number, z1: number, side: number, s: number) {
    const v = wall.count, at = { aWall: [4, s, 0] }; wall.v(x0, z0, -y0, 0, 1, 0, at); wall.v(x1, z1, -y1, 0, 1, 0, at); wall.v(a1, z1, -b1, 0, 1, 0, at); wall.v(a0, z0, -b0, 0, 1, 0, at);
    if (side > 0) wall.quad(v, v + 3, v + 2, v + 1); else wall.quad(v, v + 1, v + 2, v + 3);
  }
  function hits(x: number, y: number, self: Edge, f: (e: Edge, o: number) => boolean): boolean {
    const X = x + t.ox, Y = y + t.oy;
    for (const e of edgeCells.get(Math.floor(x / 50) * 100 + Math.floor(y / 50)) ?? []) {
      if (e === self) continue;
      for (let i = 1; i < e.x.length; i++) { const dx = e.x[i] - e.x[i - 1], dy = e.y[i] - e.y[i - 1], u = Math.max(0, Math.min(1, ((X - e.x[i - 1]) * dx + (Y - e.y[i - 1]) * dy) / (dx * dx + dy * dy || 1)));
        if (Math.hypot(e.x[i - 1] + dx * u - X, e.y[i - 1] + dy * u - Y) < e.hw && f(e, e.o[i - 1] + (e.o[i] - e.o[i - 1]) * u)) return true; }
    }
    return false;
  }
  function joins(self: Edge, x: number, y: number, o: number) { return hits(x, y, self, (_, q) => Math.abs(q - o) < 1.5); }

  function paintDecals(e: Edge) {
    const put = (dir: 1 | -1, s: number, lat: number, len: number, w: number, tile: number, flip = false) => {
      const at = (S: number, L: number) => { const q = dir === 1 ? S : e.len - S, l = dir === 1 ? L : -L; let i = 1; while (i < e.s.length - 1 && e.s[i] < q) i++; const d = e.s[i] - e.s[i - 1] || 1, u = (q - e.s[i - 1]) / d, dx = (e.x[i] - e.x[i - 1]) / d, dy = (e.y[i] - e.y[i - 1]) / d, x = e.x[i - 1] + dx * d * u + dy * l - t.ox, y = e.y[i - 1] + dy * d * u - dx * l - t.oy, o = e.o[i - 1] + (e.o[i] - e.o[i - 1]) * u, c = terrainAt(t, e.x[i - 1] + dx * d * u - t.ox, e.y[i - 1] + dy * d * u - t.oy), k = Math.min(1, Math.abs(o) / .5); return [x, c * k + terrainAt(t, x, y) * (1 - k) + o + .045, -y]; };
      const v = decal.count, u0 = (tile % 4) / 4, v0 = 1 - (Math.floor(tile / 4) + 1) / 4, m = .004;
      const c = [[s, lat - w / 2, 0, 0], [s, lat + w / 2, 1, 0], [s + len, lat + w / 2, 1, 1], [s + len, lat - w / 2, 0, 1]];
      for (const [S, L, a, b] of c) { const p = at(S, L); decal.v(p[0], p[1], p[2], 0, 1, 0, { uv: [u0 + m + (flip ? 1 - a : a) * (.25 - 2 * m), v0 + m + b * (.25 - 2 * m)] }); }
      decal.quad(v, v + 1, v + 2, v + 3);
    };
    for (const dir of [1, -1] as const) {
      const n = dir === 1 ? e.lf : e.lb; if (!n || (dir === -1 && e.flags & EF.ONEWAY)) continue;
      const sig = sigEdge.get(e.id + '_' + dir), trim = dir === 1 ? e.trimB : e.trimA, stop = t.stops.find(p => p.edge === e.id && p.dir === dir);
      let line = sig ?? (stop && trim ? e.len - trim : null); if (line !== null && line > e.len - trim && trim) line = e.len - trim;
      if (line !== null && line > 4 && e.cls <= 6) for (let i = 0; i < n; i++) put(dir, line - .5, laneCentre(e, dir, i), .45, e.lw - .15, 0);
      const arrows = dir === 1 ? e.turnF : e.turnB;
      if (arrows && arrows.length === n) arrows.forEach((l, i) => {
        const g = arrowTile(l); if (g < 0) return; const end = line ?? e.len - trim;
        for (let s = end - 14; s > 6 && s > end - 90; s -= 34) put(dir, s, laneCentre(e, dir, i), 5, 1.9, g & 15, !!(g & 16));
      });
    }
    for (const c of t.crossings) if (c.edge === e.id && c.kind !== 'unmarked' && e.cls <= 7) { const w = e.hw * 2 - .6, k = Math.max(1, Math.round(w / 4)); for (let i = 0; i < k; i++) if (c.s > 2.5 && c.s < e.len - 2.5) put(1, c.s - 1.7, -w / 2 + (i + .5) * w / k, 3.4, w / k, 1); }
  }

  const walk = new Builder({ aKind: 1 });
  const slab = (rings: Float32Array[], kind: number, lift: number, kerb: boolean) => {
    const { o, h } = flatten(rings), tri = earcut(o, h), b = walk.count;
    for (let i = 0; i < o.length; i += 2) walk.v(o[i], H.at(o[i], o[i + 1]) + lift, -o[i + 1], 0, 1, 0, { aKind: [kind] });
    for (let i = 0; i < tri.length; i += 3) { const [p, q, r] = [tri[i], tri[i + 1], tri[i + 2]], cr = (o[q * 2] - o[p * 2]) * (o[r * 2 + 1] - o[p * 2 + 1]) - (o[r * 2] - o[p * 2]) * (o[q * 2 + 1] - o[p * 2 + 1]); if (cr > 0) walk.i.push(b + p, b + q, b + r); else walk.i.push(b + p, b + r, b + q); }
    if (kerb) for (let ri = 0; ri < rings.length; ri++) { const r = rings[ri], ccw = area2(r) > 0 === (ri === 0);
      for (let i = 0; i < r.length; i += 2) { let a = i, c = (i + 2) % r.length; if (!ccw) [a, c] = [c, a];
        const x0 = r[a], y0 = r[a + 1], x1 = r[c], y1 = r[c + 1], d = norm(x1 - x0, y1 - y0), z0 = H.at(x0, y0), z1 = H.at(x1, y1), v = walk.count, at = { aKind: [3] };
        walk.v(x0, z0 - .1, -y0, d[1], 0, d[0], at); walk.v(x1, z1 - .1, -y1, d[1], 0, d[0], at); walk.v(x1, z1 + lift, -y1, d[1], 0, d[0], at); walk.v(x0, z0 + lift, -y0, d[1], 0, d[0], at); walk.quad(v, v + 1, v + 2, v + 3); } }
  };
  for (const f of t.fillets) slab(f, 2, .012, false);
  /** Paving laid on the ground of one outline, in cells that follow the terrain. */
  const stone = (r: Float32Array) => {
    const cs = 1000 / (t.hn - 1), S = cs / Math.max(1, Math.round(cs / 6)); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < r.length; i += 2) { x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); y0 = Math.min(y0, r[i + 1]); y1 = Math.max(y1, r[i + 1]); }
    const cut = (p: number[], k: 0 | 1, at: number, s: 1 | -1) => { const o: number[] = []; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const a = (p[j + k] - at) * s, b = (p[i + k] - at) * s; if (a >= 0 !== b >= 0) { const u = a / (a - b); o.push(p[j] + (p[i] - p[j]) * u, p[j + 1] + (p[i + 1] - p[j + 1]) * u); } if (b >= 0) o.push(p[i], p[i + 1]); } return o; };
    for (let j = Math.floor(y0 / S); j * S < y1; j++) { const row = cut(cut([...r], 1, j * S, 1), 1, (j + 1) * S, -1); if (row.length < 6) continue; for (let i = Math.floor(x0 / S); i * S < x1; i++) {
      const p = cut(cut(row, 0, i * S, 1), 0, (i + 1) * S, -1); if (p.length < 6) continue; const tri = earcut(p), b = walk.count; for (let k = 0; k < p.length; k += 2) walk.v(p[k], terrainAt(t, p[k], p[k + 1]) - GROUND_DROP + .03, -p[k + 1], 0, 1, 0, { aKind: [5] });
      for (let k = 0; k < tri.length; k += 3) { const [a, c, d] = [tri[k], tri[k + 1], tri[k + 2]], cr = (p[c * 2] - p[a * 2]) * (p[d * 2 + 1] - p[a * 2 + 1]) - (p[d * 2] - p[a * 2]) * (p[c * 2 + 1] - p[a * 2 + 1]); if (cr > 0) walk.i.push(b + a, b + c, b + d); else walk.i.push(b + a, b + d, b + c); } } }
  };
  for (const s of t.sidewalks) slab(s, 0, KERB, true);
  if (detail > 0) for (const g of t.ground) if (g.k === 3 && STONE.some(([, x, y]) => x > t.ox && y > t.oy && x < t.ox + 1000 && y < t.oy + 1000 && inPoly(g.rings[0], x - t.ox, y - t.oy))) stone(g.rings[0]);
  for (const m of t.medians) slab(m, 1, KERB, true);

  // Terrain
  const ground = new Builder({ uv: 2, aOpen: 1 }), open = openLand(t), n = t.hn - 1, cs = 1000 / n, G = (x: number, y: number) => terrainAt(t, x, y) - GROUND_DROP;
  if (t.fine) sandGround(t, t.fine, ground, open); else for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = i * cs, y = j * cs, nx = terrainAt(t, x - cs, y) - terrainAt(t, x + cs, y), ny = terrainAt(t, x, y - cs) - terrainAt(t, x, y + cs), l = Math.hypot(nx, ny, 2 * cs); ground.v(x, G(x, y), -y, nx / l, 2 * cs / l, -ny / l, { uv: [i / n, j / n], aOpen: [open(x, y)] }); }
  if (!t.fine) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { if (t.skip?.[j * n + i]) continue; const a = j * (n + 1) + i, b = a + 1, c = a + n + 2, d = a + n + 1; ground.i.push(a, b, c, a, c, d); }
  for (const p of t.patch) { const { o, h } = flatten(p), tri = earcut(o, h), b = ground.count; for (let i = 0; i < o.length; i += 2) ground.v(o[i], G(o[i], o[i + 1]), -o[i + 1], 0, 1, 0, { uv: [o[i] / 1000, o[i + 1] / 1000], aOpen: [open(o[i], o[i + 1])] }); const s = area2(p[0]) > 0; for (let i = 0; i < tri.length; i += 3) s ? ground.i.push(b + tri[i], b + tri[i + 1], b + tri[i + 2]) : ground.i.push(b + tri[i], b + tri[i + 2], b + tri[i + 1]); }
  fixWinding(ground);

  const water = new Builder({ aW: 1 });
  for (const w of t.water) {
    const { o, h } = flatten(w.rings), tri = earcut(o, h), b = water.count; for (let i = 0; i < o.length; i += 2) water.v(o[i], w.z, -o[i + 1], 0, 1, 0, { aW: [0] }); for (const i of tri) water.i.push(b + i);
    for (let ri = 0; ri < w.rings.length; ri++) { const r = w.rings[ri]; for (let i = 0; i < r.length; i += 2) { const c = (i + 2) % r.length, x0 = r[i], y0 = r[i + 1], x1 = r[c], y1 = r[c + 1];
      if ((x0 < .2 && x1 < .2) || (y0 < .2 && y1 < .2) || (x0 > 999.8 && x1 > 999.8) || (y0 > 999.8 && y1 > 999.8)) continue;
      const d = norm(x1 - x0, y1 - y0), v = wall.count, at = { aWall: [3, w.z, 0] }; wall.v(x0, w.z - .6, -y0, -d[1], 0, -d[0], at); wall.v(x1, w.z - .6, -y1, -d[1], 0, -d[0], at); wall.v(x1, G(x1, y1), -y1, -d[1], 0, -d[0], at); wall.v(x0, G(x0, y0), -y0, -d[1], 0, -d[0], at); wall.i.push(v, v + 1, v + 2, v, v + 2, v + 3, v, v + 2, v + 1, v, v + 3, v + 2); } }
  }
  fixWinding(water);

  // Buildings, split in four for culling
  const B = [0, 1, 2, 3].map(() => new Builder({ aFace: 4, aB: 4, aRoof: 3 })), out = new BalconyList(t);
  const lin = (v: number) => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
  /** Mean measured colour over the footprint. Zero means not measured, the shader then picks a common roof colour. */
  const roofOf = (r: Float32Array): number[] => {
    if (!seen) return [0, 0, 0]; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < r.length; i += 2) { x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); y0 = Math.min(y0, r[i + 1]); y1 = Math.max(y1, r[i + 1]); }
    const c = [0, 0, 0]; let n = 0; const add = (x: number, y: number) => { const u = Math.max(0, Math.min(127, Math.round(x * .127))), v = Math.max(0, Math.min(127, Math.round((1000 - y) * .127))), k = (v * 128 + u) * 4; for (let d = 0; d < 3; d++) c[d] += lin(seen[k + d]); n++; };
    for (let i = 1; i < 6; i++) for (let j = 1; j < 6; j++) { const x = x0 + (x1 - x0) * i / 6, y = y0 + (y1 - y0) * j / 6; if (inPoly(r, x, y)) add(x, y); } if (!n) add((x0 + x1) / 2, (y0 + y1) / 2); return c.map(v => Math.max(.02, v / n));
  };
  /** Top and back of the parapet along one wall, with a mitre at both corners. The normals lean over the outer edge, so the edge catches the light like a bevel. */
  const coping = (b: Builder, r: Float32Array, a: number, c: number, ccw: boolean, nx: number, nz: number, l: number, zt: number, z1: number, hgt: number, kind: number, seed: number, inferred: number, aRoof: number[]) => {
    const n = r.length, W = .26, at = { aFace: [0, 0, l, hgt], aB: [kind, seed / 65536, inferred, 2], aRoof }, end = (i: number, step: number): [number, number] => { // inner corner: the point W inside of both walls
      const q = (i + step * (ccw ? 2 : n - 2) + n) % n, dx = r[q] - r[i], dy = r[q + 1] - r[i + 1], k = Math.hypot(dx, dy) || 1, mx = step > 0 ? dy / k : -dy / k, my = step > 0 ? -dx / k : dx / k, ox = nx, oy = -nz, d = 1 + mx * ox + my * oy, f = W / Math.max(.35, d); return [r[i] - (mx + ox) * f, r[i + 1] - (my + oy) * f]; };
    const p = end(a, -1), q = end(c, 1), v = b.count, row = (P: ArrayLike<number>, i: number, Q: ArrayLike<number>, j: number, z: number, o: number, up: number) => { const f = 1 / Math.hypot(o, up); b.v(P[i], z, -P[i + 1], nx * o * f, up * f, nz * o * f, at); b.v(Q[j], z, -Q[j + 1], nx * o * f, up * f, nz * o * f, at); };
    row(r, a, r, c, zt, .8, 1); row(p, 0, q, 0, zt + .03, -.25, 1); row(p, 0, q, 0, zt - .04, -1, .2); row(p, 0, q, 0, z1, -1, 0); b.quad(v, v + 1, v + 3, v + 2); b.quad(v + 4, v + 5, v + 7, v + 6);
  };
  /** Height of the wall above the roof. Mosques, warehouses, sheds and small huts have none. bare: something stands on this roof. */
  const parapet = (r: Float32Array, kind: number, hgt: number, bare: boolean) => { if (detail < 1 || bare || hgt < 3 || kind === 3 || kind === 5 || kind === 10) return 0; const a = Math.abs(area2(r)) / 2; return a < 45 ? 0 : hgt > 60 ? 1.5 : .95; };
  const extrude = (b: Builder, rings: Float32Array[], z0: number, z1: number, kind: number, seed: number, roof: number, rh: number, inferred: number, bare = false) => {
    const hgt = z1 - z0, para = roof && rh > .2 ? 0 : parapet(rings[0], kind, hgt, bare), zt = z1 + para, aRoof = roofOf(rings[0]), bal = detail > 0 ? balconies(kind, seed / 65536, hgt) : null;
    for (let ri = 0; ri < rings.length; ri++) {
      const r = rings[ri], ccw = area2(r) > 0 === (ri === 0); let u = 0;
      for (let i = 0; i < r.length; i += 2) {
        let a = i, c = (i + 2) % r.length; if (!ccw) [a, c] = [r.length - 2 - i, (2 * r.length - 4 - i) % r.length];
        const x0 = r[a], y0 = r[a + 1], x1 = r[c], y1 = r[c + 1], l = Math.hypot(x1 - x0, y1 - y0); if (l < .05) continue;
        const nx = (y1 - y0) / l, nz = (x1 - x0) / l, v = b.count;
        // 4 and 8 mark a sharp outer corner at the start and at the end of the wall. The shader gives it a bevel.
        const turn = (i: number, q: number, s: number) => { const dx = (r[q] - r[i]) * s, dy = (r[q + 1] - r[i + 1]) * s, k = Math.hypot(dx, dy) || 1; return (dy / k * nx + dx / k * nz) < .9 && (dx * nx - dy * nz) * s < 0; }, N = r.length, w = ccw ? 2 : N - 2, mark = detail > 0 ? inferred + (turn(a, (a + N - w) % N, -1) ? 4 : 0) + (turn(c, (c + w) % N, 1) ? 8 : 0) : inferred;
        const V = (x: number, y: number, z: number, U: number) => b.v(x, z, -y, nx, 0, nz, { aFace: [U, z - z0, l, hgt], aB: [kind, seed / 65536, mark, 0], aRoof });
        V(x0, y0, z0 - 1, 0); V(x1, y1, z0 - 1, l); V(x1, y1, zt, l); V(x0, y0, zt, 0); b.quad(v, v + 1, v + 2, v + 3); if (para && l > .5) coping(b, r, a, c, ccw, nx, nz, l, zt, z1, hgt, kind, seed, inferred, aRoof); u += l; if (bal) out.wall(bal, x0, y0, x1, y1, l, z0, hgt, inferred % 4 < 2);
      }
    }
    const o0 = rings[0];
    if (roof && rh > .2) {
      let cx = 0, cy = 0; for (let i = 0; i < o0.length; i += 2) { cx += o0[i]; cy += o0[i + 1]; } cx /= o0.length / 2; cy /= o0.length / 2;
      const lv = roof === 2 ? [[1, 0], [.92, .38], [.71, .71], [.38, .92], [0, 1]] : [[1, 0], [0, 1]], cc = area2(o0) > 0, m = o0.length / 2;
      for (let k = 0; k < lv.length - 1; k++) for (let i = 0; i < m; i++) { const j = (i + 1) % m, v = b.count, P = (q: number, w: number[]) => { const x = cx + (o0[q * 2] - cx) * w[0], y = cy + (o0[q * 2 + 1] - cy) * w[0], d = norm(o0[q * 2] - cx, o0[q * 2 + 1] - cy); return b.v(x, z1 + rh * w[1], -y, d[0] * w[0], .3 + w[1], -d[1] * w[0], { aFace: [0, 0, 0, hgt], aB: [kind, seed / 65536, inferred, 1], aRoof }); }; P(i, lv[k]); P(j, lv[k]); P(j, lv[k + 1]); P(i, lv[k + 1]); cc ? b.quad(v, v + 1, v + 2, v + 3) : b.quad(v + 1, v, v + 3, v + 2); }
      return;
    }
    const { o, h } = flatten(rings), tri = earcut(o, h), v = b.count, cc = area2(o0) > 0;
    for (let i = 0; i < o.length; i += 2) b.v(o[i], z1, -o[i + 1], 0, 1, 0, { aFace: [o[i], o[i + 1], 0, hgt], aB: [kind, seed / 65536, inferred, 1], aRoof });
    void cc; for (let i = 0; i < tri.length; i += 3) { const [p, q, r] = [tri[i], tri[i + 1], tri[i + 2]], cr = (o[q * 2] - o[p * 2]) * (o[r * 2 + 1] - o[p * 2 + 1]) - (o[r * 2] - o[p * 2]) * (o[q * 2 + 1] - o[p * 2 + 1]); cr > 0 ? b.i.push(v + p, v + q, v + r) : b.i.push(v + p, v + r, v + q); }
  };
  const q4 = (x: number, y: number) => B[(x > 500 ? 1 : 0) + (y > 500 ? 2 : 0)];
  for (const b of t.buildings) {
    if (b.kind === 9 || b.flags & 4) continue;
    if (detail < 1 && b.h < 6 && (b.maxx - b.minx) * (b.maxy - b.miny) < 120) continue;
    const g = baseOf(b, t); extrude(q4(b.minx, b.miny), b.rings, g + b.mh, g + b.h, b.kind, b.seed, 0, 0, (b.flags & 1) + (b.mh > 1.5 ? 2 : 0));
  }
  for (const p of t.parts) { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < p.rings[0].length; i += 2) { x0 = Math.min(x0, p.rings[0][i]); x1 = Math.max(x1, p.rings[0][i]); y0 = Math.min(y0, p.rings[0][i + 1]); y1 = Math.max(y1, p.rings[0][i + 1]); } const g = terrainAt(t, p.rings[0][0], p.rings[0][1]); extrude(q4(p.rings[0][0], p.rings[0][1]), p.rings, g + p.mh, g + p.h - (p.roof ? p.rh : 0), p.kind, 4000 + Math.round(p.h * 7) % 9000, p.roof, p.rh, p.mh > 1.5 ? 2 : 0, t.parts.some(q => q !== p && q.h > p.h + 1 && q.mh < p.h + 1 && q.rings[0][0] > x0 - 2 && q.rings[0][0] < x1 + 2 && q.rings[0][1] > y0 - 2 && q.rings[0][1] < y1 + 2)); }

  return { ground: ground.done(), water: water.done(), road: road.done(), walk: walk.done(), wall: wall.done(), decal: decal.done(), buildings: B.map(b => b.done()).filter((b): b is Geo => !!b), balconies: out.done(), splat: null };
}

const inPoly = (r: ArrayLike<number>, x: number, y: number) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > y !== r[j + 1] > y && x < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
const fr = (v: number) => v - Math.floor(v), mixN = (a: number, b: number, t: number) => a + (b - a) * t;
interface BalStyle { s: number; bay: number; min: number; fh: number; type: number; rgb: number[]; /** a row of shops stands below: their boards reach to 4.1 m, so the first floor has no balcony */ shops: boolean }
/** The same choice the facade shader makes, so slab and railing stand in front of the recess it draws. */
export function balconies(kind: number, s: number, H: number): BalStyle | null {
  if (kind === 1 || kind === 3 || kind === 5 || kind === 8 || kind === 10 || kind >= 12 || H < 6) return null; const r1 = fr(s * 17.31), r2 = fr(s * 91.7), r3 = fr(s * 313.1), r4 = fr(s * 733.7);
  if ((kind === 2 && (H > 16 || r4 > .55)) || (kind === 6 && H > 50 && r4 > .3) || (H > 85 && r4 > .38)) return null; const tower = H > 42, style = tower ? .2 + .55 * r2 : r2; if (style < .3 || style > .8) return null;
  const c = r3 < .24 ? [.62, .60, .545] : r3 < .52 ? [.58, .50, .385] : r3 < .74 ? [.55, .44, .315] : r3 < .9 ? [.50, .485, .455] : [.46, .315, .235];
  return { s, bay: mixN(2.9, 4.1, r1), min: tower ? .25 : .45, fh: kind === 4 ? 4.8 : 3.3, type: r3 < .4 ? 0 : r3 < .75 ? 1 : 2, rgb: c.map(v => v * (.88 + .2 * r1) * 1.05), shops: (kind === 0 || kind === 6 || kind === 7) && H > 8 && H < 70 };
}
/** Places of the outdoor units on the walls, the same choice as in facade.ts. The function returned takes the wall length and calls back with the metres along the wall and the height. */
export function wallUnits(kind: number, s: number, H: number): ((L: number, f: (u: number, h: number) => void) => void) | null {
  if (kind === 1 || kind === 3 || kind === 5 || kind === 8 || kind === 10 || kind >= 12 || H < 6 || H >= 27) return null; const r1 = fr(s * 17.31), r2 = fr(s * 91.7), r4 = fr(s * 733.7); if (kind === 2 && (H > 16 || r4 > .55)) return null;
  const fh = kind === 4 ? 4.8 : 3.3, bay = mixN(2.9, 4.1, r1), style = H > 26 && r2 < .3 ? .86 : r2, few = mixN(.3, .92, fr(s * 29.3)); if (style >= .8) return null;
  const bal = (i: number, w: number) => style >= .3 && fr(i * .618034 + fr(s * 97)) >= .45 && w >= 2.4;
  return (L, f) => { const n = Math.max(1, Math.floor(L / bay + .3)), w = L / n; for (let i = 1; i < n; i++) if (!bal(i, w) && !bal(i - 1, w)) for (let l = 1; l < Math.floor(H / fh) - 1 && l * fh + fh < H - 1; l++) if (fr(i * .618034 * 1.7 + l * .7548777 + fr(s * 53)) >= few) f(i * w, l * fh + .41 * fh - .33); };
}
class BalconyList {
  private cells = new Map<number, { m: number[]; c: number[]; t: number[]; lo: number; hi: number }>(); private grid = new Map<number, Building[]>();
  constructor(t: Tile) { for (const b of t.buildings) for (let a = Math.floor((b.minx - 2) / 50); a <= Math.floor((b.maxx + 2) / 50); a++) for (let c = Math.floor((b.miny - 2) / 50); c <= Math.floor((b.maxy + 2) / 50); c++) (this.grid.get(a * 100 + c) ?? this.grid.set(a * 100 + c, []).get(a * 100 + c)!).push(b); }
  wall(q: BalStyle, x0: number, y0: number, x1: number, y1: number, L: number, z0: number, H: number, ground: boolean) {
    const n = Math.max(1, Math.floor(L / q.bay + .3)), w = L / n; if (w < 2.4) return; const dx = (x1 - x0) / L, dy = (y1 - y0) / L, nx = dy, ny = -dx, seed = fr(q.s * 97);
    // No balcony where a neighbour stands against the wall.
    for (const u of [.2, .5, .8]) { const X = x0 + dx * L * u + nx * 1.6, Y = y0 + dy * L * u + ny * 1.6; for (const b of this.grid.get(Math.floor(X / 50) * 100 + Math.floor(Y / 50)) ?? []) if (X > b.minx && X < b.maxx && Y > b.miny && Y < b.maxy && inPoly(b.rings[0], X, Y)) return; }
    for (let i = 0; i < n; i++) if (fr(i * .618034 + seed) >= q.min) {
      const x = x0 + dx * w * (i + .5), y = y0 + dy * w * (i + .5), k = Math.min(3, Math.max(0, Math.floor(x / 250))) * 4 + Math.min(3, Math.max(0, Math.floor(y / 250))), c = this.cells.get(k) ?? this.cells.set(k, { m: [], c: [], t: [], lo: 1e9, hi: -1e9 }).get(k)!;
      // Unit model: x along the wall, y up, z out of the wall.
      for (let f = q.shops && ground && L > 7 ? 2 : 1; f * q.fh + q.fh * .6 < H - 1; f++) { const z = z0 + f * q.fh; c.m.push(dx * w * .96, 0, -dy * w * .96, 0, 0, 1, 0, 0, nx, 0, -ny, 0, x, z, -y, 1); c.c.push(...q.rgb); c.t.push(q.type); c.lo = Math.min(c.lo, z); c.hi = Math.max(c.hi, z); }
    }
  }
  done(): Balconies[] { return [...this.cells].map(([k, c]) => { const x = Math.floor(k / 4) * 250 + 125, y = (c.lo + c.hi) / 2, z = -(k % 4 * 250 + 125); let r = 0; for (let i = 12; i < c.m.length; i += 16) r = Math.max(r, Math.hypot(c.m[i] - x, c.m[i + 1] - y, c.m[i + 2] - z)); return { x, y, z, r: r + 3, m: Float32Array.from(c.m), c: Float32Array.from(c.c), t: Float32Array.from(c.t) }; }); }
}

export const baseOf = (b: Building, t: Tile) => Math.min(terrainAt(t, b.minx, b.miny), terrainAt(t, b.maxx, b.maxy), terrainAt(t, (b.minx + b.maxx) / 2, (b.miny + b.maxy) / 2));

/** 1 on open land, 0 beside buildings and roads, with a wide soft border. The ground shader keeps wind ripples and dunes for open land. */
function openLand(t: Tile) {
  const N = 40, S = 1000 / N, W = N + 1, f = new Float32Array(W * W).fill(t.buildings.length > 120 ? 0 : 1), ease = (a: number, b: number, d: number) => { d = Math.max(0, Math.min(1, (d - a) / (b - a))); return d * d * (3 - 2 * d); };
  const near = (x0: number, y0: number, x1: number, y1: number, r: number, v: (x: number, y: number) => number) => { for (let j = Math.max(0, Math.ceil((y0 - r) / S)); j <= Math.min(N, (y1 + r) / S); j++) for (let i = Math.max(0, Math.ceil((x0 - r) / S)); i <= Math.min(N, (x1 + r) / S); i++) { const k = j * W + i; if (f[k]) f[k] = Math.min(f[k], v(i * S, j * S)); } };
  for (const b of t.buildings) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const r = b.rings[0]; for (let i = 0; i < r.length; i += 2) { x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); y0 = Math.min(y0, r[i + 1]); y1 = Math.max(y1, r[i + 1]); } near(x0, y0, x1, y1, 170, (x, y) => ease(25, 170, Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1)))); }
  for (const e of t.edges) for (let i = 1; i < e.x.length; i++) { const ax = e.x[i - 1] - t.ox, ay = e.y[i - 1] - t.oy, dx = e.x[i] - t.ox - ax, dy = e.y[i] - t.oy - ay, l = dx * dx + dy * dy || 1e-9; near(Math.min(ax, ax + dx), Math.min(ay, ay + dy), Math.max(ax, ax + dx), Math.max(ay, ay + dy), e.hw + 90, (x, y) => { const k = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)); return ease(8, 90, Math.hypot(ax + dx * k - x, ay + dy * k - y) - e.hw); }); }
  return (x: number, y: number) => { const u = Math.max(0, Math.min(N - .001, x / S)), v = Math.max(0, Math.min(N - .001, y / S)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * W + i; return (f[k] * (1 - a) + f[k + 1] * a) * (1 - b) + (f[k + W] * (1 - a) + f[k + W + 1] * a) * b; };
}

/**
 * Ground of a tile with dunes. A coarse cell with sand in it is drawn in cells of 5 m, the others as before.
 * A coarse cell beside a fine one, in this tile or in the next, takes the fine points of the shared side into a fan around its middle. So no point of one cell lies loose on the side of another, and no gap opens.
 * Every height comes from terrainAt, the one the wheels and the camera read.
 */
function sandGround(t: Tile, f: Fine, g: Builder, open: (x: number, y: number) => number) {
  const n = f.n, w = n + 1, s = 1000 / n, side = f.side, per = n / side, cs = 1000 / side, id = new Int32Array(w * w).fill(-1);
  /** Beyond the tile the measured ground of the margin carries the sand of the formula, for the light on the last row. */
  const H = (x: number, y: number) => terrainAt(t, x, y) + (x < 0 || y < 0 || x > 1000 || y > 1000 ? duneAt(t.ox + x, t.oy + y) : 0), rough = (i: number, j: number) => roughAt(t.tx, t.ty, i, j, side);
  const put = (x: number, y: number, d: number) => { const nx = H(x - d, y) - H(x + d, y), ny = H(x, y - d) - H(x, y + d), l = Math.hypot(nx, ny, 2 * d); return g.v(x, terrainAt(t, x, y) - GROUND_DROP, -y, nx / l, 2 * d / l, -ny / l, { uv: [x / 1000, y / 1000], aOpen: [open(x, y)] }); };
  /** A corner between four coarse cells without sand gets its light from the coarse ground, like the corner of the next tile. */
  const V = (i: number, j: number) => { const k = j * w + i; if (id[k] >= 0) return id[k]; const a = i / per, b = j / per, plain = i % per === 0 && j % per === 0 && !rough(a, b) && !rough(a - 1, b) && !rough(a, b - 1) && !rough(a - 1, b - 1); return id[k] = put(i * s, j * s, plain ? cs : s); };
  for (let b = 0; b < side; b++) for (let a = 0; a < side; a++) {
    if (t.skip?.[b * side + a]) continue; const i0 = a * per, j0 = b * per, i1 = i0 + per, j1 = j0 + per;
    if (f.rough[b * side + a]) { for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) g.quad(V(i, j), V(i + 1, j), V(i + 1, j + 1), V(i, j + 1)); continue; }
    const S = rough(a, b - 1), E = rough(a + 1, b), N = rough(a, b + 1), W = rough(a - 1, b); if (!S && !E && !N && !W) { g.quad(V(i0, j0), V(i1, j0), V(i1, j1), V(i0, j1)); continue; }
    // The middle lies on the cut of the cell, so the fan is the same two flat triangles.
    const ring: number[] = [], c = put((a + .5) * cs, (b + .5) * cs, cs);
    for (let i = i0; i < i1; i += S ? 1 : per) ring.push(V(i, j0)); for (let j = j0; j < j1; j += E ? 1 : per) ring.push(V(i1, j)); for (let i = i1; i > i0; i -= N ? 1 : per) ring.push(V(i, j1)); for (let j = j1; j > j0; j -= W ? 1 : per) ring.push(V(i0, j));
    for (let k = 0; k < ring.length; k++) g.i.push(c, ring[k], ring[(k + 1) % ring.length]);
  }
}

function fixWinding(b: Builder) {
  for (let i = 0; i < b.i.length; i += 3) { const [p, q, r] = [b.i[i] * 3, b.i[i + 1] * 3, b.i[i + 2] * 3], P = b.p; const cr = (P[q + 2] - P[p + 2]) * (P[r] - P[p]) - (P[q] - P[p]) * (P[r + 2] - P[p + 2]); if (cr < 0) { const s = b.i[i + 1]; b.i[i + 1] = b.i[i + 2]; b.i[i + 2] = s; } }
}

/** Atlas cells: 0 stop bar, 1 zebra, 2 through, 3 right, 4 through+right, 5 u-turn left, 6 left+right, 7 slight right, 8 yield. Bit 16 mirrors. */
export function arrowTile(l: string[]): number {
  const th = l.includes('through'), r = l.some(x => x === 'right' || x === 'sharp_right'), le = l.some(x => x === 'left' || x === 'sharp_left'), u = l.includes('reverse'), sr = l.includes('slight_right') || l.includes('merge_to_right'), sl = l.includes('slight_left') || l.includes('merge_to_left');
  if (r && le) return 6; if (th && (r || sr)) return 4; if (th && (le || sl)) return 4 | 16; if (r) return 3; if (le) return 3 | 16; if (u) return 5; if (sr) return 7; if (sl) return 7 | 16; return th ? 2 : -1;
}
/** Ground cover painted into one texture per tile. */
export function paintSplat(t: Tile, size: number, green: Uint8Array | null = null): ImageBitmap | null {
/** A bed or a ring of lawn under 8 m wide. The satellite sees 10 m, so it cannot tell that such a strip is dry. */
const slim = (r: Float32Array) => { let a = 0, l = 0; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { a += r[j] * r[i + 1] - r[i] * r[j + 1]; l += Math.hypot(r[i] - r[j], r[i + 1] - r[j + 1]); } return Math.abs(a) < 8 * l; };
  if (typeof OffscreenCanvas === 'undefined') return null;
  const c = new OffscreenCanvas(size, size), g = c.getContext('2d')!, k = size / 1000, dense = t.buildings.length > 120;
  g.fillStyle = dense ? '#a9a59b' : '#cfae7c'; g.fillRect(0, 0, size, size);
  const cover = (p: Tile['ground'][number]) => { g.fillStyle = GROUND[p.k] ?? '#c2a679'; g.beginPath(); for (const r of p.rings) { for (let i = 0; i < r.length; i += 2) i ? g.lineTo(r[i] * k, size - r[i + 1] * k) : g.moveTo(r[0] * k, size - r[1] * k); g.closePath(); } g.fill('evenodd'); }; t.ground.forEach(cover);
  // The verge of a motorway and the ground under its ramps is sand and gravel on the pictures, not paving. Mapped car parks, pitches, parks and water stay.
  g.strokeStyle = '#c9ab7d'; g.lineCap = 'butt'; g.lineJoin = 'round'; for (const e of t.edges) if (e.cls < 2 && !(e.flags & (EF.TUNNEL | EF.COVERED))) { g.lineWidth = 2 * (e.hw + 9) * k; g.beginPath(); for (let i = 0; i < e.x.length; i++) i ? g.lineTo((e.x[i] - t.ox) * k, size - (e.y[i] - t.oy) * k) : g.moveTo((e.x[0] - t.ox) * k, size - (e.y[0] - t.oy) * k); g.stroke(); }
  for (const p of t.ground) if (VERGE.has(p.k)) cover(p);
  // What the satellite measured goes over the labels of the map: first parks without green get dry, then lawns get green. The blades of grass read the same mask.
  // Cars wear the plots between the houses down to sand, see plotLayout.ts. No other ground is as yellow as this, the shader knows the sand lots by it.
  const sand = t.street?.plots?.sand; if (sand) { const q = new OffscreenCanvas(250, 250), h = q.getContext('2d')!, im = h.createImageData(250, 250); for (let j = 0; j < 250; j++) for (let i = 0; i < 250; i++) im.data.set([216, 164, 92, sand[j * 250 + i] * 255], ((249 - j) * 250 + i) * 4); h.putImageData(im, 0, 0); g.drawImage(q, 0, 0, size, size); t.street!.plots!.sand = undefined; }
  const picture = (n: number, rgb: number[], alpha: (i: number, j: number) => number) => { const q = new OffscreenCanvas(n, n), h = q.getContext('2d')!, im = h.createImageData(n, n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = (j * n + i) * 4; im.data[o] = rgb[0]; im.data[o + 1] = rgb[1]; im.data[o + 2] = rgb[2]; im.data[o + 3] = alpha(i, j) * 255; } h.putImageData(im, 0, 0); return q; };
  const lawn = t.street?.lawn; if (green && lawn) {
    const dry = picture(128, [196, 172, 126], (i, j) => .75 * Math.max(0, Math.min(1, (.34 - green[j * 128 + i] / 255) / .2)));
    for (const p of t.ground) if ((p.k === 1 || p.k === 13) && !slim(p.rings[0])) { g.save(); g.beginPath(); for (const r of p.rings) { for (let i = 0; i < r.length; i += 2) i ? g.lineTo(r[i] * k, size - r[i + 1] * k) : g.moveTo(r[0] * k, size - r[1] * k); g.closePath(); } g.clip('evenodd'); g.drawImage(dry, 0, 0, size, size); g.restore(); }
    g.drawImage(picture(500, [109, 138, 69], (i, j) => { const o = (499 - j) * 2 * 1000 + i * 2; return ((lawn[o] === 1 ? 1 : 0) + (lawn[o + 1] === 1 ? 1 : 0) + (lawn[o + 1000] === 1 ? 1 : 0) + (lawn[o + 1001] === 1 ? 1 : 0)) / 4; }), 0, 0, size, size);
  }
  // Paved aprons around buildings ground them in the scene.
  g.strokeStyle = '#a79d8c'; g.lineWidth = 5 * k; g.lineJoin = 'round';
  for (const b of t.buildings) if (b.h > 9) { const r = b.rings[0]; g.beginPath(); for (let i = 0; i < r.length; i += 2) i ? g.lineTo(r[i] * k, size - r[i + 1] * k) : g.moveTo(r[0] * k, size - r[1] * k); g.closePath(); g.stroke(); }
  return c.transferToImageBitmap();
}
/** Ground that stays beside a motorway: water, green, airport, pitch, farm, car park, golf. */ const VERGE = new Set([0, 1, 6, 7, 8, 11, 13]);
const GROUND = ['#2d6f78', '#6d8a45', '#d9bd8b', '#aaa195', '#b8a88f', '#a59a88', '#8e8c88', '#5f8f55', '#8b8d4f', '#b39a74', '#8d7a66', '#6f7072', '#a59b67', '#6b9a48'];
/** Quarters with lanes of sandstone: a point in the mapped ground of each. The outline is OpenStreetMap, the paving an estimate from the look of the place. */
const STONE: readonly [string, number, number][] = [['Al Seef', 381, 2142.2], ['Al Seef east', 893.5, 1780.7], ['Al Fahidi', -37.8, 2140.6], ['Al Fahidi east', 54.8, 2130.3]];
