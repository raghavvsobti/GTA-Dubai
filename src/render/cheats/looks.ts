/** What the cheat codes change in the picture: snow, the paint, big heads, fireworks and two cameras. Nothing happens here while no code is on. */
import * as THREE from 'three';
import type { CodeId } from '../../game/cheats/store';
import { clear } from '../../game/police/eyes';
import type { Scene3 } from '../scene';
import { env } from '../env';
import type { Mover } from '../fleet';
import type { CarModel } from '../models/assemble';
import { DIRT } from '../models/materials';
import type { Crowd } from '../models/peds';
import { Fireworks } from './fire';
import { Flakes } from './flakes';

type On = (id: CodeId) => boolean;
export interface LooksHost { scene(): Scene3; car(): CarModel | null; /** the street draws the car of the player */ mover(): Mover | null; crowd(): Crowd | null; figure(): THREE.Object3D | null; calm(): boolean }
/** where a camera looks: the car or the person */ export interface Aim { x: number; y: number; z: number; h: number; v: number; /** metres */ size: number }
const BIG = 2.3, GOLD = '#e0a526', C = new THREE.Color(), HSL = (t: number) => C.setHSL(t % 1, .85, .42), A = new THREE.Vector3(), T = new THREE.Vector3();
type Coat = { m: THREE.MeshPhysicalMaterial; c: THREE.Color; metal: number; rough: number; env: number };
export class Looks {
  private t = 0; private coat: Coat | null = null; private rgb: { m: Mover; was: string | undefined } | null = null; private head: THREE.Object3D | null = null; private fire: Fireworks | null = null; private flakes: Flakes | null = null; private busy = false; private shot = 0; private shotT = 0; private spot = { x: 0, y: 0, z: 0 }; private up = 0;
  constructor(private h: LooksHost) {}
  /** a shot has ended there */ burst(x: number, y: number, z: number) { this.fire?.burst(x, y, z); }
  /** Every picture. */
  frame(dt: number, on: On, any: boolean) {
    const snow = env.uSnow, want = on('SNOWDUBAI') ? 1 : 0; if (snow.value !== want) snow.value = want ? Math.min(1, snow.value + dt * .4) : Math.max(0, snow.value - dt * .8); if (want) this.flakes ??= new Flakes(this.h.scene()); if (this.flakes) { this.flakes.amount = snow.value; this.flakes.update(dt); } this.fire?.update(dt); if (!any && !this.busy) return; this.busy = any; this.t += dt;
    if (on('FIREWORKS')) this.fire ??= new Fireworks(this.h.scene()); DIRT.value = on('CARWASH') ? 0 : 1; this.paint(on); const big = on('BIGHEAD') ? BIG : 1; this.h.crowd()?.heads(big);
    const f = this.h.figure(); let head: THREE.Object3D | null = null; if (f) f.traverse(o => { if (!head && (o as THREE.Bone).isBone && /^head/.test(o.name)) head = o; }); if (this.head && this.head !== head) this.head.scale.setScalar(1); this.head = big > 1 ? head : null; (head as THREE.Object3D | null)?.scale.setScalar(big);
  }
  private paint(on: On) {
    const rainbow = on('RAINBOW'), gold = on('GOLDSOUK'), wash = on('CARWASH'), some = rainbow || gold || wash, m = this.h.car()?.root.getObjectByName('paint') as THREE.Mesh | undefined, mat = m?.material as THREE.MeshPhysicalMaterial | undefined, q = this.coat;
    if (q && (q.m !== mat || !some)) { q.m.color.copy(q.c); q.m.metalness = q.metal; q.m.roughness = q.rough; q.m.envMapIntensity = q.env; this.coat = null; } if (mat && some && !this.coat) this.coat = { m: mat, c: mat.color.clone(), metal: mat.metalness, rough: mat.roughness, env: mat.envMapIntensity };
    const k = this.coat; if (k) { if (rainbow) k.m.color.copy(HSL(this.t * .12)); else if (gold) k.m.color.set(GOLD); else k.m.color.copy(k.c); k.m.metalness = gold ? .92 : k.metal; k.m.roughness = gold ? .24 : wash ? .16 : k.rough; k.m.envMapIntensity = gold ? 1.5 : wash ? 1.45 : k.env; }
    const v = rainbow || gold ? this.h.mover() : null; if (this.rgb && this.rgb.m !== v) { this.rgb.m.rgb = this.rgb.was; this.rgb = null; } if (v) { this.rgb ??= { m: v, was: v.rgb }; v.rgb = gold ? GOLD : '#' + HSL(this.t * .12).getHexString(); }
  }
  /** SKYVIEW and MOVIE. True: this camera shows the picture. */
  look(dt: number, on: On, a: Aim): boolean {
    const S = this.h.scene(), cam = S.camera, w = S.world; if (on('SKYVIEW')) {
      this.up += ((92 + Math.min(70, Math.abs(a.v) * 2.2)) - this.up) * Math.min(1, dt * (this.up ? 1.2 : 99)); const back = this.up * .34, ch = Math.cos(a.h), sh = Math.sin(a.h); S.p(a.x - ch * back, a.y - sh * back, a.z + this.up, A); cam.position.copy(A); cam.up.set(0, 1, 0); cam.lookAt(S.p(a.x + ch * this.up * .12, a.y + sh * this.up * .12, a.z, T)); return true;
    } this.up = 0; if (!on('MOVIE')) { this.shotT = 0; return false; }
    const L = a.size, see = (x: number, y: number, z: number) => clear(w, a.x, a.y, a.z + 1.2, x, y, z) && !w.solids.hit(x, y, z, .3); this.shotT -= dt;
    for (let n = 0; n < 6; n++) {
      if (this.shotT <= 0) { this.shot = (this.shot + 1) % 5; this.shotT = this.h.calm() ? 14 : 7; if (this.shot === 3) { /* it stands at the road and lets you pass */ const l = Math.max(9, Math.abs(a.v) * 2.6), c = Math.cos(a.h), s = Math.sin(a.h); this.spot = { x: a.x + c * l + s * 5, y: a.y + s * l - c * 5, z: 0 }; this.spot.z = Math.max(w.terrain(this.spot.x, this.spot.y), a.z - 1) + 1.1; } }
      const k = this.shotT, drift = (7 - k) / 7, [f, r, z] = this.shot === 0 ? [-L * 1.15, L * .62, .85] : this.shot === 1 ? [L * .75 + drift, -L * .95, 1.15] : this.shot === 2 ? [drift * 2 - 1, L * 1.5, 1.4] : [-L * 1.9, L * .3 * (1 - drift * 2), L * 1.05], c = Math.cos(a.h), s = Math.sin(a.h);
      const x = this.shot === 3 ? this.spot.x : a.x + c * f + s * r, y = this.shot === 3 ? this.spot.y : a.y + s * f - c * r, Z = this.shot === 3 ? this.spot.z : Math.max(a.z + z, w.terrain(x, y) + .5); if (this.shot === 3 && Math.hypot(x - a.x, y - a.y) > 45 || n < 5 && !see(x, y, Z)) { this.shotT = 0; continue; }
      S.p(x, y, Z, A); cam.position.copy(A); cam.up.set(0, 1, 0); cam.lookAt(S.p(a.x + c * L * .1, a.y + s * L * .1, a.z + Math.min(1, L * .2), T)); break;
    } return true;
  }
}
