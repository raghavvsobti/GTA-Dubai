/** The headlights of somebody who flashes at you: twice both lamps, bright enough to be read at noon. A picture that adds to what is behind it, not a light. */
import * as THREE from 'three';
import type { Scene3 } from './scene';

const CARS = 6, M = new THREE.Matrix4(), P = new THREE.Vector3(), S = new THREE.Vector3(), R = new THREE.Quaternion();
/** ms: two pulses, the last one ends with the time that is set */ export const LONG = 1100; const ON = 330, NEXT = 560;
/** until = Agent.flash, the end of it on the clock of the pictures. */
export const flashes = (until: number | undefined, now: number) => { const left = (until ?? 0) - now; return left > 0 && left <= LONG && (LONG - left) % NEXT < ON; };
/** A white middle, a wide soft ring and two thin arms. */
function star(): THREE.DataTexture {
  const n = 96, d = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { const x = (i % n + .5) / n * 2 - 1, y = (Math.floor(i / n) + .5) / n * 2 - 1, r = Math.hypot(x, y), edge = Math.max(0, 1 - r), arm = Math.exp(-Math.abs(y) * 34) * Math.max(0, 1 - Math.abs(x)) ** 2 + .45 * Math.exp(-Math.abs(x) * 40) * Math.max(0, 1 - Math.abs(y)) ** 3; const v = Math.min(1, Math.exp(-r * r * 70) * 1.5 + .42 * edge ** 2.4 + .7 * arm) * Math.min(1, edge * 6); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 255; d[i * 4 + 3] = v * 255; }
  const t = new THREE.DataTexture(d, n, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
interface Car { x: number; y: number; z: number; h: number; flash?: number; kind: string; len?: number; wid?: number }
export class Glare {
  private o: THREE.InstancedMesh; private was = 1;
  constructor(private s: Scene3) { this.o = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: star(), color: 0xf2f6ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false }), CARS * 2); this.o.name = 'glare'; this.o.frustumCulled = false; this.o.renderOrder = 7; /* one far below the ground, so the first flash finds everything ready */ this.o.count = 1; this.o.setMatrixAt(0, M.makeTranslation(0, -400, 0)); s.scene.add(this.o); }
  update(l: readonly Car[] | undefined, now: number) {
    let n = 0; const e = this.s.camera; if (l) for (const a of l) {
      if (n >= CARS || !flashes(a.flash, now)) continue; const c = Math.cos(a.h), s = Math.sin(a.h), len = a.len ?? 4.6, wid = a.wid ?? 1.85, two = a.kind === 'motorcycle' || a.kind === 'delivery' || a.kind === 'cyclist' ? 0 : wid * .37;
      for (const k of two ? [two, -two] : [0]) { this.s.p(a.x + c * (len / 2 + .06) - s * k, a.y + s * (len / 2 + .06) + c * k, a.z + (len > 6 ? .85 : .7), P); const dx = e.position.x - P.x, dz = e.position.z - P.z, d = Math.hypot(dx, dz) || 1; /* seen from the side a lamp is only a line */ const see = (dx * c - dz * s) / d; if (see < .12) continue; /* nearer to the eye than the body of the car, and never smaller than a sign */ P.x += dx / d * .3; P.z += dz / d * .3; const k2 = (1.3 + d * .045) * Math.min(1, .35 + see); this.o.setMatrixAt(n++, M.compose(P, R.copy(e.quaternion), S.set(k2 * 1.25, k2, 1))); if (n >= CARS * 2) break; }
    }
    if (!n) { if (this.was) { this.was = 0; this.o.count = 1; this.o.setMatrixAt(0, M.makeTranslation(0, -400, 0)); this.o.instanceMatrix.needsUpdate = true; } return; } this.was = n; this.o.count = n; this.o.instanceMatrix.needsUpdate = true;
  }
}
