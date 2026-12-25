/** Taxi, police, Civil Defence and driving school: the private cars with a livery, roof signs and lamps. No logos, plain words. The builder of the car library reads this file.
 *  Liveries follow photos of Dubai: taxis are cream with a roof in the colour of the operator (part 1, so the colour comes from the vehicle), police cars are white with green. */
import { T, box, quad, rbox, type Buf, type Prim, type Sty, type V3 } from './geo';
import { REAL } from './cars';
import type { CarDef } from './cars/kit';
import type { Kit, Style } from './shell';
import letters from './lettering.json';

type Word = keyof typeof letters; type Where = 'left' | 'right' | 'front' | 'rear';
const CREAM: Sty = { c: 0xe6d9b2, r: 0.26 }, WHITE: Sty = { c: 0xf0f1ef, r: 0.24 }, INK: Sty = { c: 0x15171a, r: 0.5 }, RED: Sty = { c: 0xc4161c, r: 0.3 }, GREEN: Sty = { c: 0x0a6b3c, r: 0.3 }, LIME: Sty = { c: 0x7fb23a, r: 0.3 }, YELLOW: Sty = { c: 0xf2c417, r: 0.35 }, BASE: Sty = { c: 0x17191b, r: 0.6 };
const LIT: Sty = { c: 0xf6c81c, r: 0.4, p: 9 }, BLUE: Sty = { c: 0x2448ff, r: 0.2, p: 8 }, REDL: Sty = { c: 0xff1a14, r: 0.2, p: 8 };
/** Roof colours of the taxi operators, and pink for the ladies' taxi. Instance colours of `taxi_camry` and `taxi_van`. */
export const TAXI_ROOF = [0xb3121b, 0x1c7a45, 0xe0701f, 0xe9bd1b, 0x5b2f86, 0xe86fa4];

/** Splits edges longer than d, so a flat shape follows a curved panel. */
function finer(g: { p: number[]; i: number[] }, d: number) {
  const p = [...g.p]; let t = [...g.i]; for (let more = true; more;) {
    more = false; const o: number[] = [], mid = new Map<string, number>(), len = (a: number, b: number) => Math.hypot(p[a * 2] - p[b * 2], p[a * 2 + 1] - p[b * 2 + 1]), half = (a: number, b: number) => { if (len(a, b) <= d) return -1; const q = a < b ? `${a}_${b}` : `${b}_${a}`; let m = mid.get(q); if (m === undefined) { m = p.length / 2; p.push((p[a * 2] + p[b * 2]) / 2, (p[a * 2 + 1] + p[b * 2 + 1]) / 2); mid.set(q, m); } return m; };
    for (let j = 0; j < t.length; j += 3) {
      let [a, b, c] = [t[j], t[j + 1], t[j + 2]]; const L = [len(a, b), len(b, c), len(c, a)], k = L.indexOf(Math.max(...L)); if (k === 1) [a, b, c] = [b, c, a]; else if (k === 2) [a, b, c] = [c, a, b];
      const x = half(a, b), y = half(b, c), z = half(c, a); if (x < 0) { o.push(a, b, c); continue; } more = true; // the longest edge splits first, the others wait or split along
      if (y >= 0 && z >= 0) o.push(a, x, z, x, b, y, z, y, c, x, y, z); else if (y >= 0) o.push(a, x, c, x, b, y, x, y, c); else if (z >= 0) o.push(x, b, c, a, x, z, x, c, z); else o.push(a, x, c, x, b, c);
    } t = o;
  } return { p, i: t };
}
/** A word on the skin of the car, h high, middle at a (x on the sides, z on the ends) and y. */
function word(k: Kit, w: Word, h: number, on: Where, a: number, y: number, s: Sty, lift = k.hi ? 0.004 : 0.02, step = 0) {
  const l = letters[w][k.hi ? 'hi' : 'lo'], g = step ? finer(l, step / h) : l, o: Prim = { p: [], n: [], i: g.i };
  for (let i = 0; i < g.p.length; i += 2) {
    const u = g.p[i] * h, v = y + g.p[i + 1] * h, e = on === 'left' ? -1 : 1;
    if (on === 'left' || on === 'right') { const q = k.S.on('side', a + e * u, v); o.p.push(q.x + q.nx * lift, q.y + q.ny * lift, e * (q.z + q.nz * lift)); o.n.push(q.nx, q.ny, e * q.nz); }
    else { const z = on === 'front' ? a - u : a + u, q = k.S.on(on, Math.abs(z), v), f = z < 0 ? -1 : 1; o.p.push(q.x + q.nx * lift, q.y + q.ny * lift, f * (q.z + q.nz * lift)); o.n.push(q.nx, q.ny, f * q.nz); }
  }
  k.once.add(o, s);
}
/** A word on a flat upright board that looks along +x (d = 1) or -x, or along ±z for the sides. */
function board(b: Buf, k: Kit, w: Word, h: number, at: V3, face: 'f' | 'b' | 'l' | 'r', s: Sty) {
  const g = letters[w][k.hi ? 'hi' : 'lo'], o: Prim = { p: [], n: [], i: g.i }, n: V3 = face === 'f' ? [1, 0, 0] : face === 'b' ? [-1, 0, 0] : face === 'r' ? [0, 0, 1] : [0, 0, -1];
  for (let i = 0; i < g.p.length; i += 2) { const u = g.p[i] * h, v = at[1] + g.p[i + 1] * h; o.p.push(...(face === 'f' ? [at[0], v, at[2] - u] : face === 'b' ? [at[0], v, at[2] + u] : face === 'r' ? [at[0] + u, v, at[2]] : [at[0] - u, v, at[2]])); o.n.push(...n); }
  b.add(o, s);
}
const sides = (f: (w: 'left' | 'right') => void) => { f('left'); f('right'); };
const roofBox = (k: Kit, l: number, h: number, w: number, r: number) => k.hi ? rbox(l, h, w, r) : box(l, h, w);
/** Light bar: dark foot, red over the driver, blue over the other seat, white middle. */
function lightBar(k: Kit, x: number, w: number, y = k.d.roofY(x)) {
  const h = w / 2 - 0.08; k.once.add(box(0.2, 0.05, w), BASE, T(x, y + 0.035, 0)); k.once.add(roofBox(k, 0.24, 0.09, h, 0.02), REDL, T(x, y + 0.1, -(h / 2 + 0.08))); k.once.add(roofBox(k, 0.24, 0.09, h, 0.02), BLUE, T(x, y + 0.1, h / 2 + 0.08)); k.once.add(box(0.2, 0.08, 0.15), WHITE, T(x, y + 0.1, 0));
}
/** A car with a changed style. The extra parts of the private car stay. */
function dress(id: string, plate: string, st: Partial<Style>, more: (k: Kit) => void): CarDef { const d = REAL[id](), old = d.style.extra; return { ...d, plate, style: { ...d.style, ...st, bars: [...d.style.bars ?? [], ...st.bars ?? []], extra: k => { old?.(k); more(k); } } }; }

/** Dubai taxi on the Camry hybrid. */
function taxi(): CarDef {
  return dress('camry', '07415', { paintSty: CREAM, bands: [{ f: q => 1.262 - q.y, sty: { c: 0xffffff, r: 0.26, p: 1 } }] }, k => {
    const x = -0.12, y = k.d.roofY(x), h = 0.15; k.once.add(box(0.12, 0.03, 0.5), BASE, T(x, y + 0.012, 0)); k.once.add(roofBox(k, 0.17, h, 0.62, 0.025), LIT, T(x, y + 0.03 + h / 2, 0));
    for (const f of ['f', 'b'] as const) { const s = f === 'f' ? 1 : -1; board(k.once, k, 'TAXI', 0.085, [x + s * 0.0875, y + 0.063, s * 0.15], f, INK); board(k.once, k, 'تاكسي', 0.085, [x + s * 0.0875, y + 0.07, -s * 0.16], f, INK); }
    sides(w => { word(k, 'TAXI', 0.115, w, -0.62, 0.62, INK); if (k.hi) word(k, 'تاكسي', 0.12, w, 0.42, 0.625, INK); });
  });
}
/** White with a green band that rises to the back, and a thin light green line above it. */
const patrolBand = (lo: number, hi: number, rise: number, x0: number, x1: number): Partial<Style> => { const c = (x: number) => rise * Math.max(0, -x - 0.2); return { paintSty: WHITE, bands: [{ f: q => Math.max(lo + c(q.x) * 0.6 - q.y, q.y - hi - c(q.x)), sty: GREEN }], bars: [{ on: 'side', pts: [x0, 0.6, -0.2, x1].map(x => [x, hi + 0.035 + c(x)]), w: 0.022, h: 0.004, sty: LIME }] }; };
function policeSaloon(): CarDef { return dress('camry', '00999', patrolBand(0.42, 0.62, 0.13, 1.0, -1.0), k => { lightBar(k, -0.15, 1.12); sides(w => { word(k, 'POLICE', 0.115, w, 0.38, 0.69, GREEN); word(k, 'شرطة', 0.14, w, -0.62, 0.455, WHITE); }); if (k.hi) { word(k, 'POLICE', 0.075, 'rear', 0, 0.99, GREEN); word(k, '999', 0.09, 'right', 1.98, 0.66, GREEN); word(k, '999', 0.09, 'left', 1.98, 0.66, GREEN); } }); }
function policeSuv(): CarDef { return dress('lc300', '00901', patrolBand(0.66, 0.88, 0.1, 1.0, -1.0), k => { lightBar(k, -0.1, 1.3); sides(w => { word(k, 'POLICE', 0.14, w, 0.42, 1.0 - 0.06, GREEN); word(k, 'شرطة', 0.17, w, -0.62, 0.71, WHITE); }); if (k.hi) word(k, 'POLICE', 0.09, 'rear', 0, 0.86, GREEN); }); }
/** Civil Defence pickup: red with a white and a yellow band. */
function defence(): CarDef {
  return dress('hilux', '00997', { paintSty: { c: 0xb8101a, r: 0.24 }, bands: [{ f: q => Math.max(0.66 - q.y, q.y - 0.86), sty: WHITE }], bars: [{ on: 'side', pts: [[0.98, 0.63], [-0.98, 0.63]], w: 0.04, h: 0.004, sty: { c: 0xc6e021, r: 0.3 } }] }, k => {
    lightBar(k, 0.02, 1.2); sides(w => { word(k, 'CIVIL DEFENCE', 0.105, w, -0.2, 0.71, RED); if (k.hi) word(k, 'الدفاع المدني', 0.12, w, -1.85, 0.72, RED); });
    k.once.add(box(0.7, 0.34, 1.0), { c: 0xb8101a, r: 0.4 }, T(-1.35, 0.87, 0)); k.once.add(box(0.5, 0.06, 0.9), { c: 0xb4b9bb, r: 0.35, m: 0.7 }, T(-1.35, 1.07, 0)); // pump box
  });
}
/** Small white saloon of the driving school. The full model gets its roof box in the game (learner.ts), so only the traffic version carries one here. */
function school(): CarDef {
  return dress('corolla', '04102', { paintSty: WHITE, bars: [{ on: 'side', pts: [[0.98, 0.5], [-0.85, 0.52]], w: 0.06, h: 0.004, sty: YELLOW }] }, k => {
    const plateL = (on: Where, a: number, y: number, h: number) => { const e2 = k.hi ? 0.005 : 0.011, s = h * 0.72, p = (u: number, v: number): V3 => { const e = on === 'left' ? -1 : 1, q = on === 'front' || on === 'rear' ? k.S.on(on, Math.abs(a + u), y + v) : k.S.on('side', a + u, y + v), f = on === 'front' || on === 'rear' ? (a + u < 0 ? -1 : 1) : e; return [q.x + q.nx * e2, q.y + q.ny * e2, f * (q.z + q.nz * e2)]; }; const flip = on === 'left' || on === 'front', n = k.hi ? 6 : 1, at = (i: number) => s * (2 * i / n - 1);
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const c: V3[] = [p(at(i), at(j)), p(at(i + 1), at(j)), p(at(i + 1), at(j + 1)), p(at(i), at(j + 1))]; k.once.add(flip ? quad(c[1], c[0], c[3], c[2]) : quad(c[0], c[1], c[2], c[3]), { c: 0xffffff, r: 0.4 }); }
      if (k.hi) word(k, 'L', h, on, a, y - h / 2, RED, 0.012, 0.03); else word(k, 'L', h, on, a, y - h / 2, RED); };
    plateL('right', 0.42, 0.7, 0.2); plateL('left', 0.42, 0.7, 0.2); plateL('rear', 0.5, 0.88, 0.13); plateL('front', 0.42, 0.7, 0.11);
    if (k.hi) return; const x = -0.1, y = k.d.roofY(x), h = 0.2; k.once.add(box(0.24, h, 0.92), LIT, T(x, y + 0.02 + h / 2, 0)); board(k.once, k, 'LEARNER', 0.1, [x + 0.123, y + 0.075, 0], 'f', INK); board(k.once, k, 'LEARNER', 0.1, [x - 0.123, y + 0.075, 0], 'b', INK);
  });
}
/** Vehicles of the library that are built from a private car. All others come from traffic_heavy.glb. */
export const HEAVY: Record<string, () => CarDef> = { taxi_camry: taxi, police_camry: policeSaloon, police_lc: policeSuv, defence_pickup: defence, school_car: school };
