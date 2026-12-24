import { light } from '../core/signals';
import { laneCentre, angle } from '../core/world';
import { EF, type Dir, type Edge } from '../core/types';
import type { Controls } from '../core/vehicle';
import type { Drive } from './drive';

/** Drives the route like a careful person. Used by tests and by the watch-a-demo mode. It presses the same pedals the player does. */
export class Autopilot {
  private lane = -1; private hold = 0; private ind: 'off' | 'left' | 'right' = 'off'; private stopSeen = 0; private pi = 0; private on = -1;
  constructor(private d: Drive) {}

  controls(dt: number): Controls {
    const d = this.d, c = d.car, w = d.o.world, p = d.pos, nav = d.nav, v = Math.max(0, c.vx); d.belt = true; if (!nav) return { steer: 0, throttle: 0, brake: .5, handbrake: false }; if (!p) return this.back(v);
    const N = nav.now, arcs = nav.route.arcs, E = (a: number) => { const e = w.edges.get(a >> 1); return e ? { e, dir: (a & 1 ? -1 : 1) as Dir } : null; };
    const k = Math.max(0, N.arcIndex), here = E(arcs[k]); if (!here || here.e !== p.edge) { if (nav.now.offRoute) return this.back(v); return this.steerTo(w.at(p.edge, p.dir, p.s + 6 + v * .6, laneCentre(p.edge, p.dir, Math.max(0, p.lane))), v, 6); }

    if (c.gear < 0) { this.rev = 0; if (!c.select(1)) return { steer: 0, throttle: 0, brake: 1, handbrake: false }; }

    // Lane choice: follow the advice, then line up with the next road.
    const n = p.lanes; if (p.edge.id !== this.on || this.lane < 0 || this.lane >= n) { this.on = p.edge.id; this.lane = Math.max(0, Math.min(n - 1, p.lane < 0 ? (p.lat > 0 ? n - 1 : 0) : p.lane)); }
    const m = N.next; let want = this.lane; if (m && N.goodNow && N.goodNow[this.lane] === false && N.dist < Math.max(600, v * 45)) { let b = 99; N.goodNow.forEach((g, i) => { if (g && Math.abs(i - this.lane) < Math.abs(b - this.lane)) b = i; }); if (b !== 99) want = this.lane + Math.sign(b - this.lane); }
    const siren = d.traffic.agents.some(a => { if (!a.siren || a.edge !== p.edge || a.dir !== p.dir || a.lane !== this.lane) return false; const b = p.s - a.s; return b > 0 && b < 90; }); if (siren) { const o = [this.lane + 1, this.lane - 1].filter(l => l >= 0 && l < n); want = o.find(l => this.clear(l, v)) ?? o[0] ?? want; }
    this.hold -= dt; let slot = Infinity; const left = p.edge.len - p.s;
    if (want !== this.lane && this.hold <= 0 && Math.abs(p.laneOff) < .5) {
      const right = want > this.lane; this.want(right ? 'right' : 'left'); d.mirror = right ? 1 : -1; this.stopSeen += dt;
      if (this.stopSeen > (siren ? 1 : 1.4) && this.clear(want, v)) { this.lane = want; this.hold = 3.2; this.stopSeen = 0; } else if (this.stopSeen > 1.4 && N.dist < 650) slot = this.beside(want, v, N.dist < 45 ? 1 : 5);
    } else if (this.hold <= 0) { this.stopSeen = 0; d.mirror = 0; const nx1 = arcs[k + 1] === undefined ? null : E(arcs[k + 1]), jt = nx1 && left < Math.max(40, v * 4) && (w.nodes.get(p.dir === 1 ? p.edge.b : p.edge.a)?.length ?? 0) > 2 ? angle(w.at(nx1.e, nx1.dir, 1, 0).h - w.at(p.edge, p.dir, p.edge.len - 1, 0).h) : 0, turn = Math.abs(jt) > .45 ? (jt < 0 ? 'right' : 'left') : m && N.dist < Math.max(45, v * 5) && m.kind !== 'arrive' && m.kind !== 'straight' ? /right/.test(m.kind) ? 'right' : /left|uturn/.test(m.kind) ? 'left' : m.kind === 'roundabout' ? (m.angle < -.8 ? 'right' : m.angle > .8 ? 'left' : 'off') : 'off' : 'off'; if (p.edge.flags & EF.ROUNDABOUT) this.want(this.leaving(arcs, k, E) && left < 30 ? 'right' : this.ind); else this.want(turn); }

    // Target speed: limits, bends and turns on the next 250 m.
    let vt = p.edge.speed / 3.6 * .95; const cap = (vm: number, dist: number, dec = 1.6) => { vt = Math.min(vt, Math.sqrt(vm * vm + 2 * dec * Math.max(0, dist))); }; let s = -p.s, lane = this.lane, ce: { e: Edge; dir: Dir } | null = here; const pts: { x: number; y: number }[] = [], look = 3 + v * .9;
    let lh = c.heading, first = true;
    for (let i = k; i < arcs.length && s < 260 && ce; i++) {
      const L = ce.e.len; if (i > k) cap(ce.e.speed / 3.6 * .95 * (ce.e.flags & EF.ROUNDABOUT ? .6 : 1), s);
      for (let q = Math.max(0, -s); q <= L; q += 4) { const o = w.at(ce.e, ce.dir, q, laneCentre(ce.e, ce.dir, Math.min(lane, Math.max(0, (ce.dir === 1 ? ce.e.lf : ce.e.lb) - 1)))), D = s + q; if (!first) { const dh = Math.abs(angle(o.h - lh)); if (dh > .02) cap(Math.max(2.6, Math.sqrt(2.3 * Math.max(5, 6 / dh))), D - 2); } first = false; lh = o.h; if (D >= 0 && D < look + 14) pts.push(o); }
      const sg = d.traffic.signalFor(ce.e, ce.dir); if (sg) { const l = light(sg.c, sg.phase, d.traffic.time), ds = s + sg.s - c.spec.length / 2 - 1.6; if (ds > -1.7 && (l.state === 'red' || (l.state === 'amber' && ds > v * v / 6) || (l.state === 'green' && l.left < 1.2 && ds > v * 3))) cap(0, ds - .6, 1.8); }
      const st = w.tiles.get(ce.e.tile)?.stops.find(q => q.edge === ce!.e.id && q.kind === 'stop'); if (st && !this.done.has(ce.e.id)) { const ds = s + L - 4 - c.spec.length / 2; if (ds > -2) { cap(0, ds, 2); if (ds < 1.6 && v < .25) this.done.add(ce.e.id); } }
      for (const cr of w.tiles.get(ce.e.tile)?.crossings ?? []) if (cr.edge === ce.e.id) { const at = ce.dir === 1 ? cr.s : L - cr.s, ds = s + at - c.spec.length / 2 - 3.5; if (ds > -3.4 && ds < 60 && d.traffic.peds.some(q => q.cross === cr && q.waitT < 0)) cap(0, Math.max(ds, 0), 2.2); }
      const nx = arcs[i + 1] === undefined ? null : E(arcs[i + 1]); if (nx) { const nl = Math.max(1, nx.dir === 1 ? nx.e.lf : nx.e.lb), cl = Math.max(1, ce.dir === 1 ? ce.e.lf : ce.e.lb), o0 = w.at(ce.e, ce.dir, L, laneCentre(ce.e, ce.dir, Math.min(lane, cl - 1))); let bl = 0, bd = 1e9; for (let j = 0; j < nl; j++) { const q = w.at(nx.e, nx.dir, Math.min(nx.e.len, 6), laneCentre(nx.e, nx.dir, j)), dd = Math.hypot(q.x - o0.x, q.y - o0.y); if (dd < bd) { bd = dd; bl = j; } } lane = bl; }
      s += L; ce = nx;
    }
    vt = Math.min(vt, slot);
    if (!pts.length) return { steer: 0, throttle: 0, brake: .4, handbrake: false }; if (N.remaining < 200) cap(1.2, N.remaining - 14, 1.4);
    if (this.mustWait(here, left, v, arcs, k)) cap(0, left - 3 - c.spec.length / 2, 2);
    // Traffic ahead
    const hx = Math.cos(c.heading), hy = Math.sin(c.heading); for (const a of d.traffic.agents) { const dx = a.x - c.x, dy = a.y - c.y, f = dx * hx + dy * hy; if (f < 0 || f > 12 + v * 4 || Math.abs(a.z - c.z) > 3) continue; const u = f / Math.max(look, 1), aim = pts[Math.min(pts.length - 1, Math.floor(f / 4))], off = aim ? Math.abs((a.x - aim.x) * -hy + (a.y - aim.y) * hx) : Math.abs(-dx * hy + dy * hx); void u; const cr = Math.abs(Math.sin(a.h - c.heading)); if (off > (a.wid + c.spec.width) / 2 + .35 + cr * a.len * .4) continue; const gap = f - (a.len * (1 - cr) + a.wid * cr) / 2 - c.spec.length / 2 - 2.6 - v * 1.75, va = Math.max(0, a.v * Math.cos(a.h - c.heading)); vt = Math.min(vt, gap > 0 ? Math.sqrt(va * va + 2 * 1.9 * gap) : Math.max(0, va + gap * .35)); }
    let i = 0; while (i < pts.length - 1 && Math.hypot(pts[i].x - c.x, pts[i].y - c.y) < look) i++; return this.steerTo(pts[i], v, vt);
  }
  /** Off the road or the route: creep back to the nearest route point, backwards when it lies behind and the way ahead is short. */
  private back(v: number): Controls {
    const c = this.d.car, l = this.d.nav!.route.line; let b = 0, bd = 1e18; for (let i = 0; i < l.length; i += 2) { const q = (l[i] - c.x) ** 2 + (l[i + 1] - c.y) ** 2; if (q < bd) { bd = q; b = i; } }
    let k = b, run = 0; while (k + 3 < l.length && run < 9) { run += Math.hypot(l[k + 2] - l[k], l[k + 3] - l[k + 1]); k += 2; } const q = { x: l[k], y: l[k + 1] }, a = angle(Math.atan2(q.y - c.y, q.x - c.x) - c.heading);
    this.lost = Math.abs(c.vx) < .3 ? this.lost + 1 / 30 : Math.max(0, this.lost - 1 / 60); if (this.lost > 3) this.rev = 3; if (this.rev > 0) { this.rev -= 1 / 30; this.lost = 0; if (c.gear >= 0 && !c.select(-1)) return { steer: 0, throttle: 0, brake: 1, handbrake: false }; return { steer: a > 0 ? 1 : -1, throttle: v < 2 && c.vx > -2 ? .3 : 0, brake: 0, handbrake: false }; }
    if (c.gear < 0 && !c.select(1)) return { steer: 0, throttle: 0, brake: 1, handbrake: false }; return this.steerTo(q, v, 2.4);
  }
  private lost = 0; private rev = 0;
  private done = new Set<number>();
  private leaving(arcs: number[], k: number, E: (a: number) => { e: Edge } | null) { const q = arcs[k + 1] === undefined ? null : E(arcs[k + 1]); return !!q && !(q.e.flags & EF.ROUNDABOUT); }
  private want(i: 'off' | 'left' | 'right') { if (this.ind !== i) { this.ind = i; } if (this.d.ind !== i) { this.d.ind = 'off'; if (i !== 'off') this.d.indicate(i); } }
  private clear(l: number, v: number) { const p = this.d.pos!; const y = laneCentre(p.edge, p.dir, l), c = this.d.car, hx = Math.cos(c.heading), hy = Math.sin(c.heading), side = y - p.lat; for (const a of this.d.traffic.agents) { const dx = a.x - c.x, dy = a.y - c.y, f = dx * hx + dy * hy, r = dx * hy - dy * hx; if (Math.abs(r - side) > 2.2 || Math.abs(a.z - c.z) > 3) continue; if (f > 0 ? f < 9 + v * .9 + Math.max(0, v - a.v) * 2.5 : -f < 9 + a.v * .7 + Math.max(0, a.v - v) * 3.5) return false; } return true; }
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
