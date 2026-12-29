/** The street when nobody does anything wrong: a driver who taps the horn at a queue, a taxi that asks for a fare, somebody who calls a friend across the pavement and gets an answer, a group that laughs. It follows how many people are out, and it is quiet while they are afraid. It only looks, nobody moves for it. No renderer. */
import { hyp } from './hyp';
import type { Agent } from './traffic';
import type { Ped } from './walkers';

export type BustleEvent = { t: 'tap'; a: Agent; two: boolean } | { t: 'hail' | 'laugh'; q: Ped; n: number; /** also as words */ words: boolean };
/** m: how far one hears it, and how near somebody is whose words you can read */ const FAR = 90, NEAR = 24;
/** Seconds between two horns and between two voices in a full street. An empty street has none. */ export const TAPS = 9, VOICE = 6;
export class Bustle {
  private tap = 4; private voice = 2; private words = 6; private later: { at: number; q: Ped; n: number }[] = []; private t = 0; private last: Ped | null = null; /** people within 45 m, the last time it looked */ crowd = 0;
  constructor(private rnd: () => number = Math.random) {}
  /** Twice a second is enough. share = how awake the city is now, 0 to 1. */
  step(dt: number, peds: readonly Ped[], cars: readonly Agent[], x: number, y: number, share: number, afraid: boolean, out: BustleEvent[]) {
    this.t += dt; let n = 0; for (const q of peds) if (Math.abs(q.x - x) < 45 && Math.abs(q.y - y) < 45) n++; this.crowd = n; if (afraid) { this.later.length = 0; this.voice = Math.max(this.voice, 5); this.tap = Math.max(this.tap, 3); return; }
    for (let i = this.later.length - 1; i >= 0; i--) { const l = this.later[i]; if (l.at > this.t) continue; this.later.splice(i, 1); if (peds.includes(l.q) && !l.q.down) out.push({ t: 'hail', q: l.q, n: l.n, words: false }); }
    const full = Math.min(1, n / 14) * share; if (full < .08) return;
    if ((this.tap -= dt * full) <= 0) { const a = this.driver(cars, peds, x, y); if (a) { this.tap = TAPS * (.5 + this.rnd()); out.push({ t: 'tap', a, two: a.kind === 'taxi' && a.v > 1 }); } else this.tap = 1.5; }
    if ((this.voice -= dt * full) <= 0) { const q = this.person(peds, x, y); if (q) { this.voice = VOICE * (.5 + this.rnd()); this.last = q; const m = Math.floor(this.rnd() * 1e4), group = q.still > 0 && (q.clip === 'talk' || q.clip === 'listen'); if (group && this.rnd() < .6) out.push({ t: 'laugh', q, n: m, words: false }); else { const d = hyp(q.x - x, q.y - y), words = d < NEAR && this.t > this.words; if (words) this.words = this.t + 20 + this.rnd() * 25; out.push({ t: 'hail', q, n: m, words }); /* a friend answers */ const o = peds.find(o => o !== q && !o.down && !o.kid && Math.abs(o.x - q.x) < 14 && Math.abs(o.y - q.y) < 14 && hyp(o.x - q.x, o.y - q.y) > 2); if (o && this.rnd() < .6) this.later.push({ at: this.t + .9 + this.rnd() * .7, q: o, n: m + 1 }); } } else this.voice = 1; }
  }
  /** Who waits behind another car, a taxi that goes slowly past people, or who drives by. */
  private driver(cars: readonly Agent[], peds: readonly Ped[], x: number, y: number): Agent | null {
    let best: Agent | null = null, bs = 0; for (const a of cars) { const dx = a.x - x, dy = a.y - y; if (Math.abs(dx) > FAR || Math.abs(dy) > FAR || a.id < 0 || a.siren || a.tow || a.loose || a.crashed > 0 || a.kind === 'cyclist') continue; const queue = a.v < .5 && a.wait > 2 && !!a.by, taxi = a.kind === 'taxi' && a.v < 9 && peds.some(q => Math.abs(q.x - a.x) < 9 && Math.abs(q.y - a.y) < 9 && !q.cross); /* the rest: a short hello to somebody at a shop */ const s = (queue ? 1 : taxi ? .8 : a.v > 1.5 && a.v < 14 ? .3 : 0) * this.rnd(); if (s > bs) { bs = s; best = a; } } return best;
  }
  private person(peds: readonly Ped[], x: number, y: number): Ped | null { let best: Ped | null = null, bs = 0; for (const q of peds) { if (q === this.last || q.down || q.kid || q.firm || q.cross) continue; const d = hyp(q.x - x, q.y - y); if (d > 40 || d < 3 || q.clip === 'phone' || q.clip === 'text') continue; const s = this.rnd() * (1 - d / 60) * (q.clip === 'talk' ? 1.6 : 1); if (s > bs) { bs = s; best = q; } } return best; }
}
