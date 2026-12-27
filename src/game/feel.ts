/** A crash that is felt: sound, jolt, shaking hands, splinters, the marks on the car, and the line that says why the car does not move. */
import * as THREE from 'three';
import { Solid } from '../core/solids';
import type { CameraRig, CarRig } from '../render/rig';
import { Debris } from '../render/debris';
import { addDent, BREAKS, Dents, onCar, type Dent } from '../render/dents';
import type { Scene3 } from '../render/scene';
import type { InputKind, Lang, Settings } from './api';
import type { Audio } from './audio';
import { crashSound, Scrape, shake, strength, type Stuff } from './crashSound';
import type { Drive, DriveEvent } from './drive';
import { lookSide, Stuck, stuckText } from './stuck';

export interface Host { s3: () => Scene3; rig: () => CarRig; cam: () => CameraRig; audio: Audio; settings: () => Settings; input: () => InputKind; lang: () => Lang; /** the line about a caught car, '' = none */ say: (t: string) => void; /** the car that stands in the menu or the garage */ shown: () => { spec: string; damage: number } | null; /** the practice yard says its own things */ quiet: () => boolean }
const stuffOf = (kind: string, rub: Solid | undefined): Stuff => kind === 'building' ? 'stone' : rub === Solid.TREE && kind === 'object' ? 'stone' : 'metal';

export class Feel {
  private marks = new Map<string, Dent[]>(); private dents = new Dents(); private debris: Debris | null = null; private scrape = new Scrape(); private stuck = new Stuck(); private line = ''; private hold = 0; private rustled = 0; private drive: Drive | null = null;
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
    this.bits().burst(what, x, y, c.z, Math.round(5 + 30 * s)); if (glass) this.bits().burst('glass', x, y, c.z, Math.round(8 + 24 * s));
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
    const shown = d ? { spec: d.car.spec.id, damage: d.car.damage * 100 } : this.h.shown();
    if (rig.model && shown) { const l = this.list(shown.spec); if (shown.damage <= 0) l.length = 0; else if (!l.length && shown.damage > 3) l.push({ x: rig.model.dims.length / 2, z: rig.model.dims.width * .3, v: 1.5 + shown.damage * .08 }); this.dents.show(rig.model, l); }
    this.debris?.update(dt);
    if (!d || !driving) { this.scrape.set(A.bus, 'metal', 0); return; }
    const c = d.car, rubs = c.touch > .99 && c.scrape > 1, what = stuffOf(c.rub?.kind === Solid.HOUSE || c.rub?.kind === Solid.MODEL ? 'building' : 'barrier', c.rub?.kind); this.scrape.set(A.bus, what, rubs ? c.scrape : 0); if (rubs && c.scrape > 4 && c.rub && Math.random() < dt * 30) this.bits().burst(what, c.rub.x, c.rub.y, c.z, 3);
    if (this.h.quiet()) return;
    const why = this.stuck.step(dt, c, d.last.throttle, d.last.handbrake);
    if (why) {
      this.hold = 4; this.tell(stuckText(why, c, { kind: this.h.input(), keys: this.h.settings().keys, holdReverse: c.holdReverse }, this.h.lang()));
      if (c.touch > 0 && c.rub && why !== 'park' && why !== 'neutral' && why !== 'handbrake') this.seen = { x: c.rub.x, y: c.rub.y, z: c.z };
    } else if (this.line) { this.hold -= dt * (c.speed > 1 ? 4 : 1); if (this.hold <= 0) { this.tell(''); this.seen = null; } }
    this.bits().mark(this.line && c.speed < 1.5 ? this.seen : null);
    // While the foot is still on a pedal the camera holds the caught corner in view.
    if (why && this.seen) { const ch = Math.cos(c.heading), sh = Math.sin(c.heading), dx = this.seen.x - c.x, dy = this.seen.y - c.y; this.h.cam().swing(lookSide(dx * ch + dy * sh, dy * ch - dx * sh)); }
  }
  private tell(t: string) { if (t !== this.line) { this.line = t; this.h.say(t); } }
}
