/** Traffic within a few metres of the eye: the full car of the player as one mesh with part ids, later cut down to about 35,000 triangles. Only the art pipeline uses this file. */
import * as THREE from 'three';
import { Buf, exporting } from './geo';
import { driver } from './lods';
import { buildCar } from './vehicles';
import { REAL } from './cars';
import { HEAVY, POLICE } from './heavy';

/** Part of every mesh of the tree. Missing names keep the part of the vertices. */
const PART: Record<string, number> = { trim: 0, cabin: 0, steeringWheel: 0, wiperBlade0: 0, wiperBlade1: 0, paint: 1, head: 3, tail: 4, brake: 4, left: 5, right: 6, reverse: 0, screens: 0, plates: 9, mirrorLeft: 0, mirrorRight: 0, mirrorCentre: 0 };
const TINT: Record<string, number> = { head: 0xd6dde4, tail: 0x8c0a09, brake: 0xb00d0b, left: 0xd8791c, right: 0xd8791c, reverse: 0xc9ced2, screens: 0x0b1420 };

/** How much of a part stays, the largest error against the length of the car, and the weight of the normals. */
const KEEP: Record<string, [share: number, error: number, hold: number]> = { paint: [.62, .0006, .5], trim: [.4, .0012, .35], cabin: [.45, .0025, .3], steeringWheel: [.5, .002, .3] };

export function closeCar(id: string): { close: THREE.BufferGeometry; pane: THREE.BufferGeometry } {
  const was = exporting.on; exporting.on = false; const car = (() => { try { return buildCar(id, '#ffffff'); } finally { exporting.on = was; } })(), def = (REAL[id] ?? HEAVY[id] ?? POLICE[id])(), style = def.body; car.root.updateMatrixWorld(true);
  type Out = Record<'position' | 'normal' | 'color' | 'aORM' | 'aPart' | 'aHub', number[]> & { ix: number[] }; const make = (): Out => ({ position: [], normal: [], color: [], aORM: [], aPart: [], aHub: [], ix: [] }), body = make(), pane = make(), v = new THREE.Vector3(), tint = new THREE.Color();
  const groups: [number, number, number, number, number][] = [];
  car.root.traverse(o => {
    const m = o as THREE.Mesh, g = m.geometry; if (!g) return; const name = o.name, wheel = /^wheel(F|R)/.exec(name), out = name === 'glass' ? pane : body, P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, R = g.attributes.aORM, U = g.attributes.uv, nm = new THREE.Matrix3().getNormalMatrix(m.matrixWorld), base = out.position.length / 3;
    if (!wheel && name !== 'glass' && !(name in PART)) throw new Error(`no part for ${name}`); if (name in TINT) tint.set(TINT[name]); const mirror = name.startsWith('mirror');
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld); out.position.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); out.normal.push(v.x, v.y, v.z);
      if (name in TINT) out.color.push(tint.r, tint.g, tint.b); else if (mirror) out.color.push(.5, .55, .6); else if (name === 'paint' || !C) out.color.push(1, 1, 1); else out.color.push(C.getX(i), C.getY(i), C.getZ(i));
      out.aORM.push(1, name in TINT ? .14 : mirror ? .05 : name === 'plates' ? .42 : R ? R.getY(i) : .5, mirror ? 1 : name in TINT || name === 'paint' ? 0 : R ? R.getZ(i) : 0);
      // panes: 2 is a window, 3 the clear cover of a lamp, 4 a red one
      out.aPart.push(name === 'glass' ? (C.getW(i) < .06 ? 3 : C.getX(i) > .04 && C.getX(i) > 8 * C.getY(i) ? 4 : 2) : wheel ? 7 : PART[name]); out.aHub.push(...(wheel ? [wheel[1] === 'F' ? style.xF : style.xR, style.wheelR] : name === 'plates' ? [1 + U.getX(i), 1 + U.getY(i)] : [0, 0]));
    }
    const ix = g.index!, first = out.ix.length, n = ix.count / 3, [share, err, hold] = wheel ? [.55, .0018, .3] : KEEP[name] ?? [1, 0, 1]; if (out === body) groups.push([first, ix.count, Math.round(n * share), err, hold]); for (let i = 0; i < ix.count; i++) out.ix.push(base + ix.getX(i));
  });
  { const b = new Buf(); driver(b, def.cabin, true); const g = b.geo({ rm: true, part: true }), n = g.attributes.position.count, o = body.position.length / 3; for (const [k, s] of [['position', 3], ['normal', 3], ['color', 3], ['aORM', 3], ['aPart', 1]] as const) for (let i = 0; i < n; i++) for (let q = 0; q < s; q++) body[k].push(g.attributes[k].getComponent(i, q)); body.aHub.push(...new Array(n * 2).fill(0)); groups.push([body.ix.length, g.index!.count, 1e9, 0, 1]); for (const i of g.index!.array) body.ix.push(o + i); }
  const geo = (o: Out) => { const g = new THREE.BufferGeometry(); for (const [k, n] of [['position', 3], ['normal', 3], ['color', 3], ['aORM', 3], ['aPart', 1], ['aHub', 2]] as const) g.setAttribute(k, new THREE.Float32BufferAttribute(o[k], n)); g.setIndex(o.ix); return g; };
  const close = geo(body); close.userData.groups = groups; return { close, pane: geo(pane) };
}
export const CLOSE = () => [...Object.keys(REAL), ...Object.keys(HEAVY)];
