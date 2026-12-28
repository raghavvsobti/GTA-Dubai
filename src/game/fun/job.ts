/** The things to do in Explore Dubai. Pure: no map, no picture. Nothing here has a rule or a fine, and nothing pays more for being quick. */
import { bayState } from '../drive';
import { Ride } from './ride';

export type Kind = 'fare' | 'parcel' | 'park' | 'cup';
/** A point of the map with its names: x, y, English, Arabic, Hindi. */
export type Point = [x: number, y: number, en: string, ar: string, hi: string];
export interface Spot {
  id: string; k: Kind; /** where the job begins: the kerb to stop at, or the middle of the bay */ x: number; y: number;
  /** direction of the road, or of the bay, radians */ h: number; /** size of the bay */ w?: number; l?: number;
  /** the street or district it is in */ at: [en: string, ar: string, hi: string]; /** `at` is the name of the real cafe in front of which the cup waits */ shop?: 1;
  /** where it goes, in order */ to: Point[]; /** metres of the way, a calm drive takes 1 to 4 minutes */ m: number;
}
export const STOP = { /** metres from the point that still count */ near: 18, /** seconds the car stands */ hold: 1.2, /** m/s */ still: .5, bay: 1.5, /** degrees that count as straight in a bay */ straight: 5 };

const five = (n: number) => Math.round(n / 5) * 5;
/** The pay of a job without the part for care. */
export const basePay = (s: Pick<Spot, 'k' | 'm'>) => s.k === 'park' ? 35 : five((s.k === 'parcel' ? 40 : 30) + s.m / 1000 * 20);
/** The most a job can pay, care included. */
export const topPay = (s: Pick<Spot, 'k' | 'm'>) => basePay(s) + extra(s, 1);
const extra = (s: Pick<Spot, 'k' | 'm'>, share: number) => Math.round((s.k === 'park' ? 15 : s.k === 'parcel' ? 20 : basePay(s) * (s.k === 'cup' ? 1 : .6)) * share);

export interface Done { pay: number; base: number; care: number; /** the same job once before: it pays a quarter */ again: boolean; stars?: number; /** percent of coffee left */ cup?: number; straight?: boolean; jolts: number }
export interface Car { x: number; y: number; h: number; /** m/s along the car */ v: number; yaw: number; len: number; wid: number; /** km/h, 0 unknown */ limit: number }
export type JobEvent = { t: 'loaded' } | { t: 'leg'; n: number } | { t: 'spilt' } | { t: 'done'; result: Done };

/** One job, from "drive there" to the pay. */
export class Job {
  phase: 'go' | 'carry' | 'done' | 'spilt' = 'go'; leg = 0; ride = new Ride(); hold = 0;
  /** for the parking panel of the drive screen */ bay: { dist: number; angle: number; inside: boolean; hold: number } | null = null;
  constructor(readonly spot: Spot, readonly again: boolean) {}
  /** Where to drive now. */
  get target(): { x: number; y: number } { return this.phase === 'go' ? this.spot : { x: this.spot.to[this.leg][0], y: this.spot.to[this.leg][1] }; }
  bump() { if (this.phase === 'carry') this.ride.bump(); }
  step(dt: number, c: Car): JobEvent | null {
    const s = this.spot; if (this.phase === 'done' || this.phase === 'spilt') return null;
    if (s.k === 'park') {
      const q = bayState({ x: s.x, y: s.y, h: s.h, w: s.w!, l: s.l! }, c.x, c.y, c.h, c.len, c.wid), deg = Math.abs(q.angle * 180 / Math.PI);
      this.hold = q.inside && Math.abs(c.v) < STOP.still ? this.hold + dt : 0; this.bay = q.dist < 30 ? { dist: q.dist, angle: deg, inside: q.inside, hold: Math.min(100, this.hold / STOP.bay * 100) } : null;
      return this.hold >= STOP.bay ? this.finish(deg <= STOP.straight ? 1 : 0, { straight: deg <= STOP.straight }) : null;
    }
    if (this.phase === 'carry') {
      this.ride.step(dt, c.v, c.yaw, c.limit);
      if (s.k === 'cup' && this.ride.cup <= 0) { this.phase = 'spilt'; return { t: 'spilt' }; }
    }
    const t = this.target; this.hold = Math.abs(c.v) < STOP.still && Math.hypot(c.x - t.x, c.y - t.y) < STOP.near ? this.hold + dt : 0;
    if (this.hold < STOP.hold) return null; this.hold = 0;
    if (this.phase === 'go') { this.phase = 'carry'; this.ride = new Ride(); return { t: 'loaded' }; }
    if (this.leg + 1 < s.to.length) return { t: 'leg', n: ++this.leg };
    const r = this.ride;
    return s.k === 'fare' ? this.finish((r.stars() - 1) / 4, { stars: r.stars() }) : s.k === 'cup' ? this.finish(r.cup / 100, { cup: Math.round(r.cup) }) : this.finish(r.jolts || r.crashes ? 0 : 1, {});
  }
  private finish(care: number, more: Partial<Done>): JobEvent {
    this.phase = 'done'; this.bay = null; const share = this.again ? .25 : 1, base = Math.round(basePay(this.spot) * share), bonus = Math.round(extra(this.spot, care) * share);
    return { t: 'done', result: { pay: base + bonus, base, care: bonus, again: this.again, jolts: this.ride.jolts, ...more } };
  }
}
/** Entry of a finished job in profile.discovered. That list merges between devices as a union. */
export const jobKey = (id: string) => `job:${id}`;
