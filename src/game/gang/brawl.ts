/** The fight on the street: who is hit, what people do then, who falls, what falls out of a pocket. Moves people, knows no picture and no screen. */
import { MAX_FALLS } from '../../core/knock';
import { HIP_L, HIP_R, Ragdoll, SH_L, SH_R, STAND, type Box, type Ground } from '../../core/ragdoll';
import type { Ped } from '../../core/walkers';
import { BLOWS, Fists, HOLD, type Move } from './fists';
import { adult, nature, type Nature } from './folk';
import { Health, TAKES } from './health';
import type { Deed } from './heat';
import { AIM, LOW, FLINCH, GUARD, STRIKE, UP, WIND } from './poses';

/** Rows of bones for people in a fight, after those of core/knock.ts. */ export const ROWS = 8;
/** seconds and metres until somebody who is out is gone */ export const STAY = 45, AWAY = 60; const /** at the latest, also in sight */ LATEST = 70, /** m/s */ FLEE = 4.3, COME = 2.5, PER_M = 4.4;
/** Soft lock, m. */ export const LOCK = 3; const /** a hand reaches notes on the ground */ PICK = .95, NOTES = 60;

/** Anybody who can be hit: a person on the pavement or an officer. */
export interface Body { x: number; y: number; z: number; h: number; v: number; row?: number; doll?: Float32Array; base?: number }
export interface Cop extends Body { /** seconds without strength */ dazed: number; out: boolean; /** strength that is left */ hp?: number }
export interface Me { x: number; y: number; z: number; h: number; v: number }
export type State = 'hit' | 'run' | 'yield' | 'fight' | 'fall' | 'rise' | 'out' | 'aim' | 'armed' | 'seat' | 'shout';
export interface Case { q: Body; ped: Ped | null; cop: Cop | null; n: Nature; hp: number; state: State; t: number; row: number; hold: number; /** speed from the blow */ vx: number; vy: number; paid: boolean; /** seconds to the next blow, and into this one, -1 = none */ next: number; swing: number; landed: boolean; still: boolean; turn: number; /** somebody of a crew or a guard: crews.ts says what he does */ pose?: 'low' | 'aim' | 'walk'; post?: { x: number; y: number } | null; face?: number; /** he sat in a car that is gone now */ from?: boolean }
export interface Notes { x: number; y: number; z: number; n: number; t: number; id: number }
export type BrawlEvent = { t: 'swing'; move: Move } | { t: 'blow'; x: number; y: number; z: number; hard: boolean; mine: boolean; /** by a shot, not by a hand */ shot?: boolean } | { t: 'down'; cop: boolean } | { t: 'cash'; n: number } | { t: 'drop'; n: number } | { t: 'zero' } | { t: 'deed'; what: Deed; seen: boolean } | { t: 'peace' } | { t: 'scream' };
export interface Street { /** fear spreads: the people of core/moodsPeople.ts run by the ways of the street. Without it they run from here */ fear?(x: number, y: number, z: number, r: number, why: 'blow' | 'shot'): void; /** the list itself: people who are gone leave it */ peds: Ped[]; cops: readonly Cop[]; ground: Ground; boxes: readonly Box[]; /** a place of peace */ peace(x: number, y: number): boolean; rnd(): number }
const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), clampTurn = (d: number, m: number) => d > m ? m : d < -m ? -m : d;

export class Brawl {
  readonly fists = new Fists(); readonly cases: Case[] = []; readonly notes: Notes[] = []; readonly events: BrawlEvent[] = [];
  /** a step towards the one who is meant, for the feet; 0 = none */ readonly lunge = { x: 0, y: 0 }; /** the one who is meant */ aim: Body | null = null; /** how hard you were hit just now, 1 to 0 */ shaken = 0;
  private dolls = Array.from({ length: ROWS }, () => ({ doll: new Ragdoll(), by: null as Case | null })); private seeds = new WeakMap<object, number>(); private id = 0; private where = { x: 0, y: 0, t: 9 }; private watchT = 0;
  /** health is that of the player in every mode */ constructor(readonly s: Street, readonly health = new Health()) {}

  private seed(q: object) { let n = this.seeds.get(q); if (n === undefined) this.seeds.set(q, n = Math.floor(this.s.rnd() * 2 ** 31)); return n; }
  of(q: Body): Case | undefined { for (const c of this.cases) if (c.q === q) return c; return undefined; }
  private open(q: Body, ped: Ped | null, cop: Cop | null, driver = false): Case {
    let c = this.of(q); if (c) return c; const n = nature(this.seed(q), driver); if (cop) { n.hp = cop.hp ?? 5; n.answer = 'fight'; n.cash = 0; }
    c = { q, ped, cop, n, hp: n.hp, state: cop ? 'fight' : 'hit', t: 0, row: -1, hold: 0, vx: 0, vy: 0, paid: false, next: .7, swing: -1, landed: false, still: false, turn: 0 }; this.cases.push(c); if (ped) { ped.down = true; ped.seat = undefined; ped.bag = false; ped.clip = undefined; ped.still = 0; ped.cross = null; } return c;
  }
  private to(c: Case, s: State) { if (s === 'fight' && c.pose) s = 'armed'; if (s === 'run') c.pose = undefined; /* who gets away calls the police */ if (s === 'run' && c.state !== 'run' && c.hp < c.n.hp && this.yours) this.events.push({ t: 'deed', what: 'blow', seen: true }); c.state = s; c.t = 0; c.swing = -1; if (s === 'run' || s === 'fight' && !this.close(c, 2)) this.free(c); }
  private near = { x: 0, y: 0 }; private close(c: Case, r: number) { return (c.q.x - this.near.x) ** 2 + (c.q.y - this.near.y) ** 2 < r * r; }
  /** A row of bones: a free one, else that of the one who has been lying longest. */
  private bones(c: Case): Ragdoll | null {
    if (c.row >= 0) return this.dolls[c.row].doll; let i = this.dolls.findIndex(d => !d.by); if (i < 0) { let old: Case | null = null; for (const o of this.cases) if (o.state === 'out' && o.t > 6 && (!old || o.t > old.t)) old = o; if (!old) return null; i = old.row; this.gone(old); }
    const d = this.dolls[i]; d.by = c; c.row = i; const q = c.q; d.doll.stand(q.x, q.y, q.z, q.h); q.row = MAX_FALLS + i; q.doll = d.doll.p; q.base = q.z; return d.doll;
  }
  /** Somebody of a crew takes what he carries into the hand. */
  arm(q: Ped): Case | undefined { const was = this.of(q); if (was) return was; if (q.down || !adult(q)) return undefined; const c = this.open(q, q, null); c.n = { ...c.n, answer: 'fight' }; c.pose = 'low'; c.state = 'armed'; c.t = 0; return c; }
  /** He has had enough. */ quit(q: Ped) { const c = this.of(q) ?? this.open(q, q, null); if (c.state !== 'out') this.to(c, 'run'); }
  /** Back to the street as he was. */ release(q: Ped) { const c = this.of(q); if (!c || c.state === 'out') return; this.free(c); this.cases.splice(this.cases.indexOf(c), 1); q.down = false; q.v = 0; q.way = undefined; }
  /** An officer raises the arm at you; told in every step in which it stays up. */
  aims(q: Cop) { const c = this.open(q, null, q); if (c.state === 'fight' || c.state === 'aim') { if (c.state !== 'aim') this.to(c, 'aim'); c.t = 0; } }
  private free(c: Case) { if (c.row < 0) return; this.dolls[c.row].by = null; c.row = -1; c.q.row = undefined; c.q.doll = undefined; c.q.base = undefined; }
  /** Leaves the street. */
  private gone(c: Case) { this.free(c); const i = this.cases.indexOf(c); if (i >= 0) this.cases.splice(i, 1); if (c.ped) { const k = this.s.peds.indexOf(c.ped); if (k >= 0) this.s.peds.splice(k, 1); } }

  // You ---------------------------------------------------------------------------------------------------------------
  /** Nearest one who can be meant, within r metres and not behind you. */
  private find(me: Me, r: number, cone: number): { q: Body; ped: Ped | null; cop: Cop | null } | null {
    let best = r, out: { q: Body; ped: Ped | null; cop: Cop | null } | null = null; const look = (q: Body, ped: Ped | null, cop: Cop | null) => { const dx = q.x - me.x, dy = q.y - me.y, d = Math.hypot(dx, dy); if (d >= best || Math.abs(q.z - me.z) > 1.4 || d > .5 && Math.abs(angle(Math.atan2(dy, dx) - me.h)) > cone) return; best = d; out = { q, ped, cop }; };
    for (const q of this.s.peds) { if (Math.abs(q.x - me.x) > r || Math.abs(q.y - me.y) > r || !adult(q)) continue; const c = this.of(q); if (c ? c.state === 'out' || c.state === 'fall' : q.down) continue; look(q, q, null); } for (const q of this.s.cops) if (!q.out) look(q, null, q); return out;
  }
  /** The button. */
  punch(me: Me) { if (this.health.v <= 0) return; if (this.fists.press(me.v)) this.events.push({ t: 'swing', move: this.fists.move! }); }
  guard(on: boolean) { this.fists.guard = on && this.health.v > 0; }
  /** BOOMFIST: where the blow lands */ boom: ((me: Me) => void) | null = null;
  private land(me: Me, m: Move) {
    this.boom?.(me);
    const b = BLOWS[m], t = this.find(me, b.reach + .3 + (this.club ? .45 : 0), 1.15); if (!t) { for (const q of this.s.peds) if (!adult(q) && Math.hypot(q.x - me.x, q.y - me.y) < 3) { this.where.x = me.x; this.where.y = me.y; this.where.t = 0; break; } return; }
    if (this.s.peace(t.q.x, t.q.y) || this.s.peace(me.x, me.y)) { this.where.x = me.x; this.where.y = me.y; this.where.t = 0; this.events.push({ t: 'peace' }); return; }
    const a = Math.atan2(t.q.y - me.y, t.q.x - me.x), c = this.open(t.q, t.ped, t.cop); this.fists.meet(); const k = this.club && m !== 'kick' ? 1.7 : 1; this.blow(c, this.club && m !== 'kick' ? this.club : b.n, Math.cos(a) * b.push * k, Math.sin(a) * b.push * k, k > 1 || m === 'hook' || m === 'kick'); this.where.x = c.q.x; this.where.y = c.q.y; this.where.t = 0;
    if (c.cop) this.events.push({ t: 'deed', what: 'officer', seen: true }); else if (c.state !== 'out') this.events.push({ t: 'deed', what: 'blow', seen: this.seen(c) }); this.crowd(c);
  }
  /** false while something happens that is not your work */ private yours = true; lies(q: Body) { const s = this.of(q)?.state; return s === 'out' || s === 'fall' || s === 'seat'; }
  /** A shot has met somebody: a puff of dust, and the fall. False in a place of peace: nothing happens there. */
  shot(q: Body, vx: number, vy: number, n: number): boolean {
    const cop = this.s.cops.includes(q as Cop) ? q as Cop : null, ped = cop ? null : q as Ped; if (ped && !adult(ped) || this.s.peace(q.x, q.y)) return false; if (this.lies(q)) return true; const c = this.open(q, ped, cop), d = this.bones(c); c.hp -= n; if (cop) cop.hp = c.hp; this.events.push({ t: 'blow', x: q.x, y: q.y, z: q.z + 1.25, hard: n > 2, mine: true, shot: true }); if (cop) cop.dazed = Math.max(cop.dazed, 1.6);
    if (c.hp <= 0) { this.out(c, vx, vy, .5); return true; } if (!d) { if (ped) this.to(c, 'run'); return true; } if (n > 2 || c.n.hp - c.hp > 3) { d.push([vx * .3, vy * .3, 0], [vx, vy, .3]); this.to(c, 'fall'); c.still = false; } else { c.vx = vx * .4; c.vy = vy * .4; if (c.n.answer !== 'fight') c.n.answer = 'run'; this.to(c, 'hit'); } return true;
  }
  /** Somebody who comes at you, and somebody who only wants to be away. */ dare(q: Ped) { if (!adult(q) || q.down || this.of(q)) return; const c = this.open(q, q, null); c.n = { ...c.n, answer: 'fight' }; this.to(c, 'fight'); }
  flee(q: Ped) { this.to(this.open(q, q, null), 'run'); }
  /** A loud noise: those near by run. Returns whether anybody has heard it. */
  panic(x: number, y: number, z: number, r: number): boolean {
    if (this.s.fear) { this.where.x = x; this.where.y = y; this.where.t = 0; this.s.fear(x, y, z, r, 'shot'); return this.s.cops.some(q => !q.out && Math.hypot(q.x - x, q.y - y) < r * 2) || this.s.peds.some(q => adult(q) && Math.hypot(q.x - x, q.y - y) < r * 2); }
    let any = this.s.cops.some(q => !q.out && Math.hypot(q.x - x, q.y - y) < r * 2), n = 0; for (const c of this.cases) if (c.state === 'run') n++; this.where.x = x; this.where.y = y; this.where.t = 0; let far = false;
    for (const q of this.s.peds) { if (!adult(q)) continue; const l = Math.hypot(q.x - x, q.y - y); if (l < r * 2) any = true; if (l > r || q.down || q.seat || this.of(q) || n >= 14 || Math.abs(q.z - z) > 6 || this.s.peace(q.x, q.y)) continue; n++; this.to(this.open(q, q, null), 'run'); far = true; } if (far && this.watchT <= 0) { this.watchT = 2.5; this.events.push({ t: 'scream' }); } return any;
  }
  /** a bat in the hand: longer and harder */ club = 0;
  /** Somebody else is near enough to see it. */
  private seen(c: Case) { for (const q of this.s.cops) if (!q.out && q !== c.q && Math.hypot(q.x - c.q.x, q.y - c.q.y) < 40) return true; for (const q of this.s.peds) if (q !== c.ped && Math.abs(q.x - c.q.x) < 25 && Math.abs(q.y - c.q.y) < 25 && !(this.of(q)?.state === 'out')) return true; return false; }
  private blow(c: Case, n: number, vx: number, vy: number, hard: boolean) {
    const q = c.q; c.hp -= n; if (c.cop) c.cop.hp = c.hp; c.hold = HOLD; c.vx = vx; c.vy = vy; this.events.push({ t: 'blow', x: q.x, y: q.y, z: q.z + 1.35, hard, mine: true }); if (c.cop) c.cop.dazed = Math.max(c.cop.dazed, .55); const d = this.bones(c); if (c.hp <= 0) { this.out(c, vx, vy, 1.4); return; } if (d) c.q.h = Math.atan2(-vy, -vx); this.to(c, 'hit');
  }
  /** Down for good, with the last push. */
  private out(c: Case, vx: number, vy: number, up: number) { const d = this.bones(c); this.to(c, 'out'); c.still = false; d?.push([vx * .25, vy * .25, 0], [vx * 1.5, vy * 1.5, up]); if (c.cop) { c.cop.out = true; c.cop.dazed = 1e9; } this.pay(c); this.events.push({ t: 'down', cop: !!c.cop }); if (this.yours) this.events.push({ t: 'deed', what: c.cop ? 'officer' : 'down', seen: !!c.cop || this.seen(c) }); }
  private pay(c: Case) { if (c.paid || !c.n.cash) return; c.paid = true; const a = this.s.rnd() * 6.28, x = c.q.x + Math.cos(a) * .55, y = c.q.y + Math.sin(a) * .55, free = !this.s.ground.solid(x, y, c.q.z + .5); this.drop(free ? x : c.q.x, free ? y : c.q.y, c.q.z, c.n.cash); }
  drop(x: number, y: number, z: number, n: number) { if (this.notes.length >= 12) this.notes.shift(); this.notes.push({ x, y, z: this.s.ground.floor(x, y) || z, n, t: 0, id: ++this.id }); this.events.push({ t: 'drop', n }); }
  /** A car of yours has met somebody, v in m/s. False: the car has to stop (a child, a place of peace, no row free). */
  struck(q: Ped, x: number, y: number, h: number, v: number): boolean {
    if (!adult(q) || this.s.peace(q.x, q.y)) return false; const was = this.of(q); if (was && (was.state === 'out' || was.state === 'fall')) return false; const c = this.open(q, q, null), d = this.bones(c); if (!d) { this.gone(c); return true; }
    const s = Math.abs(v), ch = Math.cos(h) * v, sh = Math.sin(h) * v, side = (q.y - y) * Math.cos(h) - (q.x - x) * Math.sin(h) >= 0 ? 1 : -1, o = Math.min(3, s * .25) * side, ox = -Math.sin(h) * o, oy = Math.cos(h) * o, up = Math.min(2.5, s * .16);
    c.hp -= s >= 9 ? 9 : s >= 5 ? 3 : 1; d.push([ch * 1.05 + ox, sh * 1.05 + oy, up], [ch * .45 + ox, sh * .45 + oy, up * .6]); this.where.x = q.x; this.where.y = q.y; this.where.t = 0;
    if (c.hp <= 0) this.out(c, 0, 0, 0); else { this.to(c, 'fall'); c.still = false; this.events.push({ t: 'deed', what: 'blow', seen: this.seen(c) }); } return true;
  }
  /** Something blows up: near by it is the end, further out people fall and run. Children and people in places of peace only step back. */
  blast(x: number, y: number, z: number, size = 1, mine = true) {
    this.yours = mine; this.where.x = x; this.where.y = y; this.where.t = 0; const R = 8 * size, l: { q: Body; ped: Ped | null; cop: Cop | null; d: number }[] = []; for (const q of this.s.peds) l.push({ q, ped: q, cop: null, d: Math.hypot(q.x - x, q.y - y) }); for (const q of this.s.cops) if (!q.out) l.push({ q, ped: null, cop: q, d: Math.hypot(q.x - x, q.y - y) }); l.sort((a, b) => a.d - b.d); let any = false;
    for (const k of l) {
      if (k.d > 28 * size) break; const { q, ped, cop, d } = k; if (Math.abs(q.z - z) > 4 || ped && (!adult(ped) || this.of(q)?.state === 'out') || this.s.peace(q.x, q.y)) continue; any = true;
      if (d >= R) { if (!ped || ped.down || ped.seat || this.s.fear) continue; this.to(this.open(q, ped, null), 'run'); continue; }
      const c = this.open(q, ped, cop), D = this.bones(c); if (!D) { if (ped) this.to(c, 'run'); continue; } const u = 1 - d / R, a = Math.atan2(q.y - y, q.x - x), v = 3 + 6 * u; c.hp -= 9 * u + 1; if (c.hp <= 0) this.out(c, 0, 0, 0); else { this.to(c, 'fall'); c.still = false; if (cop) cop.dazed = Math.max(cop.dazed, 3); } D.push([Math.cos(a) * v, Math.sin(a) * v, 2 + 3 * u], [Math.cos(a) * v * .8, Math.sin(a) * v * .8, 2 + 2.5 * u]);
    } this.yours = true; this.s.fear?.(x, y, z, 45 * size, 'shot'); if (any && !this.s.fear) this.events.push({ t: 'scream' });
  }
  /** Sits in a car whose door somebody opens: what happens to him is told by theft.ts. null = no place for one more. */
  seat(q: Ped): Ragdoll | null { const c = this.open(q, q, null, true), d = this.bones(c); if (!d) { this.gone(c); return null; } c.state = 'seat'; c.t = 0; return d; }
  /** Out of the hands: he falls with the speed he has, or stands with his hands up. */
  leaves(q: Ped, falls: boolean) { const c = this.of(q); if (!c) return; if (!falls && c.row >= 0) { const p = this.dolls[c.row].doll.p; q.h = Math.atan2(-(p[SH_L * 3] - p[SH_R * 3]), p[SH_L * 3 + 1] - p[SH_R * 3 + 1]); } this.to(c, falls ? 'fall' : 'yield'); c.still = false; c.from = true; }
  /** Those near by look, film and run. */ alarm(q: Ped) { const c = this.of(q); if (c) this.crowd(c); }
  /** He keeps his car. */ stays(q: Ped) { const c = this.of(q); if (c) this.gone(c); }
  /** Out of a car, through its door: falls, gets up, runs or fights. away = the way out of the door. */
  pulled(q: Ped, away: number) { const c = this.open(q, q, null, true), d = this.bones(c); this.to(c, 'fall'); d?.push([Math.cos(away) * 1.2, Math.sin(away) * 1.2, .3], [Math.cos(away) * 1.5, Math.sin(away) * 1.5, .3]); }

  // The others --------------------------------------------------------------------------------------------------------
  /** Those near by scream, run, film or call. */
  private crowd(c: Case) {
    if (this.watchT > 0) return; this.watchT = 2.5; if (this.s.fear) { this.s.fear(c.q.x, c.q.y, c.q.z, 16, 'blow'); return; } let any = false;
    for (const q of [...this.s.peds]) { if (q === c.ped || q.down || q.seat || !adult(q)) continue; const d = Math.hypot(q.x - c.q.x, q.y - c.q.y); if (d > 16 || Math.abs(q.z - c.q.z) > 3) continue; any = true; const u = this.s.rnd(); if (d < 7 && u < .5) { const o = this.open(q, q, null); this.to(o, 'run'); } else if (u < .85) { q.still = 5 + u * 4; q.clip = u < .7 ? 'phone' : 'text'; q.now = 0; q.sure = false; q.h = Math.atan2(c.q.y - q.y, c.q.x - q.x); } }
    if (any) this.events.push({ t: 'scream' });
  }
  /** One step, 30 a second. me = null while you sit in a car. at = where you are, look = where the camera looks. */
  step(dt: number, me: Me | null, at: { x: number; y: number }, look: number) {
    const f = this.fists; this.near.x = at.x; this.near.y = at.y; this.health.step(dt); this.watchT -= dt; this.shaken = Math.max(0, this.shaken - dt * 3); this.lunge.x = this.lunge.y = 0; this.aim = null;
    if (me) {
      if (f.move || f.guard) { const t = this.find(me, f.guard ? LOCK : 2.3, f.guard ? 3.2 : 1.7); if (t) { this.aim = t.q; const dx = t.q.x - me.x, dy = t.q.y - me.y, d = Math.hypot(dx, dy) || 1; me.h = angle(me.h + clampTurn(angle(Math.atan2(dy, dx) - me.h), 11 * dt)); if (f.move && d > .95 && f.t < BLOWS[f.move].at + .02) { this.lunge.x = dx / d; this.lunge.y = dy / d; } } }
      const m = f.step(dt); if (m) this.land(me, m);
      for (let i = this.notes.length - 1; i >= 0; i--) { const n = this.notes[i]; if (n.t > .5 && Math.hypot(n.x - me.x, n.y - me.y) < PICK && Math.abs(n.z - me.z) < 1.2) { this.notes.splice(i, 1); this.events.push({ t: 'cash', n: n.n }); } }
      for (const q of this.s.cops) if (!q.out && !this.of(q) && Math.hypot(q.x - me.x, q.y - me.y) < 2.2) this.open(q, null, q);
    } else if (f.move || f.guard) f.stop();
    for (let i = this.notes.length - 1; i >= 0; i--) { const n = this.notes[i]; n.t += dt; if (n.t > NOTES) this.notes.splice(i, 1); }
    if ((this.where.t += dt) < 1.5) this.makeRoom(dt);
    for (let i = this.cases.length - 1; i >= 0; i--) this.one(this.cases[i], dt, me, at, look);
  }
  /** Those who are not in it step back, children and people in places of peace too. */
  private makeRoom(dt: number) { for (const q of this.s.peds) { if (q.down) continue; const dx = q.x - this.where.x, dy = q.y - this.where.y, d = Math.hypot(dx, dy); if (d >= 4 || d < .01) continue; const k = Math.min(1.6 * dt, 4 - d) / d; q.x += dx * k; q.y += dy * k; q.phase += 1.6 * dt * PER_M; } }
  private walk(c: Case, dt: number, a: number, v: number) {
    const q = c.q, G = this.s.ground, go = (h: number) => { const x = q.x + Math.cos(h) * v * dt, y = q.y + Math.sin(h) * v * dt, X = q.x + Math.cos(h) * .5, Y = q.y + Math.sin(h) * .5; if (G.solid(X, Y, q.z + .9)) return false; for (const b of this.s.boxes) { const dx = X - b.x, dy = Y - b.y, C = Math.cos(b.h), S = Math.sin(b.h); if (Math.abs(dx * C + dy * S) < b.len / 2 + .2 && Math.abs(dy * C - dx * S) < b.wid / 2 + .2) return false; } const z = G.floor(x, y); if (Math.abs(z - q.z) > .5) return false; q.x = x; q.y = y; q.z = z; return true; };
    c.turn *= .97; const want = a + c.turn; let ok = false; for (const o of [0, .6, -.6, 1.2, -1.2, 1.9, -1.9]) if (go(want + o)) { if (o) c.turn = angle(c.turn + o); q.h = angle(q.h + clampTurn(angle(want + o - q.h), 9 * dt)); ok = true; break; } if (!ok) c.turn = angle(c.turn + 2); q.v = v; if (c.ped) { c.ped.phase += v * dt * PER_M; c.ped.way = v > 2.3 ? 'run' : 'brisk'; }
  }
  private one(c: Case, dt: number, me: Me | null, at: { x: number; y: number }, look: number) {
    const q = c.q, G = this.s.ground, far = Math.hypot(q.x - at.x, q.y - at.y), ahead = Math.cos(Math.atan2(q.y - at.y, q.x - at.x) - look) > .3; if (c.ped ? !this.s.peds.includes(c.ped) : !this.s.cops.includes(c.cop!)) { this.free(c); this.cases.splice(this.cases.indexOf(c), 1); return; }
    if (c.hold > 0) { c.hold -= dt; return; } c.t += dt; const d = c.row >= 0 ? this.dolls[c.row].doll : null;
    if (c.state === 'out' || c.state === 'fall') {
      if (d && !c.still) { d.step(dt, G, this.s.boxes); q.x = d.x; q.y = d.y; q.base = G.floor(q.x, q.y); if (!c.cop) q.z = q.base; if (c.t > 6 || c.t > 1.4 && d.speed() < .3) c.still = true; }
      if (c.state === 'fall' && (c.still || c.t > 2.2)) { const X = (d ? d.p[HIP_L * 3] + d.p[HIP_R * 3] : q.x * 2) / 2, Y = (d ? d.p[HIP_L * 3 + 1] + d.p[HIP_R * 3 + 1] : q.y * 2) / 2; q.x = X; q.y = Y; q.z = G.floor(X, Y); this.to(c, 'rise'); }
      if (c.state === 'out' && c.ped && (far > AWAY || c.t > STAY && (far > 25 || !ahead) || c.t > LATEST)) this.gone(c); return;
    }
    if (c.state === 'seat') { if (d) { q.x = d.x; q.y = d.y; q.v = 0; q.base = G.floor(q.x, q.y); q.z = q.base; } if (c.t > 9) this.gone(c); return; }
    if (c.state === 'rise') { q.v = 0; d?.towards(q.x, q.y, q.z, q.h, STAND, Math.min(1, dt * 4)); if (c.t > 1.2) this.to(c, c.n.answer === 'fight' ? 'fight' : 'run'); return; }
    if (c.state === 'hit') {
      const k = Math.exp(-7 * dt), x = q.x + c.vx * dt, y = q.y + c.vy * dt; if (!G.solid(x, y, q.z + .9) && Math.abs(G.floor(x, y) - q.z) < .4) { q.x = x; q.y = y; q.z = G.floor(x, y); } c.vx *= k; c.vy *= k; q.v = 0; if (d) { q.base = q.z; d.towards(q.x, q.y, q.z, q.h, c.t < .22 ? FLINCH : c.n.answer === 'fight' ? GUARD : STAND, Math.min(1, dt * (c.t < .22 ? 20 : 8))); }
      if (c.t > .5) this.to(c, c.n.answer === 'yield' ? 'yield' : c.n.answer === 'fight' ? 'fight' : 'run'); return;
    }
    if (c.state === 'yield') { q.v = 0; if (far < 12) q.h = angle(q.h + clampTurn(angle(Math.atan2(at.y - q.y, at.x - q.x) - q.h), 5 * dt)); this.bones(c)?.towards(q.x, q.y, q.z, q.h, UP, Math.min(1, dt * 9)); q.base = q.z; if (c.t > .7) this.pay(c); if (c.t > 5 || far > 9) this.to(c, 'run'); return; }
    if (c.state === 'run') { this.walk(c, dt, Math.atan2(q.y - at.y, q.x - at.x), FLEE); if (c.ped && (far > 75 || c.t > 9 && far > 30 && !ahead)) this.gone(c); return; }
    if (c.state === 'armed') { const P = c.post; if (P && c.pose === 'walk') { this.free(c); this.walk(c, dt, Math.atan2(P.y - q.y, P.x - q.x), 3.7); return; } q.v = 0; if (c.face !== undefined) q.h = angle(q.h + clampTurn(angle(c.face - q.h), 6 * dt)); q.base = q.z; this.bones(c)?.towards(q.x, q.y, q.z, q.h, c.pose === 'aim' ? AIM : LOW, Math.min(1, dt * 9)); return; }
    if (c.state === 'aim') { if (c.t > .25) { this.free(c); this.cases.splice(this.cases.indexOf(c), 1); return; } this.bones(c)?.towards(q.x, q.y, q.z, q.h, AIM, Math.min(1, dt * 10)); q.base = q.z; return; }
    // Fights: comes near, guards, strikes.
    if (!me || this.health.v <= 0 || far > 26) { if (c.cop) { this.free(c); this.cases.splice(this.cases.indexOf(c), 1); } else this.to(c, 'run'); return; }
    const a = Math.atan2(me.y - q.y, me.x - q.x); if (c.cop && far > 1.9) { this.free(c); if (far > 3) this.cases.splice(this.cases.indexOf(c), 1); return; }
    if (far > 1.12 && c.swing < 0) { if (c.cop && c.cop.dazed > 0) return; if (!c.cop) { if (far > 1.6) this.free(c); this.walk(c, dt, a, far > 3 ? COME * 1.5 : Math.min(COME, .6 + (far - 1) * 3)); } if (far > 1.6) return; }
    const D = this.bones(c); q.h = angle(q.h + clampTurn(angle(a - q.h), 7 * dt)); q.base = q.z; if (!c.cop) q.v = 0; if (c.swing < 0) { if ((c.next -= dt) <= 0 && far < 1.35) { c.swing = 0; c.landed = false; } }
    else { c.swing += dt; if (!c.landed && c.swing > .3) { c.landed = true; if (far < 1.45 && !this.s.peace(me.x, me.y)) { const g = this.fists.guard && Math.cos(Math.atan2(q.y - me.y, q.x - me.x) - me.h) > .3; this.events.push({ t: 'blow', x: me.x, y: me.y, z: me.z + 1.35, hard: !g, mine: false }); this.shaken = g ? .3 : 1; if (this.health.hit(c.cop ? TAKES.officer : TAKES.fist, g, Math.atan2(q.y - me.y, q.x - me.x))) { this.events.push({ t: 'zero' }); this.fists.stop(); } } } if (c.swing > .62) { c.swing = -1; c.next = .7 + this.s.rnd() * .9; } }
    D?.towards(q.x, q.y, q.z, q.h, c.swing < 0 ? GUARD : c.swing < .17 ? WIND : c.swing < .4 ? STRIKE : GUARD, Math.min(1, dt * (c.swing < 0 ? 9 : 17)));
  }
  /** Everything that runs ends: you wake up somewhere else. */
  clear() { this.fists.stop(); for (const c of [...this.cases]) { if (c.state === 'out') continue; if (c.cop) { this.free(c); this.cases.splice(this.cases.indexOf(c), 1); } else this.gone(c); } this.notes.length = 0; }
}
