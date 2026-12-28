import * as THREE from 'three';
import { shift, type Show } from '../../game/story/director';
import type { Beat, CastMember, LiveId, Look, Pose, Who } from '../../game/story/types';
import { type Cast, type Figure, fromLook, fromSeed, NAMED, type Person } from '../cast';
import type { Scene3 } from '../scene';

/** What a place of an outing gets from the game. */
export interface LiveOptions { s: Scene3; cast: Cast; members: CastMember[]; look: Look; hour: number; /** the part that plays, and what the player chose so far */ beat?: Beat; choices?: Record<string, string> }
/** A place of an outing with its own stage in the open world. */
export interface LiveStage extends Show {
  readonly id: LiveId; /** the lines go on by themselves */ readonly flow: boolean; /** map place the city streams around */ readonly focus: { x: number; y: number };
  /** the hands of the player did a step of a task */ act(step: string): void; rest(): void;
  /** a finger turns the camera around */ orbit(dx: number, dy: number, zoom?: number): void;
  /** inside the car or outside. Places without a car ignore it */ view(v: 'in' | 'out' | 'auto'): void; readonly inside: boolean | null; /** m/s and 0..1, for the sound of a car */ readonly speed?: number; readonly pull?: number; /** a scene of its own that is drawn instead of the city */ readonly own?: THREE.Scene;
}
/** Place of a person in the space of the stage: x east, y north, z up in metres, h = heading. */
export interface Slot { x: number; y: number; z: number; h: number; pose?: Pose; /** clip from outings_clips.bin, instead of a pose */ clip?: string; talk?: string; /** the head stays with the clip */ blind?: boolean }
interface One { who: Who | 'extra'; f: Figure; at: Slot; seed: number; now: string; ride: boolean }

const A = new THREE.Vector3(), B = new THREE.Vector3(), Q = new THREE.Quaternion();
/** The people of a stage. Named ones speak, turn their heads and get close pictures. */
export class Folk {
  readonly list: One[] = []; /** everybody looks into the camera */ lens = false; who: Who | null = null; private before: Who | null = null;
  constructor(private cast: Cast, private root: THREE.Object3D, private look: Look) {}
  put(who: Who | 'extra', at: Slot, seed = 1, p?: Person): One { const f = this.cast.person(p ?? (who === 'hero' || who === 'system' ? fromLook(this.look) : who === 'extra' ? fromSeed(seed, at.pose ?? (at.clip as Pose | undefined) ?? 'sit') : NAMED[who]()), seed * 3 + who.length * 11, who); this.root.add(f.root); const o: One = { who, f, at, seed, now: '', ride: false }; this.list.push(o); this.place(o); return o; }
  /** Sits a person in a car: the eyes land on this point of the body of the car. */
  seat(who: Who | 'extra', body: THREE.Object3D, eye: THREE.Vector3, clip: string, seed = 1) {
    const o = this.put(who, { x: 0, y: 0, z: 0, h: 0, clip }, seed), r = o.f.root; o.ride = true; r.removeFromParent(); r.position.set(0, 0, 0); r.rotation.set(0, Math.PI / 2, 0); o.f.update(0, true); r.updateMatrixWorld(true); o.f.eyeAt(A); r.position.copy(eye).sub(A); body.add(r); return o;
  }
  private place(o: One) { if (!o.ride) { o.f.root.position.set(o.at.x, o.at.z, -o.at.y); o.f.root.rotation.y = o.at.h + Math.PI / 2; } const want = (o.who !== 'extra' && o.who === this.who && o.at.talk) || o.at.clip || '', k = want || 'p' + o.at.pose; if (k === o.now) return; o.now = k; if (want) o.f.motion(want, .5); else o.f.setPose(o.at.pose ?? 'stand', false); }
  /** A picture of all: two rows, the short ones in front, the back row in the gaps. x = middle, z = front row, in the space of the stage. */
  group(x: number, z: number) {
    this.lens = true; const all = this.list.filter(o => o.who !== 'extra').sort((a, b) => a.f.eyeAt(A).y - b.f.eyeAt(B).y), front = Math.ceil(all.length / 2), wide = .68;
    all.forEach((o, i) => { const back = i >= front, n = back ? all.length - front : front, k = back ? i - front : i; o.at = { ...o.at, x: x + (k - (n - 1) / 2) * wide + (back && n === front ? wide / 2 : 0), y: -(back ? z - .62 : z), h: -Math.PI / 2, pose: 'stand' } as Slot; this.place(o); });
  }
  dress(look: Look) { this.look = look; for (const o of this.list) if (o.who === 'hero') { const old = o.f.root, up = old.parent!, f = this.cast.person(fromLook(look), 15, 'hero'); f.root.position.copy(old.position); f.root.rotation.copy(old.rotation); o.f.dispose(); up.add(f.root); (o as { f: Figure }).f = f; o.now = ''; this.place(o); } }
  speak(who: Who | null) { if (who === this.who) return; this.before = this.who; this.who = who; for (const o of this.list) this.place(o); }
  /** eye = place of the camera in render space. */
  update(dt: number, eye: THREE.Vector3, still: boolean) {
    const main = this.list.filter(o => o.who !== 'extra'), me = main.find(o => o.who === this.who);
    for (const o of this.list) { o.f.root.getWorldPosition(A); const d = A.distanceTo(eye); o.f.setLevel(d > (o.who === 'extra' ? 6 : 16) ? 1 : 0); const to = o.who === 'extra' || o.at.blind ? undefined : o === me ? main.find(k => k !== o && k.who === this.before) ?? main.find(k => k !== o) : me; o.f.speaks = o === me; const l = this.lens && o.who !== 'extra'; o.f.looks = l || !!to; if (l) o.f.look.copy(eye); else if (to) to.f.eyeAt(o.f.look); o.f.update(dt, o.who === 'extra' && still && d > 12); }
  }
  /** Camera for one person: in front of the face, a little to one side, where nobody stands in the way. */
  shot(who: Who | null, dist = 1.85, floor?: (x: number, z: number) => number): { eye: THREE.Vector3; aim: THREE.Vector3 } | null {
    const o = this.list.find(q => q.who === who); if (!o) return null; const h = new THREE.Vector3(); o.f.eyeAt(h); o.f.root.getWorldQuaternion(Q); const f = B.set(0, 0, 1).applyQuaternion(Q), a0 = Math.atan2(f.x, f.z); let best = 1e9, eye = h.clone();
    for (const g of [.45, -.45, .75, -.75, .2, -.2]) { const e = new THREE.Vector3(h.x + Math.sin(a0 + g) * dist, h.y + .03, h.z + Math.cos(a0 + g) * dist); let c = Math.abs(Math.abs(g) - .5); for (const q of this.list) if (q !== o) { q.f.eyeAt(A); const dx = h.x - e.x, dz = h.z - e.z, u = Math.max(0, Math.min(1, ((A.x - e.x) * dx + (A.z - e.z) * dz) / (dx * dx + dz * dz))); c += Math.max(0, .5 - Math.hypot(A.x - e.x - dx * u, A.z - e.z - dz * u)) * 9; } if (floor) e.y = Math.max(e.y, floor(e.x, e.z) + .35); if (c < best) { best = c; eye = e; } }
    return { eye, aim: h.setY(h.y - .13) };
  }
  clear() { for (const o of this.list) o.f.dispose(); this.list.length = 0; }
}

/** One camera for all stages: cuts between pictures, turns around a point under a finger, leaves room for the panel with the text. */
export class Eye {
  private az = 0; private el = .2; private dist = 6; private azT = 0; private elT = .2; private distT = 6; hand = 0; private fov = 34; private t = 0;
  constructor(private s: Scene3) {}
  orbit(dx: number, dy: number, zoom: number, from?: { az: number; el: number; dist: number }) { if (this.hand <= 0 && from) { this.az = this.azT = from.az; this.el = this.elT = from.el; this.dist = this.distT = from.dist; } this.azT -= dx * .0062; this.elT = Math.max(-.05, Math.min(1.35, this.elT + dy * .0045)); this.distT = Math.max(2.4, Math.min(60, this.distT * .9 ** zoom)); this.hand = 9; }
  /** Around a point in render space. az 0 = behind heading h. */
  around(t: THREE.Vector3, h: number, dt: number, free: Show['free'], floor: (x: number, z: number) => number, set?: { az: number; el: number; dist: number; fov: number }) {
    const c = this.s.camera, k = 1 - Math.exp(-dt * 8); this.hand = Math.max(0, this.hand - dt); if (set) { this.az = this.azT = set.az; this.el = this.elT = set.el; this.dist = this.distT = set.dist; } else { this.az += (this.azT - this.az) * k; this.el += (this.elT - this.el) * k; this.dist += (this.distT - this.dist) * k; }
    const a = h + this.az, e = Math.cos(this.el) * this.dist; c.position.set(t.x - Math.cos(a) * e, t.y + Math.sin(this.el) * this.dist, t.z + Math.sin(a) * e); c.position.y = Math.max(c.position.y, floor(c.position.x, c.position.z) + .45); c.up.set(0, 1, 0); c.lookAt(t); this.lens(set?.fov ?? 44, free);
  }
  /** From one point to another, with a very small sway. */
  look(eye: THREE.Vector3, aim: THREE.Vector3, fov: number, dt: number, free: Show['free'], still: boolean) { const c = this.s.camera, k = still ? 0 : .035; this.t += dt; this.hand = Math.max(0, this.hand - dt); c.position.copy(eye); c.position.x += Math.sin(this.t * .23) * k; c.position.y += Math.sin(this.t * .31) * k * .5; c.up.set(0, 1, 0); c.lookAt(aim); this.lens(fov, free); }
  /** Vertical angle for a wide screen. A narrow one sees more above and below. */
  lens(fov: number, f: Show['free']) {
    const c = this.s.camera, wide = f ? f.w / f.h * c.aspect : c.aspect, half = Math.tan(fov * Math.PI / 360) * Math.max(1, Math.min(1.75, 1.45 / wide)) / (f ? f.h : 1), v = Math.min(100, Math.atan(half) * 360 / Math.PI); if (Math.abs(c.fov - v) > .01) { c.fov = v; c.updateProjectionMatrix(); } this.fov = v;
    shift(c, f); return this.fov;
  }
}
export const sunOf = (s: Scene3) => s.scene.children.find(o => (o as THREE.DirectionalLight).isDirectionalLight) as THREE.DirectionalLight;
