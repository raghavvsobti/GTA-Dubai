import { fineGround } from './dunes';
import { grown } from './tapers';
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

export function decodeTile(j: any, size = 1000): Tile {
  const [tx, ty] = j.t, ox = tx * size, oy = ty * size, hn: number = j.hn, key = `${tx}_${ty}`;
  const hm: number = j.hm ?? 0, w = hn + 2 * hm, h = new Float32Array(w * w);
  for (let r = 0; r < w; r++) {
    let v = r ? Math.round(h[(r - 1) * w] * 10) + j.h[r * w] : j.h[0];
    h[r * w] = v / 10;
    for (let c = 1; c < w; c++) { v += j.h[r * w + c]; h[r * w + c] = v / 10; }
  }
  const pts = (a?: number[][]): PointObj[] => (a ?? []).map(p => ({ x: ox + p[0] / 10, y: oy + p[1] / 10, h: p[2] / 100, o: p[3] / 10, k: p[4] }));
  let skip: Uint8Array | null = null;
  if (j.sk) { skip = new Uint8Array((hn - 1) * (hn - 1)); let i = 0; for (const d of j.sk) { i += d; skip[i] = 1; } }
  const edges: Edge[] = j.e.map((e: any[]) => decodeEdge(e, ox, oy, key));
  return {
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
    lamps: pts(j.p.l), palms: pts(j.p.p), bus: pts(j.p.b),
    signals: j.sg.map((s: any[]) => ({ id: s[0], x: ox + s[1], y: oy + s[2], r: s[3], phases: s[4], ap: s[5].map((a: number[]) => ({ edge: a[0], dir: a[1] as Dir, s: a[2], phase: a[3] })) })),
    signs: j.ds.map((s: any[]) => ({ from: s[0], to: s[1], node: s[2], labels: s[3], kinds: s[4], exit: s[5] })),
    posts: (j.sx ?? []).map((s: any[]) => ({ x: ox + s[0] / 10, y: oy + s[1] / 10, heading: s[2] / 100, kind: s[3], text: s[4], edge: s[5] })),
    stops: j.st.map((s: any[]) => ({ edge: s[0], s: s[1], kind: s[2], dir: stopDir(s, edges) })), crossings: j.cx.map((s: any[]) => ({ edge: s[0], s: s[1], kind: s[2] })),
    rails: j.rl.map((r: any[]) => ({ k: r[0], line: undelta(r[1], 10) })),
  };
}

export async function gunzip(buf: ArrayBuffer | Uint8Array): Promise<ArrayBuffer> {
  const u = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  // Some servers decompress .gz files on their own. Then the magic bytes are gone.
  if (u[0] !== 0x1f || u[1] !== 0x8b) return u.slice().buffer;
  return new Response(new Blob([u as BlobPart]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

/** Lamps and palms come from a different source than the lanes. Drop the ones that would stand on the road. */
export function clearRoads(t: Tile): Tile {
  const cells = new Map<number, Edge[]>(), k = (i: number, j: number) => i * 1000 + j;
  for (const e of t.edges) { const s = new Set<number>(); for (let i = 1; i < e.x.length; i++) for (let a = Math.floor((Math.min(e.x[i], e.x[i - 1]) - t.ox - e.hw) / 50); a <= Math.floor((Math.max(e.x[i], e.x[i - 1]) - t.ox + e.hw) / 50); a++) for (let b = Math.floor((Math.min(e.y[i], e.y[i - 1]) - t.oy - e.hw) / 50); b <= Math.floor((Math.max(e.y[i], e.y[i - 1]) - t.oy + e.hw) / 50); b++) s.add(k(a, b)); for (const c of s) (cells.get(c) ?? cells.set(c, []).get(c)!).push(e); }
  const ok = (p: { x: number; y: number; o: number }, pad: number) => { const x = p.x + t.ox, y = p.y + t.oy; for (const e of cells.get(k(Math.floor(p.x / 50), Math.floor(p.y / 50))) ?? []) for (let i = 1; i < e.x.length; i++) { const dx = e.x[i] - e.x[i - 1], dy = e.y[i] - e.y[i - 1], u = Math.max(0, Math.min(1, ((x - e.x[i - 1]) * dx + (y - e.y[i - 1]) * dy) / (dx * dx + dy * dy || 1))); if (Math.hypot(e.x[i - 1] + dx * u - x, e.y[i - 1] + dy * u - y) < e.hw + (e.grow ? Math.max(grown(e, e.s[i - 1]), grown(e, e.s[i])) : 0) + pad && Math.abs(e.o[i - 1] + (e.o[i] - e.o[i - 1]) * u - p.o) < 2.5) return false; } return true; };
  t.lamps = t.lamps.filter(p => ok(p, .25)); t.palms = t.palms.filter(p => ok(p, .5)); t.bus = t.bus.filter(p => ok(p, .3)); return t;
}
