/** How the codes change the car: a copy of its numbers, made anew when the car or the codes change. The numbers of the real cars stay as they are. No renderer. */
import type { Drive } from '../drive';
import type { VehicleSpec } from '../../core/vehicle';
import { garageCeiling } from '../../core/garage';
import { wetAt, type Wet } from '../../core/water';
import type { World } from '../../core/world';
import type { CodeId } from './store';

type On = (id: CodeId) => boolean; /** no car jumps higher than this under a roof */ const TALL = 1.7;
/** m/s up when the horn is pressed, and how much of the weight is left with LOWGRAVITY */ export const HOP = 6.2, LIGHT_PULL = .24;
/** A car with these codes. TURBO doubles the engine, so its tyres and its limit go along with it. */
export function tuned(s: VehicleSpec, on: On): VehicleSpec {
  const t = on('TURBO'), g = on('GLUE'), d = on('DRIFTKING'), k = on('TANKCAR'); if (!t && !g && !d && !k) return s;
  return { ...s, ...(t ? { powerKw: s.powerKw * 2, torque: s.torque * 2, vmax: Math.round(s.vmax * 1.3), drive: 'awd' as const } : {}), grip: s.grip * (t ? 1.35 : 1) * (g ? 2.1 : d ? .55 : 1), ...(g ? { cgh: s.cgh * .5, brake: s.brake * 1.6 } : {}), ...(d ? { maxSteer: s.maxSteer * 1.15, drive: 'rwd' as const, front: .47, loose: .4 } : {}), ...(k ? { strength: 1e6 } : {}) };
}
/** Keeps the car of a drive as the codes say. */
export class Tune {
  private base: VehicleSpec | null = null; private made: VehicleSpec | null = null; private key = ''; private worst = 1; private lid: { w: World; bed: World['bed'] } | null = null;
  /** Every picture, before the car moves. tc = the setting of the player for the wheels that spin. */
  step(d: Drive, on: On, tc: boolean) {
    const c = d.car, key = (['TURBO', 'GLUE', 'DRIFTKING', 'TANKCAR'] as const).filter(on).join(); if (c.spec !== this.made) { this.base = c.spec; this.key = ''; }
    if (key !== this.key) { this.key = key; this.made = tuned(this.base!, on); c.spec = this.made; }
    if (c.assists.tc !== (tc && !on('DRIFTKING'))) c.assists = { ...c.assists, tc: tc && !on('DRIFTKING') };
    if (on('TANKCAR')) { this.worst = Math.min(this.worst, c.damage); if (c.damage > this.worst || d.burn.t >= 0) { c.damage = this.worst; d.burn.t = d.burn.blown = -1; } } else this.worst = 1;
    c.pull = d.wrecks.pull = on('LOWGRAVITY') ? LIGHT_PULL : 1; this.water(d, on('SEABREEZE'));
    if (c.airborne && !d.fly) { const top = garageCeiling(d.o.world, c.x, c.y, c.z); if (top !== null && c.z > top - TALL) { c.z = top - TALL; if (c.vz > 0) c.vz = 0; } }
  }
  /** SEABREEZE: the ground under water is the water itself. */
  private water(d: Drive, on: boolean) {
    const w = d.o.world; if (this.lid && (!on || this.lid.w !== w)) { this.lid.w.bed = this.lid.bed; this.lid.w.firm = false; this.lid = null; } if (!on || this.lid) return;
    const q: Wet = { level: 0, bed: 0 }; this.lid = { w, bed: w.bed }; w.firm = true; w.bed = (x, y) => wetAt(w, x, y, q)?.level ?? null; const A = d.afloat; if (A.on) { const z = A.level; A.clear(); d.car.z = z; d.car.vz = d.car.pitch = d.car.roll = 0; d.car.power = d.burn.power(d.car.damage); }
  }
  /** All as it was. */
  end(d: Drive | null, tc: boolean) { if (this.lid) { this.lid.w.bed = this.lid.bed; this.lid.w.firm = false; this.lid = null; } if (d) { const c = d.car; if (this.base && c.spec === this.made) c.spec = this.base; c.pull = d.wrecks.pull = 1; if (c.assists.tc !== tc) c.assists = { ...c.assists, tc }; } this.base = this.made = null; this.key = ''; this.worst = 1; }
}
/** How hard the keys pull at the wheel: with more grip they may ask for more, and a slide wants a quick hand. */
export const hand = (on: On) => on('GLUE') ? 1.8 : on('DRIFTKING') ? 1.4 : 1;
/** GARAGE: no dent, no fire, no water in the engine. */
export function mend(d: Drive) { const c = d.car; d.burn.t = d.burn.blown = -1; c.damage = 0; c.contacts.length = 0; if (d.afloat.on) d.fished(); c.power = 1; }
/** HOPHOP. Only from the ground. */
export function hop(d: Drive): boolean { const c = d.car; if (c.airborne || d.afloat.on || c.vz > 1.5) return false; c.z += .42; c.vz = HOP; c.airborne = true; return true; }
