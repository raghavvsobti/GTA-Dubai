import * as THREE from 'three';

const F = new THREE.Frustum(), VP = new THREE.Matrix4(), S = new THREE.Sphere();
/** The parts of three's BatchedMesh that its types leave out. */
interface Inside { _instanceInfo: { visible: boolean; active: boolean; geometryIndex: number }[]; _geometryInfo: { start: number; count: number }[]; _multiDrawStarts: Int32Array; _multiDrawCounts: Int32Array; _multiDrawCount: number; _multiDrawBytesPerElement: number; _visibilityChanged: boolean; _matricesTexture: THREE.DataTexture; _colorsTexture: THREE.DataTexture | null; _indirectTexture: THREE.DataTexture; _initColorsTexture(): void }
type Sent = { properties: { get(o: object): { __webglTexture?: WebGLTexture } } };

/** A picture that holds numbers, four floats a texel. Only the rows that somebody wrote go to the graphics card. */
export class Rows {
  private lo = Infinity; private hi = -1; /** all of it is on its way */ private whole = true;
  constructor(readonly t: THREE.DataTexture) { t.onUpdate = () => { this.whole = false; }; }
  /** Row y is new. */
  mark(y: number) { if (y < this.lo) this.lo = y; if (y > this.hi) this.hi = y; }
  /** Right before a draw call that reads the picture. */
  flush(r: THREE.WebGLRenderer) {
    const t = this.t, n = t.image.height, w = t.image.width * 4; if (!(r as unknown as Sent).properties.get(t).__webglTexture) { this.whole = true; t.clearUpdateRanges(); } if (this.hi < 0) return;
    if (this.whole || (this.hi - this.lo + 1) * 2 > n) { this.whole = true; t.clearUpdateRanges(); } else for (let y = this.lo; y <= this.hi; y++) t.addUpdateRange(y * w, w);
    this.lo = Infinity; this.hi = -1; t.needsUpdate = true;
  }
}

/**
 * A BatchedMesh for a few thousand things that stand most of the time. It draws the same things in the same order, but keeps the sphere round each of them, so a pass
 * (the picture, each shadow, the reflection) asks for the slots in use only and works out no matrix, and what is written goes up row by row.
 */
export class Herd extends THREE.BatchedMesh {
  private in = this as unknown as Inside; private on: Uint8Array; private shape: Int32Array; private ball: Float64Array; private size: Float64Array; private top = 0; private at: Rows; private tone: Rows; /** pictures of numbers that belong to it */ readonly with: Rows[] = [];
  constructor(geos: THREE.BufferGeometry[], mat: THREE.Material, readonly cap: number) {
    let v = 0, i = 0; for (const g of geos) { v += g.attributes.position.count; i += g.index!.count; } super(cap, v, i, mat); for (const g of geos) this.addGeometry(g); for (let k = 0; k < cap; k++) this.addInstance(0);
    this.on = new Uint8Array(cap); this.shape = new Int32Array(cap); this.ball = new Float64Array(cap * 4); this.size = new Float64Array(geos.length * 4); geos.forEach((_, k) => { this.getBoundingSphereAt(k, S); S.center.toArray(this.size, k * 4); this.size[k * 4 + 3] = S.radius; });
    for (const q of this.in._instanceInfo) q.visible = false; this.in._initColorsTexture(); this.at = new Rows(this.in._matricesTexture); this.tone = new Rows(this.in._colorsTexture!); new THREE.Vector4(1, 1, 1, 0).toArray(this.in._colorsTexture!.image.data as Float32Array, 0); this.at.mark(0); this.tone.mark(0); this.sortObjects = false; this.frustumCulled = false; this.receiveShadow = true;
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
    const I = this.in, w = geometry.index!.array.BYTES_PER_ELEMENT, G = I._geometryInfo, starts = I._multiDrawStarts, counts = I._multiDrawCounts, ids = I._indirectTexture.image.data as Uint32Array, b = this.ball, on = this.on, shape = this.shape; let n = 0;
    F.setFromProjectionMatrix(VP.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(this.matrixWorld), camera.coordinateSystem, (camera as { reversedDepth?: boolean }).reversedDepth);
    const p = F.planes; for (let i = 0; i < 6; i++) { const q = p[i]; P[i * 4] = q.normal.x; P[i * 4 + 1] = q.normal.y; P[i * 4 + 2] = q.normal.z; P[i * 4 + 3] = q.constant; }
    next: for (let i = 0, k = 0; i < this.top; i++, k += 4) {
      if (!on[i]) continue; const x = b[k], y = b[k + 1], z = b[k + 2], r = -b[k + 3]; for (let j = 0; j < 24; j += 4) if (P[j] * x + P[j + 1] * y + P[j + 2] * z + P[j + 3] < r) continue next;
      const g = G[shape[i]]; starts[n] = g.start * w; counts[n] = g.count; if (ids[n] !== i) { ids[n] = i; this.moved = true; } n++;
    }
    if (this.moved) { I._indirectTexture.needsUpdate = true; this.moved = false; } I._multiDrawCount = n; I._multiDrawBytesPerElement = w; I._visibilityChanged = false;
  }
  private moved = true;
  private ready(r: THREE.WebGLRenderer, camera: THREE.Camera, geometry: THREE.BufferGeometry) { this.at.flush(r); this.tone.flush(r); for (const q of this.with) q.flush(r); this.collect(camera, geometry); }
  override onBeforeRender(r: THREE.WebGLRenderer, _s: THREE.Scene, camera: THREE.Camera, geometry: THREE.BufferGeometry) { this.ready(r, camera, geometry); }
  override onBeforeShadow(r: THREE.WebGLRenderer, _o: THREE.Object3D, _c: THREE.Camera, camera: THREE.Camera, geometry: THREE.BufferGeometry) { this.ready(r, camera, geometry); }
}
const P = new Float64Array(24);
