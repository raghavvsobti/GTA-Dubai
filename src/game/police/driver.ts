/** The driver of a police car. Far from you it follows the roads, on your heels it follows the way you took, beside you it drives freely. It sees late, brakes late at times, and goes wide. */
import type { Agent, Ped } from '../../core/traffic';
import { angle, type Spot, type World } from '../../core/world';
import { Ground, lanes, latOf, legal, nearestRoad, on as place, pace, spot, type Roads } from './roads';
import type { Unit } from './units';

/** Where you were, every 3 m. A car that follows it can go wherever you went. */
export const STEP = 3, CRUMBS = 420;
export class Trail {
  readonly x = new Float64Array(CRUMBS); readonly y = new Float64Array(CRUMBS); readonly t = new Float64Array(CRUMBS); /** crumbs laid so far: the newest one is n - 1 */ n = 0;
  clear() { this.n = 0; }
  lay(x: number, y: number, t: number) { const k = (this.n - 1) % CRUMBS; if (this.n) { const d = (this.x[k] - x) ** 2 + (this.y[k] - y) ** 2; if (d < STEP * STEP) return; if (d > 900) this.n = 0; } const i = this.n++ % CRUMBS; this.x[i] = x; this.y[i] = y; this.t[i] = t; }
  /** The nearest crumb, not older than `old` crumbs. -1: none within r. */
  near(x: number, y: number, r: number, old = 160): number { let b = r * r, k = -1; for (let i = this.n - 1, e = Math.max(0, this.n - old); i >= e; i -= 2) { const j = i % CRUMBS, d = (this.x[j] - x) ** 2 + (this.y[j] - y) ** 2; if (d < b) { b = d; k = i; } } return k; }
  at(k: number, out: Spot): Spot { const i = Math.max(0, Math.min(this.n - 2, Math.floor(k))), a = i % CRUMBS, b = (i + 1) % CRUMBS, u = Math.max(0, k - i), dx = this.x[b] - this.x[a], dy = this.y[b] - this.y[a]; out.x = this.x[a] + dx * u; out.y = this.y[a] + dy * u; out.h = Math.atan2(dy, dx); return out; }
}

/** What the police know about you: where they saw you, a moment late. */
export interface Known { x: number; y: number; z: number; h: number; v: number; /** road under you */ g: Ground; len: number; wid: number; foot: boolean; /** seconds since somebody saw you */ age: number }
export interface Scene { w: World; roads: Roads; trail: Trail; known: Known; level: number; units: readonly Unit[]; peds: readonly Ped[]; near(x: number, y: number, o: Agent[]): Agent[]; rnd(): number; /** middle and radius of the search */ zone: { x: number; y: number; r: number }; searching: boolean; /** seconds of the chase */ time: number }

const N = 14, SX = new Float64Array(N), SY = new Float64Array(N), SC = new Float64Array(N), SS = new Float64Array(N), SI = new Int8Array(N), SPOTS = spot(), Q = spot();
const MAX = 40, OA = new Float64Array(MAX), OL = new Float64Array(MAX), OW = new Float64Array(MAX), OH = new Float64Array(MAX), OV = new Float64Array(MAX), OI = new Int8Array(MAX); let on = 0; const NEAR: Agent[] = [], NEAR2: Agent[] = [];
const LANES = new Float64Array(16);
/** How often it judges a corner wrong, how fast it takes one else, and how much faster than you it comes after you: by level. The longer a chase lasts, the more mistakes. */
const BAD = [0, .3, .26, .22, .17, .13], CARE = [.8, .76, .8, .85, .89, .93], CATCH = [0, 5, 7, 11, 15, 20], /** room to your bumper at speed, and when you stand */ ROOM = [0, 9, 5.5, 2, 2, 2], STOOD = [0, 3.4, 2.4, .5, .5, .5];
const clampA = (v: number, m: number) => Math.max(-m, Math.min(m, v));

/** The look around, ten times a second for each car: the way, the lane, the allowed speed. */
export function look(u: Unit, s: Scene, dt: number) {
  const w = s.w, K = s.known, dx = K.x - u.x, dy = K.y - u.y, d = Math.sqrt(dx * dx + dy * dy); u.errT -= dt; if (u.errT <= 0) { u.errT = 3 + s.rnd() * 5; const q = s.rnd(), bad = BAD[s.level] + Math.min(.22, s.time / 420); u.err = q < bad ? 1.22 + s.rnd() * .35 : CARE[s.level] + s.rnd() * .16; }
  mode(u, s, d); if (u.mode === 'near') { beside(u, s, d); return; } if (u.mode !== 'road' && u.mode !== 'trail' && u.mode !== 'search' && u.mode !== 'leave') return;
  // The way ahead as a row of points.
  const v = Math.max(0, u.v), st = Math.max(4, Math.min(9, v * .3)), trail = u.mode === 'trail'; let top = 99, h0 = u.h;
  for (let i = 0; i < N; i++) {
    const far = i * st; if (trail) { s.trail.at(u.crumb + far / STEP, Q); SI[i] = 0; } else { u.way.mid(w, far, Q); SI[i] = u.way.i; } const h = Q.h; SX[i] = Q.x; SY[i] = Q.y; SC[i] = Math.cos(h); SS[i] = Math.sin(h);
    if (i) { const k = Math.abs(angle(h - h0)) / Math.max(st, 11); if (k > .004) { const c = Math.sqrt(u.spec.grip * .82 / k) * u.err; top = Math.min(top, Math.sqrt(c * c + 2 * u.spec.brake * .62 * Math.max(0, far - st - v * .15))); } } h0 = h;
  }
  if (trail) top = Math.min(top, Math.abs(K.v) + CATCH[s.level] + d * .12); else { const e = u.way.e[0]!; top = Math.min(top, u.mode === 'road' ? pace(e) * 1.6 + 6 : u.mode === 'leave' ? pace(e) * .75 : Math.min(pace(e), 15)); if (u.way.left < 5 && u.mode === 'road') top = Math.min(top, 7); }
  gather(u, s, st); const free = pickLane(u, s, trail); u.top = Math.min(top, free);
}

/** Which way to drive now. */
function mode(u: Unit, s: Scene, d: number) {
  const K = s.known, m = u.mode; if (m === 'leave' || m === 'halt' || m === 'block' || m === 'post' || m === 'wreck') { if (m === 'leave') plan(u, s, 0); return; }
  const fresh = K.age < 2.5, flat = Math.abs(K.z - u.z) < 3.5;
  // Nothing gets it closer: round by the roads for a while.
  if (u.bored < 0) u.bored = Math.min(0, u.bored + .1); else if (m === 'near' && d > 9 && Math.abs(u.v) < .6) { u.bored += .1; if (u.bored > 2.5) u.bored = -6; } else u.bored = 0;
  const close = u.bored >= 0 && !s.searching && fresh && flat && !K.foot && d < (m === 'near' ? 46 : 36) && (u.sees || m === 'near' || d < 14);
  // The one behind you takes your way, with corners that can go wrong. Only on your bumper it drives freely.
  if (close && (Math.abs(K.v) < 6 || d < (m === 'near' ? 19 : 13) + (u.role === 'tail' ? ROOM[s.level] : s.level < 3 ? 6 : 20))) { u.mode = 'near'; u.crumb = -1; return; }
  if (!s.searching && s.trail.n > 3 && flat) {
    // On your heels: the crumb beside the car, and on from there.
    if (u.crumb >= 0) { let k = u.crumb; const a = Math.max(0, s.trail.n - CRUMBS + 2); if (k < a) k = -1; else { let b = 1e9, q = k; for (let i = Math.floor(k); i < Math.min(s.trail.n, k + 14); i++) { const j = i % CRUMBS, c = (s.trail.x[j] - u.x) ** 2 + (s.trail.y[j] - u.y) ** 2; if (c < b) { b = c; q = i; } } k = b < 200 ? q : -1; } u.crumb = k; }
    else { const k = s.trail.near(u.x, u.y, 9); if (k >= 0) { const j = k % CRUMBS, i = Math.min(s.trail.n - 1, k + 1) % CRUMBS, h = Math.atan2(s.trail.y[i] - s.trail.y[j], s.trail.x[i] - s.trail.x[j]); if (i !== j && Math.cos(h - u.h) > .3) u.crumb = k; } }
    if (u.crumb >= 0 && u.crumb < s.trail.n - 2 && fresh) { u.mode = 'trail'; return; }
  }
  if (close) { u.mode = 'near'; u.crumb = -1; return; }
  u.crumb = -1; const Z = s.zone; if (s.searching && (Z.x - u.x) ** 2 + (Z.y - u.y) ** 2 < (Z.r * .9) ** 2) { if (u.mode !== 'search') { u.mode = 'search'; u.lookT = 0; } } else if (m !== 'search' || !s.searching) u.mode = 'road';
  if (!s.searching && !fresh && d < 25) { u.mode = 'search'; } plan(u, s, d);
}

/** The roads it takes. */
function plan(u: Unit, s: Scene, d: number) {
  const w = s.w, W = u.way, g = u.g; if (!W.n || !W.here(w, u.x, u.y)) { if (g.edge && g.out < 1) W.set(g.edge, legal(g.edge, g.dir) ? g.dir : g.dir === 1 ? -1 : 1, g.s); else if (!W.n || d > 0 && !rejoin(u, s)) { W.n = Math.min(W.n, 1); } }
  if (!W.n) { rejoin(u, s); if (!W.n) return; }
  if (u.mode === 'road') {
    const e = W.e[0]!, k = W.d[0], o = k === 1 ? -1 : 1, a = s.roads.cost(e, k) - W.s / pace(e), b = legal(e, o) ? s.roads.cost(e, o) - (e.len - W.s) / pace(e) : Infinity; if (b + 7 < a || a === Infinity && b < Infinity) { W.set(e, o, e.len - W.s); u.lane = 0; }
    if (s.roads.cost(W.e[0]!, W.d[0]) < Infinity) W.follow(s.roads, w); while (W.left < 60 + u.v * 2.2 && W.straight(w)); return;
  }
  u.lookT -= .1; if (u.mode === 'search' && (u.lookT <= 0 || (u.lx - u.x) ** 2 + (u.ly - u.y) ** 2 < 900)) { u.lookT = 11 + s.rnd() * 7; const Z = s.zone, K = s.known, a = s.rnd() < .5 ? K.h + (s.rnd() - .5) * 2.2 : s.rnd() * 6.283, r = Z.r * (.25 + s.rnd() * .7); u.lx = Z.x + Math.cos(a) * r; u.ly = Z.y + Math.sin(a) * r; W.n = Math.min(W.n, 2); }
  if (u.mode === 'leave' && (u.lookT <= 0 || (u.lx - u.x) ** 2 + (u.ly - u.y) ** 2 < 900)) { u.lookT = 30; const a = Math.atan2(u.y - s.known.y, u.x - s.known.x) + (s.rnd() - .5); u.lx = u.x + Math.cos(a) * 500; u.ly = u.y + Math.sin(a) * 500; }
  while (W.left < 50 + u.v * 2 && W.toward(w, u.lx, u.ly, u.last, u.id)); u.last = W.e[0]!.id * 2 + (W.d[0] === 1 ? 1 : 0);
}
const FOUND = new Ground();
/** Off the road: the nearest one. */
function rejoin(u: Unit, s: Scene): boolean { if (!nearestRoad(s.w, u.x, u.y, u.h, FOUND)) return false; u.way.set(FOUND.edge!, FOUND.dir, FOUND.s); return true; }

/** Everything that is on the way ahead: how far, how far to the right of the middle, how wide, how fast. */
function gather(u: Unit, s: Scene, st: number) {
  on = 0; if (!u.shown && u.far > 130 && u.mode !== 'leave') return; // nobody is there to see it: it slips through
  const c = Math.cos(u.h), q = Math.sin(u.h); s.near(u.x + c * 24, u.y + q * 24, NEAR); for (let i = 0; i < NEAR.length && on < MAX; i++) add(u, NEAR[i], st);
  if (u.v > 14) { s.near(u.x + c * 82, u.y + q * 82, NEAR2); for (let i = 0; i < NEAR2.length && on < MAX; i++) if ((NEAR2[i].x - u.x - c * 24) ** 2 + (NEAR2[i].y - u.y - q * 24) ** 2 > 1500) add(u, NEAR2[i], st); }
  // Trees, posts and walls count where it leaves the road, or when it has met one.
  if (u.mode === 'trail' || u.fails) for (let k = 0; k < 2; k++) { const l = s.w.solids.ready(u.x + c * k * 14, u.y + q * k * 14); if (!l || k && l === s.w.solids.ready(u.x, u.y)) continue; const D = l.d; for (let i = 0, j = 0; i < l.n && on < MAX - 8; i++, j += 10) { if (D[j + 7] < u.z + .25 || D[j + 6] > u.z + 1.3) continue; const dx = D[j] - u.x, dy = D[j + 1] - u.y, a = dx * c + dy * q; if (a < 0 || a > 24 || Math.abs(dy * c - dx * q) > 9) continue; const C = D[j + 2], S = D[j + 3]; if (!C && !S) put(u, D[j], D[j + 1], 0, 0, D[j + 4] * 2, D[j + 4] * 2, st, false); else put(u, D[j], D[j + 1], Math.atan2(S, C), 0, D[j + 4] * 2, D[j + 5] * 2, st, false); } }
  for (let i = 0; i < s.peds.length && on < MAX; i++) { const p = s.peds[i], dx = p.x - u.x, dy = p.y - u.y; if (dx * dx + dy * dy < 2500 && Math.abs(p.z - u.z) < 3 && !p.down) put(u, p.x, p.y, p.h, 0, 1, 1.2, st, true); }
}
function add(u: Unit, a: Agent, st: number) { if (a === u.body || Math.abs(a.z - u.z) > 3) return; put(u, a.x, a.y, a.h, a.loose && a.id > -100 ? 0 : a.v, a.len, a.wid, st, false); }
function put(u: Unit, x: number, y: number, h: number, v: number, len: number, wid: number, st: number, soft: boolean) {
  let b = 1e9, k = 0; for (let i = 0; i < N; i++) { const d = (SX[i] - x) ** 2 + (SY[i] - y) ** 2; if (d < b) { b = d; k = i; } } if (b > 500 + st * st) return;
  const dx = x - SX[k], dy = y - SY[k], a = k * st + dx * SC[k] + dy * SS[k], ch = Math.cos(h) * SC[k] + Math.sin(h) * SS[k], sh = Math.sqrt(Math.max(0, 1 - ch * ch)), hl = Math.abs(ch) * len / 2 + sh * wid / 2; if (a < -hl - u.hl) return; const lat = dx * SS[k] - dy * SC[k]; if (soft && Math.abs(lat) > 9) return;
  OA[on] = a - hl - u.hl; OL[on] = lat; OW[on] = Math.abs(ch) * wid / 2 + sh * len / 2; OH[on] = hl; OV[on] = v * ch; OI[on++] = k;
}
/** Metres until the first thing in a lane, and its speed in GV. */
let GV = 0; function gap(u: Unit, lane: number, trail: boolean, room: number): number {
  let g = 999; GV = 0; const W = u.way; for (let i = 0; i < on; i++) { const l = trail ? lane : latOf(W.e[SI[OI[i]]]!, W.d[SI[OI[i]]], lane); if (Math.abs(OL[i] - l) > OW[i] + u.hw + room) continue; if (OA[i] < -u.hl * 1.6 && OV[i] <= u.v) continue; /* what stands beside the car is not in front of it */ const a = OA[i] < -1 ? 4 : Math.max(0, OA[i]); if (a < g) { g = a; GV = OV[i]; } } return g;
}
/** The lane that is free the longest. Returns the speed that the thing in front allows. */
function pickLane(u: Unit, s: Scene, trail: boolean): number {
  let n = 0; if (trail) { LANES[n++] = 0; LANES[n++] = -1.6; LANES[n++] = 1.6; if (u.fails) { LANES[n++] = -3.2; LANES[n++] = 3.2; } } else { const e = u.way.e[0]!, d = u.way.d[0], k = lanes(e, d); for (let i = 0; i < k && n < 8; i++) LANES[n++] = i; if ((d === 1 ? e.lb : e.lf) > 0) LANES[n++] = -1; if (k > 1) for (let i = 0; i < k - 1 && n < 13; i++) LANES[n++] = i + .5; LANES[n++] = k - .35; }
  let best = -1e9, to = u.lane, bg = 999, bv = 0; const v = Math.max(3, u.v), calm = u.mode === 'search' || u.mode === 'leave';
  for (let i = 0; i < n; i++) { const l = LANES[i], g = gap(u, l, trail, .25), gv = GV, half = Math.abs(l - Math.round(l)) > .1; const sc = Math.min(90, g + Math.max(-20, gv) * 2.2) - Math.abs(l - u.lane) * (trail ? 1.2 : 4.5) - (l < -.4 && !trail ? calm ? 90 : 26 : 0) - (half ? calm ? 30 : 9 : 0) - (trail ? Math.abs(l) * 1.5 : 0) - (!trail && !calm && s.level > 0 ? l * .4 : 0); if (sc > best) { best = sc; to = l; bg = g; bv = gv; } }
  u.lane = to; if (bg > 200) return 99; const f = Math.max(0, bv); return Math.sqrt(f * f + 2 * u.spec.brake * .7 * Math.max(0, bg - 1.8 - v * .12) * (calm ? .5 : 1 / Math.max(.8, u.err)));
}

const ONP = place();
/** On your heels: each one has its place behind, beside or in front of you. */
let TX = 0, TY = 0, TV = 0;
function beside(u: Unit, s: Scene, d: number) {
  const K = s.known, c = Math.cos(K.h), q = Math.sin(K.h), rx = q, ry = -c, dx = u.x - K.x, dy = u.y - K.y, f = dx * c + dy * q, r = dx * rx + dy * ry, slow = Math.abs(K.v) < 5, L = s.level, touch = L >= 3 && !slow; let sf = 0, sr = 0, dv = 0;
  if (Math.abs(r) > 1) u.side = r > 0 ? 1 : -1; for (let i = 0; i < s.units.length; i++) { const o = s.units[i]; if (o !== u && o.mode === 'near' && o.role === u.role && o.id < u.id) u.side = o.side > 0 ? -1 : 1; }
  const back = -(K.len / 2 + u.hl), w = K.wid / 2 + u.hw; let role = u.role; if (role === 'other') role = 'beside';
  // A side without a road is no side.
  if (role !== 'tail' && K.g.edge && K.g.out < 0) { const e = K.g.edge, al = Math.cos(K.g.h - K.h) >= 0 ? 1 : -1, lim = e.hw - u.hw - .2, at = K.g.lat + al * u.side * (w + .5); if (Math.abs(at) > lim) { const o = K.g.lat - al * u.side * (w + .5); if (Math.abs(o) < lim) u.side = u.side > 0 ? -1 : 1; else role = 'tail'; } }
  if (role === 'tail') { sf = back - (slow ? STOOD[L] : touch && u.push > 0 ? -1 : ROOM[L]); sr = u.role === 'tail' ? 0 : u.side * .8; if (u.role !== 'tail') sf -= 6.5; }
  else if (role === 'beside') { sf = slow ? L < 3 ? -2.5 : .8 : .2; sr = u.side * (w + (slow ? L < 3 ? 1.5 : .3 : touch && u.push > 0 ? -.25 : .8)); }
  else { const past = f > back * -1 - 1; sf = past ? -back + (slow ? .7 : 4) : f + 6; sr = u.side * (past ? slow ? .4 : .7 : w + 1.1); if (past && !slow) dv = -2.5 - L * .4; }
  // First to the side, then past you: nobody drives through you.
  if (role !== 'tail' && f < back * .8 && Math.abs(r) < w) sr = u.side * (w + 1); const lead = .25 + d / (Math.abs(u.v) + 12) * .35;
  TX = K.x + c * (sf + K.v * lead) + rx * sr; TY = K.y + q * (sf + K.v * lead) + ry * sr;
  if (K.g.edge && K.g.out < 0 && K.v > 3) { const e = K.g.edge; const p = s.w.project(e, TX, TY, ONP); if (p.over < 2) { const m = e.hw - u.hw - .1, a = Math.abs(p.lat); if (a > m) { const k = (a - m) * Math.sign(p.lat); TX -= Math.sin(p.h) * k; TY += Math.cos(p.h) * k; } } }
  const e = sf - f, turn = Math.cos(u.h - K.h); TV = turn > .2 ? Math.max(0, K.v + dv + Math.max(-9, Math.min(slow ? 5 : 11, e * (slow ? .8 : .75)))) : Math.sqrt(2 * 4 * Math.max(0, d - 6)) * .8 + 2; if (slow && turn > .2) TV = Math.min(TV, Math.sqrt(2 * 4.5 * Math.max(0, d - 4)) + 1.5);
  // Your bumper, when it is straight ahead.
  const hc = Math.cos(u.h), hs = Math.sin(u.h), a = -dx * hc - dy * hs, l = dy * hc - dx * hs, clearance = a - u.hl - (Math.abs(turn) * K.len + Math.abs(Math.sin(u.h - K.h)) * K.wid) / 2; if (a > 0 && Math.abs(l) < u.hw + K.wid / 2 + .1) TV = Math.min(TV, Math.max(0, K.v * turn) + Math.sqrt(2 * 6 * Math.max(0, clearance - (slow ? STOOD[L] * .85 : 1.2) - u.v * .06 * u.err)) + (touch && u.push > 0 ? 1.8 : 0));
  // On the low levels it gives you room when you stand: there is a way out.
  if (slow && L < 3 && role === 'tail' && a > 0 && Math.abs(l) < u.hw + K.wid / 2 && clearance < STOOD[L] * .7 && Math.abs(u.v) < 1.5) { u.back = .25; u.ease = true; }
  // Which way round what stands between.
  s.near(u.x, u.y, NEAR); const want = angle(Math.atan2(TY - u.y, TX - u.x) - u.h), reach = Math.max(7, u.v * .9), S = s.w.solids.ready(u.x, u.y); let bc = 1e9, way = 0;
  for (let k = 0; k < 7; k++) {
    const o = k === 0 ? 0 : (k & 1 ? 1 : -1) * (k < 3 ? .16 : k < 5 ? .36 : .62), h = u.h + clampA(want, .9) + o, C = Math.cos(h), Z = Math.sin(h); let cost = Math.abs(o) * 1.4 + (o * u.bias < 0 ? .1 : 0), hit = 1;
    for (let i = 0; i < NEAR.length; i++) { const A = NEAR[i]; if (A === u.body || Math.abs(A.z - u.z) > 3) continue; const X = A.x - u.x, Y = A.y - u.y, al = X * C + Y * Z; if (al < 0 || al > reach + A.len / 2 + u.hl) continue; const ca = Math.abs(Math.cos(A.h - h)), sa = Math.sqrt(1 - ca * ca), m = ca * A.wid / 2 + sa * A.len / 2 + u.hw + .2; if (Math.abs(Y * C - X * Z) < m) hit = Math.min(hit, Math.max(0, al - u.hl - ca * A.len / 2 - Math.max(0, A.v * Math.cos(A.h - h)) * .8) / reach); }
    if (S) { const D = S.d; for (let i = 0, j = 0; i < S.n; i++, j += 10) { if (D[j + 7] < u.z + .25 || D[j + 6] > u.z + 1.3) continue; const X = D[j] - u.x, Y = D[j + 1] - u.y, al = X * C + Y * Z, ca = Math.abs(D[j + 2] * C + D[j + 3] * Z), sa = Math.abs(D[j + 3] * C - D[j + 2] * Z), hl = ca * D[j + 4] + sa * D[j + 5] || D[j + 4], hw = sa * D[j + 4] + ca * D[j + 5] || D[j + 4]; if (al + hl < 0 || al - hl > reach || Math.abs(Y * C - X * Z) > hw + u.hw + .1) continue; hit = Math.min(hit, Math.max(0, al - hl - u.hl) / reach); } }
    cost += (1 - hit) * 2.2; if (cost < bc) { bc = cost; way = o; u.top = hit < 1 ? Math.sqrt(2 * 7 * Math.max(0, hit * reach - .5)) + 1 : 99; }
  }
  u.lx = TX - K.x; u.ly = TY - K.y; u.last = -1; u.lane = 0; u.push -= .1; if (u.push < -5 + L * .5) u.push = 1.1; u.bias = way; u.top = Math.min(u.top, TV);
}

/** Wheel and pedals, thirty times a second. */
export function steer(u: Unit, s: Scene, dt: number) {
  const f = u.v; if (u.mode === 'block' || u.mode === 'post' || u.mode === 'wreck') { u.aim = 0; u.gas = -4; return; } if (u.mode === 'halt') { u.aim = 0; u.gas = -u.spec.brake; return; }
  if (u.back > 0) { u.back -= dt; u.gas = f > .3 ? -8 : f > -4 ? -3 : 0; u.aim = u.ease ? 0 : u.push > 0 ? -.5 : .5; if (u.ease) u.gas = f > .3 ? -8 : f > -2 ? -3 : 0; if (u.back <= 0) { u.stuck = 0; u.gas = 0; u.ease = false; } return; }
  let tx: number, ty: number; const K = s.known, near = u.mode === 'near';
  if (near) { tx = K.x + u.lx + Math.cos(K.h) * K.v * .1; ty = K.y + u.ly + Math.sin(K.h) * K.v * .1; }
  else { const L = 4.5 + Math.max(0, f) * .42; if (u.mode === 'trail') { s.trail.at(u.crumb + L / STEP, SPOTS); tx = SPOTS.x + Math.sin(SPOTS.h) * u.lane; ty = SPOTS.y - Math.cos(SPOTS.h) * u.lane; } else { if (!u.way.n) { u.gas = -4; return; } u.way.here(s.w, u.x, u.y); u.way.at(s.w, L, u.lane, SPOTS); tx = SPOTS.x; ty = SPOTS.y; } }
  const dx = tx - u.x, dy = ty - u.y, d = Math.sqrt(dx * dx + dy * dy); let al = angle(Math.atan2(dy, dx) - u.h); if (near) { al += u.bias; if (d < 5) al = angle(K.h - u.h) * (1 - d / 5) + al * d / 5; } const l = Math.max(d, 4 + Math.max(0, f) * .3); u.aim = clampA(Math.atan2(2 * 2.85 * Math.sin(clampA(al, 1.57)), l), .62 / (1 + (Math.max(0, f) / 26) ** 2)) * (near && u.err > 1.2 && f > 7 ? .7 : 1);
  let v = u.top; if (Math.abs(al) > .5) v = Math.min(v, 5 + 9 * Math.max(0, Math.cos(al))); u.gas = Math.max(-u.spec.brake, Math.min(u.spec.acc, (v - f) * 2.4));
  // It wants to go and does not: back a little, the wheel the other way.
  if (v > 1.5 && Math.abs(f) < .5 && u.knock <= 0) { u.stuck += dt; if (u.stuck > (near && Math.abs(K.v) < 1 ? 4 : 1.3)) { u.back = .9 + s.rnd() * .7 + Math.min(3, u.fails) * .45; u.stuck = 0; u.fails++; u.push = al > 0 ? 1 : -1; } } else if (Math.abs(f) > 3) { u.stuck = 0; if (u.fails && s.rnd() < .01) u.fails--; }
}
