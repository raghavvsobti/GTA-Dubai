/** The player on foot, as the drivers and the people on the pavement see him. Drivers get a car as small as a person that lies in their way, and somebody on a crossing. */
import type { Agent } from './traffic';
import type { Edge } from './types';
import type { Ped } from './walkers';
import { angle, type World } from './world';
import { halfAt } from './tapers';

export interface Guest { x: number; y: number; z: number; h: number; /** m/s */ v: number }
/** Room that a driver leaves around a person, metres. Never less than 40 cm to the shoulder. */
export const ROOM = 1.9;
const NOWHERE = {} as Edge;
export class Guests {
  /** in the way of the drivers */ readonly body: Agent = { id: -7, kind: 'sedan', model: -1, rear: null, tow: null, trail: [], edge: NOWHERE, dir: 1, s: 0, lane: -1, lat: 0, v: 0, a: 0, len: ROOM, wid: ROOM, path: [], claims: [], odo: 0, target: 0, changing: 0, wait: 0, x: 0, y: 0, z: 0, h: 0, back: 0, rest: 0, by: null, on: null, free: 0, stay: 0 } as unknown as Agent;
  /** on each road that he stands on or is about to step onto */ cross: [number, Ped][] = []; /** beside a road, for the people on that pavement */ walk: Ped[] = [];
  at: Guest | null = null;
  update(w: World, g: Guest | null) {
    this.at = g; this.cross.length = this.walk.length = 0; const b = this.body; if (!g) { /* the list of cars near a place is a step old, so he is out of it at once */ b.x = b.y = 1e9; return; } b.x = g.x; b.y = g.y; b.z = g.z; b.h = g.h; b.v = g.v;
    for (const e of w.edgesNear(g.x, g.y)) {
      const p = w.project(e, g.x, g.y), H = halfAt(e, p.s, p.lat), out = Math.abs(p.lat) - H; if (p.over > .6 || out > 6 || Math.abs(w.at(e, 1, p.s, p.lat).z - g.z) > 2) continue;
      // Who waits at the kerb of a crossing and looks at the road is let over too.
      const toward = -Math.sign(p.lat) * Math.sin(angle(g.h - p.h)) < -.5, kerb = out > -.05 && out < 1.2 && toward && this.zebra(w, e, p.s, g), on = out <= .2;
      const q = { e, s: p.s, lat: p.lat, dir: Math.cos(g.h - p.h) >= 0 ? 1 : -1, x: g.x, y: g.y, z: g.z, h: g.h, v: Math.max(.3, g.v), now: g.v, still: g.v < .3 ? 1 : 0, n: 0, mate: null, waitT: -1, to: p.lat, cross: null } as unknown as Ped;
      if (on || kerb) { q.cross = { edge: e.id, s: p.s } as unknown as Ped['cross']; q.to = 99; this.cross.push([e.id, q]); } else this.walk.push(q);
    }
  }
  private zebra(w: World, e: Edge, s: number, g: Guest) { const t = w.tiles.get(`${Math.floor(g.x / 1000)}_${Math.floor(g.y / 1000)}`); return !!t?.crossings.some(c => c.edge === e.id && Math.abs(c.s - s) < 2.5); }
}
