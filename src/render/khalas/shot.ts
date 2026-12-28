/** The camera of an end: it goes up slowly round the person or the car. Without motion it stays where it was. */
import * as THREE from 'three';
import { SHOT, T } from '../../game/khalas/ending';
import type { Cause } from '../../game/khalas/causes';
import type { World } from '../../core/world';
import type { Scene3 } from '../scene';
export class Shot {
  private eye = new THREE.Vector3(); private aim = new THREE.Vector3(); private at = { x: 0, y: 0, z: 0 }; private yaw = 0; private far = 5; private high = 2; private on = false; private o = new THREE.Vector3(); private fov = 55;
  /** x, y, z = who or what it is about; h = its heading; inside = the camera sits in the car, so it starts behind it */
  begin(s: Scene3, x: number, y: number, z: number, h: number, inside: boolean) { const c = s.camera; s.p(x, y, z, this.o); const dx = c.position.x - this.o.x, dy = this.o.z - c.position.z; this.at = { x, y, z }; const d = Math.hypot(dx, dy), near = inside || d < 1.2 || d > 25; this.yaw = near ? h + Math.PI : Math.atan2(dy, dx); this.far = near ? 5.5 : d; this.high = near ? 1.9 : Math.max(.6, c.position.y - this.o.y); this.fov = near ? 58 : c.fov; this.on = true; }
  end() { this.on = false; }
  step(s: Scene3, w: World, cause: Cause, t: number, still: boolean, x: number, y: number, z: number) {
    if (!this.on) return; const q = SHOT[cause], k = still ? 0 : THREE.MathUtils.smootherstep(t, 0, T.stamp + 1.4), a = this.yaw + q.turn * k, g = this.at; g.x = x; g.y = y; g.z += (z - g.z) * .2; let d = this.far + (q.back + q.from - this.far) * k, up = this.high + (q.up - this.high) * k;
    /* a wall behind the camera: closer, not through it */ for (let i = 0; i < 8; i++) { if (!w.solids.hit(g.x + Math.cos(a) * d, g.y + Math.sin(a) * d, g.z + up, .3)) break; d *= .8; }
    s.p(g.x + Math.cos(a) * d, g.y + Math.sin(a) * d, g.z + up, this.eye); s.p(g.x, g.y, g.z + .75, this.aim); const c = s.camera; if (c.view) c.clearViewOffset(); if (Math.abs(c.fov - this.fov) > .01) { c.fov = this.fov; c.updateProjectionMatrix(); } c.up.set(0, 1, 0); c.position.copy(this.eye); c.lookAt(this.aim);
  }
}
