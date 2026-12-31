import rulesFile from '../../data/rules/uae-dubai.v1.json';
import type { Incident, SkillKey } from '../game/api';
import { CF, EF, type Edge, type LanePos } from './types';
import type { RoadGraph } from './graph';
import type { Traffic, Agent } from './traffic';
import type { Vehicle } from './vehicle';
import { angle, type World } from './world';
import { paints } from './mesh-paint';

export interface Rule { id: string; category: string; title: string; description: string; detector: string | null; severity: Incident['severity']; explanation: string; verification: string; effective_date: string | null; source: { title: string; url: string; publisher: string }; penalty: null | { fine_aed: number | null; black_points: number | null; impound_days?: number | null; note?: string; verification: string }; simulator_params: Record<string, number>; params: Record<string, any> }
export const RULES = (rulesFile as unknown as { rules: Rule[] }).rules;
const byDet = new Map<string, Rule>(); for (const r of RULES) if (r.detector && !byDet.has(r.detector)) byDet.set(r.detector, r);
export const ruleFor = (d: string) => byDet.get(d);

export interface MonitorInput {
  dt: number; car: Vehicle; pos: LanePos | null; ind: 'off' | 'left' | 'right' | 'hazard'; belt: boolean; lights: boolean; night: boolean; mirror: -1 | 0 | 1; throttle: number; brake: number; onRoute: boolean | null; practice: boolean; road: string;
}
export interface Finding { det: string; detail: string; estimated: boolean; severity?: Incident['severity'] }

/** Skills that a detector lowers. Penalty points are for teaching and are unrelated to legal fines. */
const COST: Record<string, [SkillKey, number]> = {
  speeding: ['speed', 14], minimum_speed: ['speed', 5], school_zone: ['speed', 16], red_light: ['signals', 60], stop_sign: ['signals', 30], wrong_way: ['lane', 45], solid_line_cross: ['lane', 10], no_indicator: ['indicator', 0], tailgating: ['following', 14], shoulder_driving: ['lane', 22], hard_shoulder: ['lane', 12], off_road: ['lane', 12],
  pedestrian_failure: ['hazard', 45], yellow_box: ['signals', 14], illegal_u_turn: ['route', 25], wrong_turn_lane: ['lane', 14], collision: ['hazard', 40], harsh_braking: ['braking', 9], sudden_swerve: ['steering', 12], roundabout_lane: ['lane', 12], emergency_yield: ['hazard', 25], seatbelt: ['hazard', 10], lights_at_night: ['hazard', 8], bus_lane: ['lane', 10], live_lane_stop: ['hazard', 15],
};
/** Faults a crash by someone else pushes you into. */
const PUSHED = new Set(['harsh_braking', 'sudden_swerve', 'solid_line_cross', 'no_indicator', 'wrong_way', 'live_lane_stop']);
const CRITICAL = new Set(['red_light', 'wrong_way', 'collision', 'pedestrian_failure']);

/** Watches one drive. Uses only simulation state and map data, so the same drive always gives the same result. */
export class Monitor {
  incidents: Incident[] = []; private cd = new Map<string, number>(); private hold = new Map<string, number>(); t = 0; dist = 0;
  private prev: LanePos | null = null; private settled: LanePos | null = null; private indAt = { left: -99, right: -99 }; private mirAt = { [-1]: -99, 1: -99 } as Record<number, number>; private lost: Partial<Record<SkillKey, number>> = {};
  private ex = { lane: 0, speed: 0, speedOk: 0, sig: 0, follow: 0, followOk: 0, brake: 0, steer: 0, haz: 0, route: 0, routeOk: 0, changes: 0, indicated: 0, mirrored: 0 };
  private me: MonitorInput['car'] | null = null; private jerk = 0; private pax = 0; private steerVar = 0; private pst = 0; parking: number | null = null; private emer = new Map<Agent, number>(); private lineArmed = new Map<string, boolean>();
  schools: { x: number; y: number }[] = [];
  constructor(private w: World, private g: RoadGraph, private tr: Traffic) {}

  private laneWas: number | null = null; private movedT = -99; private shoved = -99;
  /** No lane change and no priority fault in the last seconds. */
  clean(s: number) { if (this.t - this.movedT < Math.min(s, 3)) return false; return !['red_light', 'wrong_way', 'illegal_u_turn', 'solid_line_cross', 'sudden_swerve', 'wrong_turn_lane'].some(k => this.t - (this.cd.get(k) ?? -99) < s); }

  private sustained(k: string, on: boolean, dt: number, need: number) { const v = on ? (this.hold.get(k) ?? 0) + dt : 0; this.hold.set(k, v); return v >= need; }

  update(i: MonitorInput): Finding[] {
    this.me = i.car; const out: Finding[] = [], { dt, car, pos } = i, v = Math.abs(car.vx), kmh = v * 3.6; this.t += dt; this.dist += v * dt;
    const add = (det: string, detail: string, cool = 8, estimated = false, severity?: Finding['severity']) => { if (this.t < this.shoved && PUSHED.has(det)) return; const key = estimated ? 'advice:' + det : det; if ((this.cd.get(key) ?? -99) > this.t - cool) return; this.cd.set(key, this.t); out.push({ det, detail, estimated, severity }); if (!estimated) this.record(det, detail, i, severity); };
    if (i.ind === 'left' || i.ind === 'right') this.indAt[i.ind] = this.t; if (i.mirror) this.mirAt[i.mirror] = this.t;
    if (pos?.lane !== this.laneWas) { if (this.laneWas !== null && pos && pos.edge === this.prev?.edge) this.movedT = this.t; this.laneWas = pos?.lane ?? null; }
    for (const c of car.contacts) if (c.other) this.shoved = this.t + 4; else if (c.speed > ((ruleFor('collision')?.simulator_params.impact_speed_kmh ?? 3) / 3.6)) add('collision', `${c.kind} at ${Math.round(c.speed * 3.6)} km/h`, 3, false, c.speed > 2 ? 'critical' : 'major'); car.contacts.length = 0;

    if (pos && !(pos.edge.flags & EF.RACEWAY)) { // Road rules do not hold on a race track.
      const e = pos.edge, est = !!(e.cf & CF.SPEED), school = kmh > 32 && e.cls >= 4 && this.schools.some(s => Math.hypot(s.x - car.x, s.y - car.y) < 110), lim = e.speed, over = kmh - lim;
      if (v > 2) { if (!est) { this.ex.speed += dt; if (over < 3) this.ex.speedOk += dt; } this.ex.lane += dt; }
      const sp = ruleFor('speeding')!.simulator_params; this.hold.delete(est ? 'sp' : 'spEst'); if (this.sustained(est ? 'spEst' : 'sp', over > (est ? 6 : Math.max(sp.warn_over_kmh, 2)), dt, sp.sustain_seconds)) add('speeding', `${Math.round(kmh)} km/h on a ${lim} km/h road${est ? ' (estimated limit)' : ''}`, 12, est, over > 40 ? 'critical' : over > 20 ? 'major' : 'minor');
      if (this.sustained('sch', school, dt, 1.5)) add('school_zone', `${Math.round(kmh)} km/h beside a school`, 40, true, 'minor');
      const wrong = Math.abs(pos.dh) > 2.09 || (!(e.flags & EF.ONEWAY) && e.cls <= 6 && paints(e) && pos.lat < -(e.lf + e.lb) * e.lw / 2 + (pos.dir === 1 ? e.lb : e.lf) * e.lw - 1.1); if (this.sustained('ww', wrong && v > 1.5, dt, ruleFor('wrong_way')!.simulator_params.sustain_seconds)) add('wrong_way', Math.abs(pos.dh) > 2.09 ? 'Against the direction of travel' : 'In the lanes for oncoming traffic', 10);
      const tot = (e.lf + e.lb) * e.lw / 2, sh = e.cls < 2 && !(e.flags & EF.LINK) && Math.abs(pos.lat) > tot - .4 && Math.abs(pos.lat) < e.hw + 1; if (this.sustained('sh', sh && v > 5, dt, 1.2)) add('shoulder_driving', 'On the hard shoulder', 12); if (this.sustained('hs', sh && v < .3, dt, 5)) add('hard_shoulder', 'Stopped on the shoulder', 60);
      if (e.cls <= 4 && pos.lanes >= 3 && pos.lane === 0 && this.sustained('ls', kmh > 15 && kmh < lim - 20 && !this.lead(pos, 70), dt, 10)) add('minimum_speed', `${Math.round(kmh)} km/h in the left lane`, 40, est || !!(e.cf & CF.LANES));

      const lead = this.lead(pos, 90); if (lead && v > 8) { const h = lead.gap / v; this.ex.follow += dt; if (h > 1.7) this.ex.followOk += dt; if (this.sustained('tg', h < 1.15 && lead.v < v + 3, dt, 3)) add('tailgating', `${h.toFixed(1)} s behind the car ahead`, 12, false, h < .6 ? 'critical' : 'major'); } else this.hold.set('tg', 0);

      // Signals: crossing the line on red
      const L = this.tr.lightFor(e, pos.dir); const front = pos.s + car.spec.length / 2; let held = false; if (!L && e.len - pos.s < 45) for (const q of this.w.next(e, pos.dir)) { const l = this.tr.lightFor(q.edge, q.dir); if (!l) continue; if (l.state !== 'green') held = true; if (l.s < 8 && e.len - front > -l.s) this.lineArmed.set(q.edge.id + '_' + q.dir, true); /* the stop line sits at the very start of the next piece */ } if (L) { const id = e.id + '_' + pos.dir, before = front < L.s - .2; if (before) this.lineArmed.set(id, true); else if (this.lineArmed.get(id) && v > .8) { this.lineArmed.set(id, false); this.ex.sig++; if (L.state === 'red') add('red_light', 'Crossed the stop line on red', 4); } }
      const st = this.w.tiles.get(e.tile)?.stops.find(s => s.edge === e.id && s.kind === 'stop' && s.dir === pos.dir); if (st) { const d = e.len - pos.s; if (d < 18) { if (v < .4) this.hold.set('st', 1); } if (d < 2.5 && !this.hold.get('st') && v > 2) add('stop_sign', 'Did not stop fully', 20); } else this.hold.set('st', 0);

      const p = this.prev;
      if (p && p.edge === e && p.dir === pos.dir) {
        // Inside a junction no line is painted, so there is no lane to leave.
        const [t0, t1] = pos.dir === 1 ? [e.trimA, e.trimB] : [e.trimB, e.trimA], lined = pos.s > t0 && pos.s < e.len - t1;
        if (lined && p.lane >= 0 && pos.lane >= 0 && p.lane !== pos.lane && v > 3 && e.cls <= 7) {
          const right = pos.lane > p.lane, k = right ? 'right' : 'left', ok = this.t - this.indAt[k] < 2.5; this.ex.changes++; if (ok) this.ex.indicated++; if (this.t - this.mirAt[right ? 1 : -1] < 6) this.ex.mirrored++;
          if (!ok) add('no_indicator', `Moved ${k} without signalling`, 5);
          if (L && L.s - front < 30 && L.s > front && paints(e)) add('solid_line_cross', 'Changed lane just before the signal', 10, true, 'minor');
          const beside = this.tr.near(car.x, car.y).some(a => a.edge === e && a.dir === pos.dir && a.lane === pos.lane && pos.s - a.s > -2 && pos.s - a.s < 6 + Math.max(0, a.v - v) * 2); if (beside) add('sudden_swerve', 'Moved into an occupied lane', 8);
        }
      }
      // A car straddles several road pieces inside a junction. Judge the turn once it is clearly on the new road.
      if (!this.settled) this.settled = pos; else if (this.settled.edge === e) this.settled = pos; else if (pos.s > Math.min(7, e.len * .6) || pos.dir !== this.settled.dir && pos.s > 7) { this.transition(this.settled, pos, v, add); this.settled = pos; }
      const cx = this.w.tiles.get(e.tile)?.crossings; if (cx && v > 2.5) for (const c of cx) if (c.edge === e.id) { const s = pos.dir === 1 ? c.s : e.len - c.s, d = s - pos.s; if (d < 1.5 && d > -2 && this.tr.peds.some(q => q.cross === c && q.waitT < 0 && Math.abs((pos.dir === 1 ? q.lat : -q.lat) - pos.lat) < 5)) add('pedestrian_failure', 'A person was on the crossing', 6); }
      const box = [...this.w.tiles.values()].some(t => t.signals.some(s => Math.hypot(s.x - car.x, s.y - car.y) < s.r * .55)); if (this.sustained('yb', box && v < .3 && !L && !this.tr.peds.some(q => q.cross && q.waitT < 0 && Math.hypot(q.x - car.x, q.y - car.y) < 14), dt, 3)) add('yellow_box', 'Stopped inside the junction', 20);
      if (v < .3 && e.cls <= 3 && pos.lane >= 0 && !L && !held && !lead && !this.tr.peds.some(q => q.cross && q.waitT < 0 && Math.hypot(q.x - car.x, q.y - car.y) < 25) && this.sustained('pk', true, dt, ruleFor('live_lane_stop')!.simulator_params.stopped_seconds)) add('live_lane_stop', 'Stopped in a live lane', 45); if (v > .5) this.hold.set('pk', 0);
      this.prev = pos;
    } else if (!pos && this.sustained('or', car.offWheels >= 2 && v > 3, dt, .8) && !i.practice) add('off_road', 'Left the road', 15);
    if (car.offWheels < 2) this.hold.set('or', 0);

    if (v > 3 && !i.belt) add('seatbelt', 'Driving without a seat belt', 60); if (this.sustained('lt', i.night && !i.lights && v > 3, dt, 4)) add('lights_at_night', 'No headlights in the dark', 60);
    const jerk = (car.ax - this.pax) / Math.max(dt, .001); this.pax = car.ax; if (v > 2) { this.ex.brake += i.brake > .05 ? dt : 0; this.jerk += Math.min(60, Math.abs(jerk)) * dt * (i.brake > .05 ? 1 : 0); this.ex.steer += dt; this.steerVar += Math.abs(car.steer - this.pst) * v * .35; } this.pst = car.steer;
    if (car.ax < -6.2 && v > 4 && i.brake > .6) { const forced = this.tr.events.some(q => this.tr.time - q.t < 4 && Math.hypot(q.agent.x - car.x, q.agent.y - car.y) < 60) || this.tr.peds.some(q => q.cross && q.waitT < 0 && Math.hypot(q.x - car.x, q.y - car.y) < 40); if (!forced) add('harsh_braking', 'Braked hard with no hazard ahead', 8, false, 'minor'); }
    if (Math.abs(car.ay) > 6.4 && v > 9) add('sudden_swerve', 'Sharp steering at speed', 8);
    for (const a of this.tr.agents) if (a.siren) { const dx = a.x - car.x, dy = a.y - car.y, back = -(dx * Math.cos(car.heading) + dy * Math.sin(car.heading)), d = Math.hypot(dx, dy); const blocking = back > 3 && d < 28 && pos && a.edge === pos.edge && a.lane === pos.lane; const room = blocking && [-1, 1].some(k => pos.lane + k >= 0 && pos.lane + k < pos.lanes && !this.tr.agents.some(o => o !== a && o.edge === pos.edge && o.dir === pos.dir && o.lane === pos.lane + k && Math.abs(o.s - pos.s) < 11)); // With no gap beside you the clock runs at a third. Boxed in and standing still, you have no way to give.
      const n = blocking ? (this.emer.get(a) ?? 0) + dt * (room ? 1 : v < 1.5 ? 0 : .33) : 0; this.emer.set(a, n); if (n > ruleFor('emergency_yield')!.simulator_params.yield_seconds) add('emergency_yield', 'Held up an emergency vehicle', 60); }
    if (i.onRoute !== null && v > 2) { this.ex.route += dt; if (i.onRoute) this.ex.routeOk += dt; }
    return out;
  }

  private transition(p: LanePos, n: LanePos, v: number, add: (d: string, t: string, c?: number, e?: boolean, s?: Finding['severity']) => void) {
    const node = p.dir === 1 ? p.edge.b : p.edge.a, out = n.dir === 1 ? n.edge.a : n.edge.b; if (node !== out) return;
    const A = p.edge.id * 2 + (p.dir === 1 ? 0 : 1), B = n.edge.id * 2 + (n.dir === 1 ? 0 : 1), t = angle(this.g.headingStart(B) - this.g.headingEnd(A)), many = (this.w.nodes.get(node)?.length ?? 0) > 2;
    if (this.g.banned(A, B)) add('illegal_u_turn', Math.abs(t) > 2.2 ? 'This U-turn is not allowed' : 'This turn is not allowed', 6);
    if (!many) return; const alt = Array.from(this.g.outArcs(node)).filter(o => o !== B && (o ^ 1) !== A).sort((a, b) => Math.abs(angle(this.g.headingStart(a) - this.g.headingEnd(A))) - Math.abs(angle(this.g.headingStart(b) - this.g.headingEnd(A))))[0], side = t < -.5 ? 'right' : t > .5 ? 'left' : null, ring = p.edge.flags & EF.ROUNDABOUT, into = n.edge.flags & EF.ROUNDABOUT, exit = n.edge.flags & EF.LINK && !(p.edge.flags & EF.LINK) && p.edge.cls <= 3;
    if (ring && !into) { this.ex.changes++; if (this.t - this.indAt.right < 5) this.ex.indicated++; else add('no_indicator', 'Left the roundabout without signalling', 5); if (p.lanes >= 2 && p.lane === 0) add('roundabout_lane', 'Left the roundabout from the inner lane', 10, !!(p.edge.cf & CF.LANES)); }
    else if (!ring && !into && v > 1 && (side || exit)) { const k = side ?? ((alt === undefined ? t < 0 : this.g.rightOf(B, alt)) ? 'right' : 'left'); this.ex.changes++; if (this.t - this.indAt[k] < 5) this.ex.indicated++; else add('no_indicator', exit ? 'Took the exit without signalling' : `Turned ${k} without signalling`, 5); }
    const ar = p.dir === 1 ? p.edge.turnF : p.edge.turnB; if (ar && side && p.lane >= 0 && ar.length === p.lanes && ar[p.lane].length && !ar[p.lane].some(m => m.includes(side) || m === 'reverse')) add('wrong_turn_lane', `Turned ${side} from a lane marked for another direction`, 6, !!(p.edge.cf & (CF.LANES | CF.TURN)));
  }

  /** Outcome of one simulated hazard. */
  react(ok: boolean) { this.ex.haz++; if (!ok) this.lost.hazard = (this.lost.hazard ?? 0) + 14; }

  lead(pos: LanePos, reach: number): { gap: number; v: number } | null {
    let best: { gap: number; v: number } | null = null; const car = pos, me = this.me; for (const a of this.tr.agents) { let g = -1;
      // A car beside you at a merge shares your lane number. It is not in front of you.
      if (me && Math.hypot(a.x - me.x, a.y - me.y) < 12 && Math.abs((a.y - me.y) * Math.cos(me.heading) - (a.x - me.x) * Math.sin(me.heading)) > (a.wid + me.spec.width) / 2) continue;
      if (a.edge === car.edge && a.dir === car.dir && a.lane === car.lane) g = a.s - car.s; else { const e = car.edge, nn = car.dir === 1 ? e.b : e.a, st = a.dir === 1 ? a.edge.a : a.edge.b; if (nn === st && Math.abs(a.lane - car.lane) < .5 && e.len - car.s < reach) g = e.len - car.s + a.s; } if (g <= 0) continue; g -= a.len / 2 + 2.45; if (g < reach && (!best || g < best.gap)) best = { gap: Math.max(.1, g), v: a.v }; } return best;
  }

  private record(det: string, detail: string, i: MonitorInput, sev?: Finding['severity']) {
    const r = ruleFor(det), c = COST[det]; const severity = sev ?? (det === 'harsh_braking' ? 'minor' : r?.severity ?? 'minor'), k = severity === 'critical' ? 1.4 : severity === 'major' ? 1 : .55; if (c) this.lost[c[0]] = (this.lost[c[0]] ?? 0) + c[1] * k;
    const old = this.incidents.find(q => q.rule === (r?.id ?? det) && q.detail === detail && this.t - q.t < 60); if (old) { old.count++; return; }
    const p = r?.penalty; this.incidents.push({ rule: r?.id ?? det, title: r?.title ?? 'Braked harder than needed', severity, t: this.t, x: i.car.x, y: i.car.y, road: i.road, detail, why: r?.explanation ?? 'Hard braking unsettles the car and surprises drivers behind you.', fix: FIX[det] ?? '', count: 1, penalty: p ? { fine: p.fine_aed, points: p.black_points, note: p.note ?? '', verification: p.verification } : null, source: r?.source.url ?? '' });
  }

  /** null means the drive gave no chance to measure the skill. */
  skills(): Record<SkillKey, number | null> {
    const x = this.ex, l = (k: SkillKey) => this.lost[k] ?? 0, c = (n: number) => Math.round(Math.max(0, Math.min(100, n)));
    return {
      lane: x.lane > 5 ? c(100 - l('lane')) : null, speed: x.speed > 5 ? c(100 * x.speedOk / x.speed - l('speed') * .6) : null, indicator: x.changes ? c(100 * x.indicated / x.changes) : null, route: x.route > 5 ? c(100 * x.routeOk / x.route - l('route')) : null,
      following: x.follow > 4 ? c(35 + 65 * x.followOk / x.follow - l('following')) : null, mirrors: x.changes && x.mirrored ? c(100 * x.mirrored / x.changes) : null, signals: x.sig || l('signals') ? c(100 - l('signals')) : null,
      braking: x.brake > 2 ? c(108 - this.jerk / x.brake * 1.6 - l('braking')) : null, steering: x.steer > 8 ? c(106 - this.steerVar / x.steer * 160 - l('steering')) : null, hazard: x.haz || l('hazard') ? c(100 - l('hazard')) : null, parking: this.parking,
    };
  }
  /** Good marks in small things cannot hide a dangerous act: critical errors cap the result. */
  overall(s = this.skills()) {
    const W: Record<SkillKey, number> = { lane: 3, speed: 3, indicator: 2, route: 1.5, following: 2.5, mirrors: 1, signals: 3, braking: 1, steering: 1, hazard: 3, parking: 2 }; let a = 0, b = 0; for (const k in W) { const v = s[k as SkillKey]; if (v !== null) { a += v * W[k as SkillKey]; b += W[k as SkillKey]; } }
    let score = b ? a / b : 100; const crit = this.incidents.filter(i => i.severity === 'critical'), maj = this.incidents.filter(i => i.severity === 'major').reduce((n, i) => n + i.count, 0); if (maj >= 2) score = Math.min(score, 82 - (maj - 2) * 5); if (crit.length) score = Math.min(score, 45 - (crit.length - 1) * 8);
    const fatal = this.incidents.find(i => i.severity === 'critical' && [...CRITICAL].some(d => (ruleFor(d)?.id ?? d) === i.rule)) ?? crit[0]; score = Math.max(0, Math.round(score)); return { score, grade: (crit.length ? 'Fail' : score >= 92 ? 'A' : score >= 82 ? 'B' : score >= 70 ? 'C' : score >= 55 ? 'D' : 'Fail') as 'A' | 'B' | 'C' | 'D' | 'Fail', critical: fatal?.title ?? null };
  }
}

const FIX: Record<string, string> = {
  speeding: 'Check the limit each time the road changes. Lift off early instead of braking late.', minimum_speed: 'Move right when others want to pass.', school_zone: 'Slow down before the school and look between parked cars.', red_light: 'Ease off when a green has been on for a while. Stop behind the line.', stop_sign: 'Stop fully, look both ways, then go.', wrong_way: 'Look for arrows and sign backs. Stop safely and turn round when it is clear.',
  solid_line_cross: 'Pick your lane before the solid line starts.', no_indicator: 'Signal first, check the mirror, then move.', tailgating: 'Pick a fixed point. Keep at least two seconds to the car ahead.', shoulder_driving: 'Stay in the marked lanes. The shoulder is for emergencies.', hard_shoulder: 'Stop there only in an emergency, with hazard lights on.', off_road: 'Slow down before bends and look where you want to go.', pedestrian_failure: 'Cover the brake near crossings. Wait until the person is clear.', yellow_box: 'Enter only when your exit is clear.',
  illegal_u_turn: 'Go on to the next signed U-turn.', wrong_turn_lane: 'Read the arrows early. If you are in the wrong lane, follow it and reroute.', collision: 'Leave more space and slow down earlier.', harsh_braking: 'Look further ahead and brake lightly at first.', sudden_swerve: 'Check the mirror and blind spot. Steer gently.', roundabout_lane: 'Move to the outer lane before your exit.', emergency_yield: 'Signal and move aside as soon as you hear the siren.', seatbelt: 'Fasten the belt before you move.', lights_at_night: 'Turn on low beams from sunset.', bus_lane: 'Leave the bus lane at the next gap.', live_lane_stop: 'Do not stop in a live lane. Find a marked bay.',
};
export const isMajorRoad = (e: Edge) => e.cls <= 3;
