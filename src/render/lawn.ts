import * as THREE from 'three';
import { LAWN } from '../core/parked';
import type { Scene3 } from './scene';

/** Metres round the camera with real blades. Further out the ground picture shows the turf alone. */
const REACH: Partial<Record<Scene3['tier']['name'], [reach: number, tufts: number]>> = { medium: [16, 7000], high: [30, 22000], ultra: [42, 48000] };
/** Metres between tufts, metres of travel before it looks again, spare metres for the time the work takes, milliseconds per frame. */
const GAP = .15, DENSE = 6.5, STEP = 5, LEAD = 9, BUDGET = 1;
/** Every place has a tuft up to DENSE metres. Beyond that ever fewer stay, and the shader makes their blades wider, so the lawn looks as thick as before. */
const cutAt = (h: number, far: number) => Math.min(far, DENSE * Math.max(.02, h) ** -.62);
/** The same spot always gives the same number. */
const hash = (i: number, j: number) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };

/** Grass as geometry on the lawns and medians near the camera. One draw call. */
export class Lawn {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.Material> | null = null; private px = 1e9; private py = 0; private dirty = true; private reach = 0; private cap = 0;
  private root!: THREE.InstancedBufferAttribute; private tuft!: THREE.InstancedBufferAttribute; private nextRoot!: Float32Array; private nextTuft!: Float32Array; private job: Generator<void, number, void> | null = null; private ox = 0; private oy = 0; private jump = true; private last = 0;
  private news: ReturnType<Scene3['world']['parked']['watch']> = () => false;
  constructor(private s: Scene3) {
    const q = REACH[s.tier.name]; if (!q) return; [this.reach, this.cap] = q; const m = this.mesh = new THREE.Mesh(tuft(), s.mats.grass); this.nextRoot = new Float32Array(this.cap * 4); this.nextTuft = new Float32Array(this.cap * 2);
    this.root = new THREE.InstancedBufferAttribute(this.nextRoot.slice(), 4).setUsage(THREE.DynamicDrawUsage); this.tuft = new THREE.InstancedBufferAttribute(this.nextTuft.slice(), 2).setUsage(THREE.DynamicDrawUsage); m.geometry.setAttribute('aRoot', this.root); m.geometry.setAttribute('aTuft', this.tuft); this.ox = s.ox; this.oy = s.oy; m.geometry.instanceCount = 0;
    m.frustumCulled = false; m.receiveShadow = true; m.name = 'lawn'; s.scene.add(m); this.news = s.world.parked.watch();
  }
  get count() { return this.mesh?.geometry.instanceCount ?? 0; }

  /** Looks again when the camera moved. The work is spread over frames: about a millisecond each at 60 frames per second, into a second buffer that replaces the first one when it is full. */
  update() {
    if (!this.mesh) return; const s = this.s, c = s.camera.position, x = c.x + s.ox, y = s.oy - c.z; (s.mats.grass.userData.uniforms.uEye.value as THREE.Vector3).copy(c);
    // The render origin moved: the roots move with it.
    if (this.ox !== s.ox || this.oy !== s.oy) { const dx = this.ox - s.ox, dz = s.oy - this.oy; for (const l of [this.root.array as Float32Array, this.nextRoot]) for (let i = 0; i < l.length; i += 4) { l[i] += dx; l[i + 2] += dz; } this.root.needsUpdate = true; this.ox = s.ox; this.oy = s.oy; }
    const gone = Math.hypot(x - this.px, y - this.py); if (gone > this.reach) { this.jump = true; this.job = null; }
    if (!this.job) { if (!this.news(x, y, this.reach + LEAD) && !this.dirty && gone < STEP) { this.last = performance.now(); return; } this.dirty = false; this.px = x; this.py = y; this.job = this.fill(x, y); }
    // A twelfth of the last frame, so a slow device needs fewer frames. After a jump there is nothing to show, so it fills at once.
    const t = performance.now(), limit = this.jump ? 50 : Math.min(8, Math.max(BUDGET, (t - this.last) / 12)); this.last = t; let r; do r = this.job.next(); while (!r.done && performance.now() - t < limit); if (!r.done) return; this.jump = false;
    this.job = null; const n = r.value, g = this.mesh.geometry; (this.root.array as Float32Array).set(this.nextRoot.subarray(0, n * 4)); (this.tuft.array as Float32Array).set(this.nextTuft.subarray(0, n * 2)); g.instanceCount = n; this.mesh.visible = n > 0; this.root.needsUpdate = this.tuft.needsUpdate = true;
  }

  /** One ring of places per step, from the camera outwards, so a full buffer loses the far tufts and not the near ones. */
  private *fill(x: number, y: number): Generator<void, number, void> {
    const s = this.s, w = s.world, R = this.reach, far = R + LEAD, a = this.nextRoot, b = this.nextTuft; let n = 0;
    // A median beside a ramp rises with it, as in mesh.ts. One answer per two metres is enough.
    const seen = new Map<number, number>(), ramp = (X: number, Y: number) => { const k = Math.floor(X / 2) * 1e6 + Math.floor(Y / 2); let o = seen.get(k); if (o === undefined) { o = 0; let best = 12; for (const e of w.edgesNear(X, Y)) if (e.o.some(v => Math.abs(v) > .02)) { const q = w.project(e, X, Y), r = Math.max(0, Math.abs(q.lat) - e.hw) + q.over; if (r < best && Math.abs(q.o) < 1.6) { best = r; o = q.o; } } o *= 1 - best / 12; seen.set(k, o); } return o; };
    const i0 = Math.round(x / GAP), j0 = Math.round(y / GAP), N = Math.ceil(far / GAP), put = (i: number, j: number) => {
      const h = hash(i, j), d = Math.hypot(i - i0, j - j0) * GAP, cut = cutAt(h, R); if (d > cut + LEAD || n >= this.cap) return; const k = hash(j, i + 7), q = hash(i + 31, j + 17), X = (i + k - .5) * GAP, Y = (j + q - .5) * GAP, tx = Math.floor(X / 1000), ty = Math.floor(Y / 1000), t = w.tiles.get(`${tx}_${ty}`), kind = t?.street?.lawn[Math.floor(Y - ty * 1000) * LAWN + Math.floor(X - tx * 1000)]; if (!kind) return; /* on bare soil a dry weed here and there, more of them in patches */ if (kind === 3 && hash(i + 977, j - 353) > .0028 * patch(X, Y)) return;
      a[n * 4] = X - s.ox; a[n * 4 + 1] = w.terrain(X, Y) + (kind === 2 ? .17 + ramp(X, Y) : -.12); a[n * 4 + 2] = s.oy - Y; a[n * 4 + 3] = q * 6.283; b[n * 2] = Math.min(.999, k) + kind - 1; b[n * 2 + 1] = cut; n++;
    };
    put(i0, j0); for (let r = 1; r <= N && n < this.cap; r++) { for (let u = -r; u < r; u++) { put(i0 + u, j0 - r); put(i0 + r, j0 + u); put(i0 - u, j0 + r); put(i0 - r, j0 - u); } yield; }
    return n;
  }
}

/** 0 to 4: how many weeds stand around a point, in patches of some 9 m. */
const patch = (x: number, y: number) => { const a = x / 9, b = y / 9, i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, n = (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; return Math.max(0, n - .38) * 9; };
/** Fourteen bent blades of five points, 6 to 13 cm high, inside a circle of 15 cm. aSide is half the width of the blade at that point. */
function tuft() {
  const pos: number[] = [], nor: number[] = [], up: number[] = [], side: number[] = [], face: number[] = [], ix: number[] = []; for (let i = 0; i < 14; i++) {
    const a = i * 2.4, r = .15 * Math.sqrt((i + .5) / 14), x = Math.cos(a) * r, z = Math.sin(a) * r, f = a * 1.7, w = .0026 + .001 * (i % 3), h = .055 + .075 * ((i * 5 % 14) / 13) ** 1.6, l = h * (.25 + .5 * ((i * 9 % 14) / 13)), b = i * 5;
    for (const [t, k] of [[0, 1], [0, -1], [.5, 1], [.5, -1], [1, 0]]) { const q = l * t * t; pos.push(x - Math.sin(f) * q, h * t * (1 - .18 * t), z + Math.cos(f) * q); side.push(Math.cos(f) * w * k * (1 - .25 * t), Math.sin(f) * w * k * (1 - .25 * t)); nor.push(0, 1, 0); face.push(Math.sin(f), -Math.cos(f)); up.push(t); } ix.push(b, b + 1, b + 2, b + 2, b + 1, b + 3, b + 2, b + 3, b + 4);
  }
  const g = new THREE.InstancedBufferGeometry(), set = (n: string, v: number[], k: number) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(v), k)); set('position', pos, 3); set('normal', nor, 3); set('aUp', up, 1); set('aSide', side, 2); set('aFace', face, 2); g.setIndex(ix); return g;
}
