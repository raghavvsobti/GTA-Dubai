/** The thing a caper gave you, on the roof of your car. */
import * as THREE from 'three';
import { KIT, FLOORS } from './caperKit';
import type { CarRig } from './rig';

const M = (x: number, y: number, z: number, s: number, h = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, h, 0)), new THREE.Vector3(s, s, s));
/** Parts of each toy: shape of the kit, height, size. */
function parts(id: string): [string, THREE.Matrix4][] {
  if (id === 'cake') { let y = 0; return [...FLOORS.map(([, h], i) => { const m = M(0, y * .62, 0, .62); y += h; return [`floor${i}`, m] as [string, THREE.Matrix4]; }), ['topper', M(0, y * .62, 0, .62, Math.PI / 2)]]; }
  return id === 'falcon' ? [['perched', M(0, 0, 0, 1.25)]] : KIT[`toy_${id}`] ? [[`toy_${id}`, M(0, 0, 0, 1)]] : [];
}
export class RoofToy {
  private on = ''; private group: THREE.Group | null = null; private mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .65, side: THREE.DoubleSide });
  update(rig: CarRig, id: string | undefined) {
    const k = id && rig.model && !rig.model.bike ? `${id}|${rig.model.dims.height}` : ''; if (k === this.on) return; this.on = k; if (this.group) { this.group.removeFromParent(); this.group.traverse(o => (o as THREE.Mesh).geometry?.dispose()); this.group = null; } if (!k) return;
    const g = this.group = new THREE.Group(); for (const [name, m] of parts(id!)) { const o = new THREE.Mesh(KIT[name]().geo(), this.mat); o.applyMatrix4(m); o.castShadow = true; g.add(o); } g.position.set(-.15, rig.model!.dims.height - .015, 0); rig.holder.add(g);
  }
}
