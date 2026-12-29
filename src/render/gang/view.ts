/** What a fight leaves in the picture: bundles of notes with a soft shine, and dust. Two shapes that repeat and one cloud of points, all there from the loading picture on, so nothing is built in the middle of a blow. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Brawl, BrawlEvent } from '../../game/gang/brawl';
import type { Aim, GangPicture, Gear } from '../../game/gang/mode';
import type { ArmId } from '../../game/gang/arms';
import type { GunEvent, Guns } from '../../game/gang/guns';
import { YardShow } from './yard';
import { Lights, Weapons } from './weapons';
import type { FootFigure } from '../foot/figure';
import type { Scene3 } from '../scene';
import { Punches } from './punch';
import { Theirs } from './theirs';

const BUNDLES = 12, DUST = 72, M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), ONE = new THREE.Vector3(), NONE = new THREE.Matrix4().makeScale(0, 0, 0);
const box = (l: number, h: number, w: number, y: number, colour: number, turn = 0) => { const g = new THREE.BoxGeometry(l, h, w).rotateY(turn).translate(0, y, 0), c = new THREE.Color(colour), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
/** A soft round spot. */
const round = (pow: number) => { const n = 48, d = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { const r = Math.hypot((i % n + .5) / n * 2 - 1, (Math.floor(i / n) + .5) / n * 2 - 1); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 255; d[i * 4 + 3] = 255 * Math.max(0, 1 - r) ** pow; } const t = new THREE.DataTexture(d, n, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };

export class GangShow implements GangPicture {
  private group = new THREE.Group(); private notes: THREE.InstancedMesh; private shine: THREE.InstancedMesh; private dust: THREE.Points; private t = 0; private next = 0; private live = 0; private punches = new Punches(); private arms: Weapons; private lights: Lights; private ground: YardShow; private lying: THREE.InstancedMesh; private list: readonly Gear[] = []; private g: Guns | null = null; private arm: ArmId = 'fists'; private aim: Aim | null = null; private dir = new THREE.Vector3(); private hand = new THREE.Vector3(); private seen = false;
  /** place on the map, speed, life left */ private d = Array.from({ length: DUST }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, long: 1, v: 0 })); private pos = new Float32Array(DUST * 3).fill(-1e4); private col = new Float32Array(DUST * 4);
  /** what officers and others hold */ private theirs: Theirs;
  constructor(private s: Scene3) {
    const geo = mergeGeometries([box(.17, .035, .085, .018, 0x6f9a72), box(.166, .006, .081, .038, 0xd9dcc4), box(.034, .037, .088, .0195, 0xf2ead2), box(.165, .03, .083, .056, 0x86a986, .35), box(.033, .032, .086, .0565, 0xf2ead2, .35)])!;
    this.notes = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .75, emissive: 0x4a6a3a, emissiveIntensity: .35 }), BUNDLES); this.shine = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.15, 1.15).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: round(1.8), color: 0xffd98a, transparent: true, opacity: .62, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }), BUNDLES);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 4)); this.dust = new THREE.Points(g, new THREE.PointsMaterial({ size: .42, map: round(1.5), vertexColors: true, transparent: true, depthWrite: false, sizeAttenuation: true })); this.shine.renderOrder = 3; this.dust.renderOrder = 6; this.notes.name = 'notes'; this.shine.name = 'shine'; this.dust.name = 'dust';
    for (const o of [this.notes, this.shine, this.dust]) { o.frustumCulled = false; this.group.add(o); } for (let i = 0; i < BUNDLES; i++) { this.notes.setMatrixAt(i, NONE); this.shine.setMatrixAt(i, NONE); } this.arms = new Weapons(this.group); this.lights = new Lights(this.group); this.ground = new YardShow(s, this.group); /* a small case for what somebody has left, and a flat one for what sticks */ this.lying = new THREE.InstancedMesh(mergeGeometries([box(.46, .16, .3, .08, 0xe0a02e), box(.47, .03, .31, .13, 0x23262b), box(.12, .03, .32, .172, 0x23262b)])!, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, emissive: 0x6a4a10, emissiveIntensity: .5 }), 8); this.lying.frustumCulled = false; this.lying.name = 'gear'; this.lying.visible = false; this.group.add(this.lying); this.theirs = new Theirs(this.group);
    s.onRebase.push((dx, dy) => this.lights.moved(dx, dy)); this.group.visible = false; s.scene.add(this.group);
  }
  /** Behind the loading picture. */ warm() { this.group.visible = true; this.ground.warm(); this.lying.visible = true; this.theirs.warm(); this.lights.warm(); this.arms.show('karak', P.set(0, -500, 0), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0)); }
  yard(...a: Parameters<YardShow['show']>) { this.ground.show(...a); }
  gear(l: readonly Gear[], g: Guns, arm: ArmId, aim: Aim | null) { this.list = l; this.g = g; this.arm = arm; this.aim = aim; }
  event(e: BrawlEvent | GunEvent) {
    if (e.t === 'shot') { const own = e.mine && this.seen && this.arm === e.arm, a = own ? this.arms.muzzle.clone() : this.s.p(e.x, e.y, e.z, new THREE.Vector3()); this.lights.flash(a, e.arm === 'haboob' ? .42 : e.arm === 'samoom' ? .22 : .26); for (const q of e.to) this.lights.line(a, this.s.p(q.x, q.y, q.z, new THREE.Vector3())); return; }
    if (e.t === 'spark') { if (e.what === 'stone') this.puff(e.x, e.y, e.z, 4, .35, .6); return; } if (e.t === 'burst') { this.puff(e.x, e.y, e.z, 9, .8, .5); return; }
    if (e.t === 'blow') this.puff(e.x, e.y, e.z, e.hard ? 9 : 5, .5, .62); 
  }
  private puff(x: number, y: number, z: number, n: number, v: number, a: number) { for (let i = 0; i < n; i++) { const q = this.d[this.next = (this.next + 1) % DUST], w = Math.random() * 6.28, s = v * (.4 + Math.random()); q.x = x + Math.cos(w) * .08; q.y = y + Math.sin(w) * .08; q.z = z + (Math.random() - .5) * .2; q.vx = Math.cos(w) * s; q.vy = Math.sin(w) * s; q.vz = .15 + Math.random() * .4; q.long = q.t = .35 + Math.random() * .4; q.v = a * (.5 + Math.random() * .5); } this.live = 1; }
  private down = new WeakSet<object>();
  frame(b: Brawl, dt: number) {
    this.group.visible = true; this.t += dt; const s = this.s, L = b.notes; for (const c of b.cases) if (c.state === 'out' && c.t > .42 && !this.down.has(c)) { this.down.add(c); this.puff(c.q.x, c.q.y, c.q.z + .15, 14, .9, .5); }
    for (let i = 0; i < BUNDLES; i++) { const n = L[i]; if (!n) { this.notes.setMatrixAt(i, NONE); this.shine.setMatrixAt(i, NONE); continue; } const k = Math.min(1, n.t / .45), up = Math.sin(k * Math.PI) * .45 * (1 - k * .3) + .03, big = n.n >= 1000 ? 1.7 : 1.35, far = Math.min(1, Math.max(0, (60 - n.t) / 3)); s.p(n.x, n.y, n.z + up, P); M.compose(P, Q.setFromEuler(E.set(0, n.id * 2.4 + (1 - k) * 7, (1 - k) * 2)), ONE.setScalar(big * far)); this.notes.setMatrixAt(i, M); s.p(n.x, n.y, n.z + .05, P); M.compose(P, Q.identity(), ONE.setScalar(k * far * (1 + .12 * Math.sin(this.t * 3 + n.id)))); this.shine.setMatrixAt(i, M); }
    this.theirs.frame(s, b);
    /* cases, the one that sticks, and bottles in the air */ let n = 0; for (const q of this.list) { if (n > 3) break; s.p(q.x, q.y, q.z + .02, P); M.compose(P, Q.setFromEuler(E.set(0, q.x, 0)), ONE.setScalar(1)); this.lying.setMatrixAt(n++, M); for (let i = 0; i < BUNDLES; i++) if (!L[i]) { s.p(q.x, q.y, q.z + .05, P); M.compose(P, Q.identity(), ONE.setScalar(1.7 + .2 * Math.sin(this.t * 3 + i))); this.shine.setMatrixAt(BUNDLES - 1 - (n - 1), M); break; } }
    const B = this.g?.bomb; if (B) { s.p(B.x, B.y, B.z - .03, P); M.compose(P, Q.setFromEuler(E.set(0, B.x * 3, 0)), ONE.setScalar(.36 + .05 * Math.max(0, Math.sin(this.t * 14)))); this.lying.setMatrixAt(n++, M); } for (const q of this.g?.bottles ?? []) if (n < 8) { s.p(q.x, q.y, q.z, P); M.compose(P, Q.setFromEuler(E.set(this.t * 11, 0, this.t * 7)), ONE.set(.3, .5, .3)); this.lying.setMatrixAt(n++, M); } this.lying.visible = n > 0; if (n) { this.lying.count = n; this.lying.instanceMatrix.needsUpdate = true; } this.lights.update(dt);
    this.notes.instanceMatrix.needsUpdate = this.shine.instanceMatrix.needsUpdate = true; if (!this.live) return; let any = 0;
    for (let i = 0; i < DUST; i++) { const q = this.d[i]; if (q.t <= 0) { this.pos[i * 3 + 1] = -1e4; continue; } any = 1; q.t -= dt; const f = Math.exp(-dt * 2.6); q.vx *= f; q.vy *= f; q.vz *= f; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; s.p(q.x, q.y, q.z, P); P.toArray(this.pos, i * 3); const a = Math.max(0, q.t / q.long); this.col[i * 4] = .74; this.col[i * 4 + 1] = .68; this.col[i * 4 + 2] = .58; this.col[i * 4 + 3] = a * q.v * .55; }
    this.live = any; this.dust.geometry.attributes.position.needsUpdate = this.dust.geometry.attributes.color.needsUpdate = true;
  }
  pose(f: FootFigure, b: Brawl, p: { x: number; y: number; z: number; h: number }, dt: number) { this.punches.pose(f, b, p, dt, (x, y, z, o) => { this.s.p(x, y, z, o); }, this.arm, this.aim, this.g); /* it lies in the hand as the fore-arm lies */ const o = f.bones, h = o.handR, e = o.foreR; this.seen = !!h && !!e && this.arm !== 'fists' && f.f.root.visible; if (!this.seen || !h || !e) { this.arms.show(null, P, P, P); return; } h.getWorldPosition(this.hand); e.getWorldPosition(P); this.dir.copy(this.hand).sub(P).normalize(); this.hand.addScaledVector(this.dir, .075); const k = this.punches.gun; if (this.arm === 'bat') { P.set(0, 1, 0); this.dir.lerp(P, .55).normalize(); } else if (this.arm === 'shamal' || this.arm === 'halwa') this.dir.set(Math.cos(p.h), 0, -Math.sin(p.h)); else if (this.aim && k > .02) { const c = Math.cos(this.aim.pitch); this.dir.lerp(P.set(Math.cos(this.aim.yaw) * c, Math.sin(this.aim.pitch), -Math.sin(this.aim.yaw) * c), k).normalize(); } else this.dir.applyAxisAngle(P.set(Math.sin(p.h), 0, Math.cos(p.h)), .35); this.arms.show(this.arm, this.hand, this.dir, Math.abs(this.dir.y) > .95 ? P.set(Math.cos(p.h), 0, -Math.sin(p.h)) : P.set(0, 1, 0)); }
  hide() { this.group.visible = false; this.g = null; this.list = []; }
}
