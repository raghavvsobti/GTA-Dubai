import * as THREE from 'three';
import { expect, test } from 'vitest';
import { Parcel, sent } from '../src/render/send';

/** A card that keeps what is sent to it. */
function card() {
  let bound: { d?: Uint8Array } | null = null, now = 0; const pics: THREE.Texture[] = [], gl = {
    FLOAT: 5126, UNSIGNED_INT: 5125, UNSIGNED_SHORT: 5123, SHORT: 5122, UNSIGNED_BYTE: 5121, BYTE: 5120, getParameter: () => null, bindVertexArray() {}, createBuffer: () => ({}), deleteBuffer(b: { d?: Uint8Array }) { b.d = undefined; },
    bindBuffer(_: number, b: { d?: Uint8Array } | null) { bound = b; }, bufferData(_: number, n: number) { bound!.d = new Uint8Array(n); },
    bufferSubData(_: number, at: number, s: Float32Array, from: number, n: number) { const w = s.BYTES_PER_ELEMENT; bound!.d!.set(new Uint8Array(s.buffer, s.byteOffset + from * w, n * w), at); now += n * w; },
  };
  return { r: { getContext: () => gl as unknown as WebGL2RenderingContext, initTexture: (t: THREE.Texture) => { pics.push(t); } }, pics, took: () => { const n = now; now = 0; return n; } };
}

test('a parcel arrives whole, in pieces that keep to the limit, pictures last', () => {
  const c = card(), p = new Parcel(c.r), pos = Float32Array.from({ length: 30000 }, (_, i) => i * .5), idx = Uint16Array.from({ length: 9001 }, (_, i) => i), big = new THREE.Texture(), small = new THREE.Texture();
  const a = p.attribute(pos, 3) as unknown as THREE.GLBufferAttribute, b = p.attribute(idx, 1, { index: true }) as unknown as THREE.GLBufferAttribute, e = p.attribute(new Float32Array(0), 3); p.texture(big, 90000); p.texture(small, 100);
  expect(a.count).toBe(10000); expect(e.count).toBe(0); expect(p.left).toBe(pos.byteLength + idx.byteLength + 90100); let steps = 0;
  while (!p.done) { const n = p.send(50001), sentNow = c.took(); expect(sentNow).toBeLessThanOrEqual(50001); if (!c.pics.length) { expect(n).toBe(sentNow); expect(n).toBeGreaterThan(0); } expect(++steps).toBeLessThan(20); }
  const back = (q: THREE.GLBufferAttribute) => (q.buffer as unknown as { d: Uint8Array }).d; expect(back(a)).toEqual(new Uint8Array(pos.buffer)); expect(back(b)).toEqual(new Uint8Array(idx.buffer)); expect(c.pics).toEqual([big, small]); expect(p.left).toBe(0);
  p.dispose(); expect(back(a)).toBeUndefined();
});

test('of a list written from its start only the used entries are sent', () => {
  const a = new THREE.InstancedBufferAttribute(new Float32Array(160), 16); sent(a, 3); expect(a.updateRanges).toEqual([{ start: 0, count: 48 }]); expect(a.version).toBe(1);
  sent(a, 99); expect(a.updateRanges).toEqual([{ start: 0, count: 160 }]); sent(a, 0); expect(a.version).toBe(2);
});
