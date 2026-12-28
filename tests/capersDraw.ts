/** Counts what the drawing of a caper costs, without a graphics card. */
import * as THREE from 'three';
import { CaperView } from '../src/render/capers';
import type { Bench } from './capersBench';

const pen: unknown = new Proxy({}, { get: (_, k) => k === 'measureText' ? () => ({ width: 100 }) : k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}, set: () => true });
/** Draw calls of the things of a caper, the most at one time, by caper. Cars and people are not in it: the city draws all of them together. */
export class Counter {
  readonly most = new Map<string, number>(); /** the shapes that it showed */ readonly built = new Map<string, Set<string>>(); private on: { b: Bench; c: CaperView; root: THREE.Scene } | null = null;
  constructor() { (globalThis as unknown as { document: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) }; }
  see(b: Bench) {
    if (this.on?.b !== b) { this.on?.c.dispose(); const scene = new THREE.Scene(), at = (x: number, y: number, z: number, v: THREE.Vector3) => v.set(x, z, -y); this.on = { b, root: scene, c: new CaperView({ scene, p: at, world: b.d.o.world, tier: { name: 'high' }, camera: new THREE.PerspectiveCamera() } as never, () => 0) }; }
    this.on.c.update(b.r, .5, 1); const set = this.built.get(b.def.id) ?? new Set<string>(); for (const k of this.on.c.built) set.add(k); this.built.set(b.def.id, set); let n = 0; this.on.root.traverseVisible(o => { const m = o as THREE.InstancedMesh; if (m.isMesh && !(m.isInstancedMesh && !m.count) || (o as unknown as THREE.Sprite).isSprite) n++; }); this.most.set(b.def.id, Math.max(this.most.get(b.def.id) ?? 0, n));
  }
}
