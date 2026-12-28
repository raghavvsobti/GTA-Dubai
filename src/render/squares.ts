import * as THREE from 'three';
import { Item } from '../core/parked';
import { RAIL } from '../core/shore';
import { EF, type Edge, type Tile } from '../core/types';

/** The empty paving between the towers. The map only knows that nothing is built there, so everything here is an estimate: planted beds of stone in runs with gaps to walk and drive through, lamps, benches, bins and now and then a kiosk, in lines along the road.
 *  Nothing stands on a road, a footway, a mapped car park, in front of a door or among parked cars. */
export interface Ground {
  t: Tile; rnd: () => number; by(e: Edge, side: 1 | -1, s: number, lat: number): { x: number; y: number; h: number; o: number };
  /** no road, median, water, car park, thing, and no footway within r */ free(x: number, y: number, r: number): boolean; /** no house within r */ away(x: number, y: number, r: number): boolean; /** kept free for junctions, crossings and signs */ kept(x: number, y: number): boolean;
  /** land use, see G in streetLayout.ts */ kind(x: number, y: number): number; lush(x: number, y: number): number; /** open sand where cars park */ sand(x: number, y: number): boolean; put(type: number, x: number, y: number, h: number, scale: number, up?: number): void; /** marks the place as taken */ take(x: number, y: number, r: number): void;
}
/** Metres: a piece of a bed along the row, from piece to piece. */ export const PIECE = 2.4;
/** Lines beside the road, metres behind the paved edge. */ const LINES = [5.4, 14.5, 23.5, 32.5, 43, 54];
/** Pieces in one tile, and in one block of 100 m. */ const MAX = 1500, BLOCK = 22;

type P = { x: number; y: number; h: number };

/** Squares of 40 m, x * 1000 + y. */ export const towerCell = (x: number, y: number) => Math.floor(x / 40) * 1000 + Math.floor(y / 40);
/** Where towers stand, and not only one among many houses: old quarters use every free metre as a car park. */
export function towerCells(t: Tile): Set<number> {
  const vote = new Map<number, number>(), tall = new Set<number>();
  for (const b of t.buildings) if (b.h > 5) { const r = b.h > 40 ? REACH : 90; for (let i = Math.floor((b.minx - r) / 40); i <= Math.floor((b.maxx + r) / 40); i++) for (let j = Math.floor((b.miny - r) / 40); j <= Math.floor((b.maxy + r) / 40); j++) vote.set(i * 1000 + j, (vote.get(i * 1000 + j) ?? 0) + (b.h > 60 ? 2 : b.h > 40 ? 1 : -1)); }
  for (const [k, v] of vote) if (v > 0) tall.add(k); return tall;
}
/** Metres around a tower that count as its paving. */ const REACH = 60;

export function squares(g: Ground) {
  const { t, rnd } = g, tall = towerCells(t), at = towerCell; let n = 0; const kiosks: number[][] = [], own = new Map<number, number[][]>();
  if (!tall.size) return 0;
  const open = (x: number, y: number, r: number) => { const k = g.kind(x, y); return x > 8 && y > 8 && x < 992 && y < 992 && tall.has(at(x, y)) && (k === 0 || k === 3 || k === 4) && !g.kept(x, y) && !g.sand(x, y) && g.lush(x, y) < .3 && g.free(x, y, r) && g.away(x, y, r + 1); };
  /** Another row, from another road, runs too close. */ const crowded = (x: number, y: number, run: number) => { for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) for (const q of own.get(at(x + a * 40, y + b * 40)) ?? []) if (q[2] !== run && Math.abs(q[0] - x) < 7 && Math.abs(q[1] - y) < 7 && Math.hypot(q[0] - x, q[1] - y) < (Math.abs(q[2] - run) < 2 ? 4.4 : 7)) return true; return false; };
  const mine = (x: number, y: number, run: number) => { const k = at(x, y); (own.get(k) ?? own.set(k, []).get(k)!).push([x, y, run]); }; let run = 0; const full = new Map<number, number>(), block = (x: number, y: number) => Math.floor(x / 100) * 10 + Math.floor(y / 100), taken: [number, number, number][] = [];
  const beds = (l: P[], style: number, tree: boolean) => {
    const trees = l.length > 2 && tree && l.every(p => !g.away(p.x, p.y, 34)) ? 1 : -1;
    l.forEach((p, i) => {
      g.put(Item.BED, p.x, p.y, p.h, 1); n++; mine(p.x, p.y, run); taken.push([p.x, p.y, 1.1]); const c = Math.cos(p.h), z = Math.sin(p.h);
      if (i === trees && style < 2) g.put(style ? Item.NEEM : Item.DATE_PALM, p.x, p.y, rnd() * 6.28, .72 + rnd() * .16, .34);
      if (style === 0) for (const o of [-.6, .6]) g.put(Item.SHRUB, p.x + c * o, p.y + z * o, rnd() * 6.28, .55 + rnd() * .15, .34);
      else if (style === 1) g.put(Item.HEDGE, p.x, p.y, p.h, 1, .3);
      else { g.put(Item.FLOWERS, p.x, p.y, p.h, .95, .32); if (i % 2) g.put(Item.BOUGAINVILLEA, p.x, p.y, rnd() * 6.28, .5 + rnd() * .15, .34); }
    });
  };
  /* the wide streets first, there people look */
  for (const e of [...t.edges].sort((a, b) => a.cls - b.cls)) {
    if (e.cls < 1 || e.cls > 8 || e.len < 26 || e.flags & (EF.TUNNEL | EF.COVERED | EF.BRIDGE | EF.ROUNDABOUT | EF.UNPAVED)) continue;
    /* a road far from the towers: nothing fits, but the row of chance numbers goes on */ let far = true; { const r = e.hw + LINES[LINES.length - 1] + 1; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < e.x.length; i++) { x0 = Math.min(x0, e.x[i]); x1 = Math.max(x1, e.x[i]); y0 = Math.min(y0, e.y[i]); y1 = Math.max(y1, e.y[i]); } for (let i = Math.max(0, Math.floor((x0 - t.ox - r) / 40)); far && i <= Math.min(24, Math.floor((x1 - t.ox + r) / 40)); i++) for (let j = Math.max(0, Math.floor((y0 - t.oy - r) / 40)); j <= Math.min(24, Math.floor((y1 - t.oy + r) / 40)); j++) if (tall.has(i * 1000 + j)) { far = false; break; } }
    for (const side of [1, -1] as const) for (const [line, back] of LINES.entries()) {
      const sort = rnd(), style = sort < .38 ? 0 : sort < .7 ? 1 : 2, s0 = 7 + rnd() * 9 + (line & 1) * 8; run += 2;
      if (far) { if (n < MAX) for (let s = s0; s < e.len - 7; s += PIECE) rnd(); continue; }
      for (let s = s0; s < e.len - 7 && n < MAX;) {
        /* the longest run of pieces from here, up to five, evenly spaced also in a bend */ const l: P[] = [], want = 3 + Math.floor(rnd() * 3); let q = s;
        for (; l.length < want && q < e.len - 6; q += .3) {
          const p = g.by(e, side, q, e.hw + back), z = l.at(-1); if (z) { const d = Math.hypot(p.x - z.x, p.y - z.y); if (d < PIECE - .05) continue; if (d > PIECE + .5) break; p.h = Math.atan2(p.y - z.y, p.x - z.x); if (l.length === 1) z.h = p.h; }
          if (Math.abs(p.o) > .3 || !open(p.x, p.y, 1.75) || crowded(p.x, p.y, run)) break; l.push(p);
        }
        const id = l.length ? block(l[0].x, l[0].y) : 0; if (l.length < 2 || (full.get(id) ?? 0) >= BLOCK) { s = q + PIECE; continue; }
        full.set(id, (full.get(id) ?? 0) + l.length); beds(l, style, line !== 1); q += PIECE - .3;
        /* the gap: a lamp at its near end, a bench or a bin beside it */ const lamp = g.by(e, side, q + .2, e.hw + back), seat = g.by(e, side, q + 2.6, e.hw + back + .3);
        if (open(lamp.x, lamp.y, .9)) { g.put(Item.PARK_LAMP, lamp.x, lamp.y, lamp.h, 1); taken.push([lamp.x, lamp.y, .4]); }
        const u = rnd(); if (u < .55 && open(seat.x, seat.y, 1.3)) { g.put(u < .4 ? Item.BENCH : Item.BIN, seat.x, seat.y, seat.h, 1); taken.push([seat.x, seat.y, .9]); }
        s = q + 5.6 + rnd() * 3;
        if (line === 1 && kiosks.length < 5 && rnd() < .5) { const p = g.by(e, side, s + 1.4, e.hw + back); if (open(p.x, p.y, 4.2) && !crowded(p.x, p.y, -9) && kiosks.every(k => Math.hypot(k[0] - p.x, k[1] - p.y) > 140)) { kiosks.push([p.x, p.y]); g.put(Item.KIOSK, p.x, p.y, p.h, 1); mine(p.x, p.y, -9); taken.push([p.x, p.y, 1.7]); s += 8; } }
      }
    }
  }
  /* What is left in the middle of a wide square, away from the roads: islands of three pieces in the direction of the nearest wall. */ run += 9;
  for (let j = 0; j < 124; j++) for (let i = 0; i < 124; i++) {
    const x = i * 8 + 4 + rnd() * 3, y = j * 8 + 4 + rnd() * 3, u = rnd(), id = block(x, y); if (n >= MAX || u > .8 || (full.get(id) ?? 0) >= BLOCK + 8 || !open(x, y, 1.75) || g.away(x, y, 45) || crowded(x, y, -4)) continue;
    let d = 1e9, h = 0; for (const b of t.buildings) if (b.minx < x + 50 && b.maxx > x - 50 && b.miny < y + 50 && b.maxy > y - 50) { const r = b.rings[0]; for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) { const dx = r[i] - r[k], dy = r[i + 1] - r[k + 1], v = Math.max(0, Math.min(1, ((x - r[k]) * dx + (y - r[k + 1]) * dy) / (dx * dx + dy * dy || 1))), w = Math.hypot(r[k] + dx * v - x, r[k + 1] + dy * v - y); if (w < d) { d = w; h = Math.atan2(dy, dx); } } }
    let c = 0, z = 0, l: P[] = []; for (const turn of [0, Math.PI / 2]) { c = Math.cos(h + turn) * PIECE; z = Math.sin(h + turn) * PIECE; l = [-1, 0, 1].map(k => ({ x: x + c * k, y: y + z * k, h: h + turn })).filter(p => open(p.x, p.y, 1.75) && !crowded(p.x, p.y, -4)); if (l.length > 1) break; } if (l.length < 2) continue;
    full.set(id, (full.get(id) ?? 0) + l.length); beds(l, Math.floor(u * 3.6), true); const q = { x: x + c * 2.1, y: y + z * 2.1 }; if (u < .4 && open(q.x, q.y, .9)) { g.put(u < .16 ? Item.BENCH : Item.PARK_LAMP, q.x, q.y, h, 1); taken.push([q.x, q.y, .8]); } run += 2;
  }
  for (const [x, y, r] of taken) g.take(x, y, r); return n;
}

// Shapes --------------------------------------------------------------------------------------------------------------
type Box = [w: number, h: number, d: number, x: number, y: number, z: number, rgb: number, rough?: number, metal?: number, /** 1 shines at night, 5 takes the colour of the piece */ part?: number];
function solid(boxes: Box[]) {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], orm: number[] = [], glow: number[] = [], idx: number[] = [], c = new THREE.Color();
  for (const [w, h, d, x, y, z, rgb, rough = .85, metal = 0, part = 0] of boxes) { const b = new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), o = pos.length / 3; c.set(rgb); pos.push(...b.attributes.position.array); nor.push(...b.attributes.normal.array); idx.push(...Array.from(b.index!.array, i => i + o)); for (let i = 0; i < 24; i++) { /* darker towards the ground */ const k = part === 1 ? 1 : y < .02 && b.attributes.position.getY(i) < .05 ? .72 : 1; col.push(c.r * k, c.g * k, c.b * k); orm.push(1, rough, metal); glow.push(part); } b.dispose(); }
  const g = new THREE.BufferGeometry(), f = (k: string, a: number[], n: number) => g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(a), n)); f('position', pos, 3); f('normal', nor, 3); f('color', col, 3); f('aORM', orm, 3); f('aGlow', glow, 1); g.setIndex(idx); return g;
}
const STONE = 0xc2b8a3, CAP = 0xd3cab6, DARK = 0x33363a, WOOD = 0x8a6440;
/** Near and far shape of what only the squares have. The long side lies along x, as with the bench. */
/** Shape of a panel of hand rail, not a type of Item: the panels are in Street.rail. */ export const QUAY_RAIL = 900;
export function squareShapes(): Map<number, [THREE.BufferGeometry, THREE.BufferGeometry]> {
  const L = PIECE, bed: Box[] = [[L, .40, .16, 0, 0, .70, STONE], [L, .40, .16, 0, 0, -.70, STONE], [.16, .40, 1.24, L / 2 - .08, 0, 0, STONE], [.16, .40, 1.24, .08 - L / 2, 0, 0, STONE], [L + .01, .05, .24, 0, .40, .70, CAP, .7], [L + .01, .05, .24, 0, .40, -.70, CAP, .7], [L - .3, .34, 1.26, 0, 0, 0, 0x4a3a2a, 1]];
  const lamp: Box[] = [[.34, .10, .34, 0, 0, 0, 0x8f8b82], [.11, 3.7, .11, 0, .1, 0, DARK, .45, .6], [.5, .05, .5, 0, 4.12, 0, DARK, .45, .6], [.24, .30, .24, 0, 3.81, 0, 0xfff1d6, .4, 0, 1]];
  const kiosk: Box[] = [[2.6, .12, 2.2, 0, 0, 0, 0x8f8b82], [2.4, 1.0, 2.0, 0, .12, 0, WOOD, .7], [2.4, .06, .40, 0, 1.12, -1.12, CAP, .5], [2.4, 1.36, .08, 0, 1.12, .96, WOOD, .7], ...[-1.16, 1.16].flatMap((x): Box[] => [[.08, 1.36, 2.0, x, 1.12, 0, WOOD, .7]]), [2.24, 1.0, .04, 0, 1.2, .88, 0xf2d9a8, .8, 0, 1], [2.9, .12, 2.6, 0, 2.48, 0, DARK, .6, .3], [2.7, .30, .05, 0, 2.62, -1.22, 0xffe2b0, .5, 0, 1], [2.6, .04, .9, 0, 2.30, -1.55, 0xffffff, .9, 0, 5], ...[-.7, -.3, .1, .5].map((x, i): Box => [.18, .26, .18, x, 1.18, -.72, [0xb8452e, 0xd9a23a, 0x4d7a4a, 0x2f5f85][i], .6])];
  /* hand rail of a quay, one post to a panel: steel posts, a round grip and four bars */ const S = 0xa7abad, rail: Box[] = [[RAIL, .05, .07, 0, 1.05, 0, S, .3, .8], [.05, 1.05, .07, -RAIL / 2, 0, 0, S, .35, .8], ...[.2, .4, .6, .8].map((y): Box => [RAIL, .02, .02, 0, y, 0, S, .35, .8])];
  const far = (l: Box[], n: number) => solid(l.slice(0, n)); return new Map([[Item.BED, [solid(bed), far([...bed.slice(0, 4), ...bed.slice(6)], 5)]], [Item.PARK_LAMP, [solid(lamp), solid(lamp.slice(1))]], [Item.KIOSK, [solid(kiosk), solid(kiosk.slice(1, -4))]], [QUAY_RAIL, [solid(rail), solid(rail.slice(0, 4))]]]);
}
