import type { Tile } from './types';

/** Kinds of ground in a tile, as pipeline/05_build_tiles.py writes them. */
export const GROUND = { water: 0, green: 1, sand: 2, paved: 3, residential: 4, industrial: 5, airport: 6, pitch: 7, farm: 8, construction: 9, rock: 10, parking: 11, scrub: 12, golf: 13 } as const;

const boxes = new WeakMap<Tile, Float32Array>();
/** Is the point inside the ring? Ring = x, y, x, y ... */
export const inside = (r: ArrayLike<number>, x: number, y: number) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > y !== r[j + 1] > y && x < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };

/** Kind of the ground under a point, in metres of the tile. Land without a shape is sand: that is the desert of the map, and the empty plots of the town. Where shapes lie on each other the last one counts, it is drawn on top. */
export function groundAt(t: Tile, lx: number, ly: number): number {
  let b = boxes.get(t);
  if (!b) { b = new Float32Array(t.ground.length * 4); t.ground.forEach((g, i) => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const r = g.rings[0] ?? []; for (let k = 0; k < r.length; k += 2) { x0 = Math.min(x0, r[k]); x1 = Math.max(x1, r[k]); y0 = Math.min(y0, r[k + 1]); y1 = Math.max(y1, r[k + 1]); } b!.set([x0, y0, x1, y1], i * 4); }); boxes.set(t, b); }
  let kind: number = GROUND.sand;
  for (let i = 0; i < t.ground.length; i++) {
    if (lx < b[i * 4] || ly < b[i * 4 + 1] || lx > b[i * 4 + 2] || ly > b[i * 4 + 3]) continue; const g = t.ground[i]; if (!inside(g.rings[0], lx, ly)) continue;
    let hole = false; for (let j = 1; j < g.rings.length && !hole; j++) hole = inside(g.rings[j], lx, ly); if (!hole) kind = g.k;
  }
  return kind;
}
/** The same for a point of the world. Outside the loaded tiles the answer is sand. */
export function groundOf(tiles: Map<string, Tile>, x: number, y: number): number { const t = tiles.get(`${Math.floor(x / 1000)}_${Math.floor(y / 1000)}`); return t ? groundAt(t, x - t.ox, y - t.oy) : GROUND.sand; }

/**
 * Loose sand under the wheels, by the driven axles.
 * grip: share of the tyre grip. drag: rolling resistance as a share of the weight. soft: more of it at a standstill, gone at 15 km/h, where two driven wheels dig in.
 * Four driven wheels pull through, two have to keep moving. Estimated values, not measured.
 */
export const SAND = { awd: { grip: .62, drag: .07, soft: 0 }, fwd: { grip: .5, drag: .11, soft: .04 }, rwd: { grip: .5, drag: .11, soft: .04 } } as const;
/** The speed at which the soft sand lets go, m/s. */ export const SAND_FLOAT = 15 / 3.6;
/**
 * Rolling resistance of sand for one car at one moment, as a share of its weight.
 * Nobody gets stuck for good: the sand never takes more than 70 % of what the driven wheels can push after the slope has had its part, so a car that has grip always pulls away.
 * mu = grip of the tyres on this ground, share = part of the weight on the driven wheels, v in m/s, slope = sine of the slope under the car.
 */
export function sandDrag(drive: keyof typeof SAND, mu: number, share: number, v: number, slope: number, low = 1): number {
  const s = SAND[drive], want = (s.drag + s.soft * Math.max(0, 1 - Math.abs(v) / SAND_FLOAT)) * low; return Math.max(.03, Math.min(want, mu * share * .7 - Math.abs(slope)));
}

/** Metres by which the ground of the map is drawn under the height that the wheels of the physics read: roads and paving lie on top of it. A car on the open sand is drawn down by the same, or it floats. */
export const GROUND_DROP = .12;
/**
 * How a car is drawn on loose sand, so that all four tyres touch the ground that is drawn. wheels = where the model has them: x forward, z right, from the middle of the car, in the order FL FR RL RR.
 * ground = height of the drawn sand. z = height of the middle of the car, pitch = nose up, roll = turn about the long axis (the holder of the model turns x, then z, then y), lift = what each wheel moves on its own spring.
 */
export function seat(x: number, y: number, h: number, wheels: readonly { x: number; z: number }[], ground: (x: number, y: number) => number) {
  const ch = Math.cos(h), sh = Math.sin(h), at = (f: number, r: number) => ground(x + ch * f + sh * r, y + sh * f - ch * r), g = wheels.map(w => at(w.x, w.z)), [a, b, c, d] = wheels;
  const pitch = Math.atan((g[0] + g[1] - g[2] - g[3]) / 2 / ((a.x + b.x - c.x - d.x) / 2)), wide = (b.z + d.z - a.z - c.z) / 2, roll = wide ? Math.atan((g[0] + g[2] - g[1] - g[3]) / 2 / wide) : 0 /* two wheels stand on one line */, sp = Math.sin(pitch), cp = Math.cos(pitch), sr = Math.sin(roll), cr = Math.cos(roll);
  // Where the tyres stand once the car is tilted, and how high the sand is there.
  const q = wheels.map(w => ({ y: w.x * sp - w.z * sr * cp, g: at(w.x * cp + w.z * sr * sp, w.z * cr) })), z = q.reduce((s, w) => s + w.g - w.y, 0) / q.length;
  return { z, pitch, roll, lift: q.map(w => (w.g - z - w.y) / (cp * cr)) };
}
