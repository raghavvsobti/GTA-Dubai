/** Finds places for the billboards on the map and writes data/boards_places.json: node tools/boardPlaces.mjs [zone]
 *  Before every toll gate one board in each direction, 150 to 350 m ahead. The others from the list below: a road and a point, and the nearest place that keeps all rules of tools/boardRules.ts is taken. */
import { readFileSync, writeFileSync } from 'node:fs';
import { FACE, OVER, type AdKind, type AdPlace } from '../src/core/boardsAds';

import { layoutPortal, type Gate } from '../src/core/salik';
import { halfAt } from '../src/core/tapers';
import { EF, type Dir, type Edge } from '../src/core/types';
import type { World } from '../src/core/world';
import { follow, hiddenSign, hidesTower, inHouse, onWalk, readable, trouble, type Way } from './boardRules';
import { cityAt, signsNear, type City } from '../tests/adCity';

type Want = { k: AdKind; zone: string; at: [number, number]; road?: RegExp; /** 1: the way of the road that goes north or east, -1 the other */ way?: 1 | -1; l: string[]; /** a second board after it with this picture */ next?: string; far?: number };
const SZR = /^Sheikh Zayed Road/, KHAIL = /^Al Khail Road/;
const WANT: Want[] = [
  { k: 'pole', zone: 'szr', at: [-1500, -2700], road: SZR, way: 1, l: ['betterish-not'] }, { k: 'pole', zone: 'szr', at: [-4700, -6800], road: SZR, way: -1, l: ['vibecheck-taste'] }, { k: 'pole', zone: 'szr', at: [-7600, -10300], road: SZR, way: 1, l: ['reelbrain-use'] },
  { k: 'pole', zone: 'szr', at: [-8800, -11800], road: SZR, way: -1, l: ['lastpuff-breath'], next: 'lastpuff-only' }, { k: 'pole', zone: 'szr', at: [-13800, -17800], road: SZR, way: 1, l: ['closeout-home'] }, { k: 'pole', zone: 'szr', at: [-16500, -20800], road: SZR, way: -1, l: ['lastsip-seven'] },
  { k: 'screen', zone: 'szr', at: [-2600, -4100], road: SZR, way: -1, l: ['swipewipe-sides', 'betterish-win', 'vibecheck-film', 'tijori-where'] }, { k: 'screen', zone: 'downtown', at: [-1700, -4600], road: /^(Financial Cent|Al Mustaqbal|Sheikh Mohammed bin Rashid)/, l: ['vibecheck-taste', 'reelbrain-noodles', 'closeout-cuts', 'swipewipe-sunsets'] },
  { k: 'pole', zone: 'khail', at: [-3500, -8600], road: KHAIL, way: 1, l: ['tijori-where'], next: 'tijori-texts' }, { k: 'pole', zone: 'khail', at: [-1200, -7000], road: KHAIL, way: -1, l: ['reelbrain-noodles'] }, { k: 'pole', zone: 'khail', at: [-6000, -11500], road: KHAIL, way: -1, l: ['lastpuff-today'], far: 2500 },
  { k: 'pole', zone: 'marina', at: [-15300, -17300], road: /^(King Salman|Al Sufouh|Al Marsa|Jumeirah Beach Road|Al Falak|Al Naseem|Al Khayay)/, l: ['swipewipe-forty'], next: 'swipewipe-one', far: 3500 }, { k: 'city', zone: 'marina', at: [-16300, -18500], l: ['betterish-win', 'betterish-not'] }, { k: 'city', zone: 'marina', at: [-16650, -18050], l: ['swipewipe-sunsets', 'swipewipe-sides'] },
  { k: 'city', zone: 'deira', at: [3000, 1900], l: ['tijori-texts', 'tijori-where'] }, { k: 'city', zone: 'deira', at: [3400, 2600], l: ['vibecheck-film', 'vibecheck-taste'] }, { k: 'city', zone: 'deira', at: [2700, 2700], l: ['closeout-home', 'closeout-cuts'] }, { k: 'wall', zone: 'deira', at: [3000, 2200], l: ['betterish-win'], far: 1500 },
  { k: 'city', zone: 'karama', at: [460, 330], l: ['closeout-cuts', 'closeout-home'] }, { k: 'city', zone: 'karama', at: [800, 200], l: ['lastsip-evening', 'lastsip-seven'] }, { k: 'city', zone: 'karama', at: [250, 750], l: ['reelbrain-noodles', 'reelbrain-use'] }, { k: 'wall', zone: 'karama', at: [500, 500], l: ['reelbrain-use'], far: 1300 },
  { k: 'pole', zone: 'airport', at: [6200, 500], road: /^Airport Road|^Al Garhoud Road|^Al Ittihad/, l: ['swipewipe-sunsets'] }, { k: 'pole', zone: 'airport', at: [6600, 2200], road: /^Airport Road|^Casablanca|^Al Ittihad|^Al Garhoud|^Al Nahda|^Al Quds|^Beirut/, l: ['betterish-not'], far: 2500 }, { k: 'city', zone: 'airport', at: [6400, 700], l: ['lastpuff-today', 'lastpuff-air'], far: 1500 },
  { k: 'wall', zone: 'mall', at: [-1600, -5050], l: ['vibecheck-film'] }, { k: 'city', zone: 'mall', at: [-1750, -5350], l: ['tijori-tolls', 'tijori-texts'], far: 700 }, { k: 'city', zone: 'downtown', at: [-2500, -5700], l: ['lastpuff-air', 'lastpuff-today'] }, { k: 'city', zone: 'downtown', at: [-2950, -5450], l: ['vibecheck-taste', 'vibecheck-film'] }, { k: 'wall', zone: 'downtown', at: [-3500, -5700], l: ['lastsip-seven'], far: 1500 },
  { k: 'city', zone: 'jumeirah', at: [-3500, -2500], l: ['swipewipe-one', 'swipewipe-forty'], far: 2500 }
];
const only = process.argv[2], old = JSON.parse(readFileSync('data/boards_places.json', 'utf8')).places as AdPlace[], man = JSON.parse(readFileSync('public/world/manifest.json', 'utf8')) as { salik: Gate[] }, out: AdPlace[] = [], r2 = (v: number) => Math.round(v * 100) / 100, r4 = (v: number) => Math.round(v * 1e4) / 1e4;
const others: { x: number; y: number; l: string }[] = [];
const near = (x: number, y: number, r: number) => others.some(o => Math.hypot(o.x - x, o.y - y) < r);

/** A board on one column beside a point of a road. Right of the road first, near the paving first, large first. */
function pole(c: City, q: Way, k: AdKind, l: string[], zone: string, /** the last try: small steps, one more height and size, the same rules */ fine = false): AdPlace | null {
  const w = c.w; if (q.edge.flags & (EF.TUNNEL | EF.COVERED)) return null; for (const f of fine ? [1, .8, .65, .55] : [1, .8, .65]) for (const side of [1, -1]) { if (side === -1 && !(q.edge.flags & EF.ONEWAY)) continue; const W = FACE[k][0] * f, hw = halfAt(q.edge, q.dir === 1 ? q.s : q.edge.len - q.s, side * q.dir);
    for (let o = 1.6; o < (fine ? 48 : 34); o += fine ? .4 : .8) { const p = w.at(q.edge, q.dir, q.s, side * (hw + o)), g = w.terrain(p.x, p.y); if (Math.abs(g - q.z) > 9) continue; for (const up of fine ? [OVER + .6, 9, 11, 13, 15] : [OVER + .6, 9, 11]) {
      const a: AdPlace = { k, zone, x: r2(p.x), y: r2(p.y), z: r2(g), h: r4(q.h - side * .13), u: r2(Math.max(q.z, g) + up), w: r2(W), l }; if (trouble(w, c.rail, a)) continue; if (sees(c, a, q)) return a; } } }
  return null;
}
/** Nothing important is hidden behind it, and it can be read itself. */
function sees(c: City, a: AdPlace, q: Way): boolean {
  const way = follow(c.w, q.edge, q.dir, q.s, 420, true); if (hidesTower(a, way)) return false; if (a.k !== 'gantry' && readable(c.w, a, way) < .8) return false;
  for (const s of signsNear(c, a.x, a.y, 420)) if (hiddenSign(a, s, s.way())) return false; return true;
}
/** A frame of its own over all lanes that run the same way. */
function gantry(c: City, q: Way, l: string[], zone: string): AdPlace | null {
  const w = c.w, rx = Math.sin(q.h), ry = -Math.cos(q.h), edges: [number, 1 | -1, number][] = [], seen = new Set<Edge>(), spans: { e: Edge; dir: Dir; s: number; a: number; b: number }[] = []; if (q.edge.flags & (EF.TUNNEL | EF.COVERED)) return null;
  for (let o = -30; o <= 30; o += 3) for (const e of w.edgesNear(q.x + rx * o, q.y + ry * o)) { if (seen.has(e)) continue; seen.add(e); const p = w.project(e, q.x, q.y); if (p.over > .5 || Math.cos(p.h - q.h) < .9 || !(e.flags & EF.ONEWAY) || Math.abs(w.centreZ(e, p.i, p.t) - q.z) > 2) continue; const m = w.at(e, 1, p.s, 0), at = (m.x - q.x) * rx + (m.y - q.y) * ry; if (Math.abs(at) < 34) spans.push({ e, dir: 1, s: p.s, a: at - e.hw, b: at + e.hw }); }
  spans.sort((a, b) => a.a - b.a); const i = spans.findIndex(s => s.e === q.edge); if (i < 0) return null; let i0 = i, i1 = i; while (i0 > 0 && spans[i0].a - spans[i0 - 1].b < 1.2) i0--; while (i1 < spans.length - 1 && spans[i1 + 1].a - spans[i1].b < 1.2) i1++; for (const s of spans.slice(i0, i1 + 1)) edges.push([s.e.id, 1, s.s]);
  const p = layoutPortal(w, { x: q.x, y: q.y, h: q.h, edges }); if (!p || p.legs.length < 2) return null; const legs = [p.legs[0], p.legs[p.legs.length - 1]], L = legs[0].lat, R = legs[1].lat, m = (L + R) / 2; if (R - L > 46 || R - L < 8) return null; const W = Math.min(14, R - L - 1);
  const a: AdPlace = { k: 'gantry', zone, x: r2(q.x + rx * m), y: r2(q.y + ry * m), z: r2(q.z), h: r4(q.h), u: r2(p.hi + OVER + .65), w: r2(W), l, legs: legs.map(g => [r2(g.lat - m), r2(g.z)]) }; return trouble(w, c.rail, a) || !sees(c, a, q) ? null : a;
}
const add = (a: AdPlace) => { out.push(a); others.push({ x: a.x, y: a.y, l: a.l[0] }); console.log(a.zone, a.k, a.l[0], a.x, a.y, `up ${(a.u - a.z).toFixed(1)}`, `wide ${a.w}`); };

if (only) for (const p of old) if (p.zone !== only && !p.zone.startsWith('salik')) others.push({ x: p.x, y: p.y, l: p.l[0] });
const cities = new Map<string, City>(); const load = async (x: number, y: number, r: number) => { const key = [Math.floor((x - r) / 1000), Math.floor((y - r) / 1000), Math.floor((x + r) / 1000), Math.floor((y + r) / 1000)].join(); let c = cities.get(key); if (!c) { cities.clear(); cities.set(key, c = await cityAt(x, y, r)); } return c; };
for (const g of man.salik) {
  const zone = `salik ${g.name}`; if (only && !zone.includes(only)) { for (const p of old) if (p.zone === zone) { out.push(p); others.push({ x: p.x, y: p.y, l: p.l[0] }); } continue; } const c = await load(g.x, g.y, 1450);
  g.gantries.forEach(t => {
    /* the second gate of a pair in the way of travel shows another line */ const north = Math.sin(t.h) > 0, first = !/ (North|South)$/.test(g.name) || north === g.name.endsWith('South'), l = [first ? 'tijori-tolls' : north ? 'tijori-where' : 'tijori-texts'];
    const main = t.edges.map(e => ({ e: c.w.edges.get(e[0])!, s: e[2] })).sort((a, b) => b.e.lf - a.e.lf)[0], way = follow(c.w, main.e, 1, main.s, 350, true).filter(q => q.d >= 150).sort((a, b) => Math.abs(a.d - 230) - Math.abs(b.d - 230));
    let a: AdPlace | null = null; for (const q of way) if ((a = pole(c, q, 'pole', l, zone))) break; if (!a) for (const q of way) if ((a = gantry(c, q, l, zone))) break; if (!a) for (const q of way) if ((a = pole(c, q, 'pole', l, zone, true))) break; if (a) add(a); else { console.log('NO PLACE', zone, t.h, way.length); }
  });
}
for (const v of WANT) {
  if (only && v.zone !== only) { continue; } const far = v.far ?? 1100, c = await load(v.at[0], v.at[1], Math.min(far, 1500)), w = c.w, D = (x: number, y: number) => Math.hypot(x - v.at[0], y - v.at[1]);
  let a: AdPlace | null = null, b: AdPlace | null = null;
  if (v.k === 'wall') a = v.zone === 'mall' ? park(c, v) : wall(c, v); else {
    const list: { q: Way; c: number }[] = []; const named = [...w.edges.values()].filter(e => !(e.flags & (EF.PRIVATE | EF.CLOSED | EF.TUNNEL | EF.ROUNDABOUT)) && (v.road ? v.road.test(c.g.names[e.name]?.[0] ?? '') && !(e.flags & EF.LINK) : e.cls >= 2 && e.cls <= 5));
    for (const e of named) for (const dir of (e.flags & EF.ONEWAY ? [1] : [1, -1]) as Dir[]) for (let s = 6; s < e.len - 6; s += v.k === 'city' ? 7 : 20) { const p = w.at(e, dir, s, 0), d = D(p.x, p.y); if (d > far || v.way && Math.sign(Math.sin(p.h)) !== v.way) continue; let bus = 60; if (v.k === 'city') for (const t of w.tiles.values()) for (const q of t.bus) bus = Math.min(bus, Math.abs(Math.hypot(t.ox + q.x - p.x, t.oy + q.y - p.y) - 9)); list.push({ q: { edge: e, dir, s, ...p, d: 0 }, c: d + bus * (v.k === 'city' ? 4 : 0) }); }
    list.sort((x, y) => x.c - y.c); for (const { q } of list) {
      if (near(q.x, q.y, v.k === 'city' ? 60 : 260)) continue; a = v.k === 'city' ? city(c, q, v) : pole(c, q, v.k, v.l, v.zone); if (!a) continue;
      if (v.next) { b = null; for (const n of follow(w, q.edge, q.dir, q.s, 250, false).filter(n => n.d >= 160)) if ((b = pole(c, n, 'pole', [v.next], v.zone)) && Math.hypot(b.x - a.x, b.y - a.y) >= 150) break; else b = null; if (!b) { a = null; continue; } } break;
    }
  }
  if (a) { add(a); if (b) add(b); } else console.log('NO PLACE', v.zone, v.k, v.l[0]);
}
function city(c: City, q: Way, v: Want): AdPlace | null {
  const w = c.w; for (const o of [1, 1.2, 1.5, 1.9]) { const p = w.at(q.edge, q.dir, q.s, halfAt(q.edge, q.dir === 1 ? q.s : q.edge.len - q.s, q.dir) + o); if (Math.abs(p.o) > .3 || !onWalk(w, p.x, p.y)) continue; const z = w.terrain(p.x, p.y) + .14, a: AdPlace = { k: 'city', zone: v.zone, x: r2(p.x), y: r2(p.y), z: r2(z), h: r4(q.h), u: r2(z + .75), w: 1.2, l: v.l }; if (!trouble(w, c.rail, a) && readable(w, a, follow(w, q.edge, q.dir, q.s, 130, true)) > .5) return a; } return null;
}
/** A flat side of a house of at least 14 by 24 m that a street looks at. */
function wall(c: City, v: Want): AdPlace | null {
  const w = c.w, l: { a: AdPlace; c: number }[] = []; for (const t of w.tiles.values()) for (const b of t.buildings) { if (b.mh > 2 || b.h < 24 || b.shape || b.gate) continue; for (const r of b.rings) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    const ax = r[j] + t.ox, ay = r[j + 1] + t.oy, bx = r[i] + t.ox, by = r[i + 1] + t.oy, L = Math.hypot(bx - ax, by - ay), mx = (ax + bx) / 2, my = (ay + by) / 2, d = Math.hypot(mx - v.at[0], my - v.at[1]); if (L < 12 || L > 32 || d > (v.far ?? 1100)) continue; let nx = (by - ay) / L, ny = -(bx - ax) / L; if (inHouse(w, mx + nx * .6, my + ny * .6)) { nx = -nx; ny = -ny; if (inHouse(w, mx + nx * .6, my + ny * .6)) continue; }
    const x = mx + nx * .45, y = my + ny * .45, z = w.terrain(mx, my), a: AdPlace = { k: 'wall', zone: v.zone, x: r2(x), y: r2(y), z: r2(z), h: r4(Math.atan2(-ny, -nx)), u: r2(z + 9), w: 8, l: v.l }; let q: Way | null = null;
    for (let o = 22; o < 95 && !q; o += 6) for (const e of w.edgesNear(x + nx * o, y + ny * o)) { if (e.cls > 4 || e.flags & (EF.TUNNEL | EF.LINK)) continue; const p = w.project(e, x + nx * o, y + ny * o); if (p.d < 5) { const s = w.at(e, 1, p.s, 0); q = { edge: e, dir: 1, s: p.s, ...s, d: 0 }; break; } } if (!q) continue;
    /* somebody across the road sees all of it */ let open = true; for (let o = 1; o < Math.hypot(q.x - x, q.y - y) && open; o += 2) for (const s of [-3.5, 0, 3.5]) if (inHouse(w, x + nx * o + ny * s, y + ny * o - nx * s)) open = false; if (open) l.push({ a, c: d - b.h * 2 + Math.hypot(q.x - x, q.y - y) });
  } } l.sort((p, q) => p.c - q.c); for (const { a } of l) if (!near(a.x, a.y, 120) && !trouble(w, c.rail, a)) return a; return null;
}
/** The car park of the mall: a house of its own, so the search for a wall starts at its gate. */
function park(c: City, v: Want): AdPlace | null { return wall(c, { ...v, far: 900 }); }
const keep = only ? old.filter(p => p.zone !== only && !out.includes(p) && !p.zone.startsWith('salik')) : [], all = [...out, ...keep]; writeFileSync('data/boards_places.json', `{\n "note": "Made by tools/boardPlaces.mjs. Additions of the game, not real advertising places. k kind, x y z foot, h the way a reader looks, u underside, w width, l pictures, legs of a frame over the road.",\n "places": [\n  ${all.map(p => JSON.stringify(p)).join(',\n  ')}\n ]\n}\n`); console.log(all.length, 'places');
