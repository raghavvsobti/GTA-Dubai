/** The police in picture and sound: what the brain says goes to the street, to the loudspeaker and, when you are caught, to the camera. */
import * as THREE from 'three';
import { inHouse } from '../../core/passages';
import type { Actors } from '../../render/actors';
import { PoliceLook } from '../../render/police/look';
import type { CameraRig } from '../../render/rig';
import type { Scene3 } from '../../render/scene';
import type { Drive } from '../drive';
import { PoliceSound } from './sound';
import type { PoliceView } from './types';

export interface ShowHost {
  view(): PoliceView; scene(): Scene3; actors(): Actors; cam(): CameraRig; drive(): Drive | null; /** 0 day to 1 night */ night(): number; reduced(): boolean; bus(): { c: AudioContext; out: GainNode } | null; inside(): boolean;
  /** changes when the picture needs other shaders */ key(): string;
  /** you on foot, null in the car */ foot(): { x: number; y: number; z: number; h: number } | null;
}
const T = new THREE.Vector3();
export class PoliceShow {
  private look3: PoliceLook | null = null; private sound = new PoliceSound(); private key = ''; private at = -1; private side = 1; private fresh = false; private over = false; private from = { x: 0, y: 0 }; private ear = { x: 0, y: 0, heading: 0, vx: 0 }; private you = { x: 0, y: 0, heading: 0, speed: 0 };
  constructor(private h: ShowHost) {}
  /** All files and shaders, while the city loads. */
  async load() { if (this.look3) return; const L = this.look3 = new PoliceLook(this.h.scene()); this.key = this.h.key(); this.h.actors().police = { cars: L.cars, folk: L.folk }; await L.load(); }
  get view3() { return this.look3; }
  /** on = the street is on the screen and moves. */
  frame(dt: number, on: boolean) {
    const L = this.look3, d = this.h.drive(), v = this.h.view(); if (!L) return; const k = this.h.key(); if (k !== this.key && !v.units.length && !v.blocks.length) { this.key = k; L.prime(); }
    /* the brain moves the car away while the card still stands: the officer and the camera let go at that moment */ if (v.state !== 'caught') this.over = false; else if (this.at >= 0 && d && Math.hypot(d.car.x - this.from.x, d.car.y - this.from.y) > 5) this.over = true;
    const caught = v.state === 'caught' && !!d && !this.over; if (caught && this.at < 0) this.start(d); else if (!caught && this.at >= 0) { this.at = -1; L.host = null; this.h.cam().reset(); } if (caught && on) this.at += dt;
    const f = this.h.foot(), Y = this.you; let you: typeof Y | null = null; if (d) { you = Y; if (f) { Y.x = f.x; Y.y = f.y; Y.heading = f.h; Y.speed = 0; } else { Y.x = d.car.x; Y.y = d.car.y; Y.heading = d.car.heading; Y.speed = Math.abs(d.car.vx); } }
    L.update(v, on ? dt : 0, this.h.night(), d?.traffic.agents ?? null, you); if (!on || !you) return;
    const e = this.ear; e.x = Y.x; e.y = Y.y; e.heading = Y.heading; e.vx = f || !d ? 0 : d.car.vx; this.sound.step(this.h.bus(), v, e, this.h.inside() && !f, dt);
  }
  /** You are caught: an officer beside the car with a hand on its roof, or in front of you when you are on foot. */
  private start(d: Drive) {
    const L = this.look3!, f = this.h.foot(), c = d.car, w = d.o.world, z = (x: number, y: number) => w.surface(x, y, c.z).z; this.at = 0; this.fresh = true; this.from.x = c.x; this.from.y = c.y;
    if (f) { L.host = null; return; } // the officer who ran after you stands there already
    // the side of the driver, unless something stands there
    const busy = (s: number) => { const x = c.x - Math.sin(c.heading) * s * 1.5, y = c.y + Math.cos(c.heading) * s * 1.5; return this.h.view().units.some(u => u.kind !== 'heli' && u.kind !== 'officer' && Math.hypot(u.x - x, u.y - y) < 2.4) || d.traffic.agents.some(a => Math.hypot(a.x - x, a.y - y) < 2.2) || w.buildingsNear(x, y).some(h => inHouse(h.b, x - h.t.ox, y - h.t.oy, 1, h.t.ox, h.t.oy)); }; const s = this.side = busy(1) && !busy(-1) ? -1 : 1, o = c.spec.width / 2 + .3, x = c.x - Math.sin(c.heading) * s * o - Math.cos(c.heading) * .15, y = c.y + Math.cos(c.heading) * s * o - Math.sin(c.heading) * .15;
    L.host = { x, y, z: z(x, y), h: c.heading - s * Math.PI / 2 };
  }
  /** The camera of the short scene: low and close on the side of the officer, slowly round. True = it has set the picture. */
  look(dt: number): boolean {
    const d = this.h.drive(); if (this.at < 0 || !d || this.h.foot()) return false; const cam = this.h.cam(), S = this.h.scene(), c = d.car, tall = S.camera.aspect < 1;
    // az counts from behind the car; the officer stands left (1) or right (-1)
    if (this.fresh) { this.fresh = false; cam.arc(Math.PI - this.side * -.95, .16, tall ? 7.4 : 5.6); } cam.auto = this.h.reduced() ? 0 : .07 * this.side; const q = L_AT; q.x = c.x - Math.sin(c.heading) * this.side * .5; q.y = c.y + Math.cos(c.heading) * this.side * .5; cam.arcRotate(S.p(q.x, q.y, c.z + 1.15, T), c.heading, dt, 0, 0, c.z); return true;
  }
  quiet() { this.sound.quiet(); }
}
const L_AT = { x: 0, y: 0 };
