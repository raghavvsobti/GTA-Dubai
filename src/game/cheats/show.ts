/** The pictures and sounds of the cheat codes, as the game asks for them. The heavy parts are fetched with the first code that needs them. */
import { again } from '../../core/again';
import type { Scene3 } from '../../render/scene';
import type { CarRig } from '../../render/rig';
import type { Actors } from '../../render/actors';
import type { Cast } from '../../render/cast';
import type { Mounts } from '../../render/cheats/mounts';
import type { Look } from '../story/types';
import { Looks, type Aim } from '../../render/cheats/looks';
import { dull, rotorOf } from '../police/sound';
import { cheats } from './store';
import type { Mount } from './mount';

export interface ShowHost { scene(): Scene3; rig(): CarRig; actors(): Actors; cast(): Promise<Cast>; look(): Look; figure(): import('three').Object3D | null; calm(): boolean; bus(): { c: AudioContext; out: GainNode } | null; burst(what: 'stone' | 'water', x: number, y: number, z: number, n: number): void; foot(): boolean; /** the camera sits in or on the car */ close(): boolean; outside(): void }
/** size of the two for the camera and the lamps */ const SIZE = { heli: { len: 12.5, wid: 2.6, h: 3.2 }, camel: { len: 3.4, wid: 1, h: 2.4 } } as const;
export class CheatShow {
  private mounts: Mounts | null = null; private looks: Looks; private on: 'heli' | 'camel' | null = null; private rotor: { g: GainNode; f: BiquadFilterNode } | null = null; private dustT = 0;
  constructor(private h: ShowHost) { this.looks = new Looks({ scene: h.scene, car: () => h.rig().model, mover: () => h.rig().bare && !this.on ? h.actors().extra?.cars[0] ?? null : null, crowd: () => h.actors()?.crowd ?? null, figure: h.figure, calm: h.calm }); }
  async load(kind: 'heli' | 'camel') { this.mounts ??= new (await again(() => import('../../render/cheats/mounts'))).Mounts(this.h.scene(), this.h.cast, this.h.look); await this.mounts.load(kind); }
  fire(x: number, y: number, z: number) { this.looks.burst(x, y, z); }
  /** Every picture, with the thing you sit on. */
  mounted(m: Mount | null, dt: number) {
    const k = m && m.kind !== 'carpet' ? m.kind : null, R = this.h.rig(); if (k !== this.on) { this.on = k; this.mounts?.hide(); R.bare = !!k; R.body(k ? SIZE[k] : null); if (!k) this.hush(); } if (!m || !k || !this.mounts) return;
    const c = m.car, f = m.flight; R.bare = true; if (this.h.close() && !this.h.foot()) this.h.outside(); /* Gangster mode draws the car itself */ const E = this.h.actors().extra; if (E) E.cars = E.cars.filter(q => Math.hypot(q.x - c.x, q.y - c.y) > 1.2);
    if (k === 'camel') { m.dark(); const w = this.h.scene().world; this.mounts.walk({ x: c.x, y: c.y, z: c.z, h: c.heading, v: c.vx }, dt, this.h.foot(), (x, y) => w.surface(x, y, c.z + .4).z); return; }
    if (!f) return; this.mounts.fly({ x: c.x, y: c.y, z: c.z, h: c.heading, nose: f.nose, lean: f.lean, rev: f.rev, high: !f.down }, dt); this.sound(f.rev, Math.hypot(f.u, f.vz));
    if (f.rev > .7 && f.over < 13 && (this.dustT -= dt) < 0) { this.dustT = .09; const a = Math.random() * 6.28, r = 3 + Math.random() * 4; this.h.burst(f.floor.on === 'water' ? 'water' : 'stone', c.x + Math.cos(a) * r, c.y + Math.sin(a) * r, f.floor.z + .5, Math.round(3 + 5 * (1 - f.over / 13))); }
  }
  private sound(rev: number, v: number) { const b = this.h.bus(); if (!b) return; const r = this.rotor ??= rotorOf(b.c, dull(b.c), b.out), t = b.c.currentTime; r.g.gain.setTargetAtTime(.34 * rev * rev * (this.h.foot() ? .7 : 1), t, .15); r.f.frequency.setTargetAtTime(330 + 260 * rev + v * 4, t, .2); }
  hush() { const b = this.h.bus(); if (b && this.rotor) this.rotor.g.gain.setTargetAtTime(0, b.c.currentTime, .15); }
  frame(dt: number) { this.looks.frame(dt, id => cheats.on(id), cheats.any); }
  look(dt: number, a: Omit<Aim, 'size'>) { return cheats.any && this.looks.look(dt, id => cheats.on(id), { ...a, size: this.h.foot() ? 2.6 : this.on ? SIZE[this.on].len : this.h.rig().model?.dims.length ?? 4.7 }); }
}
