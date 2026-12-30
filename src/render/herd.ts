import * as THREE from 'three';
import { numbers } from './cardOnly';

const F = new THREE.Frustum(), VP = new THREE.Matrix4(), S = new THREE.Sphere();
/** The parts of three's BatchedMesh that its types leave out. */
interface Inside { _instanceInfo: { visible: boolean; active: boolean; geometryIndex: number }[]; _geometryInfo: { start: number; count: number }[]; _multiDrawStarts: Int32Array; _multiDrawCounts: Int32Array; _multiDrawCount: number; _multiDrawBytesPerElement: number; _visibilityChanged: boolean; _matricesTexture: THREE.DataTexture; _colorsTexture: THREE.DataTexture | null; _indirectTexture: THREE.DataTexture; _initColorsTexture(): void }
type Sent = { state: { bindTexture(kind: number, t: WebGLTexture): void; pixelStorei(name: number, value: number | boolean): void }; properties: { get(o: object): { __webglTexture?: WebGLTexture } } };

/** A picture that holds numbers. Only the rows that somebody wrote go to the graphics card, each run of them in one piece: one parked car far down the list does not take all the others along. */
export class Rows {
  private new: Uint8Array; private n = 0; /** all of it is on its way */ private whole = true; private n4: number;
  /** each = numbers in one texel: four floats, or one whole number */
  constructor(readonly t: THREE.DataTexture, each: 1 | 4 = 4) { this.new = new Uint8Array(t.image.height); this.n4 = t.image.width * each; t.onUpdate = () => { this.whole = false; }; }
  /** Row y is new. */
  mark(y: number) { if (!this.new[y]) { this.new[y] = 1; this.n++; } }
  /** Right before a draw call that reads the picture. */
  flush(r: THREE.WebGLRenderer) {
    const t = this.t, w = this.n4, l = this.new; if (!(r as unknown as Sent).properties.get(t).__webglTexture) this.whole = true; if (!this.n) return;
    if (this.whole || this.n * 4 > l.length * 3) { this.whole = true; t.needsUpdate = true; } else {
      // three.js sends single rows and only of pictures with four channels, so the runs of rows go up here
      const I = r as unknown as Sent, gl = r.getContext() as WebGL2RenderingContext, one = w === t.image.width; I.state.bindTexture(gl.TEXTURE_2D, I.properties.get(t).__webglTexture!); I.state.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); I.state.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); I.state.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      for (let y = 0; y < l.length; y++) { if (!l[y]) continue; const a = y; while (l[y + 1]) y++; gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, a, t.image.width, y + 1 - a, one ? gl.RED_INTEGER : gl.RGBA, one ? gl.UNSIGNED_INT : gl.FLOAT, t.image.data as unknown as Uint32Array, a * w); }
    }
    l.fill(0); this.n = 0;
  }
}

/**
 * A BatchedMesh for a few thousand things that stand most of the time. It draws the same things in the same order, but keeps the sphere round each of them, so a pass
 * (the picture, each shadow, the reflection) asks for the slots in use only and works out no matrix, and what is written goes up row by row.
 */
export class Herd extends THREE.BatchedMesh {
  private in = this as unknown as Inside; private on: Uint8Array; private shape: Int32Array; private ball: Float64Array; private size: Float64Array; private top = 0; private at: Rows; private tone: Rows; private list: Rows; /** pictures of numbers that belong to it */ readonly with: Rows[] = [];
  constructor(geos: THREE.BufferGeometry[], mat: THREE.Material, readonly cap: number) {
    let v = 0, i = 0; for (const g of geos) { v += g.attributes.position.count; i += g.index!.count; } super(cap, v, i, mat); for (const g of geos) this.addGeometry(g); for (let k = 0; k < cap; k++) this.addInstance(0);
    this.on = new Uint8Array(cap); this.shape = new Int32Array(cap); this.ball = new Float64Array(cap * 4); this.size = new Float64Array(geos.length * 4); geos.forEach((_, k) => { this.getBoundingSphereAt(k, S); S.center.toArray(this.size, k * 4); this.size[k * 4 + 3] = S.radius; });
    for (const q of this.in._instanceInfo) q.visible = false; this.in._initColorsTexture(); this.at = new Rows(this.in._matricesTexture); this.list = new Rows(this.in._indirectTexture, 1); this.list.mark(0); this.tone = new Rows(this.in._colorsTexture!); new THREE.Vector4(1, 1, 1, 0).toArray(this.in._colorsTexture!.image.data as Float32Array, 0); this.at.mark(0); this.tone.mark(0); this.sortObjects = false; this.frustumCulled = false; this.receiveShadow = true;
  }
  /** One shape on its own again. */
  one(k: number, gl?: WebGL2RenderingContext) {
    const G = this.in._geometryInfo[k] as unknown as { start: number; count: number; vertexStart: number; vertexCount: number }, g = new THREE.BufferGeometry(), v = G.vertexStart, l = numbers(this.geometry.index!, G.start, G.count, gl);
    for (const [n, a] of Object.entries(this.geometry.attributes)) { const q = a as THREE.BufferAttribute; g.setAttribute(n, new THREE.BufferAttribute(numbers(q, v * q.itemSize, G.vertexCount * q.itemSize, gl), q.itemSize, q.normalized)); } for (let i = 0; i < l.length; i++) l[i] -= v; g.setIndex(new THREE.BufferAttribute(l, 1)); return g;
  }
  /** Sphere of slot i, in the space of the batch. */
  private bound(i: number) {
    const e = this.in._matricesTexture.image.data as Float32Array, o = i * 16, s = this.size, g = this.shape[i] * 4, x = s[g], y = s[g + 1], z = s[g + 2], b = this.ball, k = i * 4;
    b[k] = e[o] * x + e[o + 4] * y + e[o + 8] * z + e[o + 12]; b[k + 1] = e[o + 1] * x + e[o + 5] * y + e[o + 9] * z + e[o + 13]; b[k + 2] = e[o + 2] * x + e[o + 6] * y + e[o + 10] * z + e[o + 14];
    b[k + 3] = s[g + 3] * Math.sqrt(Math.max(e[o] * e[o] + e[o + 1] * e[o + 1] + e[o + 2] * e[o + 2], e[o + 4] * e[o + 4] + e[o + 5] * e[o + 5] + e[o + 6] * e[o + 6], e[o + 8] * e[o + 8] + e[o + 9] * e[o + 9] + e[o + 10] * e[o + 10]));
  }
  /** One thing: its shape, place and colour, and it is seen. */
  put(i: number, shape: number, m: THREE.Matrix4, c: THREE.Vector4 | null) {
    const t = this.in._matricesTexture; m.toArray(t.image.data as Float32Array, i * 16); this.at.mark(Math.floor(i * 4 / t.image.width)); if (c) { const q = this.in._colorsTexture!; c.toArray(q.image.data as Float32Array, i * 4); this.tone.mark(Math.floor(i / q.image.width)); }
    this.shape[i] = shape; this.in._instanceInfo[i].geometryIndex = shape; if (!this.on[i]) this.show(i, true); this.bound(i);
  }
  show(i: number, on: boolean) { if (!!this.on[i] === on) return; this.on[i] = on ? 1 : 0; this.in._instanceInfo[i].visible = on; if (on) { if (i >= this.top) this.top = i + 1; } else while (this.top > 0 && !this.on[this.top - 1]) this.top--; }
  /** From slot a to before slot b there is nothing. */
  empty(a: number, b: number) { for (let i = a; i < b; i++) this.show(i, false); }
  override setMatrixAt(i: number, m: THREE.Matrix4) { const t = this.in._matricesTexture; m.toArray(t.image.data as Float32Array, i * 16); this.at.mark(Math.floor(i * 4 / t.image.width)); this.bound(i); return this; }

  private collect(camera: THREE.Camera, geometry: THREE.BufferGeometry) {
    const I = this.in, W = I._indirectTexture.image.width, w = geometry.index!.array.BYTES_PER_ELEMENT, G = I._geometryInfo, starts = I._multiDrawStarts, counts = I._multiDrawCounts, ids = I._indirectTexture.image.data as Uint32Array, b = this.ball, on = this.on, shape = this.shape; let n = 0;
    F.setFromProjectionMatrix(VP.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(this.matrixWorld), camera.coordinateSystem, (camera as { reversedDepth?: boolean }).reversedDepth);
    const p = F.planes; for (let i = 0; i < 6; i++) { const q = p[i]; P[i * 4] = q.normal.x; P[i * 4 + 1] = q.normal.y; P[i * 4 + 2] = q.normal.z; P[i * 4 + 3] = q.constant; }
    next: for (let i = 0, k = 0; i < this.top; i++, k += 4) {
      if (!on[i]) continue; const x = b[k], y = b[k + 1], z = b[k + 2], r = -b[k + 3]; for (let j = 0; j < 24; j += 4) if (P[j] * x + P[j + 1] * y + P[j + 2] * z + P[j + 3] < r) continue next;
      const g = G[shape[i]]; starts[n] = g.start * w; counts[n] = g.count; if (ids[n] !== i) { ids[n] = i; this.list.mark(n / W | 0); } n++;
    }
    I._multiDrawCount = n; I._multiDrawBytesPerElement = w; I._visibilityChanged = false;
  }
  private ready(r: THREE.WebGLRenderer, camera: THREE.Camera, geometry: THREE.BufferGeometry) { this.at.flush(r); this.tone.flush(r); for (const q of this.with) q.flush(r); this.collect(camera, geometry); this.list.flush(r); }
  override onBeforeRender(r: THREE.WebGLRenderer, _s: THREE.Scene, camera: THREE.Camera, geometry: THREE.BufferGeometry) { this.ready(r, camera, geometry); }
  override onBeforeShadow(r: THREE.WebGLRenderer, _o: THREE.Object3D, _c: THREE.Camera, camera: THREE.Camera, geometry: THREE.BufferGeometry) { this.ready(r, camera, geometry); }
}
const P = new Float64Array(24);
