/** Turns a car tree, from a GLB or from the builder, into the parts the game drives. The conventions are in vehicles.ts. */
import * as THREE from 'three';
import { glassMaterial, lampMaterial, paintMaterial, screenMaterial, trimMaterial } from './materials';
import { screenTexture } from './textures';
import { plateMaps } from '../plates';

type V3 = [number, number, number];
export interface CarModel {
  root: THREE.Group; body: THREE.Object3D; wheels: THREE.Object3D[]; steeringWheel: THREE.Object3D; interior: THREE.Object3D;
  mirrors: { left: THREE.Mesh; right: THREE.Mesh; centre: THREE.Mesh };
  lights: { head: THREE.Mesh[]; tail: THREE.Mesh[]; brake: THREE.Mesh[]; left: THREE.Mesh[]; right: THREE.Mesh[]; reverse: THREE.Mesh[] };
  wipers: THREE.Object3D[]; eye: THREE.Vector3; bonnetCam: THREE.Vector3; bumperCam: THREE.Vector3;
  dims: { length: number; width: number; height: number; wheelbase: number; track: number; wheelRadius: number };
}

const LAMPS = { head: [0xffffff, 0.9], tail: [0xff1408, 0.25], brake: [0xff1006, 0.05], left: [0xff8a10, 0.05], right: [0xff8a10, 0.05], reverse: [0xffffff, 0.05] } as const;

/** Give a car tree (built here or read from a GLB) its materials and hand out the parts the game drives. */
export function assemble(root: THREE.Group, colour: string): CarModel {
  const u = root.userData as { plate: string; fast: boolean; eye: V3; bonnetCam: V3; bumperCam: V3; dims: CarModel['dims'] }, get = <T extends THREE.Object3D = THREE.Object3D>(n: string) => { const o = root.getObjectByName(n); if (!o) throw new Error(`car node missing: ${n}`); return o as T; };
  const tm = trimMaterial(), inside = trimMaterial(true), paint = get<THREE.Mesh>('paint'), glass = get<THREE.Mesh>('glass'), interior = get('interior');
  paint.material = paintMaterial(colour); paint.castShadow = true; (paint.material as THREE.Material).shadowSide = THREE.DoubleSide; /* the shell is open below, light must not pass between bumper and floor */ glass.material = glassMaterial(); glass.renderOrder = 5;
  for (const n of ['trim', 'cabin', 'steeringWheel', 'wiperBlade0', 'wiperBlade1', 'wheelFL', 'wheelFR', 'wheelRL', 'wheelRR']) { const m = get<THREE.Mesh>(n); m.material = n === 'cabin' || n === 'steeringWheel' ? inside : tm; m.castShadow = n === 'trim' || n.startsWith('wheel'); }
  const lights = Object.fromEntries(Object.entries(LAMPS).map(([k, [c, off]]) => { const m = get<THREE.Mesh>(k); m.material = lampMaterial(c, off); return [k, [m]]; })) as unknown as CarModel['lights'];
  { const p = plateMaps(u.plate); get<THREE.Mesh>('plates').material = new THREE.MeshPhysicalMaterial({ map: p?.map ?? null, bumpMap: p?.bump ?? null, bumpScale: 1.6, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.2 }); }
  const s = screenTexture(u.fast ? 320 : 240); get<THREE.Mesh>('screens').material = screenMaterial(s?.texture ?? null, s?.centre ?? null); interior.userData.screens = s;
  const mirrors = { left: get<THREE.Mesh>('mirrorLeft'), right: get<THREE.Mesh>('mirrorRight'), centre: get<THREE.Mesh>('mirrorCentre') }; for (const m of Object.values(mirrors)) m.material = new THREE.MeshStandardMaterial({ color: 0xcfd6db, metalness: 1, roughness: 0.03 });
  const wheels = ['wheelFL', 'wheelFR', 'wheelRL', 'wheelRR'].map(n => { const w = get(n); w.rotation.order = 'YXZ'; return w; }), vec = (v: V3) => new THREE.Vector3(...v);
  return { root, body: get('body'), wheels, steeringWheel: get('steering'), interior, mirrors, lights, wipers: [get('wiper0'), get('wiper1')], eye: vec(u.eye), bonnetCam: vec(u.bonnetCam), bumperCam: vec(u.bumperCam), dims: u.dims };
}
