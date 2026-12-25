import * as THREE from 'three';
import type { LiveId, Look, Who } from '../../game/story/types';
import type { Room } from '../rooms';
import { env } from '../materials';
import type { CarModel } from '../models/assemble';
import { loadCar } from '../models/load';
import type { Scene3 } from '../scene';
import { DUNES, Field, FLATS, Way } from './dunes';
import { Eye, Folk, type LiveOptions, type LiveStage, sunOf } from './live';
import { lineAt, Sand } from './sand';
import { Spray } from './spray';

const clamp = THREE.MathUtils.clamp, smooth = THREE.MathUtils.smoothstep, V = new THREE.Vector3(), W = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ');
/** Lead car, the car of the player, last car. */
const CARS = [{ id: 'patrol', colour: '#c9b48c' }, { id: 'lc300', colour: '#eceae4' }, { id: 'fortuner', colour: '#5a6066' }] as const, OWN = 1;
/** Sideways grip on sand in m/s2, top speed, and how fast the cars gain or lose speed. */
const GRIP = 3.2, TOP = 12.5, PULL = 1.7;
interface Spring { p: number; v: number }
const settle = (s: Spring, to: number, tv: number, push: number, dt: number, k = 62, c = 6.2) => { s.v += (k * (to - s.p) + c * (tv - s.v) + push) * dt; s.p += s.v * dt; };
interface Car { m: CarModel; holder: THREE.Group; s: number; v: number; z: Spring; pitch: Spring; roll: Spring; last: [number, number, number]; spin: number; base: number[]; h: number; slip: number; climb: number }

/** The desert with its dunes and three cars. It stays loaded between the parts of the trip. */
export class Desert {
  readonly root = new THREE.Group(); readonly field: Field; readonly way = new Way(); readonly sand: Sand; readonly spray: Spray; cars: Car[] = []; /** metres of the own car, and the point where it stops */ s = 1; goal = 1; private speed: Float32Array; camp: THREE.Group | null = null;
  private constructor(readonly s3: Scene3) {
    this.field = new Field((x, y) => s3.world.terrain(x, y), 1); const d = env.uSunDir.value; this.sand = new Sand(s3, this.field, this.way, Math.atan2(-d.z, d.x)); const n = { low: 500, medium: 1100, high: 2400, ultra: 3400 }[s3.tier.name]; this.spray = new Spray(n); this.root.add(this.spray.mesh); s3.scene.add(this.root); this.put(); s3.onRebase.push(this.put);
    // How fast each metre may go: slow in curves and before a crest, and no sudden change.
    const w = this.way, L = this.speed = new Float32Array(w.n); for (let i = 0; i < w.n; i++) { const a = w.at(i), b = w.at(i + 5), c = w.at(i - 5), bend = (this.field.at(a.x, a.y) * 2 - this.field.at(b.x, b.y) - this.field.at(c.x, c.y)) / 25; L[i] = Math.min(TOP, Math.sqrt(GRIP / Math.max(.004, Math.abs(a.k))), bend > .02 ? Math.sqrt(3.6 / bend) : TOP); }
    for (let i = 1; i < w.n; i++) L[i] = Math.min(L[i], Math.sqrt(L[i - 1] ** 2 + 2 * PULL)); for (let i = w.n - 2; i >= 0; i--) L[i] = Math.min(L[i], Math.sqrt(L[i + 1] ** 2 + 2 * PULL)); for (const c of CARS) this.gap0.push(CARS.indexOf(c));
  }
  private gap0: number[] = [];
  static async open(s3: Scene3) {
    const d = new Desert(s3); try {
      const got = await Promise.all(CARS.map(c => loadCar(c.id, c.colour))); d.cars = got.map((m, i) => { const holder = new THREE.Group(); holder.rotation.order = 'YZX'; m.root.rotation.order = 'YZX'; holder.add(m.root); d.root.add(holder); m.interior.visible = true; for (const q of m.lights.head) (q.material as THREE.MeshStandardMaterial).emissiveIntensity = 3.2; for (const q of m.lights.tail) (q.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.6; void i; return { m, holder, s: 0, v: 0, z: { p: 0, v: 0 }, pitch: { p: 0, v: 0 }, roll: { p: 0, v: 0 }, last: [0, 0, 0], spin: 0, base: m.wheels.map(w => w.position.y), h: 0, slip: 0, climb: 0 }; });
      return d;
    } catch (e) { d.dispose(); throw e; }
  }
  private put = () => { this.s3.p(DUNES.x, DUNES.y, 0, this.root.position); };
  /** Metres between two cars: close when they stand, wide when they drive. */
  private gap(s: number) { const stops = [1, this.way.stop, this.way.len], d = Math.min(...stops.map(q => Math.abs(s - q))); return 9 + 17 * smooth(d, 4, 75); }
  at(i: number, s: number) { const w = this.way, c = clamp(s, 0, w.len), a = w.at(c), o = s - c, l = lineAt(i, s), dl = (lineAt(i, s + .5) - lineAt(i, s - .5)); return { x: a.x + Math.cos(a.h) * o - Math.sin(a.h) * l, y: a.y + Math.sin(a.h) * o + Math.cos(a.h) * l, h: a.h + Math.atan(dl), k: a.k }; }
  /** Sets all cars to a place at once. */
  jump(s: number, goal = s) { this.s = s; this.goal = goal; this.cars.forEach((c, i) => { c.s = s + (OWN - i) * this.gap(s); c.v = goal > s + 5 ? Math.min(6, this.speed[clamp(Math.round(c.s), 0, this.way.n - 1)]) : 0; this.pose(i, 0); }); }
  get moving() { return this.cars[OWN]?.v > .3; }
  private pose(i: number, dt: number) {
    const c = this.cars[i], q = this.at(i, c.s), m = c.m, H = c.holder, F = this.field, cs = Math.cos(q.h), sn = Math.sin(q.h), hs = m.wheels.map((w, k) => { const f = w.position.x, r = w.position.z; void k; return F.at(q.x + cs * f + sn * r, q.y + sn * f - cs * r) - .035; });
    const xf = m.wheels[0].position.x, xr = m.wheels[2].position.x, tr = m.wheels[1].position.z - m.wheels[0].position.z, f = (hs[0] + hs[1]) / 2, b = (hs[2] + hs[3]) / 2, pitch = Math.atan2(f - b, xf - xr), roll = Math.atan2((hs[1] + hs[3] - hs[0] - hs[2]) / 2, tr), z = b + (f - b) * -xr / (xf - xr); c.h = q.h; c.climb = pitch;
    if (!dt) { c.z = { p: z, v: 0 }; c.pitch = { p: pitch, v: 0 }; c.roll = { p: roll, v: 0 }; } else { const vz = (z - c.last[0]) / dt, vp = (pitch - c.last[1]) / dt, vr = (roll - c.last[2]) / dt, side = c.v * c.v * q.k, n = Math.max(1, Math.ceil(dt / .009)), u = dt / n; for (let k = 0; k < n; k++) { settle(c.z, z, vz * .8, 0, u); settle(c.pitch, pitch, vp * .75, 0, u); settle(c.roll, roll, vr * .7, -side * 1.15, u); } }
    c.last = [z, pitch, roll]; H.position.set(q.x, z, -q.y); H.rotation.set(-roll, q.h, pitch); m.body.position.y = clamp(c.z.p - z, -.09, .13); m.body.rotation.z = clamp(c.pitch.p - pitch, -.075, .075); m.body.rotation.x = -clamp(c.roll.p - roll, -.09, .09); c.slip = Math.abs(c.v * c.v * q.k) / GRIP;
    c.spin -= c.v * dt / m.dims.wheelRadius; const steer = clamp(Math.atan(q.k * m.dims.wheelbase * 1.25), -.5, .5); m.wheels.forEach((w, k) => { const x = w.position.x, rr = (k % 2 ? .5 : -.5) * tr; w.position.y = c.base[k] + clamp(hs[k] - (z + Math.tan(pitch) * x + Math.tan(roll) * rr), -.11, .13); w.rotation.z = c.spin * 1; if (k < 2) w.rotation.y = steer; }); m.steeringWheel.rotation.x = -steer * 9;
    this.sand.u.uGone.value.setComponent(i, c.s + xf); for (const l of m.lights.brake) (l.material as THREE.MeshStandardMaterial).emissiveIntensity = c.v < .2 || c.slip > .8 ? 2.6 : 0;
  }
  step(dt: number, still: boolean) {
    const own = this.cars[OWN], left = this.goal - own.s, cap = Math.sqrt(Math.max(0, 2 * 1.5 * (left - .05))), want = Math.min(this.speed[clamp(Math.round(own.s), 0, this.way.n - 1)], cap); own.v += clamp(want - own.v, -3 * dt, PULL * dt); if (left < .08) own.v = 0; if (dt) { own.s = Math.min(this.goal, own.s + own.v * dt); this.s = own.s; }
    this.cars.forEach((c, i) => { if (i !== OWN) { const to = own.s + (OWN - i) * this.gap(own.s), v = dt ? (to - c.s) / dt : 0; c.s = to; c.v = Math.max(0, v); } if (dt) this.pose(i, dt); if (dt) this.dust(i, dt, still ? .5 : 1); });
    const L = sunOf(this.s3), sun = SUN.copy(L.color).multiplyScalar(L.intensity * .32), fog = (this.s3.scene.fog as THREE.FogExp2).color; this.spray.step(dt, sun, SKY.copy(fog).multiplyScalar(.75)); const k = smooth(env.uSunDir.value.y, -.02, .05) * (1 - env.uNight.value); this.sand.u.uShade.value = env.uNight.value > .85 ? 0 : 1; void k; this.sand.update(this.s3.camera);
  }
  /** Sand behind the wheels: more at speed, uphill and in a curve, there to the outside. */
  private dust(i: number, dt: number, k: number) {
    const c = this.cars[i]; if (c.v < 2.5) return; const H = c.holder, m = c.m, q = this.at(i, c.s), cs = Math.cos(c.h), sn = Math.sin(c.h), rate = this.spray.n * .085 * k * smooth(c.v, 2, 12) * (.55 + 1.6 * c.slip + 1.8 * Math.max(0, c.climb)), out = q.k > 0 ? 1 : -1;
    for (const w of [2, 3, ...(c.slip > .6 ? [0, 1] : [])]) { const o = m.wheels[w].position, r = o.z, f = o.x - .22, x = q.x + cs * f + sn * r, y = q.y + sn * f - cs * r, z = this.field.at(x, y), s = c.slip * 2.4 * out, bx = -cs * c.v * .30 + sn * s, by = -sn * c.v * .30 - cs * s; this.spray.emit(x, z + .04, -y, bx, 1.5 + c.slip * 1.5 + Math.max(0, c.climb) * 2.5, -by, 1.5, rate * dt * (w < 2 ? .5 : 1), .42); } void H;
  }
  floor = (x: number, z: number) => { const P = this.root.position, u = x - P.x, v = -(z - P.z), i = Math.max(Math.abs(u), Math.abs(v)) < DUNES.half - 2; return i ? this.field.at(u, v) : this.s3.world.terrain(u + DUNES.x, v + DUNES.y); };
  dispose() { const l = this.s3.onRebase, i = l.indexOf(this.put); if (i >= 0) l.splice(i, 1); this.sand.dispose(); this.spray.dispose(); this.root.removeFromParent(); for (const c of this.cars) c.m.root.traverse(o => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; m?.dispose?.(); }); this.cars = []; }
}
const SUN = new THREE.Color(), SKY = new THREE.Color();

/** One beat in the desert. */
export class DesertStage implements LiveStage {
  readonly traffic = null; readonly room: Room | null = null; free: LiveStage['free'] = null; readonly flow: boolean; readonly focus: { x: number; y: number } = { x: DUNES.x, y: DUNES.y }; private folk: Folk; private eye: Eye; private who: Who | null = null; private cut = 0; private mode: 'in' | 'out' | 'auto' = 'auto'; private shotAt = 0; private t = 0; private yaw = 0; private pitch = 0; private yawT = 0; private pitchT = 0; private hS = 0; private q = new THREE.Quaternion(); private want: { eye: THREE.Vector3; aim: THREE.Vector3 } | null = null; private n = 0; private side = 1;
  constructor(readonly id: LiveId, readonly d: Desert, private o: LiveOptions, leg: 1 | 2) {
    const s = o.s; this.flow = id === 'dune-ride'; this.eye = new Eye(s); this.folk = new Folk(o.cast, d.root, o.look); const w = d.way, own = d.cars[OWN], names = o.members.map(m => m.who).filter((q): q is Who => q !== 'extra' && q !== 'system'), rest = names.filter(q => q !== 'hero' && q !== 'guide');
    if (id === 'dune-ride') { if (leg === 1) d.jump(24, w.stop); else d.jump(w.stop, w.len); this.crew(names, rest); d.cars[OWN].h && (this.hS = d.cars[OWN].h); }
    else if (id === 'dune-edge') {
      d.jump(1); // everybody stands on the side with the sun
      const c = own.holder.rotation.y, sun = env.uSunDir.value, k = this.side = -sun.z * Math.cos(c) - sun.x * Math.sin(c) > 0 ? 1 : -1, near = (f: number, l: number, h: number) => { const q = d.at(OWN, 1), x = q.x + Math.cos(c) * f - Math.sin(c) * l * k, y = q.y + Math.sin(c) * f + Math.cos(c) * l * k; return { x, y, z: d.field.at(x, y), h: c + h * k }; }, wx = own.m.wheels[0].position, wz = Math.abs(wx.z);
      this.folk.put('guide', { ...near(wx.x - .02, wz + .86, -Math.PI / 2), clip: 'crouch', talk: 'crouch' }); if (names.includes('hero')) this.folk.put('hero', { ...near(wx.x - 1.25, wz + 1.35, -.35), pose: 'listen' }); rest.forEach((q, i) => this.folk.put(q, { ...near(wx.x - 2.0 - i * .8, wz + 1.75, -.55), pose: 'stand' }));
      this.folk.put('extra', { ...near(-9, 2.2, -.4), pose: 'text' }, 41); this.folk.put('extra', { ...near(10.6, 1.9, -1.9), pose: 'stand' }, 17);
    } else { d.jump(w.stop); this.crest(names, rest); }
    void s;
  }
  private crew(names: Who[], rest: Who[]) {
    const e = this.d.cars[OWN].m.eye, seat = (x: number, z: number, y = -.02) => new THREE.Vector3(e.x + x, e.y + y, z); this.folk.seat('guide', this.d.cars[OWN].m.body, seat(0, e.z), 'drive'); if (names.includes('hero')) this.folk.seat('hero', this.d.cars[OWN].m.body, seat(-.03, -e.z), 'ride'); rest.slice(0, 2).forEach((q, i) => this.folk.seat(q, this.d.cars[OWN].m.body, seat(-.92, i ? e.z : -e.z, .01), 'ride'));
    for (const i of [0, 2]) { const m = this.d.cars[i].m; this.folk.seat('extra', m.body, m.eye.clone(), 'drive', 60 + i); this.folk.seat('extra', m.body, m.eye.clone().setZ(-m.eye.z), 'ride', 71 + i); }
  }
  /** On the ridge at sunset. Everybody looks to the west. */
  private crest(names: Who[], rest: Who[]) {
    const C = FLATS.crest, F = this.d.field, sun = env.uSunDir.value, west = Math.atan2(-sun.z, sun.x), at = (f: number, l: number, h: number) => { const x = C.x + Math.cos(west) * f - Math.sin(west) * l, y = C.y + Math.sin(west) * f + Math.cos(west) * l; return { x, y, z: F.at(x, y), h: west + h }; };
    const all: Who[] = [...(names.includes('guide') ? ['guide' as Who] : []), 'hero', ...rest]; all.forEach((q, i) => { const l = (i - (all.length - 1) / 2) * 1.05; this.folk.put(q, { ...at(5.4 - Math.abs(l) * .3, l, l > 0 ? -.75 : .75), pose: q === 'guide' ? 'stand' : 'listen' }); });
    this.folk.put('extra', { ...at(6.8, 5.4, .1), clip: 'photo' }, 23); this.folk.put('extra', { ...at(6.2, 6.6, -.3), pose: 'cheer' }, 9); this.folk.put('extra', { ...at(4.5, -5.8, .2), clip: 'photo' }, 31);
  }
  get speed() { return this.id === 'dune-ride' ? this.d.cars[OWN].v : undefined; } get pull() { return clamp(this.d.cars[OWN].climb * 2.5, 0, 1); }
  get inside() { return this.id === 'dune-ride' ? this.isIn : null; }
  private get isIn() { return this.mode === 'in' || this.mode === 'auto' && this.eye.hand <= 0 && SHOTS[this.n % SHOTS.length].in === true; }
  dress(l: Look) { this.folk.dress(l); }
  speak(who: Who | null) { this.folk.speak(who); if (who === this.who && this.cut) return; this.who = who; const i = this.cut++; if (this.id === 'dune-ride') { if (this.t - this.shotAt > 5) { this.n++; this.shotAt = this.t; } return; } this.want = i % 4 === 0 || !who ? null : this.folk.shot(who, i % 4 === 3 ? 3.4 : 1.9, this.d.floor); if (this.want === null) this.n = i >> 2; }
  act(step: string) { if (step.startsWith('air')) this.n = 9; } rest() {} view(v: 'in' | 'out' | 'auto') { this.mode = v; this.yawT = this.pitchT = 0; this.eye.hand = 0; if (v === 'out') this.n = 0; }
  orbit(dx: number, dy: number, zoom = 0) { if (this.isIn && this.id === 'dune-ride') { this.yawT = clamp(this.yawT + dx * .004, -2.4, 2.4); this.pitchT = clamp(this.pitchT + dy * .003, -.6, .7); this.mode = 'in'; return; } this.eye.orbit(dx, dy, zoom, this.id === 'dune-ride' ? { az: .5, el: .22, dist: 9 } : { az: .6, el: .16, dist: 7 }); }
  step(dt: number, _night: number, still: boolean) {
    dt = Math.min(dt, .05); this.t += dt; const d = this.d, own = d.cars[OWN], c = this.o.s.camera; d.step(dt, still); d.root.updateMatrixWorld(true); const inn = this.id === 'dune-ride' && this.isIn; for (const q of this.folk.list) if (q.who === 'hero' && q.ride) q.f.root.visible = !inn; this.folk.update(dt, c.position, still);
    this.focus.x = DUNES.x + own.holder.position.x; this.focus.y = DUNES.y - own.holder.position.z; if (this.id === 'dune-crest') { this.focus.x = DUNES.x + FLATS.crest.x; this.focus.y = DUNES.y + FLATS.crest.y; for (let k = 0; k < 2; k++) if (!still || k) { const u = Math.sin(this.t * 7.3 + k * 2.1) * 30, x = FLATS.crest.x + 26 + u * .64, y = FLATS.crest.y - 8 + u * .77; void x; void y; } }
    const from = own.holder.getWorldPosition(V); if (this.id === 'dune-ride') {
      const dh = Math.atan2(Math.sin(own.h - this.hS), Math.cos(own.h - this.hS)); this.hS += dh * (1 - Math.exp(-dt * (still ? 1.2 : 2.2))); const S = SHOTS[this.n % SHOTS.length]; if (this.mode === 'auto' && this.t - this.shotAt > 10) { this.n++; this.shotAt = this.t; }
      if (inn) { this.cabin(own, dt, still); return; } from.y += 1.05; if (this.eye.hand > 0) this.eye.around(from, this.hS, dt, this.free, d.floor); else { const Z = S.in || this.mode === 'out' || still ? SHOTS[0] : S; this.eye.around(from, this.hS, dt, this.free, d.floor, { az: Z.az + (still ? 0 : Math.sin(this.t * .13) * .12), el: Z.el, dist: Z.dist, fov: Z.fov }); } return;
    }
    const G = W; if (this.id === 'dune-edge') own.m.wheels[0].getWorldPosition(G).y += .35; else { G.set(FLATS.crest.x, 0, -FLATS.crest.y); G.y = d.field.at(FLATS.crest.x, FLATS.crest.y) + 1.1; G.add(d.root.position); }
    if (this.eye.hand > 0) this.eye.around(G, own.h, dt, this.free, d.floor); else if (this.want) this.eye.look(this.want.eye, this.want.aim, 34, dt, this.free, still); else { const w = this.wide(); this.eye.look(w.eye, w.aim, w.fov, dt, this.free, still); }
  }
  /** Wide pictures of the place. */
  private wide() {
    const d = this.d, P = d.root.position, own = d.cars[OWN], up = (x: number, y: number, z: number) => new THREE.Vector3(P.x + x, d.field.at(x, y) + z, P.z - y); if (this.id === 'dune-edge') { const q = d.at(OWN, 1), at = (f: number, l: number, z: number) => up(q.x + Math.cos(own.h) * f - Math.sin(own.h) * l * this.side, q.y + Math.sin(own.h) * f + Math.cos(own.h) * l * this.side, z); return this.n % 2 ? { eye: at(3.9, 2.4, .62), aim: at(1.2, .9, .6), fov: 38 } : { eye: at(6.6, 6.4, 1.5), aim: at(.4, .5, 1.0), fov: 40 }; }
    const C = FLATS.crest, sun = env.uSunDir.value, a = Math.atan2(-sun.z, sun.x), at = (f: number, l: number, z: number) => up(C.x + Math.cos(a) * f - Math.sin(a) * l, C.y + Math.sin(a) * f + Math.cos(a) * l, z); if (this.n % 2) return { eye: at(10.5, -3.6, 1.4), aim: at(3.4, .3, 1.15), fov: 42 };
    // Behind the group, on the side where no car stands in the picture.
    let best = -1, l = 3, f = 0; for (const [q, w] of [[.4, 3], [.4, -3], [1.4, 4.2], [1.4, -4.2], [2.4, 5], [2.4, -5]]) { const e = at(q, w, 0); let m = 9; for (const o of d.cars) m = Math.min(m, Math.hypot(e.x - P.x - o.holder.position.x, e.z - P.z - o.holder.position.z)); if (m > best + .4) { best = m; f = q; l = w; } } return { eye: at(f, l, 1.62), aim: at(9.5, -l * .3, 1.3), fov: 44 };
  }
  /** From the front seat. The head stays calmer than the car, and with reduced motion it keeps the horizon level. */
  private cabin(o: Car, dt: number, still: boolean) {
    const c = this.o.s.camera, e = o.m.eye, k = 1 - Math.exp(-dt * 9); this.yaw += (this.yawT - this.yaw) * k; this.pitch += (this.pitchT - this.pitch) * k; V.set(e.x - .03, e.y + .02, -e.z).applyMatrix4(o.m.body.matrixWorld); o.m.body.getWorldQuaternion(Q); E.setFromQuaternion(Q, 'YZX'); const ease = still ? .12 : .62; E.set(E.x * ease, E.y, E.z * ease, 'YZX'); Q.setFromEuler(E); if (!dt || this.q.lengthSq() < .5) this.q.copy(Q); this.q.slerp(Q, 1 - Math.exp(-dt * (still ? 3 : 14))); c.position.copy(V); c.quaternion.copy(this.q); c.rotateY(-Math.PI / 2 + this.yaw + .10); c.rotateX(this.pitch - .06); this.eye.lens(58, this.free);
  }
  close() { this.folk.clear(); if (this.o.s.camera.view) this.o.s.camera.clearViewOffset(); }
}
/** Pictures of the ride. az 0 = behind the car. */
const SHOTS: { az: number; el: number; dist: number; fov: number; in?: boolean }[] = [{ az: .42, el: .17, dist: 9.5, fov: 46 }, { az: 0, el: 0, dist: 0, fov: 0, in: true }, { az: 2.55, el: .07, dist: 9, fov: 42 }, { az: 1.35, el: .10, dist: 12, fov: 36 }, { az: 0, el: 0, dist: 0, fov: 0, in: true }, { az: .75, el: .34, dist: 30, fov: 34 }];
