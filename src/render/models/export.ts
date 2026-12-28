/** Used only by art/export.mjs: flattens a model tree into plain arrays for the Blender finishing step. */
import * as THREE from 'three';
import { exporting } from './geo';
import { buildCar, CAR_IDS } from './vehicles';
import { REAL } from './cars';
import { HEAVY, POLICE } from './heavy';
import { barrier, cone, helicopter } from './patrolKit';
import { CLOSE, closeCar } from './close';
import { carLods } from './lods';
import { pedestrianGeometry, type PedVariant } from './traffic';

export interface MeshDump { attrs: Record<string, { size: number; data: Float32Array }>; index: Uint32Array }
export interface NodeDump { name: string; parent: number; matrix: number[]; extras?: object; mesh?: MeshDump; /** Collapse to about this many triangles before finishing; seams between parts stay closed. */ target?: number; /** Largest error of that collapse, relative to the size of the mesh. */ maxError?: number; /** Weight of the normals in that collapse. */ hold?: number; /** Parts of a joined mesh with budgets of their own: first index, number of indices, triangles, largest error, weight of the normals. */ groups?: Group[] }
export type Group = [from: number, count: number, target: number, maxError: number, hold: number]
export interface AssetDump { id: string; kind: 'car' | 'set'; nodes: NodeDump[]; /** Occlusion ray length in metres, 0.7 by default. */ aoDistance?: number; /** Ground plane under the model while baking, on by default. */ ground?: boolean }

export function dumpTree(root: THREE.Object3D): NodeDump[] {
  const out: NodeDump[] = [];
  const walk = (o: THREE.Object3D, parent: number) => {
    o.updateMatrix(); const id = out.length, n: NodeDump = { name: o.name, parent, matrix: o.matrix.toArray() }; if (!n.name) throw new Error('unnamed node under ' + (out[parent]?.name ?? 'root'));
    if (parent < 0 && Object.keys(o.userData).length) n.extras = o.userData;
    const g = (o as THREE.Mesh).geometry; if (g) n.mesh = dumpGeometry(g);
    out.push(n); for (const c of o.children) walk(c, id);
  };
  walk(root, -1); return out;
}
export function dumpGeometry(g: THREE.BufferGeometry): MeshDump {
  const attrs: MeshDump['attrs'] = {}; for (const [k, a] of Object.entries(g.attributes)) attrs[k] = { size: a.itemSize, data: Float32Array.from(a.array) };
  return { attrs, index: Uint32Array.from(g.index ? g.index.array : Array.from({ length: g.attributes.position.count }, (_, i) => i)) };
}
/** Triangles a finished car may have; bevels and seat subdivision in Blender add about 14k to what is exported here. */
const CAR_BUDGET = 118_000, BLENDER_EXTRA = 14_000;
export function dumpCar(id: string): AssetDump {
  exporting.on = true; try {
    const nodes = dumpTree(buildCar(id, '#ffffff').root), size = (n: NodeDump) => (n.mesh ? n.mesh.index.length / 3 : 0), over = nodes.reduce((s, n) => s + size(n), 0) - (CAR_BUDGET - BLENDER_EXTRA);
    // the caps on the error keep small loose parts such as door mirrors from being collapsed away
    // the skin and its words stay as built: only trim, wheels and cabin give (the last two in bake.mjs)
    if (over > 0 && nodes.some(n => n.name === 'paint' && size(n) > 15_000)) { const n = nodes.find(q => q.name === 'trim')!; n.target = Math.round(size(n) - Math.min(over, size(n) * 0.5)); n.maxError = 0.0006; n.hold = 0.5; }
    return { id, kind: 'car', nodes };
  } finally { exporting.on = false; }
}
/** A library file: one flat mesh node per entry, named by its key. */
export function dumpSet(id: string, build: () => Record<string, THREE.BufferGeometry>, o: { aoDistance?: number; ground?: boolean; target?: (name: string) => number | undefined } = {}): AssetDump {
  const { target, ...rest } = o; exporting.on = true; try { return { id, kind: 'set', ...rest, nodes: [{ name: id, parent: -1, matrix: new THREE.Matrix4().toArray() }, ...Object.entries(build()).map(([name, g]) => ({ name, parent: 0, matrix: new THREE.Matrix4().toArray(), mesh: dumpGeometry(g), target: target?.(name), groups: g.userData.groups as Group[] | undefined }))] }; } finally { exporting.on = false; }
}
export const SETS: Record<string, () => AssetDump> = Object.fromEntries([...CAR_IDS, 'taxi_camry', 'school_car'].map(id => [id, () => dumpCar(id)]));
/** Traffic and parked cars. Triangles: near up to 11000 with the cabin, mid 1500, far about 220. */
SETS.traffic_cars = () => dumpSet('traffic_cars', () => { const o: Record<string, THREE.BufferGeometry> = {}; for (const [id, def] of Object.entries({ ...REAL, ...HEAVY })) for (const [l, g] of Object.entries(carLods(def()))) o[`${id}_${l}`] = g; return o; }, { aoDistance: 1.2, target: k => k.endsWith('_near') ? 11_000 : k.endsWith('_mid') ? 1500 : undefined });
/** The same cars for the last metres before the eye, high quality only. */
SETS.traffic_close = () => dumpSet('traffic_close', () => { const o: Record<string, THREE.BufferGeometry> = {}; for (const id of CLOSE()) for (const [l, g] of Object.entries(closeCar(id))) o[`${id}_${l}`] = g; return o; }, { aoDistance: 0.9, });
/** The fast patrol car in files of its own, the full body for high quality only. */
SETS.police = () => dumpSet('police', () => { const o: Record<string, THREE.BufferGeometry> = {}; for (const [id, def] of Object.entries(POLICE)) for (const [l, g] of Object.entries(carLods(def()))) o[`${id}_${l}`] = g; return o; }, { aoDistance: 1.2, target: k => k.endsWith('_near') ? 11_000 : k.endsWith('_mid') ? 1500 : undefined });
SETS.police_close = () => dumpSet('police_close', () => { const o: Record<string, THREE.BufferGeometry> = {}; for (const id of Object.keys(POLICE)) for (const [l, g] of Object.entries(closeCar(id))) o[`${id}_${l}`] = g; return o; }, { aoDistance: .9 });
/** Helicopter, barrier and cone of the police. */
SETS.police_kit = () => dumpSet('police_kit', () => ({ heli: helicopter(), barrier: barrier(), cone: cone() }), { aoDistance: 1.4, ground: false });
SETS.people = () => dumpSet('people', () => Object.fromEntries([0, 1, 2, 3].map(v => ['ped' + v, pedestrianGeometry(v as PedVariant)])), { aoDistance: 0.5 });
