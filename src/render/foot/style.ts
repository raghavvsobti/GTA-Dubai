/** How the player carries himself: laid over the recorded steps after the feet are known, so a foot on the ground stays where it is.
 *  Walk: the hips turn with the leg that goes ahead, the shoulders against it, the feet come near one line, the chin stays level. Run: upright, elbows at a right angle, high knees. Stand: the weight on one leg, now and then on the other, a hand at the cuff or at the collar. */
import * as THREE from 'three';
import type { Grip } from '../cast';
import { soft } from './gait';

type Bones = Record<string, THREE.Object3D>; type Raw = Record<'L' | 'R', { p: THREE.Vector3; q: THREE.Quaternion }>;
const Q = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), BENT = { L: new THREE.Quaternion(), R: new THREE.Quaternion() }, V = new THREE.Vector3(), SIDES = ['L', 'R'] as const;
const turn = (o: THREE.Object3D | undefined, axis: THREE.Vector3, a: number) => { if (o && a) o.quaternion.premultiply(Q.setFromAxisAngle(axis, a)); };
/** Metres from the middle of the way to the ankle, at least: the shoes never touch. */ const APART = .078;
export type Habit = 'cuff' | 'collar';
/** seconds a habit takes */ const LONG = 3.6;

export interface Moment { v: number; /** 0 stands, 1 walks */ go: number; /** part of the double step */ phase: number; /** part of it in which a foot carries */ off: number; h: number; dt: number; /** seconds on the spot */ idle: number; /** the hands have something to do */ busy: boolean }
export class Style {
  /** the weight: 1 on the left leg, -1 on the right one */ side = 0; private want = 1; private swap = 0; habit: Habit | null = null; private at = 0; private next = 6; private n = 0; private bent = false;
  private grips: Record<'L' | 'R', Grip> = { L: { to: new THREE.Vector3(), fingers: new THREE.Vector3(), palm: new THREE.Vector3() }, R: { to: new THREE.Vector3(), fingers: new THREE.Vector3(), palm: new THREE.Vector3() } };
  /** Feet first: closer to one line, higher in a run, one a little ahead in a stand. root = place of the person in the picture. */
  feet(raw: Raw, m: Moment, root: THREE.Vector3) {
    const run = soft((m.v - 2.3) / 1.1), walk = m.go * (1 - run), jog = m.go * run, c = Math.cos(m.h), s = Math.sin(m.h), still = 1 - m.go;
    this.swap = m.idle > 1.6 ? this.swap + m.dt : 0; if (this.swap > 9) { this.swap = 0; this.want = -this.want; } const aim = m.idle > 1.6 ? this.want : 0; this.side += (aim - this.side) * (1 - Math.exp(-m.dt * 2.4)); if (Math.abs(this.side) < .002 && !aim) this.side = 0;
    for (const k of SIDES) {
      const { p, q } = raw[k], i = k === 'L' ? 1 : -1, lat = i * ((p.x - root.x) * -s - (p.z - root.z) * c), part = (m.phase + (k === 'L' ? 0 : .5)) % 1, near = Math.min(lat, Math.max(APART, lat * .6));
      let out = (near - lat) * Math.min(1, walk + jog * .6), up = 0, ahead = 0; if (jog && part > m.off) { const u = Math.sin(Math.PI * (part - m.off) / (1 - m.off)); up = .085 * u * jog; ahead = .05 * u * jog; }
      /* the leg without weight: a little ahead and out, its toes too */ const free = still * Math.max(0, -this.side * i), held = still * Math.max(0, this.side * i); if (free || held) { ahead += .085 * free; out += .035 * free + (Math.max(APART + .012, lat * .7) - lat) * held; q.premultiply(Q.setFromAxisAngle(Y, i * (.30 * free + .06 * held))); }
      out *= i; p.x += ahead * c - out * s; p.z -= ahead * s + out * c; p.y += up;
    }
  }
  /** Then hips, back, shoulders, arms and head. */
  body(b: Bones, m: Moment) {
    if (!this.bent) { this.bent = true; for (const k of SIDES) { V.copy(b['hand' + k].position).normalize(); BENT[k].setFromAxisAngle(V.cross(Z).normalize(), 1.5); } }
    const run = soft((m.v - 2.3) / 1.1), walk = m.go * (1 - run), jog = m.go * run, a = m.phase * Math.PI * 2, cos = Math.cos(a), sin = Math.sin(a), w = this.side * (1 - m.go), yaw = -(.085 * walk + .05 * jog) * cos + .05 * w, roll = .05 * walk * sin + .085 * w;
    b.hips.position.x += .012 * walk * sin + .042 * w; turn(b.hips, Y, yaw); turn(b.hips, Z, roll);
    turn(b.spine, Y, -yaw * .75); turn(b.mid, Y, -yaw * .75); turn(b.chest, Y, -yaw * .85); turn(b.spine, Z, -roll * .62); turn(b.mid, Z, -roll * .5); turn(b.chest, Z, -roll * .22);
    const tall = .045 + .02 * walk + .03 * jog; turn(b.spine, X, -.05 * jog); turn(b.chest, X, -tall); turn(b.neck, X, tall * .5 + .03 * jog); turn(b.neck, Y, yaw * .65); turn(b.head, Y, yaw * .7); turn(b.neck, Z, roll * .2); turn(b.head, Z, roll * .06);
    for (const k of SIDES) { const i = k === 'L' ? 1 : -1; turn(b['arm' + k], X, i * cos * (.07 * walk + .06 * jog) + .07 * walk); turn(b['arm' + k], Z, i * (.035 * walk + .05 * jog + .02 * (1 - m.go))); if (jog) b['fore' + k].quaternion.slerp(BENT[k], .72 * jog); }
  }
  /** Something small to do while he waits. reach lays a hand somewhere, null lets it go. */
  hands(m: Moment, chest: THREE.Vector3, tall: number, reach: (s: 'L' | 'R', g: Grip | null) => void) {
    if (m.busy || m.idle < 2) { if (this.habit) { this.habit = null; reach('L', null); reach('R', null); } this.next = 6; return; }
    if (!this.habit) { if ((this.next -= m.dt) > 0) return; this.habit = this.n++ % 2 ? 'collar' : 'cuff'; this.at = 0; reach('L', this.grips.L); reach('R', this.grips.R); }
    this.at += m.dt; if (this.at > LONG) { this.habit = null; this.next = 9 + (this.n * 5) % 7; reach('L', null); reach('R', null); return; }
    const c = Math.cos(m.h), s = Math.sin(m.h), u = this.at, { L, R } = this.grips, to = (o: THREE.Vector3, fw: number, up: number, l: number) => o.set(c * fw - s * l, up, -(s * fw + c * l)), put = (g: Grip, fw: number, up: number, l: number) => to(g.to, fw * tall, up * tall, l * tall).add(chest), way = Math.sin(Math.max(0, u - 1.1) * 4.2) * (u > 1.1 && u < 2.8 ? 1 : 0);
    if (this.habit === 'cuff') { /* the right hand turns the chain at the left wrist */ put(L, .27, -.20, .06); to(L.fingers, .42, -.05, -.9); to(L.palm, -.9, -.25, -.42); put(R, .345, -.165 + way * .006, -.105); to(R.fingers, -.22, -.25 + way * .10, .95); to(R.palm, -.85, -.55, -.28); }
    else { /* both hands at the front of the jacket, a short pull */ const pull = .028 * soft((u - 1.2) / .3) * (1 - soft((u - 2.2) / .5)); for (const [g, i] of [[L, 1], [R, -1]] as const) { put(g, .215, -.075 - pull, i * .125); to(g.fingers, .05, .82, -i * .55); to(g.palm, -.93, .1, -i * .3); } }
  }
}
