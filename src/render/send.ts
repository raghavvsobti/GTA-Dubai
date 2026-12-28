import * as THREE from 'three';

/** Bytes that go to the graphics card in one picture. A tile of the city has 10 to 25 MB: in one go it holds up the picture in which it comes. */
export const A_PICTURE = 4e6;
type Data = Float32Array | Uint32Array | Uint16Array | Int16Array | Uint8Array | Int8Array;
interface Job { buffer: WebGLBuffer; data: Data | null; at: number }
interface Inside { state: { bindTexture(kind: number, t: WebGLTexture): void; pixelStorei(name: number, value: number | boolean): void }; properties: { get(t: object): { __webglTexture?: WebGLTexture } } }
interface Renderer { getContext(): WebGLRenderingContext | WebGL2RenderingContext; initTexture(t: THREE.Texture): void }

/**
 * The buffers and pictures of one tile on their way to the graphics card, a piece in every picture. three.js sends a whole geometry when it is first drawn, so
 * the buffers are made here and handed to it ready. When all of them have arrived the page keeps no copy, as with cardOnly.ts.
 * Bounds have to be set by hand: the numbers cannot be read back.
 */
export class Parcel {
  private gl: WebGL2RenderingContext; private jobs: Job[] = []; private all: WebGLBuffer[] = []; private pics: { t: THREE.Texture; bytes: number }[] = []; /** bytes still to send */ left = 0;
  constructor(private r: Renderer) { this.gl = r.getContext() as WebGL2RenderingContext; }
  /** The same as new BufferAttribute(data, size), or for each = true as new InstancedBufferAttribute. index = the list of corners of the triangles. */
  attribute(data: Data, size: number, o: { index?: boolean; each?: boolean; norm?: boolean } = {}): THREE.BufferAttribute {
    const gl = this.gl, buffer = gl.createBuffer()!, type = data instanceof Float32Array ? gl.FLOAT : data instanceof Uint32Array ? gl.UNSIGNED_INT : data instanceof Uint16Array ? gl.UNSIGNED_SHORT : data instanceof Int16Array ? gl.SHORT : data instanceof Uint8Array ? gl.UNSIGNED_BYTE : gl.BYTE;
    if (o.index) { /* the first use decides what a buffer is for. The list of a vertex array must stay as three.js left it */ const was = gl.getParameter(gl.VERTEX_ARRAY_BINDING); gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffer); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null); gl.bindVertexArray(was); }
    gl.bindBuffer(gl.COPY_WRITE_BUFFER, buffer); gl.bufferData(gl.COPY_WRITE_BUFFER, data.byteLength, gl.STATIC_DRAW); gl.bindBuffer(gl.COPY_WRITE_BUFFER, null);
    const a = new THREE.GLBufferAttribute(buffer, type, size, data.BYTES_PER_ELEMENT as 1 | 2 | 4, data.length / size, o.norm) as THREE.GLBufferAttribute & { isInstancedBufferAttribute?: boolean; meshPerAttribute?: number }; if (o.each) { a.isInstancedBufferAttribute = true; a.meshPerAttribute = 1; }
    this.all.push(buffer); this.jobs.push({ buffer, data, at: 0 }); this.left += data.byteLength; return a as unknown as THREE.BufferAttribute;
  }
  /** A picture goes in one piece. bytes: its size with the small copies left out. */
  texture(t: THREE.Texture, bytes: number) { this.pics.push({ t, bytes }); this.left += bytes; return t; }
  /** Sends up to so many bytes and says how many went. A picture that is larger than what is left goes alone. */
  send(most: number): number {
    const gl = this.gl; let n = 0;
    while (this.jobs.length && n < most) {
      const j = this.jobs[0], d = j.data!, w = d.BYTES_PER_ELEMENT; if (n && most - n < w) break; const k = Math.min(d.length - j.at, Math.max(1, Math.floor((most - n) / w))); gl.bindBuffer(gl.COPY_WRITE_BUFFER, j.buffer); if (k > 0) gl.bufferSubData(gl.COPY_WRITE_BUFFER, j.at * w, d, j.at, k);
      j.at += k; n += k * w; if (j.at >= d.length) { j.data = null; this.jobs.shift(); }
    }
    if (n) gl.bindBuffer(gl.COPY_WRITE_BUFFER, null);
    while (!this.jobs.length && this.pics.length && (!n || n + this.pics[0].bytes <= most)) { const p = this.pics.shift()!; this.r.initTexture(p.t); n += p.bytes; }
    this.left -= n; return n;
  }
  get done() { return !this.jobs.length && !this.pics.length; }
  /** three.js deletes the buffers of what it has drawn. A second delete does nothing. */
  dispose() { for (const b of this.all) this.gl.deleteBuffer(b); this.all = []; this.jobs = []; this.pics = []; this.left = 0; }
}

/** A grey picture that goes up in strips, a few rows in every picture. The small copies are made when all rows are there, and only then it may be used. */
export class Strips {
  private y = 0; private made = false;
  constructor(readonly t: THREE.DataTexture, private r: Renderer) { /* the first use makes room for it, without its rows */ t.source.dataReady = false; }
  /** Sends up to so many bytes and says how many went. */
  send(most: number): number {
    const { width: w, height: h, data } = this.t.image, gl = this.r.getContext() as WebGL2RenderingContext, I = this.r as unknown as Inside; if (!this.made) { this.made = true; this.r.initTexture(this.t); }
    const n = Math.min(h - this.y, Math.max(1, Math.floor(most / w))), card = I.properties.get(this.t).__webglTexture; if (n <= 0 || !card) return 0; I.state.bindTexture(gl.TEXTURE_2D, card);
    I.state.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); I.state.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); I.state.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, this.y, w, n, gl.RED, gl.UNSIGNED_BYTE, data as Uint8Array, this.y * w); this.y += n; if (this.done) gl.generateMipmap(gl.TEXTURE_2D); return n * w;
  }
  get done() { return this.y >= this.t.image.height; }
}

/** A picture in blocks (or plain colours), one layer or many, that goes up in strips of block rows with all its small copies. It may be used when all is there.
 *  Null for a kind of picture that has to go in one piece: PVRTC, floats, or a picture that is not cut into copies. */
export class Blocks {
  private level = 0; private layer = 0; private row = 0; private started = false; private kind: number;
  private constructor(readonly t: THREE.CompressedTexture, private r: Renderer & { extensions: unknown }, private side: 1 | 4) { this.kind = (new THREE.WebGLUtils(r.getContext() as WebGL2RenderingContext, r.extensions as never) as unknown as { convert(f: number, c: string): number }).convert(t.format, t.colorSpace); }
  static of(t: THREE.Texture, r: Renderer & { extensions: unknown }): Blocks | null {
    const c = t as THREE.CompressedTexture, f = c.format as number, plain = f === THREE.RGBAFormat && c.type === THREE.UnsignedByteType, four = [33776, 33777, 33778, 33779, 36196, 37492, 37496, 37808, 36492].includes(f);
    return c.isCompressedTexture && c.mipmaps?.length && (plain || four) ? new Blocks(c, r, plain ? 1 : 4) : null;
  }
  /** Sends up to so many bytes, at least one row, and says how many went. */
  send(most: number): number {
    const gl = this.r.getContext() as WebGL2RenderingContext, I = this.r as unknown as Inside, t = this.t, many = !!(t as THREE.CompressedArrayTexture).isCompressedArrayTexture, layers = many ? (t.image as unknown as { depth: number }).depth : 1, target = many ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D; if (!this.started) { this.started = true; /* the first use makes room for it, without its rows */ t.source.dataReady = false; this.r.initTexture(t); }
    const card = I.properties.get(t).__webglTexture; if (!card) { this.level = t.mipmaps!.length; return 0; } I.state.bindTexture(target, card); I.state.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); I.state.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); I.state.pixelStorei(gl.UNPACK_ALIGNMENT, 4); let sum = 0;
    while (!this.done && sum < most) {
      const m = t.mipmaps![this.level] as { data: Uint8Array; width: number; height: number }, rows = Math.max(1, Math.ceil(m.height / this.side)), one = m.data.byteLength / layers, bytes = one / rows; if (sum && sum + bytes > most) break;
      const n = Math.min(rows - this.row, Math.max(1, Math.floor((most - sum) / bytes))), y = this.row * this.side, h = Math.min(m.height - y, n * this.side), d = new Uint8Array(m.data.buffer, m.data.byteOffset + this.layer * one + this.row * bytes, n * bytes);
      if (this.side === 4) { if (many) gl.compressedTexSubImage3D(target, this.level, 0, y, this.layer, m.width, h, 1, this.kind, d); else gl.compressedTexSubImage2D(target, this.level, 0, y, m.width, h, this.kind, d); }
      else if (many) gl.texSubImage3D(target, this.level, 0, y, this.layer, m.width, h, 1, gl.RGBA, gl.UNSIGNED_BYTE, d); else gl.texSubImage2D(target, this.level, 0, y, m.width, h, gl.RGBA, gl.UNSIGNED_BYTE, d);
      sum += n * bytes; this.row += n; if (this.row >= rows) { this.row = 0; if (++this.layer >= layers) { this.layer = 0; this.level++; } }
    }
    return sum;
  }
  get done() { return this.level >= this.t.mipmaps!.length; }
}

/** For a list that is written anew from the start: only its first n entries go to the graphics card. */
export function sent(a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, n: number) { const b = a as THREE.BufferAttribute; b.clearUpdateRanges(); if (n <= 0) return; b.addUpdateRange(0, Math.min(n * b.itemSize, b.array.length)); b.needsUpdate = true; }
