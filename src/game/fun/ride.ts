/**
 * How calm a ride is. Pure. Speed never helps: only hard braking, hard pulling away, sharp turns, a bump and driving above the limit count,
 * and all of them count against you. A passenger rates the ride with it, the coffee in the cup spills by it.
 */
export const RIDE = { /** m/s² that a passenger and a cup take without a word */ calm: 2.5, /** a jolt begins here and ends below calm */ jolt: 3.6, /** share of the cup lost per second and m/s² above calm, in percent */ spill: 7, /** percent lost in a bump */ crash: 30, /** km/h over the limit that still count as calm */ over: 15 };

export class Ride {
  /** percent of coffee in the cup */ cup = 100; jolts = 0; crashes = 0; /** seconds well above the limit */ fast = 0;
  /** what the car does now, m/s², smoothed */ a = 0; private was: number | null = null; private along = 0; private high = false; private hit = 0;
  /** v = speed along the car in m/s, yaw = turn rate in radians a second, limit in km/h, 0 = unknown */
  step(dt: number, v: number, yaw: number, limit = 0) {
    if (dt <= 0) return; const raw = this.was === null ? 0 : (v - this.was) / dt; this.was = v; this.hit = Math.max(0, this.hit - dt);
    // Nothing brakes that hard: the car ran into something (or was put back on the road, which starts from standing and counts nothing).
    if (raw < -18 && v !== 0) this.bump();
    const k = Math.min(1, dt / .2); this.along += (Math.max(-12, Math.min(12, raw)) - this.along) * k;
    this.a = Math.hypot(this.along, v * yaw);
    if (!this.high && this.a > RIDE.jolt) { this.high = true; this.jolts++; } else if (this.high && this.a < RIDE.calm) this.high = false;
    this.cup = Math.max(0, this.cup - Math.max(0, this.a - RIDE.calm) * RIDE.spill * dt);
    if (limit > 0 && Math.abs(v) * 3.6 > limit + RIDE.over) this.fast += dt;
  }
  /** A crash. Two within a second are one. */
  bump() { if (this.hit > 0) return; this.hit = 1; this.crashes++; this.cup = Math.max(0, this.cup - RIDE.crash); }
  /** 1 to 5 */
  stars() { return Math.max(1, Math.min(5, Math.round(5 - this.jolts * .35 - this.crashes * 1.5 - Math.min(2, this.fast / 8)))); }
}
