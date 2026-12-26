import * as THREE from 'three';
import { loadCar } from './models/load';
import type { CarModel } from './models/assemble';
import type { Scene3 } from './scene';

/** The see-through car of your best drive. It has no shadow, no lamps and no contact with anything. */
export class GhostCar {
  private holder = new THREE.Group(); private m: CarModel | null = null; private want = ''; private spin = 0;
  // The first pass writes only the depth, so inner parts of the car do not shine through the body.
  private depth = new THREE.MeshBasicMaterial({ colorWrite: false }); private skin = new THREE.MeshStandardMaterial({ transparent: true, opacity: .4, roughness: .45, metalness: 0, emissive: 0xffffff, emissiveIntensity: .12, depthWrite: false, depthFunc: THREE.LessEqualDepth });
  constructor(private s: Scene3) { this.holder.visible = false; this.holder.rotation.order = 'YZX'; s.scene.add(this.holder); }
  async load(id: string, colour: string) {
    const k = id + colour; this.skin.color.set(colour).lerp(new THREE.Color(0xdff3f0), .45); this.skin.emissive.copy(this.skin.color); if (this.want === k) return; this.want = k; const m = await loadCar(id, colour); if (this.want !== k) return;
    this.empty(); m.interior.visible = false; const l: THREE.Mesh[] = []; m.root.traverse(o => { const q = o as THREE.Mesh; if (q.isMesh) l.push(q); });
    for (const q of l) { const old = q.material as THREE.Material; old?.dispose?.(); q.castShadow = q.receiveShadow = false; q.material = this.depth; q.renderOrder = 6; const s = new THREE.Mesh(q.geometry, this.skin); s.renderOrder = 7; q.add(s); } this.m = m; this.holder.add(m.root);
  }
  /** strength 0 = gone. Below that the car would stand in your way at a red light, so the game lets it fade. */
  pose(p: { x: number; y: number; z: number; h: number } | null, strength: number, v: number, dt: number) {
    const on = !!p && !!this.m && strength > .02; this.holder.visible = on; if (!on) return; this.s.p(p.x, p.y, p.z, this.holder.position); this.holder.rotation.set(0, p.h, 0); this.skin.opacity = .4 * Math.min(1, strength); this.spin -= v * dt / this.m!.dims.wheelRadius; for (const w of this.m!.wheels) w.rotation.z = this.spin;
  }
  hide() { this.holder.visible = false; }
  private empty() { if (this.m) this.holder.remove(this.m.root); this.m = null; }
}
