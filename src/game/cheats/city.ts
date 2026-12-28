/** What the codes do to the street: how much drives there, what drives there, who dances, and the lights in front of you. No renderer. */
import type { Drive } from '../drive';
import { SIM } from '../drive';
import { wave } from '../../core/signals';
import type { Kind } from '../../core/traffic';
import type { CodeId } from './store';

type On = (id: CodeId) => boolean; /** the light turns this far before you, m */ const AHEAD = 170;
/** The first signal on your way. */
export function nextSignal(d: Drive): { id: number; phase: number } | null {
  const p = d.pos, w = d.o.world; if (!p || p.lane < 0) return null; let e = p.edge, dir = p.dir, s = p.s, left = AHEAD; const r = d.nav?.route.arcs; let i = r ? r.indexOf(e.id * 2 + (dir === 1 ? 0 : 1), Math.max(0, d.nav!.now.arcIndex - 1)) : -1;
  for (let n = 0; n < 8; n++) {
    const g = d.traffic.signalFor(e, dir); if (g && g.s > s - 1) return g.s - s < left ? { id: g.c.id, phase: g.phase } : null; left -= e.len - s; if (left < 0) return null;
    const a = r && i >= 0 ? r[++i] : undefined, o = a === undefined ? undefined : w.edges.get(a >> 1), q = o ? { edge: o, dir: (a! & 1 ? -1 : 1) as 1 | -1 } : w.next(e, dir).sort((a, b) => Math.abs(a.turn) - Math.abs(b.turn))[0]; if (!q) return null; e = q.edge; dir = q.dir; s = 0;
  } return null;
}
export class Street {
  private was = ''; private t = 0;
  /** density and most = what the player has set */
  step(dt: number, d: Drive, on: On, density: Drive['traffic']['density'], most: number, driving: boolean) {
    const T = d.traffic, key = ['EMPTYROADS', 'RUSHHOUR', 'ONLYTAXIS'].filter(k => on(k as CodeId)).join(); T.only = on('ONLYTAXIS') ? 'taxi' as Kind : null;
    if (key || this.was) { T.density = on('EMPTYROADS') ? 'empty' : on('RUSHHOUR') ? 'peak' : density; T.max = on('RUSHHOUR') ? Math.round(most * 1.35) : most; }
    if (key !== this.was) { this.was = key; /* the street is new at once: those who crashed, tow or belong to the police stay */ T.agents = T.agents.filter(a => a.loose || a.id < 0 || a.kind === 'police'); if (!on('EMPTYROADS')) T.step(SIM, d.player(), true); }
    const g = on('GREENWAVE') && driving ? nextSignal(d) : null; wave.id = g?.id ?? -1; wave.phase = g?.phase ?? 0;
    if (on('DANCEFLOOR')) { this.t += dt; for (const q of T.peds) if (!q.seat && !q.down && !q.cross && !q.kid) { q.still = Math.max(q.still, 1.2); q.clip = 'dance'; } } else if (this.t) { this.t = 0; for (const q of T.peds) if (q.clip === 'dance') { q.clip = undefined; q.still = 0; } }
  }
  end(d: Drive | null, density: Drive['traffic']['density'], most: number) { wave.id = -1; if (d) { const T = d.traffic; T.only = null; if (this.was) { T.density = density; T.max = most; } for (const q of T.peds) if (q.clip === 'dance') { q.clip = undefined; q.still = 0; } } this.was = ''; this.t = 0; }
}
