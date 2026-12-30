import { fenced } from './gardens';
import { hyp, steady } from './hyp';
import { EF, type Crossing, type Dir, type Edge, type Tile } from './types';
import { Item, SOLID } from './parked';
import { packPavement, Slab } from './pavement';
import { inside } from './vehicle';
import { walled } from './roadside';
import { daily, type Daily } from './daily';
import { halfAt } from './tapers';
import type { World } from './world';
import { toLocal } from './geo';
import { scene, type Pavement } from './life';

/** One person on foot. `lat` is metres to the right of the road's middle, `s` metres along it. While `cross` is set: waitT >= 0 stands at the kerb, waitT < 0 walks over to `to`. */
export interface Ped { /** seconds not walked yet, seconds walked in this step, and whether the height is known while standing */ lag?: number; went?: number; sure?: boolean; /** last step in which this person was there */ seen?: number; /** light of street lamps and shop windows here at night, 0 to 1 */ lit?: number; x: number; y: number; z: number; h: number; variant: number; v: number; phase: number; cross: Crossing | null; e: Edge; lat: number; to: number; s: number; dir: 1 | -1; waitT: number; /** the crossing used last */ last: Crossing | null;
  /** 0 to 1: track on the own half of the pavement, 1 is the outermost to the right */ own: number; /** speed now, slower than v behind somebody */ now: number; /** what a person does who does not walk: talk, listen, phone, text, look, sit */ clip?: string; /** seconds left to stand, 0 = walks */ still: number; /** walks beside this person */ mate: Ped | null; slot: number; bag: boolean; /** Gangster mode: carries a pistol (1) or a short long gun (2) */ gun?: 1 | 2; /** sits on this bench */ seat?: string; /** hit by a car or jumping: core/knock.ts moves them */ down?: boolean; /** a way to walk of its own, see render/models/gaits.ts */ way?: string; row?: number; /** points of the body and the ground under it, while down */ doll?: Float32Array; base?: number; /** seconds since this person has seen a car coming */ warn?: number;
  /** metres to the next look at a window or phone */ next: number; /** place across the pavement a person heads for, metres from the kerb, and seconds until the next look around */ want: number; think: number; /** a group in one line, seconds */ file: number; /** held up, seconds */ held: number; /** people who walk beside this one */ n: number; /** a child */ kid?: boolean; /** one of a family with a child: no car knocks them over */ kin?: boolean; /** clothes and figure of its own, see render/models/peds.ts */ dye?: { top: number[]; low: number[]; skin?: number }; figure?: number; cap?: boolean; /** nothing frightens this one, see core/moodsPeople.ts */ firm?: boolean; /** what somebody of core/daily.ts is out for */ role?: string; /** footprints of one who leads, the newest first */ trail?: number[] }
/** What people need to know about the cars. */
export interface Cars { clear(q: Ped): boolean }

/** How busy the pavements are by area, a design choice: lon, lat, radius m, share. Old town, Downtown and the Marina are full of people, industrial areas are nearly empty on foot. */
const CROWD: [x: number, y: number, r: number, k: number][] = ([[55.3035, 25.2455, 1000, 1], [55.2965, 25.258, 1000, 1], [55.309, 25.271, 1400, 1], [55.3205, 25.259, 1000, 1], [55.275, 25.232, 900, .85], [55.276, 25.195, 1100, 1], [55.28, 25.212, 700, .75], [55.262, 25.207, 500, .8], [55.14, 25.08, 1300, 1], [55.133, 25.077, 1000, 1], [55.228, 25.138, 3000, .12], [55.365, 25.18, 2300, .12], [55.385, 25.285, 1200, .2], [55.365, 25.235, 900, .3], [55.17, 25, 3500, .15], [55.06, 24.99, 8000, .12]] as const).map(([a, b, r, k]) => [...toLocal(a, b), r, k]);
export function crowd(x: number, y: number): number { let k = .4; for (const [a, b, r, f] of CROWD) if ((x - a) ** 2 + (y - b) ** 2 < r * r) k = k === .4 || f > k ? f : k; return k; }
/** Room that things on the pavement take from people: radius, half length of long things, and 1 where the length lies across the heading. */
const ROOM: Partial<Record<number, readonly [number, number, number]>> = { [Item.DATE_PALM]: [.3, 0, 0], [Item.WASHINGTONIA]: [.26, 0, 0], [Item.GHAF]: [.22, 0, 0], [Item.NEEM]: [.22, 0, 0], [Item.BOUGAINVILLEA]: [.5, 0, 0], [Item.HEDGE]: [.43, .6, 0], [Item.SHRUB]: [.42, 0, 0], [Item.FLOWERS]: [.45, .56, 0], [Item.BIN]: [.32, 0, 0], [Item.BED]: [.8, .5, 0], [Item.KIOSK]: [1.3, .3, 0], [Item.BENCH]: [.3, .62, 1], [Item.FEEDER]: [.3, .36, 1], [Item.BOLLARD]: [.1, 0, 0], [Item.METER]: [.24, 0, 0], [Item.CONE]: [.2, 0, 0], [Item.BARRIER]: [.25, .76, 0], [Item.PLANTER]: [.6, 0, 0], [Item.NAME_SIGN]: [.06, 0, 0] };
/** Two to four people who talk: metres along the street and towards the kerb. They stand in part of a circle that is open to one side, with room for all. */
function ring(free: number, r: () => number): [number, number][] { const u = r(), t = (r() - .5) * .1; if (free > 2.35 && u < .3) return [[-.66, .1], [.62, .06], [-.42 + t, .92], [.40 + t, .98]]; if (free > 1.85 && u < .72) return [[-.54, .02 + r() * .12], [.52, .1], [t * 3, .84]]; return [[-.44, r() * .08], [.44, .04 + r() * .14]]; }
const STEP = 1, /** half a person with room to breathe */ BODY = .36, /** two people side by side, shoulder to shoulder */ PAIR = .62, /** radians a step cycle turns per metre */ PER_M = 4.4, /** seconds in which a bunch steps onto a crossing, and seconds for the cars after it */ BUNCH = 3, REST = 9, /** open ground lies this much under the terrain, see mesh.ts */ BELOW = .12;
const part = (u: number) => u - Math.floor(u), hash = (i: number, j: number) => part(Math.sin(i * 127.1 + j * 311.7) * 43758.5453), clamp = (v: number, a: number, b: number) => v < a ? a : v > b ? b : v;
/** People come in clusters with quiet stretches between: smooth noise of the place, 0 to 1. */
const busy = (x: number, y: number) => { const u = x / 24, v = y / 24, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g); return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b; };
interface Disc { x: number; y: number; r: number }
/** Free strip of the pavement at one metre of a road: from and to in metres beyond the kerb, for the middle of a person. */
export interface Span { a: number; b: number; near: Disc[] }

/** People on the pavements. They walk along houses, round corners and over crossings, alone and in groups, and never through walls, parked cars, street furniture or traffic. */
export class Walkers {
  peds: Ped[] = []; private side = new Map<number, (Span | null | undefined)[]>(); private cx = new Map<number, Crossing[]>(); private tiles = new Map<string, Tile>(); private kb = new Map<Crossing, boolean>(); private pave = new Map<string, Map<number, Slab[]>>(); private rev = -1;
  private rnd: () => number;
  /** there are figures of children: families may come */ families = false; /** Gangster mode: no child is in the street, whatever the figures allow */ grown = false;
  /** One number of the traffic starts an own row of random numbers, so that people do not change what the cars do. */
  constructor(private w: World, first: () => number) { let a = Math.floor(first() * 4294967296); this.rnd = () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  private sync() {
    const T = this.w.tiles; let same = T.size === this.tiles.size && this.rev === this.w.parked.rev; if (same) for (const [k, t] of T) if (this.tiles.get(k) !== t) { same = false; break; } if (same) return; this.tiles = new Map(T); const p = this.w.parked, far = this.rev < 0 ? null : p.tiles(this.rev); this.cx.clear(); this.lit.clear();
    /* what was worked out for a road stays when nothing near it changed */ if (!far) { this.side.clear(); this.kb.clear(); } else { const gone = new Map<number, boolean>(), moved = (id: number) => { let v = gone.get(id); if (v === undefined) { const e = this.w.edges.get(id), n = e?.x.length ?? 0; v = !e; for (let i = 1; e && i < n && !v; i++) v = p.since(this.rev, (e.x[i] + e.x[i - 1]) / 2, (e.y[i] + e.y[i - 1]) / 2, Math.max(Math.abs(e.x[i] - e.x[i - 1]), Math.abs(e.y[i] - e.y[i - 1])) / 2 + 20); gone.set(id, v); } return v; }; for (const k of this.side.keys()) if (moved(k >> 1)) this.side.delete(k); for (const c of this.kb.keys()) if (moved(c.edge)) this.kb.delete(c); } this.rev = p.rev; for (const k of this.pave.keys()) if (!T.has(k)) this.pave.delete(k);
    for (const t of T.values()) for (const c of t.crossings) { const l = this.cx.get(c.edge); if (l) l.push(c); else this.cx.set(c.edge, [c]); }
  }
  /** Paved shapes near a place, in a grid of 40 m. */
  private paving(x: number, y: number): { t: Tile; l: Slab[] } | null {
    const t = this.w.tiles.get(`${Math.floor(x / 1000)}_${Math.floor(y / 1000)}`); if (!t) return null; let g = this.pave.get(t.key);
    if (!g) { this.pave.set(t.key, g = new Map()); const p = t.pave ?? packPavement(t.sidewalks); for (let q = 0; q < p.shape.length - 1; q++) { const r = new Slab(p, q), [a, b, c, d] = r.box; for (let i = Math.floor(a / 40); i <= Math.floor(c / 40); i++) for (let j = Math.floor(b / 40); j <= Math.floor(d / 40); j++) { const k = i * 1000 + j, l = g.get(k); if (l) l.push(r); else g.set(k, [r]); } } }
    return { t, l: g.get(Math.floor((x - t.ox) / 40) * 1000 + Math.floor((y - t.oy) / 40)) ?? [] };
  }
  /** Light at night: street lamps stand 9 m high, shop windows shine a few metres out of the wall. */
  private light(q: Ped): number {
    const t = this.w.tiles.get(`${Math.floor(q.x / 1000)}_${Math.floor(q.y / 1000)}`); if (!t) return .4; const x = q.x - t.ox, y = q.y - t.oy; let l = 0, wall = 7; for (const p of t.lamps) { const u = p.x - x, v = p.y - y; if (Math.abs(u) < 30 && Math.abs(v) < 30) l = Math.max(l, (1 + (u * u + v * v) / 90) ** -1.2); }
    for (const { t: k, b } of this.w.buildingsNear(q.x, q.y)) { if (b.h < 6) continue; const r = b.rings[0], a = q.x - k.ox, c = q.y - k.oy; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const dx = r[i] - r[j], dy = r[i + 1] - r[j + 1], u = clamp(((a - r[j]) * dx + (c - r[j + 1]) * dy) / (dx * dx + dy * dy || 1), 0, 1); wall = Math.min(wall, hyp(r[j] + dx * u - a, r[j + 1] + dy * u - c)); } } return Math.min(1, .3 + .55 * l + .5 * (1 - wall / 7));
  }
  /** Height of what is drawn under a person: paving, road or open ground. */
  private under(q: Ped): number {
    const g = this.paving(q.x, q.y); if (!g) return q.z; let z = -1e9; for (const s of g.l) { const h = s.height(q.x - g.t.ox, q.y - g.t.oy); if (h !== null && h > z) z = h; } if (z > -1e9) return z; if (!g.t.pave?.z.length) return q.z;
    const c = this.w.project(q.e, q.x, q.y), at = this.w.at(q.e, 1, c.s, c.lat), h = halfAt(q.e, c.s, c.lat); if (c.over < .3 && Math.abs(c.lat) < h + .05) return at.z;
    for (const e of this.w.edgesNear(q.x, q.y)) { const p = this.w.project(e, q.x, q.y); if (p.over < .3 && Math.abs(p.lat) < halfAt(e, p.s, p.lat) + .1) { const o = this.w.at(e, 1, p.s, p.lat).z; if (Math.abs(o - q.z) < 1.5) return o; } } return this.w.terrain(q.x, q.y) - BELOW;
  }
  /** What stands on the ground here and is in the way of a person on foot, as round spots. */
  solids(x: number, y: number, r: number): Disc[] {
    const l: Disc[] = [], add = (px: number, py: number, q: number) => { if (Math.abs(px - x) < r + q && Math.abs(py - y) < r + q) l.push({ x: px, y: py, r: q }); }, row = (px: number, py: number, h: number, half: number, q: number) => { const n = Math.max(1, Math.ceil(half / q)); for (let i = -n; i <= n; i++) add(px + Math.cos(h) * half * i / n, py + Math.sin(h) * half * i / n, q); };
    this.w.parked.each('items', x, y, r + 1, (t, d, o) => { const [q, half, across] = ROOM[d[o + 5]] ?? [SOLID[d[o + 5]] ?? 0, 0, 0]; if (!q) return; const px = t.ox + d[o], py = t.oy + d[o + 1]; if (Math.abs(px - x) > r + 2 || Math.abs(py - y) > r + 2) return; const k = across ? 1 : Math.max(.7, d[o + 4]); if (half) row(px, py, d[o + 3] + (across ? Math.PI / 2 : 0), half, q); else add(px, py, q * k); });
    for (const t of [this.w.tiles.get(`${Math.floor(x / 1000)}_${Math.floor(y / 1000)}`)]) if (t) { for (const p of t.lamps) add(t.ox + p.x, t.oy + p.y, .16); for (const p of t.bus) if (Math.abs(t.ox + p.x - x) < r + 4 && Math.abs(t.oy + p.y - y) < r + 4) row(t.ox + p.x, t.oy + p.y, p.h, 1.7, .7); for (const p of t.posts ?? []) add(t.ox + p.x, t.oy + p.y, .1); for (const c of t.signals) for (const a of c.ap) { const e = this.w.edges.get(a.edge); if (!e || hyp(c.x - x, c.y - y) > c.r + 40) continue; const p = this.w.at(e, a.dir, a.s, e.hw + .9); add(p.x, p.y, .14); } }
    return l;
  }
  /** Nobody stands here: a road, a wall, a parked car or a post. */
  private taken(x: number, y: number, z: number, pad = .15): boolean {
    for (const e of this.w.edgesNear(x, y)) { if (e.cls > 7) continue; const p = this.w.project(e, x, y); if (Math.abs(p.lat) < halfAt(e, p.s, p.lat) + pad && p.over < .3 && Math.abs(this.w.at(e, 1, p.s, p.lat).z - z) < 2.5) return true; }
    for (const { t, b } of this.w.buildingsNear(x, y)) for (const [i, j] of [[0, 0], [.4, 0], [-.4, 0], [0, .4], [0, -.4]]) if (inside(b.rings[0], x + i - t.ox, y + j - t.oy)) return true; if (fenced(this.w.tiles, x, y, .35) || this.w.parked.blocked(x, y, .5)) return true; for (const d of this.solids(x, y, .4)) if (hyp(d.x - x, d.y - y) < d.r + BODY) return true; return false;
  }
  /** The free strip at sample i, null where there is none. Looked up once. */
  span(e: Edge, sd: number, i: number): Span | null {
    const n = Math.floor(e.len / STEP) + 1; if (i < 0 || i >= n) return null; const k = e.id * 2 + (sd > 0 ? 0 : 1); let l = this.side.get(k); if (!l) this.side.set(k, l = new Array<undefined>(n)); const c = l[i]; if (c !== undefined) return c; return l[i] = this.look(e, sd, i * STEP);
  }
  private look(e: Edge, sd: number, s: number): Span | null {
    const w = this.w, h = halfAt(e, s, sd), p = w.at(e, 1, s, sd * h), q = w.at(e, 1, s, sd * (h + 1)), nx = q.x - p.x, ny = q.y - p.y, tx = -ny, ty = nx, g = this.paving(p.x + nx, p.y + ny); if (!g) return null;
    // Where a line from the kerb meets a shape: metres from the kerb, in order.
    const hits = (r: ArrayLike<number>, ox: number, oy: number, u: number, out: number[]) => { const X = p.x + tx * u - ox, Y = p.y + ty * u - oy; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const a = (r[j] - X) * tx + (r[j + 1] - Y) * ty, b = (r[i] - X) * tx + (r[i + 1] - Y) * ty; if (a > 0 !== b > 0) { const f = a / (a - b); out.push((r[j] + (r[i] - r[j]) * f - X) * nx + (r[j + 1] + (r[i + 1] - r[j + 1]) * f - Y) * ny); } } };
    let a = 0, b = 0; for (const r of g.l) { if (!r.walk) continue; const x: number[] = []; for (const o of r.rings) hits(o, g.t.ox, g.t.oy, 0, x); x.sort((u, v) => u - v); for (let i = 0; i + 1 < x.length; i += 2) if (x[i] < 1.3 && x[i + 1] > .9 && x[i + 1] - x[i] > b - a) { a = Math.max(0, x[i]); b = x[i + 1]; } } if (b - a < 1.05) return null;
    a += .38; /* beside the row of stones at the far edge, not on it: 17 cm, see mesh.ts */ b = Math.min(b - .18, 5.5); const near = this.solids(p.x + nx * (a + b) / 2, p.y + ny * (a + b) / 2, (b - a) / 2 + 1.2), seen = new Set<unknown>();
    for (const o of [.5, 3]) for (const { t, b: B } of w.buildingsNear(p.x + nx * o, p.y + ny * o)) { if (seen.has(B)) continue; seen.add(B); for (const u of [-.5, 0, .5]) { const x: number[] = []; hits(B.rings[0], t.ox, t.oy, u, x); let behind = 0; for (const v of x) if (v > -.2) b = Math.min(b, v - .42); else behind++; if (behind % 2) return null; } }
    const cut: [number, number][] = [], disc = (x: number, y: number, r: number) => { const u = (x - p.x) * tx + (y - p.y) * ty, v = (x - p.x) * nx + (y - p.y) * ny, /* on the outside of a bend one step along the road is a longer one here */ to = clamp(s + Math.sign(u) * STEP * .55, 0, e.len), o = w.at(e, 1, to, sd * (h + v)), d = Math.max(0, Math.abs(u) - Math.max(STEP * .55, Math.abs((o.x - p.x) * tx + (o.y - p.y) * ty))); if (d < r) { const m = Math.sqrt(r * r - d * d); cut.push([v - m, v + m]); } };
    for (const d of near) disc(d.x, d.y, d.r + BODY + .02); for (const c of w.parked.cars(p.x + nx * 1.5, p.y + ny * 1.5, 7)) { const m = c.len / 2 - c.wid / 2; for (let k = -3; k <= 3; k++) disc(c.x + Math.cos(c.h) * m * k / 3, c.y + Math.sin(c.h) * m * k / 3, c.wid / 2 + .3); }
    for (const f of w.edgesNear(p.x + nx * 1.5, p.y + ny * 1.5)) if (f !== e && f.cls <= 7) for (let o = a; o <= b + .1; o += .3) { const X = p.x + nx * o, Y = p.y + ny * o, k = w.project(f, X, Y); if (Math.abs(k.lat) < halfAt(f, k.s, k.lat) + .3 && k.over < .3 && Math.abs(w.at(f, 1, k.s, k.lat).z - p.z) < 2.5) cut.push([o - .16, o + .16]); }
    cut.sort((u, v) => u[0] - v[0]); let best: Span | null = null, at = a; for (const [u, v] of [...cut, [b, b] as [number, number]]) { const end = Math.min(u, b); if (end - at >= .58 && (!best || end - at > best.b - best.a + .01)) best = { a: at, b: end, near }; if (v > at) at = v; } return best;
  }
  private linked(p: Span | null, q: Span | null) { return !!p && !!q && Math.min(p.b, q.b) - Math.max(p.a, q.a) > .12; }
  /** The strip goes on for ten metres or more round here, without a gap or a jump to the side. On a shorter piece people would only turn round and round. */
  private room(e: Edge, sd: number, i: number, most = 10): boolean { let n = 0; if (this.span(e, sd, i)) for (const d of [1, -1]) for (let k = i; n < most && this.linked(this.span(e, sd, k), this.span(e, sd, k + d)); k += d) n++; return n >= most; }
  /** Both ends of a crossing are free to stand on. */
  private kerbs(c: Crossing, e: Edge): boolean { let ok = this.kb.get(c); if (ok === undefined) { ok = [1, -1].every(sd => [.6].every(m => { const q = this.w.at(e, 1, c.s, sd * (halfAt(e, c.s, sd) + m)); return !this.taken(q.x, q.y, q.z); })); this.kb.set(c, ok); } return ok; }
  /** Nothing stands on the straight line between two places. */
  private free(x: number, y: number, X: number, Y: number, z: number) { const l = hyp(X - x, Y - y); for (let g = .4; g < l; g += .4) if (this.taken(x + (X - x) * g / l, y + (Y - y) * g / l, z)) return false; return true; }
  /** Where a crossing meets the pavement on this side: the sample next to it with room to walk on, up to seven metres away. */
  private landing(e: Edge, sd: number, s: number): number | null { const i = Math.round(s / STEP), p = this.w.at(e, 1, s, sd * (halfAt(e, s, sd) + 1)); for (let k = 0; k <= 7; k++) for (const j of k ? [i - k, i + k] : [i]) { const b = this.span(e, sd, j); if (!b || !this.room(e, sd, j)) continue; const q = this.w.at(e, 1, j * STEP, sd * (halfAt(e, j * STEP, sd) + clamp(1, b.a, b.b))); if (this.free(p.x, p.y, q.x, q.y, p.z)) return j; } return null; }
  /** People on a crossing without a light: when the first one stepped out and when somebody was last on it, seconds. */
  private flow = new WeakMap<Crossing, { from: number; end: number }>(); private t = 0; private turnNo = 0; private tick = 0; /** people by road */ private on = new Map<number, Ped[]>(); private mates(e: Edge) { return this.on.get(e.id) ?? this.peds; } private lit = new Map<Crossing, boolean>();
  /** People step out as one bunch. Whoever comes later waits until the cars had their turn. A light keeps its own order. */
  private joins(c: Crossing): boolean {
    let l = this.lit.get(c); if (l === undefined) { l = false; for (const t of this.w.tiles.values()) for (const g of t.signals) if (g.ap.some(a => a.edge === c.edge)) l = true; this.lit.set(c, l); } if (l) return true;
    const f = this.flow.get(c); if (!f || this.t > f.end + REST) { this.flow.set(c, { from: this.t, end: this.t }); return true; } return this.t < f.from + BUNCH;
  }
  /** Starts over this crossing when there is a pavement on the other side, or a second carriageway with one behind it. */
  /** Everybody on a crossing has an own line, shoulder to shoulder. Not on the very edge where the road ends. */
  private lane(q: Ped, e: Edge, c: Crossing): number | null {
    for (const o of [0, .7, -.7, 1.4, -1.4]) { const s = clamp(c.s + o, .1, e.len - .1); if (Math.abs(s - c.s - o) > .15 || this.mates(e).some(p => p !== q && p.cross === c && Math.abs(p.s - s) < .6) || o && [1, -1].some(sd => { const k = this.w.at(e, 1, s, sd * (halfAt(e, s, sd) + .6)); return this.taken(k.x, k.y, k.z); })) continue; return s; } return null;
  }
  private over(q: Ped, c: Crossing): boolean {
    const e = q.e, sd = this.sideOf(q), h = halfAt(e, c.s, -sd), land = this.kerbs(c, e) ? this.landing(e, -sd, c.s) : null; if (land === null && !this.onward(e, c.s, -sd * (h + .9))) return false; const s = this.lane(q, e, c); if (s === null) return false; const b = land === null ? null : this.span(e, -sd, land)!; q.cross = c; q.s = s; q.waitT = .3; q.to = -sd * (h + (b ? clamp(1.4, b.a, b.b) : .9)); return true;
  }
  /** From the strip between two carriageways on to the pavement behind the second one. */
  private onward(e: Edge, s: number, lat: number): { e: Edge; c: Crossing; s: number; lat: number; to: number } | null {
    const p = this.w.at(e, 1, s, lat); for (const f of this.w.edgesNear(p.x, p.y)) { if (f === e || f.cls > 7) continue; const k = this.w.project(f, p.x, p.y), sd = Math.sign(k.lat) || 1, h = halfAt(f, k.s, sd), gap = Math.abs(k.lat) - h; if (k.over > .1 || gap < -1.8 || gap > 13) continue; const c = this.cx.get(f.id)?.find(c => Math.abs(c.s - k.s) < 9), j = c ? this.landing(f, -sd, c.s) : null, b = j === null ? null : this.span(f, -sd, j); if (c && b) return { e: f, c, s: clamp(c.s, .1, f.len - .1), lat: sd * (halfAt(f, c.s, sd) + Math.min(gap, .9)), to: -sd * (halfAt(f, c.s, -sd) + clamp(1.4, b.a, b.b)) }; } return null;
  }
  /** you on foot, beside the roads near you: people walk round you */ guests: readonly Ped[] = [];
  private foot(e: Edge) { return e.cls >= 2 && e.cls <= 7 && !(e.flags & (EF.TUNNEL | EF.LINK | EF.PRIVATE)) && !e.o.some(v => Math.abs(v) > .4) && !walled(e) /* a concrete wall stands along it */; }

  step(dt: number, p: { x: number; y: number; h: number }, cap: number, start: boolean, cars: Cars) {
    this.t += dt; this.sync(); this.peds = this.peds.filter(q => hyp(q.x - p.x, q.y - p.y) < 210 && this.w.edges.get(q.e.id) === q.e);
    if (this.peds.length > cap + 4) { const i = this.peds.findIndex(q => hyp(q.x - p.x, q.y - p.y) > 60 && (q.x - p.x) * Math.cos(p.h) + (q.y - p.y) * Math.sin(p.h) < 0); if (i >= 0) this.peds.splice(i, 1); }
    for (let n = start ? cap * 9 : this.peds.length < cap / 2 ? 6 : 2; n > 0 && this.peds.length < cap; n--) this.add(p, start, cap);
    this.tick++; for (const q of this.peds) q.seen = this.tick; for (const q of this.peds) if (q.mate && q.mate.seen !== this.tick) { q.mate = null; q.n = 0; } for (const l of this.on.values()) l.length = 0; for (const q of this.peds) { const l = this.on.get(q.e.id); if (l) l.push(q); else this.on.set(q.e.id, [q]); } for (const q of this.guests) { const l = this.on.get(q.e.id); if (l) l.push(q); } if (this.on.size > 400) this.on.clear();
    // Those far away take one long step instead of a few short ones. Friends go with the one who leads.
    const skip = Math.max(1, Math.min(3, Math.floor(.11 / dt))), took: Ped[] = []; this.peds.forEach((q, i) => { if (q.mate || q.down) return; q.lag = (q.lag ?? 0) + dt; q.went = 0; if ((this.tick + i) % skip && Math.abs(q.x - p.x) + Math.abs(q.y - p.y) > 90) return; q.went = q.lag; q.lag = 0; this.walk(q, q.went, cars); took.push(q); });
    for (const q of this.peds) if (q.mate?.went && !q.down) { this.follow(q, q.mate, q.mate.went); took.push(q); } for (const q of took) if (!q.seat && (q.still <= 0 || !q.sure)) { q.z = this.under(q); q.sure = q.still > 0; } /* the light follows slowly, a few people per step */ for (let n = Math.min(this.peds.length, start ? 999 : 2); n > 0; n--) { const q = this.peds[this.turnNo++ % this.peds.length]; q.lit = q.lit === undefined ? this.light(q) : q.lit * .5 + this.light(q) * .5; }
  }
  /** Somebody who is there for a reason of the game: `off` metres from the kerb. */ stand(e: Edge, sd: number, s: number, off: number, more: Partial<Ped>): Ped { return this.put(e, sd, s, off, 1, more); }
  private put(e: Edge, sd: number, s: number, off: number, dir: 1 | -1, more: Partial<Ped> = {}): Ped {
    const lat = sd * (halfAt(e, s, sd) + off), q = this.w.at(e, 1, s, lat), r = this.rnd, ped: Ped = { x: q.x, y: q.y, z: q.z + .15, h: dir === 1 ? q.h : q.h + Math.PI, variant: Math.floor(r() * 10), v: .95 + (r() + r()) * .36, phase: r() * 40, cross: null, e, lat, to: 0, s, dir, waitT: -1, last: null, own: .12 + .88 * r(), now: 0, still: 0, mate: null, slot: 0, bag: false, next: 25 + r() * 160, want: off, think: 0, file: 0, held: 0, n: 0, /* every field from the start: people of one shape are twice as quick to step */ lag: 0, went: 0, sure: false, seen: 0, lit: undefined, kid: false, kin: false, clip: undefined, seat: undefined, trail: undefined, ...more }; steady('person', ped); ped.now = ped.v; if (ped.clip) ped.now = ped.v = 0; this.peds.push(ped); return ped;
  }
  /** what the small scenes of life.ts work with */ private floor: Pavement | null = null; private luck = 0; private asked = 0;
  /** the hour of the day and what people do then, set by the game. null = not asked for, and nothing here changes */ daily: Daily | null = null;
  private get ground(): Pavement { const f = this.floor ??= { w: this.w, peds: this.peds, span: (e, sd, i) => this.span(e, sd, i), room: (e, sd, i) => this.room(e, sd, i), foot: e => this.foot(e), taken: (x, y, z) => this.taken(x, y, z), put: (e, sd, s, off, dir, more) => this.put(e, sd, s, off, dir, more) }; f.peds = this.peds; return f; }
  private live(p: { x: number; y: number; h: number }, start: boolean): boolean { return scene(this.ground, p, start, this.families && !this.grown, () => { this.luck = part(this.luck + .754877666); return part(Math.sin(this.luck * 9301.7 + this.peds.length) * 43758.5453); }); }
  private add(p: { x: number; y: number; h: number }, start: boolean, cap: number) {
    if (this.daily && this.peds.length + 2 <= cap && this.daily.rnd() < .3 && daily(this.ground, this.daily, p, start)) return;
    // After the first moment nobody appears within 95 m in front of you.
    const a = this.rnd() < .5 ? p.h + (this.rnd() - .5) * 1.8 : this.rnd() * 6.283, m = !start && Math.cos(a - p.h) > .2 ? 95 : 25, r = m + this.rnd() * (165 - m), x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r, full = crowd(x, y); if (this.rnd() > full + .15) return; if (this.asked++ % 6 === 4 && full >= .3 && this.peds.length + 3 <= cap && this.live(p, start)) return; const es = this.w.edgesNear(x, y).filter(e => this.foot(e)); if (!es.length) return;
    if (this.rnd() < .18 && this.kerb(p, start)) return;
    const near = es.filter(e => this.cx.has(e.id)), l = near.length && this.rnd() < .65 ? near : es, e = l[Math.floor(this.rnd() * l.length)], i = Math.round(this.w.project(e, x, y).s / STEP), sd = this.rnd() < .5 ? 1 : -1, zebra = this.cx.get(e.id)?.find(c => Math.abs(c.s - i * STEP) < 45), dir = zebra && this.rnd() < .7 ? zebra.s > i * STEP ? 1 : -1 : this.rnd() < .5 ? 1 : -1, sp = this.span(e, sd, i); if (!sp || !zebra && busy(x, y) < .46 && this.rnd() > .1 || !this.room(e, sd, i)) return;
    const s = i * STEP, off = sp.a + (sp.b - sp.a) * this.rnd(), q = this.w.at(e, 1, s, sd * (halfAt(e, s, sd) + off)), d = hyp(q.x - p.x, q.y - p.y); if (d < 12 || !start && d < 90 && (q.x - p.x) * Math.cos(p.h) + (q.y - p.y) * Math.sin(p.h) > 0) return; if (this.peds.some(o => hyp(o.x - q.x, o.y - q.y) < 1.6)) return;
    let still = 0; for (const o of this.peds) if (o.still > 0) still++; const share = full >= .7 ? .24 : full >= .3 ? .13 : .05; if (still < this.peds.length * share && this.stay(e, sd, i, sp, full)) return;
    const g = this.rnd(), n = this.peds.length + 3 > cap + 3 || g < .56 ? 0 : g < .9 ? 1 : 2, shop = full >= .5 && this.rnd() < .22, one = this.put(e, sd, s, off, dir, { bag: shop, n }); if (n) one.v = one.now = one.v * .88;
    for (let k = 1; k <= n; k++) { const f = clamp(off - dir * sd * PAIR * k, sp.a, sp.b), back = Math.abs(f - off) < PAIR * k - .05 ? .85 * k : 0, t = clamp(s - dir * back, 0, e.len), at = this.w.at(e, 1, t, sd * (halfAt(e, t, sd) + f)); if (this.taken(at.x, at.y, at.z, -.1)) { one.n = k - 1; break; } this.put(e, sd, t, f, dir, { mate: one, slot: k, bag: full >= .5 && this.rnd() < .18 }); }
  }
  /** One or two people who already wait at a crossing. */
  private kerb(p: { x: number; y: number; h: number }, start: boolean): boolean {
    const l: [Edge, Crossing][] = []; for (const [id, cs] of this.cx) { const e = this.w.edges.get(id); if (e && this.foot(e)) for (const c of cs) { const o = this.w.at(e, 1, c.s, 0), d = hyp(o.x - p.x, o.y - p.y); if (d > 25 && d < 165 && (start || d > 95 || (o.x - p.x) * Math.cos(p.h) + (o.y - p.y) * Math.sin(p.h) < 0)) l.push([e, c]); } }
    if (!l.length) return false; const [e, c] = l[Math.floor(this.rnd() * l.length)], sd = this.rnd() < .5 ? 1 : -1, b = this.span(e, sd, Math.round(c.s / STEP)); if (!b || b.a > .8 || this.peds.filter(o => o.cross === c).length > 2) return false;
    const q = this.put(e, sd, clamp(c.s + (this.rnd() - .5) * 1.8, 0, e.len), clamp(.5 + this.rnd() * .4, b.a, b.b), 1); if (this.peds.some(o => o !== q && hyp(o.x - q.x, o.y - q.y) < .7) || !this.over(q, c)) { this.peds.splice(this.peds.indexOf(q), 1); return false; } return true;
  }
  /** People who do not walk: two or three who talk, somebody with a phone, somebody who waits or looks around by the wall, and those on a bench. */
  private stay(e: Edge, sd: number, i: number, sp: Span, full: number): boolean {
    const r = this.rnd, s = i * STEP, wide = sp.b - sp.a, u = r(), street = (t: number, off: number, more: Partial<Ped>) => { const q = this.put(e, sd, t, off, 1, { still: 1e9, ...more }), k = this.w.at(e, 1, t, q.lat); q.h = more.h ?? k.h + (sd > 0 ? Math.PI / 2 : -Math.PI / 2) + (r() - .5) * .9; return q; };
    if (u < .45 && this.bench(e, sd, s)) return true; const nb = [-4, -3, -2, -1, 1, 2, 3, 4].map(k => this.span(e, sd, i + k)); if (nb.some(q => !q)) return false; /* others must get past */ const b = Math.min(sp.b, ...nb.map(q => q!.b)), free = b - Math.max(sp.a, ...nb.map(q => q!.a)); if (free < 1.15 || this.peds.some(o => o.e === e && o.lat * sd > 0 && Math.abs(o.s - s) < 2.4)) return false; const [c0, c1, c2] = [0, -.44, .44].map(d => this.w.at(e, 1, s + d, sd * (halfAt(e, s, sd) + b))); /* inside a bend two places fall together */ if (hyp(c1.x - c2.x, c1.y - c2.y) < .75 || this.peds.some(o => hyp(o.x - c0.x, o.y - c0.y) < 2)) return false;
    if (u < .76 && wide >= 1.1) { const o = b - .04, k = r() * 1e3, spots = ring(free, r); let x = 0, y = 0; const l = spots.map(([a, d], n) => { const q = street(s + a, o - d, { clip: n ? 'listen' : 'talk', next: n < 2 ? k : -1, bag: n > 0 && full >= .5 && r() < .2 }); x += q.x / spots.length; y += q.y / spots.length; return q; }); /* everybody looks to the middle, nobody quite the same way */ for (const q of l) q.h = Math.atan2(y - q.y, x - q.x) + (r() < .5 ? 1 : -1) * (.08 + r() * .25); return true; }
    const c = r(); street(s, b - .03, { clip: c < .34 ? 'text' : c < .48 ? 'phone' : c < .8 ? 'look' : 'stand', bag: full >= .5 && c > .48 && r() < .4 }); return true;
  }
  private bench(e: Edge, sd: number, s: number): boolean {
    const c = this.w.at(e, 1, s, sd * (halfAt(e, s, sd) + 2)); let hit: { x: number; y: number; z: number; h: number; id: string } | null = null; this.w.parked.each('items', c.x, c.y, 18, (t, d, o) => { if (d[o + 5] !== Item.BENCH || hit) return; const x = t.ox + d[o], y = t.oy + d[o + 1], id = `${Math.round(x * 10)}_${Math.round(y * 10)}`; if (hyp(x - c.x, y - c.y) > 18 || this.peds.some(q => q.seat === id || q.still <= 0 && hyp(q.x - x, q.y - y) < 1.5)) return; hit = { x, y, z: d[o + 2], h: d[o + 3], id }; }); if (!hit) return false;
    const { x, y, z, h, id } = hit as { x: number; y: number; z: number; h: number; id: string }, two = this.rnd() < .5; for (const k of two ? [-1, 1] : [this.rnd() < .5 ? -1 : 1]) { const p = this.w.project(e, x, y), q = this.put(e, sd, clamp(p.s, 0, e.len), 0, 1, { still: 1e9, clip: 'sit', seat: id }), m = .43 * k; q.lat = p.lat; q.x = x - Math.sin(h) * m - Math.cos(h) * .04; q.y = y + Math.cos(h) * m - Math.sin(h) * .04; q.z = z; q.h = h + Math.PI; } return true;
  }
  private sideOf(q: Ped) { return Math.sign(q.lat) || 1; }
  private off(q: Ped) { return Math.abs(q.lat) - halfAt(q.e, q.s, q.lat); }
  /** The strip that is free for the next metres. */
  private ahead(e: Edge, sd: number, i: number, dir: number): [number, number] | null {
    const o = this.span(e, sd, i); if (!o) return null; let { a, b } = o; for (let k = 1; k < 5; k++) { const q = this.span(e, sd, i + dir * k); if (!q) break; if (q.a > b - .05) return [b, b]; if (q.b < a + .05) return [a, a]; a = Math.max(a, q.a); b = Math.min(b, q.b); } return [a, b];
  }
  /** Looks around and picks the place across the pavement: the own track, or beside who comes or who is slower. */
  private plan(q: Ped, a: number, b: number) {
    const sd = this.sideOf(q), r = q.dir * sd, now = this.off(q), wide = b - a, need = q.n * PAIR, mid = (a + b) / 2, two = q.n && wide >= need && q.file <= 0, lo = two && r > 0 ? a + need : a, hi = two && r < 0 ? b - need : b;
    const own = q.still < 0 ? b : wide < .9 ? r > 0 ? hi : lo : clamp(two ? r > 0 ? b - (1 - q.own) * (wide - need) * .5 : a + (1 - q.own) * (wide - need) * .5 : mid + r * wide / 2 * q.own + .12 * Math.sin(q.phase * .05 + q.own * 40), lo, hi);
    const L: [number, number, number][] = []; for (const o of this.mates(q.e)) { if (o === q || o.mate === q || o.cross || o.e !== q.e || o.lat * q.lat <= 0) continue; const g = (o.s - q.s) * q.dir, meets = o.still <= 0 && o.dir !== q.dir; if (g < -.5 || g > (meets ? 7 : 3.5) || !meets && o.now >= q.v - .05 && g > .9) continue; L.push([this.off(o), meets ? 3 * (1 - g / 9) : 2.4 * (1 - g / 5), o.seat ? .1 : 0]); }
    let best = own, cost = 1e9; for (const c of [own, own - r * .35, own + r * .35, own - r * .7, own + r * .7, own - r * 1.1, lo, hi, now]) { const t = clamp(c, lo, hi); let k = Math.abs(t - own) * .5 + Math.abs(t - now) * .25 + (r * (t - mid) < -.05 && L.length ? .2 : 0); for (const [o, f, m] of L) { const d = two ? Math.max(0, r > 0 ? Math.max(o - t, t - need - o) : Math.max(t - o, o - t - need)) : Math.abs(o - t), w = PAIR - m; if (d < w) k += f * (1 - d / w * .8); } if (k < cost) { cost = k; best = t; } }
    if (two && cost > 1.2) q.file = 2.5; q.want = wide < .9 && L.some(l => l[1] > 0) ? r > 0 ? b : a : best;
  }
  /** Who is slower ahead on the same line sets the pace. */
  private pace(q: Ped): number {
    let v = q.v, f = NaN; for (const o of this.mates(q.e)) if (o.e === q.e && o !== q && o.mate !== q && !o.cross && !o.seat && o.lat * q.lat > 0) { let g = (o.s - q.s) * q.dir; /* level with each other: one lets the other go first */ if (Math.abs(g) < .01 && this.peds.indexOf(o) < this.peds.indexOf(q)) g = .01; if (g <= 0 || g > 1.5) continue; if (f !== f) f = this.off(q); if (Math.abs(this.off(o) - f) > .5) continue; const same = o.still > 0 || o.dir === q.dir; v = Math.min(v, same ? o.now * (g < .95 ? .7 : 1) + (o.still > 0 ? Math.max(0, g - .95) : 0) : g < 1.1 ? .35 : .8); } return v;
  }
  /** Nobody steps sideways into somebody beside him. 2: the other one is ahead and goes first, 1: he waits for me, 0: free. */
  private beside(q: Ped, f: number, t: number): number { let r = 0; for (const o of this.mates(q.e)) if (o !== q && o.mate !== q && o.e === q.e && !o.cross && !o.seat && o.lat * q.lat > 0) { const g = (o.s - q.s) * q.dir; if (g < -.55 || g > .8) continue; const u = this.off(o), n = Math.abs(u - t); if (n < .54 && n < Math.abs(u - f)) r = Math.max(r, g > 0 || o.still > 0 ? 2 : 1); } return r; }
  private turn(q: Ped, h: number, dt: number, fast = 5) { let d = part((h - q.h) / 6.283185 + .5) * 6.283185 - Math.PI; const m = fast * dt; d = clamp(d, -m, m); q.h += d; }
  /* What follows is taken out of walk(): the engine builds a function anew when a rare part of it runs for the first time. */
  private across(q: Ped, d: number, sd: number, dt: number, cars: Cars) {
    const e = q.e;
      if (!q.cross) return; if (q.waitT >= 0) { q.waitT -= dt; const /* in the middle of the road they wait where they are */ edge = q.last && q.last.edge !== e.id && !this.span(e, sd, Math.round(q.s)) ? q.lat : sd * (halfAt(e, q.s, sd) + .5), g = edge - q.lat; q.lat += Math.abs(g) < d ? g : Math.sign(g) * d; if (Math.abs(g) >= d) q.phase += d * PER_M; if (q.waitT < 0 && (Math.abs(g) >= d || !cars.clear(q) || !this.joins(q.cross))) q.waitT = .5; }
      else { const f = this.flow.get(q.cross); if (f) f.end = this.t; const g = q.to - q.lat; q.lat += Math.abs(g) < d ? g : Math.sign(g) * d; q.phase += d * PER_M; if (Math.abs(g) <= d) { q.last = q.cross; const j = this.landing(e, this.sideOf(q), q.s), n = j === null ? this.onward(e, q.s, q.lat) : null; if (n) { q.e = n.e; q.s = this.lane(q, n.e, n.c) ?? n.s; q.lat = n.lat; q.cross = n.c; q.to = n.to; q.waitT = .02; return; } q.cross = null; q.think = 0; if (j !== null) { /* straight to the place that is known to be free */ const sd = this.sideOf(q), b = this.span(e, sd, j)!; if (Math.abs(j * STEP - q.s) > 1) { q.lat = sd * (halfAt(e, j * STEP, sd) + clamp(1, b.a, b.b)); q.think = Math.abs(j * STEP - q.s) / q.v; q.want = Math.abs(q.lat) - halfAt(e, j * STEP, q.lat); } q.s = j * STEP; } q.dir = this.rnd() < .5 ? 1 : -1; return; } }
      const o = this.w.at(e, 1, q.s, q.lat), l = hyp(o.x - q.x, o.y - q.y); /* the last metres to the kerb */ if (l > d * 1.5 + .02) { q.x += (o.x - q.x) / l * d; q.y += (o.y - q.y) / l * d; q.phase += d * PER_M; if (q.waitT >= 0) q.waitT = .3; this.turn(q, Math.atan2(o.y - q.y, o.x - q.x), dt); return; } q.x = o.x; q.y = o.y; q.z = o.z + (Math.abs(q.lat) > halfAt(e, q.s, q.lat) ? .15 : 0); this.turn(q, o.h - Math.sign(q.to - q.lat || -sd) * Math.PI / 2, dt); return;
  }
  /** true = goes on standing */ private stands(q: Ped, dt: number): boolean { if (q.clip === 'talk' || q.clip === 'listen') { if (q.next >= 0 && (q.next += dt) % 14 < dt) q.clip = q.clip === 'talk' ? 'listen' : 'talk'; } if (q.still < 1e8 && (q.still -= dt) <= 0) { q.still = 0; q.clip = undefined; q.now = q.v; q.next = 40 + this.rnd() * 160; } else return true; return false; }
  /** The free strip ends here: over a crossing, round the corner or back. */ private end(q: Ped, sd: number) { const e = q.e; const c = this.cx.get(e.id)?.find(c => c !== q.last && (c.s - q.s) * q.dir > -1 && Math.abs(c.s - q.s) < 7.5), k = c && this.w.at(e, 1, c.s, sd * (halfAt(e, c.s, sd) + .5)); if (c && k && this.free(q.x, q.y, k.x, k.y, k.z) && this.over(q, c)) return; if (!this.corner(q)) { q.dir = -q.dir as 1 | -1; q.think = 0; } }
  /** true = stops here */ private pauses(q: Ped, sd: number, i: number): boolean { const e = q.e; const f = this.off(q), sp = this.span(e, sd, i); if (q.n || !sp || sp.b - sp.a < 1.1 || q.next < -6) { q.next = 60 + this.rnd() * 160; q.still = 0; } else if (Math.abs(f - q.want) < .08 && f > sp.b - .15) { const c = this.rnd(); q.still = 4 + this.rnd() * 9; q.clip = c < .5 ? 'text' : 'look'; q.now = 0; q.think = 0; if (c < .3) q.clip = 'look'; return true; } else if (!q.still) { q.still = -1; q.think = 0; } return false; }
  private walk(q: Ped, dt: number, cars: Cars) {
    if (q.still > 0 && this.stands(q, dt)) return;
    const e = q.e; q.now = q.cross ? q.v : this.pace(q); const d = q.now * dt; let sd = this.sideOf(q);
    if (q.cross) { this.across(q, d, sd, dt, cars); return; }
    const i = Math.round(q.s / STEP), s = q.s + q.dir * d, j = Math.round(s / STEP), on = i === j || this.linked(this.span(e, sd, i), this.span(e, sd, j)), far = this.ahead(e, sd, i, q.dir);
    if (!on || !far || s < 0 || s > e.len || !this.span(e, sd, j + q.dir) && Math.abs(s - j) > .3) { this.end(q, sd); return; }
    q.file -= dt; if (q.held > 4) { q.held = 0; q.dir = -q.dir as 1 | -1; q.think = 0; return; } if ((q.think -= dt) <= 0) { q.think = .25 + this.rnd() * .2; this.plan(q, far[0], far[1]); }
    // Some stop at a window or to look at the phone, beside the wall and out of the way.
    if ((q.next -= d) < 0 && this.pauses(q, sd, i)) return;
    // Many people who pass a crossing use it.
    for (const c of this.cx.get(e.id) ?? []) if (c !== q.last && (c.s - q.s) * (c.s - s) <= 0 && this.rnd() < .8 && this.over(q, c)) return;
    // To the side first where the free strip moves over, then on.
    const f = this.off(q), n = this.span(e, sd, j)!, g = clamp(q.want, n.a, n.b) - f, m = Math.max(d * .55, .65 * dt), t1 = f + clamp(g, -m, m), side = Math.abs(t1 - f) > 1e-4 ? this.beside(q, f, t1) : 0, t = side ? f : t1, pass = t > n.a - .03 && t < n.b + .03; if (!pass || side === 2) q.now = pass ? q.now * .4 : .05; if (pass) q.s = side === 2 ? q.s + q.dir * d * .4 : s; const old = q.lat; q.lat = sd * (halfAt(e, q.s, sd) + t); this.place(q, pass ? side === 2 ? d * .4 : d : 0, dt, q.lat - old); q.held = !pass || q.now < .2 ? q.held + dt : Math.max(0, q.held - dt * 2);
  }
  private place(q: Ped, d: number, dt: number, aside: number) {
    const o = this.w.at(q.e, 1, q.s, q.lat), dx = o.x - q.x, dy = o.y - q.y, l = hyp(dx, dy), step = Math.max(d, Math.abs(aside)); let h = q.dir === 1 ? o.h : o.h + Math.PI;
    if (l > step * 1.8 + .02) { const k = Math.min(l, Math.max(d, q.v * dt) * 1.25); q.x += dx / l * k; q.y += dy / l * k; this.clear(q, this.solids(q.x, q.y, 1)); q.phase += k * PER_M; q.s -= q.dir * d; h = Math.atan2(dy, dx); } else { q.x = o.x; q.y = o.y; const n = this.span(q.e, this.sideOf(q), Math.round(q.s / STEP))?.near; if (n?.length) this.clear(q, n); q.phase += l * PER_M; if (d > 0) h -= q.dir * Math.atan2(aside, d) * .8; } q.z = o.z + .15; this.turn(q, h, dt);
    if (q.n) { const t = q.trail ??= []; if (!t.length || hyp(t[0] - q.x, t[1] - q.y) > .25) { t.unshift(q.x, q.y); if (t.length > 24) t.length = 24; } }
  }
  /** Round what stands on the ground, never through it. */
  private clear(q: Ped, l: readonly Disc[]) { for (const d of l) { const u = q.x - d.x, w = q.y - d.y, k = hyp(u, w) || 1e-6, m = d.r + BODY; if (k < m) { q.x += u / k * (m - k); q.y += w / k * (m - k); } } }
  private onStrip(e: Edge, sd: number, q: Ped) { const k = this.w.project(e, q.x, q.y), a = Math.abs(k.lat) - halfAt(e, k.s, k.lat), b = this.span(e, sd, Math.round(k.s / STEP)); return k.over < .3 && k.lat * sd > 0 && !!b && a > b.a - .1 && a < b.b + .1; }
  private onRoad(q: Ped, id: number) { const e = this.w.edges.get(id); if (!e) return false; const k = this.w.project(e, q.x, q.y); return k.over < .3 && Math.abs(k.lat) < halfAt(e, k.s, k.lat) - .1; }
  private trailed(q: Ped, o: Ped, p: { x: number; y: number }) { const t = o.trail ?? []; let left = .85 * q.slot, x = o.x, y = o.y; for (let i = 0; i < t.length && left > 0; i += 2) { const d = hyp(t[i] - x, t[i + 1] - y), k = d > left ? left / d : 1; x += (t[i] - x) * k; y += (t[i + 1] - y) * k; left -= d; } p.x = x; p.y = y; }
  /** Beside the one who leads, or behind where it is narrow. */
  private follow(q: Ped, o: Ped, dt: number) {
    const e = o.e, sd = this.sideOf(o), r = o.dir * sd; q.e = e; q.dir = o.dir; /* the first one is across, this one still walks on the road: cars wait for both */ const late = !o.cross && q.cross && q.waitT < 0 && this.onRoad(q, q.cross.edge); if (!late) { q.cross = o.cross; q.waitT = o.waitT; } q.to = o.to; let s = o.s, lat = o.lat;
    if (o.cross) s = clamp(o.s + PAIR * (q.slot % 2 ? 1 : -1) * Math.ceil(q.slot / 2), 0, e.len); else {
      const f = this.off(o), i = Math.round(o.s / STEP), sp = this.span(e, sd, i); let t = f - r * PAIR * q.slot; const beside = o.file <= 0 && sp && t > sp.a - .02 && t < sp.b + .02; if (!beside) { s = clamp(o.s - o.dir * .85 * q.slot, 0, e.len); t = f; } let b = this.span(e, sd, Math.round(s / STEP)); if (!b) { b = sp; s = o.s; t = f; } if (b) t = clamp(t, b.a, b.b); lat = sd * (halfAt(e, s, sd) + t);
    }
    q.s = s; q.lat = lat; const p = this.w.at(e, 1, s, lat), c = this.w.at(e, 1, o.s, o.lat); let far = false; /* round a corner in the steps of the one who leads */ if (hyp(c.x - o.x, c.y - o.y) > .4 || hyp(p.x - q.x, p.y - q.y) > 1.3 && !o.cross && !this.onStrip(e, sd, q)) { far = true; this.trailed(q, o, p); } const dx = p.x - q.x, dy = p.y - q.y, l = hyp(dx, dy), v = Math.min(l / dt, Math.max(o.still > 0 ? 0 : o.now, .2) + Math.min(.9, l * 1.4)); q.now = v; let moved = v * dt; if (l > 1e-6) { q.x += dx / l * moved; q.y += dy / l * moved; }
    if (!o.cross) for (const u of this.mates(e)) { if (u === q || u.cross || u.seat || u.e !== e || u.lat * lat <= 0) continue; const a = q.x - u.x, b = q.y - u.y; if (a > .52 || a < -.52 || b > .52 || b < -.52) continue; const k = hyp(a, b) || 1e-6; if (k < .52) { const m = Math.min(.52 - k, dt * 1.4) / k; q.x += a * m; q.y += b * m; } }
    if (!o.cross && !far) { /* the own strip counts, not only that of the place beside the leader */ const rx = Math.sin(p.h), ry = -Math.cos(p.h), a = lat + (q.x - p.x) * rx + (q.y - p.y) * ry, b = this.span(e, sd, clamp(Math.round((s + (q.x - p.x) * -ry + (q.y - p.y) * rx) / STEP), 0, Math.floor(e.len / STEP))); if (b) { const h = halfAt(e, s, sd), g = sd * (h + clamp(sd * a - h, b.a, b.b)) - a; q.x += rx * g; q.y += ry * g; } }
    this.clear(q, far ? this.solids(q.x, q.y, 1) : this.span(e, sd, Math.round(s / STEP))?.near ?? []);
    if (v < .12) moved = 0; q.v = Math.max(.3, o.v); q.phase += moved * PER_M; q.z = o.cross && o.waitT < 0 && Math.abs(lat) < halfAt(e, s, lat) ? p.z : p.z + .15; this.turn(q, l > .5 && v > .3 ? Math.atan2(dy, dx) : o.h, dt, 4);
  }
  /** No road with cars lies between: over a road people go on a crossing, where they look and the cars know of them. */
  private dry(x: number, y: number, X: number, Y: number, z: number): boolean {
    const l = hyp(X - x, Y - y); for (let g = .5; g < l; g += .7) { const px = x + (X - x) * g / l, py = y + (Y - y) * g / l; for (const e of this.w.edgesNear(px, py)) { if (e.cls > 8) continue; const k = this.w.project(e, px, py); if (k.over < .3 && Math.abs(k.lat) < halfAt(e, k.s, k.lat) - .4 && Math.abs(this.w.at(e, 1, k.s, 0).z - z) < 2.5) return false; } } return true;
  }
  /** On round the corner, onto the pavement of the next road, where no traffic lies between. */
  private corner(q: Ped): boolean {
    const e = q.e, end = q.dir === 1 ? e.b : e.a; if ((q.dir === 1 ? e.len - q.s : q.s) > 25) return false; const best: { e: Edge; sd: number; s: number; lat: number; dir: 1 | -1 }[] = [];
    for (const f of this.w.nodes.get(end) ?? []) if (f !== e && this.foot(f)) for (const sd of [1, -1]) { const dir = f.a === end ? 1 : -1, n = Math.floor(f.len / STEP); for (let u = 0; u < 20; u++) { const i = dir === 1 ? u : n - u, o = this.span(f, sd, i); if (!o) continue; if (!this.room(f, sd, i)) break; const r = dir * sd, lat = sd * (halfAt(f, i * STEP, sd) + (o.a + o.b) / 2 + r * (o.b - o.a) / 2 * q.own), t = this.w.at(f, 1, i * STEP, lat), l = hyp(t.x - q.x, t.y - q.y); if (l < 14) { if (this.free(q.x, q.y, t.x, t.y, t.z) && this.dry(q.x, q.y, t.x, t.y, t.z)) /* a street with a zebra crossing close by is where most people go */ for (let n = this.cx.get(f.id)?.some(c => (c.s - i * STEP) * dir > -2 && Math.abs(c.s - i * STEP) < 40) ? 3 : 1; n > 0; n--) best.push({ e: f, sd, s: i * STEP, lat, dir }); } break; } }
    if (!best.length) return false; const b = best[Math.floor(this.rnd() * best.length)]; q.e = b.e; q.s = b.s; q.lat = b.lat; q.dir = b.dir; q.think = 0; q.want = this.off(q); return true;
  }
}
