/** Player cars. Models face +x, up +y, right hand side +z, origin on the ground under the centre. */
import * as THREE from 'three';
import { Buf, T } from './geo';
import { addDetails, buildCaliper, buildShell, buildWheel, lodFor } from './shell';
import { CARS } from './specs';
import { glassMaterial, lampMaterial, paintMaterial, trimMaterial } from './materials';

export interface CarModel {
  root: THREE.Group; body: THREE.Object3D; wheels: THREE.Object3D[]; steeringWheel: THREE.Object3D; interior: THREE.Object3D;
  mirrors: { left: THREE.Mesh; right: THREE.Mesh; centre: THREE.Mesh };
  lights: { head: THREE.Mesh[]; tail: THREE.Mesh[]; brake: THREE.Mesh[]; left: THREE.Mesh[]; right: THREE.Mesh[]; reverse: THREE.Mesh[] };
  wipers: THREE.Object3D[]; eye: THREE.Vector3; bonnetCam: THREE.Vector3; bumperCam: THREE.Vector3;
  dims: { length: number; width: number; height: number; wheelbase: number; track: number; wheelRadius: number };
}

const FLIP = new THREE.Matrix4().makeScale(1, 1, -1);
const sym = (b: Buf) => new Buf().append(b).append(b, FLIP);

export function buildCar(id: string, colour: string): CarModel {
  const def = (CARS[id] ?? CARS.sahra)(), d = def.body, st = def.style, sh = buildShell(d, st, lodFor(d, true)), P = sh.parts;
  const root = new THREE.Group(), body = new THREE.Group(); root.name = id; root.add(body);
  const half = { paint: P.paint, trim: P.trim }; void half;
  // panels are built for one side then mirrored; details are already symmetrical
  const paint = sym(P.paint), trim = sym(P.trim), glass = sym(P.lens).append(sym(P.glass)), head = sym(P.head), tail = sym(P.tail), brake = sym(P.brake), rev = sym(P.rev);
  const extra: typeof P = { ...P, paint: new Buf(), trim: new Buf(), ind: P.ind }; const det = addDetails({ ...sh, parts: extra }, d, st); paint.append(extra.paint); trim.append(extra.trim);
  const right = P.ind, left = new Buf().append(P.ind, FLIP);
  const mesh = (b: Buf, m: THREE.Material, parent: THREE.Object3D = body, name = '') => { const q = new THREE.Mesh(b.geo({ alpha: m.userData.alpha, rm: m.userData.rm }), m); q.name = name; parent.add(q); return q; };
  mesh(paint, paintMaterial(colour), body, 'paint').castShadow = true;
  for (const x of [d.xF, d.xR]) buildCaliper(trim, x, d.wheelR, d.zWheel - 0.05, st.wheel.rim * 0.62, 0x5a5d61);
  mesh(trim, trimMaterial(), body, 'trim').castShadow = true;
  const g = mesh(glass, glassMaterial(), body, 'glass'); g.renderOrder = 5;
  const L = (b: Buf, c: number, off: number, n: string) => [mesh(b, lampMaterial(c, off), body, n)];
  const lights = { head: L(head, 0xffffff, 0.9, 'head'), tail: L(tail, 0xff1408, 0.25, 'tail'), brake: L(brake, 0xff1006, 0.05, 'brake'), left: L(left, 0xff8a10, 0.05, 'left'), right: L(right, 0xff8a10, 0.05, 'right'), reverse: L(rev, 0xffffff, 0.05, 'reverse') };
  const wr = new Buf(), wl = new Buf(); buildWheel(wr, d.wheelR, d.tyreW, st.wheel, true); wl.append(wr, FLIP); const tm = trimMaterial(), gr = wr.geo({ rm: true }), gl = wl.geo({ rm: true });
  const wheels = ([[d.xF, -1], [d.xF, 1], [d.xR, -1], [d.xR, 1]] as const).map(([x, s]) => { const w = new THREE.Mesh(s > 0 ? gr : gl, tm); w.position.set(x, d.wheelR, s * d.zWheel); w.rotation.order = 'YXZ'; w.castShadow = true; root.add(w); return w; });
  void det; void T;
  const dummy = () => new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.1), new THREE.MeshBasicMaterial());
  return {
    root, body, wheels, steeringWheel: new THREE.Group(), interior: new THREE.Group(), mirrors: { left: dummy(), right: dummy(), centre: dummy() }, lights, wipers: [],
    eye: new THREE.Vector3(-0.1, 1.17, -0.37), bonnetCam: new THREE.Vector3(1, 1.2, 0), bumperCam: new THREE.Vector3(2.5, 0.6, 0),
    dims: { length: d.L, width: d.plan(0) * 2, height: d.H, wheelbase: d.xF - d.xR, track: d.zWheel * 2, wheelRadius: d.wheelR },
  };
}
