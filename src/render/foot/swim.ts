/** How the player swims: upright and treading when there is no wish to go, flat with long arms when there is. Only numbers of the moment on top of the standing pose. */
import * as THREE from 'three';
import type { Figure } from '../cast';
const Q = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
export interface Swimmer { x: number; y: number; h: number; v: number; level?: number }
export class SwimPose {
  /** 0 = upright, 1 = flat */ private flat = 0; /** part of a double stroke */ private phase = 0; private t = 0;
  reset() { this.flat = this.phase = 0; }
  /** After the clips have set the bones. down is called when a hand comes into the water. */
  pose(f: Figure, bone: Record<string, THREE.Object3D>, m: Swimmer, dt: number, place: (x: number, y: number, z: number, o: THREE.Vector3) => void, down: ((left: boolean, v: number) => void) | null) {
    const go = Math.min(1, m.v / .7), fast = Math.max(0, Math.min(1, (m.v - .95) / .6)), tall = f.p.tall ?? 1; this.t += dt; this.flat += (go - this.flat) * (1 - Math.exp(-dt * 2.2)); const k = this.flat, was = this.phase; this.phase = (this.phase + dt * (.42 + .32 * fast) * Math.max(.0, go)) % 1; if (go > .3 && down) { if (was < .55 && this.phase >= .55) down(true, m.v); if (was > this.phase || was < .05 && this.phase >= .05) down(false, m.v); }
    const turn = (n: string, axis: THREE.Vector3, a: number) => { const o = bone[n]; if (o) o.quaternion.premultiply(Q.setFromAxisAngle(axis, a)); }, lean = .16 + 1.2 * k, bob = Math.sin(this.t * 1.9) * .035 * (1 - k * .6), roll = Math.sin(this.phase * 6.283) * .28 * k;
    /* the shoulders stay at the surface */ const up = 1.42 * tall * Math.cos(lean), back = 1.0 * tall * Math.sin(lean), level = m.level ?? 0; place(m.x - Math.cos(m.h) * back, m.y - Math.sin(m.h) * back, level - .04 - up + bob + .1 * k, f.root.position); f.root.rotation.set(0, m.h + Math.PI / 2, 0); f.root.rotateX(lean); f.root.rotateY(roll);
    /* the face stays out of the water */ turn('neck', X, -.42 * k); turn('head', X, -.45 * k); turn('chest', X, -.1 * k);
    for (const [s, i, o] of [['L', 1, 0], ['R', -1, .5]] as const) {
      const u = (this.phase + o) % 1, tread = Math.sin(this.t * 2.6 + (i > 0 ? 0 : .6)); /* flat: once round, out of the water behind and in again ahead. Upright: small circles beside the body */
      turn('arm' + s, X, k * (u * 6.283) + (1 - k) * (-.55 + tread * .22)); turn('arm' + s, Z, i * ((1 - k) * (.75 + tread * .16) + k * .16)); turn('fore' + s, X, -(1 - k) * .55 - k * .35 * Math.max(0, Math.sin(u * 6.283)));
      const kick = Math.sin(this.t * (6 + 5 * fast) + (i > 0 ? 0 : Math.PI)), slow = Math.sin(this.t * 2.9 + (i > 0 ? 0 : Math.PI)); turn('leg' + s, X, k * kick * .2 + (1 - k) * (-.35 + slow * .35)); turn('shin' + s, X, k * (.12 + .12 * kick) + (1 - k) * (.6 - slow * .35)); turn('foot' + s, X, k * .7);
    }
  }
}
