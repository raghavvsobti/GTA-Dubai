import * as THREE from 'three';
import { BANDS, backTrack } from '../core/sensors';
import type { Vehicle } from '../core/vehicle';
import type { CarRig } from './rig';
import type { Scene3 } from './scene';

/** Only the rear camera sees the guide lines. */
const LINES = 5, W = 384, H = 216;
/** Pictures in a second. The low tier has no rear camera, there the view itself turns back. */
const RATE = { low: 0, medium: 12, high: 24, ultra: 30 } as const;
const V = new THREE.Vector3();

/** The picture behind the car in reverse gear: one small target for the screen in the car and for the panel. */
export class RearCam {
  private rt: THREE.WebGLRenderTarget | null = null; private cam = new THREE.PerspectiveCamera(72, W / H, .08, 120); private wait = 0; private shown = false; /** the target holds a picture of this moment */ ready = false;
  private lines: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; private plate: THREE.Mesh | null = null; private plateOf: unknown = null; private paper = new THREE.MeshBasicMaterial();
  private flat = new THREE.Scene(); private eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); private quad: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  constructor(private s: Scene3) {
    this.cam.layers.enable(LINES); const m = new THREE.MeshBasicMaterial({ vertexColors: true, depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide, forceSinglePass: true /* flat strips: a second pass only asks for a second program */, fog: false, toneMapped: false });
    this.lines = new THREE.Mesh(new THREE.BufferGeometry(), m); for (const k of ['position', 'color']) this.lines.geometry.setAttribute(k, new THREE.Float32BufferAttribute(9, 3)); /* the program depends on which of them are there, see prepare() */ this.lines.layers.set(LINES); this.lines.frustumCulled = false; this.lines.renderOrder = 999; this.lines.visible = false; s.scene.add(this.lines); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ depthTest: false, depthWrite: false })); this.flat.add(this.quad);
  }
  /** false = this device is too weak for a second picture */
  get can() { return RATE[this.s.tier.name] > 0; }
  /** The picture and its two materials, once. */
  private target() { if (this.rt) return; this.rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: this.s.tier.name === 'medium' ? 0 : 2 }); const t = this.rt.texture; t.wrapS = THREE.RepeatWrapping; t.repeat.x = -1; t.offset.x = 1; this.quad.material.map = this.paper.map = t; this.quad.material.needsUpdate = this.paper.needsUpdate = true; }
  /** Before the drive: the programs of the guide lines and of the picture, or the first reverse gear waits for them. */
  prepare() {
    if (!this.can) return; this.target(); const r = this.s.renderer, old = r.getRenderTarget(); r.setRenderTarget(this.rt); r.compile(this.lines, this.cam, this.s.scene); r.setRenderTarget(null); r.compile(this.flat, this.eye); r.setRenderTarget(old);
  }
  update(rig: CarRig, c: Vehicle, on: boolean, cockpit: boolean, night: boolean, dt: number) {
    on &&= this.can && !!rig.model && !rig.model.bike; if (!on) { this.off(); return; } const r = this.s.renderer, m = rig.model!;
    this.target();
    // The camera of a real car sees more than an eye at night. Its picture is lifted, no lamp is added.
    this.quad.material.color.setScalar(night ? 3 : 1); this.paper.color.setScalar(night ? 3 : 1); this.screen(rig, cockpit); this.shown = true; if ((this.wait -= dt) > 0 && this.ready) return; this.wait = 1 / RATE[this.s.tier.name];
    const h = rig.holder, k = h.rotation.y, up = Math.min(1.05, m.dims.height * .58), back = m.dims.length / 2 - .05; h.updateMatrixWorld(true); this.cam.position.set(-back, up, 0).applyMatrix4(h.matrixWorld); this.cam.up.set(0, 1, 0); V.set(-back - 2.2, up - 1.32, 0).applyMatrix4(h.matrixWorld); this.cam.lookAt(V); void k; this.draw(c, h);
    const old = r.getRenderTarget(), sh = r.shadowMap.autoUpdate, clear = r.autoClear; r.shadowMap.autoUpdate = false; r.autoClear = true; h.visible = false; this.lines.visible = true; r.setRenderTarget(this.rt); r.clear(); r.render(this.s.scene, this.cam); r.setRenderTarget(old); r.shadowMap.autoUpdate = sh; r.autoClear = clear; h.visible = true; this.lines.visible = false; this.ready = true;
  }
  /** Two lines along the way of the bumper, a mark at each colour. */
  private draw(c: Vehicle, holder: THREE.Object3D) {
    const p: number[] = [], col: number[] = [], ix: number[] = [], w = c.spec.width / 2 + .08, C = new THREE.Color(), at = (s: number, side: number) => { const [x, y] = backTrack(c.steer, c.spec, s, side); return V.set(x, .03, -y).applyMatrix4(holder.matrixWorld).clone(); };
    const strip = (a: THREE.Vector3[], b: THREE.Vector3[], hex: string) => { C.set(hex); for (let i = 0; i < a.length; i++) { const n = p.length / 3; p.push(a[i].x, a[i].y, a[i].z, b[i].x, b[i].y, b[i].z); col.push(C.r, C.g, C.b, C.r, C.g, C.b); if (i) ix.push(n - 2, n - 1, n, n - 1, n + 1, n); } };
    let from = .12; for (const { to, colour } of BANDS) { for (const e of [-1, 1]) { const a: THREE.Vector3[] = [], b: THREE.Vector3[] = []; for (let i = 0; i <= 8; i++) { const s = from + (to - from) * i / 8, t = .035 + s * .012; a.push(at(s, e * (w + t))); b.push(at(s, e * (w - t))); } strip(a, b, colour); strip([at(to - .04 - to * .01, e * w), at(to - .04 - to * .01, e * w * .72)], [at(to + .04 + to * .01, e * w), at(to + .04 + to * .01, e * w * .72)], colour); } from = to + .03; }
    const g = this.lines.geometry; g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix);
  }
  /** The centre screen of the car: a sheet right in front of its glass, cut from the mesh of the screens. */
  private screen(rig: CarRig, on: boolean) {
    const mesh = rig.model!.root.getObjectByName('screens') as THREE.Mesh | undefined; if (this.plateOf !== mesh) { this.plate?.removeFromParent(); this.plate?.geometry.dispose(); this.plate = null; this.plateOf = mesh; const g = mesh && centreScreen(mesh.geometry); if (mesh && g) { this.plate = new THREE.Mesh(g, this.paper); mesh.add(this.plate); } } if (this.plate) this.plate.visible = on && this.ready;
  }
  /** Draws the picture over the finished frame. The place comes from the interface, in CSS pixels from the top left. */
  overlay(box: { x: number; y: number; w: number; h: number } | null) {
    if (!box || !this.shown || !this.ready || box.w < 20) return; const r = this.s.renderer, H = r.domElement.clientHeight, clear = r.autoClear; r.setRenderTarget(null); r.autoClear = false; r.setViewport(box.x, H - box.y - box.h, box.w, box.h); r.setScissor(box.x, H - box.y - box.h, box.w, box.h); r.setScissorTest(true); r.render(this.flat, this.eye); r.setScissorTest(false); r.setViewport(0, 0, r.domElement.clientWidth, H); r.autoClear = clear;
  }
  private off() { if (!this.shown) return; this.shown = this.ready = false; this.wait = 0; if (this.plate) this.plate.visible = false; }
  dispose() { this.off(); this.rt?.dispose(); this.rt = null; }
}

/** The part of the screens that shows the right half of their picture, with a picture of its own. */
export function centreScreen(g: THREE.BufferGeometry): THREE.BufferGeometry | null {
  const p = g.getAttribute('position'), u = g.getAttribute('uv'), i = g.getIndex(); if (!p || !u) return null; const n = i ? i.count : p.count, at = (k: number) => i ? i.getX(k) : k, P: number[] = [], U: number[] = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let k = 0; k + 2 < n; k += 3) { const t = [at(k), at(k + 1), at(k + 2)]; if (Math.max(...t.map(q => u.getX(q))) < .75) continue; a.fromBufferAttribute(p, t[0]); b.fromBufferAttribute(p, t[1]); c.fromBufferAttribute(p, t[2]); const o = b.clone().sub(a).cross(c.clone().sub(a)).normalize().multiplyScalar(.0025); for (const [q, v] of [[t[0], a], [t[1], b], [t[2], c]] as const) { P.push(v.x + o.x, v.y + o.y, v.z + o.z); U.push(u.getX(q) * 2 - 1, u.getY(q)); } }
  if (!P.length) return null; const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); return o;
}
