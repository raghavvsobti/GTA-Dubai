import { BAY, CAR, ITEM, SOLID, type Rows } from './parked';
import { CF, Cls, EF, type Dir, type Edge, type Tile } from './types';
import { boxHit, inside } from './vehicle';
import { halfAt } from './tapers';
import { angle, endH, laneCentre, type World } from './world';

/** What holds the board: a post in the ground, a post on the outside of a bridge parapet, or a hanger from the ceiling of a tunnel. */
export const enum Mount { GROUND, PARAPET, CEILING }
/** One speed limit board. x, y, z is the foot of its post, or the ceiling above the lane. heading is the travel direction of the drivers who read it. */
export interface LimitSign {
  x: number; y: number; z: number; heading: number; limit: number;
  /** the limit is not mapped, only guessed from the kind of road */ estimated: boolean;
  /** minimum speed on a blue disc below the limit, only where the map data has the tag */ min?: number;
  /** diameter of the disc in metres, and the height of its middle above z */ size: number; up: number; mount: Mount;
  /** the road it belongs to: travel direction, metres along it in that direction, 1 = right side, -1 = median */ edge: number; dir: Dir; s: number; side: 1 | -1;
}
/** Every limit in the map. The picture of the boards has one cell for each. tests/limitSigns.test.ts fails when the map gets a new one. */
export const LIMITS: readonly number[] = [5, 10, 15, 20, 25, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130, 140];

/** Minimum speeds of the map, and the size of their disc next to the one of the limit. */
export const MINS: readonly number[] = [60], MIN_SIZE = .9;

/** Metres between two boards that must stay apart. */
export const APART = 6;
/** Repeats, metres: motorway, trunk, primary, secondary, tertiary. Smaller roads have none. */
const REPEAT = [1000, 1000, 600, 600, 400];
/** After a new board is due: metres past the junction where it stands, and metres past an equal board where a second one makes sense. */
const PAST = [50, 45, 22, 18, 12, 7, 7, 7, 7], AGAIN = [350, 300, 200, 180, 150, 90, 90, 90, 90];
/** How far upstream a tile looks to continue the row of boards of its neighbour. */
const BACK = 1300;
/** Service lanes shorter than this are driveways and have no board. */
const LANE = 100;
/** A board this close to the edge of a bigger road looks as if it belonged to it. */
export const BESIDE = 7;
const STEP = 3;
/** Boards on motorways whose real place a photo shows: photo, x, y, compass heading of the drivers. */
export const PLACED: readonly (readonly [number, number, number, number])[] = [[1738138169, -25504, -33534, 250]];

/** Class groups that share one row of boards: main roads, streets, service roads. */
const group = (e: Edge) => e.cls <= Cls.TERTIARY ? e.flags & EF.LINK ? 1 : 0 : e.cls <= Cls.UNCLASSIFIED ? 2 : 3;
const usable = (e: Edge) => e.cls < Cls.TRACK && !(e.flags & (EF.ROUNDABOUT | EF.CLOSED | EF.UNPAVED));
/** Disc size: 0.6 m on streets, 0.9 m on main roads, 1.2 m on highways. */
export const discSize = (e: Edge) => e.cls <= Cls.TRUNK ? e.flags & EF.LINK ? .9 : 1.2 : e.cls <= Cls.TERTIARY ? .9 : .6;
/** A wide one-way road has boards on both sides. */
const twoSided = (e: Edge) => !!(e.flags & EF.ONEWAY) && e.lf >= 3 && e.cls <= Cls.TERTIARY && !(e.flags & EF.LINK);

/** Things a post must not stand in, by 25 m cells. */
interface Block { x: number; y: number; r: number }
interface Site { at: Map<number, Block[]>; box: Map<number, number[][]>; area: Map<number, Float32Array[][]>; park: Float32Array[][] }
const CELL = 25, cell = (x: number, y: number) => Math.floor(x / CELL) * 65536 + Math.floor(y / CELL);
const known = new WeakMap<Tile, Site>();
const put = <T>(m: Map<number, T[]>, x0: number, y0: number, x1: number, y1: number, v: T) => { for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(y0 / CELL); j <= Math.floor(y1 / CELL); j++) { const k = i * 65536 + j; (m.get(k) ?? m.set(k, []).get(k)!).push(v); } };

function* site(w: World, t: Tile): Generator<void, void, void> {
  if (known.has(t)) return; const s: Site = { at: new Map(), box: new Map(), area: new Map(), park: [] }, dot = (x: number, y: number, r: number) => put(s.at, x - r, y - r, x + r, y + r, { x, y, r });
  const area = (rings: Float32Array[]) => { const r = rings[0]; let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < r.length; i += 2) { a = Math.min(a, r[i]); c = Math.max(c, r[i]); b = Math.min(b, r[i + 1]); d = Math.max(d, r[i + 1]); } put(s.area, t.ox + a, t.oy + b, t.ox + c, t.oy + d, rings); };
  for (const f of t.fillets) area(f); yield; for (const q of t.water) area(q.rings); for (const g of t.ground) if (g.k === 11) s.park.push(g.rings);
  yield; const own = new Map(t.edges.map(e => [e.id, e])), on = (id: number, dir: Dir, m: number, lat: number, r: number) => { const e = own.get(id); if (e) { const p = w.at(e, dir, m, lat); dot(p.x, p.y, r); } };
  for (const c of t.signals) for (const a of c.ap) on(a.edge, a.dir, a.s, (own.get(a.edge)?.hw ?? 0) + .9, APART);
  for (const q of t.stops) { const e = own.get(q.edge); if (e) on(q.edge, q.dir, q.dir === 1 ? q.s : e.len - q.s, e.hw + .9, APART); }
  for (const q of t.posts ?? []) dot(q.x, q.y, APART); for (const b of t.bus) dot(t.ox + b.x, t.oy + b.y, 4); for (const l of t.lamps) dot(t.ox + l.x, t.oy + l.y, 1.2);
  // Where src/core/guideSigns.ts puts the posts of the direction boards at a junction.
  for (const b of t.signs) { const e = own.get(b.from); if (!e || e.cls > 7) continue; const d: Dir = e.b === b.node ? 1 : -1; for (const back of e.cls < 2 ? [30, 62] : [24, 32, 38]) if (e.len > back) for (const l of [e.hw + .9, -e.hw - .9]) on(b.from, d, e.len - back, l, APART); }
  // Where people cross, along the whole width.
  for (const c of t.crossings) { const e = own.get(c.edge); if (e) for (let l = -e.hw - 3; l <= e.hw + 3; l += 2) on(c.edge, 1, c.s, l, 4); }
  yield; const each = function* (q: Rows, n: number, f: (d: Float32Array, o: number) => void): Generator<void, void, void> { for (let i = 0; i < q.n; i++) { f(q.d, i * n); if (i % 300 === 299) yield; } };
  if (t.street) {
    yield* each(t.street.items, ITEM, (d, o) => { const r = SOLID[d[o + 5]]; if (r) dot(t.ox + d[o], t.oy + d[o + 1], r * d[o + 4] + (d[o + 5] < 4 ? 1.1 : .5)); });
    const box = (d: Float32Array, o: number, l: number, b: number) => { const x = t.ox + d[o], y = t.oy + d[o + 1]; put(s.box, x - 4, y - 4, x + 4, y + 4, [x, y, d[o + 3], l, b]); };
    yield* each(t.street.cars, CAR, (d, o) => box(d, o, 5.6, 2.3)); yield* each(t.street.bays, BAY, (d, o) => box(d, o, d[o + 7], d[o + 6]));
  }
  known.set(t, s);
}

/** The road after this one for a driver who goes straight on, when that driver is also the main one there. */
interface Arc { e: Edge; d: Dir }
const key = (a: Arc) => a.e.id * 2 + (a.d === 1 ? 0 : 1);

/**
 * Lays out the boards of one tile. Works in steps, so that the game can spread it over frames.
 * It reads the tile and its eight neighbours and nothing further away, so the result depends only on which of those nine are in the world, never on the order they came in.
 */
export function* limitSteps(w: World, t: Tile): Generator<void, LimitSign[], void> {
  const near = new Map<string, Tile>(); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const q = w.tiles.get(`${t.tx + i}_${t.ty + j}`); if (q) near.set(q.key, q); }
  const sites: Site[] = []; for (const q of near.values()) { yield* site(w, q); sites.push(known.get(q)!); yield; }
  const out: LimitSign[] = [], done = new Set<number>(), here = (e: Edge) => near.has(e.tile);
  const flows = (n: number, into: boolean): Arc[] => { const l: Arc[] = []; for (const e of w.nodes.get(n) ?? []) if (here(e) && !(e.flags & EF.CLOSED)) { if ((into ? e.b : e.a) === n) l.push({ e, d: 1 }); if ((into ? e.a : e.b) === n && !(e.flags & EF.ONEWAY)) l.push({ e, d: -1 }); } return l; };
  const start = (a: Arc) => a.d === 1 ? a.e.a : a.e.b, end = (a: Arc) => a.d === 1 ? a.e.b : a.e.a, headIn = (a: Arc) => a.d === 1 ? endH(a.e, false) : endH(a.e, true) + Math.PI, headOut = (a: Arc) => a.d === 1 ? endH(a.e, true) : endH(a.e, false) + Math.PI;
  /** Smaller is a better continuation, Infinity is none. */
  const fit = (a: Arc, b: Arc) => { if (a.e === b.e || !usable(b.e) || !usable(a.e) || group(a.e) !== group(b.e)) return Infinity; const u = Math.abs(angle(headIn(b) - headOut(a))); return u > .9 ? Infinity : u + (a.e.name === b.e.name ? 0 : .5) + Math.abs(a.e.cls - b.e.cls) * .2 + (key(a) + key(b)) * 1e-9; };
  const best = (l: Arc[], f: (a: Arc) => number) => { let r: Arc | null = null, c = Infinity; for (const a of l) { const v = f(a); if (v < c) { c = v; r = a; } } return r; };
  const after = (a: Arc) => { const n = end(a), b = best(flows(n, false), q => fit(a, q)); if (!b) return null; const r = best(flows(n, true), q => fit(q, b)); return r && r.e === a.e && r.d === a.d ? b : null; };
  const before = (b: Arc) => { const n = start(b), a = best(flows(n, true), q => fit(q, b)); if (!a) return null; const r = best(flows(n, false), q => fit(a, q)); return r && r.e === b.e && r.d === b.d ? a : null; };

  /** Can a post stand here, clear of lanes, houses, water, crossings, parked cars and everything else that has a post? */
  const free = (x: number, y: number, z: number, r: number, own: Edge) => {
    for (const e of w.edgesNear(x, y)) if (here(e)) { const p = w.project(e, x, y); if (p.d >= halfAt(e, p.s, p.lat) + (e === own ? .1 : r + .1)) continue; const g = w.centreZ(e, p.i, p.t) - z; if (g < 5.6 && g > -3.6) return false; }
    for (const { t: q, b } of w.buildingsNear(x, y)) if (near.has(q.key) && inside(b.rings[0], x - q.ox, y - q.oy)) return false; return true;
  };
  /** Would drivers on a bigger road beside it take this board for theirs? Then it has to stand further in, where the smaller road has turned away. */
  const fools = (x: number, y: number, h: number, own: Edge) => {
    if (!group(own)) return false; for (const l of [0, 9]) for (const e of w.edgesNear(x - Math.sin(h) * l, y + Math.cos(h) * l)) if (e !== own && here(e) && e.speed !== own.speed && (e.cls < own.cls || group(e) < group(own))) { const p = w.project(e, x, y), c = Math.cos(h - p.h); if (p.d < e.hw + BESIDE && (c > .62 || c < -.62 && !(e.flags & EF.ONEWAY))) return true; } return false;
  };
  const clear = (x: number, y: number, r: number) => {
    const k = cell(x, y); for (const s of sites) { if (s.at.get(k)?.some(b => (b.x - x) ** 2 + (b.y - y) ** 2 < b.r ** 2)) return false; if (s.box.get(k)?.some(b => boxHit(x, y, 0, r, r, b[0], b[1], b[2], b[3], b[4]))) return false; }
    for (const q of near.values()) if (known.get(q)!.area.get(k)?.some(a => inside(a[0], x - q.ox, y - q.oy) && !a.slice(1).some(h => inside(h, x - q.ox, y - q.oy)))) return false; return true;
  };
  /** Boards of this run, also those outside the tile that were only laid out to continue the row. */
  const stood = new Map<number, LimitSign[]>(), alone = (x: number, y: number) => { for (const a of [-APART, 0, APART]) for (const b of [-APART, 0, APART]) for (const q of stood.get(cell(x + a, y + b)) ?? []) if ((q.x - x) ** 2 + (q.y - y) ** 2 < APART ** 2) return false; return true; };

  function stand(a: Arc, s: number, side: 1 | -1): LimitSign | null {
    const { e, d } = a, hw = halfAt(e, d === 1 ? s : e.len - s, side * d), big = discSize(e), o = [-7, 0, 7].map(k => w.at(e, d, Math.max(0, Math.min(e.len, s + k)), 0).o), lo = Math.min(...o), hi = Math.max(...o), roof = e.flags & (EF.TUNNEL | EF.COVERED), min = w.minSpeed?.get(e.id), /* room for the blue disc, and for the plate of an estimate between the two */ low = min ? Math.min(big, lo >= .3 ? .9 : big) * (MIN_SIZE + .03 + (e.cf & CF.SPEED ? .32 : 0)) : 0, sign = (p: { x: number; y: number; h: number }, z: number, size: number, up: number, mount: Mount): LimitSign => ({ x: p.x, y: p.y, z, heading: angle(p.h), limit: e.speed, min, estimated: !!(e.cf & CF.SPEED), size, up: mount === Mount.CEILING ? up : up + low, mount, edge: e.id, dir: d, s, side });
    { const p = w.at(e, d, s, side * (hw + .6)); if (hi > -2 && fools(p.x, p.y, p.h, e)) return null; }
    if (roof && hi <= -2) { const n = d === 1 ? e.lf : e.lb, p = w.at(e, d, s, laneCentre(e, d, side > 0 ? n - 1 : 0)), size = Math.min(big, .75), c = w.at(e, d, s, 0).z + 5.6; return alone(p.x, p.y) ? sign(p, c, size, -.12 - size / 2, Mount.CEILING) : null; }
    if (lo >= .3) { const size = Math.min(big, .9), p = w.at(e, d, s, side * (hw + .47)); return free(p.x, p.y, p.z, .1, e) && clear(p.x, p.y, .1) && alone(p.x, p.y) ? sign(p, p.z, size, 2.35 + size / 2, Mount.PARAPET) : null; }
    if (lo <= -.3 || hi >= .3) return null;
    // On the ground: the disc ends beside the paved edge, never above it. Further out when something is in the way.
    for (const more of [0, .5, 1, 1.6, 2.4, 3.4]) { const p = w.at(e, d, s, side * (hw + big / 2 + .2 + more)), z = w.terrain(p.x, p.y), c = w.at(e, d, s, 0).z; if (Math.abs(z - c) > 1.2) continue; if (free(p.x, p.y, z, big / 2, e) && clear(p.x, p.y, .3) && alone(p.x, p.y)) return sign(p, z, big, 2.35 + big / 2 + Math.max(0, c - z), Mount.GROUND); }
    return null;
  }
  const keep = (b: LimitSign, mine: boolean) => { const k = cell(b.x, b.y); (stood.get(k) ?? stood.set(k, []).get(k)!).push(b); if (mine) out.push(b); };

  /** One row of boards along a road, from its start or from where the neighbouring tiles begin. */
  function* row(first: Arc): Generator<void, void, void> {
    const back: Arc[] = [], seen = new Set([key(first)]); let a: Arc | null = first, away = 0, cut = false;
    for (let p = before(a); p; p = before(a)) { if (seen.has(key(p))) break; if (done.has(key(p)) || away > BACK) { cut = true; break; } seen.add(key(p)); back.unshift(p); away = p.e.tile === t.key ? 0 : away + p.e.len; a = p; yield; }
    const line = [...back, first]; away = 0; for (let n = after(first); n && !seen.has(key(n)) && away < 600; n = after(n)) { seen.add(key(n)); line.push(n); away = n.e.tile === t.key ? 0 : away + n.e.len; yield; }
    let stop = line.length; while (line[stop - 1].e.tile !== t.key) stop--;
    /** metres that lie ahead, and metres with the same limit */ const left = new Float64Array(line.length + 1), same = new Float64Array(line.length + 1); for (let i = line.length - 1; i >= 0; i--) { left[i] = left[i + 1] + line[i].e.len; same[i] = line[i].e.len + (line[i + 1]?.e.speed === line[i].e.speed ? same[i + 1] : 0); }
    const gap = REPEAT[line[0].e.cls] ?? 0; let at = 0, last = cut ? -gap / 2 : -1e9, shown = cut ? line[0].e.speed : 0, name = cut ? line[0].e.name : -2, due = -1, now = false;
    for (let i = 0; i < stop; i++) {
      const q = line[i], e = q.e, g = group(e), prev = i ? line[i - 1] : null, inflow = flows(start(q), true).filter(r => r.e !== e && r.e !== prev?.e), mine = e.tile === t.key; done.add(key(q)); yield;
      const [trimIn, trimOut] = q.d === 1 ? [e.trimA, e.trimB] : [e.trimB, e.trimA], news = e.speed !== shown && same[i] >= 40; if (now && e.speed === shown) { due = -1; now = false; }
      // Why a board is due here: another limit, a road that joins, or the start of a road. A link only shows a limit that differs from the road it leaves.
      if (prev ? news && prev.e.speed !== e.speed : !cut && news && inflow.length && (g !== 3 || left[i] >= LANE) && (g === 1 ? inflow.some(r => r.e.speed !== e.speed) : g > 1 && inflow.every(r => r.e.speed !== e.speed))) { due = at + trimIn + 2; now = true; }
      else if ((prev || !cut) && !now) {
        const cls = Math.min(9, ...inflow.map(r => r.e.cls)), turn = g === 0 ? !prev || cls <= Cls.TERTIARY || e.name >= 0 && e.name !== name : g === 2 ? cls <= Cls.TERTIARY : g === 3 && left[i] >= LANE && cls <= Cls.UNCLASSIFIED; if (turn) due = at + trimIn + PAST[e.cls];
      }
      if (e.name >= 0) name = e.name;
      let fix = Infinity; if (e.cls === Cls.MOTORWAY && g === 0) for (const [, x, y, h] of PLACED) if (Math.abs(x - e.x[0]) < e.len + 9 && Math.abs(y - e.y[0]) < e.len + 9) { const p = w.project(e, x, y); if (p.over < .5 && p.d < e.hw + 3 && Math.cos((90 - h) * Math.PI / 180 - p.h - (q.d === 1 ? 0 : Math.PI)) > .9) fix = at + (q.d === 1 ? p.s : e.len - p.s); }
      if (g < 3 || !parking(e)) for (let s = at + trimIn + 2, hi = at + e.len - trimOut - 3; s <= hi; s += STEP) {
        if (s > fix + STEP) fix = Infinity; const want = Math.min(fix, due >= 0 ? now || e.speed !== shown ? due : Math.max(due, last + AGAIN[e.cls]) : gap && g < 2 ? last + gap : Infinity); if (want > hi) break; if (s < want) s += Math.ceil((want - s) / STEP) * STEP; if (s > hi) break;
        const b = stand(q, s - at, 1); if (!b) { yield; continue; } keep(b, mine); if (twoSided(e)) { const m = stand(q, s - at, -1); if (m) keep(m, mine); } last = s; shown = e.speed; due = -1; now = false; if (s >= fix) fix = Infinity;
      }
      at += e.len;
    }
  }
  const parking = (e: Edge) => { const p = w.at(e, 1, e.len / 2, 0); for (const q of near.values()) for (const r of known.get(q)!.park) if (inside(r[0], p.x - q.ox, p.y - q.oy)) return true; return false; };

  for (const e of t.edges) if (usable(e) && e.cls <= Cls.SERVICE && !(e.cls === Cls.SERVICE && e.flags & EF.PRIVATE)) for (const d of (e.flags & EF.ONEWAY ? [1] : [1, -1]) as Dir[]) if (!done.has(key({ e, d }))) yield* row({ e, d });
  return out;
}
/** The whole layout at once. */
export function layoutLimits(w: World, t: Tile): LimitSign[] { const g = limitSteps(w, t); for (;;) { const r = g.next(); if (r.done) return r.value; } }

/** Two tiles may both put a board near their border. The one of the lower road number stays, so both tiles agree without asking each other. */
export function apart(own: LimitSign[], others: LimitSign[]): LimitSign[] {
  if (!others.length) return own; return own.filter(a => !others.some(b => b.edge < a.edge && Math.abs(a.x - b.x) < 45 && Math.abs(a.y - b.y) < 45 && (Math.hypot(a.x - b.x, a.y - b.y) < APART || a.limit === b.limit && a.side === b.side && Math.cos(a.heading - b.heading) > .95 && Math.hypot(a.x - b.x, a.y - b.y) < 45 && Math.abs((a.x - b.x) * Math.sin(a.heading) - (a.y - b.y) * Math.cos(a.heading)) < 3)));
}
