import { light } from '../core/signals';
import { laneCentre, angle } from '../core/world';
import { EF, type Dir, type Edge } from '../core/types';
import type { Step } from '../core/ways';
import { boxHit, type Controls } from '../core/vehicle';
import { mapLane } from '../core/traffic';
import type { Drive } from './drive';

/** Drives the route like a careful person. Used by tests and by the watch-a-demo mode. It presses the same pedals the player does. */
/** Stops a car that rolls backwards. In reverse gear the pedals swap, see Vehicle.autoReverse. */
const HALT: Controls = { steer: 0, throttle: 1, brake: 0, handbrake: false };
export class Autopilot {
  private lane = -1; private lanes = 0; private hold = 0; private ind: 'off' | 'left' | 'right' = 'off'; private stopSeen = 0; private pi = 0; private on = -1;
  /** what holds it up most at the moment, for the report of a drive that does not get on */ note = ''; private slips = new Map<number, number>();
  constructor(private d: Drive) {}

  private slowFor = 0;
  /** Most recent extended wait, retained in memory for replay diagnostics. */
  lastWait: object | null = null;
  controls(dt: number): Controls {
    const result = this.choose(dt), d = this.d;
    if (d.car.speed > .5 || d.done) this.slowFor = 0;
    else {
      this.slowFor += dt;
      if (this.slowFor >= 15 && this.slowFor - dt < 15) {
        const c = d.car;
        this.lastWait = { t:d.t, seed:d.o.seed ?? 7, x:c.x, y:c.y, speed:c.speed,
          edge:d.pos?.edge.id, lane:d.pos?.lane, target:this.lane, reason:this.note,
          arc:d.nav?.now.arcIndex, reroutes:d.reroutes, contacts:c.contacts.length,
          controls:{...result}, nearby:d.traffic.agents.filter(a => Math.hypot(a.x-c.x,a.y-c.y)<35)
            .map(a=>({id:a.id,x:a.x,y:a.y,v:a.v,lane:a.lane})) };
      }
    }
    return result;
  }
  private choose(dt: number): Controls {
    const d = this.d, c = d.car, w = d.o.world, p = d.pos, nav = d.nav, v = Math.max(0, c.vx); d.belt = true; if (!nav) return { steer: 0, throttle: 0, brake: .5, handbrake: false }; if (!p) return this.back(v);
    const N = nav.now, E = (a: number) => { const e = w.edges.get(a >> 1); return e ? { e, dir: (a & 1 ? -1 : 1) as Dir } : null; };
    const k = Math.max(0, N.arcIndex), here = E(nav.route.arcs[k]); if (!here || here.e !== p.edge) { if (nav.now.offRoute) return this.back(v); return this.steerTo(w.at(p.edge, p.dir, p.s + 6 + v * .6, laneCentre(p.edge, p.dir, Math.max(0, p.lane))), v, Math.min(6, this.room())); }

    if (c.gear < 0 && this.backing <= 0 && this.turn <= 0) { this.rev = 0; if (!c.select(1)) return HALT; }

    const arcs = this.missed(nav.route.arcs, k, v) ?? nav.route.arcs, on = arcs !== nav.route.arcs;
    // Lane choice: follow the advice, then line up with the next road.
    const n = p.lanes; if (p.edge.id !== this.on || this.lane < 0 || this.lane >= n) { const keep = this.hold > 0 && this.lane >= 0 && this.lane < n && n === this.lanes && Math.abs(this.lane - p.lane) === 1; /* a lane change goes on over the joint of two roads */ this.on = p.edge.id; this.lanes = n; if (!keep) this.lane = Math.max(0, Math.min(n - 1, p.lane < 0 ? (p.lat > 0 ? n - 1 : 0) : p.lane)); }
    const m = N.next; let want = this.lane; if (m && !on && N.goodNow && N.goodNow[this.lane] === false && N.dist < Math.max(600, v * 45)) { let b = 99; N.goodNow.forEach((g, i) => { if (g && Math.abs(i - this.lane) < Math.abs(b - this.lane)) b = i; }); if (b !== 99) want = this.lane + Math.sign(b - this.lane); }
    // Your lane ends where the road gets narrower: move over in time. The lane beside goes first.
    let ends = Infinity, zip = Infinity; if (!on && want === this.lane) for (let i = k, far = p.edge.len - p.s, l = this.lane; i < arcs.length - 1 && far < Math.max(220, v * 10); i++) { const a = E(arcs[i]), b = E(arcs[i + 1]); if (!a || !b) break; const st: Step = { edge: b.e, dir: b.dir, turn: angle(w.at(b.e, b.dir, 0, 0).h - w.at(a.e, a.dir, a.e.len, 0).h) }, js = d.traffic.ways.joins(a.e, a.dir, l, st).filter(q => q.edge === a.e && q.dir === a.dir), j = js.find(q => !q.first);
      // Another lane comes into yours and somebody there is beside or a little ahead of you: fall in behind in time, the right of way does not help you when he is there first.
      if (!j && far < 170) for (const q of js) for (const o of d.traffic.agents) { if (o.dir !== p.dir && o.edge === p.edge || !(o.edge === a.e && o.dir === a.dir && o.lane === q.lane || o.edge === p.edge && o.lane === this.lane + q.lane - l)) continue; const f = (o.x - c.x) * Math.cos(c.heading) + (o.y - c.y) * Math.sin(c.heading), near = (o.len + c.spec.length) / 2, T = Math.max(1, far / Math.max(v, 3)); if (f < -near || f > 70 || o.v < .5 || f + (o.v - v) * T < -near - 10) continue; zip = Math.min(zip, Math.max(o.v - 5, v - 4, o.v + (f - near - 3 - v) / T)); }
      if (j) { const o = this.lane + Math.sign(j.lane - l); if (o >= 0 && o < n && (N.goodNow?.[o] !== false || N.dist > far + 60)) { want = o; ends = far; } break; } l = d.traffic.ways.hop(a.e, a.dir, l, st); far += b.e.len; }
    const siren = d.traffic.agents.some(a => { if (!a.siren || a.edge !== p.edge || a.dir !== p.dir || a.lane !== this.lane) return false; const b = p.s - a.s; return b > 0 && b < 90; }); if (siren) { const o = [this.lane + 1, this.lane - 1].filter(l => l >= 0 && l < n && (N.goodNow?.[l] !== false || N.dist > v * 12 + 60)); /* close to your exit you stay in its lane and leave the road to it */ want = o.find(l => this.clear(l, v)) ?? o[0] ?? want; }
    // Free road to the car in front of the bonnet. Pulling out needs room, or the corner hits it.
    let gap = 99, lv = 0; const hc = Math.cos(c.heading), hs = Math.sin(c.heading); for (const a of d.traffic.agents) { const dx = a.x - c.x, dy = a.y - c.y; if (Math.abs(dx) + Math.abs(dy) > 45 || Math.abs(a.z - c.z) > 3) continue; const f = dx * hc + dy * hs, l = dy * hc - dx * hs, q = f - (a.len + c.spec.length) / 2; if (f > 0 && Math.abs(l) < (a.wid + c.spec.width) / 2 + .15 && Math.abs(angle(a.h - c.heading)) < .8 && q < gap) { gap = q; lv = a.v; } }
    this.hold -= dt; let slot = Infinity; const left = p.edge.len - p.s;
    if (want !== this.lane && this.hold <= 0 && Math.abs(p.laneOff) < .5) {
      const right = want > this.lane; this.want(right ? 'right' : 'left'); d.mirror = right ? 1 : -1; this.stopSeen += dt;
      if (this.stopSeen > (siren ? 1 : 1.4) && (gap > 6 || lv > v + 1) && this.clear(want, v, m && !siren ? Math.max(.55, Math.min(1, Math.min(ends, N.dist) / 500)) : 1)) { this.lane = want; this.hold = 3.2; this.stopSeen = 0; } else if (!siren && this.stopSeen > 1.4 && Math.min(ends, N.dist) < 650) slot = this.beside(want, v, Math.min(ends, N.dist) < 85 ? 1 : 5);
    } else if (this.hold <= 0) { this.stopSeen = 0; d.mirror = 0; const nx1 = arcs[k + 1] === undefined ? null : E(arcs[k + 1]), jt = nx1 && left < Math.max(40, v * 4) && (w.nodes.get(p.dir === 1 ? p.edge.b : p.edge.a)?.length ?? 0) > 2 ? angle(w.at(nx1.e, nx1.dir, 1, 0).h - w.at(p.edge, p.dir, p.edge.len - 1, 0).h) : 0, turn = on ? 'off' : Math.abs(jt) > .45 ? (jt < 0 ? 'right' : 'left') : m && N.dist < Math.max(45, v * 5) && m.kind !== 'arrive' && m.kind !== 'straight' ? /right/.test(m.kind) ? 'right' : /left|uturn/.test(m.kind) ? 'left' : m.kind === 'roundabout' ? (m.angle < -.8 ? 'right' : m.angle > .8 ? 'left' : 'off') : 'off' : 'off'; if (p.edge.flags & EF.ROUNDABOUT) this.want(this.leaving(arcs, k, E) && left < 30 ? 'right' : this.ind); else this.want(turn); }

    // Target speed: limits, bends and turns on the next 250 m.
    let vt = Math.min(p.edge.speed / 3.6 * .95, p.edge.cls >= 8 && p.edge.hw < 2 ? 4.2 : 99); this.note = ''; const cap = (vm: number, dist: number, dec = 1.6, why = '') => { const q = Math.sqrt(vm * vm + 2 * dec * Math.max(0, dist)); if (q < vt) { vt = q; this.note = why; } }; { /* somebody stands or walks on the road right ahead, whatever they do there */ const C = Math.cos(c.heading), N = Math.sin(c.heading), front = c.spec.length / 2, turning = Math.abs(c.steer) > .12; for (const q of d.traffic.peds) { const x = q.x - c.x, y = q.y - c.y, f = x * C + y * N - front; if (f < -.2 || f > 12 || Math.abs(y * C - x * N) > c.spec.width / 2 + (turning && q.v > .3 ? 1.1 : .5) || Math.abs(q.z - c.z) > 2) continue; const k = w.project(p.edge, q.x, q.y); if (Math.abs(k.lat) < p.edge.hw - .1) cap(0, Math.max(0, f - 1.2), 2.6, 'person'); /* in a bend: the road it turns into as well, and who walks along its very edge */ else if (turning && q.v > .3 && f < 6 && w.edgesNear(q.x, q.y).some(e => { const u = w.project(e, q.x, q.y); return Math.abs(u.lat) < e.hw + .3; })) cap(0, Math.max(0, f - 1.2), 2.6, 'person'); } }
    let s = -p.s, lane = this.lane, ce: { e: Edge; dir: Dir } | null = here; const pts: { x: number; y: number; h: number }[] = [], look = 3 + v * .9;
    let lh = c.heading, first = true, cut = 0; const door = d.door;
    for (let i = k; i < arcs.length && s < 260 && ce; i++) {
      const L = ce.e.len; if (i > k) cap(ce.e.speed / 3.6 * .95 * (ce.e.flags & EF.ROUNDABOUT ? .6 : 1), s);
      let end = L, into = 0; const slip = this.slips.get(ce.e.id) ?? 0, own = laneCentre(ce.e, ce.dir, Math.min(lane, Math.max(0, (ce.dir === 1 ? ce.e.lf : ce.e.lb) - 1))), nx = arcs[i + 1] === undefined ? null : E(arcs[i + 1]); if (nx) { const nl = Math.max(1, nx.dir === 1 ? nx.e.lf : nx.e.lb), cl = Math.max(1, ce.dir === 1 ? ce.e.lf : ce.e.lb), o0 = w.at(ce.e, ce.dir, L, laneCentre(ce.e, ce.dir, Math.min(lane, cl - 1))); const bend = angle(w.at(nx.e, nx.dir, 1, 0).h - w.at(ce.e, ce.dir, L - 1, 0).h); if (Math.abs(bend) > .7 && cl > 1 && nl > 1) lane = mapLane(Math.min(lane, cl - 1), cl, nl, bend); /* side by side turns keep their order */ else { let bl = 0, bd = 1e9; for (let j = 0; j < nl; j++) { const q = w.at(nx.e, nx.dir, Math.min(nx.e.len, 6), laneCentre(nx.e, nx.dir, j)), dd = Math.hypot(q.x - o0.x, q.y - o0.y); if (dd < bd) { bd = dd; bl = j; } } lane = bl; } /* on a wide road your lane meets the next road beside its middle, before or after the joint */ if (Math.abs(bend) > .5 && Math.max(cl, nl) > 2) { const W = d.traffic.ways, a = W.pose(ce.e, ce.dir, L, own), b = W.pose(nx.e, nx.dir, 0, laneCentre(nx.e, nx.dir, lane)), t = angle(b.h - a.h), bc = Math.cos(b.h), bs = Math.sin(b.h), out = ((a.y - b.y) * bc - (a.x - b.x) * bs) / Math.sin(t), on = (a.x - b.x) * bc + (a.y - b.y) * bs + out * Math.cos(t); if (Math.abs(t) > .4 && Math.abs(t) < 2.7 && Math.abs(out) < 16 && Math.abs(on) < 16) { end = L + Math.max(-L * .45, out); into = on; } } /* the map starts some ramps inside the lane beside them: on a fast road stay in your own lane and join the ramp over 30 m */ if (nx.e.flags & EF.LINK && cl > 1 && ce.e.speed >= 80 && Math.abs(bend) < .5) { let r = 0, bd = 1e9; for (let u = 0; u <= 12; u += 2) { const q = w.at(nx.e, nx.dir, Math.min(nx.e.len, u), laneCentre(nx.e, nx.dir, lane)), dd = Math.hypot(q.x - o0.x, q.y - o0.y); if (dd < bd) { bd = dd; r = (o0.x - q.x) * Math.sin(q.h) - (o0.y - q.y) * Math.cos(q.h); } } this.slips.set(nx.e.id, Math.abs(r) > .8 && Math.abs(r) < 4.5 ? r : 0); } if (cut > end) into = Math.max(into, cut - end); /* a short piece that lies inside the wide road */ }
      for (let q = Math.max(cut, -s); q <= end; q += 4) { const o = d.traffic.ways.pose(ce.e, ce.dir, q, own + (slip ? slip * Math.max(0, 1 - Math.max(0, q) / 30) : 0)), D = s + q; if (door && D >= 0 && Math.abs(o.x - door.x) + Math.abs(o.y - door.y) < 14) cap(0, D, 1.3, 'door'); if (!first) { const dh = Math.abs(angle(o.h - lh)); if (dh > .02) cap(Math.max(dh > 1.2 && !d.traffic.ways.zoneAt(ce.e, ce.dir) ? 1.4 : 2.6, Math.sqrt(2.3 * Math.max(5, 6 / dh))), D - 2); } first = false; lh = o.h; if (D >= 0 && D < look + 14) pts.push(o); }
      const sg = d.traffic.signalFor(ce.e, ce.dir); if (sg) { const l = light(sg.c, sg.phase, d.traffic.time), ds = s + sg.s - c.spec.length / 2 - 1.6; if (ds > -1.7 && (l.state === 'red' || (l.state === 'amber' && (ds > v * v / 6 || this.stopping.has(ce.e.id))) || (l.state === 'green' && l.left < 1.2 && ds > v * 3))) { cap(0, ds - .6, 1.8, 'light'); if (l.state !== 'green') this.stopping.add(ce.e.id); } else if (l.state === 'green') this.stopping.delete(ce.e.id); }
      const st = w.tiles.get(ce.e.tile)?.stops.find(q => q.edge === ce!.e.id && q.kind === 'stop' && q.dir === ce!.dir); if (st && !this.done.has(ce.e.id)) { const ds = s + L - 4 - c.spec.length / 2; if (ds > -2) { cap(0, ds, 2, 'stop sign'); if (ds < 1.6 && v < .25) this.done.add(ce.e.id); } }
      for (const cr of w.tiles.get(ce.e.tile)?.crossings ?? []) if (cr.edge === ce.e.id) { const at = ce.dir === 1 ? cr.s : L - cr.s, ds = s + at - c.spec.length / 2 - 3.5; if (ds > -3.4 && ds < 60 && d.traffic.peds.some(q => q.cross === cr && q.waitT < 0)) cap(0, Math.max(ds, 0), 2.2, 'people cross'); }
      s += L; ce = nx; cut = into;
    }
    // Enter a junction only when the whole way through is free and there is room to leave it.
    this.stood = v < .4 ? this.stood + dt : v > 2 ? 0 : this.stood; let zoned = false; const me = { pos: p, x: c.x, y: c.y, z: c.z, v, h: c.heading, len: c.spec.length, wid: c.spec.width, ind: 0 as const };
    for (let i = k, far = p.edge.len - p.s, l = this.lane; i < arcs.length - 1 && far < 25 + v * v / 3; i++) {
      const a = E(arcs[i]), steps: Step[] = []; if (!a) break; for (let j = i + 1, q = a; j < arcs.length && steps.length < 9; j++) { const b = E(arcs[j]); if (!b) break; steps.push({ edge: b.e, dir: b.dir, turn: angle(w.at(b.e, b.dir, 0, 0).h - w.at(q.e, q.dir, q.e.len, 0).h) }); q = b; }
      if (!steps.length) break; const g = d.traffic.way(a.e, a.dir, l, steps, far, me, this.stood); if (g) { if (i === k) zoned = true; if (g.hold > -1.2 && !g.free && g.hold > v * v / 7) { cap(0, Math.max(0, g.hold - .4), 1.8, `junction, ${g.why}`); break; } if (g.hold > 12) break; }
      l = d.traffic.ways.hop(a.e, a.dir, Math.min(l, Math.max(1, a.dir === 1 ? a.e.lf : a.e.lb) - 1), steps[0]); far += steps[0].edge.len;
    }
    if (zip < vt) { vt = Math.max(0, zip); this.note = 'the lane beside comes in'; }
    if (!on && slot < vt) { vt = slot; this.note = 'gap in the next lane'; }
    if (gap < 40 && (this.hold > 0 || want !== this.lane)) cap(lv, gap - (this.hold > 0 ? 1.5 : 7), 2, 'car ahead, lane change');
    if (!pts.length) return { steer: 0, throttle: 0, brake: .4, handbrake: false }; if (N.remaining < 200) cap(1.2, N.remaining - 14, 1.4);
    if (!zoned && this.mustWait(here, left, v, arcs, k)) cap(0, left - 3 - c.spec.length / 2, 2, 'give way');
    // In the wrong lane at the turn: stop and let the lane beside you clear, never cut across it.
    // When the turn lies inside a junction, the place to wait is before the junction.
    let wait = N.dist - 9; if (want !== this.lane && N.dist < 110) for (const t of w.tiles.values()) for (const q of t.signals) { const dx = q.x - c.x, dy = q.y - c.y, f = dx * Math.cos(c.heading) + dy * Math.sin(c.heading), l = dy * Math.cos(c.heading) - dx * Math.sin(c.heading), R = q.r * .55; if (f < 0 || f > 130 || Math.abs(l) >= R) continue; const half = Math.sqrt(R * R - l * l), edge = f - half - 6; if (edge > -4 && wait > edge && wait < f + half) wait = edge; }
    // Wide out of a tight corner in a narrow street: back to your line first, then faster.
    if (p.edge.hw < 4 && p.lanes === 1 && Math.abs(p.laneOff) > .55 && Math.abs(p.dh) < .8) cap(4, 0);
    // Both stand and wait for each other: after eight seconds you go first, slowly.
    if (want !== this.lane && ends < Infinity && !(this.stood > 8 && v < 1.5) && !this.clear(want, v, .55)) cap(0, Math.max(0, ends - 20 - c.spec.length / 2), 2, 'lane ends');
    if (want !== this.lane && m && wait < (wait < N.dist - 9 ? 40 : 23) && N.goodNow?.[this.lane] === false && !this.clear(want, v) && this.queued < 12) { cap(0, wait, wait < N.dist - 9 ? 1.6 : 2.4, 'lane beside is full'); if (v < .4) this.queued += 1 / 30; } else if (v > 2) this.queued = 0;
    // Paths that cross yours in the next seconds
    const pace = Math.max(v, 2.5); for (let j = 1; j < pts.length; j++) { const D = j * 4, t = D / pace; if (t > 3) break; const x = d.traffic.agents.find(a => { const dx = a.x - c.x, dy = a.y - c.y; if (Math.abs(dx) + Math.abs(dy) > 45 || Math.abs(a.z - c.z) > 3) return false; const f = dx * Math.cos(c.heading) + dy * Math.sin(c.heading), l = -dx * Math.sin(c.heading) + dy * Math.cos(c.heading); if (f < 0 && Math.abs(l) < 2.2 || f < -c.spec.length || f < -.5 && Math.abs(angle(a.h - c.heading)) < .5) return false; // at a merge the car behind yields
      const u = a.v < .3 ? 0 : a.v * t; return !!boxHit(pts[j].x, pts[j].y, pts[j].h, c.spec.length, c.spec.width + .3, a.x + Math.cos(a.h) * u, a.y + Math.sin(a.h) * u, a.h, a.len, a.wid); }); if (x) { cap(0, D - 5, 2.6, `${x.kind} ${x.id} on the path`); if (v < .4) this.jam += Math.abs(angle(x.h - c.heading)) < .5 ? 1 / 300 : 1 / 30; /* a queue that goes your way is no stand-off */ break; } }
    if (v > .6 && c.gear > 0) this.jam = 0; const out = this.unjam(pts); if (out) return out;
    // Traffic ahead
    const hx = Math.cos(c.heading), hy = Math.sin(c.heading); for (const a of d.traffic.agents) { const dx = a.x - c.x, dy = a.y - c.y, f = dx * hx + dy * hy; if (f < 0 || f > 12 + v * 4 || Math.abs(a.z - c.z) > 3) continue; const u = f / Math.max(look, 1), aim = pts[Math.min(pts.length - 1, Math.floor(f / 4))], off = aim ? Math.abs((a.x - aim.x) * -hy + (a.y - aim.y) * hx) : Math.abs(-dx * hy + dy * hx); void u; const cr = Math.abs(Math.sin(a.h - c.heading)); if (off > (a.wid + c.spec.width) / 2 + .35 + cr * a.len * .4) continue; const gap = f - (a.len * (1 - cr) + a.wid * cr) / 2 - c.spec.length / 2 - 2.6 - v * 1.75, va = Math.max(0, a.v * Math.cos(a.h - c.heading)); if (gap < .3 && v < .4 && a.v < .3 && Math.cos(a.h - c.heading) < .3) this.jam += 1 / 30; const q = gap > 0 ? Math.sqrt(va * va + 2 * 1.9 * gap) : Math.max(0, va + gap * .35); if (q < vt) { vt = q; this.note = `behind ${a.kind} ${a.id}`; } }
    // A car that cuts in or stops short: brake as hard as the gap needs.
    let hard = 0; for (const a of d.traffic.agents) { const dx = a.x - c.x, dy = a.y - c.y, f = dx * hx + dy * hy, l = Math.abs(dy * hx - dx * hy); if (f < 0 || f > 60 || Math.abs(a.z - c.z) > 3 || l > (a.wid + c.spec.width) / 2) continue; const cl = v - a.v * Math.cos(a.h - c.heading), need = cl > 0 ? cl * cl / (2 * Math.max(.4, f - (a.len + c.spec.length) / 2 - 1)) : 0; if (need > 3) hard = Math.max(hard, Math.min(1, need / 7)); }
    const touch = c.gear > 0 && v < 9 ? this.touch(pts, v) : 99; if (touch < 90) { hard = Math.max(hard, v < .4 ? 1 : Math.min(1, v * v / (2 * Math.max(.3, touch - .7)) / 7)); if (v < .4) this.jam += 1 / 30; }
    // In a bend a far aim point cuts the corner into the lane beside it.
    const aim = look * (pts.length > 3 && Math.abs(angle(pts[3].h - pts[0].h)) > .2 ? .75 : 1); let i = 0; while (i < pts.length - 1 && Math.hypot(pts[i].x - c.x, pts[i].y - c.y) < aim) i++; let to: { x: number; y: number } = pts[i]; if (p.edge.hw < 4 && i > 0 && v < 9) { /* a narrow street: the exact point on the line, four metres more cut the bend */ const o = pts[i - 1], r0 = Math.hypot(o.x - c.x, o.y - c.y), r1 = Math.hypot(to.x - c.x, to.y - c.y), t = r1 > r0 + .1 ? Math.max(0, Math.min(1, (aim - r0) / (r1 - r0))) : 1; if (r0 > 2.5 || t > .5) to = { x: o.x + (to.x - o.x) * t, y: o.y + (to.y - o.y) * t }; } const u = this.shunt(to, this.steerTo(to, v, vt), dt); return hard > u.brake && c.gear > 0 ? { ...u, throttle: 0, brake: hard } : u;
  }
  /** An exit that is close while the right lane is still lanes away: drive on, as a careful person does, and let the navigation find a new way.
   *  Returns the route with the road straight ahead in place of the exit. */
  private missed(arcs: number[], k: number, v: number): number[] | null {
    const d = this.d, p = d.pos!, N = d.nav!.now, w = d.o.world, m = N.next; if (this.past !== p.edge.id) {
      const g = N.goodNow; if (!m || !/^exit/.test(m.kind) || p.edge.cls > 0 || p.lane < 0 || v < 12 || !g || g[p.lane] !== false || p.edge.len - p.s < N.dist - 5) return null;
      let b = 99; g.forEach((x, i) => { if (x) b = Math.min(b, Math.abs(i - p.lane)); }); if (b === 99 || N.dist > 15 + b * 35) return null;
    }
    const h = w.at(p.edge, p.dir, p.edge.len - 1, 0).h, node = p.dir === 1 ? p.edge.b : p.edge.a; let best = -1, bend = .5; for (const e of w.nodes.get(node) ?? []) for (const dir of [1, -1] as Dir[]) { if (e === p.edge || (dir === 1 ? e.a !== node || !e.lf : e.b !== node || !e.lb) || e.flags & EF.LINK) continue; const q = Math.abs(angle(w.at(e, dir, Math.min(12, e.len), 0).h - h)); if (q < bend) { bend = q; best = e.id * 2 + (dir === 1 ? 0 : 1); } }
    if (best < 0) return null; this.past = p.edge.id; return [...arcs.slice(0, k + 1), best];
  }
  private past = -1; private stood = 0;
  /** A bend tighter than the car can turn, or a wall at the bumper: turn in several goes, back with the wheel the other way, then on. */
  private shunt(q: { x: number; y: number }, u: Controls, dt: number): Controls {
    const c = this.d.car, a = angle(Math.atan2(q.y - c.y, q.x - c.x) - c.heading); if (this.turn > 0) { this.turn -= dt; if (this.turn <= 0 || Math.hypot(c.x - this.ax, c.y - this.ay) > 3.4) { this.turn = 0; this.at = 0; this.ax = c.x; this.ay = c.y; return c.select(1) ? u : HALT; } if (c.gear >= 0 && !c.select(-1)) return { steer: 0, throttle: 0, brake: 1, handbrake: false }; return { steer: a > 0 ? 1 : -1, throttle: 0, brake: c.vx > -1.3 ? .28 : 0, handbrake: false }; }
    if (u.throttle < .05 || Math.hypot(c.x - this.ax, c.y - this.ay) > 2.5) { this.ax = c.x; this.ay = c.y; this.at = 0; } else if ((this.at += dt) > 3.5 && Math.abs(a) > .3) { this.turn = 4.5; this.ax = c.x; this.ay = c.y; } return u;
  }
  private turn = 0; private at = 0; private ax = 0; private ay = 0;
  /** Off the road or the route: creep back to the nearest route point, backwards when it lies behind and the way ahead is short. */
  private back(v: number): Controls {
    const c = this.d.car, l = this.d.nav!.route.line; let b = 0, bd = 1e18; for (let i = 0; i < l.length; i += 2) { const q = (l[i] - c.x) ** 2 + (l[i + 1] - c.y) ** 2; if (q < bd) { bd = q; b = i; } }
    let k = b, run = 0; while (k + 3 < l.length && run < 9) { run += Math.hypot(l[k + 2] - l[k], l[k + 3] - l[k + 1]); k += 2; } const q = { x: l[k], y: l[k + 1] }, a = angle(Math.atan2(q.y - c.y, q.x - c.x) - c.heading);
    this.lost = Math.abs(c.vx) < .3 ? this.lost + 1 / 30 : Math.max(0, this.lost - 1 / 60); if (this.lost > 3) this.rev = 3; if (this.rev > 0) { this.rev -= 1 / 30; this.lost = 0; if (c.gear >= 0 && !c.select(-1)) return { steer: 0, throttle: 0, brake: 1, handbrake: false }; return { steer: a > 0 ? 1 : -1, throttle: 0, brake: c.vx > -2 ? .3 : 0, handbrake: false }; }
    if (c.gear < 0 && !c.select(1)) return HALT; return this.steerTo(q, v, Math.min(2.4, this.room()));
  }
  /** Speed that still stops behind whatever stands in front of the bonnet. */
  private room(): number { const c = this.d.car, h = Math.cos(c.heading), k = Math.sin(c.heading); let vt = 99; for (const a of this.d.traffic.agents) { const dx = a.x - c.x, dy = a.y - c.y, f = dx * h + dy * k, l = Math.abs(dy * h - dx * k), x = Math.abs(Math.sin(a.h - c.heading)); if (f < 0 || f > 40 || Math.abs(a.z - c.z) > 3 || l > (a.wid * (1 - x) + a.len * x + c.spec.width) / 2 + .3) continue; vt = Math.min(vt, Math.max(0, a.v * Math.cos(a.h - c.heading)) + Math.sqrt(3.4 * Math.max(0, f - (a.len * (1 - x) + a.wid * x + c.spec.length) / 2 - 1.6))); } return vt; }
  /** Stands after backing up. The gas that stops a car in R would push it forward once the gearbox is back in D, against the car it has made room for. A brake below .3 does not select R again. */
  private stand(): Controls { if (this.d.car.gear < 0) this.d.car.select(1); return { steer: 0, throttle: 0, brake: .28, handbrake: false }; }
  /** Two cars wait for each other: back up a little when the road behind is free, then let the other one go. */
  private unjam(pts: { x: number; y: number }[]): Controls | null {
    const c = this.d.car; if ((this.jam > 4 || this.creep > 0) && this.backing <= 0) {
      const way = this.swept(pts); if (way) { this.creep = this.jam > 4 ? 3 : this.creep - 1 / 30; this.jam = Math.min(this.jam, 4.01); if (c.gear < 0 && !c.select(1)) return HALT; return this.steerTo(way, Math.abs(c.vx), 1.6); } this.creep = 0;
    }
    if (this.jam < 5 && this.backing <= 0) return null; if (this.backing <= 0) { this.backing = 2.6; this.jam = 0; }
    this.backing -= 1 / 30; const ch = Math.cos(c.heading), sh = Math.sin(c.heading), busy = this.d.traffic.agents.some(a => { const dx = a.x - c.x, dy = a.y - c.y, f = dx * ch + dy * sh; return f < 0 && f > -9 && Math.abs(-dx * sh + dy * ch) < 1.2 + a.wid / 2 + Math.abs(Math.sin(a.h - c.heading)) * a.len / 2 && Math.abs(a.z - c.z) < 3; });
    if (busy) { this.backing = 0; return null; } if (c.gear >= 0 && !c.select(-1)) return { steer: 0, throttle: 0, brake: 1, handbrake: false }; return this.backing > .8 ? { steer: 0, throttle: 0, brake: c.vx > -1.6 ? .25 : 0, handbrake: false } : c.vx < -.4 ? HALT : this.stand();
  }
  /** Metres until the car, on the arc it really drives, touches another one. 99 when it does not. */
  private touch(pts: { x: number; y: number }[], v: number): number {
    const c = this.d.car, L = c.spec.length, W = c.spec.width, reach = 1.5 + v * .5 + v * v / 5, hit = (x: number, y: number, h: number, a: { x: number; y: number; h: number; v: number; len: number; wid: number }, u: number) => { const g = a.v < .3 ? 0 : a.v * u / Math.max(v, 1.5); return !!boxHit(x, y, h, L, W + .1, a.x + Math.cos(a.h) * g, a.y + Math.sin(a.h) * g, a.h, a.len, a.wid); };
    const near = this.d.traffic.agents.filter(a => Math.hypot(a.x - c.x, a.y - c.y) < reach + (L + a.len) / 2 + 2 && Math.abs(a.z - c.z) < 3 && ((a.x - c.x) * Math.cos(c.heading) + (a.y - c.y) * Math.sin(c.heading) > -1) && !hit(c.x, c.y, c.heading, a, 0)); if (!near.length) return 99;
    let x = c.x, y = c.y, h = c.heading; for (let u = .5; u < reach; u += .5) { const q = pts.find(p => Math.hypot(p.x - x, p.y - y) > 4.5 && (p.x - x) * Math.cos(h) + (p.y - y) * Math.sin(h) > -2); if (!q) return 99; const a = Math.atan2(q.y - y, q.x - x) - h, k = Math.max(-1 / 5.5, Math.min(1 / 5.5, 2 * Math.sin(a) / Math.max(5, Math.hypot(q.x - x, q.y - y)))); h += k * .5; x += Math.cos(h) * .5; y += Math.sin(h) * .5; if (near.some(n => hit(x, y, h, n, u))) return u; }
    return 99;
  }
  /** The point to steer at when the car, from where it stands now, clears every other car at walking pace. */
  private swept(lane: { x: number; y: number }[]): { x: number; y: number } | null {
    for (const right of [0, .8]) { const h = this.d.car.heading, q = this.sweep(right ? lane.map(p => ({ x: p.x + Math.sin(h) * right, y: p.y - Math.cos(h) * right })) : lane); if (q) return q; } return null; // the right side of the lane is still your lane
  }
  private sweep(pts: { x: number; y: number }[]): { x: number; y: number } | null {
    const c = this.d.car, near = this.d.traffic.agents.filter(a => Math.hypot(a.x - c.x, a.y - c.y) < 16 && Math.abs(a.z - c.z) < 3); if (near.some(a => a.v > 1)) return null;
    const aim = (x: number, y: number) => pts.find(p => Math.hypot(p.x - x, p.y - y) > 5 && (p.x - x) * Math.cos(c.heading) + (p.y - y) * Math.sin(c.heading) > -2) ?? null;
    const first = aim(c.x, c.y); if (!first) return null;
    // Turn now, or roll straight on first and then turn.
    for (const on of [0, 1.5, 3, 4.5, 6]) { let x = c.x, y = c.y, h = c.heading, ok = true; for (let u = 0; u < 5 + on && ok; u += .5) { const q = aim(x, y) ?? first, a = Math.atan2(q.y - y, q.x - x) - h, k = u < on ? 0 : Math.max(-1 / 5.5, Math.min(1 / 5.5, 2 * Math.sin(a) / Math.max(5, Math.hypot(q.x - x, q.y - y)))); h += k * .5; x += Math.cos(h) * .5; y += Math.sin(h) * .5; if (near.some(n => boxHit(x, y, h, c.spec.length + .2, c.spec.width + .15, n.x, n.y, n.h, n.len, n.wid))) ok = false; }
      if (ok) return on ? { x: c.x + Math.cos(c.heading) * 6, y: c.y + Math.sin(c.heading) * 6 } : first; }
    return null;
  }
  /** Road pieces where it chose to stop on amber. It sticks to that choice. */
  private stopping = new Set<number>();
  private creep = 0; private queued = 0; private jam = 0; private backing = 0;
  private lost = 0; private rev = 0;
  private done = new Set<number>();
  private leaving(arcs: number[], k: number, E: (a: number) => { e: Edge } | null) { const q = arcs[k + 1] === undefined ? null : E(arcs[k + 1]); return !!q && !(q.e.flags & EF.ROUNDABOUT); }
  private want(i: 'off' | 'left' | 'right') { if (this.ind !== i) { this.ind = i; } if (this.d.ind !== i) { this.d.ind = 'off'; if (i !== 'off') this.d.indicate(i); } }
  private clear(l: number, v: number, ease = 1) { const p = this.d.pos!; const y = laneCentre(p.edge, p.dir, l), c = this.d.car, hx = Math.cos(c.heading), hy = Math.sin(c.heading), side = y - p.lat; for (const a of this.d.traffic.agents) { const dx = a.x - c.x, dy = a.y - c.y, f = dx * hx + dy * hy, r = dx * hy - dy * hx; if (Math.abs(r - side) > 2.2 || Math.abs(a.z - c.z) > 3) continue; if (f > 0 ? f < 6 + (3 + v * .9) * ease + Math.max(0, v - a.v) * 2.5 : -f < 6 + (2 + a.v * .5) * ease + Math.max(0, a.v - v) * 2.6) return false; } return true; }
  /** Speed that lets the car in the wanted lane pull ahead, so a gap opens. */
  private beside(l: number, v: number, least = 5) { const p = this.d.pos!; let b = Infinity; for (const a of this.d.traffic.agents) if (a.edge === p.edge && a.dir === p.dir && a.lane === l && Math.abs(a.s - p.s) < 14 + v) b = Math.min(b, Math.max(least, a.v - 3)); return b; }
  /** Priority at junctions without lights. */
  private mustWait(h: { e: Edge; dir: Dir }, left: number, v: number, arcs: number[], k: number): boolean {
    if (left > Math.max(25, v * 4) || this.d.traffic.signalFor(h.e, h.dir) || h.e.flags & EF.ROUNDABOUT) return false; const w = this.d.o.world, node = h.dir === 1 ? h.e.b : h.e.a, l = w.nodes.get(node); if (!l || l.length < 3) return false; const nx = arcs[k + 1] === undefined ? null : w.edges.get(arcs[k + 1] >> 1); if (!nx) return false;
    const ring = !!(nx.flags & EF.ROUNDABOUT), my = h.e.cls, merge = nx.cls < my || h.e.flags & EF.LINK; if (!ring && !merge) return false; if (h.e.flags & EF.LINK && nx.cls <= 2 && !ring) return this.mergeWait(node, h.e, left, v);
    for (const a of this.d.traffic.agents) { if (a.edge === h.e) continue; const end = a.dir === 1 ? a.edge.b : a.edge.a; if (end !== node || (ring ? !(a.edge.flags & EF.ROUNDABOUT) : a.edge.cls >= my)) continue; const r = a.edge.len - a.s; if (r / Math.max(a.v, 1) < 3.6 && (a.v > .5 || r < 8 && a.wait < 3)) return true; } return false;
  }
  private mergeWait(node: number, me: Edge, left: number, v: number) { const eta = left / Math.max(v, 4); for (const a of this.d.traffic.agents) { if (a.edge === me) continue; const end = a.dir === 1 ? a.edge.b : a.edge.a; if (end !== node || a.lane < (a.dir === 1 ? a.edge.lf : a.edge.lb) - 1) continue; const t = (a.edge.len - a.s) / Math.max(a.v, 1); if (Math.abs(t - eta) < 1.1 && left < 40) return true; } return false; }

  private steerTo(q: { x: number; y: number }, v: number, vt: number): Controls {
    const c = this.d.car, L = c.spec.wheelbase, rx = c.x - Math.cos(c.heading) * L * .45, ry = c.y - Math.sin(c.heading) * L * .45, a = angle(Math.atan2(q.y - ry, q.x - rx) - c.heading), dist = Math.max(3, Math.hypot(q.x - rx, q.y - ry)), delta = Math.atan2(2 * L * Math.sin(a), dist) * (1 + v * v * .0011), lock = c.assists.steer ? c.spec.maxSteer / (1 + (c.speed / 15) ** 1.7) + .012 : c.spec.maxSteer;
    const R = dist / Math.max(.02, 2 * Math.abs(Math.sin(a))); vt = Math.min(vt, Math.max(2.4, v - .3, Math.sqrt(2.4 * R))); // stay slow until the wheel is nearly straight
    const e = vt - v; this.pi = Math.max(-.2, Math.min(.35, this.pi + e * .004)); let th = 0, br = 0; if (e > 0) th = Math.min(.75, .12 + e * .16 + Math.max(0, this.pi)); else if (e < -.35) br = Math.min(1, -e * .11 + (vt < .3 && v < 2 ? .25 : 0)); if (vt < .15) { th = 0; br = Math.max(br, .35); this.pi = 0; }
    const most = Math.min(1, Math.atan(L * 4 / Math.max(1, v * v)) * 1.25 / lock); // stay under 0.4 g sideways
    return { steer: Math.max(-most, Math.min(most, -delta / lock)), throttle: th, brake: br, handbrake: false };
  }
}
