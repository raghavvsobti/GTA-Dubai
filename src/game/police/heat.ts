/** The heat: what starts it, what raises it, how it cools down. Knows no roads and no cars, so every rule can be tested alone. */
import type { HeatState, Why } from './types';

/** seconds of the cool down for level 1 to 5 */ export const COOL = [0, 15, 25, 40, 60, 90] as const;
/** AED for being caught */ export const FINE = [0, 200, 500, 1000, 2000, 4000] as const;
/** seconds without anybody who sees you until the search begins */ export const LOST_AFTER = 3;
/** seconds that the picture of the end stays, and when the car is moved */ export const CAUGHT_S = 4.4, MOVED_AT = 3, FREE_S = 5;
/** seconds at speed that raise the heat to level 2, and to level 3 */ const LONG = [0, 55, 70], FAST = 15;
export type Level = 0 | 1 | 2 | 3 | 4 | 5;
export type HeatEvent = 'called' | 'start' | 'level' | 'search' | 'seen' | 'caught' | 'lost' | 'broken';

export class Heat {
  level: Level = 0; state: HeatState = 'none'; why: Why = ''; /** seconds in this state */ t = 0; /** seconds of the chase, and metres */ time = 0; metres = 0; /** cool down, 0 to 1 */ cool = 0; /** highest level that is allowed: 2 when calm */ max: Level = 5;
  private left = 0; private gone = 0; private long = 0; private halved = false; private ramT = 0; private wait = 0; /** somebody has come to the place */ arrived = false;
  constructor(private tell: (e: HeatEvent, level: Level) => void) {}
  get on() { return this.state === 'called' || this.state === 'chase' || this.state === 'search'; }
  private go(s: HeatState) { this.state = s; this.t = 0; }
  private begin(why: Why, l: Level) { this.why = why; this.level = Math.min(l, this.max) as Level; this.time = this.metres = this.long = this.gone = this.cool = 0; this.halved = false; this.ramT = 0; }
  /** Police has seen it itself. */
  seenDoing(why: Why) { if (this.state === 'chase' || this.state === 'search') { if (why === 'person') this.raise('person', 3); return; } if (this.state !== 'none' && this.state !== 'called') return; this.begin(why, 1); this.arrived = true; this.go('chase'); this.tell('start', this.level); }
  /** Somebody calls the police: they come later. */
  call(why: Why, rnd: number) { if (this.on) { if (this.state !== 'called' && why === 'person') this.raise('person', 3); return; } if (this.state !== 'none') return; this.begin(why, 1); this.level = 0; this.wait = 6 + rnd * 4; this.arrived = false; this.go('called'); this.tell('called', 0); }
  /** One level more, up to `most`. */
  raise(why: Why, most = 5): boolean { if (!this.on || this.state === 'called' || this.level >= Math.min(most, this.max)) return false; this.level = this.level + 1 as Level; this.why = why; this.long = 0; this.tell('level', this.level); if (this.state === 'search') this.restart(); return true; }
  /** You have driven into a police car. A row of touches counts once. */
  rammed() { if (this.ramT > 0) return; this.ramT = 8; if (this.state === 'none' || this.state === 'called') { this.seenDoing('police'); return; } this.raise('police'); }
  broke() { this.tell('broken', this.level); this.raise('block'); }
  private restart() { this.left = COOL[this.level]; this.cool = 0; this.halved = false; }
  /** You sit in another car and nobody saw the change: the rest falls to a third. */
  otherCar() { if (this.state === 'search') this.left /= 3; }
  /** One step: does a unit see you, are you inside the zone, how fast are you? */
  step(dt: number, seen: boolean, inside: boolean, v: number) {
    if (this.state === 'none') return; this.t += dt; this.ramT -= dt;
    if (this.state === 'caught') { if (this.t > CAUGHT_S) this.end(); return; } if (this.state === 'lost') { if (this.t > FREE_S) this.end(); return; }
    if (this.state === 'called') { if (this.t < this.wait) return; this.level = 1; this.restart(); this.go('search'); this.tell('start', 1); return; }
    this.time += dt; this.metres += v * dt;
    if (this.state === 'chase') {
      this.gone = seen ? 0 : this.gone + dt; if (v > FAST) this.long += dt; const q = LONG[this.level] ?? 0; if (q && this.long > q) this.raise('long', 3);
      if (this.gone > LOST_AFTER) { this.restart(); this.go('search'); this.tell('search', this.level); } return;
    }
    if (seen) { this.arrived = true; this.gone = 0; this.cool = 0; this.go('chase'); this.tell('seen', this.level); return; }
    // The clock waits for the first car after a call, but not for ever.
    if (!this.arrived && this.t < 25) return; if (!inside && !this.halved && this.arrived) { this.halved = true; this.left /= 2; }
    this.left -= dt; this.cool = Math.max(this.cool, Math.min(1, 1 - this.left / COOL[this.level])); if (this.left <= 0) { this.cool = 1; this.go('lost'); this.tell('lost', this.level); }
  }
  catch() { if (this.state !== 'chase') return; this.go('caught'); this.tell('caught', this.level); }
  /** Quiet end. */ end() { this.state = 'none'; this.level = 0; this.t = this.cool = 0; this.why = ''; this.arrived = false; }
  /** Goes on after a change of the car. */ keep() { return { level: this.level, state: this.state, why: this.why, t: this.t, time: this.time, metres: this.metres, cool: this.cool, left: this.left, gone: this.gone, long: this.long, halved: this.halved, wait: this.wait, arrived: this.arrived }; }
  take(k: ReturnType<Heat['keep']>) { Object.assign(this, k); }
}
export const fineOf = (level: number, money: number) => Math.max(0, Math.min(money, FINE[level] ?? 0));
