import * as THREE from 'three';
import { inBlocks, type Block, type P3 } from '../../core/arm';
import type { Scene3 } from '../scene';

const clamp = (v: number, a: number, b: number) => v < a ? a : v > b ? b : v, turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** The camera behind a person on foot. A drag turns it; it comes nearer in front of a wall and never goes through one. */
export class FootCamera {
  /** where it looks, radians counter-clockwise from east, and how far down */ yaw = 0; pitch = .16; private yawT = 0; private pitchT = .16; private zoom = 1; private cut = 1; private x = 0; private y = 0; private z = NaN; private px = 0; private py = 0; private pz = 0; private rest = 9; near = false; private distNow = 3.2; private hand = 1; private sideNow = .34;
  constructor(private s: Scene3) {}
  /** 0 to 1: over the shoulder with something in the hand */ aim = 0; private aimNow = 0; /** the view jumps up and comes back most of the way */ push(p: number, side = 0) { this.pitchT = clamp(this.pitchT - p, -.62, 1.15); this.yawT += side; this.back += p * .7; } private back = 0; /** a thumb gets help */ nudge(yaw: number, down: number) { this.yawT += yaw; this.pitchT = clamp(this.pitchT + down, -.62, 1.15); }
  /** where the eye is and looks, in metres of the map */ sight() { const p = this.s.camera.position; return { x: p.x + this.s.ox, y: this.s.oy - p.z, z: p.y, yaw: this.yaw, pitch: -Math.atan2(Math.sin(this.pitch) + .02, Math.cos(this.pitch)) }; }
  private kick = 0; private kickT = 0; /** a small push of the view when a blow lands */ bump(v: number) { this.kick = Math.min(1.4, this.kick + v); this.kickT = 0; }
  /** Behind the person at once. */
  reset(h: number) { this.yaw = this.yawT = h; this.pitch = this.pitchT = .16; this.cut = 1; this.z = NaN; this.rest = 9; }
  orbit(dx: number, dy: number, zoom = 0) { this.yawT -= dx * .0062; this.pitchT = clamp(this.pitchT + dy * .0042, -.62, 1.15); this.zoom = clamp(this.zoom * Math.pow(.9, zoom), .45, 2.2); if (dx || dy) this.rest = 0; }
  /** still = nothing turns by itself. */
  update(p: { x: number; y: number; z: number; h: number; v: number }, blocks: readonly Block[], dt: number, stick: { x: number; y: number }, still = false, back = 0) {
    const c = this.s.camera, w = this.s.world, k = (r: number) => 1 - Math.exp(-dt * r); if (stick.x || stick.y) { this.yawT -= stick.x * 2.7 * dt; this.pitchT = clamp(this.pitchT + stick.y * 1.7 * dt, -.62, 1.15); this.rest = 0; } this.rest += dt; if (this.aim) this.rest = Math.min(this.rest, 1); this.aimNow += (this.aim - this.aimNow) * k(11); if (this.back > 1e-4) { const b = this.back * k(5); this.back -= b; this.pitchT = clamp(this.pitchT + b, -.62, 1.15); }
    // While you walk and leave it alone, it slowly comes round behind you.
    if (!still && this.rest > 1.6 && p.v > .5) { const d = turn(p.h - this.yawT); if (Math.abs(d) < 2.2) this.yawT += d * k(.75 * Math.min(1, p.v / 2)); this.pitchT += (.16 - this.pitchT) * k(.5); }
    this.yaw += (this.yawT - this.yaw) * k(16); this.pitch += (this.pitchT - this.pitch) * k(16);
    if (!(Math.abs(this.z - p.z) < 3) || Math.hypot(this.x - p.x, this.y - p.y) > 4) { this.x = this.px = p.x; this.y = this.py = p.y; this.z = this.pz = p.z; }
    /* Follows a person who went from the last place to this one in dt, solved exactly: a plain step would hang back further on a long picture than on a short one, and the figure would shake against the city. */ const go = (o: number, a: number, b: number, r: number) => { const u = dt > 1e-5 ? (b - a) / dt / r : 0; return b - u + (o - a + u) * Math.exp(-dt * r); }; this.x = go(this.x, this.px, p.x, 18); this.y = go(this.y, this.py, p.y, 18); this.z = go(this.z, this.pz, p.z, 7); this.px = p.x; this.py = p.y; this.pz = p.z;
    const tall = c.aspect < 1, want = (this.near ? 1.9 : 3.1) * (tall ? 1.25 : 1) * this.zoom * (1 - .46 * this.aimNow) + p.v * .12; this.distNow += (want - this.distNow) * k(4); const D = this.distNow, a = this.yaw + back, wide = (this.near || !tall ? .34 : .12) + .2 * this.aimNow, cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), hx = this.x, hy = this.y, hz = this.z + 1.5 + .06 * this.aimNow;
    const solid = (x: number, y: number, z: number, m: number) => inBlocks(blocks, x, y, z, m) || w.solids.hit(x, y, z, m) || w.solids.inside(x, y, z) || z < w.surface(x, y, this.z).z + m * .6;
    /* The beam starts in the neck, which is always free, and gets wider on its way: so a wall beside the person takes nothing away. */ const end = (sd: number): P3 => ({ x: hx + Math.sin(a) * sd - Math.cos(a) * cp * D, y: hy - Math.cos(a) * sd - Math.sin(a) * cp * D, z: hz + sp * D });
    const beam = (q: P3, m: number) => { const L = Math.hypot(q.x - hx, q.y - hy, q.z - hz), n = Math.max(2, Math.ceil(L / .12)); for (let i = 1; i <= n; i++) { const u = i / n; if (solid(hx + (q.x - hx) * u, hy + (q.y - hy) * u, hz + (q.z - hz) * u, Math.min(m, .06 + u * L * .3))) return Math.max(0, (i - 1) / n); } return 1; };
    /* Over the shoulder that has more room. */ let s0 = beam(end(this.hand * wide), .28); if (s0 < .85) { const o = beam(end(-this.hand * wide), .28); if (o > s0 + .15) { this.hand = -this.hand; s0 = o; } } this.sideNow += (this.hand * wide - this.sideNow) * k(4); const q = end(this.sideNow), L = Math.hypot(q.x - hx, q.y - hy, q.z - hz);
    this.cut += (s0 - this.cut) * k(s0 < this.cut ? 14 : 2.2); this.cut = Math.min(this.cut, beam(q, .15)); const u = Math.max(.06, this.cut);
    this.s.p(hx + (q.x - hx) * u, hy + (q.y - hy) * u, hz + (q.z - hz) * u, c.position); if (this.kick > .01) { /* ahead and down, then back: no trembling */ this.kickT += dt; const q = this.kick * Math.sin(Math.min(1, this.kickT / .16) * Math.PI) * .055; c.position.x += Math.cos(a) * q; c.position.z -= Math.sin(a) * q; c.position.y -= q * .45; if (this.kickT > .16) this.kick = 0; } c.up.set(0, 1, 0); c.lookAt(c.position.x + Math.cos(a) * cp, c.position.y - sp - .02, c.position.z - Math.sin(a) * cp);
    if (c.view) c.clearViewOffset(); const fov = (tall ? 62 : 52) + Math.max(0, p.v - 1.6) * 1.4 - 9 * this.aimNow; if (Math.abs(c.fov - fov) > .05) { c.fov += (fov - c.fov) * (this.rest > 8.9 ? 1 : k(5 + 7 * this.aim)); c.updateProjectionMatrix(); }
    /* too near: the figure would fill the picture from inside */ return u * L > .7;
  }
}
