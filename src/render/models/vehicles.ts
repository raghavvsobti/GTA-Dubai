/**
 * Player cars. Models face +x, up +y, right hand side +z, origin on the ground under the centre. Left hand drive.
 *
 * Driving the parts:
 *  - wheels[i].rotation.z = -distance / wheelRadius (rolls forward), wheels[0|1].rotation.y = -steer to turn right (order YXZ is set)
 *  - steeringWheel.rotation.x = angle, positive turns right
 *  - wipers[i].rotation.y sweeps from 0 (parked) to about 1.45
 *  - mirrors: u runs left to right as the driver sees the glass, v upwards. A mirror image must be flipped in u.
 *  - interior.userData.screens?.set(kmh, power 0..1, gear) redraws the driver display
 */
import * as THREE from 'three';
import { Buf, T, V2, V3, box, flat, mix, outline, rbox, tube } from './geo';
import { addDetails, buildCaliper, buildShell, buildWheel, lodFor } from './shell';
import { buildCabin } from './interior';
import { CARS } from './specs';
import { glassMaterial, lampMaterial, paintMaterial, trimMaterial } from './materials';
import { plateTexture, screenTexture } from './textures';

export interface CarModel {
  root: THREE.Group; body: THREE.Object3D; wheels: THREE.Object3D[]; steeringWheel: THREE.Object3D; interior: THREE.Object3D;
  mirrors: { left: THREE.Mesh; right: THREE.Mesh; centre: THREE.Mesh };
  lights: { head: THREE.Mesh[]; tail: THREE.Mesh[]; brake: THREE.Mesh[]; left: THREE.Mesh[]; right: THREE.Mesh[]; reverse: THREE.Mesh[] };
  wipers: THREE.Object3D[]; eye: THREE.Vector3; bonnetCam: THREE.Vector3; bumperCam: THREE.Vector3;
  dims: { length: number; width: number; height: number; wheelbase: number; track: number; wheelRadius: number };
}
export const CAR_IDS = Object.keys(CARS);

// Placeholder materials: only their flags matter while the tree is built, `assemble` puts the real ones on.
const PH = (rm: boolean, alpha = false) => { const m = new THREE.MeshBasicMaterial(); m.userData = { rm, alpha }; return m; };
const LAMPS = { head: [0xffffff, 0.9], tail: [0xff1408, 0.25], brake: [0xff1006, 0.05], left: [0xff8a10, 0.05], right: [0xff8a10, 0.05], reverse: [0xffffff, 0.05] } as const;

/** Give a car tree (built here or read from a GLB) its materials and hand out the parts the game drives. */
export function assemble(root: THREE.Group, colour: string): CarModel {
  const u = root.userData as { plate: string; fast: boolean; eye: V3; bonnetCam: V3; bumperCam: V3; dims: CarModel['dims'] }, get = <T extends THREE.Object3D = THREE.Object3D>(n: string) => { const o = root.getObjectByName(n); if (!o) throw new Error(`car node missing: ${n}`); return o as T; };
  const tm = trimMaterial(), paint = get<THREE.Mesh>('paint'), glass = get<THREE.Mesh>('glass'), interior = get('interior');
  paint.material = paintMaterial(colour); paint.castShadow = true; glass.material = glassMaterial(); glass.renderOrder = 5;
  for (const n of ['trim', 'cabin', 'steeringWheel', 'wiperBlade0', 'wiperBlade1', 'wheelFL', 'wheelFR', 'wheelRL', 'wheelRR']) { const m = get<THREE.Mesh>(n); m.material = tm; m.castShadow = n === 'trim' || n.startsWith('wheel'); }
  const lights = Object.fromEntries(Object.entries(LAMPS).map(([k, [c, off]]) => { const m = get<THREE.Mesh>(k); m.material = lampMaterial(c, off); return [k, [m]]; })) as unknown as CarModel['lights'];
  get<THREE.Mesh>('plates').material = new THREE.MeshStandardMaterial({ map: plateTexture(u.plate), roughness: 0.45 });
  const s = screenTexture(u.fast ? 320 : 240); get<THREE.Mesh>('screens').material = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.25, emissive: 0xffffff, emissiveMap: s?.texture ?? null, emissiveIntensity: s ? 0.85 : 0 }); interior.userData.screens = s;
  const mirrors = { left: get<THREE.Mesh>('mirrorLeft'), right: get<THREE.Mesh>('mirrorRight'), centre: get<THREE.Mesh>('mirrorCentre') }; for (const m of Object.values(mirrors)) m.material = new THREE.MeshStandardMaterial({ color: 0xcfd6db, metalness: 1, roughness: 0.03 });
  const wheels = ['wheelFL', 'wheelFR', 'wheelRL', 'wheelRR'].map(n => { const w = get(n); w.rotation.order = 'YXZ'; return w; }), vec = (v: V3) => new THREE.Vector3(...v);
  return { root, body: get('body'), wheels, steeringWheel: get('steering'), interior, mirrors, lights, wipers: [get('wiper0'), get('wiper1')], eye: vec(u.eye), bonnetCam: vec(u.bonnetCam), bumperCam: vec(u.bumperCam), dims: u.dims };
}

const FLIP = new THREE.Matrix4().makeScale(1, 1, -1);
const sym = (b: Buf) => new Buf().append(b).append(b, FLIP);

/** Mirror glass facing the driver: outline in (z, y), UV 0..1. */
function mirrorMesh(poly: V2[], at: V3, aim: THREE.Vector3, name: string): THREE.Mesh {
  const g = flat(poly), n = g.p.length / 3, xs = poly.map(q => q[0]), ys = poly.map(q => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), uv = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { uv[i * 2] = (g.p[i * 3] - x0) / (x1 - x0); uv[i * 2 + 1] = (g.p[i * 3 + 1] - y0) / (y1 - y0); }
  const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(g.n, 3)); b.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); b.setIndex(g.i);
  const m = new THREE.Mesh(b, PH(false)); m.name = name; m.position.set(...at);
  // geometry is drawn in x/y facing +z; turn it so +z faces rearwards and x runs to the driver's right
  m.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(aim, new THREE.Vector3(...at), new THREE.Vector3(0, 1, 0))); return m;
}

export function buildCar(id: string, colour: string): CarModel {
  const def = (CARS[id] ?? CARS.sahra)(), d = def.body, st = def.style, cab = def.cabin, sh = buildShell(d, st, lodFor(d, true)), P = sh.parts;
  const root = new THREE.Group(), body = new THREE.Group(), interior = new THREE.Group(); root.name = id; body.name = 'body'; interior.name = 'interior'; root.add(body); body.add(interior);
  const paint = sym(P.paint), trim = sym(P.trim), lens = sym(P.lens), glass = sym(P.glass), head = sym(P.head), tail = sym(P.tail), brake = sym(P.brake), rev = sym(P.rev);
  // details are already symmetrical, so they go straight into the mirrored buffers
  const det = addDetails({ ...sh, parts: { ...P, paint, trim } }, d, st), right = P.ind, left = new Buf().append(P.ind, FLIP);
  const mesh = (b: Buf, m: THREE.Material, parent: THREE.Object3D, name: string) => { const q = new THREE.Mesh(b.geo({ alpha: m.userData.alpha, rm: m.userData.rm }), m); q.name = name; parent.add(q); return q; };
  for (const x of [d.xF, d.xR]) buildCaliper(trim, x, d.wheelR, d.zWheel - 0.05, st.wheel.rim * 0.62, st.caliper ?? 0x5a5d61);
  const tm = PH(true); mesh(paint, tm, body, 'paint'); mesh(trim, tm, body, 'trim');
  mesh(lens.append(glass), PH(false, true), body, 'glass');
  for (const [n, b] of Object.entries({ head, tail, brake, left, right, reverse: rev })) mesh(b, PH(false), body, n);
  // number plates
  { const g = new THREE.BufferGeometry(), p: number[] = [], uv: number[] = [], n: number[] = [], ix: number[] = []; for (const [q, s] of [[det.plateF, 1], [det.plateR, -1]] as const) { const base = p.length / 3, c = Math.cos(q.tilt), k = Math.sin(q.tilt); for (const [a, e] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(q.pos[0] + s * 0.0015 + k * e * 0.055, q.pos[1] + c * e * 0.055, -a * s * 0.26); uv.push((a + 1) / 2, (e + 1) / 2); n.push(s * c, -s * k, 0); } ix.push(base, base + 1, base + 2, base, base + 2, base + 3); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
    const m = new THREE.Mesh(g, PH(false)); m.name = 'plates'; body.add(m); }
  // wheels
  const wr = new Buf(), wl = new Buf(); buildWheel(wr, d.wheelR, d.tyreW, st.wheel, true); wl.append(wr, FLIP); const gr = wr.geo({ rm: true }), gl = wl.geo({ rm: true });
  ([[d.xF, -1], [d.xF, 1], [d.xR, -1], [d.xR, 1]] as const).forEach(([x, s], i) => { const w = new THREE.Mesh(s > 0 ? gr : gl, tm); w.name = 'wheel' + 'FL,FR,RL,RR'.split(',')[i]; w.position.set(x, d.wheelR, s * d.zWheel); root.add(w); });
  // cabin
  const C = buildCabin(sh, d, cab); mesh(C.fixed, tm, interior, 'cabin');
  const col = new THREE.Group(), steeringWheel = new THREE.Group(); col.name = 'column'; steeringWheel.name = 'steering'; col.position.set(...C.wheelPos); col.rotation.z = -C.wheelTilt; steeringWheel.rotation.order = 'XYZ'; col.add(steeringWheel); interior.add(col); mesh(C.wheel, tm, steeringWheel, 'steeringWheel');
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(C.screens.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(C.screens.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(C.screens.uv, 2)); g.setIndex(C.screens.i);
    const m = new THREE.Mesh(g, PH(false)); m.name = 'screens'; interior.add(m); }
  const eye = new THREE.Vector3(...cab.eye), dm = outline([[-0.074, 0.054, 0.03], [0.08, 0.048, 0.04], [0.082, -0.046, 0.03], [-0.07, -0.056, 0.03]], 0.03, 3);
  const [mx, my, mz] = det.mirrorAt, back = (at: V3, dirZ: number, dirY = 0): THREE.Vector3 => new THREE.Vector3(at[0] - 1, at[1] + dirY, at[2] + dirZ);
  // each glass is aimed so the driver sees the lane behind: its normal halves the angle to the eye
  const aim = (at: V3, y: number) => { const e = eye.clone().sub(new THREE.Vector3(...at)).normalize(), b = new THREE.Vector3(-1, y, Math.sign(at[2]) * 0.07).normalize(), n = e.add(b).normalize(); return new THREE.Vector3(...at).add(n); }; void back;
  const flipX = dm.map(q => [-q[0], q[1]] as V2).reverse(), lm: V3 = [mx, my, -mz], rm: V3 = [mx, my, mz], cm: V3 = [C.mirrorPos[0] - 0.003, C.mirrorPos[1], 0];
  const soft = (at: V3, k: number) => { const f = aim(at, -0.02), o = new THREE.Vector3(...at); return o.clone().add(f.sub(o).lerp(new THREE.Vector3(-1, 0, 0), k)); };
  const mirrors = { left: mirrorMesh(flipX, lm, soft(lm, 0.6), 'mirrorLeft'), right: mirrorMesh(dm, rm, soft(rm, 0.6), 'mirrorRight'), centre: mirrorMesh(outline([[-0.118, 0.029], [0.118, 0.029], [0.118, -0.029], [-0.118, -0.029]], 0.02, 3), cm, soft(cm, 0), 'mirrorCentre') };
  body.add(mirrors.left, mirrors.right); interior.add(mirrors.centre);
  // wipers: pivot on the cowl, blade parked along the foot of the screen
  let wn = 0; for (const [z, len] of [[-0.6, 0.64], [0.02, 0.52]] as V2[]) {
    const at = (e: number, zz: number): V3 => { const K = sh.S.knots(e), t = 1 - Math.min(1, Math.abs(zz) / K[2][2]), q = sh.S.point(e, mix(1.6, 2, t)); return [q.x, q.y, zz]; };
    const p0 = at(d.sCowl - 0.012, z), p1 = at(d.sCowl - 0.03, z + len), up = at(d.sCowl - 0.3, z + len / 2), md = at(d.sCowl - 0.02, z + len / 2);
    const Z = new THREE.Vector3(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]).normalize(), fw = new THREE.Vector3(md[0] - up[0], md[1] - up[1], 0).normalize(), nrm = new THREE.Vector3().crossVectors(Z, fw).normalize(), X = new THREE.Vector3().crossVectors(nrm, Z);
    const wi = wn++, g = new THREE.Group(); g.name = 'wiperMount' + wi; g.position.set(p0[0] + 0.01, p0[1] + 0.012, z); g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, nrm, Z));
    const inner = new THREE.Group(); inner.name = 'wiper' + wi; g.add(inner); body.add(g); const bf = new Buf(), blk = { c: 0x0a0a0b, r: 0.5 };
    bf.add(tube([[0, -0.004, 0], [0.012, 0.012, len * 0.1], [0.004, 0.024, len * 0.56]], t => 0.008 - t * 0.003, 5), blk); bf.add(rbox(0.012, 0.012, len, 0.004), blk, T(0, 0.018, len * 0.56)); bf.add(box(0.004, 0.012, len - 0.02), { c: 0x040404, r: 0.9 }, T(0, 0.01, len * 0.56));
    mesh(bf, tm, inner, 'wiperBlade' + wi);
  }
  const hx = d.sCowl + 0.35;
  root.userData = { plate: def.plate, fast: !!st.fast, eye: cab.eye, bonnetCam: [hx, d.hood(hx) + 0.28, 0], bumperCam: [d.L / 2 + 0.05, 0.62, 0], dims: { length: d.L, width: d.plan(d.xF) * 2, height: d.H, wheelbase: d.xF - d.xR, track: d.zWheel * 2, wheelRadius: d.wheelR } };
  return assemble(root, colour);
}
