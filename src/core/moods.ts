/** Moods of the drivers near you: who sounds the horn, how, and why. Nobody here does a thing without a reason, so a clean drive is exactly the drive it was before. Own random numbers: the traffic never notices that somebody watches. No renderer, no sound. */
import { hyp } from './hyp';
import { halfAt } from './tapers';
import { EF } from './types';
import type { Agent, PlayerState, Traffic } from './traffic';
import type { World } from './world';

export type Why = 'wrong' | 'cut' | 'red' | 'green' | 'close' | 'block' | 'kerb' | 'foot' | 'room' | 'fear';
/** tap = "hello, green", double = "come on", long = "what are you doing", answer = two short ones back */
export type Blast = 'alarm' | 'tap' | 'double' | 'long' | 'answer';
export type MoodEvent =
  | { t: 'horn'; a: Agent; kind: Blast; why: Why }
  /** a parked car that was hit, a few beeps */ | { t: 'alarm'; x: number; y: number }
  | { t: 'flash'; a: Agent; s: number }
  | { t: 'shout'; a: Agent; n: number }
  /** a driver leaves the car and runs, only in Gangster mode */ | { t: 'bail'; a: Agent };
/** Seconds between two horns of one driver, at least; an angry one waits longer. */ export const PAUSE = 7, LONG = 16;
/** Horns that may sound within SPELL seconds, all drivers together. */ export const VOICES = 3, SPELL = 2.6;
const FAR = 85, EVERY = 5, /** share of drivers who hardly ever touch the horn */ CALM = .22;
const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), part = (u: number) => u - Math.floor(u);
/** 0 = patient, 1 = angry. Always the same for one driver. */
export const temper = (id: number) => part(Math.sin(id * 12.9898) * 43758.5453);
/** Against the direction of travel, or in the lanes of those who come. The same test as in the rules. */
export function wrongWay(p: PlayerState): boolean {
  const q = p.pos; if (!q || q.edge.flags & (EF.RACEWAY | EF.PRIVATE)) return false; const e = q.edge; if (Math.abs(q.dh ?? 0) > 2.09) return true;
  return !(e.flags & EF.ONEWAY) && e.cls <= 6 && e.lf > 0 && e.lb > 0 && q.lat < -(e.lf + e.lb) * e.lw / 2 + (q.dir === 1 ? e.lb : e.lf) * e.lw - 1.1;
}
interface Mind { until: number; n: number; bad: number }
interface Seen { a: Agent; f: number; s: number; d: number; cr: number }

export class Moods {
  readonly events: MoodEvent[] = []; /** the last horns, newest last */ readonly heard: { t: number; id: number; why: Why }[] = [];
  private t = 0; private n = 0; private minds = new WeakMap<Agent, Mind>(); private later: { at: number; a: Agent; kind: Blast; why: Why }[] = []; private r: number; private list: Seen[] = [];
  private lane = -1; private edge = -1; private cut = 0; private light = ''; private at = 0; private ranRed = 0; private wrong = 0; private still = 0; private green = 0; private shy = 0; private fastT = 0; private alarmT = 0; private kerbT = 0; private horns = 0; private said = -99; private bailed = -99; private count = 0;
  constructor(private w: World, private tr: Traffic, seed = 1) { this.r = seed * 7919 | 0; }
  private rnd() { this.r = this.r + 0x6d2b79f5 | 0; let t = Math.imul(this.r ^ this.r >>> 15, 1 | this.r); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  private mind(a: Agent) { let m = this.minds.get(a); if (!m) this.minds.set(a, m = { until: 0, n: 0, bad: 0 }); return m; }

  /** 30 a second, after the traffic. foot = you are out of the car, and p is the car or the body that stands on the road. */
  step(dt: number, p: PlayerState, foot: { x: number; y: number; z: number; v: number } | null = null) {
    this.t += dt; if (this.events.length > 40) this.events.splice(0, this.events.length - 40);
    for (let i = this.later.length - 1; i >= 0; i--) { const q = this.later[i]; if (q.at > this.t) continue; this.later.splice(i, 1); if (this.tr.agents.includes(q.a)) this.sound(q.a, q.kind, q.why); }
    /* the short horn of those who can not make room for you in R */ const H = this.tr.horns, last = H[H.length - 1]; if (last && last.t !== this.horns) { this.horns = last.t; this.horn(last.agent, 'tap', 'room', 0); }
    if (++this.n % EVERY) return; dt *= EVERY; const me = foot ?? p, L = this.list; L.length = 0;
    for (const a of this.tr.agents) { const dx = me.x - a.x, dy = me.y - a.y; if (dx > FAR || dx < -FAR || dy > FAR || dy < -FAR || a.id < 0 || a.tow || a.loose || a.crashed > 0 || a.siren || Math.abs(a.z - me.z) > 4) continue; const c = Math.cos(a.h), s = Math.sin(a.h); L.push({ a, f: dx * c + dy * s, s: dy * c - dx * s, d: hyp(dx, dy), cr: Math.cos(('h' in me ? (me as PlayerState).h : 0) - a.h) }); }
    if (foot) this.walker(dt, L); else this.driver(dt, p, L);
  }
  /** You at the wheel. */
  private driver(dt: number, p: PlayerState, L: Seen[]) {
    const q = p.pos, v = p.v, half = p.len / 2;
    if (q) {
      if (q.edge.id === this.edge && this.lane >= 0 && q.lane >= 0 && q.lane !== this.lane && v > 4) this.cut = 1.3; const l = q.edge.id !== this.edge ? this.light : '';
      /* the road before had red, and you have left it over its end */ if (l === 'red' && v > 3 && this.at < 22) this.ranRed = 2.4; this.edge = q.edge.id; this.lane = q.lane; const g = this.tr.lightFor(q.edge, q.dir); this.at = q.edge.len - q.s; this.light = g && Math.abs(q.dh ?? 0) < 1 ? g.state : ''; this.green = g?.state === 'green' && v < .5 && this.at < 45 ? this.green + dt : 0;
    } else { this.lane = -1; this.edge = -1; this.light = ''; this.green = 0; }
    this.cut -= dt; this.ranRed -= dt; this.wrong = v > 2 && wrongWay(p) ? this.wrong + dt : 0; this.still = v < .5 ? this.still + dt : 0;
    if (!L.length) return; /* somebody stands before you: then it is not you who holds them up */ let queue = false; const c = Math.cos(p.h), s = Math.sin(p.h); for (const o of L) { const dx = o.a.x - p.x, dy = o.a.y - p.y, f = dx * c + dy * s; if (f > 0 && f < half + o.a.len / 2 + 8 && Math.abs(dy * c - dx * s) < 1.8 && o.cr > .5) queue = true; }
    // Against the traffic: a long horn, the lights, the brake, and as far to the right as the lane allows.
    if (this.wrong > .35) for (const o of L) { const { a } = o, k = o.cr < -.5 || o.cr < .2 && Math.abs(o.s) < 6; if (!k || o.f < 4 || o.f > 18 + (a.v + v) * 2.4 || Math.abs(o.s) > (o.f < 30 ? 4.2 : 6.5) || a.v < .4 && o.f > 14) continue; const m = this.mind(a); if (this.t > m.bad) { m.bad = this.t + 5; this.events.push({ t: 'flash', a, s: 1.1 }); if (Math.abs(o.s) < 3.4) { const away = this.tr.swerve(a, p, o.s); if (!away || o.f < (a.v + v) * 1.3) a.hold = Math.max(a.hold, .55 + this.rnd() * .5); if (!away && this.beside(a)) a.squeeze = Math.max(a.squeeze, 3); } } this.horn(a, 'long', 'wrong', .15); }
    if (this.cut > 0) { const o = this.pick(L, o => o.cr > .8 && o.f > 0 && Math.abs(o.s) < 1.7 && o.a.v > 3 && o.f - half - o.a.len / 2 < 3 + Math.max(o.a.v * .55, (o.a.v - v) * 2.2)); if (o) { this.cut = 0; const angry = temper(o.a.id) > .6; if (this.horn(o.a, angry ? 'long' : 'double', 'cut', .2) && angry) this.events.push({ t: 'flash', a: o.a, s: .5 }); } }
    if (this.ranRed > 0) { const o = this.pick(L, o => o.d < 45 && o.f > 0 && Math.abs(o.cr) < .75 && Math.abs(o.s) < 16); if (o) { this.ranRed = 0; this.horn(o.a, 'long', 'red', .1); } }
    // You stand and they wait: first patience, then a tap, then two, then a long one.
    if (this.still > 1.5 && !queue && this.light !== 'red' && this.light !== 'amber') for (const o of L) { const { a } = o; if (o.f < 0 || o.f - half - a.len / 2 > 7 || Math.abs(o.s) > 2.4 || a.v > .5 || a.slip > 0 || a.back > 0) continue; const why: Why = this.green ? 'green' : 'block', m = this.mind(a), first = this.green ? 2.2 + (1 - temper(a.id)) * 2 : 4 + (1 - temper(a.id)) * 5; if ((this.green ? this.green : Math.min(this.still, a.wait)) < first) continue; this.horn(a, m.n < 1 ? 'tap' : m.n < 3 ? 'double' : 'long', why, .3); }
    // You drive close behind somebody.
    let near = false; if (v > 8 && !this.wrong) { const o = this.pick(L, o => o.cr > .9 && o.f < 0 && Math.abs(o.s) < 1.3 && -o.f - half - o.a.len / 2 < v * .3 && o.a.v > 6); if (o) { near = true; if ((this.shy += dt) > 2.4) { this.shy = -9; this.horn(o.a, 'double', 'close', 0); } } } if (!near && this.shy > 0) this.shy = 0;
    // Far too fast for this street: those you fly past tell you.
    if (q && v > 11 && v > q.edge.speed / 3.6 * 1.35 && (this.fastT -= dt) <= 0) { const o = this.pick(L, o => o.d < 22 && o.a.v < v - 3); if (o) { this.fastT = 4 + this.rnd() * 4; this.horn(o.a, temper(o.a.id) > .6 ? 'long' : 'double', 'close', .2); } }
    // On the pavement: those who pass say what they think of it.
    if (v > 2.2 && (!q || Math.abs(q.lat) > q.edge.hw + .4) && this.walkway(p.x, p.y, p.z)) { if ((this.kerbT -= dt) <= 0) { const o = this.pick(L, o => o.d < 32); if (o) { this.kerbT = 3.5; this.horn(o.a, 'double', 'kerb', .4); } } }
  }
  /** You on foot in front of a car. */
  private walker(dt: number, L: Seen[]) { const o = this.pick(L, o => o.f > 0 && o.f - o.a.len / 2 < 6 && Math.abs(o.s) < 1.7 && o.a.v < 1.2); this.still = o ? this.still + dt : 0; if (o && this.still > 1.6 + (1 - temper(o.a.id)) * 2.5) this.horn(o.a, this.mind(o.a).n > 1 ? 'long' : this.mind(o.a).n ? 'double' : 'tap', 'foot', .2); }
  private pick(L: Seen[], ok: (o: Seen) => boolean) { let b: Seen | null = null; for (const o of L) if (o.a.kind !== 'cyclist' && ok(o) && (!b || o.d < b.d)) b = o; return b; }
  /** Beside a street with a pavement, and on no road at all. */
  private walkway(x: number, y: number, z: number) { let near = false; for (const e of this.w.edgesNear(x, y)) { const k = this.w.project(e, x, y), a = Math.abs(k.lat) - halfAt(e, k.s, k.lat); if (k.over > .5 || Math.abs(this.w.at(e, 1, k.s, 0).z - z) > 2.5) continue; if (a < .1) return false; if (a < 6 && e.cls >= 2 && e.cls <= 7) near = true; } return near; }
  /** Nobody on the right, so there is room to pull over. */
  private beside(a: Agent) { const c = Math.cos(a.h), s = Math.sin(a.h); for (const o of this.tr.near(a.x, a.y)) { if (o === a || o === a.rear) continue; const dx = o.x - a.x, dy = o.y - a.y, r = dx * s - dy * c; if (r > 1 && r < 4.6 && Math.abs(dx * c + dy * s) < (a.len + o.len) / 2 + 3) return false; } return true; }

  /** The horn, unless this driver or the street has had enough. reply = how likely somebody answers. */
  private horn(a: Agent, kind: Blast, why: Why, reply: number): boolean {
    const m = this.mind(a), u = temper(a.id); if (this.t < m.until || a.kind === 'cyclist') return false; if (u < CALM && why !== 'wrong' && why !== 'red' && why !== 'room') { m.until = this.t + 4; return false; }
    if (!this.free()) return false; m.n++; m.until = this.t + (kind === 'long' ? LONG : PAUSE) + this.rnd() * 6; this.later.push({ at: this.t + (why === 'wrong' ? 0 : .12 + (1 - u) * .5), a, kind, why });
    if (this.rnd() < reply) { const o = this.pick(this.list, o => o.a !== a && o.d < 40 && this.t > this.mind(o.a).until && temper(o.a.id) > CALM); if (o) { this.mind(o.a).until = this.t + PAUSE + 4; this.later.push({ at: this.t + .75 + this.rnd() * .5, a: o.a, kind: 'answer', why }); } }
    return true;
  }
  private free() { let n = this.later.length; for (const h of this.heard) if (this.t - h.t < SPELL) n++; return n < VOICES; }
  private sound(a: Agent, kind: Blast, why: Why) {
    this.events.push({ t: 'horn', a, kind, why }); this.heard.push({ t: this.t, id: a.id, why }); if (this.heard.length > 24) this.heard.shift();
    /* one window comes down now and then */ if (why !== 'fear' && why !== 'room' && a.len < 6.5 && !['motorcycle', 'delivery', 'police', 'ambulance'].includes(a.kind) && (kind === 'long' || this.count > 2) && this.t - this.said > 9 && this.list.some(o => o.a === a && o.d < 26)) { this.said = this.t; this.count = 0; this.events.push({ t: 'shout', a, n: Math.floor(this.rnd() * 1e4) }); } else this.count++;
  }
  /** You have run into something: the driver next to it holds the horn, somebody else may answer. */
  bump(x: number, y: number, v = 0, parked = false) { if (parked && v > 3.5 && this.t > this.alarmT) { this.alarmT = this.t + 14 + this.rnd() * 10; this.events.push({ t: 'alarm', x, y }); } let b: Agent | null = null, bd = 45; for (const a of this.tr.agents) { if (a.id < 0 || a.siren || a.tow || a.loose || a.kind === 'cyclist') continue; const d = hyp(a.x - x, a.y - y); if (d < bd && this.t > this.mind(a).until && temper(a.id) >= CALM) { bd = d; b = a; } } if (b && this.horn(b, bd < 7 ? 'long' : 'double', 'close', .6) && bd < 7 && this.t - this.said > 6) { this.said = this.t; this.events.push({ t: 'shout', a: b, n: Math.floor(this.rnd() * 1e4) }); } }
  /** Shots or a blast: cars near by back off, some drivers leave theirs. */
  scare(x: number, y: number, z: number, r: number) {
    for (const a of this.tr.agents) { const dx = x - a.x, dy = y - a.y, d = hyp(dx, dy); if (d > r || a.id < 0 || a.tow || a.loose || a.siren || a.kind === 'police' || Math.abs(a.z - z) > 5) continue; const m = this.mind(a); if (this.t < m.bad) continue; m.bad = this.t + 9; const f = dx * Math.cos(a.h) + dy * Math.sin(a.h), u = this.rnd();
      if (f > 0 && d < 40) { a.hold = Math.max(a.hold, .8 + u); if (u < .7 && a.v < 9 && !a.rear) { a.back = Math.max(a.back, 9); a.rest = 0; } if (d < 22 && a.v < 3 && u > .55 && this.t - this.bailed > 14 && a.len < 6 && !a.rear && !['motorcycle', 'delivery', 'cyclist'].includes(a.kind)) { this.bailed = this.t; this.events.push({ t: 'bail', a }); continue; } } if (u < .3) this.horn(a, 'tap', 'fear', 0); }
  }
}
