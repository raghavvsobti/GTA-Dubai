import type { Weather } from '../api';
import { hourAt, newSky, nextHour, readSky, seedOf, type SkyState } from './clock';
import { KIND, mixed, steady, steadyWet, weatherAt, wetAt, wetStep, type Now } from './weather';

/** The settings that matter here. */
export interface SkyWish { weather: Weather | 'auto'; time: number; timeFlow: boolean }
/** A sky that belongs to a mission, a lesson or a scene. */
export interface Fixed { weather?: Weather; hour?: number; /** the hour runs on from there with the pace of the world clock, for a story that drives into the night */ runs?: boolean }
/** One flash. az = direction in radians, dist = metres, power 0 to 1. The thunder follows with the speed of sound. */
export interface Flash { az: number; dist: number; power: number }
export const SOUND = 343;
/** Seconds in which another choice in the settings takes over during a drive. */
const TURN = 8;

/** Clock, weather and wet roads of one player. Holds no renderer, so tests run it. */
export class WorldSky {
  t = newSky().t; seed = 1; wet = 0; hour = 8.5; now: Now = steady('clear'); /** set for one step when a new kind of weather has taken over */ turned: Weather | null = null; flash: Flash | null = null;
  /** how much faster than usual a fixed hour runs on */ rate = 1; private fixed: Fixed | null = null; private own = 0; /** seconds since a fixed hour that runs */ private wish = ''; private fade: { from: Weather; k: number } | null = null; private next = 12; private kind: Weather = 'clear';
  constructor(private dice: () => number = Math.random) {}

  load(id: string, s: SkyState | undefined) { this.t = readSky(s).t; this.seed = seedOf(id); this.wet = wetAt(this.seed, this.t); }
  save(): SkyState { return { v: 1, t: Math.round(this.t) }; }
  /** null = the world clock. Its time stands still as long as a fixed sky is on. */
  hold(f: Fixed | null, s: SkyWish) { const was = !!this.fixed?.weather; this.fixed = f; this.own = 0; this.fade = null; this.wish = ''; this.read(s); if (f?.weather) this.wet = steadyWet(f.weather); else if (s.weather !== 'auto') this.wet = steadyWet(s.weather); else if (was) this.wet = wetAt(this.seed, this.t); this.kind = this.now.kind; }
  /** Another sky in the middle of a drive: free play, a turn of the story. The weather comes over in eight seconds, the road gets wet or dries at its own pace, the hour is there at once. A field left out stays with the world clock. null = back to the world clock. */
  set(f: Fixed | null, s: SkyWish) { this.fixed = f; this.own = 0; this.read(s); }
  /** The hour in so many seconds of driving. null = the clock stands still. */
  hourIn(sec: number, s: SkyWish): number | null { const f = this.fixed; if (f?.hour !== undefined) return f.runs ? hourAt(nextHour(0, f.hour) + this.own + sec) : null; return s.timeFlow && !f ? hourAt(this.t + sec) : null; }
  get held() { return !!this.fixed; }

  private read(s: SkyWish) {
    this.hour = this.fixed?.hour !== undefined ? this.fixed.runs ? hourAt(nextHour(0, this.fixed.hour) + this.own) : this.fixed.hour : (s.timeFlow ? hourAt(this.t) : s.time); const pick = this.fixed?.weather ?? s.weather, was = this.wish, n = pick === 'auto' ? weatherAt(this.seed, this.t, this.hour) : steady(pick, this.t);
    if (was && was !== pick) this.fade = { from: this.now.kind, k: 0 }; this.wish = pick; this.now = this.fade ? mixed(this.fade.from, n.kind, this.fade.k) : n;
  }
  /** The new sky is there at once: the player looks at it from the settings. */
  settle(s: SkyWish) { this.fade = null; this.read(s); }
  /** dt = 0 only looks: menus and pause. */
  step(dt: number, s: SkyWish) {
    this.turned = null; this.flash = null; if (!this.held) this.t += dt; else this.own += Math.max(0, dt) * this.rate; if (this.fade && dt > 0 && (this.fade.k += dt / TURN) >= 1) this.fade = null; this.read(s); if (dt <= 0) return;
    this.wet = wetStep(this.wet, dt, this.now.rain, this.hour, this.now.kind); if (this.now.kind !== this.kind) this.turned = this.kind = this.now.kind;
    if (this.now.storm > .2 && (this.next -= dt) <= 0) { const r = this.dice; this.next = 7 + r() * 20; const d = 700 + r() * r() * 7000; this.flash = { az: r() * Math.PI * 2, dist: d, power: Math.min(1, .35 + 900 / d) * this.now.storm }; }
  }
  /** How far you see, in metres. */
  get sight() { const n = this.now; return Math.exp(Math.log(KIND[n.from].sight) * (1 - n.k) + Math.log(KIND[n.to].sight) * n.k); }
}
