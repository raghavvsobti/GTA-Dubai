/** The bed in the hospital, seen from the pillow: a blanket over your feet, a plastic bag with your things, the nurse, and Arjun on the chair. The room is that of the blood test, the bed is made here. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { CastMember, Look, Who } from '../../game/story/types';
import { RoomStage } from '../../game/story/director';
import { Cast } from '../cast';
import { Room, type RoomShot } from '../rooms';
import type { Scene3 } from '../scene';

type P3 = [number, number, number];
/** the pillow, the way the bed lies, and where the others are; metres of the room, z up */
const HEAD = { x: -1.42, y: 1.32, h: -.72 }, EYE = 1.2, TOP = .66, LEN = 1.78, WIDE = .92;
const at = (ahead: number, left: number, z: number): P3 => [HEAD.x + Math.cos(HEAD.h) * ahead - Math.sin(HEAD.h) * left, HEAD.y + Math.sin(HEAD.h) * ahead + Math.cos(HEAD.h) * left, z];
const NURSE = { x: -.42, y: -.62, h: 1.85 }, FRIEND = { x: 1.05, y: -.25, h: 2.75 };

/** A sheet of cloth over two legs: height at a place, u along the bed, v across, both 0 to 1. */
function fold(u: number, v: number) { const s = v * 2 - 1, legs = Math.max(Math.exp(-(((s - .3) / .2) ** 2)), Math.exp(-(((s + .26) / .2) ** 2))), feet = Math.exp(-(((u - .9) / .055) ** 2)) * .115, edge = Math.max(0, Math.abs(s) - .82) / .18; return .035 + legs * (.085 + .03 * Math.sin(u * 5) + feet) + .008 * Math.sin(u * 31 + s * 4) * (1 - legs * .5) + .006 * Math.sin(s * 23 + u * 9) - edge * edge * .24; }
function bed(): { group: THREE.Group; free(): void } {
  const g = new THREE.Group(), gone: { dispose(): void }[] = [], keep = <T extends { dispose(): void }>(q: T) => { gone.push(q); return q; }, mat = (c: number, rough: number, o: THREE.MeshStandardMaterialParameters = {}) => keep(new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: 0, ...o }));
  const cloth = mat(0x7fa39b, .95), sheet = mat(0xe9e7e0, .9), frame = mat(0xc9ccce, .35, { metalness: .6 }), dark = mat(0x23262b, .5), leather = mat(0x6b4a33, .7), brass = mat(0xc99a3f, .3, { metalness: .9 }), bag = mat(0xf2f6f7, .18, { transparent: true, opacity: .34, side: THREE.DoubleSide, depthWrite: false });
  /* x = along the bed, y = up, z = to the right of who lies in it */ const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, turn = 0) => { const o = new THREE.Mesh(keep(geo), m); o.position.set(x, y, z); o.rotation.y = turn; g.add(o); return o; };
  add(new RoundedBoxGeometry(LEN + .4, .2, WIDE, 3, .06), sheet, LEN / 2 - .15, TOP - .12, 0); add(new RoundedBoxGeometry(LEN + .42, .06, WIDE + .06, 2, .02), frame, LEN / 2 - .15, TOP - .27, 0);
  const N = 44, M = 30, c = new THREE.PlaneGeometry(1, 1, N, M), q = c.attributes.position; for (let i = 0; i < q.count; i++) { const u = q.getX(i) + .5, v = q.getY(i) + .5; q.setXYZ(i, .34 + u * (LEN - .3), TOP - .02 + fold(u, v), (v - .5) * (WIDE + .1)); } c.computeVertexNormals(); { const m = cloth.clone(); keep(m); m.side = THREE.DoubleSide; add(c, m, 0, 0, 0); } /* the sheet turned back over the edge */ add(new RoundedBoxGeometry(.2, .03, WIDE + .08, 2, .014), sheet, .4, TOP + .085, 0);
  add(new RoundedBoxGeometry(.05, .5, WIDE + .04, 3, .024), frame, LEN + .1, TOP + .02, 0); for (const z of [-WIDE / 2 - .04, WIDE / 2 + .04]) { add(new THREE.CylinderGeometry(.014, .014, .8, 10), frame, .75, TOP + .2, z).rotation.z = Math.PI / 2; for (const x of [.4, 1.1]) add(new THREE.CylinderGeometry(.01, .01, .3, 8), frame, x, TOP + .05, z); }
  /* the bag */ const X = LEN - .5, Z = .02, b = new THREE.SphereGeometry(.17, 26, 18), w = b.attributes.position; for (let i = 0; i < w.count; i++) { const x = w.getX(i), y = w.getY(i), z = w.getZ(i), k = 1 + .07 * Math.sin(x * 43 + y * 17) + .05 * Math.sin(z * 51 - y * 29), neck = Math.max(0, y - .08) / .09; w.setXYZ(i, x * k * 1.15 * (1 - neck * .75), y < 0 ? y * .55 : y * (1 + neck * .25), z * k * (1 - neck * .75)); } b.computeVertexNormals(); const lift = TOP + .2; const things = [add(new RoundedBoxGeometry(.2, .06, .075, 3, .028), leather, X - .03, lift - .05, Z - .05, .5), add(new RoundedBoxGeometry(.072, .15, .009, 2, .004), dark, X + .05, lift - .02, Z + .05, .9), add(new THREE.TorusGeometry(.024, .004, 8, 20), brass, X - .06, lift - .02, Z + .07, .3), add(new RoundedBoxGeometry(.012, .05, .02, 1, .003), brass, X - .06, lift - .062, Z + .07)]; things[1].rotation.z = .35; const o = add(b, bag, X, lift, Z); o.renderOrder = 4; add(new RoundedBoxGeometry(.03, .022, .03, 2, .01), sheet, X, lift + .2, Z);
  g.position.set(HEAD.x, 0, -HEAD.y); g.rotation.y = HEAD.h; return { group: g, free() { g.removeFromParent(); for (const d of gone) d.dispose(); } };
}
export class Ward extends RoomStage {
  private bed = bed(); private look = { eye: [0, 0, 0] as P3, aim: [0, 0, 0] as P3, fov: 58 }; private goal: RoomShot; private folk: THREE.Group; private sat: Cast | null; private wake = 0;
  private constructor(s: Scene3, room: Room, cast: Cast | null, folk: THREE.Group, members: CastMember[], hero: Look, private there: boolean) {
    super(s, room, cast, members, hero); room.scene.add(this.bed.group, folk); this.folk = folk; this.sat = cast; this.goal = room.shots.get('a')!; this.look.eye = [...this.goal.eye] as P3; this.look.aim = [...this.goal.aim] as P3; this.look.aim[2] += .55; this.want = this.look as RoomShot; for (const m of this.all) if (m.who === 'extra') m.pose = 'stand';
  }
  static async open(s: Scene3, tier: ConstructorParameters<typeof Object>[0] & string, hour: number, hero: Look, friend: boolean): Promise<Ward> {
    const folk = new THREE.Group(), cast = new Cast(folk, (x, y, z, o) => { o.set(x, z, -y); }); const [room] = await Promise.all([Room.open('blood-room', s, tier as never, hour), cast.load()]); room.goes.length = room.grips.length = room.gazes.length = room.extras.length = 0;
    const m = room.mark, c = Math.cos(m.h), n = Math.sin(m.h), place = (who: Who, pose: CastMember['pose'], p: { x: number; y: number; h: number }): CastMember => { const dx = p.x - m.x, dy = p.y - m.y; return { who, pose, right: dx * n - dy * c, ahead: dx * c + dy * n, turn: (p.h - m.h) * 180 / Math.PI }; }, eye = at(-.06, 0, EYE), shot = (aim: P3, fov: number) => ({ eye, aim, fov }) as unknown as RoomShot;
    room.shots.clear(); room.shots.set('a', shot(at(2, .1, .8), 60)); room.shots.set('nurse', shot([NURSE.x + .16, NURSE.y + .1, 1.16], 52)); room.shots.set('friend', shot([FRIEND.x - .14, FRIEND.y, .98], 50));
    const w = new Ward(s, room, cast, folk, [place('clerk', 'clipboard', NURSE), ...(friend ? [place('friend', 'sit', FRIEND)] : [])], hero, friend); await Promise.race([cast.ready(), new Promise(f => setTimeout(f, 3500))]); w.step(.01, 0, true); s.renderer.compile(room.scene, s.camera); return w;
  }
  turn(who: Who | null) { this.who = who; this.goal = this.room.shots.get(who === 'clerk' ? 'nurse' : who === 'friend' && this.there ? 'friend' : 'a')!; }
  override speak() {}
  override step(dt: number, night: number, still: boolean) { this.wake += dt; const e = 1 - Math.exp(-dt * (still ? 60 : 2.1)); for (let i = 0; i < 3; i++) { this.look.aim[i] += (this.goal.aim[i] - this.look.aim[i]) * e; this.look.eye[i] = this.goal.eye[i]; } this.look.fov += (this.goal.fov - this.look.fov) * e; this.want = this.look as RoomShot; super.step(dt, night, still); }
  override close() { this.bed.free(); this.sat?.clear(); super.close(); this.folk.removeFromParent(); }
}
