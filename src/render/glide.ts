/** The view goes from one camera to the next without a cut: from where it was, along a soft line, to where the new camera is by now. */
import * as THREE from 'three';
export const GLIDE = .85;
export class Glide {
  private t = 9; private p = new THREE.Vector3(); private q = new THREE.Quaternion(); private fov = 50;
  get on() { return this.t < GLIDE; }
  begin(c: THREE.PerspectiveCamera) { this.t = 0; this.p.copy(c.position); this.q.copy(c.quaternion); this.fov = c.fov; }
  stop() { this.t = 9; }
  /** After the new camera has set its picture. A jump of the world ends it. */
  step(c: THREE.PerspectiveCamera, dt: number) { if (!this.on) return; this.t += dt; if (!this.on || this.p.distanceToSquared(c.position) > 900) { this.t = 9; return; } const u = this.t / GLIDE, k = u * u * u * (u * (u * 6 - 15) + 10), f = c.fov; c.position.lerpVectors(this.p, c.position, k); c.quaternion.slerpQuaternions(this.q, c.quaternion, k); c.fov = this.fov + (f - this.fov) * k; c.updateProjectionMatrix(); c.updateMatrixWorld(); c.fov = f; }
}
