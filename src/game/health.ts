/** Your health, one value for every mode in which you walk or drive freely. It comes back by itself after some quiet seconds. No renderer, no clock. */
import { cheats } from './cheats/store';

export const FULL = 100, /** seconds without a hit until it heals */ QUIET = 6, /** points a second */ HEAL = 22, /** under this the bar beats slowly */ LOW = 25, /** what a karak or a bottle of water gives back at once */ DRINK = 50;
/** What a blow takes: of a passer-by, of an officer, and the share that comes through a guard. */
export const TAKES = { fist: 11, officer: 14, through: .2, /** in the middle of a blast */ blast: 130, /** points a second at a burning car */ fire: 26, /** without strength in the water */ air: 9, /** in the noon heat, after the second warning */ heat: 1.25 } as const;
/** Who swims without strength in the open city keeps this much: you are pulled out there. */ export const KEEP = 12;
/** From which side of the picture: 0 = from everywhere. */
export type Side = 'top' | 'right' | 'bottom' | 'left' | 'all';
/** What the screen shows of it. n goes up with each hit that is worth a red edge. */
export interface Vital { v: number; n: number; side: Side; /** it comes back now */ up: boolean; /** strength of a swimmer 0 to 100, -1 = on dry land */ breath: number; /** hands up in front of you */ guard: boolean; /** something to drink here */ drink: 'karak' | 'water' | null; price: number }
export class Health {
  v = FULL; since = 99; /** hits that were felt */ n = 0; /** where the last one came from: a way on the map, null = from everywhere */ from: number | null = null; private sum = 0;
  /** True when this was the last blow. from = the way on the map from you to what has hit you. */
  hit(n: number, guard = false, from: number | null = null): boolean {
    if (this.v <= 0 || !(n > 0) || cheats.on('NOKHALAS')) return false; const k = n * (guard ? TAKES.through : 1); this.since = 0; this.v = Math.max(0, this.v - k); /* fire takes a little in each picture: one red edge for some points together */ if ((this.sum += k) >= 6 || k >= 1.5) { this.sum = 0; this.n++; this.from = from; } return this.v <= 0;
  }
  step(dt: number) { this.since += dt; if (this.heals) this.v = Math.min(FULL, this.v + HEAL * dt); }
  get heals() { return this.v > 0 && this.since > QUIET && this.v < FULL; }
  /** Something to drink. */ lift(n: number) { if (this.v > 0) this.v = Math.min(FULL, this.v + n); }
  full() { this.v = FULL; this.since = 99; this.sum = 0; this.from = null; }
}
/** Which edge of the picture is red: yaw = the way the eye looks. */
export function sideOf(from: number | null, yaw: number): Side { if (from === null) return 'all'; const a = Math.atan2(Math.sin(from - yaw), Math.cos(from - yaw)), q = Math.PI / 4; return Math.abs(a) <= q ? 'top' : Math.abs(a) >= 3 * q ? 'bottom' : a > 0 ? 'left' : 'right'; }
/** A crash in the car at v m/s, end = the speed that ends it. Belt and bags take the small ones. */
export const crashHurt = (v: number, end: number) => v < 8 ? 0 : v >= end ? FULL : Math.min(1, (v - 8) / (end - 8)) ** 1.4 * FULL;
/** Coming down hard: in the car, and on your own feet. */
export const dropHurt = (v: number, end: number) => v < end * .55 ? 0 : v >= end ? FULL : Math.min(1, (v - end * .55) / (end * .45)) * FULL; /** m/s, about 11 m high */ export const FEET = 14.5;
