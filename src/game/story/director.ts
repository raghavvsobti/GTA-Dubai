import { EF, type Edge } from '../../core/types';
import { Traffic } from '../../core/traffic';
import { inside } from '../../core/vehicle';
import type { World } from '../../core/world';
import type { Scene3 } from '../../render/scene';
import type { Beat, CastMember, Look, Spot, Who } from './types';

/** The 3D people, see src/render/cast.ts. */
export interface CastLike {
  load(): Promise<void>; set(m: CastMember[], spot: { x: number; y: number; z: number; h: number }, look: Look): void; update(dt: number, speaking: Who | null, night: number): void;
  shot(kind: 'wide' | 'two' | 'close', who?: Who): { eye: [number, number, number]; aim: [number, number, number] }; clear(): void;
}
type Shot = ReturnType<CastLike['shot']>;

/** A free piece of pavement beside a real street, close to a point. h points along the street. */
export function findSpot(w: World, x: number, y: number, room = 1.5): (Spot & { z: number }) | null {
  let best: (Spot & { z: number }) | null = null, bd = 260; const seen = new Set<Edge>();
  for (const e of w.edges.values()) {
    if (e.cls < 2 || e.cls > 7 || e.len < 25 || e.flags & (EF.TUNNEL | EF.BRIDGE | EF.LINK | EF.ROUNDABOUT | EF.COVERED) || e.o.some(v => Math.abs(v) > .4) || seen.has(e)) continue; if (Math.hypot(e.x[0] - x, e.y[0] - y) > bd + e.len) continue;
    for (let s = 10; s < e.len - 10; s += 6) for (const side of [1, -1]) {
      const p = w.at(e, 1, s, side * (e.hw + room)), d = Math.hypot(p.x - x, p.y - y); if (d >= bd || !clear(w, p.x, p.y, room, e) || !open(w, p.x, p.y, p.h)) continue; bd = d; best = { x: p.x, y: p.y, z: w.terrain(p.x, p.y) + .15, h: p.h + (side === 1 ? 0 : Math.PI) };
    }
  }
  return best;
}
/** No lamp, tree or bin between the people and the camera, which stands up to 8 m along the pavement. */
function open(w: World, x: number, y: number, h: number) {
  const c = Math.cos(h), s = Math.sin(h), hit = (px: number, py: number) => { const dx = px - x, dy = py - y; return Math.abs(dx * c + dy * s) < 8 && Math.abs(dy * c - dx * s) < 1.7; };
  for (const t of w.tiles.values()) { if (x < t.ox - 20 || y < t.oy - 20 || x > t.ox + 1020 || y > t.oy + 1020) continue; if (t.lamps.some(q => hit(q.x + t.ox, q.y + t.oy)) || t.palms.some(q => hit(q.x + t.ox, q.y + t.oy))) return false; const q = t.street?.items; if (q) for (let i = 0; i < q.n; i++) if (!q.off[i] && hit(q.d[i * 7] + t.ox, q.d[i * 7 + 1] + t.oy)) return false; }
  return true;
}
function clear(w: World, x: number, y: number, r: number, own: Edge) {
  for (let a = 0; a < 8; a++) for (const k of [.5, 1]) {
    const px = x + Math.cos(a * .785) * r * k, py = y + Math.sin(a * .785) * r * k; for (const { t, b } of w.buildingsNear(px, py)) if (inside(b.rings[0], px - t.ox, py - t.oy)) return false;
    for (const e of w.edgesNear(px, py)) { const p = w.project(e, px, py); if (p.over < 1 && Math.abs(p.lat) < e.hw - (e === own ? .6 : 0)) return false; }
  } return true;
}

/** Shows one scene: people on a pavement, a street that lives, and a camera that follows who speaks. */
export class Stage {
  spot: Spot & { z: number }; traffic: Traffic; private want: Shot; private who: Who | null = null; private cut = 0; private t = 0; /** free part of the screen in shares of 1 */ free: { x: number; y: number; w: number; h: number } | null = null;
  constructor(private s: Scene3, readonly cast: CastLike, spot: Spot & { z: number }, readonly beat: Extract<Beat, { t: 'scene' }> | null, private members: CastMember[], look: Look, cars: number, people: number) {
    this.spot = spot; cast.set(members, spot, look); s.world.parked.keepClear(spot.x, spot.y, 12); this.traffic = new Traffic(s.world, 11); this.traffic.max = cars; this.traffic.people = people; this.traffic.mistakes = 0; this.traffic.step(1 / 30, this.eye(), true); this.want = cast.shot(members.length > 1 ? 'wide' : 'close', members[0]?.who as Who);
  }
  private eye() { const p = this.spot; return { pos: null, x: p.x, y: p.y, z: p.z, v: 0, h: p.h, len: 1, wid: 1, ind: 0 as const }; }
  dress(look: Look) { this.cast.set(this.members, this.spot, look); }
  /** A new speaker gets a new picture: a wide one first, then close ones, and a wide one again now and then. */
  speak(who: Who | null) {
    if (who === this.who && this.cut) return; this.who = who; const n = this.beat?.cast.length ?? 1, i = this.cut++; if (!who || !this.beat?.cast.some(c => c.who === who)) return;
    this.want = this.cast.shot(n < 2 ? (i % 3 ? 'close' : 'two') : i === 0 ? 'wide' : i % 4 === 3 ? 'two' : 'close', who);
  }
  step(dt: number, night: number, still: boolean) {
    this.t += dt; this.traffic.step(dt, this.eye()); this.cast.update(dt, this.who, night); const c = this.s.camera, a = this.want, k = still ? 0 : Math.sin(this.t * .22) * .12;
    const f = this.free, fov = f ? Math.min(75, 34 / f.h) : c.aspect < 1 ? 46 : 34; if (Math.abs(c.fov - fov) > .01) { c.fov = fov; c.updateProjectionMatrix(); }
    if (f) c.setViewOffset(1000, 1000, (.5 - f.x - f.w / 2) * 1000, (.5 - f.y - f.h / 2) * 1000, 1000, 1000); else if (c.view) c.clearViewOffset();
    this.s.p(a.eye[0] - Math.sin(this.spot.h) * k, a.eye[1] + Math.cos(this.spot.h) * k, a.eye[2] + k * .3, c.position); const t = this.s.p(a.aim[0], a.aim[1], a.aim[2]); c.up.set(0, 1, 0); c.lookAt(t);
  }
  close() { this.cast.clear(); this.s.world.parked.release(); }
}
