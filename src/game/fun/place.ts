/**
 * Where the things to do lie, by rule from the map data, the same for every player. The rule runs once, in tests/fun.test.ts, which writes spots.json
 * and checks that the file still follows the map. The order of choice comes from a hash of the road or of the point, so nothing is picked by hand.
 *
 * A spot lies on a public road that can be reached and left (the main part of the road network), outside bridges and tunnels. A parking spot is a painted bay
 * of the street layout that no parked car stands on. The way of a job is planned with the router of the game, so a calm drive takes one to four minutes.
 */
import type { RoadGraph, Snap } from '../../core/graph';
import { EF } from '../../core/types';
import type { PlaceRow } from '../places';
import type { Kind, Point, Spot } from './job';

export const WANT: Record<Kind, number> = { fare: 5, parcel: 4, park: 5, cup: 4 };
export const AREA = { /** metres around a start point */ near: 2200, far: 5000, /** metres between two spots */ apart: 170, /** metres from the start itself */ from: 70, way: [600, 1800] as const, cup: [500, 1500] as const };
export interface Bay { x: number; y: number; h: number; w: number; l: number }

const NO = EF.TUNNEL | EF.BRIDGE | EF.PRIVATE | EF.UNPAVED | EF.COVERED | EF.CLOSED;
export const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0) / 4294967296; };

/** Roads that can be reached from a start and lead back to it, one entry per direction of a road. */
export function connected(g: RoadGraph, from: { x: number; y: number }): Uint8Array {
  const s = g.snap(from.x, from.y)!, start = s.edge * 2 + (s.dir === 1 ? 0 : 1), n = g.m * 2, back: number[][] = Array.from({ length: n }, () => []), out = new Uint8Array(n);
  const next = (a: number) => [...g.outArcs(g.arcEnd(a))].filter(b => b !== (a ^ 1) && !g.banned(a, b));
  const walk = (of: (a: number) => number[]) => { const seen = new Uint8Array(n), todo = [start]; seen[start] = 1; while (todo.length) for (const b of of(todo.pop()!)) if (!seen[b]) { seen[b] = 1; todo.push(b); } return seen; };
  const there = walk(a => { const l = next(a); for (const b of l) back[b].push(a); return l; }), here = walk(a => back[a]);
  for (let a = 0; a < n; a++) out[a] = there[a] & here[a]; return out;
}
/** A point of a public road where a car may stop, or null. */
export function kerb(g: RoadGraph, main: Uint8Array, x: number, y: number, far = 80): Snap | null {
  const s = g.snap(x, y, { radius: 800 }); if (!s || s.d > far) return null; const e = s.edge, c = g.cls[e];
  return c >= 2 && c <= 8 && !(g.flags[e] & (NO | EF.ROUNDABOUT | EF.LINK)) && (main[e * 2] || main[e * 2 + 1]) ? s : null;
}
const NAMED = new Set(['hotel', 'shopping_mall', 'mall', 'museum', 'park', 'hospital', 'metro_station', 'marina', 'beach', 'souk']), CAFE = new Set(['hotel', 'shopping_mall', 'mall', 'museum', 'marina', 'beach']);

export interface Source {
  graph: RoadGraph; main: Uint8Array; places: PlaceRow[]; /** name of the district of a point, three languages */ district(x: number, y: number): [string, string, string];
  /** real cafes with a front on a street, from public/world/shops.json.gz: English and Arabic name, x, y of the door */ cafes?: readonly (readonly [en: string, ar: string, x: number, y: number])[];
  /** painted bays without a car within r of a point, beside a public road */ bays(x: number, y: number, r: number): Bay[];
  /** false where a car would stand inside a house or a landmark */ clear?(x: number, y: number, h: number): boolean;
}

/** The spots of one start point. have = spots that are there already: a neighbour shares them. */
export function spotsFor(src: Source, chip: { x: number; y: number }, have: Spot[], reach = AREA.near): Spot[] {
  const g = src.graph, out: Spot[] = [], all = () => [...have, ...out], d = (p: { x: number; y: number }, x: number, y: number) => Math.hypot(p.x - x, p.y - y);
  const free = (x: number, y: number) => d(chip, x, y) > AREA.from && all().every(s => d(s, x, y) > AREA.apart);
  const count = (k: Kind) => all().filter(s => s.k === k && d(chip, s.x, s.y) < reach).length;
  const road = (s: Snap): [string, string, string] => { const en = g.roadName(s.edge) ?? '', ar = g.roadName(s.edge, 'ar') ?? '', q = src.district(s.x, s.y); return en ? [en, ar || en, en] : q; };
  const way = (a: Snap, x: number, y: number, range: readonly [number, number]) => { const b = kerb(g, src.main, x, y); if (!b || !kerb(g, src.main, Math.round(b.x), Math.round(b.y), 5) || src.clear && !src.clear(Math.round(b.x), Math.round(b.y), 0)) return null; const line = Math.hypot(b.x - a.x, b.y - a.y); if (line > range[1] || line < range[0] * .4) return null; const r = g.routes(a, b, {})[0]; return r && r.length >= range[0] && r.length <= range[1] ? { b, m: Math.round(r.length) } : null; };
  // Road points near the start, in an order that no one chose: one per road, a hash of the road decides.
  const roads: { s: Snap; k: number; far: number }[] = [];
  for (let e = 0; e < g.m; e++) {
    const c = g.cls[e]; if (c < 3 || c > 7 || g.flags[e] & (NO | EF.ROUNDABOUT | EF.LINK) || g.len[e] < 6000 || !(src.main[e * 2] || src.main[e * 2 + 1])) continue;
    const p = g.poly(e * 2), i = p.length >> 2 << 1, x = p[i], y = p[i + 1], far = Math.hypot(x - chip.x, y - chip.y); if (far > reach) continue; const s = g.snap(x, y, { radius: 400 }); if (s && s.edge === e) roads.push({ s, k: hash(`road${e}`), far });
  }
  // The nearer half of the area first, so there is something to do right away.
  roads.sort((a, b) => Math.floor(a.far / (reach / 2)) - Math.floor(b.far / (reach / 2)) || a.k - b.k);
  const dests = src.places.filter(p => NAMED.has(p[4]) && p[0].length < 34 && Math.hypot(p[2] - chip.x, p[3] - chip.y) < reach + AREA.way[1]);
  const used = new Set(all().flatMap(s => s.to.map(t => t[2])));
  /** A named place at a calm drive from a, the same every time for the same point. */
  const named = (a: Snap, salt: string, range: readonly [number, number], kinds = NAMED, skip: string[] = []): { to: Point; m: number; b: Snap } | null => {
    const l = dests.filter(p => kinds.has(p[4]) && !skip.includes(p[0])).map(p => ({ p, k: hash(salt + p[0]) + (used.has(p[0]) ? 1 : 0) })).sort((q, r) => q.k - r.k);
    for (const { p } of l) { const w = way(a, p[2], p[3], range); if (w) { used.add(p[0]); return { to: [Math.round(w.b.x), Math.round(w.b.y), p[0], p[1] || p[0], p[8] || p[0]], m: w.m, b: w.b }; } }
    return null;
  };
  /** Without named places around, a street a calm drive away will do. */
  const street = (a: Snap, salt: string, range: readonly [number, number]) => {
    for (const q of roads.map(q => ({ q, k: hash(salt + q.s.edge) })).sort((u, v) => u.k - v.k).slice(0, 60)) { const w = way(a, q.q.s.x, q.q.s.y, range); if (w) { const n = road(w.b); return { to: [Math.round(w.b.x), Math.round(w.b.y), n[0], n[1], n[2]] as Point, m: w.m, b: w.b }; } } return null;
  };
  const head = (s: Snap) => +g.headingStart(s.edge * 2 + (s.dir === 1 ? 0 : 1)).toFixed(2);
  // Parking first: the bays are where they are.
  const bays = src.bays(chip.x, chip.y, reach).map(b => ({ b, k: hash(`bay${Math.round(b.x)},${Math.round(b.y)}`) })).sort((a, b) => Math.floor(d(chip, a.b.x, a.b.y) / (reach / 2)) - Math.floor(d(chip, b.b.x, b.b.y) / (reach / 2)) || a.k - b.k);
  for (const { b } of bays) {
    if (count('park') >= WANT.park) break; if (!free(b.x, b.y)) continue; if (src.clear && !src.clear(b.x, b.y, b.h)) continue; const s = kerb(g, src.main, b.x, b.y, 25); if (!s || !kerb(g, src.main, +b.x.toFixed(1), +b.y.toFixed(1), 30)) continue;
    const n = road(s); out.push({ id: `park:${Math.round(b.x)},${Math.round(b.y)}`, k: 'park', x: +b.x.toFixed(1), y: +b.y.toFixed(1), h: +b.h.toFixed(3), w: +b.w.toFixed(2), l: +b.l.toFixed(2), at: n, to: [], m: Math.round(Math.max(AREA.way[0], Math.min(AREA.way[1], d(chip, b.x, b.y) * 1.3))) });
  }
  // The coffee comes from a real cafe: the job begins at the kerb in front of its door. Where the map knows none, any road will do.
  const cafes: { s: Snap; at?: [string, string, string] }[] = (src.cafes ?? []).filter(c => c[0] && c[0].length < 30 && d(chip, c[2], c[3]) < reach).map(c => ({ c, k: hash(`cafe${c[0]}${c[2]}`) })).sort((a, b) => Math.floor(d(chip, a.c[2], a.c[3]) / (reach / 2)) - Math.floor(d(chip, b.c[2], b.c[3]) / (reach / 2)) || a.k - b.k).flatMap(({ c }) => { const s = kerb(g, src.main, c[2], c[3], 32); return s ? [{ s, at: [c[0], c[1] || c[0], c[0]] as [string, string, string] }] : []; });
  const from = (k: Kind): { s: Snap; at?: [string, string, string] }[] => k === 'cup' ? [...cafes, ...roads] : roads;
  for (const k of ['fare', 'cup', 'parcel'] as const) for (const { s, at } of from(k)) {
    if (count(k) >= WANT[k]) break; if (!free(s.x, s.y) || !kerb(g, src.main, Math.round(s.x), Math.round(s.y), 30) || src.clear && !src.clear(Math.round(s.x), Math.round(s.y), head(s))) continue; const id = `${k}:${Math.round(s.x)},${Math.round(s.y)}`, range = k === 'cup' ? AREA.cup : AREA.way;
    let to: Point[] = [], m = 0;
    if (k === 'parcel') { const a = named(s, id, [350, 1000]) ?? street(s, id, [350, 1000]); if (!a) continue; const b = named(a.b, id + 2, [300, 900], NAMED, [a.to[2]]) ?? street(a.b, id + 2, [300, 900]); if (!b) continue; to = [a.to, b.to]; m = a.m + b.m; }
    else { const a = named(s, id, range, k === 'cup' ? CAFE : NAMED) ?? street(s, id, range); if (!a) continue; to = [a.to]; m = a.m; }
    out.push({ id, k, x: Math.round(s.x), y: Math.round(s.y), h: head(s), at: at ?? road(s), ...(at && { shop: 1 as const }), to, m });
  }
  return out;
}
