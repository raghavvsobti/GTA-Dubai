/** The helicopter and the camel of the cheat codes, drawn where the car of the player is. Both models are there already: the helicopter comes in the colours of a civil one. */
import * as THREE from 'three';
import type { Cast, Figure } from '../cast';
import type { Look } from '../../game/story/types';
import type { Scene3 } from '../scene';
import { fromLook } from '../castPeople';
import { gltfLoader, libraryGeometry, loadModelFile } from '../models/load';
import { airMaterial } from '../police/material';
import { beastOf, GAIT, jointsOf, legAt, legsOf, sinkAt, type Beast, type Joints } from '../outings/camel';
import { learn } from '../outings/clips';

export interface HeliPose { x: number; y: number; z: number; h: number; nose: number; lean: number; /** 0 to 1 */ rev: number; high: boolean }
/** Deep red below, sand above: nothing of the police stays. */
const RED = new THREE.Color(.30, .018, .022), SAND = new THREE.Color(.72, .60, .42);
function civil(g: THREE.BufferGeometry) {
  const c = g.attributes.color as THREE.BufferAttribute, p = g.attributes.position, k = g.attributes.aPart, C = new THREE.Color(), hsl = { h: 0, s: 0, l: 0 }, out = new Float32Array(c.count * 3);
  for (let i = 0; i < c.count; i++) { C.setRGB(c.getX(i), c.getY(i), c.getZ(i)); const y = p.getY(i), part = Math.round(k.getX(i)); if (part === 0) { C.getHSL(hsl); const light = Math.max(C.r, C.g, C.b); if (hsl.s > .35 && light > .03 || light > .35) { const t = y < 1.45 + Math.max(0, -p.getX(i) - 2) * .12 ? RED : SAND, v = Math.min(1.1, .75 + light * .35); C.copy(t).multiplyScalar(v); } } C.toArray(out, i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(out, 3));
}
const V = new THREE.Vector3();
export class Mounts {
  private heli: THREE.Mesh | null = null; private turn = { value: 0 }; private beast: Beast | null = null; private joints: Joints[] = []; private rider: Figure | null = null; private way = 0; private wait = new Map<string, Promise<void>>(); private t = 0;
  constructor(private s: Scene3, private cast: () => Promise<Cast>, private look: () => Look) {}
  /** Fetches one of them. It is there before the car goes. */
  load(kind: 'heli' | 'camel'): Promise<void> { let w = this.wait.get(kind); if (!w) this.wait.set(kind, w = (kind === 'heli' ? this.loadHeli() : this.loadCamel()).catch(e => { this.wait.delete(kind); throw e; })); return w; }
  private async loadHeli() {
    const g = libraryGeometry(await loadModelFile('police_kit'), 'heli').clone(); civil(g); const m = airMaterial(), was = m.onBeforeCompile, turn = this.turn, off = { value: new THREE.Vector2() };
    /* the same shader as that of the police: only its clock is that of this rotor, and no blue light */ m.onBeforeCompile = (q, r) => { was(q, r); q.uniforms.uTime = turn; q.uniforms.uBeacon = off; }; const o = this.heli = new THREE.Mesh(g, m); o.rotation.order = 'YZX'; o.castShadow = o.receiveShadow = true; o.name = 'cheat-heli'; o.frustumCulled = false; o.visible = false; this.s.scene.add(o); await this.warm(o);
  }
  private async loadCamel() {
    const [cast, f] = await Promise.all([this.cast(), gltfLoader().loadAsync(new URL('assets/models/outing_camel.glb', document.baseURI).href)]); await learn(cast); const model = f.scene.getObjectByName('camel') as THREE.Mesh, { X, joints } = jointsOf(model), geo = legsOf(model, joints), shade = new THREE.Mesh();
    this.joints = joints; const b = beastOf(geo, joints, 0, shade), r = this.rider = cast.person(fromLook(this.look()), 5, 'hero'); r.root.position.set(X.seat[0] - .02, X.seat[1] - .29, 0); r.root.rotation.set(0, Math.PI / 2, 0); b.body.add(r.root); await r.ready; r.motion('saddle', 0); b.root.visible = false; this.s.scene.add(b.root); this.beast = b; await this.warm(b.root);
  }
  private async warm(o: THREE.Object3D) { o.visible = true; await this.s.renderer.compileAsync(o, this.s.camera, this.s.scene).catch(() => {}); o.visible = false; }
  hide() { if (this.heli) this.heli.visible = false; if (this.beast) this.beast.root.visible = false; }
  fly(p: HeliPose, dt: number) {
    const o = this.heli; if (!o) return; this.t += dt; this.turn.value = (this.turn.value + dt * p.rev * p.rev) % 1000; const t = this.t, air = p.high ? 1 : 0; o.visible = true; this.s.p(p.x, p.y, p.z + air * Math.sin(t * .9) * .08, o.position); o.rotation.set(p.lean + air * Math.sin(t * .7) * .010, p.h, p.nose);
  }
  /** v = m/s, foot = nobody sits on it. */
  walk(p: { x: number; y: number; z: number; h: number; v: number }, dt: number, foot: boolean, ground: (x: number, y: number) => number) {
    const b = this.beast; if (!b) return; this.way += p.v * dt; const c = Math.cos(p.h), s = Math.sin(p.h), z = (f: number, r = 0) => ground(p.x + c * f + s * r, p.y + s * f - c * r), zf = z(.47), zb = z(-.60), pitch = Math.atan2(zf - zb, 1.07), z0 = zb + (zf - zb) * .56, u = this.way / (GAIT.v * GAIT.T), walk = Math.min(1, Math.abs(p.v) / .5); b.root.visible = true; this.s.p(p.x, p.y, z0, b.root.position); b.root.rotation.set(0, p.h, pitch);
    for (let k = 0; k < 4; k++) { const front = k < 2, right = k % 2 === 1, a = legAt(this.joints[front ? 0 : 1], u + (right ? .5 : 0) - (front ? .10 : 0), Math.max(-.02, Math.min(.12, z(front ? .47 : -.60, right ? .17 : -.17) - (z0 + Math.tan(pitch) * (front ? .47 : -.60))))); b.A[k].set(a[0] * walk, a[1] * walk, a[2] * walk); }
    const w = u * 2 * Math.PI, sf = sinkAt(u - .10) * walk, sb = sinkAt(u) * walk, rock = (sb - sf) / 1.07; b.body.position.set(0, -sb + rock * .60, Math.sin(w - 1.1) * .022 * walk); b.body.rotation.set(Math.sin(w - 1.1) * .030 * walk, Math.sin(w + .4) * .018 * walk, rock); this.t += dt; b.nod.value = Math.sin(w * 2 + 1.5) * .035 * walk + Math.sin(this.t * .6) * .02; if (this.rider) { this.rider.root.visible = !foot; if (!foot) this.rider.update(dt, this.s.camera.position.distanceTo(b.root.getWorldPosition(V)) < 60); }
  }
  dispose() { this.heli?.removeFromParent(); this.heli?.geometry.dispose(); (this.heli?.material as THREE.Material | undefined)?.dispose(); this.rider?.dispose(); if (this.beast) { this.beast.root.removeFromParent(); for (const m of this.beast.mats) m.dispose(); } this.heli = this.beast = this.rider = null; this.wait.clear(); }
}
