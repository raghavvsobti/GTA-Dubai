import * as THREE from 'three';
import { Traffic } from '../../core/traffic';
import { shift, type Show } from '../../game/story/director';
import { PICTURES, type Picture } from '../../game/story/pictures';
import { toy } from '../../game/story/toys';
import type { Look, Who } from '../../game/story/types';
import type { LiveOptions, LiveStage } from './live';

const deg = Math.PI / 180, smooth = THREE.MathUtils.smoothstep;
/** Where the hero looks first: off to one side and a little too high, so that there is something to find. */
const START = { yaw: 24 * deg, pitch: 7 * deg, zoom: 1.28 };
/** The place of an old picture today. The player turns and zooms until the city lies under the picture; the shutter takes the camera to the exact spot. */
export class ThenStage implements LiveStage {
  readonly id = 'then'; readonly flow = false; readonly inside = null; readonly room = null; readonly focus: { x: number; y: number }; free: Show['free'] = null; readonly traffic: Traffic;
  private yawT: number; private pitchT = START.pitch; private zoomT = START.zoom; private t = 0; private z: number; private still = 0;
  constructor(private o: LiveOptions, readonly pic: Picture, cars: number, people: number) {
    const s = o.s; this.focus = { x: pic.x, y: pic.y }; this.z = pic.sea ? pic.up : s.world.terrain(pic.x, pic.y) + pic.up; this.yawT = pic.n % 2 ? START.yaw : -START.yaw; Object.assign(toy.line, { live: true, yaw: this.yawT, pitch: this.pitchT, zoom: this.zoomT, side: 0, help: false, snap: false });
    s.world.parked.keepClear(pic.x, pic.y, 9); this.traffic = new Traffic(s.world, 11); this.traffic.max = cars; this.traffic.people = people; this.traffic.mistakes = 0; this.traffic.step(1 / 30, this.me(), true);
  }
  private me() { const p = this.pic; return { pos: null, x: p.x, y: p.y, z: this.z - p.up, v: 0, h: p.h, len: 1, wid: 1, ind: 0 as const }; }
  dress(_l: Look) {} speak(_w: Who | null) {} rest() {} view() {}
  act() { toy.line.snap = true; }
  orbit(dx: number, dy: number, zoom = 0) { if (toy.line.snap) { this.yawT += dx * .0011; this.pitchT += dy * .0009; return; } toy.line.help = false; const k = .0021 * this.zoomT; this.yawT += dx * k; this.pitchT = Math.max(-.6, Math.min(.7, this.pitchT + dy * k)); this.zoomT = Math.max(.6, Math.min(1.6, this.zoomT * .94 ** zoom)); }
  step(dt: number, _night: number, calm: boolean) {
    const L = toy.line, p = this.pic, s = this.o.s, c = s.camera; this.t += dt; this.traffic.step(dt, this.me());
    if (L.help || L.snap && this.still < 1) { const k = Math.exp(-dt * (L.snap ? 7 : 1.7)); this.yawT *= k; this.pitchT *= k; this.zoomT = 1 + (this.zoomT - 1) * k; }
    if (L.snap) { this.still += dt; if (this.still > 1) { const k = Math.exp(-dt * .8); this.yawT = Math.max(-.12, Math.min(.12, this.yawT * k)); this.pitchT = Math.max(-.08, Math.min(.08, this.pitchT * k)); } }
    const e = 1 - Math.exp(-dt * 12); L.yaw += (this.yawT - L.yaw) * e; L.pitch += (this.pitchT - L.pitch) * e; L.zoom += (this.zoomT - L.zoom) * e;
    const [m, sec] = p.drift ?? [0, 1]; L.side = calm || !m ? 0 : Math.sin(this.t * Math.PI * 2 / sec) * m * (1 - smooth(this.still, 0, .7)); const bob = calm || !m ? 0 : Math.sin(this.t * 1.1) * .07 * (1 - smooth(this.still, 0, .7));
    const f = this.free = L.frame, h = p.h + L.yaw, el = p.tilt + L.pitch, x = p.x + Math.sin(p.h) * L.side, y = p.y - Math.cos(p.h) * L.side; s.p(x, y, this.z + bob, c.position); c.up.set(0, 1, 0); c.lookAt(c.position.x + Math.cos(h) * Math.cos(el), c.position.y + Math.sin(el), c.position.z - Math.sin(h) * Math.cos(el));
    const fov = Math.min(110, 2 * Math.atan(Math.tan(p.fov / 2 * deg) * L.zoom / (f?.h ?? 1)) / deg); if (Math.abs(c.fov - fov) > .003) { c.fov = fov; c.updateProjectionMatrix(); } shift(c, f);
  }
  close() { toy.line.live = false; this.o.s.world.parked.release(); if (this.o.s.camera.view) this.o.s.camera.clearViewOffset(); }
}
/** The picture of a part of the story, by its beat. */
export const pictureOf = (beat: string) => PICTURES.find(p => p.beat === beat) ?? null;
