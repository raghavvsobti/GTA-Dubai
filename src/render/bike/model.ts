/** Five things on two wheels, our own designs, built here: x ahead, y up, z to the right, the ground at 0. They use the materials of the cars, so no shader is new. */
import * as THREE from 'three';
import { BIKES, bikeRow, type BikeId } from '../../core/bike';
import type { CarModel } from '../models/assemble';
import { along, Buf, cyl, fromGeo, rbox, T, type Prim, type Sty, type V3 } from '../models/geo';
import { glassMaterial, lampMaterial, paintMaterial, trimMaterial } from '../models/materials';

/** Where the rider touches it: the seat, the bar (half its width), the pegs, and how far he leans forward. */
export interface Hold { seat: V3; bar: V3; peg: V3; crouch: number }
export const HOLD: Record<BikeId, Hold> = {
  bike_sport: { seat: [-.3, .83, 0], bar: [.4, .9, .31], peg: [-.33, .36, .2], crouch: .78 },
  bike_tour: { seat: [-.27, .84, 0], bar: [.3, 1.13, .4], peg: [-.04, .34, .25], crouch: .16 },
  bike_scooter: { seat: [-.33, .8, 0], bar: [.27, 1.02, .32], peg: [.12, .27, .15], crouch: .12 },
  bike_cargo: { seat: [-.16, .8, 0], bar: [.31, 1.03, .34], peg: [.02, .32, .22], crouch: .15 },
  bike_pedal: { seat: [-.24, .92, 0], bar: [.4, 1, .27], peg: [.02, .27, .12], crouch: .5 },
};
/** What moves on its own. */
export interface BikeParts { id: BikeId; /** turns with the bar, about the steering head */ fork: THREE.Group; crank: THREE.Object3D | null; rear: number }

const DARK: Sty = { c: 0x141517, r: .62, m: .1 }, RUB: Sty = { c: 0x0d0d0e, r: .86, m: 0 }, STEEL: Sty = { c: 0xb9bdc1, r: .28, m: 1 }, GREY: Sty = { c: 0x4a4d51, r: .42, m: .85 }, SEAT: Sty = { c: 0x17171a, r: .78, m: 0 }, GOLD: Sty = { c: 0xb08a3e, r: .3, m: 1 };
/** A smooth body through rings: x, middle height, half height, half width. */
function loft(rings: [number, number, number, number][], n = 18, p = 2.6): Prim {
  const pos: number[] = [], ix: number[] = [], R = rings.length, put = (x: number, y: number, h: number, w: number) => { for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); pos.push(x, y + Math.sign(s) * Math.abs(s) ** (2 / p) * h, Math.sign(c) * Math.abs(c) ** (2 / p) * w); } };
  for (const r of rings) put(...r); for (let i = 0; i < R - 1; i++) for (let k = 0; k < n; k++) { const a = i * n + k, b = i * n + (k + 1) % n, c = a + n, d = b + n; ix.push(a, c, b, b, c, d); }
  for (const [i, f] of [[0, 0], [R - 1, 1]] as const) { const m = pos.length / 3; pos.push(rings[i][0], rings[i][1], 0); for (let k = 0; k < n; k++) { const a = i * n + k, b = i * n + (k + 1) % n; if (f) ix.push(m, b, a); else ix.push(m, a, b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); if (rings[R - 1][0] < rings[0][0]) { const q = g.index!; for (let i = 0; i < q.count; i += 3) { const a = q.getX(i + 1); q.setX(i + 1, q.getX(i + 2)); q.setX(i + 2, a); } } g.computeVertexNormals(); return fromGeo(g);
}
const tube = (b: Buf, p: V3, q: V3, r: number, s: Sty, sym = false, r1 = r) => { const g = cyl(r, r1, Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), 10), m = along(p, q); if (sym) b.addSym(g, s, m); else b.add(g, s, m); };
const ring = (R: number, r: number, a = 30, k = 10) => fromGeo(new THREE.TorusGeometry(R, r, k, a));
/** The guard over a wheel, both faces. */
function guard(b: Buf, R: number, w: number, from: number, to: number, s: Sty) {
  const n = 12, p: number[] = [], nor: number[] = [], i: number[] = []; for (const side of [1, -1]) for (let k = 0; k <= n; k++) { const a = from + (to - from) * k / n, c = Math.cos(a), v = Math.sin(a), r = side > 0 ? R : R - .006; for (const [z, d] of [[-w / 2, .022], [-w / 4, .004], [w / 4, .004], [w / 2, .022]]) { p.push(c * (r - d), v * (r - d), z); nor.push(c * side, v * side, 0); } }
  const row = (n + 1) * 4; for (const o of [0, row]) for (let k = 0; k < n; k++) for (let j = 0; j < 3; j++) { const a = o + k * 4 + j, q = a + 1, c = a + 4, d = c + 1; if (o) i.push(a, q, c, q, d, c); else i.push(a, c, q, q, c, d); } b.add({ p, n: nor, i }, s);
}

function wheel(id: BikeId, R: number, front: boolean): Buf {
  const b = new Buf(), w = id === 'bike_pedal' ? .019 : id === 'bike_sport' ? front ? .058 : .086 : id === 'bike_tour' ? front ? .058 : .075 : .05, C = R - w; b.add(ring(C, w, 36, 12), RUB); b.add(ring(C - w * .95, w * .34, 32, 6), id === 'bike_pedal' ? STEEL : GREY);
  if (id === 'bike_pedal') { for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2; tube(b, [0, 0, (k % 2 ? 1 : -1) * .022], [Math.cos(a) * (C - .012), Math.sin(a) * (C - .012), 0], .0016, STEEL); } b.add(cyl(.016, .016, .07, 10), STEEL, T(0, 0, -.035, Math.PI / 2)); return b; }
  const n = id === 'bike_scooter' ? 5 : id === 'bike_tour' ? 9 : 6; for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2; for (const s of [-1, 1]) tube(b, [Math.cos(a) * .035, Math.sin(a) * .035, s * .03], [Math.cos(a + s * .11) * (C - w * .9), Math.sin(a + s * .11) * (C - w * .9), s * .012], .0085, id === 'bike_sport' ? GOLD : GREY); }
  b.add(cyl(.042, .042, .12, 14), GREY, T(0, 0, -.06, Math.PI / 2)); for (const z of front ? [-.075, .075] : [.075]) { b.add(fromGeo(new THREE.RingGeometry(R * .28, R * .46, 26)), STEEL, T(0, 0, z)); b.add(fromGeo(new THREE.RingGeometry(R * .28, R * .46, 26)), STEEL, T(0, 0, z, 0, Math.PI)); } return b;
}

interface Build { paint: Buf; trim: Buf; glass: Buf; fork: Buf; /** foot of the steering head and its angle */ head: V3; rake: number; lamp: V3; size: V3; onFork: boolean; tail: V3; crank?: Buf }
const L = (id: BikeId) => bikeRow(id)!.spec.wheelbase / 2, WR = (id: BikeId) => bikeRow(id)!.spec.wheelR;
/** Fork, bar, grips, levers, mirrors: everything in the space of the bike, it is moved to the steering head later. */
function front(id: BikeId, b: Buf, colour: Sty, o: { top: V3; gap: number; tube: number; mirrors: boolean; bars: 'clip' | 'wide' }) {
  const x = L(id), R = WR(id), H = HOLD[id].bar, t = o.top; tube(b, [x, R, o.gap], [t[0], t[1], o.gap], o.tube, id === 'bike_sport' ? GOLD : STEEL, true, o.tube * 1.25); b.add(rbox(.07, .05, o.gap * 2 + .07, .015), GREY, T(t[0], t[1] - .02, 0)); b.add(rbox(.07, .04, o.gap * 2 + .07, .012), GREY, T(t[0] + (x - t[0]) * .3, t[1] + (R - t[1]) * .3, 0));
  const z0 = o.bars === 'clip' ? o.gap : .05; tube(b, [t[0], t[1] + .01, z0], [H[0] + .015, H[1], H[2] - .13], .012, DARK, true); if (o.bars === 'wide') b.add(cyl(.013, .013, .14, 8), DARK, T(t[0], t[1] + .015, -.07, Math.PI / 2)); tube(b, [H[0] + .015, H[1], H[2] - .13], [H[0] - .02, H[1] - .005, H[2] + .06], .017, RUB, true); tube(b, [H[0] + .06, H[1], H[2] - .1], [H[0] + .065, H[1] - .01, H[2] + .05], .005, STEEL, true);
  if (o.mirrors) { tube(b, [H[0], H[1] + .01, H[2] - .1], [H[0] + .05, H[1] + .17, H[2] + .02], .005, DARK, true); b.addSym(rbox(.02, .075, .13, .02, 2), DARK, T(H[0] + .05, H[1] + .2, H[2] + .04)); b.addSym(rbox(.004, .062, .115, .002), { c: 0x9fb4c0, r: .05, m: 1 }, T(H[0] + .038, H[1] + .2, H[2] + .04)); }
  if (id !== 'bike_pedal') guardOn(b, x, R, R + .035, id === 'bike_scooter' || id === 'bike_cargo' ? .13 : .14, .35, 2.5, colour); if (id !== 'bike_pedal') b.addSym(rbox(.05, .09, .03, .01), GREY, T(x - .05, R + .1, .09));
}
const guardOn = (b: Buf, x: number, y: number, R: number, w: number, a: number, c: number, s: Sty) => { const g = new Buf(); guard(g, R, w, a, c, s); b.append(g, T(x, y, 0)); };
function make(id: BikeId, colour: string): Build {
  const paint = new Buf(), trim = new Buf(), glass = new Buf(), fork = new Buf(), x = L(id), R = WR(id), H = HOLD[id], P: Sty = { c: 0xffffff, r: .3, m: .2 }, C: Sty = { c: new THREE.Color(colour).getHex(), r: .3, m: .25 }, top: V3 = [H.bar[0] + .03, H.bar[1] - .05, 0]; let lamp: V3 = [x - .02, .8, 0], size: V3 = [.05, .09, .2], onFork = false, tail: V3 = [-x, .8, 0], crank: Buf | undefined;
  const pegs = () => { tube(trim, [H.peg[0], H.peg[1] - .015, .1], [H.peg[0], H.peg[1] - .015, H.peg[2] + .06], .011, STEEL, true); }, swing = (z = .1, s = GREY) => tube(trim, [-.1, R + .1, z], [-x, R, z], .025, s, true, .02);
  if (id === 'bike_sport') {
    top[1] = .87; front(id, fork, C, { top, gap: .105, tube: .02, mirrors: false, bars: 'clip' });
    // nose, side panels, tank, tail
    paint.add(loft([[.86, .8, .02, .05], [.83, .82, .075, .13], [.74, .85, .125, .185], [.6, .86, .15, .2], [.44, .84, .13, .19], [.36, .8, .08, .16]]), P); paint.addSym(loft([[.62, .68, .12, .03], [.45, .6, .22, .045], [.2, .5, .22, .05], [-.05, .4, .13, .045], [-.22, .33, .05, .03]], 14), P, T(0, 0, .185)); paint.add(loft([[.34, .85, .05, .1], [.24, .89, .11, .17], [.08, .9, .125, .18], [-.08, .87, .1, .13], [-.18, .84, .05, .09]]), P); paint.add(loft([[-.42, .87, .04, .11], [-.6, .93, .05, .12], [-.78, .98, .045, .09], [-.93, 1.02, .02, .04]]), P);
    trim.add(loft([[-.1, .82, .03, .09], [-.22, .83, .04, .14], [-.42, .86, .035, .13]]), SEAT); trim.add(loft([[-.5, .95, .02, .1], [-.68, .99, .022, .1], [-.78, 1.01, .012, .06]]), SEAT); glass.add(loft([[.8, .92, .01, .06], [.66, 1.02, .06, .13], [.5, 1.06, .07, .13], [.46, 1.05, .05, .12]], 14), { c: 0x20282c, r: .05, a: .55 });
    trim.add(rbox(.42, .34, .28, .05, 2), DARK, T(.12, .5, 0)); trim.add(cyl(.11, .11, .34, 16), GREY, T(.02, .43, -.17, Math.PI / 2)); trim.add(rbox(.04, .26, .32, .01), GREY, T(.42, .58, 0)); tube(trim, [.25, .27, .05], [-.35, .25, .1], .028, STEEL); tube(trim, [-.35, .27, .13], [-.72, .52, .19], .048, GREY, false, .055); swing(.11, STEEL); tube(trim, [-.2, .7, .08], [-.75, .92, .07], .016, DARK, true); guardOn(trim, -x, R, R + .03, .15, 1.6, 2.6, DARK); trim.addSym(rbox(.03, .05, .16, .015, 2), DARK, T(.58, 1.02, .3)); tube(trim, [.62, .9, .15], [.58, 1.0, .26], .007, DARK, true); pegs(); lamp = [.835, .82, 0]; size = [.06, .05, .22]; tail = [-.93, 1.01, 0];
  } else if (id === 'bike_tour') {
    top[1] = 1.02; front(id, fork, C, { top, gap: .1, tube: .021, mirrors: true, bars: 'wide' });
    paint.add(loft([[.38, .92, .05, .1], [.28, .95, .13, .19], [.1, .96, .15, .2], [-.04, .91, .1, .14], [-.12, .87, .05, .09]]), P); paint.add(loft([[.78, .9, .03, .06], [.72, .93, .11, .15], [.6, .95, .14, .19], [.48, .95, .11, .18]]), P); paint.addSym(loft([[.55, .82, .1, .03], [.4, .72, .19, .05], [.22, .66, .16, .05], [.1, .62, .08, .03]], 14), P, T(0, 0, .19)); paint.addSym(rbox(.44, .34, .17, .05, 3), P, T(-.62, .66, .33)); trim.addSym(rbox(.45, .02, .175, .01), DARK, T(-.62, .7, .33)); paint.add(rbox(.36, .26, .4, .07, 3), P, T(-.86, 1.09, 0)); trim.add(rbox(.365, .02, .405, .01), DARK, T(-.86, 1.07, 0));
    trim.add(loft([[0, .86, .03, .09], [-.15, .87, .05, .15], [-.4, .87, .05, .16], [-.46, .91, .06, .15], [-.72, .93, .04, .13]]), SEAT); glass.add(loft([[.72, 1.05, .01, .16], [.62, 1.2, .16, .2], [.58, 1.24, .18, .18], [.56, 1.24, .16, .17]], 14, 3.4), { c: 0x9fb0b6, r: .04, a: .22 });
    trim.add(rbox(.4, .34, .3, .05, 2), DARK, T(.08, .5, 0)); trim.addSym(cyl(.085, .1, .2, 14), GREY, T(.08, .5, .13, Math.PI / 2 - .15)); tube(trim, [.3, .3, .08], [-.25, .27, .15], .028, STEEL); tube(trim, [-.25, .28, .16], [-.86, .42, .2], .05, STEEL, false, .055); swing(.12); tube(trim, [-.1, .74, .1], [-.9, .92, .1], .015, DARK, true); tube(trim, [.42, .6, .19], [.1, .3, .22], .014, DARK, true); guardOn(trim, -x, R, R + .04, .16, 1.1, 2.7, DARK); pegs(); lamp = [.77, .92, 0]; size = [.05, .09, .2]; tail = [-1.05, 1.03, 0];
  } else if (id === 'bike_scooter') {
    top[1] = .95; front(id, fork, C, { top, gap: .075, tube: .017, mirrors: true, bars: 'wide' }); fork.add(loft([[.45, .97, .04, .06], [.4, .99, .08, .13], [.3, 1, .07, .13], [.24, .98, .03, .08]]), C);
    paint.add(loft([[.56, .62, .1, .06], [.52, .6, .3, .16], [.45, .6, .33, .21], [.41, .59, .32, .2]], 18, 3), P); paint.add(loft([[-.12, .5, .16, .12], [-.22, .56, .22, .17], [-.5, .62, .17, .18], [-.75, .68, .09, .13], [-.86, .71, .03, .06]]), P); paint.add(rbox(.6, .1, .3, .045, 3), P, T(.14, .2, 0)); trim.add(rbox(.5, .015, .28, .005), RUB, T(.13, .255, 0));
    trim.add(loft([[-.02, .74, .02, .09], [-.12, .77, .045, .15], [-.4, .78, .05, .16], [-.5, .82, .055, .15], [-.74, .84, .03, .11]]), SEAT); trim.add(rbox(.34, .2, .2, .05, 2), DARK, T(-.45, .33, 0)); swing(.09, DARK); tube(trim, [-.4, .28, .12], [-.8, .34, .16], .045, GREY, false, .05); guardOn(trim, -x, R, R + .035, .13, 1.2, 2.8, DARK); tube(trim, [-.62, .84, .13], [-.84, .86, .1], .012, STEEL, true); glass.add(loft([[.47, 1.05, .005, .1], [.4, 1.17, .1, .17], [.38, 1.18, .1, .165]], 12, 3), { c: 0x8fa2a8, r: .04, a: .25 }); lamp = [.465, .985, 0]; size = [.03, .06, .15]; onFork = true; tail = [-.86, .72, 0];
  } else if (id === 'bike_cargo') {
    top[1] = .95; front(id, fork, C, { top, gap: .085, tube: .018, mirrors: true, bars: 'wide' });
    paint.add(loft([[.3, .85, .04, .08], [.22, .87, .1, .14], [.05, .88, .11, .14], [-.05, .84, .05, .09]]), P); paint.addSym(rbox(.24, .16, .03, .03, 2), P, T(-.2, .62, .13)); trim.add(loft([[.0, .79, .02, .08], [-.12, .8, .04, .12], [-.42, .81, .04, .13]]), SEAT); /* the box is part of its job: plain, without a name */ paint.add(rbox(.46, .46, .5, .035, 2), P, T(-.72, 1.1, 0)); trim.add(rbox(.47, .03, .51, .01), DARK, T(-.72, 1.21, 0)); trim.add(rbox(.5, .03, .42, .01), DARK, T(-.7, .855, 0)); trim.addSym(rbox(.012, .1, .2, .004), { c: 0xe8c54a, r: .5, m: 0 }, T(-.957, 1.03, .11));
    trim.add(rbox(.3, .26, .22, .04, 2), GREY, T(.08, .44, 0)); trim.add(cyl(.07, .07, .22, 14), GREY, T(.16, .55, 0, 0, 0, -.35)); trim.add(rbox(.13, .16, .17, .01), DARK, T(.2, .66, 0, 0, 0, -.35)); tube(trim, [.4, .84, 0], [.24, .32, 0], .02, DARK); tube(trim, [.36, .86, 0], [-.4, .76, 0], .018, DARK); tube(trim, [-.4, .78, .1], [-.95, .82, .12], .012, DARK, true); tube(trim, [-.3, .78, .12], [-x + .02, R + .04, .13], .02, STEEL, true); swing(.1, DARK); tube(trim, [.24, .4, .06], [.1, .25, .13], .02, STEEL); tube(trim, [.1, .25, .14], [-.75, .31, .16], .028, STEEL, false, .04); guardOn(trim, -x, R, R + .05, .13, 1, 2.8, DARK); pegs(); lamp = [.5, .9, 0]; size = [.05, .075, .16]; onFork = true; tail = [-.9, .78, 0];
  } else {
    top[1] = .9; front(id, fork, C, { top: [top[0] - .03, .92, 0], gap: .045, tube: .013, mirrors: false, bars: 'wide' });
    const bb: V3 = [.02, .29, 0], st: V3 = [-.17, .74, 0], hd: V3 = [.36, .82, 0], hl: V3 = [.385, .72, 0]; tube(paint, bb, st, .015, P); tube(paint, st, hd, .015, P); tube(paint, bb, hl, .018, P); tube(paint, hl, hd, .02, P); tube(paint, st, [-x, R, .05], .008, P, true); tube(paint, bb, [-x, R, .05], .009, P, true); tube(trim, st, [-.21, .88, 0], .012, STEEL); trim.add(loft([[-.1, .905, .012, .02], [-.2, .91, .02, .05], [-.33, .92, .025, .075], [-.36, .93, .015, .06]]), SEAT); tube(trim, [.02, .325, .05], [-x, R + .035, .05], .004, DARK); tube(trim, [.02, .255, .05], [-x, R - .035, .05], .004, DARK); trim.add(cyl(.04, .04, .012, 14), STEEL, T(-x, R, .045, Math.PI / 2));
    crank = new Buf(); crank.add(cyl(.085, .085, .006, 22), GREY, T(0, 0, .05, Math.PI / 2)); for (const s of [1, -1]) { tube(crank, [0, 0, s * .06], [s * .165, 0, s * .075], .009, STEEL); crank.add(rbox(.09, .02, .09, .006), RUB, T(s * .165, 0, s * .125)); } lamp = [.46, .86, 0]; size = [.03, .035, .05]; onFork = true; tail = [-.24, .8, 0];
  }
  return { paint, trim, glass, fork, head: top, rake: Math.atan2(x - top[0], top[1] - R), lamp, size, onFork, tail, crank };
}
const cache = new Map<string, Build & { at: number }>(); let no = 0;
export function buildBike(id: BikeId, colour: string): CarModel & { bike: BikeParts } {
  const k = id + colour; let q = cache.get(k); if (!q) { q = { ...make(id, colour), at: 0 }; cache.set(k, q); } q.at = ++no; if (cache.size > 6) { const old = [...cache].sort((a, b) => a[1].at - b[1].at)[0]; cache.delete(old[0]); }
  const root = new THREE.Group(), body = new THREE.Group(), fork = new THREE.Group(), steer = new THREE.Group(), tm = trimMaterial(), S = bikeRow(id)!, x = L(id), R = WR(id), mesh = (b: Buf, m: THREE.Material, name: string, to: THREE.Object3D, alpha = false) => { const o = new THREE.Mesh(b.geo({ rm: true, alpha }), m); o.name = name; o.castShadow = !alpha; to.add(o); return o; };
  root.add(body); mesh(q.paint, paintMaterial(colour), 'paint', body); mesh(q.trim, tm, 'trim', body); if (q.glass.verts) mesh(q.glass, glassMaterial(), 'glass', body, true).renderOrder = 5;
  // The fork turns about the line of the steering head, the front wheel with it.
  const h = q.head; fork.position.set(h[0], h[1], h[2]); fork.rotation.z = q.rake; body.add(fork); fork.add(steer); const back = new THREE.Matrix4().makeRotationZ(-q.rake).multiply(new THREE.Matrix4().makeTranslation(-h[0], -h[1], -h[2])), f = mesh(q.fork, tm, 'fork', steer); f.matrixAutoUpdate = false; f.matrix.copy(back);
  const wheels = [0, 1, 2, 3].map(i => { const w = new THREE.Group(), front = i < 2; w.rotation.order = 'YXZ'; w.position.set(front ? x : -x, R, 0); if (i % 2 === 0) mesh(wheel(id, R, front), tm, 'wheel', w); body.add(w); return w; });
  const lamp = (at: V3, s: V3, c: number, off: number, to: THREE.Object3D = body, m?: THREE.Matrix4) => { const o = new THREE.Mesh(new Buf().add(rbox(s[0], s[1], s[2], Math.min(...s) * .45, 2), { c }).geo({ rm: true }), lampMaterial(c, off)); o.position.set(...at); if (m) o.applyMatrix4(m); to.add(o); return o; };
  const T0 = q.tail, w = S.id === 'bike_pedal' ? .03 : .15, sides = (z: number, c: THREE.Mesh[]) => { if (S.id !== 'bike_pedal') c.push(lamp([q!.lamp[0] - .06, q!.lamp[1] - .02, z * (q!.size[2] / 2 + .09)], [.05, .03, .05], 0xff8a10, .05, q!.onFork ? steer : body, q!.onFork ? back : undefined), lamp([T0[0] + .04, T0[1] - .06, z * .15], [.05, .03, .05], 0xff8a10, .05)); return c; };
  const lights: CarModel['lights'] = { head: [lamp(q.lamp, q.size, 0xffffff, .9, q.onFork ? steer : body, q.onFork ? back : undefined)], tail: [lamp(T0, [.03, .035, w], 0xff1408, .25)], brake: S.id === 'bike_pedal' ? [] : [lamp([T0[0] + .005, T0[1] - .035, 0], [.025, .025, w * .8], 0xff1006, .05)], left: sides(-1, []), right: sides(1, []), reverse: [] };
  let crank: THREE.Object3D | null = null; if (q.crank) { crank = mesh(q.crank, tm, 'crank', body); crank.position.set(.02, .29, 0); }
  const none = () => new THREE.Mesh(), H = HOLD[id], eye = new THREE.Vector3(H.seat[0] + .12 + H.crouch * .5, H.seat[1] + .78 - H.crouch * .22, 0);
  return { root, body, wheels, steeringWheel: new THREE.Object3D(), interior: new THREE.Group(), mirrors: { left: none(), right: none(), centre: none() }, lights, wipers: [new THREE.Object3D(), new THREE.Object3D()], eye, bonnetCam: new THREE.Vector3(x - .1, 1.12, 0), bumperCam: new THREE.Vector3(x + R + .06, .6, 0), dims: { length: S.spec.length, width: S.spec.width, height: S.height, wheelbase: S.spec.wheelbase, track: .2, wheelRadius: R }, bike: { id, fork: steer, crank, rear: x } };
}
export const isBike = (id: string): id is BikeId => BIKES.some(b => b.id === id);
