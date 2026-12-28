/** A crash that is felt: sound, jolt, shaking hands, splinters, the marks on the car, and the line that says why the car does not move. */
import * as THREE from 'three';
import { Solid } from '../core/solids';
import type { CameraRig, CarRig } from '../render/rig';
import { Debris } from '../render/debris';
import { addDent, BREAKS, Dents, onCar, type Dent } from '../render/dents';
import type { Scene3 } from '../render/scene';
import type { InputKind, Lang, Settings } from './api';
import type { Audio } from './audio';
import { stepBack } from '../core/aside';
import { FIRE, fumes, LIGHT, MEDIUM, type Stage } from '../core/burn';
import { EMIT, Fire, type Source } from '../render/fire';
import { env } from '../render/env';
import { BlastShow } from '../render/blast';
import { alarm, blastSound } from './blastSound';
import { burnLine } from './burnText';
import { Burning, crashSound, dying, Scrape, shake, strength, type Stuff } from './crashSound';
import type { Drive, DriveEvent } from './drive';
import { lookSide, Stuck, stuckText } from './stuck';
import { chw } from './cheats/words';

export interface Host { s3: () => Scene3; rig: () => CarRig; cam: () => CameraRig; audio: Audio; settings: () => Settings; input: () => InputKind; lang: () => Lang; /** the line about a caught car, '' = none */ say: (t: string) => void; /** the car that stands in the menu or the garage */ shown: () => { spec: string; damage: number } | null; /** the practice yard says its own things */ quiet: () => boolean; /** out of the car, on foot */ onFoot: () => boolean; wind: () => number }
const stuffOf = (kind: string, rub: Solid | undefined): Stuff => kind === 'building' ? 'stone' : rub === Solid.TREE && kind === 'object' ? 'stone' : 'metal';

export class Feel {
  private fire: Fire | null = null; private burning = new Burning(); private stage: Stage = 0; private marks = new Map<string, Dent[]>(); private dents = new Dents(); private debris: Debris | null = null; private scrape = new Scrape(); private stuck = new Stuck(); private line = ''; private hold = 0; private rustled = 0; private drive: Drive | null = null;
  private nod = 0; private nodV = 0; private lean = 0; private leanV = 0; private kick = new THREE.Vector3(); private seen: { x: number; y: number; z: number } | null = null;
  constructor(private h: Host) {}
  private bits() { return this.debris ??= new Debris(this.h.s3()); }
  private list(spec: string) { let l = this.marks.get(spec); if (!l) this.marks.set(spec, l = []); return l; }

  event(e: DriveEvent, d: Drive) {
    const c = d.car, A = this.h.audio, bus = A.bus, calm = this.h.settings().reduceMotion;
    if (e.t === 'bush') { if (performance.now() - this.rustled < 140) return; this.rustled = performance.now(); if (bus) crashSound(bus, 'bush', 2 + e.speed * .5); this.bits().burst('bush', e.x, e.y, c.z, 10); shake(Math.min(.12, e.speed * .012)); return; }
    if (e.t !== 'impact') return;
    const s = strength(e.speed), x = e.x ?? c.x, y = e.y ?? c.y, what = stuffOf(e.kind, c.rub?.kind), mark = onCar(c, x, y, e.speed), glass = e.speed > BREAKS && e.kind !== 'barrier';
    addDent(this.list(c.spec.id), mark);
    if (bus) { crashSound(bus, what, e.speed); if (glass) crashSound(bus, 'glass', e.speed); }
    /* nothing flies off where a person was met */ if (e.kind !== 'person') this.bits().burst(what, x, y, c.z, Math.round(5 + 30 * s)); if (glass && e.kind !== 'person') this.bits().burst('glass', x, y, c.z, Math.round(8 + 24 * s));
    shake(s); if (calm) return;
    // The body nods towards the hit and swings back, the view is thrown the same way.
    this.nodV -= Math.sign(mark.x) * s * 1.5 * Math.min(1, Math.abs(mark.x) / (c.spec.length / 3)); this.leanV += Math.sign(mark.z) * s * 1.7;
    const dx = x - c.x, dy = y - c.y, l = Math.hypot(dx, dy) || 1; this.kick.set(dx / l, -.25, -dy / l).multiplyScalar(.45 * s);
  }
  /** After the car stands on its wheels and before the camera: the jolt of the body. */
  body(dt: number) {
    const m = this.h.rig().model; if (!m) return; const k = Math.min(dt, .05); if (this.h.settings().reduceMotion) { this.nod = this.nodV = this.lean = this.leanV = 0; this.kick.set(0, 0, 0); return; }
    this.nodV += (-160 * this.nod - 11 * this.nodV) * k; this.nod += this.nodV * k; this.leanV += (-130 * this.lean - 9 * this.leanV) * k; this.lean += this.leanV * k; this.kick.multiplyScalar(Math.exp(-k * 9)); m.body.rotation.z += this.nod; m.body.rotation.x += this.lean;
  }
  /** After the camera has taken its place. */
  eye() { if (this.h.cam().mode !== 'free') this.h.s3().camera.position.add(this.kick); }

  frame(d: Drive | null, dt: number, driving: boolean) {
    const rig = this.h.rig(), A = this.h.audio; if (d !== this.drive) { this.drive = d; this.stuck.reset(); this.tell(''); this.debris?.mark(null); this.seen = null; }
    /* made before the first crash, so that nothing is built in that moment */ this.bits(); this.fire ??= new Fire(this.h.s3(), this.h.s3().tier.name === 'low'); this.blasts ??= new BlastShow(this.h.s3(), this.h.s3().tier.name === 'low'); this.boom(d, dt, driving);
    const shown = d ? { spec: d.car.spec.id, damage: d.car.damage * 100 } : this.h.shown(), calm = this.h.settings().reduceMotion, rain = env.uRain.value; if (d) { d.burn.off = this.h.quiet(); if (d.done || this.h.onFoot()) { /* the car is not stepped now, the fire goes on */ d.burn.step(dt, d.car.damage); if (d.burn.t >= 0 && d.burn.t < FIRE) stepBack(d.traffic.peds, d.car, dt); if (!d.blasts) for (const q of d.wrecks.cars) { q.burn.step(dt, q.hurt); q.a.stage = q.burn.stage(q.hurt); } } }
    const hurt = (shown?.damage ?? 0) / 100, stage: Stage = d ? d.burn.stage(d.car.damage) : hurt >= MEDIUM ? 2 : hurt >= LIGHT ? 1 : 0, own = fumes(stage, d?.burn.t ?? 0, rain, d?.burn.blown), flick = calm ? .85 : .7 + .3 * Math.random();
    if (rig.model && shown) { const l = this.list(shown.spec); if (shown.damage <= 0) l.length = 0; else if (!l.length && shown.damage > 3) l.push({ x: rig.model.dims.length / 2, z: rig.model.dims.width * .3, v: 1.5 + shown.damage * .08 }); this.dents.show(rig.model, l, { stage, soot: own.soot, burnt: own.burnt, glow: own.flame * flick }); }
    this.debris?.update(dt); this.smoke(d, own, stage, calm, driving);
    if (!d || !driving) { this.scrape.set(A.bus, 'metal', 0); return; }
    const c = d.car, rubs = c.touch > .99 && c.scrape > 1, what = stuffOf(c.rub?.kind === Solid.HOUSE || c.rub?.kind === Solid.MODEL ? 'building' : 'barrier', c.rub?.kind); this.scrape.set(A.bus, what, rubs ? c.scrape : 0); if (rubs && c.scrape > 4 && c.rub && Math.random() < dt * 30) this.bits().burst(what, c.rub.x, c.rub.y, c.z, 3);
    if (d.burn.t >= 0 && !d.done && !this.h.onFoot()) { this.hold = 1; this.seen = null; this.bits().mark(null); this.tell(burnLine(this.h.lang(), stage === 4)); return; }
    if (this.h.onFoot()) { this.tell(''); return; }
    if (this.h.quiet()) return;
    const why = this.stuck.step(dt, c, d.fly ? 0 : d.last.throttle, d.last.handbrake);
    if (why) {
      const camel = c.spec.id === 'cheat_camel', S = this.h.settings(), k = S.keys.brake?.[0]; this.hold = 4; if (camel) this.tell(this.h.input() === 'keyboard' && k ? chw('camel_keys', this.h.lang(), { k: k.replace(/^Key|^Digit|^Arrow/, '') }) : chw('camel_touch', this.h.lang())); else this.tell(stuckText(why, c, { kind: this.h.input(), keys: this.h.settings().keys, holdReverse: c.holdReverse }, this.h.lang()));
      if (!camel && c.touch > 0 && c.rub && why !== 'park' && why !== 'neutral' && why !== 'handbrake') this.seen = { x: c.rub.x, y: c.rub.y, z: c.z };
    } else if (this.line) { this.hold -= dt * (c.speed > 1 ? 4 : 1); if (this.hold <= 0) { this.tell(''); this.seen = null; } }
    this.bits().mark(this.line && c.speed < 1.5 ? this.seen : null);
    // While the foot is still on a pedal the camera holds the caught corner in view.
    if (why && this.seen) { const ch = Math.cos(c.heading), sh = Math.sin(c.heading), dx = this.seen.x - c.x, dy = this.seen.y - c.y; this.h.cam().swing(lookSide(dx * ch + dy * sh, dy * ch - dx * sh)); }
  }
  /** Sparks, dust or glass at a place, z is where it hits. */
  burst(what: 'metal' | 'stone' | 'glass' | 'water', x: number, y: number, z: number, n: number) { this.bits().burst(what, x, y, z - .45, n); }
  private blasts: BlastShow | null = null; private quake = 0; private beepT = 0; private high = false;
  /** Cars that blow up: the picture, the noise, the shaking, and the alarm before it. */
  private boom(d: Drive | null, dt: number, driving: boolean) {
    const B = d?.blasts, S = this.h.s3(), e = S.camera.position; this.blasts!.update(dt, this.h.wind()); if (B && d) {
      const far = (x: number, y: number) => Math.hypot(x - (e.x + S.ox), y - (S.oy - e.z)), bus = this.h.audio.bus;
      for (const b of B.fresh.splice(0)) { const l = far(b.x, b.y); this.blasts!.boom(b.x, b.y, b.z, b.size); blastSound(bus, l, b.size); if (l < 45 && bus) crashSound(bus, 'glass', 12); this.bits().burst('glass', b.x, b.y, b.z - .4, 26); this.quake = Math.max(this.quake, Math.min(1, b.size * 16 / (10 + l))); shake(this.quake); }
      if (driving && (this.beepT -= dt) < 0) { let t = 99, l = 99; const near = (left: number | null, x: number, y: number) => { if (left !== null && left < 9 && left < t) { t = left; l = far(x, y); } }; if (!B.off) { near(B.left(d.burn), d.car.x, d.car.y); for (const q of d.wrecks.cars) near(B.left(q.burn), q.b.x, q.b.y); } if (t < 99) { this.high = !this.high; alarm(bus, l, this.high); this.beepT = t < 3 ? .16 : t < 6 ? .3 : .5; } else this.beepT = .3; }
    }
    if (this.quake > .01) { if (!this.h.settings().reduceMotion && driving) { const k = this.quake * .16, t = performance.now() / 1000; e.x += Math.sin(t * 61) * k; e.y += Math.sin(t * 47 + 1) * k * .8; e.z += Math.sin(t * 53 + 2) * k; } this.quake *= Math.exp(-dt * 3.2); }
  }
  /** Smoke and fire of the own car and of the nearest wrecks. */
  private smoke(d: Drive | null, own: ReturnType<typeof fumes>, stage: Stage, calm: boolean, driving: boolean) {
    const list: Source[] = [], A = this.h.audio, rain = env.uRain.value; let steam = 0, fire = 0;
    if (d) {
      const c = d.car, m = this.h.rig().model;
      if (stage >= 2 && m) { const f = m.dims.length * .34; list.push({ x: c.x + Math.cos(c.heading) * f, y: c.y + Math.sin(c.heading) * f, z: c.z + m.dims.height * .6, h: c.heading, ground: c.z, steam: stage === 4 ? -1 : own.steam, smoke: own.smoke, flame: own.flame }); steam = own.steam * .8; fire = own.flame; }
      if (stage >= 3 && this.stage < 3 && this.stage > 0 && A.bus) dying(A.bus);
      const S = this.h.s3(), e = S.camera.position, ex = e.x + S.ox, ey = S.oy - e.z, far = (q: { b: { x: number; y: number } }) => Math.hypot(q.b.x - ex, q.b.y - ey);
      for (const f of d.fires) if (list.length < EMIT) { const k = Math.min(1, f.t / 1.5); list.push({ x: f.x, y: f.y, z: f.z + .2, h: f.x, ground: f.z, steam: 0, smoke: .45 * k, flame: k }); fire = Math.max(fire, k * Math.max(0, 1 - Math.hypot(f.x - ex, f.y - ey) / 30)); }
      for (const q of d.wrecks.cars.filter(q => (q.a.stage ?? 0) >= 2 && far(q) < 160).sort((a, b) => far(a) - far(b)).slice(0, EMIT - list.length)) {
        const b = q.b, u = fumes(q.a.stage as Stage, q.burn.t, rain, q.burn.blown), f = q.burn.blown >= 0 ? 0 : b.hl * .65, near = Math.max(0, 1 - far(q) / 30); list.push({ x: b.x + Math.cos(b.h) * f, y: b.y + Math.sin(b.h) * f, z: q.a.z + .95, h: b.h, ground: q.z, steam: q.a.stage === 4 ? -1 : u.steam, smoke: u.smoke, flame: u.flame }); steam = Math.max(steam, u.steam * near * .6); fire = Math.max(fire, u.flame * near);
      }
    }
    this.stage = stage; this.fire!.set(list, this.h.wind(), calm); this.burning.set(A.bus, driving ? steam : 0, driving ? fire : 0);
  }
  private tell(t: string) { if (t !== this.line) { this.line = t; this.h.say(t); } }
}
