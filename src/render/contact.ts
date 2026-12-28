import { sent } from './send';
import * as THREE from 'three';
import { Item } from '../core/parked';
import type { Scene3 } from './scene';
import { Under } from './under';

/** Metres round the camera, and how many plants at most. */
const REACH: Partial<Record<Scene3['tier']['name'], [number, number]>> = { medium: [36, 90], high: [55, 180], ultra: [65, 260] };
/** Radius of the dark earth at the foot of a plant, for a plant of the usual size. */
export const FOOT: Record<number, number> = { [Item.DATE_PALM]: .62, [Item.WASHINGTONIA]: .55, [Item.GHAF]: .55, [Item.NEEM]: .5, [Item.BOUGAINVILLEA]: .7, [Item.SHRUB]: .55, [Item.SCRUB]: .5 };
const P = new THREE.Vector3(), STEP = 4;

/** The sky does not reach the ground at the foot of a trunk. Without that dark ring a tree looks as if it were put on the lawn. One draw call. */
export class Contact {
  private u: Under | null = null; private r = 0; private px = 1e9; private py = 0; private dirty = true;
  private news: ReturnType<Scene3['world']['parked']['watch']> = () => false;
  constructor(private s: Scene3) { const q = REACH[s.tier.name]; if (!q) return; this.r = q[0]; this.u = new Under(q[1]); this.u.mesh.count = 0; this.u.mesh.name = 'contact'; s.scene.add(this.u.mesh); const d = () => { this.dirty = true; }; s.onRebase.push(d); this.news = s.world.parked.watch(); }
  update() {
    const u = this.u; if (!u) return; const s = this.s, c = s.camera.position, x = c.x + s.ox, y = s.oy - c.z; if (!this.news(x, y, this.r) && !this.dirty && Math.hypot(x - this.px, y - this.py) < STEP) return; this.dirty = false; this.px = x; this.py = y; let n = 0;
    s.world.parked.each('items', x, y, this.r, (t, d, o) => { const f = FOOT[d[o + 5]]; if (!f || n >= u.cap) return; const X = t.ox + d[o], Y = t.oy + d[o + 1]; if (Math.hypot(X - x, Y - y) > this.r) return; s.p(X, Y, d[o + 2], P); u.feet(n++, P, f * Math.min(1.4, d[o + 4])); });
    u.mesh.count = n; u.mesh.visible = n > 0; sent(u.mesh.instanceMatrix, n); sent(u.mesh.geometry.attributes.aSize as THREE.BufferAttribute, n);
  }
}
