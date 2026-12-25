/**
 * People for InstancedMesh: one geometry per variant, one shared material. Vehicles are in lods.ts and in fleet.ts.
 */
import * as THREE from 'three';
import { Buf, Prim, Sty, V3, T, box, cyl, mix, quad, sphere, surf, tube, clamp } from './geo';
import { patchORM } from './materials';

/** Turn a closed or cap-like surface so that it faces away from a point inside it. */
function outward(g: Prim, c: V3 = [0, 1, 0]): Prim {
  let s = 0; for (let t = 0; t < g.i.length; t += 3) { const [a, b, d] = [g.i[t] * 3, g.i[t + 1] * 3, g.i[t + 2] * 3], p = g.p, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[d] - p[a], vy = p[d + 1] - p[a + 1], vz = p[d + 2] - p[a + 2]; s += (uy * vz - uz * vy) * (p[a] - c[0]) + (uz * vx - ux * vz) * (p[a + 1] - c[1]) + (ux * vy - uy * vx) * (p[a + 2] - c[2]); }
  if (s < 0) for (let t = 0; t < g.i.length; t += 3) { const q = g.i[t + 1]; g.i[t + 1] = g.i[t + 2]; g.i[t + 2] = q; }
  let m = 0; for (let t = 0; t < g.i.length; t += 3) { const [a, b, d] = [g.i[t] * 3, g.i[t + 1] * 3, g.i[t + 2] * 3], p = g.p, n = g.n; m += ((p[b + 1] - p[a + 1]) * (p[d + 2] - p[a + 2]) - (p[b + 2] - p[a + 2]) * (p[d + 1] - p[a + 1])) * n[a] + ((p[b + 2] - p[a + 2]) * (p[d] - p[a]) - (p[b] - p[a]) * (p[d + 2] - p[a + 2])) * n[a + 1] + ((p[b] - p[a]) * (p[d + 1] - p[a + 1]) - (p[b + 1] - p[a + 1]) * (p[d] - p[a])) * n[a + 2]; }
  if (m < 0) g.n = g.n.map(q => -q); return g;
}

// ---- people --------------------------------------------------------------------------------------------
type Look = { skin: number; hair: number };
const flat = (r: V3[][]) => surf(r, { closeJ: true });
/** Stack of superellipse rings: [y, half depth, half width, x offset, z offset]. */
function lofted(rings: [number, number, number, number, number?][], n = 10, p = 2.3): Prim {
  const rows = rings.map(([y, a, w, x, z]) => Array.from({ length: n }, (_, i) => { const t = i / n * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); return [x + a * Math.sign(c) * Math.pow(Math.abs(c), 2 / p), y, (z ?? 0) + w * Math.sign(s) * Math.pow(Math.abs(s), 2 / p)] as V3; }));
  const l = rows[rows.length - 1], c = l.reduce((o, v) => [o[0] + v[0] / n, o[1] + v[1] / n, o[2] + v[2] / n] as V3, [0, 0, 0]); rows.push(l.map(() => c)); return outward(flat(rows), [rings[0][3], rings[0][0], 0]);
}
function head(b: Buf, x: number, y: number, k: Look, tilt = 0, seg = 8) {
  const m = T(x, y, 0, 0, 0, tilt), g = sphere(0.1, seg, 6); for (let i = 0; i < g.p.length; i += 3) { const v = g.p[i + 1] / 0.1; g.p[i] *= v < 0 ? 0.98 : 1.0; g.p[i + 1] *= 1.18; g.p[i + 2] *= v < 0 ? 0.78 + 0.08 * (1 + v) : 0.84; }
  b.add(g, { c: k.skin, r: 0.6 }, m); b.add(box(0.024, 0.036, 0.022), { c: k.skin, r: 0.6 }, m.clone().multiply(T(0.096, -0.008, 0, 0, 0, 0.35)));
}
/** Same ellipsoid as the head, a little larger, cut along a sloping hairline. */
function hairCap(b: Buf, x: number, y: number, c: number) {
  const g = sphere(0.1, 9, 6); for (let i = 0; i < g.p.length; i += 3) { const v = g.p[i + 1] / 0.1; g.p[i] = g.p[i] * 1.07 - 0.004; g.p[i + 1] *= 1.25; g.p[i + 2] *= v < 0 ? 0.88 : 0.9; }
  const q: number[] = []; for (let t = 0; t < g.i.length; t += 3) { const [m, n, o] = [g.i[t] * 3, g.i[t + 1] * 3, g.i[t + 2] * 3], cx = (g.p[m] + g.p[n] + g.p[o]) / 3, cy = (g.p[m + 1] + g.p[n + 1] + g.p[o + 1]) / 3; if (cy > -0.005 + 0.75 * cx) q.push(g.i[t], g.i[t + 1], g.i[t + 2]); }
  b.add({ p: g.p, n: g.n, i: q }, { c, r: 0.8 }, T(x, y, 0));
}
interface Swing { e: number; pv: number }
/** Arm or leg as a tapered tube. */
function limb(b: Buf, pts: V3[], r: number[], sty: Sty, sw: Swing = { e: 0, pv: 0 }, sides = 6) { b.add(tube(pts, t => { const q = t * (r.length - 1), i = Math.min(r.length - 2, Math.floor(q)); return mix(r[i], r[i + 1], q - i); }, sides, false, false), { ...sty, e: sw.e, p: sw.pv }); }

/** 0 kandura, 1 abaya, 2 office wear, 3 site worker in high visibility vest. */
function person(v: 0 | 1 | 2 | 3): Buf {
  const b = new Buf(), LEG = 0.92, ARM = 1.42, robe = v < 2;
  const look: Look[] = [{ skin: 0xb07f5c, hair: 0x17120f }, { skin: 0xc39270, hair: 0x120e0c }, { skin: 0xa8734f, hair: 0x14100d }, { skin: 0x7d5237, hair: 0x100c0a }], k = look[v];
  const cloth: Sty = [{ c: 0xeeece4, r: 0.85 }, { c: 0x111114, r: 0.8 }, { c: 0xa9bfd6, r: 0.85 }, { c: 0x2b466b, r: 0.9 }][v], y0 = v === 1 ? -0.07 : 0, h = 1.635 + y0;
  const shoe: Sty = [{ c: 0x4d3524, r: 0.6 }, { c: 0x16161a, r: 0.5 }, { c: 0x1c1410, r: 0.35 }, { c: 0x5a4024, r: 0.8 }][v];
  for (const s of [-1, 1]) {
    const L: Swing = { e: s * (robe ? 0.62 : 1), pv: LEG }, z = s * 0.092;
    b.add(lofted([[-0.04, 0.125, 0.044, 0], [0.0, 0.12, 0.043, 0], [0.045, 0.06, 0.035, -0.045]], 6), { ...shoe, e: L.e, p: L.pv }, T(0.045, 0.04, z)); if (robe) limb(b, [[0, 0.3, z], [0, 0.07, z]], [0.045, 0.036], { c: v ? 0x111114 : k.skin, r: 0.7 }, L, 4);
    else limb(b, [[0, 0.93, z], [0.012, 0.5, z], [-0.012, 0.075, z]], [0.088, 0.06, 0.052], { c: v === 2 ? 0x20242c : 0x2b466b, r: 0.9 }, L, 6);
    const A: Swing = { e: s * 0.75, pv: -ARM - y0 }, az = s * 0.2, end: V3 = [0.05, 0.88 + y0, s * 0.245];
    limb(b, [[0, 1.43 + y0, az - s * 0.02], [-0.02, 1.14 + y0, s * 0.232], end], robe ? [0.056, 0.055, 0.066] : v === 2 ? [0.055, 0.046, 0.04] : [0.058, 0.05, 0.042], cloth, A, 5); b.add(sphere(0.057, 6, 2, 0, 1.6), { ...cloth, e: A.e, p: A.pv }, T(0, 1.418 + y0, az - s * 0.02, s * 0.3, 0, 0));
    b.add(sphere(0.042, 4, 3), { c: k.skin, r: 0.6, e: A.e, p: A.pv }, T(end[0] + 0.012, end[1] - 0.055, end[2], 0, 0, 0.25, 0.8, 1.5, 0.55));
  }
  // torso, or one long garment whose hem follows the legs
  const top: [number, number, number, number][] = [[1.0, 0.115, 0.155, 0], [1.18, 0.118, 0.158, 0.004], [1.32, 0.122, 0.182, 0.004], [1.42, 0.1, 0.19, -0.004], [1.475, 0.065, 0.12, -0.01], [1.5, 0.052, 0.06, -0.008]].map(q => [q[0] + y0, q[1], q[2], q[3]] as [number, number, number, number]);
  const from = b.verts;
  if (robe) { const w = v === 1 ? 1.16 : 1; b.add(lofted([[0.09, 0.15 * w, 0.205 * w, 0], [0.8, 0.125, 0.175 * w, 0], ...top], 10), cloth); for (let i = from; i < b.verts; i++) { const y = b.p[i * 3 + 1], z = b.p[i * 3 + 2]; b.ex[i] = clamp(z / 0.1, -1, 1) * 0.55 * clamp((LEG - y) / 0.5, 0, 1); b.part[i] = LEG; } }
  else { b.add(lofted(v === 3 ? [[1.38, 0.1, 0.17, -0.004], ...top.slice(4)] : [[0.95, 0.112, 0.152, 0], ...top.slice(1)], 9), cloth); b.add(lofted([[0.84, 0.095, 0.14, 0], [v === 3 ? 1.02 : 0.965, 0.113, 0.153, 0]], 8), { c: v === 2 ? 0x20242c : 0x2b466b, r: 0.9 }); }
  limb(b, [[-0.008, 1.47 + y0, 0], [0.005, 1.56 + y0, 0]], [0.052, 0.048], { c: k.skin, r: 0.6 }); head(b, 0.012, h, k);
  if (v === 0) { // ghutra held by the agal
    const g: Sty = { c: 0xf6f4ee, r: 0.85 }; b.add(outward(surf([0.02, 0.7, 1.3].map(t => Array.from({ length: 8 }, (_, i) => { const a = i / 8 * Math.PI * 2, r = Math.sin(t); return [0.005 + 0.115 * r * Math.cos(a), h + 0.012 + 0.128 * Math.cos(t), 0.1 * r * Math.sin(a)] as V3; })), { closeJ: true }), [0, h - 0.1, 0]), g);
    const drape = [[0.03, 0.112, 0.1], [-0.06, 0.108, 0.108], [-0.17, 0.1, 0.13], [-0.3, 0.092, 0.15]].map(([y, a, w]) => Array.from({ length: 7 }, (_, i) => { const t = mix(0.26, 1.74, i / 6) * Math.PI; return [0.005 + a * Math.cos(t) * (y < -0.15 ? 1.12 : 1), h + y - 0.02 * Math.abs(Math.sin(t)), w * Math.sin(t)] as V3; })); const o = outward(surf(drape), [0.1, h - 0.1, 0]); b.add(o, g); b.add({ p: o.p, n: o.n.map(q => -q), i: o.i.map((_, i, l) => l[i - i % 3 + 2 - i % 3]) }, { ...g, c: 0xd9d6cd });
    b.add(tube(Array.from({ length: 8 }, (_, i) => { const a = i / 8 * Math.PI * 2; return [0.002 + 0.108 * Math.cos(a), h + 0.062, 0.096 * Math.sin(a)] as V3; }), 0.013, 3, true), { c: 0x0b0b0c, r: 0.7 });
  } else if (v === 1) { // shayla: covers the hair, face open
    const g: Sty = { c: 0x0e0e11, r: 0.75 }; const veil = [[0.125, 0.03, 0.03, -0.02], [0.1, 0.085, 0.07, -0.015], [0.03, 0.118, 0.098, -0.012], [-0.06, 0.112, 0.1, -0.012], [-0.13, 0.1, 0.105, 0], [-0.2, 0.115, 0.155, 0]].map(([y, a, w, x]) => Array.from({ length: 11 }, (_, i) => { const op = y > 0.09 ? 0 : y > -0.09 ? 0.23 : 0.02, t = mix(op, 2 - op, i / 10) * Math.PI; return [x + a * Math.cos(t), h + y, w * Math.sin(t)] as V3; })); const o = outward(surf(veil), [0.02, h - 0.1, 0]); b.add(o, g);
    b.add(box(0.2, 0.15, 0.06), { c: 0x7a4a34, r: 0.5, e: 0.75, p: -ARM - y0 }, T(0.05, 0.63, 0.285));
  } else if (v === 2) { hairCap(b, 0.012, h, k.hair); b.add(quad([0.128, 1.4, -0.012], [0.128, 1.4, 0.012], [0.131, 1.12, 0.012], [0.131, 1.12, -0.012]), { c: 0x1d3a5f, r: 0.7 }); b.add(outward(surf([0.945, 0.985].map(q => Array.from({ length: 9 }, (_, i) => { const t = i / 9 * Math.PI * 2, c = Math.cos(t), z = Math.sin(t); return [0.118 * Math.sign(c) * Math.pow(Math.abs(c), 0.87), q, 0.16 * Math.sign(z) * Math.pow(Math.abs(z), 0.87)] as V3; })), { closeJ: true }), [0, 0.96, 0]), { c: 0x1a1512, r: 0.5 }); b.add(box(0.36, 0.26, 0.07), { c: 0x241a14, r: 0.5, e: 0.75, p: -ARM }, T(0.07, 0.64, 0.275)); }
  else { const vest: Sty = { c: 0xff6a13, r: 0.8 }, ref: Sty = { c: 0xdfe3dc, r: 0.35 }; b.add(lofted([[1.0, 0.13, 0.17, 0], [1.18, 0.132, 0.172, 0.002], [1.33, 0.136, 0.194, 0.002], [1.44, 0.112, 0.19, -0.006], [1.488, 0.072, 0.115, -0.012]], 9), vest); for (const y of [1.06, 1.2]) b.add(outward(surf([y, y + 0.05].map(q => Array.from({ length: 9 }, (_, i) => { const t = i / 9 * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); return [0.001 + 0.138 * Math.sign(c) * Math.pow(Math.abs(c), 0.87), q, (0.178 + Math.max(0, q - 1.18) * 0.16) * Math.sign(s) * Math.pow(Math.abs(s), 0.87)] as V3; })), { closeJ: true }), [0, y, 0]), ref); const c = sphere(0.125, 8, 3, 0, Math.PI / 2); b.add(c, { c: 0xf0c419, r: 0.35 }, T(0.005, h + 0.035, 0, 0, 0, 0, 1, 0.95, 0.88)); b.add(cyl(0.135, 0.14, 0.012, 8), { c: 0xf0c419, r: 0.35 }, T(0.018, h + 0.035, 0, 0, 0, 0, 1.05, 1, 0.88)); }
  return b;
}

export type PedVariant = 0 | 1 | 2 | 3;
/** aSwing: signed limb weight (-left, +right, 0 body). aPivot: joint height, negative for arms, which swing against the legs. */
export function pedestrianGeometry(variant: PedVariant): THREE.BufferGeometry {
  const b = person(variant), g = b.geo({ part: true, extra: 'aSwing' }), pv = g.attributes.aPart; g.setAttribute('aPivot', pv); g.deleteAttribute('aPart'); const rm = new Float32Array(b.verts * 3); for (let i = 0; i < b.verts; i++) { rm[i * 3] = 1; rm[i * 3 + 1] = b.rm[i * 2]; rm[i * 3 + 2] = b.rm[i * 2 + 1]; } g.setAttribute('aORM', new THREE.BufferAttribute(rm, 3));
  // poles of the lathes leave triangles without area
  const x = g.index!, q = [0, 1, 2].map(() => new THREE.Vector3()), keep: number[] = []; for (let i = 0; i < x.count; i += 3) { q.forEach((v, k) => v.fromBufferAttribute(g.attributes.position, x.getX(i + k))); if (q[1].sub(q[0]).cross(q[2].sub(q[0])).length() > 1e-9) keep.push(x.getX(i), x.getX(i + 1), x.getX(i + 2)); }
  g.setIndex(keep); return g;
}
/** Per instance aPhase (radians): advance by about 4.2 per metre walked; a multiple of pi is standing still. */
export function pedestrianMaterial(): THREE.Material {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.FrontSide }); patchORM(m); const orm = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    orm.call(m, s, r);
    s.vertexShader = 'attribute float aSwing; attribute float aPivot; attribute float aPhase;\n' + s.vertexShader
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        float arm = step( aPivot, -0.01 ), pivY = abs( aPivot ), sw = sin( aPhase ) * aSwing * mix( 0.5, -0.5, arm );
        float knee = ( 1.0 - arm ) * step( 0.9, abs( aSwing ) ) * smoothstep( 0.55, 0.42, position.y ) * max( 0.0, cos( aPhase ) * aSwing ) * 0.75 * abs( sin( aPhase ) );
        float cs = cos( sw - knee ), ss = sin( sw - knee ); objectNormal.xy = vec2( cs * objectNormal.x - ss * objectNormal.y, ss * objectNormal.x + cs * objectNormal.y );`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        if ( aSwing != 0.0 ) { vec2 k = transformed.xy - vec2( 0.0, 0.5 ); float ck = cos( knee ), sk = -sin( knee ); if ( knee > 0.0 ) transformed.xy = vec2( 0.0, 0.5 ) + vec2( ck * k.x - sk * k.y, sk * k.x + ck * k.y );
          vec2 q = transformed.xy - vec2( 0.0, pivY ); float c0 = cos( sw ), s0 = sin( sw ); transformed.xy = vec2( 0.0, pivY ) + vec2( c0 * q.x - s0 * q.y, s0 * q.x + c0 * q.y ); }
        transformed.y -= 0.022 * abs( sin( aPhase ) );`);
  };
  m.customProgramCacheKey = () => 'ddPed'; return m;
}
