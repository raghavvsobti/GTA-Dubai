/** What a caper gets from a running drive. The same for the game and for a test. */
import { MODELS } from '../../core/models';
import type { Agent } from '../../core/traffic';
import { SPECS } from '../../core/vehicle';
import type { Drive } from '../drive';
import type { Ground } from './run';

export function groundOf(d: Drive, more: Partial<Ground> = {}): Ground {
  const w = d.o.world, g = d.o.graph, legs = new WeakMap<Agent, { key: number; t: number }>();
  return {
    car: d.car, world: w, graph: g, traffic: d.traffic, horn: () => false, limit: () => d.pos ? d.pos.edge.speed / 3.6 : null, hour: () => d.traffic.clock.hour,
    lend: async id => { d.car.spec = SPECS[id] ?? d.car.spec; d.car.damage = 0; },
    lane(x, y) { const s = g.snap(x, y), e = s && w.edges.get(s.edge); if (!s || !e) return { x, y, h: 0 }; const n = s.dir === 1 ? e.lf : e.lb, k = Math.max(0, n - 1), left = -(e.lf + e.lb) * e.lw / 2 + (s.dir === 1 ? e.lb : e.lf) * e.lw, p = w.at(e, s.dir, Math.max(Math.min(4, e.len / 2), Math.min(e.len - 4, s.s * e.len / Math.max(g.arcLen(s.edge * 2), .1))), left + (k + .5) * e.lw); w.parked.keepClear(p.x, p.y, 12); return { x: p.x, y: p.y, h: p.h }; },
    cast(o) {
      const a = g.snap(o.at.x, o.at.y), b = g.snap(o.to.x, o.to.y), q = a && b && g.routes(a, b, {})[0], e = q && w.edges.get(q.arcs[0] >> 1); if (!a || !q || !e) return null; const at = Math.max(4, Math.min(e.len - 4, a.s * e.len / Math.max(g.arcLen(a.edge * 2), .1))), model = MODELS.findIndex(m => m.id === o.model);
      for (const k of [0, 6, -6, 12, -12, 20, 30, -20]) { const c = d.traffic.cast(d.player(), { model, e, dir: q.arcs[0] & 1 ? -1 : 1, s: at + k, arcs: q.arcs, f: o.f, rgb: o.hue }); if (c) return c; } return null;
    },
    lead(x, to) {
      const a = x as Agent, id = a.edge.id, arc = id * 2 + (a.dir === 1 ? 0 : 1), key = to.x * 7919 + to.y, off = legs.get(a); if (off?.key === key && a.want?.has(arc)) { off.t = 0; return; } if (off?.key === key && (off.t += 1) < 150) return;
      const b = g.snap(to.x, to.y), n = g.arcLen(id * 2); if (!b || !(n > 0)) return; const q = g.routes({ edge: id, dir: a.dir, s: a.s * n / a.edge.len, x: a.x, y: a.y, d: 0 }, b, {})[0]; if (q) { legs.set(a, { key, t: 0 }); d.traffic.aim(a, q.arcs); }
    },
    ...more,
  };
}
