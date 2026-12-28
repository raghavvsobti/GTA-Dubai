import * as THREE from 'three';
import { loadCar } from './models/load';
import type { CarModel } from './models/assemble';
import type { Scene3 } from './scene';
import { Spray } from './outings/spray';
import { GROUND_DROP, seat } from '../core/ground';

/** A car that somebody else drives ahead of you, off the roads: the guide on the sand. It is a full car with its shadow and its lamps. Where it stands and how solid it is, the game decides. */
export class LeadCar {
  private holder = new THREE.Group(); private m: CarModel | null = null; private wheelY: number[] = []; private want = ''; private spin = 0;
  // The dark under the car: on the low tier nothing casts a shadow, and a car without one floats over the sand.
  private under = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, vertexShader: 'varying vec2 u; void main() { u = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 u; void main() { vec2 q = abs(u); float a = (1. - smoothstep(.62, 1., q.x)) * (1. - smoothstep(.5, 1., q.y)); gl_FragColor = vec4(0., 0., 0., .5 * a); }' }));
  constructor(private s: Scene3) { this.holder.visible = false; this.holder.rotation.order = 'YZX'; this.under.position.y = .07; this.under.renderOrder = 2; this.holder.add(this.under); s.scene.add(this.holder); }
  get ready() { return !!this.m; }
  async load(id: string, colour: string) {
    const k = id + colour; if (this.want === k) return; this.want = k; const m = await loadCar(id, colour); if (this.want !== k) return; if (this.m) this.holder.remove(this.m.root);
    this.m = m; this.wheelY = m.wheels.map(w => w.position.y); this.holder.add(m.root); this.under.scale.set(m.dims.length + 1.3, 1, m.dims.width + 1.3);
  }
  /** It stands on the sand as drawn, see seat(). v = speed in m/s for the wheels. Hidden until the model is there. */
  pose(p: { x: number; y: number; h: number; braking?: boolean } | null, v: number, dt: number, lights = false) {
    const m = this.m, on = !!p && !!m; this.holder.visible = on; if (!on || !m || !p) return; const q = seat(p.x, p.y, p.h, m.wheels.map(w => w.position), (x, y) => this.s.world.terrain(x, y) - GROUND_DROP); this.s.p(p.x, p.y, q.z, this.holder.position); this.holder.rotation.set(q.roll, p.h, q.pitch); m.wheels.forEach((w, i) => { w.position.y = this.wheelY[i] + q.lift[i]; }); this.spin -= v * dt / m.dims.wheelRadius; for (const w of m.wheels) w.rotation.z = this.spin;
    const lamp = (k: keyof CarModel['lights'], i: number) => { for (const q of m.lights[k]) (q.material as THREE.MeshStandardMaterial).emissiveIntensity = i; }; lamp('head', lights ? 5 : .4); lamp('tail', lights ? 2.8 : 0); lamp('brake', p.braking ? 6 : 0); lamp('left', 0); lamp('right', 0); lamp('reverse', 0);
  }
  dispose() { this.want = ''; this.s.scene.remove(this.holder); if (this.m) this.m.root.traverse(o => { const q = (o as THREE.Mesh).material as THREE.Material | undefined; q?.dispose?.(); }); this.m = null; this.under.geometry.dispose(); (this.under.material as THREE.Material).dispose(); }
}

/** The two ruts one car leaves in the sand, as a ribbon that grows behind it. z = height of the sand. */
class Ruts {
  private static N = 900; private at = new Float32Array(Ruts.N * 4 * 3); private a = new THREE.BufferAttribute(this.at, 3); private n = 0; private last: { x: number; y: number } | null = null;
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  constructor(private s: Scene3, private z: (x: number, y: number) => number, private o: { x: number; y: number }) {
    const g = new THREE.BufferGeometry(), N = Ruts.N, uv = new Float32Array(N * 4 * 2), ix: number[] = [];
    for (let i = 0; i < N * 4; i++) uv.set([i % 2, (i >> 2) * 2.5], i * 2);
    for (let i = 0; i < N - 1; i++) for (const k of [0, 2]) { const p = i * 4 + k, q = p + 4; ix.push(p, p + 1, q, p + 1, q + 1, q); }
    g.setAttribute('position', this.a.setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ix); g.setDrawRange(0, 0);
    // The shade in the rut, broken by the blocks of the tread, with soft edges. No light colour: the material is not lit, and it must not glow in the evening.
    const c = document.createElement('canvas'); c.width = 32; c.height = 64; const d = c.getContext('2d')!, im = d.createImageData(32, 64);
    for (let y = 0; y < 64; y++) for (let x = 0; x < 32; x++) { const u = (x + .5) / 32, edge = Math.min(1, Math.min(u, 1 - u) * 4), tread = (y + (Math.abs(u - .5) * 24 | 0)) % 16 < 8 ? 1 : .55, grain = .8 + .2 * ((x * 37 + y * 101) % 17) / 16; im.data.set([58, 30, 14, 150 * edge * tread * grain], (y * 32 + x) * 4); }
    d.putImageData(im, 0, 0); const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.wrapT = THREE.RepeatWrapping; map.anisotropy = 8;
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, side: THREE.DoubleSide })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; s.scene.add(this.mesh);
  }
  /** The car is here with this heading. A new piece is laid every .8 m. A jump of the car starts a new rut. */
  add(x: number, y: number, h: number) {
    const q = this.last, d = q ? Math.hypot(x - q.x, y - q.y) : 0; if (q && d < .8) return; if (this.n >= Ruts.N) return;
    const i = this.n++, sx = -Math.sin(h), sy = Math.cos(h), jump = d > 6;
    for (const [k, off] of [.99, .68, -.68, -.99].entries()) { const px = x + sx * off, py = y + sy * off; this.at.set([px - this.o.x, this.z(px, py) + .035, -(py - this.o.y)], (i * 4 + k) * 3); }
    // A piece across a jump would be a stripe over the desert: it gets no width.
    if (jump && i > 0) for (let k = 0; k < 4; k++) this.at.copyWithin((i * 4 - 4 + k) * 3, (i * 4 + k) * 3, (i * 4 + k + 1) * 3);
    this.last = { x, y }; this.mesh.geometry.setDrawRange(0, Math.max(0, this.n - 1) * 12); this.a.needsUpdate = true;
  }
  dispose() { this.s.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.map?.dispose(); this.mesh.material.dispose(); }
}

/** A car on the sand as the trail sees it. v = forward speed in m/s, slip = how much it slides, 0 to 1. */
export interface OnSand { x: number; y: number; h: number; v: number; slip: number }
/** What the wheels do to the sand: ruts behind both cars, and sand and dust that fly from the rear wheels. */
export class SandTrail {
  /** this trail draws the ruts of the player too */ static live = 0;
  private ruts: Ruts[]; private spray: Spray; private o: { x: number; y: number }; private sun = new THREE.Color(); private sky = new THREE.Color();
  constructor(private s: Scene3, private z: (x: number, y: number) => number, at: { x: number; y: number }) {
    this.o = { x: at.x, y: at.y }; this.ruts = [new Ruts(s, z, this.o), new Ruts(s, z, this.o)]; this.spray = new Spray({ low: 500, medium: 1100, high: 2400, ultra: 3400 }[s.tier.name]); s.scene.add(this.spray.mesh); this.put();
    // Thinner and paler than the spray of the close pictures on the dunes: here the camera looks through it at the car ahead.
    const m = this.spray.mesh.material; m.vertexShader = m.vertexShader.replace('vA=mix(.20*', 'vA=mix(.15*'); m.fragmentShader = m.fragmentShader.replace('vec3(.47,.29,.165)', 'vec3(.46,.34,.23)'); s.onRebase.push(this.put); SandTrail.live++;
  }
  private put = () => { for (const q of [...this.ruts.map(r => r.mesh), this.spray.mesh]) this.s.p(this.o.x, this.o.y, 0, q.position); };
  /** The rut of car i goes through this place. */ mark(i: number, x: number, y: number, h: number) { this.ruts[i].add(x, y, h); }
  step(dt: number, cars: readonly OnSand[]) {
    for (const [i, c] of cars.entries()) {
      this.mark(i, c.x, c.y, c.h); const speed = Math.abs(c.v); if (speed < 1.2) continue;
      const cs = Math.cos(c.h), sn = Math.sin(c.h), n = dt * this.spray.n * .07 * Math.min(1, speed / 7) * (.6 + 2 * c.slip) * Math.sign(c.v);
      for (const side of [-.83, .83]) { const x = c.x - cs * 1.7 - sn * side, y = c.y - sn * 1.7 + cs * side; this.spray.emit(x - this.o.x, this.z(x, y) + .08, -(y - this.o.y), -cs * c.v * .28, 1.3 + c.slip * 1.6, sn * c.v * .28, 1.2, Math.abs(n), .45); }
    }
    const L = this.s.scene.children.find(o => (o as THREE.DirectionalLight).isDirectionalLight) as THREE.DirectionalLight;
    // The evening light is orange and the dust would take that colour twice, it looked like fire. It gets a light of little colour.
    const pale = (c: THREE.Color, k: number) => { const g = .2126 * c.r + .7152 * c.g + .0722 * c.b; return c.setRGB(c.r * .25 + g * .75, c.g * .25 + g * .75, c.b * .25 + g * .75).multiplyScalar(k); };
    this.spray.step(dt, pale(this.sun.copy(L.color), L.intensity * .34), pale(this.sky.copy((this.s.scene.fog as THREE.FogExp2).color), 1.45));
  }
  dispose() { SandTrail.live--; const l = this.s.onRebase, i = l.indexOf(this.put); if (i >= 0) l.splice(i, 1); this.ruts.forEach(r => r.dispose()); this.spray.dispose(); }
}
