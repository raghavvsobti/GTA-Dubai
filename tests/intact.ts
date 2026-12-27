import { readdirSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { FENCE } from '../src/render/plotLayout';
import { planGuides, type Names } from '../src/core/guideSigns';
import { layoutLimits, Mount } from '../src/core/limitSigns';
import { MODELS } from '../src/core/models';
import { isAwning, onRoof, onWall, CAR, ITEM, Item } from '../src/core/parked';
import { Side } from '../src/core/roadside';
import { layoutPortal, placeNotice } from '../src/core/salik';
import { signalPost } from '../src/core/signals';
import { taperTile, tapers, halfAt } from '../src/core/tapers';
import { baseOf } from '../src/render/mesh';
import { openHouses } from '../src/core/passages';
import { clearRoads, decodeTile } from '../src/core/tile';
import { EF, type Edge, type Tile } from '../src/core/types';
import { World } from '../src/core/world';
import { layoutStreet } from '../src/render/streetLayout';
import { Tiles, loadGraph } from './util';

/** One thing that stands in a lane, or one road that runs through a house. */
export interface Hit { kind: string; x: number; y: number; edge: number; /** metres inside the outer lane line */ deep: number; note?: string }

const ITEMS = ['date palm', 'washingtonia', 'ghaf', 'neem', 'bougainvillea', 'hedge', 'shrub', 'flowers', 'bin', 'bench', 'feeder', 'bollard', 'meter', 'cone', 'barrier', 'planter', 'roof ac', 'roof tank', 'roof dish', 'name sign', 'awning', 'chiller', 'roof ac pack', 'split unit', 'panel tank', 'drums', 'lift house', 'skylight', 'laundry', 'vents', 'wall unit', 'wall lamp', 'shop board', 'pots', 'rolled awning', 'round awning', 'rain pipe', 'scrub', 'dry grass'];
const inRings = (rs: Float32Array[], x: number, y: number) => { let c = false; for (const r of rs) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > y !== r[j + 1] > y && x < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
const box = (rs: Float32Array[]) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; const r = rs[0]; for (let i = 0; i < r.length; i += 2) { a = Math.min(a, r[i]); c = Math.max(c, r[i]); b = Math.min(b, r[i + 1]); d = Math.max(d, r[i + 1]); } return [a, b, c, d]; };

/** Checks everything that the game puts beside, above and across the roads against every lane, on each level. keys: tiles to check, all when left out. */
export async function audit(keys?: string[], part?: [number, number], told?: (done: number, of: number, hits: Hit[]) => void) {
  const g = await loadGraph(), joints = tapers(g), have = new Set(readdirSync(new URL('../public/world/t/', import.meta.url)).filter(f => f.endsWith('.json.gz')).map(f => f.slice(0, -8))), hits: Hit[] = [], seen: Record<string, number> = {};
  const rail = JSON.parse(gunzipSync(readFileSync(new URL('../public/world/rail.json.gz', import.meta.url))).toString()) as { piers: number[][]; foot: { legs: number[][] }[] }, man = JSON.parse(readFileSync(new URL('../public/world/manifest.json', import.meta.url), 'utf8')); g.setSalik(man.salik ?? []);
  const tiles = new Tiles(joints);
  const B = 4, blocks = new Map<string, string[]>(); for (const k of keys ?? have) { const [x, y] = k.split('_').map(Number), q = `${Math.floor(x / B)}_${Math.floor(y / B)}`; (blocks.get(q) ?? blocks.set(q, []).get(q)!).push(k); }
  let list = [...blocks].sort((a, b) => { const [p, q] = a[0].split('_').map(Number), [r, s] = b[0].split('_').map(Number); return p - r || q - s; }); if (part) list = list.filter((_, i) => i % part[1] === part[0]);
  for (const [block, own] of list) {
    const w = tiles.world(own, true), mine = new Set(own); w.side.graph = g;
    /** Lanes at a point where something of radius r reaches from z0 to z1. */
    const lane = (kind: string, x: number, y: number, r: number, z0: number, z1: number, note = '', skip?: (e: Edge) => boolean) => {
      if (!mine.has(`${Math.floor(x / 1000)}_${Math.floor(y / 1000)}`)) return; seen[kind] = (seen[kind] ?? 0) + 1;
      for (const e of w.edgesNear(x, y)) { if (e.cls >= 9 && !(e.flags & EF.RACEWAY) || skip?.(e)) continue; const p = w.project(e, x, y); if (p.over > .3) continue; const half = (e.lf + e.lb) * e.lw / 2 + (halfAt(e, p.s, p.lat) - e.hw), deep = half + r - Math.abs(p.lat); if (deep < .05) continue; const z = w.centreZ(e, p.i, p.t); if (z0 > z + 2.4 || z1 < z + .3) continue; hits.push({ kind, x, y, edge: e.id, deep, note: `${note}cls ${e.cls} o ${p.o.toFixed(1)} foot ${(z0 - z).toFixed(1)}` }); return; }
    };
    for (const k of own) {
      const t = w.tiles.get(k)!; if (!t.edges.length && !t.street) continue; const X = t.ox, Y = t.oy;
      if (t.street) {
        const { items, cars, plots } = t.street as typeof t.street & { plots?: { fence: Float32Array } };
        for (let i = 0; i < items.n; i++) if (!items.off[i]) { const d = items.d, o = i * ITEM, n = d[o + 5]; if (onRoof(n)) continue; const r = onWall(n) ? 0 : n <= Item.NEEM ? .25 : n === Item.HEDGE || n === Item.FLOWERS ? .3 : .15, up = isAwning(n) ? 2.6 : 0; lane(ITEMS[n], X + d[o], Y + d[o + 1], r, d[o + 2] + up, d[o + 2] + up + 1); }
        for (let i = 0; i < cars.n; i++) if (!cars.off[i]) { const d = cars.d, o = i * CAR, m = MODELS[d[o + 5]]; const n = hits.length; const c = Math.cos(d[o + 3]), q = Math.sin(d[o + 3]); for (const [u, v] of [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1], [0, 1], [0, -1]]) { lane('parked car', X + d[o] + c * u * m.len / 2 - q * v * m.wid / 2, Y + d[o + 1] + q * u * m.len / 2 + c * v * m.wid / 2, 0, d[o + 2], d[o + 2] + 1.4); if (hits.length > n) break; } }
        const f = plots?.fence; if (f) for (let i = 0; i < f.length; i += FENCE) for (const s of [-2.4, -1.2, 0, 1.2, 2.4]) lane('plot fence', X + f[i] + Math.cos(f[i + 3]) * s, Y + f[i + 1] + Math.sin(f[i + 3]) * s, 0, f[i + 2], f[i + 2] + 2);
      }
      for (const [kind, l, r] of [['lamp', t.lamps, .12], ['palm of the map', t.palms, .25], ['bus shelter', t.bus, .5]] as const) for (const p of l) { const x = X + p.x, y = Y + p.y, z = w.terrain(x, y) + p.o; if (kind === 'lamp' && w.side.replaced(p, X, Y)) continue; if (kind === 'bus shelter') for (const s of [-1.8, 0, 1.8]) lane(kind, x + Math.cos(p.h) * s, y + Math.sin(p.h) * s, r, z, z + 2.5); else lane(kind, x, y, r, z, z + 6); }
      for (const c of t.signals) for (const a of c.ap) { const e = w.edges.get(a.edge); if (e) { const p = signalPost(w, e, a.dir, a.s); lane('signal post', p.x, p.y, .1, p.z, p.z + 5); } }
      for (const b of t.buildings) for (let i = 0, l = b.posts ?? []; i < l.length; i += 2) { const x = X + l[i], y = Y + l[i + 1], z = w.terrain(x, y); lane('post of an open roof', x, y, .14, z, z + 3); }
      for (const q of t.posts ?? []) { const z = w.terrain(q.x, q.y); lane('sign of a correction', q.x, q.y, .05, z, z + 2.5); }
      for (const q of layoutLimits(w, t)) if (q.mount !== Mount.CEILING) lane('speed limit post', q.x, q.y, .05, q.z, q.z + 2.5);
      for (const e of t.edges) {
        const v = w.side.of(e);
        for (const r of v.rows) for (let i = 3; i < r.p.length; i += 3) for (const u of [0, .5, 1]) { const p = [0, 1, 2].map(j => r.p[i - 3 + j] + (r.p[i + j] - r.p[i - 3 + j]) * u); lane(r.kind === Side.STEEL ? 'steel rail' : r.kind === Side.TUBE ? 'wall between tubes' : 'concrete barrier', p[0], p[1], .05, p[2], p[2] + .8); }
        for (const f of v.fence) for (let i = 0; i < f.length; i += 3) lane('median fence', f[i], f[i + 1], .05, f[i + 2], f[i + 2] + 1.8);
        for (const m of v.masts) lane('tall lamp', m.x, m.y, .2, m.z, m.z + 9); for (const c of v.columns) lane('bridge column', c.x, c.y, .85, c.g, c.z); for (let i = 0; i < v.flex.length; i += 3) lane('flexible post', v.flex[i], v.flex[i + 1], 0, v.flex[i + 2], v.flex[i + 2] + 1);
        // Houses, raised medians and pavements across a lane.
        const lanes = (e.lf + e.lb) * e.lw / 2, half = lanes - .35; if (e.cls >= 9 && !(e.flags & EF.RACEWAY) || half < .5 || e.len < 2.5) continue; const n = Math.max(1, Math.ceil((e.len - 2) / 2)), L = Math.max(1, Math.ceil(half / .8)), worst = new Map<string, Hit & { n: number }>();
        const note = (kind: string, x: number, y: number, lat: number, why: string) => { const deep = lanes - Math.abs(lat), q = worst.get(kind); if (q) { q.n++; if (deep > q.deep) Object.assign(q, { x, y, deep, note: why }); } else worst.set(kind, { kind, x, y, edge: e.id, deep, note: why, n: 1 }); };
        for (let i = 0; i <= n; i++) for (let j = -L; j <= L; j++) {
          const lat = half * j / L, p = w.at(e, 1, 1 + (e.len - 2) * i / n, lat), q = w.tiles.get(`${Math.floor(p.x / 1000)}_${Math.floor(p.y / 1000)}`); if (!q) continue;
          for (const { t: o, b } of near(w, p.x, p.y)) { const g0 = w.terrain(p.x, p.y) + b.mh; if (g0 > p.z + 3 || w.terrain(p.x, p.y) + b.h < p.z + .4 || !inRings(b.rings, p.x - o.ox, p.y - o.oy)) continue; if (b.gate?.roads.some(r => r.id === e.id) && baseOf(b, o) + b.gate.hi > p.z + 4.2) { seen['road in a passage'] = (seen['road in a passage'] ?? 0) + 1; continue; } note(b.kind === 9 || b.flags & 4 ? 'road through a landmark model' : e.flags & (EF.TUNNEL | EF.COVERED) ? 'road marked as covered in a house' : b.kind === 11 ? 'road under an open roof' : 'road through a house', p.x, p.y, lat, `cls ${e.cls} lev ${e.lev} o ${p.o.toFixed(1)} house kind ${b.kind} h ${b.h} mh ${b.mh}`); break; }
          if (p.o < 3 && !(e.flags & (EF.TUNNEL | EF.COVERED))) for (const q of w.edgesNear(p.x, p.y)) { if (q === e || q.cls >= 9) continue; const r = w.project(q, p.x, p.y), up = w.centreZ(q, r.i, r.t) - p.z; if (r.over > .3 || up < .7 || up > 3.4 || Math.abs(r.lat) > q.hw || q.flags & EF.TUNNEL) continue; note('deck of another road too low above the lane', p.x, p.y, lat, `other ${q.id} up ${up.toFixed(1)}`); break; }
        }
        for (const q of worst.values()) hits.push({ ...q, note: `${q.note} points ${q.n}` });
      }
    }
    for (const G of planGuides(w, g.names as unknown as Names, [])) for (const p of G.posts) lane(`post of a ${G.kind === 'post' ? 'direction sign' : 'gantry'}`, G.x + Math.sin(G.h) * p.lat, G.y - Math.cos(G.h) * p.lat, .12, p.z, p.z + 5);
    for (const q of g.gantries) { const p = layoutPortal(w, q); if (p) for (const l of p.legs) lane('leg of a toll gate', q.x + Math.sin(q.h) * l.lat, q.y - Math.cos(q.h) * l.lat, .28, l.z, l.z + 6); }
    void placeNotice;
    for (const s of w.side.fuel.near(own.length ? w.tiles.get(own[0])!.ox + 500 : 0, own.length ? w.tiles.get(own[0])!.oy + 500 : 0, 9000)) { for (const c of s.columns) lane('column of a petrol station', c[0], c[1], .25, s.z, s.z + 5); for (const p of s.pumps) for (const k of [-2.2, -1, 0, 1, 2.2]) lane('petrol pump', p[0] - Math.sin(s.h) * k, p[1] + Math.cos(s.h) * k, .4, s.z, s.z + 2); if (s.sign) for (const k of [-1.3, 0, 1.3]) lane('sign of a petrol station', s.sign.x - Math.sin(s.sign.h) * k, s.sign.y + Math.cos(s.sign.h) * k, .3, s.sign.z, s.sign.z + 9); }
    for (const [x, y, z, h, k, a, b, g0] of rail.piers) for (const o of k === 3 ? [a, -b] : [b]) lane(k === 3 ? 'metro column beside the road' : 'metro column', x - Math.sin(h) * o, y + Math.cos(h) * o, k === 2 ? .7 : 1, g0, z); for (const f of rail.foot) for (const l of f.legs) lane('leg of a footbridge', l[0], l[1], .4, w.terrain(l[0], l[1]), w.terrain(l[0], l[1]) + 5);
    told?.(list.findIndex(q => q[0] === block) + 1, list.length, hits);
  }
  return { hits, seen };
}
const near = (w: World, x: number, y: number) => { const l: { t: Tile; b: Tile['buildings'][number] }[] = []; for (const t of w.tiles.values()) if (x > t.ox - 300 && x < t.ox + 1300 && y > t.oy - 300 && y < t.oy + 1300) { const c = grid(t).get(Math.floor((x - t.ox) / 50) * 1000 + Math.floor((y - t.oy) / 50)); if (c) for (const b of c) if (x - t.ox > b.minx && x - t.ox < b.maxx && y - t.oy > b.miny && y - t.oy < b.maxy) l.push({ t, b }); } return l; };
const grids = new WeakMap<Tile, Map<number, Tile['buildings']>>(), grid = (t: Tile) => { let m = grids.get(t); if (!m) { grids.set(t, m = new Map()); for (const b of t.buildings) for (let i = Math.floor(b.minx / 50); i <= Math.floor(b.maxx / 50); i++) for (let j = Math.floor(b.miny / 50); j <= Math.floor(b.maxy / 50); j++) (m.get(i * 1000 + j) ?? m.set(i * 1000 + j, []).get(i * 1000 + j)!).push(b); } return m; };
type Box = [number[], Float32Array[]]; const kerbed = new WeakMap<Tile, [Box[], Box[]]>(), kerbs = (t: Tile) => { let k = kerbed.get(t); if (!k) kerbed.set(t, k = [t.sidewalks.map(r => [box(r), r] as Box), t.medians.map(r => [box(r), r] as Box)]); return k; };
