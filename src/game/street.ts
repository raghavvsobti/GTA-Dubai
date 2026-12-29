/** The street around you, as you hear it and read it: takes what the drivers and the people do (core/moods.ts, core/moodsPeople.ts) and gives it a horn, a voice, two lamps that flash, and a few words over a car. */
import { Bustle, type BustleEvent } from '../core/bustle';
import { out } from '../core/daily';
import { ROOMS } from '../render/facade';
import type { Moods } from '../core/moods';
import type { Agent } from '../core/traffic';
import type { Ped } from '../core/walkers';
import type { Lang } from './api';
import type { Drive } from './drive';
import { callOf, GAIN, heardAt, Murmur, playCall, playHorn, playSteps, type Bus } from './streetSound';
import { callOut, type Tongue } from './streetWords';

export interface Shout { id: number; of: Tongue; text: string; mean: string; /** share of the picture from the left and from the top, and seen at all */ x: number; y: number; on: boolean; t: number }
/** Seconds a line stays. */ export const STAY = 3.2;
export interface StreetHost {
  bus(): Bus | null; lang(): Lang; /** no screams */ calm(): boolean; /** no voices at all: school, theory, a ride in the story */ hush(): boolean; inside(): boolean; /** 1 = this figure has the higher voice */ voice(q: Ped): 0 | 1; /** place in the picture, 0 to 1, or null behind the eye */ project(x: number, y: number, z: number): { x: number; y: number } | null;
  /** Gangster mode only: somebody has called the police, a driver has left, somebody hits back */ tell(): void; bail(a: Agent): void; brave(q: Ped): void; /** the hour, and how hot it is, 0 to 1 */ sky(): { hour: number; heat: number }; mosques(): readonly { x: number; y: number }[]; /** the day of the city is wanted here, and not a drive with a plan of its own */ daily(): boolean;
}
/** Places with a table outside. */ const EAT: ReadonlySet<number> = new Set(['cafeteria', 'juice', 'grill', 'coffee', 'dining', 'bakery', 'thali'].map(r => ROOMS.indexOf(r)));
const part = (u: number) => u - Math.floor(u);
export class Street {
  /** at most two, changes in place */ readonly shouts: Shout[] = []; private who = new WeakMap<Shout, { x: number; y: number; z: number }>(); private murmur = new Murmur(); private id = 0; private level = 0; private t = 0; private d: Moods | null = null;
  constructor(private h: StreetHost) {}
  private dayT = 0; private r = 1;
  /** How many are out, and what they are out for. */
  private day(dt: number, d: Drive) { if ((this.dayT -= dt) > 0) return; this.dayT = 1; const T = d.traffic, W = T.walkers; if (!this.h.daily()) { T.out = 1; W.daily = null; return; } const { hour, heat } = this.h.sky(); T.out = out(hour, heat); const D = W.daily ??= { hour, heat, mosques: this.h.mosques(), eat: EAT, tables: [], rnd: () => { this.r = this.r + 0x6d2b79f5 | 0; let t = Math.imul(this.r ^ this.r >>> 15, 1 | this.r); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; } }; D.hour = hour; D.heat = heat; }
  /** Before the street fills for the first time. */ begin(d: Drive) { this.dayT = 0; this.day(1, d); }
  /** Each picture. ear = you, on foot or in the car. */
  step(dt: number, d: Drive | null, on: boolean, ear: { x: number; y: number; h: number; v: number } | null) {
    const b = this.h.bus(), M = d?.moods ?? null, N = d?.nerves ?? null; this.t += dt; if (M !== this.d) { this.d = M; this.shouts.length = 0; } if (!d || !on || !ear || !M || !N) { if (b) this.murmur.step(b, 0); if (!on) { M?.events.splice(0); N?.events.splice(0); } this.fade(on ? dt : 0); return; }
    this.day(dt, d); const hush = this.h.hush(), calm = this.h.calm(), inside = this.h.inside();
    for (const e of M.events.splice(0)) {
      if (e.t === 'alarm') { if (b) playHorn(b, 'sedan', 'alarm', heardAt(ear, e.x, e.y, 11), .5, inside); continue; } const a = e.a; if (e.t === 'flash') { a.flash = performance.now() + e.s * 1000; continue; } if (e.t === 'bail') { this.h.bail(a); continue; }
      if (e.t === 'horn') { if (b) playHorn(b, a.kind, e.kind, heardAt(ear, a.x, a.y, 20, Math.cos(a.h) * a.v, Math.sin(a.h) * a.v), part(Math.sin(a.id * 7.7) * 437.5), inside); this.last = e.why; continue; }
      if (hush) continue; this.say(this.last, e.n, a, 1.75); if (b) { const c = callOf('shout', e.n); if (c) playCall(b, c, e.n % 5 < 2 ? 1 : 0, part(a.id * .37), GAIN.shout, heardAt(ear, a.x, a.y, 9)); }
    }
    for (const e of N.events.splice(0)) {
      if (e.t === 'tell') { this.h.tell(); continue; } if (e.t === 'brave') { this.h.brave(e.q); continue; } if (hush) continue;
      if (e.t === 'steps') { if (b && !calm) playSteps(b, e.n, heardAt(ear, e.x, e.y, 9)); continue; } const q = e.q, at = heardAt(ear, q.x, q.y, e.t === 'cry' && (e.what === 'scream' || e.what === 'yelp') ? 15 : 8), u = part(q.phase * .013 + q.own * 3);
      if (e.t === 'fist') { this.say('fist', e.n, q, 2.15); if (b) { const c = callOf('shout', e.n); if (c) playCall(b, c, this.h.voice(q), u, GAIN.shout, at); } continue; }
      const c = callOf(e.what, e.n, calm); if (b && c) playCall(b, c, this.h.voice(q), u, GAIN[e.what] * (calm ? .5 : 1) * (inside ? .7 : 1), at);
    }
    if (!hush && this.h.daily()) this.life(dt, d, b, ear, calm, inside);
    if (b) { let n = 0; if (!hush) for (const q of d.traffic.peds) { const l = Math.abs(q.x - ear.x) + Math.abs(q.y - ear.y); if (l < 45) n += 1 - l / 45; } this.level += (Math.min(1, Math.max(0, n - 2) / 14) * (inside ? .35 : 1) - this.level) * Math.min(1, dt); this.murmur.step(b, this.level); }
    this.fade(dt);
  }
  private bustle = new Bustle(); private lively: BustleEvent[] = []; private lookT = 0;
  /** What a street sounds like when nobody does anything wrong. */
  private life(dt: number, d: Drive, b: Bus | null, ear: { x: number; y: number; h: number; v: number }, calm: boolean, inside: boolean) {
    if ((this.lookT += dt) < .5) return; const { hour } = this.h.sky(), L = this.lively, N = d.nerves!; L.length = 0; this.bustle.step(this.lookT, d.traffic.peds, d.traffic.agents, ear.x, ear.y, hour >= 8 && hour < 23 ? 1 : hour >= 6.5 && hour < 24.1 ? .6 : .2, N.list.length > 0, L); this.lookT = 0;
    for (const e of L) {
      if (e.t === 'tap') { if (b) playHorn(b, e.a.kind, e.two ? 'answer' : 'tap', heardAt(ear, e.a.x, e.a.y, 14, Math.cos(e.a.h) * e.a.v, Math.sin(e.a.h) * e.a.v), part(Math.sin(e.a.id * 7.7) * 437.5), inside); continue; }
      const c = callOf(e.t, e.n), q = e.q; if (b && c) playCall(b, c, this.h.voice(q), part(q.phase * .013 + q.own * 3), GAIN[e.t] * (inside ? .5 : 1) * (calm ? .7 : 1), heardAt(ear, q.x, q.y, 8)); if (e.words && ear.v < 6) this.say('hail', e.n, q, 2.15);
    }
  }
  private last: Parameters<typeof callOut>[0] = 'block';
  private say(why: Parameters<typeof callOut>[0], n: number, at: { x: number; y: number; z: number }, up: number) { const l = callOut(why, n, this.h.lang()); if (!l || this.shouts.length > 1) return; const s: Shout = { id: ++this.id, of: l.of, text: l.text, mean: l.mean, x: .5, y: .5, on: false, t: STAY }; this.who.set(s, { get x() { return at.x; }, get y() { return at.y; }, get z() { return at.z + up; } }); this.shouts.push(s); }
  private fade(dt: number) { for (let i = this.shouts.length - 1; i >= 0; i--) { const s = this.shouts[i], w = this.who.get(s)!; if ((s.t -= dt) <= 0) { this.shouts.splice(i, 1); continue; } const p = this.h.project(w.x, w.y, w.z); s.on = !!p && p.x > .04 && p.x < .96 && p.y > .08 && p.y < .9; if (p) { s.x = p.x; s.y = p.y; } } }
}
