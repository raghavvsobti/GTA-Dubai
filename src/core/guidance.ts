import { EF } from './types';
import type { RoadGraph, Route } from './graph';
import { parseTurn } from './tile';

export type ManeuverKind = 'depart' | 'straight' | 'slight_right' | 'right' | 'sharp_right' | 'slight_left' | 'left' | 'sharp_left' | 'uturn' | 'exit_right' | 'exit_left' | 'keep_right' | 'keep_left' | 'roundabout' | 'merge' | 'arrive';
export type Trust = 'mapped' | 'inferred' | 'unknown';
export interface LaneAdvice {
  /** lanes at the decision point, left to right */
  count: number; good: boolean[]; arrows: string[][] | null;
  /** lanes that leave the main road, left to right */
  exitOnly: boolean[]; trust: Trust;
}
export interface Maneuver {
  kind: ManeuverKind; /** index of the arc that ends at the decision point */ arc: number;
  /** metres from route start */ at: number;
  exitNo: number; /** signed junction or exit reference */ ref: string;
  road: number; toward: string[]; lanes: LaneAdvice | null; angle: number;
}
export interface GuidanceNow {
  next: Maneuver | null; after: Maneuver | null; dist: number; remaining: number; eta: number; offRoute: boolean;
  /** lane changes needed: negative = left, positive = right */
  shift: number; shiftUrgent: boolean; progress: number; arcIndex: number;
  /** lanes of the current road that lead to the next decision, or null when any lane will do */
  goodNow: boolean[] | null;
}
export type Phrase = { key: string; p?: Record<string, string | number> };

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Turn a route into the decisions a driver has to make. */
export function buildManeuvers(g: RoadGraph, r: Route): Maneuver[] {
  const out: Maneuver[] = []; let at = -r.startS, ring = 0;
  for (let i = 0; i < r.arcs.length - 1; i++) {
    const A = r.arcs[i], B = r.arcs[i + 1]; at += g.arcLen(A);
    const n = g.arcEnd(A), ea = A >> 1, eb = B >> 1, ra = g.flags[ea] & EF.ROUNDABOUT, rb = g.flags[eb] & EF.ROUNDABOUT;
    const alts = Array.from(g.outArcs(n)).filter(o => o !== B && (o ^ 1) !== A && !g.banned(A, o) && !(g.flags[o >> 1] & EF.PRIVATE));
    if (!ra && rb) { ring = 0; out.push(mk('roundabout', i, at, eb)); }
    if (ra) {
      if (!rb || alts.length) ring++;
      const m = out[out.length - 1];
      if (!rb && m?.kind === 'roundabout') {
        m.exitNo = Math.max(1, ring); m.road = eb; m.toward = g.signFor(A, B) ?? [];
        m.angle = wrap(g.headingStart(B) - g.headingEnd(r.arcs[m.arc]));
        m.lanes = roundaboutLanes(g, r.arcs[m.arc], m.angle);
      }
      continue;
    }
    if (rb) continue;
    const hA = g.headingEnd(A), t = wrap(g.headingStart(B) - hA), abs = Math.abs(t);
    if (!alts.length) {
      if ((A ^ 1) === B || abs > 2.6) out.push(mk('uturn', i, at, eb, t));
      else if (g.flags[ea] & EF.LINK && !(g.flags[eb] & EF.LINK) && g.cls[eb] <= 2 && abs < .6) out.push(mk('merge', i, at, eb, t));
      continue;
    }
    const alt = alts.map(o => ({ o, t: wrap(g.headingStart(o) - hA) })).sort((p, q) => Math.abs(p.t) - Math.abs(q.t))[0];
    const big = alts.filter(o => g.cls[o >> 1] <= Math.max(g.cls[eb], 6));
    let kind: ManeuverKind | null = null;
    const isExit = g.flags[eb] & EF.LINK && !(g.flags[ea] & EF.LINK) && g.cls[ea] <= 4;
    // "Right" is clockwise, so a negative angle in an east-north frame.
    if ((A ^ 1) === B || abs > 2.6) kind = 'uturn';
    else if (isExit && abs < .9) kind = g.rightOf(B, alt.o) ? 'exit_right' : 'exit_left';
    else if (abs < .55 && Math.abs(alt.t) < .55 && Math.abs(t - alt.t) < .9 && g.cls[alt.o >> 1] <= Math.max(g.cls[eb], 4)) {
      const contin = !(g.flags[alt.o >> 1] & EF.LINK && !(g.flags[eb] & EF.LINK)) || g.name[ea] !== g.name[eb];
      if (contin || g.flags[alt.o >> 1] & EF.LINK) kind = g.rightOf(B, alt.o) ? 'keep_right' : 'keep_left';
      if (kind && !(g.flags[eb] & EF.LINK) && g.flags[alt.o >> 1] & EF.LINK) kind = 'straight';
    } else if (abs >= .45) {
      const R = t < 0; kind = abs < .85 ? (R ? 'slight_right' : 'slight_left') : abs < 2.1 ? (R ? 'right' : 'left') : (R ? 'sharp_right' : 'sharp_left');
    } else if (g.name[ea] !== g.name[eb] && g.name[eb] >= 0 && big.length && g.cls[ea] <= 5) kind = 'straight';
    if (!kind) continue;
    const m = mk(kind, i, at, eb, t); m.ref = g.exits[String(n)]?.[0] ?? ''; m.toward = g.signFor(A, B) ?? []; m.lanes = adviseLanes(g, A, B, alts, m.kind);
    // A straight-on past an exit only matters when lanes peel off.
    if (kind === 'straight' && !(m.lanes && m.lanes.exitOnly.some(Boolean)) && g.name[ea] === g.name[eb]) continue;
    // Short links inside one junction read as one move.
    const p = out[out.length - 1];
    if (p && m.at - p.at < 38 && p.kind !== 'roundabout' && p.kind !== 'merge' && p.kind !== 'straight') {
      const sum = p.angle + t;
      if (Math.abs(sum) > 2.5) p.kind = 'uturn'; else if (Math.abs(sum) < .4 && Math.abs(p.angle) > .5) { out.pop(); continue; }
      else p.kind = sum < 0 ? (sum < -.85 ? 'right' : 'slight_right') : (sum > .85 ? 'left' : 'slight_left');
      p.angle = sum; p.road = eb; if (m.toward.length) p.toward = m.toward; continue;
    }
    out.push(m);
  }
  for (let i = out.length - 2; i >= 0; i--) if (acrossJunction(g, r, out[i], out[i + 1])) out.splice(i, 1);
  out.push({ ...mk('arrive', r.arcs.length - 1, r.length, r.arcs[r.arcs.length - 1] >> 1) });
  return out;
}
const mk = (kind: ManeuverKind, arc: number, at: number, road: number, angle = 0): Maneuver => ({ kind, arc, at, exitNo: 0, ref: '', road, toward: [], lanes: null, angle });

const MATCH: Partial<Record<ManeuverKind, string[]>> = {
  right: ['right', 'slight_right', 'sharp_right'], slight_right: ['slight_right', 'right', 'through'], sharp_right: ['sharp_right', 'right'], left: ['left', 'slight_left', 'sharp_left'], slight_left: ['slight_left', 'left', 'through'],
  sharp_left: ['sharp_left', 'left'], uturn: ['reverse', 'left'], exit_right: ['slight_right', 'right', 'merge_to_right'], exit_left: ['slight_left', 'left', 'merge_to_left'], keep_right: ['slight_right', 'right', 'through'], keep_left: ['slight_left', 'left', 'through'], straight: ['through', 'slight_left', 'slight_right'],
};

export function adviseLanes(g: RoadGraph, A: number, B: number, alts: number[], kind: ManeuverKind): LaneAdvice | null {
  const n = g.arcLanes(A); if (!n) return null;
  const arrows = parseTurn(g.arcTurnLanes(A)), side = /right/.test(kind) ? 1 : /left|uturn/.test(kind) ? -1 : 0;
  if (arrows && arrows.length === n && MATCH[kind]) {
    for (const want of MATCH[kind]!) {
      const good = arrows.map(l => l.includes(want));
      if (good.some(Boolean)) return { count: n, good, arrows, exitOnly: arrows.map(l => l.length > 0 && !l.includes('through')), trust: 'mapped' };
    }
  }
  // Without lane arrows, use lane counts. The result stays marked as an estimate.
  const tagged = !(g.cf[A >> 1] & 1) && !(g.cf[B >> 1] & 1), nb = Math.max(1, g.arcLanes(B)), cont = alts.reduce((m, o) => Math.max(m, g.arcLanes(o)), 0);
  const good = Array(n).fill(false) as boolean[], exitOnly = Array(n).fill(false) as boolean[];
  if (n === 1) return { count: 1, good: [true], arrows: null, exitOnly: [false], trust: tagged ? 'inferred' : 'unknown' };
  const split = /exit|keep/.test(kind);
  if (side && split) {
    const k = Math.min(n, Math.max(1, nb));
    for (let i = 0; i < k; i++) good[side > 0 ? n - 1 - i : i] = true;
    const drop = Math.max(0, n - cont); if (/exit/.test(kind)) for (let i = 0; i < Math.min(k, drop); i++) exitOnly[side > 0 ? n - 1 - i : i] = true;
  } else if (side) good[side > 0 ? n - 1 : 0] = true;
  else {
    const drop = alts.length ? Math.max(0, n - nb) : 0, tR = alts.some(o => wrap(g.headingStart(o) - g.headingEnd(A)) < wrap(g.headingStart(B) - g.headingEnd(A)));
    for (let i = 0; i < n; i++) good[i] = true;
    for (let i = 0; i < drop; i++) { const j = tR ? n - 1 - i : i; good[j] = false; exitOnly[j] = true; }
  }
  return { count: n, good, arrows: null, exitOnly, trust: tagged ? 'inferred' : 'unknown' };
}

/** A left turn into a road with two carriageways crosses the first one before it turns. On the map that reads "straight on, then
 * left", but the arrows before the junction already mean the turn. So both become one move with the lanes for the turn. */
function acrossJunction(g: RoadGraph, r: Route, m: Maneuver, q: Maneuver): boolean {
  if (m.kind !== 'straight' || !m.lanes?.arrows || m.toward.length || !/^(slight_|sharp_)?(left|right)$|^uturn$/.test(q.kind)) return false;
  const tl = g.arcTurnLanes(r.arcs[m.arc]); let k = m.arc + 1, inside = 0; while (k <= q.arc && g.arcTurnLanes(r.arcs[k]) === tl) k++;
  for (; k <= q.arc; k++) { if (g.arcTurnLanes(r.arcs[k])) return false; inside += g.arcLen(r.arcs[k]); }
  if (!inside || inside > 60) return false;
  for (const want of MATCH[q.kind]!) if (want !== 'through') { const good = m.lanes.arrows.map(l => l.includes(want)); if (good.some(Boolean)) { q.lanes = { ...m.lanes, good }; return true; } }
  return false;
}

function roundaboutLanes(g: RoadGraph, A: number, angle: number): LaneAdvice | null {
  const n = g.arcLanes(A); if (n < 2) return null;
  const good = Array(n).fill(false) as boolean[];
  if (angle < -.8) good[n - 1] = true; else if (angle > .8) good[0] = true; else for (let i = 0; i < n; i++) good[i] = n < 3 || i > 0;
  return { count: n, good, arrows: null, exitOnly: good.map(() => false), trust: 'inferred' };
}

/** The road often gains or loses lanes before the decision point. Count from the side of the turn, because new lanes appear there. */
export function carryLanes(L: LaneAdvice, n: number, kind: ManeuverKind): boolean[] | null {
  if (n < 1 || L.good.every(Boolean)) return null; if (L.count === n) return L.good;
  const right = /right/.test(kind), left = /left|uturn/.test(kind); if (!right && !left) return null;
  const k = Math.max(1, Math.min(n, L.good.filter(Boolean).length - Math.max(0, L.count - n))); return Array.from({ length: n }, (_, i) => right ? i >= n - k : i < k);
}

/** Follows a car along a route and decides what to say and when. */
export class Navigator {
  readonly maneuvers: Maneuver[]; private starts: number[]; /** seconds from the start of the route to the start of each road */ private secs: number[]; private idx = 0; private said = new Set<string>(); private offT = 0;
  now: GuidanceNow = { next: null, after: null, dist: 0, remaining: 0, eta: 0, offRoute: false, shift: 0, shiftUrgent: false, progress: 0, arcIndex: 0, goodNow: null };
  constructor(readonly g: RoadGraph, readonly route: Route) {
    this.maneuvers = buildManeuvers(g, route);
    let s = -route.startS, t = -route.startS / g.pace(route.arcs[0]); this.starts = route.arcs.map(a => { const v = s; s += g.arcLen(a); return v; }); this.secs = route.arcs.map(a => { const v = t; t += g.arcLen(a) / g.pace(a) + g.redAt(a); return v; });
    /* before the first step, for a map that stands open: the whole way is ahead */ const N = this.now, k = this.maneuvers.findIndex(m => m.at > .5); N.remaining = route.length; N.eta = route.time; N.next = this.maneuvers[k] ?? null; N.after = k < 0 ? null : this.maneuvers[k + 1] ?? null; N.dist = N.next?.at ?? 0;
  }

  /** Seconds a drive needs from the start of the route to this metre. A slow street counts more than a motorway of the same length. */
  secondsAt(at: number): number { let k = 0; while (k < this.starts.length - 1 && this.starts[k + 1] <= at) k++; return this.secs[k] + (at - this.starts[k]) / this.g.pace(this.route.arcs[k]); }

  /** arc and station of the car, its lane (0 = left, -1 unknown), speed m/s, traffic density 0..1. */
  update(dt: number, arc: number | null, s: number, lane: number, v: number, density = .4): { say: Phrase[]; missed: boolean } {
    const say: Phrase[] = []; let missed = false, hit = -1;
    if (arc !== null) {
      for (let k = Math.max(0, this.idx - 1); k < Math.min(this.route.arcs.length, this.idx + 14); k++) if (this.route.arcs[k] === arc) { hit = k; break; }
      if (hit < 0) hit = this.route.arcs.indexOf(arc, this.idx);
    }
    if (hit >= 0) { this.idx = hit; this.offT = 0; this.now.offRoute = false; }
    else { this.offT += dt * (arc === null ? .3 : 1) * (v > 1 ? 1 : .3); if (this.offT > 2.2 && !this.now.offRoute) { this.now.offRoute = true; missed = true; } }
    const pos = hit >= 0 ? this.starts[hit] + s : this.now.progress, N = this.now;
    N.progress = Math.max(0, pos); N.arcIndex = this.idx; N.remaining = Math.max(0, this.route.length - pos);
    N.eta = Math.max(0, this.route.time - this.secondsAt(Math.min(N.progress, this.route.length)));
    const mi = this.maneuvers.findIndex(m => m.at > pos + .5); const m = mi >= 0 ? this.maneuvers[mi] : null;
    N.next = m; N.after = mi >= 0 ? this.maneuvers[mi + 1] ?? null : null; N.dist = m ? m.at - pos : 0; N.shift = 0; N.shiftUrgent = false;
    if (!m || hit < 0) return { say, missed };
    const d = N.dist, L = m.lanes;
    const n = this.g.arcLanes(this.route.arcs[this.idx]); N.goodNow = L ? carryLanes(L, n, m.kind) : null;
    if (N.goodNow && lane >= 0 && lane < n && !N.goodNow[lane]) { let b = 99; N.goodNow.forEach((ok, i) => { if (ok && Math.abs(i - lane) < Math.abs(b)) b = i - lane; }); if (b !== 99) N.shift = b; }
    // One calm lane change needs about 7 s, more in dense traffic.
    const need = Math.abs(N.shift) * Math.max(v, 8) * (6 + density * 5), prep = Math.max(v * 22, 160) + need;
    N.shiftUrgent = N.shift !== 0 && d < need * 1.15 + v * 3;
    const once = (k: string, p: Phrase) => { const id = mi + k; if (!this.said.has(id)) { this.said.add(id); say.push(p); } };
    const hasRoad = this.g.roadName(m.road), dp = { m: roundDist(d) }, base: Phrase = { key: m.kind, p: { ...dp, road: m.road, exit: m.exitNo, ref: m.ref, named: hasRoad ? 1 : 0 } };
    if (m.kind === 'arrive') { if (d < 250) once('near', { key: 'arrive_soon', p: dp }); return { say, missed }; }
    if (m.kind === 'merge') { if (d < Math.max(v * 9, 90)) once('mg', { key: 'merge', p: dp }); return { say, missed }; }
    if (d < prep && d > v * 9) {
      if (m.kind !== 'straight') once('prep', { ...base, key: 'in_' + m.kind });
      if (N.shift && L && L.trust !== 'unknown') once('lane', { key: N.shift > 0 ? 'move_right' : 'move_left', p: { n: Math.abs(N.shift), est: L.trust === 'mapped' && L.count === n ? 0 : 1 } });
      else if (L && L.count === n && L.exitOnly[lane] && !L.good[lane]) once('xo', { key: 'exit_only' });
    }
    if (d < Math.max(v * 5.5, 35)) {
      if (N.shift && N.shiftUrgent && Math.abs(N.shift) > 0 && d < v * 3.2) once('late', { key: 'too_late', p: {} });
      else if (m.kind !== 'straight') once('now', { ...base, key: 'now_' + m.kind });
    }
    return { say, missed };
  }
}
export const roundDist = (d: number) => d > 950 ? Math.round(d / 100) * 100 : d > 200 ? Math.round(d / 50) * 50 : Math.max(10, Math.round(d / 10) * 10);
