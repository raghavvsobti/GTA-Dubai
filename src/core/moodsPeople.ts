/** Moods of the people on the pavement near you: they step back, run away, look back, film, shake a fist, hide, call for help. They run by the same ways on which they walk (core/walkers.ts), so nobody runs through a wall or in front of a bus. Nobody is touched here. Own random numbers and no step without a reason: without fear the street is the one it was before. */
import { shopsIn } from './fronts';
import { hyp } from './hyp';
import { MAX_FALLS } from './knock';
import { Ragdoll, STAND } from './ragdoll';
import { halfAt } from './tapers';
import type { Ped, Walkers } from './walkers';
import type { World } from './world';

/** bodies that may take a pose of their own at one time; their bones lie behind those of a fight */ export const POSES = 6;
export type Cry = 'scream' | 'yelp' | 'gasp' | 'shout' | 'pant';
export type PeopleEvent = { t: 'cry'; q: Ped; what: Cry; n: number } | { t: 'steps'; n: number; x: number; y: number } | { t: 'tell'; x: number; y: number } | { t: 'brave'; q: Ped } | { t: 'fist'; q: Ped; n: number };
/** car = driven on the pavement, crash, fire, blow = a punch, shot = a shot, a blast or a gun in the hand */
export type Fear = 'car' | 'fire' | 'blow' | 'shot';
export type Act = 'dodge' | 'run' | 'door' | 'back' | 'film' | 'fist' | 'duck' | 'freeze' | 'call' | 'come' | 'watch' | 'rest';
export interface Nerve { q: Ped; act: Act; t: number; why: Fear | 'crash'; /** what they fear or look at */ x: number; y: number; /** what they were before */ v: number; way?: string; clip?: string; still: number; row: number; said: boolean; /** seconds until the cry */ cry: number; at: number; then: Act | null; door: { x: number; y: number; s: number } | null; beat: number; ring: number }
/** Runs, metres a second. */ export const RUN = [3.3, 4.7] as const;
/** People who may be afraid at one time, voices in SPELL seconds, and those who come to look. */ export const MOST = 26, VOICES = 4, SPELL = 1.8, CROWD = 7;
type Pose = typeof STAND; const pose = (o: Record<number, readonly [number, number, number]>): Pose => STAND.map((p, i) => o[i] ?? p);
// 0 hip L, 1 hip R, 2 shoulder L, 3 shoulder R, 4 head, 5 elbow L, 6 hand L, 7 elbow R, 8 hand R, 9 knee L, 10 foot L, 11 knee R, 12 foot R
const HANDS = pose({ 5: [.06, .4, 1.55], 7: [.06, -.4, 1.55], 6: [.12, .36, 1.82], 8: [.12, -.36, 1.82] });
/** One long step aside, arms out wide. */ export const LEAP: Pose = pose({ 5: [.12, .5, 1.42], 7: [.12, -.5, 1.42], 6: [.2, .72, 1.6], 8: [.2, -.72, 1.6], 9: [.16, .2, .52], 10: [.04, .3, .1], 11: [.08, -.17, .5], 12: [-.12, -.26, .1] });
/** Down on the heels, arms over the head. */ export const DUCK: Pose = [[-.12, .1, .42], [-.12, -.1, .42], [.12, .19, .8], [.12, -.19, .8], [.26, 0, .9], [.3, .27, .98], [.27, .08, 1.08], [.3, -.27, .98], [.27, -.08, 1.08], [.27, .15, .47], [.02, .13, .09], [.27, -.15, .47], [.02, -.13, .09]];
/** Hands on the knees, out of breath. */ export const BREATH: Pose = [[-.12, .1, .86], [-.12, -.1, .86], [.24, .18, 1.2], [.24, -.18, 1.2], [.38, 0, 1.3], [.22, .24, .93], [.14, .15, .7], [.22, -.24, .93], [.14, -.15, .7], [.06, .12, .5], [0, .13, .09], [.06, -.12, .5], [0, -.13, .09]];
/** The fist up, and shaken. */ export const FIST: Pose = pose({ 7: [.14, -.3, 1.5], 8: [.16, -.24, 1.77], 5: [-.02, .33, 1.2], 6: [.07, .13, 1.03] }), SHAKE: Pose = pose({ 7: [.2, -.29, 1.42], 8: [.34, -.23, 1.66], 5: [-.02, .33, 1.2], 6: [.07, .13, 1.03], 4: [.05, 0, 1.59] });
const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), part = (u: number) => u - Math.floor(u), clamp = (v: number, a: number, b: number) => v < a ? a : v > b ? b : v;

export interface Car { x: number; y: number; z: number; h: number; v: number; len: number; wid: number }
export class Nerves {
  readonly events: PeopleEvent[] = []; readonly list: Nerve[] = [];
  private t = 0; private n = 0; private r: number; private voices: number[] = []; private dolls = Array.from({ length: POSES }, () => ({ d: new Ragdoll(), by: null as Nerve | null })); private pave = 0; private rushT = 0; private fears: { x: number; y: number; z: number; r: number; t: number; why: Fear; met: WeakSet<Ped> }[] = []; private crashed = -99; private stepsT = 0; private was = new WeakMap<Ped, number>();
  constructor(private w: World, private W: Walkers, seed = 1) { this.r = seed * 104729 | 0; }
  private rnd() { this.r = this.r + 0x6d2b79f5 | 0; let t = Math.imul(this.r ^ this.r >>> 15, 1 | this.r); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  of(q: Ped) { for (const c of this.list) if (c.q === q) return c; return undefined; }
  /** how many run now */ get running() { let n = 0; for (const c of this.list) if (c.act === 'run' || c.act === 'door') n++; return n; }

  /** 30 a second, after the people have walked. car = the car you drive, null on foot. */
  step(dt: number, car: Car | null) {
    this.t += dt; if (this.events.length > 60) this.events.splice(0, this.events.length - 60); this.n++;
    if (car && this.n % 5 === 0) this.watch(car, dt * 5); if (this.fears.length && this.n % 9 === 0) this.dread();
    for (let i = this.fears.length - 1; i >= 0; i--) if ((this.fears[i].t -= dt) <= 0) this.fears.splice(i, 1);
    for (let i = this.list.length - 1; i >= 0; i--) this.one(this.list[i], dt);
    if ((this.stepsT -= dt) <= 0) { this.stepsT = .33; let n = 0, x = 0, y = 0; for (const c of this.list) if (c.act === 'run') { n++; x += c.q.x; y += c.q.y; } if (n > 1) this.events.push({ t: 'steps', n, x: x / n, y: y / n }); }
  }

  // What frightens ---------------------------------------------------------------------------------------------------
  /** The place beyond the kerb, in metres, where the middle of the car is; null on a road or far from a pavement. */
  private beyond(c: Car): number | null { let near: number | null = null; for (const e of this.w.edgesNear(c.x, c.y)) { const k = this.w.project(e, c.x, c.y), a = Math.abs(k.lat) - halfAt(e, k.s, k.lat); if (k.over > .5 || Math.abs(this.w.at(e, 1, k.s, 0).z - c.z) > 2.5) continue; if (a < -.35) return null; if (a < 6 && e.cls >= 2 && e.cls <= 7) near = Math.min(near ?? 99, a); } return near; }
  private watch(c: Car, dt: number) {
    const v = Math.abs(c.v); if (v < 1.6) { this.pave = Math.max(0, this.pave - dt); return; } const on = this.beyond(c); this.pave = on === null ? Math.max(0, this.pave - dt) : Math.min(2, this.pave + dt); const C = Math.cos(c.h) * Math.sign(c.v || 1), S = Math.sin(c.h) * Math.sign(c.v || 1), hot = this.pave > .15 && on !== null, reach = hot ? 7 + v * 1.1 : v > 7 ? 5 + v * .8 : 0; if (!reach) return;
    for (const q of this.W.peds) {
      const dx = q.x - c.x, dy = q.y - c.y; if (dx > reach || dx < -reach || dy > reach || dy < -reach || Math.abs(q.z - c.z) > 2.5 || q.down || q.cross || q.firm) continue; const f = dx * C + dy * S, l = Math.abs(dy * C - dx * S);
      if (hot) { const d = hyp(dx, dy), was = this.of(q); if (d > reach || f < -5) continue; if (was?.act === 'dodge' && l >= c.wid / 2 + .95) { /* out of the way: stays there until the car is by */ was.at = 0; was.t = f > -3 ? .3 : 0; continue; } /* right in front of it only a jump to the side helps, see aside.ts */ if (f > 0 && l < c.wid / 2 + .95 && !q.seat && was?.act !== 'door') { if (was?.act === 'dodge') was.t = .3; else { const k = this.begin(q, 'dodge', .3, 'car', c.x, c.y); if (k) { if (!k.said) k.cry = Math.min(.25, k.cry < 0 ? 1 : k.cry); q.still = 1e8; q.clip = undefined; q.mate = null; q.way = 'run'; } } const k = this.of(q); if (k) { k.x = c.x; k.y = c.y; k.at = (dy * C - dx * S >= 0 ? 1 : -1) * 1.6; k.ring = c.h + (c.v < 0 ? Math.PI : 0); } continue; } if (l < 3.4 + v * .16 && f < reach) { if (!was || was.act !== 'run' && was.act !== 'door' && was.act !== 'rest') this.fright(q, c.x, c.y, 'car', 4 + this.rnd() * 3); else if (was) { was.x = c.x; was.y = c.y; was.t = Math.max(was.t, 1.5); } } else if (!was && d > 8) this.bystander(q, c.x, c.y); continue; }
      /* far too fast through a street of people: somebody calls out */ if (v > 11 && this.t > this.rushT && l < 8 && f > -4 && !q.kid && v > q.e.speed / 3.6 * 1.3) { this.rushT = this.t + 2.6 + this.rnd() * 2.4; this.events.push({ t: 'cry', q, what: this.rnd() < .55 ? 'shout' : 'gasp', n: Math.floor(this.rnd() * 1e4) }); }
      /* fast along the kerb: they take a step back */ if (f < 0 || f > reach || l > c.wid / 2 + 1.5 || q.seat || this.of(q)) continue; const sd = Math.sign(q.lat) || 1, off = Math.abs(q.lat) - halfAt(q.e, q.s, q.lat); if (off > 1.3) continue; const b = this.W.span(q.e, sd, Math.round(q.s)); if (!b || b.b < off + .3) continue; if (q.still > 0) { const k = this.begin(q, 'back', .7, 'car', c.x, c.y); if (k) k.at = Math.min(b.b, off + .9); } else { q.want = Math.min(b.b, off + .9); q.think = 1.6; }
    }
  }
  /** Those who are far enough: some film it, some shake a fist. */
  private bystander(q: Ped, x: number, y: number) { if (q.mate || q.n || q.kid || q.seat || (this.was.get(q) ?? -99) > this.t - 25) return; this.was.set(q, this.t); const u = this.rnd(); if (u < .34) this.begin(q, 'film', 5 + this.rnd() * 5, 'car', x, y); else if (u < .5 && !this.of(q)) { const k = this.begin(q, 'fist', 2.8 + this.rnd(), 'car', x, y); if (k && this.bones(k)) this.events.push({ t: 'fist', q, n: Math.floor(this.rnd() * 1e4) }); } }
  /** Something loud or bad: everybody within r metres, and those who come near it while it is fresh. Returns whether anybody was there. */
  panic(x: number, y: number, z: number, r: number, why: Fear, long = 9): boolean {
    const o = this.fears.find(f => f.why === why && hyp(f.x - x, f.y - y) < r * .4); if (o) { o.x = x; o.y = y; o.t = long; o.r = Math.max(o.r, r); if (why === 'shot') for (const c of this.list) if (c.act === 'run' && hyp(c.q.x - x, c.q.y - y) < r) { c.t = Math.max(c.t, 4); c.x = x; c.y = y; } } else { if (this.fears.length > 3) this.fears.shift(); this.fears.push({ x, y, z, r, t: long, why, met: new WeakSet() }); } return this.dread(true);
  }
  private dread(all = false): boolean {
    let any = false; for (const f of this.fears) for (const q of this.W.peds) {
      const d = hyp(q.x - f.x, q.y - f.y); if (d > f.r || Math.abs(q.z - f.z) > 6 || q.firm) continue; any = true; const c = this.of(q); if (q.down || f.met.has(q) || c && c.act !== 'film' && c.act !== 'watch' && c.act !== 'come' && c.act !== 'back' && c.act !== 'fist') continue; /* sound takes a moment to be understood, further out a little longer */ if (!all && this.list.length >= MOST) continue; f.met.add(q); const u = this.rnd(), long = 5 + this.rnd() * 5;
      if (f.why === 'fire' || f.why === 'car' || q.kid || q.kin || q.mate || q.n) { this.fright(q, f.x, f.y, f.why, long); continue; }
      if (f.why === 'blow' && d > 6) { if (u < .3) this.begin(q, 'film', 6 + this.rnd() * 5, f.why, f.x, f.y); else if (u < .42) this.begin(q, 'call', 5, f.why, f.x, f.y); else if (u < .8) this.fright(q, f.x, f.y, f.why, long); continue; }
      if (u < .05 && f.why === 'blow') { this.events.push({ t: 'brave', q }); continue; } if (u < .19) { const k = this.begin(q, 'duck', 1.6 + this.rnd() * 2.2, f.why, f.x, f.y); if (k) { k.then = 'run'; k.cry = .1 + this.rnd() * .5; } } else if (u < .3 && d < 16) { const k = this.begin(q, 'freeze', 3 + this.rnd() * 3, f.why, f.x, f.y); if (k) k.then = 'run'; } else if (u < .4 && d > 13) this.begin(q, 'call', 4.5 + this.rnd() * 2, f.why, f.x, f.y); else this.fright(q, f.x, f.y, f.why, long);
    } return any;
  }
  /** A crash: a small crowd comes nearer and keeps its distance. */
  crash(x: number, y: number, z: number, v: number) {
    /* one bump after the other: somebody tells you, but nobody gathers again */ if (this.t - this.crashed < 18 && v > 3 && this.t > this.rushT) { let b: Ped | null = null, bd = 28; for (const q of this.W.peds) { if (q.down || q.kid || q.firm || Math.abs(q.z - z) > 3) continue; const d = hyp(q.x - x, q.y - y); if (d < bd) { bd = d; b = q; } } if (b) { this.rushT = this.t + 3 + this.rnd() * 2; this.events.push(this.rnd() < .4 ? { t: 'fist', q: b, n: Math.floor(this.rnd() * 1e4) } : { t: 'cry', q: b, what: 'shout', n: Math.floor(this.rnd() * 1e4) }); } }
    if (this.t - this.crashed < 18 || v < 5) return; this.crashed = this.t; let n = 0, cry = 0; const l = this.W.peds.filter(q => !q.down && !q.firm && !q.kid && !q.mate && !q.seat && !q.cross && Math.abs(q.z - z) < 3 && hyp(q.x - x, q.y - y) < 42 && !this.of(q)).sort((a, b) => hyp(a.x - x, a.y - y) - hyp(b.x - x, b.y - y));
    for (const q of l) { const d = hyp(q.x - x, q.y - y); if (cry < 2 && d < 24) { cry++; this.cry(q, 'gasp'); } if (d < 6) { this.fright(q, x, y, 'car', 1.6); continue; } if (n >= CROWD || this.rnd() < .2) continue; const k = this.begin(q, 'come', 14, 'crash', x, y); if (k) { n++; k.ring = 7 + this.rnd() * 4; } }
  }
  /** Something burns: who stands near it goes away. */
  fire(x: number, y: number, z: number) { this.panic(x, y, z, 17, 'fire', 2.5); }

  // One person ------------------------------------------------------------------------------------------------------
  private begin(q: Ped, act: Act, t: number, why: Nerve['why'], x: number, y: number): Nerve | null {
    let c = this.of(q); if (!c) { if (this.list.length >= MOST) return null; c = { q, act, t, why, x, y, v: q.v, way: q.way, clip: q.clip, still: q.still, row: -1, said: false, cry: -1, at: 0, then: null, door: null, beat: 0, ring: 8 }; this.list.push(c); } else { this.unpose(c); c.act = act; c.t = t; c.why = why; c.x = x; c.y = y; }
    if (act === 'film' || act === 'call' || act === 'watch' || act === 'duck' || act === 'freeze' || act === 'fist' || act === 'rest') { if (q.cross) { this.list.splice(this.list.indexOf(c), 1); return null; } q.still = 1e8; q.now = 0; q.way = c.way; q.clip = act === 'film' ? 'text' : act === 'call' ? 'phone' : act === 'watch' ? 'look' : 'stand'; q.sure = false; } return c;
  }
  /** Runs. The one who leads takes the others along. */
  private fright(q: Ped, x: number, y: number, why: Fear, t: number) {
    if (q.mate) q = q.mate; const seat = !!q.seat, sd = Math.sign(q.lat) || 1; if (seat && !this.W.span(q.e, sd, Math.round(q.s))) return; const c = this.begin(q, 'run', t * (why === 'car' ? .7 : 1), why, x, y); if (!c) return; if (seat) { q.seat = undefined; c.still = 0; }
    /* who stood or sat has no speed of his own */ if (c.v < .5) c.v = 1.1 + this.rnd() * .3; q.still = 0; q.clip = undefined; q.way = 'run'; /* nobody runs for his life with the shopping */ q.bag = false; let slow = !!q.n && (q.kin || false); for (const o of this.W.peds) if (o.mate === q && o.kid) slow = true; q.v = slow ? 2.7 : RUN[0] + this.rnd() * (RUN[1] - RUN[0]); q.now = Math.max(q.now, 1.5); q.next = 1e9; q.think = 0; q.held = 0; if (seat || q.lat === 0) q.think = 0; this.away(c);
    if (c.cry < 0 && !c.said) c.cry = this.rnd() * .7; if (why !== 'car' && !q.n && this.rnd() < .4) c.door = this.shop(c);
  }
  private away(c: Nerve) { const q = c.q, o = this.w.at(q.e, 1, q.s, q.lat), k = (q.x - c.x) * Math.cos(o.h) + (q.y - c.y) * Math.sin(o.h); if (Math.abs(k) > .6 || !c.said) q.dir = k >= 0 ? 1 : -1; }
  /** The door of a shop on this pavement, ahead of the one who runs. */
  private shop(c: Nerve): Nerve['door'] {
    const q = c.q, sd = Math.sign(q.lat) || 1; for (const t of this.w.tiles.values()) { if (q.x < t.ox - 20 || q.y < t.oy - 20 || q.x > t.ox + 1020 || q.y > t.oy + 1020) continue; for (const { x, y } of shopsIn(t)) { if (Math.abs(x - q.x) > 28 || Math.abs(y - q.y) > 28) continue; const k = this.w.project(q.e, x, y), g = (k.s - q.s) * q.dir; if (g < 3 || g > 26 || k.lat * sd <= 0 || k.over > .1) continue; const b = this.W.span(q.e, sd, Math.round(k.s)), off = Math.abs(k.lat) - halfAt(q.e, k.s, k.lat); if (!b || off - b.b > 3.2 || off < b.a) continue; return { x, y, s: k.s }; } } return null;
  }
  private cry(q: Ped, what: Cry) { while (this.voices.length && this.t - this.voices[0] > SPELL) this.voices.shift(); if (this.voices.length >= VOICES) return; this.voices.push(this.t); this.events.push({ t: 'cry', q, what, n: Math.floor(this.rnd() * 1e4) }); }
  private bones(c: Nerve): Ragdoll | null { if (c.row >= 0) return this.dolls[c.row].d; const i = this.dolls.findIndex(d => !d.by); if (i < 0) return null; const { d } = this.dolls[i], q = c.q; this.dolls[i].by = c; c.row = i; d.stand(q.x, q.y, q.z, q.h); q.row = FIRST + i; q.doll = d.p; q.base = q.z; return d; }
  private unpose(c: Nerve) { if (c.row < 0) return; const o = this.dolls[c.row], q = c.q; o.by = null; c.row = -1; /* a fight may have given this person bones of its own meanwhile */ if (q.doll === o.d.p) { q.row = undefined; q.doll = undefined; q.base = undefined; } }
  /** Back to what they did, or on with the walk. */
  private done(c: Nerve, gone = false) { this.unpose(c); const i = this.list.indexOf(c); if (i >= 0) this.list.splice(i, 1); const q = c.q; if (gone) return; q.v = c.v < .5 ? c.still > 1e7 && c.act !== 'run' ? c.v : 1.1 : c.v; q.way = c.way; q.next = 40 + this.rnd() * 90; q.think = 0; /* who has not run stays where he was */ if (c.still > 0 && c.act !== 'rest' && c.act !== 'run' && c.act !== 'dodge') { q.still = c.still; q.clip = c.clip; if (q.clip === 'talk' || q.clip === 'listen') q.next = this.rnd() * 14; } else { q.still = 0; q.clip = undefined; q.now = q.v; } }
  private face(q: Ped, x: number, y: number, dt: number) { const d = angle(Math.atan2(y - q.y, x - q.x) - q.h), m = 6 * dt; q.h += clamp(d, -m, m); }
  private hold(c: Nerve, p: Pose, dt: number, k = 9) { const q = c.q, d = this.bones(c); if (!d) return; q.base = q.z; d.towards(q.x, q.y, q.z, q.h, p, Math.min(1, dt * k)); }
  private one(c: Nerve, dt: number) {
    const q = c.q; if (q.seen !== undefined && !this.W.peds.includes(q)) { this.done(c, true); return; } /* a car, a fight or a fall has him now */ if (q.down && c.act !== 'door') { this.done(c, true); q.way = c.way; if (q.v > 2.4) q.v = c.v < .5 ? 1.2 : c.v; return; }
    c.t -= dt; c.beat += dt; if (c.cry >= 0 && (c.cry -= dt) < 0) { if (!c.said) this.cry(q, c.why === 'shot' || c.why === 'blow' ? 'scream' : this.rnd() < .5 ? 'yelp' : 'scream'); c.said = true; c.cry = -1; }
    if (c.act === 'run') {
      if (c.door && Math.abs(c.door.s - q.s) < .7 && !q.cross) { c.act = 'door'; c.t = 3; q.down = true; return; }
      /* nobody waits at a crossing with a scream in the ear, but who is on the road runs over it */ if (q.cross && q.waitT > .25) { q.last = q.cross; q.cross = null; q.waitT = -1; } q.next = 1e9; if (q.still > 0) q.still = 0; if (c.t > 0 || q.cross) return;
      const k = this.begin(q, 'rest', 3.2 + this.rnd() * 3, c.why, c.x, c.y); if (k) { k.beat = 0; if (this.rnd() < .5) this.cry(q, 'pant'); } return;
    }
    if (c.act === 'dodge') { const ch = Math.cos(c.ring), sh = Math.sin(c.ring), x = q.x - sh * c.at * dt, y = q.y + ch * c.at * dt; if (!this.W.solids(x, y, .3).some(o => hyp(o.x - x, o.y - y) < o.r + .3) && !this.w.solids.hit(x, y, q.z + 1, .25)) { q.x = x; q.y = y; q.phase += Math.abs(c.at) * dt * 4.4; } q.v = 3; this.face(q, c.x, c.y, dt); this.hold(c, c.at ? LEAP : c.said && c.beat < 2 ? HANDS : STAND, dt, c.at ? 13 : 7); if (c.t > 0) return; const e = q.e, k = this.w.project(e, q.x, q.y), sd = Math.sign(q.lat) || 1, b = this.W.span(e, sd, Math.round(k.s)); if (b && k.over < .1 && k.lat * sd > 0) { const h = halfAt(e, k.s, k.lat), off = Math.abs(k.lat) - h, to = clamp(off, b.a, b.b); if (Math.abs(to - off) > .08 && c.t > -4) { /* back onto the free strip on foot */ this.unpose(c); const o = this.w.at(e, 1, k.s, sd * (h + to)), d = hyp(o.x - q.x, o.y - q.y) || 1, m = Math.min(d, 2.6 * dt); q.x += (o.x - q.x) / d * m; q.y += (o.y - q.y) / d * m; q.phase += m * 4.4; this.face(q, o.x, o.y, dt); return; } q.s = k.s; q.lat = sd * (h + to); } this.unpose(c); if (c.v < .5) c.v = 1.2; this.fright(q, c.x, c.y, 'car', 4 + this.rnd() * 3); return; }
    if (c.act === 'door') { const D = c.door!, dx = D.x - q.x, dy = D.y - q.y, d = hyp(dx, dy); this.face(q, D.x, D.y, dt * 1.5); const v = 2.6 * dt; if (d < .3 || c.t <= 0) { this.done(c, true); for (const o of this.W.peds) if (o.mate === q) { o.mate = null; o.n = 0; } const i = this.W.peds.indexOf(q); if (i >= 0) this.W.peds.splice(i, 1); return; } q.x += dx / d * Math.min(v, d); q.y += dy / d * Math.min(v, d); q.phase += v * 4.4; q.v = 2.6; return; }
    if (c.act === 'back') { const sd = Math.sign(q.lat) || 1, h = halfAt(q.e, q.s, q.lat), off = Math.abs(q.lat) - h, g = clamp(c.at - off, 0, 1.7 * dt); q.lat = sd * (h + off + g); const o = this.w.at(q.e, 1, q.s, q.lat); q.x = o.x; q.y = o.y; this.face(q, c.x, c.y, dt * .5); if (c.t <= 0) this.done(c); return; }
    if (c.act === 'come') { /* along the pavement to where they see it */ const d = hyp(q.x - c.x, q.y - c.y); if (c.beat < dt * 1.5) { q.still = 0; q.clip = undefined; q.v = 1.75; q.now = 1.2; q.way = 'brisk'; q.next = 1e9; const o = this.w.at(q.e, 1, q.s, q.lat); q.dir = (c.x - q.x) * Math.cos(o.h) + (c.y - q.y) * Math.sin(o.h) >= 0 ? 1 : -1; c.v = c.v < .5 ? 1.1 : c.v; c.at = d; } if (q.cross) return; const o = this.w.at(q.e, 1, q.s, q.lat), left = ((c.x - q.x) * Math.cos(o.h) + (c.y - q.y) * Math.sin(o.h)) * q.dir; if (d < c.ring || left < 1.5 || c.t <= 0 || d > c.at + 6) { const u = this.rnd(), k = this.begin(q, u < .45 ? 'film' : 'watch', 9 + this.rnd() * 12, 'crash', c.x, c.y); if (k) { k.still = 0; if (u > .85) q.clip = 'phone'; } } return; }
    // The others stand.
    if (q.still < 1e7) q.still = 1e8; this.face(q, c.x, c.y, dt);
    if (c.act === 'duck') this.hold(c, DUCK, dt, 11); else if (c.act === 'freeze') this.hold(c, HANDS, dt); else if (c.act === 'fist') this.hold(c, Math.sin(c.beat * 13) > 0 ? FIST : SHAKE, dt, 14); else if (c.act === 'rest' && c.beat < 2.4 && !q.n) this.hold(c, BREATH, dt, 6); else if (c.act === 'rest' && c.row >= 0) { this.hold(c, STAND, dt, 7); if (c.beat > 3) { this.unpose(c); q.clip = 'look'; } }
    if (c.t > 0) return; if (c.act === 'call') this.events.push({ t: 'tell', x: c.x, y: c.y }); if (c.then === 'run') { c.then = null; this.fright(q, c.x, c.y, c.why as Fear, 4 + this.rnd() * 4); return; } if (c.act === 'rest') c.still = 0; this.done(c);
  }
  /** The mode or the drive ends. */
  clear() { for (const c of [...this.list]) this.done(c); this.fears.length = 0; this.events.length = 0; }
}
/** the first row for them: behind those who fall and those who fight */ export const FIRST = MAX_FALLS + 8;

