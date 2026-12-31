/** The theft of a car in the drive: puts the driver on his seat as a body of its own, runs the movement of theft.ts, and leaves the street as it should be afterwards, also when the player turns away in the middle. */
import { HIP_L } from '../../core/ragdoll';
import { paintNo } from '../../core/paintNo';
import type { Person, Wish } from '../../core/person';
import type { Agent } from '../../core/traffic';
import type { Ped } from '../../core/walkers';
import type { Drive } from '../drive';
import type { Brawl } from './brawl';
import type { Target } from './cars';
import { part } from './rand';
import { Theft, type TheftEvent } from './theft';

/** Somebody who stands on the street from now on. */
export function man(d: Drive, x: number, y: number, z: number, h: number): Ped | null { const e = d.o.world.edgesNear(x, y)[0]; if (!e) return null; const q: Ped = { x, y, z, h, variant: Math.floor(Math.random() * 10), v: 1.3, phase: 0, cross: null, e, lat: 0, to: 0, s: 0, dir: 1, waitT: -1, last: null, own: .5, now: 0, still: 0, mate: null, slot: 0, bag: false, next: 1e9, want: 0, think: 0, file: 0, held: 0, n: 0 }; d.traffic.peds.push(q); return q; }
/** The car of the street stands there from now on, with nobody in it. */
export function empty(d: Drive, a: Agent): Agent | null { if (!d.traffic.agents.includes(a)) return null; const { model, tint, rgb, dent, len } = a, u = a.u ?? paintNo(a.id); d.wrecks.take(a); const left = d.wrecks.leave(model, a.x, a.y, a.z, a.h, 0); if (left) { left.tint = tint; left.rgb = rgb; left.dent = dent; left.u = u; left.len = len; } return left; }
/** Seconds after which a quick driver has locked his door and goes, and the share of them. */ export const SLOWEST = 3.4, QUICK = .3;

export class Steal {
  now: Theft | null = null; private t: Target | null = null; private q: Ped | null = null; private out: TheftEvent[] = []; private seen: Agent | null = null; private seenT = 0; /** the last door, for the picture: it falls shut again after a theft that was given up */ last: { car: Theft['car']; side: 1 | -1; open: number } | null = null; private side: 1 | -1 = 1;
  constructor(private d: Drive, private brawl: Brawl) {}
  /** You come to a car with somebody in it. True: he has had enough time, locks and goes. dt = since the last call */
  leaves(t: Target, now: number): boolean { const a = t.agent; if (!a || !t.driver || this.now) return false; if (this.seen !== a) { this.seen = a; this.seenT = now; return false; } if (now - this.seenT > 25) this.seenT = now; if (now - this.seenT < SLOWEST || part(a.id * 13 + 5, 9) > QUICK || a.rear) return false; this.seen = null; a.hold = 0; a.v = 6; this.out.push('locked', 'gasp'); return true; }
  /** The hand goes out. Returns seconds. */
  begin(t: Target, p: Person): number {
    this.drop(p); const d = this.d, c = Math.cos(t.h), s = Math.sin(t.h), l = (p.y - t.y) * c - (p.x - t.x) * s, side = this.side = l >= 0 ? 1 : -1; let q: Ped | null = null, doll = null; if (t.driver) { q = man(d, t.x, t.y, t.z, t.h); if (q) { doll = this.brawl.seat(q); if (!doll) q = null; } }
    /* how far the door swings before something stands there */ let room = 1; const w = t.wid / 2; for (const [o, r] of [[.55, .45], [.78, .7], [.95, .85]] as const) { const x = p.x + c * .25 - s * side * (w + o - Math.abs(l)), y = p.y + s * .25 + c * side * (w + o - Math.abs(l)); if (p.solid(x, y, p.z, .04)) { room = r; break; } }
    const seed = t.agent ? t.agent.id * 131 + 17 : Math.floor(Math.abs(t.x * 31 + t.y * 17)); this.now = new Theft({ x: t.x, y: t.y, z: t.z, h: t.h, model: t.model }, side, !!doll, doll, this.brawl.s.ground, seed, room); this.t = t; this.q = q; if (t.agent && doll) t.agent.nobody = true; return this.now.long;
  }
  /** One picture. The wish takes the player to where he has to stand. */
  step(dt: number, wish: Wish, p: Person, quick: boolean): 'on' | 'in' | 'off' {
    const T = this.now; if (!T) return 'off'; if (Math.hypot(wish.x, wish.y) > .3 && T.can) { this.drop(p); return 'off'; } T.haste = quick; T.step(dt); this.last = { car: T.car, side: this.side, open: T.door }; for (const e of T.events) this.tell(e, T, p); T.events.length = 0; const s = T.spot, dx = s.x - p.x, dy = s.y - p.y, l = Math.hypot(dx, dy), k = l > .03 ? Math.min(1, l * 5) / l : 0; wish.x = dx * k; wish.y = dy * k; /* in the pull his body is carried, and the feet are placed */ if (T.carried) { const m = 1 - Math.exp(-dt * 16), x = p.x + dx * m, y = p.y + dy * m; if (!p.solid(x, y, p.z, .2)) { p.x = x; p.y = y; } wish.x = wish.y = 0; } wish.run = false; p.face = s.h; if (!T.done) return 'on'; this.now = null; p.face = null; this.q = null; if (this.last) this.last.open = 0; return 'in';
  }
  private tell(e: TheftEvent, T: Theft, p: Person) {
    this.out.push(e); const q = this.q; if (!q) return; if (e === 'thrown') { this.brawl.leaves(q, T.way !== 'yields'); this.brawl.alarm(q); this.horns(); } else if (e === 'grunt') this.brawl.alarm(q);
    else if (e === 'passenger') { const c = Math.cos(T.car.h), s = Math.sin(T.car.h), o = -this.side * ((this.t?.wid ?? 1.8) / 2 + .5), x = T.car.x - c * .1 - s * o, y = T.car.y - s * .1 + c * o, z = this.brawl.s.ground.floor(x, y); if (Math.abs(z - T.car.z) > .5 || p.solid(x, y, z)) return; const b = man(this.d, x, y, z, T.car.h - this.side * Math.PI / 2); if (b) this.brawl.flee(b); }
  }
  /** Those who wait behind the open door. */
  private horns() { const t = this.t, M = this.d.moods; if (!t || !M) return; let n = 0; const c = Math.cos(t.h), s = Math.sin(t.h); for (const a of this.d.traffic.agents) { const f = (a.x - t.x) * c + (a.y - t.y) * s, l = (a.y - t.y) * c - (a.x - t.x) * s; if (n < 2 && a.id > 0 && f < -4 && f > -28 && Math.abs(l) < 5 && !a.siren && a.kind !== 'cyclist') { M.events.push({ t: 'horn', a, kind: n ? 'double' : 'long', why: 'block' }); n++; } } }
  /** Turned away, hit by a car or arrested in the middle of it. */
  drop(p: Person | null) {
    const T = this.now, a = this.t?.agent, q = this.q; if (p) p.face = null; if (!T) return; this.now = null; this.q = null; if (!q) return;
    if (T.away()) { this.brawl.stays(q); if (a) { a.nobody = false; a.hold = 0; a.v = Math.max(a.v, 4); } } else { if (!T.free) this.brawl.leaves(q, true); if (a) empty(this.d, a); }
  }
  /** Ends at once with the car in his hands. */ finish() { const T = this.now, q = this.q; this.now = null; this.q = null; if (q && T && !T.free) this.brawl.leaves(q, true); if (this.last) this.last.open = 0; }
  get target() { return this.t; }
  /** What there is to hear and see since the last call. */ news(): TheftEvent[] { const l = this.out; this.out = []; return l; }
  /** where the driver is now */ get him() { const p = this.now?.doll?.p; return this.q && p ? { x: p[HIP_L * 3], y: p[HIP_L * 3 + 1], z: p[HIP_L * 3 + 2] } : null; }
}
