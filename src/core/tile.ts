import { replaced } from './garage';
import { roundBays } from './bays';
import { type Steps } from './slices';
import { fineGround } from './dunes';
import { BESIDE } from './beside';
import { knownLooks } from './looks';
import { lowGuesses } from './guessed';
import { knownTowers } from './towers';
import { grown } from './tapers';
import { stretch } from './szr';
import type { Edge, Tile, PointObj, Dir } from './types';

const undelta = (d: number[], q: number): Float32Array => {
  const out = new Float32Array(d.length);
  let x = 0, y = 0;
  for (let i = 0; i < d.length; i += 2) { x += d[i]; y += d[i + 1]; out[i] = x / q; out[i + 1] = y / q; }
  return out;
};
const rings = (r: number[][], q: number) => r.map(a => undelta(a, q));
export const parseTurn = (s: string | 0 | undefined): string[][] | null => s ? s.split('|').map(l => l.split(';').filter(t => t && t !== 'none')) : null;

/** Must match the pipeline. Shoulders sit outside the marked lanes. */
export const halfWidth = (cls: number, flags: number, lw: number, lanes: number) =>
  lw * lanes / 2 + (cls < 2 && !(flags & 2) ? 2.2 : cls < 2 || flags & 2 ? 1 : cls < 8 ? .35 : .1);

export function decodeEdge(r: any[], ox: number, oy: number, tile: string): Edge {
  const p: number[] = r[12], n = p.length / 2;
  const x = new Float64Array(n), y = new Float64Array(n), o = new Float32Array(n), s = new Float32Array(n);
  let cx = 0, cy = 0, co = 0;
  for (let i = 0; i < n; i++) {
    cx += p[i * 2]; cy += p[i * 2 + 1]; x[i] = ox + cx / 50; y[i] = oy + cy / 50;
    if (r[13]) { co += r[13][i]; o[i] = co / 50; }
    if (i) s[i] = s[i - 1] + Math.hypot(x[i] - x[i - 1], y[i] - y[i - 1]);
  }
  const lw = r[7] / 100;
  return {
    id: r[0], a: r[1], b: r[2], cls: r[3], flags: r[4], lf: r[5], lb: r[6], lw, speed: r[8], name: r[9], cf: r[10], lev: r[11],
    x, y, o, s, len: s[n - 1], hw: halfWidth(r[3], r[4], lw, r[5] + r[6]), turnF: parseTurn(r[14]), turnB: parseTurn(r[15]),
    trimA: r[16] / 10, trimB: r[17] / 10, src: r[18], date: r[19], tile,
  };
}

/** The map tags a direction for some stops. The rest belong to the drivers who reach the nearer end of a two-way road. */
function stopDir(s: any[], edges: Edge[]): Dir { if (s[3] === 'forward') return 1; const e = edges.find(q => q.id === s[0]); if (!e || !e.lb) return 1; return s[3] === 'backward' || s[1] < e.len / 2 ? -1 : 1; }

/** Tiles beside this one whose roads can reach the slopes, bridges and tunnels here, and those whose roads run through a house or a pavement here (beside.ts). A road belongs to one tile and reaches at most 175 m beyond it. */
export function besideKeys(t: Tile): string[] {
  const r = new Set<string>(), S = 1000; for (const e of t.edges) { /* the walls beside Sheikh Zayed Road stand on the ground, and end where a ramp of the next tile joins */ const part = stretch(e); for (let i = 0; i < e.x.length; i++) if (part || Math.abs(e.o[i]) > .3) { const R = Math.abs(e.o[i]) > .3 ? 175 : 40; const x = e.x[i] - t.ox, y = e.y[i] - t.oy; for (const a of x < R ? x > S - R ? [-1, 0, 1] : [-1, 0] : x > S - R ? [0, 1] : [0]) for (const b of y < R ? [-1, 0] : y > S - R ? [0, 1] : [0]) if (a || b) r.add(`${t.tx + a}_${t.ty + b}`); } }
  for (const k of BESIDE[t.key] ?? []) r.add(k); return [...r];
}
/** The roads of a tile beside this one that reach into it or come near it. */
export const reaching = (t: Tile, other: Tile) => other.edges.filter(e => e.x.some((x, i) => x > t.ox - 200 && x < t.ox + 1200 && e.y[i] > t.oy - 200 && e.y[i] < t.oy + 1200));

export function decodeTile(j: any, size = 1000): Tile {
  const [tx, ty] = j.t, ox = tx * size, oy = ty * size, hn: number = j.hn, key = `${tx}_${ty}`;
  const hm: number = j.hm ?? 0, w = hn + 2 * hm, h = new Float32Array(w * w);
  for (let r = 0; r < w; r++) {
    let v = r ? Math.round(h[(r - 1) * w] * 10) + j.h[r * w] : j.h[0];
    h[r * w] = v / 10;
    for (let c = 1; c < w; c++) { v += j.h[r * w + c]; h[r * w + c] = v / 10; }
  }
  /** Lamps, palms and bus stops stay in metres of the tile. Whoever reads them adds ox and oy. */
  const pts = (a?: number[][]): PointObj[] => (a ?? []).map(p => ({ x: p[0] / 10, y: p[1] / 10, h: p[2] / 100, o: p[3] / 10, k: p[4] }));
  let skip: Uint8Array | null = null;
  if (j.sk) { skip = new Uint8Array((hn - 1) * (hn - 1)); let i = 0; for (const d of j.sk) { i += d; skip[i] = 1; } }
  const gone = new Set<number>(), edges: Edge[] = j.e.map((e: any[]) => decodeEdge(e, ox, oy, key)).filter((e: Edge) => !replaced(e) || !gone.add(e.id));
  const t = knownTowers(lowGuesses(knownLooks<Tile>({
    key, tx, ty, ox, oy, hn, hm, h, fine: size === 1000 ? fineGround(tx, ty, hn, hm, h) : null,
    edges,
    buildings: j.b.map((b: any[]) => {
      const rs = rings(b.slice(5), 10), o = rs[0];
      let minx = 1e9, miny = 1e9, maxx = -1e9, maxy = -1e9;
      for (let i = 0; i < o.length; i += 2) { minx = Math.min(minx, o[i]); maxx = Math.max(maxx, o[i]); miny = Math.min(miny, o[i + 1]); maxy = Math.max(maxy, o[i + 1]); }
      return { h: b[0] / 10, mh: b[1] / 10, kind: b[2], flags: b[3], seed: b[4], rings: rs, minx, miny, maxx, maxy };
    }),
    parts: j.bp.map((b: any[]) => ({ h: b[0] / 10, mh: b[1] / 10, kind: b[2], roof: b[3], rh: b[4] / 10, rings: rings(b.slice(5), 10) })),
    fillets: j.jf.map((r: number[][]) => rings(r, 20)), sidewalks: j.sw.map((r: number[][]) => rings(r, 10)), medians: j.md.map((r: number[][]) => rings(r, 10)),
    ground: j.g.map((r: any[]) => ({ k: r[0], rings: rings(r.slice(1), 5) })),
    water: (j.w ?? []).map((r: any[]) => ({ z: r[0] / 10, rings: rings(r.slice(1), 10) })),
    skip, patch: (j.tp ?? []).map((r: number[][]) => rings(r, 20)),
    lamps: pts(j.p.l), palms: pts(j.p.p), /* the file has the way to the road, the shelter stands along it with its back to the right */ bus: pts(j.p.b).map(p => ({ ...p, h: p.h - Math.PI / 2 })),
    signals: j.sg.map((s: any[]) => ({ id: s[0], x: ox + s[1], y: oy + s[2], r: s[3], phases: s[4], ap: s[5].map((a: number[]) => ({ edge: a[0], dir: a[1] as Dir, s: a[2], phase: a[3] })) })),
    signs: j.ds.map((s: any[]) => ({ from: s[0], to: s[1], node: s[2], labels: s[3], kinds: s[4], exit: s[5] })),
    posts: (j.sx ?? []).map((s: any[]) => ({ x: ox + s[0] / 10, y: oy + s[1] / 10, heading: s[2] / 100, kind: s[3], text: s[4], edge: s[5] })),
    stops: j.st.filter((s: any[]) => !gone.has(s[0])).map((s: any[]) => ({ edge: s[0], s: s[1], kind: s[2], dir: stopDir(s, edges) })), crossings: j.cx.filter((s: any[]) => !gone.has(s[0])).map((s: any[]) => ({ edge: s[0], s: s[1], kind: s[2] })),
    rails: j.rl.map((r: any[]) => ({ k: r[0], line: undelta(r[1], 10) })),
  }, size)), size);
  return size === 1000 ? roundBays(t) : t;
}

export async function gunzip(buf: ArrayBuffer | Uint8Array): Promise<ArrayBuffer> {
  const u = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  // Some servers decompress .gz files on their own. Then the magic bytes are gone.
  if (u[0] !== 0x1f || u[1] !== 0x8b) return u.slice().buffer;
  return new Response(new Blob([u as BlobPart]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

/** Height of the light over the foot by the kind of a lamp: 0 a mast on a street, 1 on a main road, 2 a lantern, where the map has a single lamp. The arm of a mast reaches LAMP_ARM metres along h, over the road. */
export const LAMP_UP: readonly number[] = [7, 10, 5.75], LAMP_ARM = 2.5;
/** The ends of roads where the way on goes back by more than 115 degrees, 1 for the a end, 2 for the b end. A car swings out there. */
function tight(edges: Edge[]) {
  const at = new Map<number, { e: Edge; bit: number; h: number; into: boolean; from: boolean }[]>(), l = new Map<Edge, number>(); for (const e of edges) if (e.cls < 9 && e.x.length > 1) for (const bit of [1, 2]) { const n = e.x.length, u = bit < 2 ? 1 : -1, i = u > 0 ? 0 : n - 1, k = u > 0 ? e.a : e.b; let j = i + u; while (e.x[j + u] !== undefined && Math.abs(e.s[j] - e.s[i]) < 8) j += u; (at.get(k) ?? at.set(k, []).get(k)!).push({ e, bit, h: Math.atan2(e.y[j] - e.y[i], e.x[j] - e.x[i]), into: (bit < 2 ? e.lb : e.lf) > 0, from: (bit < 2 ? e.lf : e.lb) > 0 }); }
  for (const q of at.values()) for (const a of q) for (const b of q) if (a.e !== b.e && a.into && b.from && Math.cos(a.h - b.h) > .42) for (const c of [a, b]) l.set(c.e, (l.get(c.e) ?? 0) | c.bit); return l;
}
/** Lamps, palms and bus stops come from a different source than the lanes, or stand on the ground below a ramp. One that would stand in a road, or reach through the deck of a bridge, is dropped. A bus shelter is moved away from the road first, and a lamp or palm in a tight bend too, so that no bumper meets it. */
export function clearRoads(t: Tile, edges = t.edges): Tile {
  if (!edges.length) return t; let X0 = 1e9, Y0 = 1e9, X1 = -1e9, Y1 = -1e9; for (const l of [t.lamps, t.palms, t.bus]) for (const p of l) { if (p.x < X0) X0 = p.x; if (p.x > X1) X1 = p.x; if (p.y < Y0) Y0 = p.y; if (p.y > Y1) Y1 = p.y; } if (X1 < X0) return t; /* only squares where one of them stands or can be moved to */ const I0 = Math.floor(X0 / 50) - 1, I1 = Math.floor(X1 / 50) + 1, J0 = Math.floor(Y0 / 50) - 1, J1 = Math.floor(Y1 / 50) + 1, cells = new Map<number, Edge[]>(), k = (i: number, j: number) => i * 1000 + j, P = 2, T = tight(edges);
  for (const e of edges) { const s = new Set<number>(), w = e.hw + P + (e.grow ? e.grow[0] + e.grow[2] : 0), c = (v: number) => Math.floor(v / 50); for (let i = 1; i < e.x.length; i++) for (let a = Math.max(I0, c(Math.min(e.x[i], e.x[i - 1]) - t.ox - w)), A = Math.min(I1, c(Math.max(e.x[i], e.x[i - 1]) - t.ox + w)); a <= A; a++) for (let b = Math.max(J0, c(Math.min(e.y[i], e.y[i - 1]) - t.oy - w)), B = Math.min(J1, c(Math.max(e.y[i], e.y[i - 1]) - t.oy + w)); b <= B; b++) s.add(k(a, b)); for (const c of s) (cells.get(c) ?? cells.set(c, []).get(c)!).push(e); }
  /** The way out of the first road that a thing with this radius and height stands in, null when it is free. */
  const out = (p: PointObj, pad: number, top: number, swing = 0): [number, number] | null => { const x = p.x + t.ox, y = p.y + t.oy; for (const e of cells.get(k(Math.floor(p.x / 50), Math.floor(p.y / 50))) ?? []) { const b = swing ? T.get(e) ?? 0 : 0; if (swing && !b) continue; for (let i = 1; i < e.x.length; i++) { const dx = e.x[i] - e.x[i - 1], dy = e.y[i] - e.y[i - 1], u = Math.max(0, Math.min(1, ((x - e.x[i - 1]) * dx + (y - e.y[i - 1]) * dy) / (dx * dx + dy * dy || 1))), qx = x - e.x[i - 1] - dx * u, qy = y - e.y[i - 1] - dy * u, d = Math.hypot(qx, qy), w = e.hw + (e.grow ? Math.max(grown(e, e.s[i - 1]), grown(e, e.s[i])) : 0) + pad, S = e.s[i - 1] + (e.s[i] - e.s[i - 1]) * u, o = e.o[i - 1] + (e.o[i] - e.o[i - 1]) * u - p.o; if (d < w && o > -4.9 && o < top && !(swing && !(b & 1 && S < swing || b & 2 && S > e.len - swing))) return d > .1 ? [qx / d * (w - d + .05), qy / d * (w - d + .05)] : [0, 0]; } } return null; };
  const free = (pad: number, top: (p: PointObj) => number) => (p: PointObj) => { if (out(p, pad, top(p))) return []; let q = p; for (let n = 0; n < 2; n++) { const m = out(q, P, top(p), 14); if (!m) break; q = { ...q, x: q.x + m[0], y: q.y + m[1] }; } return q === p || !out(q, pad, top(p)) ? [q] : []; };
  t.lamps = t.lamps.flatMap(free(.25, p => LAMP_UP[p.k] + .4)); t.palms = t.palms.flatMap(free(.5, () => 9));
  t.bus = t.bus.flatMap(p => { let q = p; for (let n = 0; n < 3; n++) { const m = out(q, 1.35, 3.1); if (!m) return [q]; q = { ...q, x: q.x + m[0], y: q.y + m[1] }; if (Math.hypot(q.x - p.x, q.y - p.y) > 5) break; } return []; }); return t;
}
const boxes = new WeakMap<Tile, number[]>();
/** The world box of a tile with its lamps: a tile also holds the lamps of its roads that run on outside. */
export function reach(q: Tile) { let b = boxes.get(q); if (!b) { b = [q.ox, q.oy, q.ox + 1000, q.oy + 1000]; for (const l of [q.lamps, q.palms, q.bus]) for (const p of l ?? []) { b[0] = Math.min(b[0], q.ox + p.x); b[1] = Math.min(b[1], q.oy + p.y); b[2] = Math.max(b[2], q.ox + p.x); b[3] = Math.max(b[3], q.oy + p.y); } boxes.set(q, b); } return b; }
const roads = new WeakMap<Tile, Float64Array>();
/** The boxes of all roads of a tile with 4 m around: x0, y0, x1, y1. */
function spans(t: Tile) { let r = roads.get(t); if (!r) { r = new Float64Array(t.edges.length * 4); t.edges.forEach((e, n) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < e.x.length; i++) { const x = e.x[i], y = e.y[i]; if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y; } const w = e.hw + 4; r!.set([a - w, b - w, c + w, d + w], n * 4); }); roads.set(t, r); } return r; }
/** The same between tiles: a road that belongs to one tile often runs on through the next one. */
/** At most one of the two looks of a pair of tiles per step. */
export function* clearingNext(tiles: Iterable<Tile>, t: Tile): Steps {
  const into = (l: Tile, q: Tile) => { const B = reach(q), S = spans(l); return l.edges.filter((_, n) => S[n * 4] < B[2] && S[n * 4 + 2] > B[0] && S[n * 4 + 1] < B[3] && S[n * 4 + 3] > B[1]); };
  for (const q of [...tiles]) if (q !== t && Math.abs(q.tx - t.tx) < 4 && Math.abs(q.ty - t.ty) < 4) { const a = into(t, q); if (a.length) { yield; clearRoads(q, a); } const b = into(q, t); if (b.length) { yield; clearRoads(t, b); } }
}
