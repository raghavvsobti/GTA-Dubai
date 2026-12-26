/** Turns the measures of one real car into a body for the shell builder. x runs forward from the middle of the car, y up, all in metres. Sizes come from data/vehicles.json. */
import table from '../../../../data/vehicles.json';
import { T, box, curve, latheZ, mix, rbox, xf, type V2, type V3 } from '../geo';
import { ST, type BodySpec, type Bump } from '../carbody';
import { wheel } from '../wheels';
import { slot, type Bar, type LampFn, type LampStyle, type Poly, type Style, type WheelStyle } from '../shell';
import type { CabinSpec } from '../interior';

export interface CarDef { body: BodySpec; style: Style; cabin: CabinSpec; plate: string; /** Width over the arches, without mirrors. */ wid: number }
export { wheel, ST, T, box, curve, latheZ, mix, rbox, slot, xf };
export type { Bar, Bump, LampFn, Poly, Style, V2, V3, WheelStyle };
export const CHROME = ST.chrome, SATIN = ST.satin, BLACK = ST.black, GLOSS = ST.gloss, DARK = ST.dark;
export const BRONZE = { c: 0x5c5650, r: 0.3, m: 0.9 }, SILVER = { c: 0xb9bcbf, r: 0.4, m: 0.6 }, REDP = { c: 0x7a0709, r: 0.15 };

type Keys = (V2 | V3)[];
export interface Car {
  /** front overhang */ fo: number; arch: number; /** tyre width */ tyre: number; /** length of the plan corners */ corner: V2; /** their exponents, 2 round to 8 square */ n: V2; /** underside */ ground: number;
  /** shoulder height */ belt: Keys; /** widest line */ chr: Keys; /** [height, metres behind the front end] */ nose: Keys; /** [height, metres before the rear end] */ tail: Keys;
  cowl: number; /** station of the foot of the rear screen, none on a car with a tailgate */ deckS?: number; bow: Keys; hood: Keys; deck?: Keys; /** gutter line height and half width */ railY: Keys; railZ: Keys; /** centre line of the roof */ roof: Keys;
  insShl?: Keys; slShl?: Keys; taper?: V2; plan?: Keys; low?: Keys; body?: Partial<BodySpec>; bumps?: Bump[];
  /** doors: front edge, B post, rear edge at the belt, height of the sill gap, lean of the B post */ door: { a: number; b: number; c?: number; y: number; lean?: number; r?: number; up?: number };
  style: Omit<Style, 'doors' | 'sillBlack' | 'hoodFront' | 'hoodSide'> & Partial<Pick<Style, 'doors' | 'sillBlack' | 'hoodFront' | 'hoodSide'>>; cabin: Partial<CabinSpec> & Pick<CabinSpec, 'eye' | 'dashX'>; plate: string;
}
const rowOf = (id: string) => { const r = table.models.find(q => q.id === id); if (!r) throw new Error(`no car ${id} in data/vehicles.json`); return r; };

export function car(id: string, b: Car): CarDef {
  const q = rowOf(id), L = q.len, H = q.h, W = q.wid / 2, h = L / 2, xF = h - b.fo, xR = xF - q.wheelbase, R = q.wheelR, g = b.ground, [tf, tr] = b.taper ?? [0.03, 0.045], mid = curve(b.chr), deckS = b.deckS ?? -h;
  const zW = q.track / 2, st = b.style;
  const body: BodySpec = {
    L, H, xF, xR, wheelR: R, archR: b.arch, zWheel: Math.min(zW, W - b.tyre / 2 - 0.01), tyreW: b.tyre, cF: h - b.corner[0], cR: -h + b.corner[1], nF: b.n[0], nR: b.n[1],
    plan: curve(b.plan ?? [[h, W - tf], [xF + 0.4, W - 0.008], [xF, W], [xF - 1, W - 0.006], [xR + 0.8, W - 0.004], [xR, W], [xR - 0.5, W - 0.012], [-h, W - tr]]),
    low: curve(b.low ?? [[h, g - 0.01], [xF, g - 0.005], [xF - 0.6, g], [xR + 0.5, g + 0.005], [xR - 0.5, g + 0.035], [-h, g + 0.08]]),
    sill: curve([[h, g + 0.13], [xF - 0.6, g + 0.115], [xR + 0.5, g + 0.13], [-h, g + 0.2]]),
    crs: curve([[h, mix(g, mid(h), 0.6)], [xF - 0.5, mix(g, mid(xF - 0.5), 0.45)], [xR + 0.5, mix(g, mid(xR), 0.52)], [-h, mix(g, mid(-h), 0.6)]]),
    chr: mid, shl: curve(b.belt), insLow: curve([[h, 0.09], [1, 0.075], [-1, 0.075], [-h, 0.1]]), insSill: curve([[h, 0.02], [1, 0.012], [-1, 0.012], [-h, 0.03]]), insCrs: curve([[h, 0.006], [1, 0.022], [-1, 0.02], [-h, 0.01]]),
    insShl: curve(b.insShl ?? [[h, 0.05], [0, 0.048], [-h, 0.05]]), slShl: curve(b.slShl ?? [[h, 0.8], [0, 0.85], [-h, 0.7]]), scoop: 0.04, edge: 0.3, flare: 0.012,
    nose: curve(b.nose.map(([y, x, k]) => [y, h - x, k ?? 0] as V3), 0.02), tail: curve(b.tail.map(([y, x, k]) => [y, -h + x, k ?? 0] as V3), 0.012), sCowl: b.cowl, sDeck: deckS, bow: curve(b.bow), hood: curve(b.hood, 0.02), deck: b.deck && curve(b.deck, 0.02),
    beltIn: 0.052, beltUp: 0.02, railY: curve(b.railY), railZ: curve(b.railZ), roofY: curve(b.roof), glassBulge: 0.018, roofBulge: 0, hoodP: 3, deckP: 3.2, z2F: 0.76, z2R: 0.74, bumps: b.bumps, ...b.body,
  };
  const shl = body.shl, D = b.door, up = D.up ?? 0.036, dl = st.dlo, top = dl.filter((p, i) => p[1] > shl(p[0]) + 0.1 || i === 0), lean = D.lean ?? -0.05, yB = (x: number) => { let y = 0; for (let i = 0; i + 1 < dl.length; i++) { const [p, r] = [dl[i], dl[i + 1]]; if ((p[0] - x) * (r[0] - x) <= 0 && p[0] !== r[0]) y = Math.max(y, mix(p[1], r[1], (x - p[0]) / (r[0] - p[0]))); } return (y || Math.max(...dl.map(p => p[1]))) + up; };
  const b0 = D.b, bt = D.b + lean, y0 = D.y, ym = shl(b0) - 0.1, front: Poly = [[D.a - 0.02, y0, 0.05], [D.a, y0 + 0.35, 0.2], [D.a - 0.03, shl(D.a) - 0.03, 0.03]];
  for (const p of top) if (p[0] > bt + 0.06) front.push([p[0] + (p[1] > shl(p[0]) + 0.12 ? 0.01 : 0.05), p[1] + (p[1] > shl(p[0]) + 0.12 ? up : 0.02), 0.06]); front.push([bt, yB(bt), 0.01], [b0, ym, 0.2], [b0, y0, 0.05]);
  const doors: Poly[] = [front];
  if (D.c !== undefined) { const c = D.c, ra = b.arch + 0.045, r: Poly = [[b0 - 0.006, y0, 0.05], [b0 - 0.006, ym, 0.2], [bt - 0.006, yB(bt), 0.01]]; for (const p of top) if (p[0] < bt - 0.08 && p[0] > c + 0.04) r.push([p[0], p[1] + up, 0.08]); r.push([c + (D.r ?? 0.02), yB(c + 0.03), 0.06], [c, shl(c) - 0.02, 0.1]); for (const t of [62, 40, 20]) { const e = t * Math.PI / 180; r.push([Math.max(c, xR + Math.cos(e) * ra), R + Math.sin(e) * ra, 0.06]); } r.push([xR + ra + 0.01, y0, 0.05]); doors.push(r.filter((p, i) => i < 3 || i === r.length - 1 || !(p[0] >= b0 - 0.05))); }
  const nz = (z: number) => { let x = h; for (let i = 0; i < 60; i++) { const s = h - (h - body.cF) * i / 60; x = s; const u = (h - s) / (h - body.cF) * Math.PI / 2; if (Math.pow(Math.pow(Math.cos(u), body.nF) + Math.pow(Math.sin(u), body.nF), -1 / body.nF) * Math.sin(u) * (W - 0.05) >= z) break; } const p = z / (W - 0.05), k = Math.pow(1 - Math.min(0.999, Math.pow(p, body.nF)), 1 / body.nF); return body.cF + (h - (b.nose[b.nose.length - 1][1]) - 0.02 - body.cF) * k; };
  const style: Style = { hoodFront: nz, hoodSide: curve([[h, W - 0.17], [xF, W - 0.11], [b.cowl - 0.2, W - 0.13]]), doors, sillBlack: 0.05, ...st };
  const cabin: CabinSpec = { dashTop: body.hood(b.cowl) - 0.035, floor: g + 0.12, rear: 'bench', rearX: b.cabin.eye[0] - 0.83, trim: 0x2c2c2e, seat: 0x232427, accent: 0x34353a, ...b.cabin };
  return { body, style, plate: b.plate, cabin, wid: q.wid };
}

/** Lamp outline drawn as light: a tube of width w that follows the edge. */
export const edge = (w = 0.012, off = 0.006): LampFn => (_a, _y, f) => [f + off, -f - off - w];
/** Light only where all half spaces hold: a0..a1, y0..y1. */
export const block = (a0: number, a1: number, y0: number, y1: number): LampFn => (a, y) => [a0 - a, a - a1, y0 - y, y - y1];
export const lamp = (poly: Poly, o: Partial<LampStyle> = {}): LampStyle => ({ poly, drl: edge(), depth: 0.055, ...o });
/** Black lower edge round a bumper. */
export const skirt = (y: number, rear = false, sty = ST.black, proud = 0.004) => ({ poly: [[0, 0.05, 0], [1.6, 0.05, 0], [1.6, y, 0.01], [0, y, 0]] as Poly, rear, sty, proud });
export const shape = (poly: Poly, sty = ST.black, proud = 0.004, rear = false) => ({ poly, sty, proud, rear });
export const reflector = (a0: number, a1: number, y: number, h = 0.03) => ({ poly: [[a0, y, 0.01], [a1, y, 0.01], [a1, y + h, 0.01], [a0, y + h, 0.01]] as Poly, rear: true, sty: REDP });
