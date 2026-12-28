/** Things on two wheels: five of our own design, how they drive (numbers for vehicle.ts), and what a car does not do: lean into a bend, lift the front wheel, throw the rider. No renderer. */
import type { VehicleSpec } from './vehicle';

export type BikeId = 'bike_sport' | 'bike_tour' | 'bike_scooter' | 'bike_cargo' | 'bike_pedal';
/** lift: push forwards from which the front wheel comes up, m/s2, 0 = never. falls: speed of a hit that throws the rider, m/s. most: deepest lean, radians. */
export interface BikeRow { id: BikeId; name: string; lift: number; falls: number; most: number; height: number; zeroTo100: number; hp: number; price: number; spec: VehicleSpec }
const G = 9.81, base = { cgh: .58, front: .5, track: .5, brake: 1, grip: 1.12, maxSteer: .6, spring: 9000, damper: 1500, eff: .9, drive: 'rwd' as const, strength: .6, sandy: 1.15, cda: .42 };
const row = (id: BikeId, name: string, lift: number, falls: number, most: number, height: number, zeroTo100: number, price: number, s: Omit<VehicleSpec, 'id' | keyof typeof base> & Partial<VehicleSpec>): BikeRow => ({ id, name, lift, falls, most, height, zeroTo100, price, hp: Math.round(s.powerKw / .7355), spec: { ...base, ...s, id } });
/** Every weight is with the rider. The names are made up, the numbers are what such a machine usually has. */
export const BIKES: readonly BikeRow[] = [
  row('bike_sport', 'Shihab 900', 6.3, 6, .92, 1.18, 3.6, 72000, { mass: 285, wheelbase: 1.42, length: 2.06, width: .74, wheelR: .31, powerKw: 92, torque: 96, redline: 11200, gears: [2.6, 2, 1.62, 1.36, 1.17, 1.03], final: 5.3, vmax: 232, grip: 1.24, cda: .34, brake: 1.1, cgh: .6 }),
  row('bike_tour', 'Rihla 1200', 6.9, 6.5, .75, 1.38, 4.6, 84000, { mass: 375, wheelbase: 1.55, length: 2.24, width: .92, wheelR: .32, powerKw: 78, torque: 118, redline: 8200, gears: [2.7, 1.95, 1.5, 1.22, 1.03, .9], final: 4.7, vmax: 192, grip: 1.12, cda: .5 }),
  row('bike_scooter', 'Farasha 125', 0, 5, .6, 1.2, 0, 9500, { mass: 205, wheelbase: 1.34, length: 1.88, width: .7, wheelR: .235, powerKw: 11.5, torque: 15, redline: 9000, gears: [3, 2.2, 1.65, 1.3, 1.05], final: 7.6, vmax: 102, grip: 1.02, cgh: .5 }),
  row('bike_cargo', 'Naql 150', 0, 5.5, .6, 1.3, 0, 7800, { mass: 235, wheelbase: 1.32, length: 2, width: .78, wheelR: .3, powerKw: 12, torque: 15.5, redline: 8800, gears: [3, 2.05, 1.5, 1.18, .98], final: 9.6, vmax: 100, grip: 1.02, cda: .55 }),
  row('bike_pedal', 'Hawa', 0, 4.2, .5, 1.05, 0, 900, { mass: 92, wheelbase: 1.06, length: 1.72, width: .58, wheelR: .34, powerKw: .75, torque: 6, redline: 16000, gears: [1], final: 9, ev: true, vmax: 34, grip: .95, cda: .5, brake: .75, cgh: .75, strength: 3 }),
];
const BY = new Map<string, BikeRow>(BIKES.map(b => [b.id, b]));
export const bikeRow = (id: string) => BY.get(id);
/** The three of the car choice; the others belong to the street. */
export const CHOICE: readonly BikeId[] = ['bike_sport', 'bike_tour', 'bike_scooter'];
/** Which of ours is ridden when one of the street is taken. The small standing scooter is not for this. */
const STREET: Record<string, BikeId> = { bike_touring: 'bike_tour', bike_delivery: 'bike_cargo', cyclist: 'bike_pedal' };
export const bikeOf = (model: string): BikeId | undefined => STREET[model];

export interface BikeIn { v: number; yaw: number; ax: number; throttle: number; air: boolean; /** hardest new contact, m/s */ hit: number }
/** How the bike hangs in the air, 120 or fewer times a second. */
export class BikeState {
  /** radians, + = to the left */ lean = 0; /** front wheel up, radians */ nose = 0; private nv = 0; /** it lies on its side */ down = false; /** which side it lies on */ side: 1 | -1 = 1; /** 0 = feet on the pegs, 1 = a foot on the ground */ foot = 1; /** turn of the cranks of a bicycle */ crank = 0;
  constructor(readonly row: BikeRow) {}
  /** Returns the speed of the hit that throws you, or 0. */
  step(dt: number, q: BikeIn): number {
    const R = this.row, v = Math.abs(q.v); this.down = false;
    // The mass has to stand over the line between tyre and push: the angle follows from speed and turn alone.
    const want = v < 1.2 ? 0 : Math.max(-R.most, Math.min(R.most, Math.atan(q.v * q.yaw / G) * 1.08)); this.lean += (want - this.lean) * (1 - Math.exp(-dt * (4.5 + Math.min(5, v * .3)))); if (Math.abs(want) > .08) this.side = want > 0 ? 1 : -1;
    // Full power against the weight on the front wheel. It comes up, hangs, and goes down again when the push fades.
    const up = R.lift && q.throttle > .92 && q.v > 1.5 && !q.air && Math.abs(this.lean) < .3 ? Math.max(0, Math.min(.5, (q.ax - R.lift) * .3)) : 0; this.nv += ((up - this.nose) * 26 - this.nv * 8) * dt; this.nose = Math.max(0, this.nose + this.nv * dt); if (!this.nose && this.nv < 0) this.nv = 0;
    this.foot += ((v < .9 ? 1 : 0) - this.foot) * (1 - Math.exp(-dt * 7)); if (q.throttle > .05) this.crank = (this.crank + q.v * dt * .9) % (Math.PI * 2);
    if (q.hit < R.falls) return 0; this.fall(); return q.hit;
  }
  fall() { this.down = true; this.nose = this.nv = 0; this.lean = 0; }
}
/** Lean of a bike that nobody rides: on its stand, or on its side. */
export const restLean = (s: BikeState) => s.down ? s.side * 1.32 : .16;
