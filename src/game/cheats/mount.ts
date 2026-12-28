/** CHOPPER, CARPET and SHIPOFSAND: they take the place of your car in the drive, so the map, the camera, the city that loads and the way in and out are those of a car. */
import { airOf, CARPET, Flight, HELI, type Stick } from '../../core/flight';
import { SPECS, type Controls, type VehicleSpec } from '../../core/vehicle';
import type { Drive } from '../drive';

const P = SPECS.patrol;
/** A helicopter is a car with an own name that never drives. */ export const HELI_SPEC: VehicleSpec = { ...P, id: 'cheat_heli', length: 9.6, width: 2.6, wheelbase: 4, mass: 2300 };
/** Slow, and good on sand. */ export const CAMEL_SPEC: VehicleSpec = { ...P, id: 'cheat_camel', ev: true, length: 2.7, width: .95, wheelbase: 1.5, track: .6, mass: 620, powerKw: 7, torque: P.torque * .16, vmax: 14, maxSteer: 1.1, spring: P.spring * .25, damper: P.damper * .25, cda: .4 };
const NONE: Controls = { steer: 0, throttle: 0, brake: 0, handbrake: true };
export type MountKind = 'heli' | 'carpet' | 'camel';
export class Mount {
  readonly flight: Flight | null; readonly spec: VehicleSpec | null; /** the place was given back to the car */ over = false; private was = 0; private leaving = false; private coming = false; private stick: Stick = { ahead: 0, turn: 0, up: 0 };
  constructor(readonly kind: MountKind, private d: Drive, /** Space, Shift and the buttons on the screen: -1 to 1 */ private climb: () => number) {
    const c = d.car; this.spec = kind === 'heli' ? HELI_SPEC : kind === 'camel' ? CAMEL_SPEC : null; if (this.spec) c.spec = this.spec; if (d.afloat.on) { c.z = d.afloat.level; d.afloat.clear(); } this.flight = kind === 'camel' ? null : new Flight(kind === 'heli' ? HELI : CARPET, airOf(d.o.world), c.x, c.y, c.z, c.heading); this.was = c.heading;
    if (this.flight) d.fly = { step: (dt, raw) => this.step(dt, raw, true), high: () => this.high };
  }
  /** A camel has no lamps. */ dark() { this.d.lights = 'off'; } get car() { return this.d.car; }
  /** Not on the ground. On a roof or on water nobody gets out. */
  get high() { const f = this.flight; return !!f && (!f.down || f.floor.on !== 'ground'); }
  /** It comes down from the sky to you. */ come() { const f = this.flight, c = this.d.car; if (!f) return; f.move(c.x, c.y, c.z, c.heading); f.z = c.z += 34; f.rev = 1; this.was = c.heading; this.coming = true; }
  private down(dt: number) { const f = this.flight!, c = this.d.car, l = f.floor.z; f.rev = 1; f.vz = -Math.min(9, 1 + (f.z - l) * .5); f.z = Math.max(l, f.z + f.vz * dt); c.z = f.z; c.vx = c.vy = c.vz = 0; if (f.z <= l + .01) { f.vz = 0; this.coming = false; } }
  step(dt: number, raw: Controls, crew: boolean) {
    if (this.coming) { this.down(dt); return; }
    const f = this.flight!, c = this.d.car, s = this.stick; if (Math.abs(c.x - f.x) + Math.abs(c.y - f.y) + Math.abs(c.z - f.z) > .05 || Math.abs(c.heading - this.was) > .02) f.move(c.x, c.y, c.z, c.heading); if (this.kind === 'heli') f.damage = c.damage; s.turn = crew ? -raw.steer : 0; const up = crew ? this.climb() : 0;
    if (this.kind === 'heli') { s.ahead = crew ? raw.throttle - raw.brake : 0; s.up = up; }
    else { /* gas climbs and goes, brake sinks. Without either it glides on, a little slower each second */ s.ahead = raw.throttle > .05 ? raw.throttle : raw.brake > .05 ? Math.max(0, f.u / CARPET.top - raw.brake * .3) : Math.max(0, f.u / CARPET.top * .985); s.up = this.leaving ? -1 : up || raw.throttle * .55 - raw.brake; if (this.leaving) s.ahead = 0; }
    f.step(dt, s, crew); c.x = f.x; c.y = f.y; c.z = f.z; c.heading = this.was = f.h; c.vx = f.u; c.vy = 0; c.vz = f.vz; c.yaw = f.yaw; c.airborne = false; c.steer = f.yaw * .35; c.ax = 0; c.pitch = this.kind === 'carpet' ? f.nose * .8 : 0; c.roll = this.kind === 'carpet' ? f.lean : 0; if (this.kind === 'heli') c.damage = Math.max(0, Math.min(.88, f.damage));
    if (f.knock) { this.d.events.push({ t: 'impact', speed: f.knock, kind: 'building', x: c.x, y: c.y }); f.knock = 0; } if (this.leaving && f.down) this.end();
  }
  /** Somebody else has the car now: it goes on from where it is. */
  drop() { if (this.over) return; this.over = true; this.d.fly = null; }
  /** Every picture while nobody sits in it: the rotor runs down. */
  rest(dt: number) { if (this.flight && dt > 0) this.step(Math.min(dt, .05), NONE, false); }
  /** The code is off: down first, so that the car does not fall. */
  leave() { if (!this.flight || this.flight.down) this.end(); else this.leaving = true; }
  end() { if (this.over) return; this.over = true; const d = this.d, c = d.car; d.fly = null; if (this.flight) { const z = this.flight.floor.z; c.vx = c.vy = c.vz = c.yaw = c.pitch = c.roll = 0; c.place(c.x, c.y, c.heading, z); } }
}
