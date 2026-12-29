/** Ties the rules of two wheels to the drive and the picture: the bike leans, the rider sits on it, and a hard hit throws him off. */
import { again } from '../core/again';
import { bikeRow, BikeState, restLean } from '../core/bike';
import type { CarModel } from '../render/models/assemble';
import type { Rider } from '../render/bike/rider';
import type { Cast } from '../render/cast';
import type { Drive } from './drive';
import type { Look } from './story/types';

export interface RideHost { drive(): Drive | null; /** the model of the player */ model(): CarModel | null; onFoot(): boolean; cast(): Promise<Cast>; look(): Look; /** the picture is taken from outside */ outside(): boolean; /** off the bike: away = where to, v = how hard */ thrown(away: number, v: number): void }
export class Ride {
  state: BikeState | null = null; private rider: Rider | null = null; private load: Promise<void> | null = null; private last: unknown = null; private lean = 0; private run = 0;
  constructor(private h: RideHost) {}
  /** After each step of the drive. */
  step(dt: number, d: Drive) {
    const c = d.car, row = bikeRow(c.spec.id); if (!row) { if (this.state) this.end(); return; } if (this.state?.row !== row || this.last !== c) { this.state = new BikeState(row); this.last = c; }
    /* the rules empty the list of contacts themselves, so the news of the drive are read: the game takes them after this step */ let hit = 0; for (const e of d.events) if (e.t === 'impact') hit = Math.max(hit, e.speed); if (row.id === 'bike_pedal') { c.damage = 0; d.burn.t = -1; /* nothing in it burns */ }
    const v = this.state.step(dt, { v: c.vx, yaw: c.yaw, ax: c.ax, throttle: c.gear > 0 ? d.last.throttle : 0, air: c.airborne, hit }); if (v) { const s = Math.random() < .5 ? .35 : -.35; this.h.thrown(c.heading + s, v); }
  }
  /** Every picture, after the car has its place. */
  show(dt: number, playing: boolean) {
    const m = this.h.model(), b = m?.bike, d = this.h.drive(); if (!m || !b) { this.rider?.hide(); return; } const s = this.state && this.state.row.id === b.id ? this.state : null, on = !!d && !!s && !this.h.onFoot(), t = playing ? dt : 0;
    if (d && s) { const want = on ? s.lean : restLean(s); this.lean = on && !s.down ? want : this.lean + (want - this.lean) * (1 - Math.exp(-dt * 7)); this.place(m, this.lean, on ? s.nose : 0); if (b.crank) b.crank.rotation.z = -s.crank; } else this.place(m, 0, 0);
    if (d) b.fork.rotation.y = d.car.steer; if (!on || !this.h.outside()) { this.rider?.hide(); if (on) this.fetch(); return; } this.fetch(); this.rider?.pose(m.root, b.id, s!, d!.car.steer, t, Math.abs(d!.car.vx));
  }
  /** Turns about the line on the ground, and about the rear wheel. On its side it lies on bar and peg, not in the road. */
  private place(m: CarModel, lean: number, nose: number) { const r = m.root, x = m.bike!.rear, a = Math.abs(lean); r.rotation.order = 'YZX'; r.rotation.set(-lean, 0, nose); r.position.set(x * Math.cos(nose) - x, x * Math.sin(nose) + (a > 1 ? Math.sin(a) * m.dims.width * .22 : 0), 0); }
  private fetch() {
    if (this.rider || this.load) return; const run = this.run; this.load = (async () => { const [cast, R, P] = await Promise.all([this.h.cast(), again(() => import('../render/bike/rider')), again(() => import('../render/castPeople'))]), f = cast.person(P.fromLook(this.h.look()), 5, 'hero'); f.root.visible = false; await f.ready; if (run !== this.run) { f.dispose(); return; } this.rider = new R.Rider(f); })().catch(e => console.warn('figure on the bike', e)).finally(() => { this.load = null; });
  }
  end() { this.state = null; this.last = null; this.run++; this.rider?.dispose(); this.rider = null; }
}
