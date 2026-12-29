/** Where a billboard may stand. Used by tools/boardPlaces.ts, which looks for places, and by tests/boardsAds.test.ts, which checks each one on the finished map. */
import { adPosts, COLUMN, OVER, heightOf, type AdPlace } from '../src/core/boardsAds';
import { halfAt } from '../src/core/tapers';
import { EF, type Dir, type Edge } from '../src/core/types';
import type { Rail } from '../src/core/rail';
import type { World } from '../src/core/world';

/** A point of a road in the way of travel, d metres from where the walk began. */
export interface Way { edge: Edge; dir: Dir; s: number; x: number; y: number; z: number; h: number; d: number; o: number }
const turn = (a: number) => Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
/** Follows a road, against the traffic (back) or with it, and gives a point every step metres. At a junction it takes the straightest road of the same class. */
export function follow(w: World, edge: Edge, dir: Dir, s: number, far: number, back: boolean, step = 10): Way[] {
  const l: Way[] = []; let e = edge, D = dir, at = s, d = 0;
  for (let i = 0; i < 80; i++) {
    while (d <= far && (back ? at >= 0 : at <= e.len)) { const p = w.at(e, D, at, 0); l.push({ edge: e, dir: D, s: at, ...p, d }); d += step; at += back ? -step : step; } if (d > far) break;
    const n = back === (D === 1) ? e.a : e.b, h = w.at(e, D, back ? 0 : e.len, 0).h; let best: { e: Edge; D: Dir } | null = null, c0 = .9;
    for (const q of w.nodes.get(n) ?? []) for (const k of [1, -1] as Dir[]) { if (q === e || q.flags & (EF.CLOSED | EF.PRIVATE) || k === -1 && q.flags & EF.ONEWAY || (back === (k === 1) ? q.b : q.a) !== n) continue; const c = turn(w.at(q, k, back ? q.len : 0, 0).h - h) + Math.abs(q.cls - e.cls) * .2 + ((q.flags ^ e.flags) & EF.LINK ? .4 : 0); if (c < c0) { c0 = c; best = { e: q, D: k }; } }
    if (!best) break; const over = back ? -at : at - e.len; e = best.e; D = best.D; at = back ? e.len - over : over;
  } return l;
}
const within = (rings: readonly Float32Array[], x: number, y: number) => { let c = false; for (const r of rings) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > y !== r[j + 1] > y && x < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
const tileAt = (w: World, x: number, y: number) => w.tiles.get(`${Math.floor(x / 1000)}_${Math.floor(y / 1000)}`);
export const inWater = (w: World, x: number, y: number) => { const t = tileAt(w, x, y); return !!t && t.water.some(q => within(q.rings, x - t.ox, y - t.oy)); };
export const onWalk = (w: World, x: number, y: number) => { const t = tileAt(w, x, y); return !!t && t.sidewalks.some(q => within(q, x - t.ox, y - t.oy)); };
export const inHouse = (w: World, x: number, y: number, above = -1e9) => w.buildingsNear(x, y).some(({ t, b }) => w.terrain(x, y) + b.h > above && within(b.rings, x - t.ox, y - t.oy));
/** Roads whose paving comes nearer than pad, with the height of the paving. */
export function* paving(w: World, x: number, y: number, pad: number): Generator<{ e: Edge; z: number }> { for (const e of w.edgesNear(x, y)) { const p = w.project(e, x, y); if (p.over < pad + .5 && Math.abs(p.lat) < halfAt(e, p.s, p.lat) + pad) yield { e, z: w.centreZ(e, p.i, p.t) }; } }
/** Metres to the nearest track in the open, in plan. */
export function toRail(rail: Rail, x: number, y: number): number { let m = 1e9; for (const d of rail.decks) for (let i = 4; i < d.c.length; i += 4) { const ax = d.c[i - 4], ay = d.c[i - 3]; if (Math.abs(ax - x) + Math.abs(ay - y) > 400) continue; const dx = d.c[i] - ax, dy = d.c[i + 1] - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))); m = Math.min(m, Math.hypot(ax + dx * t - x, ay + dy * t - y)); } return m; }

/** Points along the face, in plan. */
const across = (p: AdPlace, step = 1): [number, number][] => { const n = Math.max(2, Math.ceil(p.w / step)), l: [number, number][] = []; for (let i = 0; i <= n; i++) { const a = (i / n - .5) * (p.w + .4); l.push([p.x + Math.sin(p.h) * a, p.y - Math.cos(p.h) * a]); } return l; };
export const feet = (p: AdPlace): [number, number, number][] => p.legs ? p.legs.map(([a, z]) => [p.x + Math.sin(p.h) * a, p.y - Math.cos(p.h) * a, z]) : [[p.x, p.y, p.z]];
/** What stands in the way of a board, in words, or null. Boards that are solids already have to be taken out of the world before. */
export function trouble(w: World, rail: Rail, p: AdPlace): string | null {
  const H = heightOf(p), top = p.u + H;
  if (p.k !== 'wall') for (const [x, y, z] of feet(p)) {
    const r = p.k === 'city' ? .75 : p.legs ? .35 : COLUMN + .35, deck = !!p.legs && z - w.terrain(x, y) > 1; if (inWater(w, x, y) && !deck) return 'water';
    for (const q of paving(w, x, y, deck ? .02 : p.k === 'city' ? .45 : r)) if (deck ? Math.abs(q.z - z) < 4 : true) return 'road'; if (inHouse(w, x, y)) return 'house'; if (!deck && toRail(rail, x, y) < 6) return 'rail';
    /* a leg on a bridge stands on its side wall */ for (let v = Math.max(z, w.terrain(x, y)) + (deck ? 1.6 : .5); v < p.u; v += 1.5) if (w.solids.hit(x, y, v, r)) return 'solid';
  }
  if (p.k === 'city') { // people walk past it, and nobody has to look around it before a crossing
    for (const a of [.8, 1.3, 1.8]) if (!onWalk(w, p.x + Math.sin(p.h) * a, p.y - Math.cos(p.h) * a)) return 'narrow'; for (const e of w.edgesNear(p.x, p.y)) { const t = w.tiles.get(e.tile); for (const c of t?.crossings ?? []) if (c.edge === e.id) { const q = w.at(e, 1, c.s, 0); if (Math.hypot(q.x - p.x, q.y - p.y) < e.hw + 12) return 'crossing'; } }
  }
  /* no lamp post or trunk between the panel and the people who come towards it */
  if (p.k === 'city') for (let f = 1; f <= 8; f += .4) for (const a of [-.45, 0, .45]) if (w.solids.hit(p.x - Math.cos(p.h) * f + Math.sin(p.h) * a, p.y - Math.sin(p.h) * f - Math.cos(p.h) * a, p.z + 2.6, .2)) return 'post';
  const sides = p.k === 'wall' ? [-.9] : p.k === 'city' ? [0] : [-1.4, 0, 1.2];
  for (const [x0, y0] of across(p, p.k === 'city' ? .4 : 1)) for (const f of sides) { const x = x0 + Math.cos(p.h) * f, y = y0 + Math.sin(p.h) * f;
    for (const q of paving(w, x, y, p.k === 'city' ? .3 : .6)) if (q.z < top + .5 && q.z + (p.legs || p.k === 'wall' ? OVER : OVER + .4) > p.u) return 'lanes'; if (toRail(rail, x, y) < (p.k === 'city' ? 1 : 7)) return 'rail';
    if (inHouse(w, x, y, p.u - 1)) return 'house'; for (let v = p.u; v <= top + .3; v += p.k === 'city' ? .45 : 1.25) if (w.solids.hit(x, y, v, p.k === 'wall' ? .1 : .3)) return 'solid'; if (p.k !== 'city') for (const m of w.solids.marksAt(x, y)) if (within(m.b.rings, x, y) && w.terrain(m.x, m.y) + m.b.h > p.u) return 'landmark'; }
  /* near a junction the game leaves out things that stand in the bend */ if (p.k !== 'wall') { w.standing.set('ads', adPosts([p])); const ok = [...adPosts([p])].every(q => p.legs || w.solids.hit(q[0], q[1], q[3] + 1.5, 0)); w.standing.set('ads', []); if (!ok) return 'bend'; }
  return null;
}
/** Does the board stand between an eye and a point? */
export function hides(p: AdPlace, ex: number, ey: number, ez: number, tx: number, ty: number, tz: number): boolean {
  const X = Math.sin(p.h), Y = -Math.cos(p.h), nx = Math.cos(p.h), ny = Math.sin(p.h), a = (ex - p.x) * nx + (ey - p.y) * ny, b = (tx - p.x) * nx + (ty - p.y) * ny; if (a * b >= 0 || Math.abs(a) < .1) return false; const t = a / (a - b), x = ex + (tx - ex) * t, y = ey + (ty - ey) * t, z = ez + (tz - ez) * t, l = (x - p.x) * X + (y - p.y) * Y;
  return Math.abs(l) < p.w / 2 && z > p.u - .3 && z < p.u + heightOf(p) || !p.legs && p.k !== 'wall' && Math.abs(l) < COLUMN && z < p.u;
}
/** A sign that has to stay in view: where it is, the way its readers travel, and its height. */
export interface Seen { x: number; y: number; z: number; h: number; name: string }
/** Is a sign hidden from more than a tenth of the last 200 m before it? */
export function hiddenSign(p: AdPlace, s: Seen, way: readonly Way[]): boolean { let n = 0, m = 0; for (const q of way) { if (q.d < 20 || q.d > 200) continue; for (const l of [-3.5, 0, 3.5]) { m++; if (hides(p, q.x + Math.sin(q.h) * l, q.y - Math.cos(q.h) * l, q.z + 1.2, s.x, s.y, s.z)) n++; } } return n > m * .1; }
/** The tower that every driver looks for: x, y and heights of points on it. */
export const TOWER = { x: -2605, y: -5294, up: [80, 200, 350, 500, 650, 800] };
export function hidesTower(p: AdPlace, way: readonly Way[]): boolean { if (Math.hypot(p.x - TOWER.x, p.y - TOWER.y) > 9000) return false; for (const q of way) if (q.d >= 30 && Math.cos(Math.atan2(TOWER.y - q.y, TOWER.x - q.x) - q.h) > .5) for (const u of TOWER.up) if (hides(p, q.x, q.y, q.z + 1.2, TOWER.x, TOWER.y, u)) return true; return false; }
/** Do crowns of the palms on the map cover the sight from an eye to the middle or either side of the board? */
export function crowned(w: World, p: AdPlace, q: Way): boolean {
  const z1 = p.u + heightOf(p) / 2, e = q.z + 1.2; let hid = 0; for (const a of [-.32, 0, .32]) {
    const tx = p.x + Math.sin(p.h) * a * p.w, ty = p.y - Math.cos(p.h) * a * p.w, dx = tx - q.x, dy = ty - q.y, L = dx * dx + dy * dy; let on = false;
    for (const t of w.tiles.values()) { if (on || Math.abs(t.ox + 500 - q.x) > 720 || Math.abs(t.oy + 500 - q.y) > 720) continue; for (const c of t.palms) { const x = c.x + t.ox - q.x, y = c.y + t.oy - q.y, u = (x * dx + y * dy) / L; if (u < 0 || u > 1 || Math.abs(x * dy - y * dx) > 2 * Math.sqrt(L)) continue; const z = e + (z1 - e) * u - w.terrain(c.x + t.ox, c.y + t.oy); if (z > 5 && z < 9) { on = true; break; } } }
    if (on) hid++;
  } return hid > 0;
}
/** Share of the last 130 to 50 m on which a driver sees the picture. */
export function readable(w: World, p: AdPlace, way: readonly Way[]): number {
  let n = 0, m = 0; const z1 = p.u + heightOf(p) / 2; for (const q of way) { if (q.d < 50 || q.d > 130) continue; m++; let ok = !crowned(w, p, q); const D = Math.hypot(p.x - q.x, p.y - q.y); for (let a = 6; a < D - 3 && ok; a += 3) { const t = a / D, x = q.x + (p.x - q.x) * t, y = q.y + (p.y - q.y) * t, z = q.z + 1.2 + (z1 - q.z - 1.2) * t; if (inHouse(w, x, y, z) || w.solids.hit(x, y, z, .05)) ok = false; } if (ok) n++; } return m ? n / m : 0;
}
