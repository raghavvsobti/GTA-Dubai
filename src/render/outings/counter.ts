import * as THREE from 'three';
import { Traffic } from '../../core/traffic';
import { findSpot, type Show } from '../../game/story/director';
import { toy } from '../../game/story/toys';
import type { Look, Pose, Who } from '../../game/story/types';
import { blueVan, drawn, Pour, type Van, type VanLevel, zoyaStand } from './karak';
import { Eye, Folk, type LiveOptions, type LiveStage, type Slot } from './live';

const V = new THREE.Vector3(), W = new THREE.Vector3(), smooth = THREE.MathUtils.smoothstep, clear = (n: number, a = 0, b = 1) => Math.max(a, Math.min(b, n));
/** Names of the van, by the answer of the player. */
export const VAN_NAMES: Record<string, string> = { three: 'THREE SECONDS KARAK', door: 'WRONG DOOR KARAK', ma: "MA'S KARAK" };
/** Steps of the story that pull the cloth off the van. */
export const UNCOVER = new Set(['cloth', 'cover']);
/** Karak on a pavement of the living city: the stand of Zoya, or the blue van. x runs along the street, z to the road. */
export class CounterStage implements LiveStage {
  readonly flow = false; readonly inside = null; readonly room = null; readonly focus: { x: number; y: number }; free: Show['free'] = null; readonly traffic: Traffic;
  private root = new THREE.Group(); private folk: Folk; private eye: Eye; private pour = new Pour(); private van: Van | null = null; private stand: ReturnType<typeof zoyaStand> | null = null; private cover: THREE.Mesh | null = null; /** a lamp of the street on the faces of the guests */ private glow: THREE.PointLight | null = null; private off = 0; private t = 0; private who: Who | null = null; private cut = 0; private near = 0; private counter = new THREE.Vector3(); private queue: { o: ReturnType<Folk['put']>; x: number }[] = []; private anchors: Record<string, THREE.Vector3> = {}; private z: number; private h: number; private bits: { dispose(): void }[] = [];
  static async open(id: 'stand' | 'van', o: LiveOptions) { const b = o.beat!, at = b.t === 'scene' || b.t === 'task' ? b.at : { x: 0, y: 0 }, w = o.s.world, spot = findSpot(w, at.x, at.y, 3.1) ?? findSpot(w, at.x, at.y) ?? { x: at.x, y: at.y, z: w.terrain(at.x, at.y) + .15, h: 0 }, st = new CounterStage(id, o, spot); try { await st.build(); return st; } catch (e) { st.close(); throw e; } }
  private constructor(readonly id: 'stand' | 'van', private o: LiveOptions, spot: { x: number; y: number; z: number; h: number }) {
    const s = o.s, T = s.tier; this.focus = { x: spot.x, y: spot.y }; this.z = spot.z; this.h = spot.h; this.root.rotation.y = spot.h; s.scene.add(this.root); this.folk = new Folk(o.cast, this.root, o.look); this.eye = new Eye(s); this.root.add(this.pour.root); s.world.parked.keepClear(spot.x, spot.y, 14); this.traffic = new Traffic(s.world, 11); this.traffic.max = T.traffic * .45; this.traffic.people = T.people * .6; this.traffic.mistakes = 0; this.traffic.step(1 / 30, this.me(), true);
  }
  private me() { return { pos: null, x: this.focus.x, y: this.focus.y, z: this.z, v: 0, h: this.h, len: 1, wid: 1, ind: 0 as const }; }
  private async build() {
    const b = this.o.beat!, set = 'set' in b ? b.set ?? {} : {}, night = this.o.hour > 18.2 || this.o.hour < 6, F = this.folk; toy.pour.cups = 0;
    if (this.id === 'stand') { const st = this.stand = zoyaStand(night); st.root.position.set(0, 0, -.6); this.root.add(st.root); this.counter.set(-.42, 1.025, -.36); }
    else {
      const v = this.van = await blueVan({ level: (set.van ?? 5) as VanLevel, name: set.sign ? VAN_NAMES[this.o.choices?.[set.sign] ?? 'three'] ?? VAN_NAMES.three : undefined, night }); v.root.position.set(0, 0, -1.35); this.root.add(v.root); this.counter.copy(v.hatch).add(v.root.position).add(V.set(-.45, .005, .26));
      this.anchors = { cover: new THREE.Vector3(.2, 1.7, -.5), door: new THREE.Vector3(1.35, 1, -.4), plate: new THREE.Vector3(2.7, .62, -1.35), wheel: new THREE.Vector3(1.65, .35, -.42), paint: new THREE.Vector3(-1.9, 1.25, -.42), sign: new THREE.Vector3(-.75, 2.55, -.6), engine: new THREE.Vector3(2.3, .95, -.9) };
      if (set.cover) this.dust();
      if (night) { const l = this.glow = new THREE.PointLight(0xffdcb4, 13, 11, 1.5); l.position.set(.4, 2.7, 4.6); this.root.add(l); }
    }
    // Who stands where: the hero in front, the others round the counter. Guests of a queue come from the left.
    const names = this.o.members.map(m => m.who).filter((q): q is Who => q !== 'extra' && q !== 'system'), front = this.id === 'stand' ? .55 : .75, face = (x: number, z: number, tx: number, tz: number) => Math.atan2(-(tz - z), tx - x);
    const put = (who: Who | 'extra', x: number, z: number, h: number, pose: Pose, seed = 1) => F.put(who, { x, y: -z, z: 0, h, pose } as Slot, seed); const serves = b.t === 'task' && b.steps.some(q => q.do === 'serve');
    if (this.id === 'stand') { put('rival', .1, -1.28, face(0, -1.28, -.35, .6), 'talk'); put('hero', -.55, front, face(-.55, front, .1, -1.28), 'listen'); names.filter(n => n !== 'rival' && n !== 'hero').forEach((n, i) => put(n, .75 + i * .8, front + .2, face(.75 + i * .8, front + .2, -.2, -.4), 'listen')); put('extra', 2.3, .9, Math.PI, 'phone', 12); put('extra', 3.1, 1.1, Math.PI * .9, 'stand', 25); }
    else {
      put('hero', serves ? -2.05 : -1.5, serves ? .05 : front, serves ? 0 : face(-1.5, front, .2, front), serves ? 'talk' : 'listen'); names.filter(n => n !== 'hero').forEach((n, i) => { const x = serves ? 1.05 + i * .9 : -.1 + i * .85, z = serves ? .2 : front - .05 + (i % 2) * .35; put(n, x, z, face(x, z, -1.4, front), 'talk'); });
      if (serves) for (let i = 0; i < 6; i++) { const x = -.6 + i * .95, e = put('extra', x, .98, i ? Math.PI : Math.PI * .62, i % 3 === 1 ? 'phone' : 'stand', 31 + i * 7); this.queue.push({ o: e, x }); }
      this.o.members.filter(m => m.who === 'extra').forEach((m, i) => put('extra', m.right, m.ahead, m.turn * Math.PI / 180, m.pose, m.seed ?? 40 + i));
    }
    this.pour.root.position.copy(this.counter);
  }
  /** Grey cloth over the van. */
  private dust() {
    const t = drawn(256, 256, g => { g.fillStyle = '#8d8a80'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${i % 2 ? '60,55,45' : '190,180,160'},.10)`; g.fillRect(Math.random() * 256, Math.random() * 256, 5, 2); } }), m = new THREE.MeshStandardMaterial({ map: t, roughness: .95, side: THREE.DoubleSide }), g = new THREE.SphereGeometry(1, 56, 30, 0, Math.PI * 2, 0, Math.PI * .56), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = (v: number, k: number) => Math.sign(v) * Math.abs(v) ** k, a = Math.atan2(z, x), low = smooth(-y, -.55, .12); p.setXYZ(i, r(x, .34) * 2.78 + Math.sin(a * 13) * .05 * low, Math.max(.03, r(Math.max(0, y + .12), .42) * 2.31), r(z, .36) * 1.14 + Math.cos(a * 17) * .045 * low); }
    g.computeVertexNormals(); const c = this.cover = new THREE.Mesh(g, m); c.position.set(0, .02, -1.35); c.castShadow = c.receiveShadow = true; this.root.add(c); this.bits.push(t, m, g);
  }
  dress(l: Look) { this.folk.dress(l); }
  speak(w: Who | null) { if (w === this.who && this.cut) return; this.who = w; this.cut++; this.folk.speak(w); }
  act(step: string) { if (this.cover && UNCOVER.has(step) && !this.off) this.off = .001; } rest() {} view() {}
  orbit(dx: number, dy: number, zoom = 0) { this.eye.orbit(dx, dy, zoom, { az: -Math.PI * .72, el: .16, dist: 5.6 }); }
  private world(v: THREE.Vector3) { return this.root.localToWorld(V.copy(v)); }
  step(dt: number, _n: number, still: boolean) {
    const s = this.o.s, R = this.root, c = s.camera; this.t += dt; s.p(this.focus.x, this.focus.y, this.z, R.position); R.updateMatrixWorld(true); this.traffic.step(dt, this.me());
    const P = toy.pour; this.pour.update(dt, P.on, P.sec / 3, P.cups); this.pour.root.visible = !this.cover || this.off > 1; this.near += ((P.live ? 1 : 0) - this.near) * (still ? 1 : 1 - Math.exp(-dt * 5));
    // The queue moves up by one place for each guest who has a cup.
    const g = toy.serve.guest; this.queue.forEach((q, i) => { const k = (i - g % this.queue.length + this.queue.length) % this.queue.length, to = -.6 + k * .95; if (k === this.queue.length - 1 && q.x < 1) q.x = to + 2; q.x += (to - q.x) * (1 - Math.exp(-dt * 3.2)); q.o.f.root.position.x = q.x; const w = Math.abs(to - q.x) > .12; if (w !== (q.o.now === 'pwalk')) { q.o.now = w ? 'pwalk' : 'p' + q.o.at.pose; q.o.f.setPose(w ? 'walk' : q.o.at.pose!, false); } });
    if (this.off > 0 && this.cover) { this.off += dt; const u = clear(this.off / 1.5), e = u * u * (3 - 2 * u); this.cover.position.set(-e * 5.2, .02 - e * .2, -1.35 - e * .4); this.cover.scale.set(1 - e * .45, 1 - e * .82, 1 + e * .2); this.cover.visible = this.off < 1.6; }
    if (this.cover && this.van) { const k = clear((this.off - .6) / .7), o = this.van.out; o.visible = k > 0; o.scale.z = Math.max(.02, k * k * (3 - 2 * k)); } // the awning folds out when the cloth is off
    this.folk.update(dt, c.position, still);
    // Pictures: the whole place first, then who speaks, close to the glass while it fills.
    if (this.glow) this.glow.intensity = 13 * (1 - this.near);
    if (toy.group && !this.folk.lens) this.folk.group(-.55, 1.15);
    const wide = this.cut < 2 || this.cut % 4 === 0 || !this.who || this.queue.length > 0, f = this.free, floor = () => R.position.y;
    if (this.folk.lens) { this.eye.look(this.world(W.set(-.55, 1.5, 6.4)).clone(), this.world(W.set(-.55, 1.45, 0)).clone(), 34, dt, f, still); } else if (this.eye.hand > 0 && this.near < .1) this.eye.around(this.world(W.set(-.3, 1.25, -.2)).clone(), this.h, dt, f, floor); else {
      const shot = wide ? null : this.folk.shot(this.who, 2.1), eye = shot?.eye ?? this.world(this.id === 'stand' ? W.set(-3.1, 1.62, 3.1) : this.queue.length ? W.set(-3.9, 1.75, 3.7) : W.set(3.3, 1.55, 4.4)).clone(), aim = shot?.aim ?? this.world(this.id === 'stand' ? W.set(.1, 1.15, -.35) : this.queue.length ? W.set(-.1, 1.2, -.2) : W.set(-.1, 1.1, -.6)).clone(); let fov = shot ? 32 : 40;
      if (this.near > .01) { const n = this.near, e2 = this.world(W.copy(this.counter).add(V.set(.55, .37, 1.28))).clone(), a2 = this.world(W.copy(this.counter).add(V.set(.09, this.van ? .17 : .27, 0))).clone(); eye.lerp(e2, n); aim.lerp(a2, n); fov += (36 - fov) * n; } this.eye.look(eye, aim, fov, dt, f, still || this.near > .5);
    }
    c.updateMatrixWorld(); for (const [k, v] of Object.entries(this.anchors)) { const p = this.world(v).project(c); toy.spots[k] = { x: p.x / 2 + .5, y: .5 - p.y / 2 }; }
  }
  close() { toy.pour.live = false; this.folk.clear(); this.pour.dispose(); this.van?.dispose(); this.stand?.dispose(); for (const b of this.bits) b.dispose(); this.root.removeFromParent(); const s = this.o.s; s.world.parked.release(); if (s.camera.view) s.camera.clearViewOffset(); }
}
