/** The codes that bring a vehicle: it takes the place of your car. What the garage does not have (bus, truck, taxi) is drawn like the ones of the street. */
import type { Mover } from '../../render/fleet';
import type { Drive } from '../drive';
import { MODELS } from '../../core/models';
import { SPECS } from '../../core/vehicle';
import { bikeOf } from '../../core/bike';
import { haul, lengthOf, likeOf, specOf } from '../gang/cars';
import type { CodeId } from './store';

export interface CoatHost {
  /** loads a car of the garage for the player */ car(id: string, colour: string): Promise<void>; own(): Promise<void>; body(size: { len: number; wid: number; h: number; tail?: number } | null): void; bare(on: boolean): void; extra(l: Mover[] | null): void; cockpit(): boolean;
}
/** Model and paint of what a code brings. */
export const BRINGS = { FASTLANE: ['p911', '#d8a514'], BIGDUNE: ['patrol', '#e9e4d8'], TWOWHEELS: ['bike_sport', '#b3202a'], PEDALS: ['bike_pedal', '#1f6f8b'], YELLOWCAB: ['taxi_camry', '#e6c79a'], BIGBUS: ['bus_city', '#b8232f'], LONGHAUL: ['truck_container', '#dfe3e6'] } as const satisfies Partial<Record<CodeId, readonly [string, string]>>;
export type Brings = keyof typeof BRINGS;
const index = (id: string) => MODELS.findIndex(m => m.id === id);
/** In Gangster mode the street already has a coat for every car. */
export const modelOf = (code: Brings) => index(code === 'TWOWHEELS' ? 'bike_touring' : code === 'PEDALS' ? 'cyclist' : BRINGS[code][0]);

/** What hangs behind it, null = nothing. */
export function trailer(model: number, c: { x: number; y: number; z: number; heading: number }) { const M = MODELS[model], tail = M.hinge ? M.len - M.hinge : 0, r = (lengthOf(model) + tail) / 2; return tail ? { x: c.x - Math.cos(c.heading) * r, y: c.y - Math.sin(c.heading) * r, h: c.heading, len: tail, z: c.z } : null; }

export class Bringer {
  private m: Mover | null = null; private rear: { x: number; y: number; h: number; len: number; z: number } | null = null; private run = 0; private bare = false; private shown = false; /** a vehicle from a code stands in for the own car */ on = false;
  constructor(private h: CoatHost) {}
  /** Changes the car under you, where it stands. */
  async bring(d: Drive, code: Brings): Promise<void> {
    const [id, colour] = BRINGS[code], n = ++this.run, k = index(id), two = bikeOf(id) ?? (id.startsWith('bike_') && SPECS[id] ? id : null), own = !!two || !!SPECS[id] && id !== 'taxi_camry', c = d.car, spec = own ? SPECS[two ?? id] : specOf(k);
    await this.h.car(own ? two ?? id : likeOf(k), colour); if (n !== this.run) return; const M = own ? null : MODELS[k], was = c.spec.length; this.on = true; c.spec = spec; d.car.damage = 0; d.burn.t = d.burn.blown = -1; c.power = 1; c.airborne = false; c.place(c.x, c.y, c.heading, c.z); d.locate();
    /* a longer one needs its room */ d.o.world.parked.keepClear(c.x, c.y, spec.length / 2 + 6); d.traffic.agents = d.traffic.agents.filter(a => a.id < 0 || Math.hypot(a.x - c.x, a.y - c.y) > (spec.length + was + a.len) / 2 + 1);
    this.h.body(M && { len: lengthOf(k), wid: M.wid, h: M.h, tail: trailer(k, c)?.len }); this.bare = !!M; this.m = M && { id: 1, kind: M.kind, model: k, u: .5, rgb: id === 'taxi_camry' ? undefined : colour, ind: 0, crashed: 0, odo: 0, rear: null, braking: false, siren: false, pitch: 0 } as unknown as Mover; this.rear = M && trailer(k, c); if (!M) { this.h.bare(false); this.h.extra(null); this.shown = false; }
  }
  /** Every picture. */
  frame(d: Drive, dt: number, foot: boolean) {
    const m = this.m; if (!m || !this.bare) return; const c = d.car, w = c.wheels, on = !this.h.cockpit(); this.h.bare(on); this.shown = on; if (this.rear && dt > 0) { haul(this.rear, c, c.spec.length); this.rear.z = c.z; } if (!on) { this.h.extra(null); return; }
    m.x = c.x; m.y = c.y; m.z = c.z; m.h = c.heading; (m as { id: number }).id = foot ? -1 : 1; m.pitch = Math.atan2((w[0] + w[1] - w[2] - w[3]) / 2, c.spec.wheelbase); if (!foot) m.odo += c.vx * dt; m.braking = !foot && d.last.brake > .03; m.ind = d.ind === 'left' ? -1 : d.ind === 'right' ? 1 : 0; m.crashed = d.ind === 'hazard' ? 1 : 0; m.dent = c.damage > .12 ? 1 + Math.min(.85, c.damage) : 0; m.stage = d.burn.stage(c.damage); m.rear = this.rear as never; this.h.extra([m]);
  }
  /** Something else takes the place: a helicopter or a camel. */
  stop() { this.run++; if (this.shown) this.h.extra(null); if (this.bare) { this.h.bare(false); this.h.body(null); } this.m = this.rear = null; this.bare = this.shown = false; this.on = true; }
  /** The drive is over: your own car next time. */
  end() { this.run++; if (this.shown) this.h.extra(null); if (this.bare) { this.h.bare(false); this.h.body(null); } if (this.on) void this.h.own(); this.m = this.rear = null; this.bare = this.shown = this.on = false; }
}
