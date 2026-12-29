/** How a car comes to the terrace and leaves it: it drives off, the next one rolls in and stands. The disc under it turns slowly, and with the hand. Pure, so it has tests. */
export const HALL = { /** s */ out: .2, in: .6, /** metres */ gone: 11, from: 9.5, /** radians a second */ idle: .16, /** s without a hand before it turns again */ rest: 2.2 };
const ease = (k: number) => 1 - (1 - k) ** 3;

export class Hall<T = unknown> {
  /** angle of the disc */ turn = 0; private want = 0; private still = 0; /** metres ahead of its place */ shift = 0; /** m/s, for the wheels */ speed = 0;
  private phase: 'stand' | 'out' | 'empty' | 'in' = 'stand'; private t = 0; private next: T | null = null; /** a car stands or moves here */ get seen() { return this.phase !== 'empty'; }
  /** true once, when the new car stands */ arrived = false;
  /** Another car was chosen. It is not here yet, the old one goes at once. */
  leave() { this.next = null; if (this.phase === 'stand' || this.phase === 'in') { this.phase = 'out'; this.t = 0; } }
  /** The chosen car is loaded. */
  bring(car: T) { this.next = car; if (this.phase === 'stand') { this.phase = 'empty'; } }
  /** Whoever waits comes at once, without a show. */
  flush(set: (car: T) => void) { const n = this.next; this.next = null; this.phase = 'stand'; this.shift = this.speed = 0; if (n) set(n); }
  drag(dx: number) { this.want += dx * .0062; this.still = 0; }
  /** The front to the eye again. */ home() { this.turn = this.want = this.still = 0; }
  step(dt: number, o: { calm: boolean; idle: boolean }, set: (car: T) => void) {
    this.arrived = false; const was = this.shift; this.t += dt;
    if (o.calm && this.next) { this.flush(set); this.arrived = true; } else if (o.calm && this.phase === 'out') { this.phase = 'stand'; }
    if (this.phase === 'out') { const k = Math.min(1, this.t / HALL.out); this.shift = HALL.gone * k * k; if (k === 1) { this.phase = 'empty'; } }
    if (this.phase === 'empty' && this.next) { const n = this.next; this.next = null; set(n); this.phase = 'in'; this.t = 0; this.turn = this.want = 0; this.shift = -HALL.from; this.speed = HALL.from * 3 / HALL.in; this.still = 0; return; }
    if (this.phase === 'in') { const k = Math.min(1, this.t / HALL.in); this.shift = -HALL.from * (1 - ease(k)); if (k === 1) { this.phase = 'stand'; this.shift = 0; this.arrived = true; } }
    this.speed = dt > 0 && this.phase !== 'empty' ? (this.shift - was) / dt : 0; this.still += dt; if (o.idle && !o.calm && this.phase === 'stand' && this.still > HALL.rest) this.want += HALL.idle * Math.min(1, this.still - HALL.rest) * dt; this.turn += (this.want - this.turn) * (1 - Math.exp(-dt * 9));
  }
}
