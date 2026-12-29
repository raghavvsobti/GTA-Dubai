/** Sparks, splinters of glass, dust and leaves at the place of a crash, and the mark that shows where the car is caught. One set of points and one ring. */
import * as THREE from 'three';
import type { Stuff } from '../game/crashSound';
import type { Scene3 } from './scene';

const MAX = 220;
const LOOK: Record<Stuff, { colour: [number, number, number][]; speed: number; up: number; fall: number; life: number }> = {
  metal: { colour: [[1, .82, .35], [1, .55, .15], [1, .95, .7]], speed: 4.5, up: 2.4, fall: 9, life: .55 },
  stone: { colour: [[.62, .55, .45], [.72, .66, .56], [.5, .45, .38]], speed: 1.8, up: 1.4, fall: 2.5, life: 1.1 },
  glass: { colour: [[.75, .9, 1], [1, 1, 1], [.55, .75, .85]], speed: 3.2, up: 2.8, fall: 9, life: .9 },
  bush: { colour: [[.22, .38, .14], [.35, .5, .2], [.75, .25, .5]], speed: 2.2, up: 2.6, fall: 4, life: 1.3 },
  water: { colour: [[.86, .94, .96], [.7, .85, .88], [1, 1, 1]], speed: 2.1, up: 3.4, fall: 9, life: .9 },
};
/** pieces are round, not little squares */
function round() { const n = 16, d = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { const r = Math.hypot(i % n - 7.5, Math.floor(i / n) - 7.5) / 8; d.fill(r < 1 ? 255 * Math.min(1, (1 - r) * 2.4) : 0, i * 4, i * 4 + 4); } const t = new THREE.DataTexture(d, n, n); t.needsUpdate = true; return t; }
export class Debris {
  private pos = new Float32Array(MAX * 3); private col = new Float32Array(MAX * 3); private vel = new Float32Array(MAX * 3); private life = new Float32Array(MAX); private fall = new Float32Array(MAX); private floor = new Float32Array(MAX); private next = 0; private live = false;
  private points: THREE.Points; private ring: THREE.Mesh; private at: { x: number; y: number; z: number } | null = null; private t = 0;
  constructor(private s: Scene3) {
    const g = new THREE.BufferGeometry(); this.pos.fill(-1e4); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ size: .1, alphaMap: round(), alphaTest: .4, vertexColors: true, sizeAttenuation: true })); this.points.frustumCulled = false; this.points.visible = false; this.points.name = 'debris';
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(.42, .065, 8, 28), new THREE.MeshBasicMaterial({ color: 0xffb020, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); this.ring.renderOrder = 20; this.ring.visible = false; this.ring.name = 'stuck-mark';
    s.scene.add(this.points, this.ring); s.onRebase.push((dx, dy) => { for (let i = 0; i < MAX; i++) { this.pos[i * 3] -= dx; this.pos[i * 3 + 2] += dy; this.floor[i] += 0; } });
  }
  /** n pieces at a place of the map, z is the ground there. */
  burst(what: Stuff, x: number, y: number, z: number, n: number) {
    const L = LOOK[what], p = this.s.p(x, y, z, new THREE.Vector3());
    for (let k = 0; k < n; k++) {
      const i = this.next = (this.next + 1) % MAX, a = Math.random() * 6.283, v = L.speed * (.3 + Math.random()), c = L.colour[k % L.colour.length];
      this.pos.set([p.x, p.y + .25 + Math.random() * .6, p.z], i * 3); this.vel.set([Math.cos(a) * v, L.up * Math.random(), Math.sin(a) * v], i * 3); this.col.set(c, i * 3); this.life[i] = L.life * (.5 + Math.random()); this.fall[i] = L.fall; this.floor[i] = p.y;
    }
    this.live = true; this.points.visible = true; this.points.geometry.attributes.color.needsUpdate = true;
  }
  /** The ring round the place where the car is caught, seen through everything. null takes it away. */
  mark(at: { x: number; y: number; z: number } | null) { this.at = at; this.ring.visible = !!at; }
  update(dt: number) {
    if (this.at) { this.t += dt; this.s.p(this.at.x, this.at.y, this.at.z + .55, this.ring.position); this.ring.quaternion.copy(this.s.camera.quaternion); this.ring.scale.setScalar(1 + .22 * Math.sin(this.t * 6)); }
    if (!this.live) return; let any = false;
    for (let i = 0; i < MAX; i++) { if (this.life[i] <= 0) continue; const j = i * 3; if ((this.life[i] -= dt) <= 0) { this.pos[j + 1] = -1e4; continue; } any = true; this.vel[j + 1] -= this.fall[i] * dt; for (let k = 0; k < 3; k++) this.pos[j + k] += this.vel[j + k] * dt; if (this.pos[j + 1] < this.floor[i]) { this.pos[j + 1] = this.floor[i]; this.vel[j] *= .5; this.vel[j + 2] *= .5; this.vel[j + 1] = 0; } }
    this.points.geometry.attributes.position.needsUpdate = true; this.live = any; this.points.visible = any;
  }
}
