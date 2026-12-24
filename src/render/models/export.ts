/** Used only by art/export.mjs: flattens a model tree into plain arrays for the Blender finishing step. */
import * as THREE from 'three';
import { exporting } from './geo';
import { buildCar, CAR_IDS } from './vehicles';
import { pedestrianGeometry, trafficGeometry, TRAFFIC_KINDS, type PedVariant } from './traffic';

export interface MeshDump { attrs: Record<string, { size: number; data: Float32Array }>; index: Uint32Array }
export interface NodeDump { name: string; parent: number; matrix: number[]; extras?: object; mesh?: MeshDump; /** Collapse to about this many triangles before finishing; seams between parts stay closed. */ target?: number; /** Largest error of that collapse, relative to the size of the mesh. */ maxError?: number }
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
    if (over > 0) for (const [name, share, maxError] of [['trim', 0.55, 0.0006], ['paint', 0.45, 0.0014]] as const) { const n = nodes.find(q => q.name === name)!; n.target = Math.round(size(n) - over * share); n.maxError = maxError; }
    return { id, kind: 'car', nodes };
  } finally { exporting.on = false; }
}
/** A library file: one flat mesh node per entry, named by its key. */
export function dumpSet(id: string, build: () => Record<string, THREE.BufferGeometry>, o: { aoDistance?: number; ground?: boolean; target?: (name: string) => number | undefined } = {}): AssetDump {
  const { target, ...rest } = o; exporting.on = true; try { return { id, kind: 'set', ...rest, nodes: [{ name: id, parent: -1, matrix: new THREE.Matrix4().toArray() }, ...Object.entries(build()).map(([name, g]) => ({ name, parent: 0, matrix: new THREE.Matrix4().toArray(), mesh: dumpGeometry(g), target: target?.(name) }))] }; } finally { exporting.on = false; }
}
export const SETS: Record<string, () => AssetDump> = Object.fromEntries(CAR_IDS.map(id => [id, () => dumpCar(id)]));
SETS.traffic = () => dumpSet('traffic', () => { const o: Record<string, THREE.BufferGeometry> = {}; for (const k of TRAFFIC_KINDS) { const m = trafficGeometry(k); o[k + '_near'] = m.near; o[k + '_mid'] = m.mid; o[k + '_far'] = m.far; } return o; }, { aoDistance: 1.2, target: k => /^(sedan|suv|hatch|pickup|van|taxi|police|ambulance)_near/.test(k) ? 4000 : /^(sedan|suv|hatch|pickup|van|taxi|police|ambulance)_mid/.test(k) ? 1500 : /(motorcycle|delivery|cyclist)_mid/.test(k) ? 900 : undefined });
SETS.people = () => dumpSet('people', () => Object.fromEntries([0, 1, 2, 3].map(v => ['ped' + v, pedestrianGeometry(v as PedVariant)])), { aoDistance: 0.5 });
