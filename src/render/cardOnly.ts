import type { BufferAttribute, BufferGeometry } from 'three';

const ON_CARD = new WeakMap<BufferAttribute, WebGLBuffer>();

/** Once the graphics card has a buffer of a city tile, the page keeps no second copy. Only for geometry nobody reads or changes later:
 *  bounds must be set before, and after a dispose() it cannot be drawn again. A lost graphics context loads the page anew (Game.contextLost).
 *  With gl the buffer on the card stays known, and `numbers` can fetch a part of it back. */
export function cardOnly<T extends BufferGeometry>(g: T, gl?: WebGL2RenderingContext): T {
  const free = (a: BufferAttribute) => { a.onUpload(() => { /* three.js calls this while the new buffer is still bound */ if (gl) ON_CARD.set(a, gl.getParameter(a === g.index ? gl.ELEMENT_ARRAY_BUFFER_BINDING : gl.ARRAY_BUFFER_BINDING)); a.array = new (a.array.constructor as new (n: number) => typeof a.array)(0); }); };
  for (const a of Object.values(g.attributes)) free(a as BufferAttribute); if (g.index) free(g.index); return g;
}
/** Numbers from place `at` on, `n` of them, from the page or back from the card. That waits for the card: for one car at a time, never in every picture. */
export function numbers(a: BufferAttribute, at: number, n: number, gl?: WebGL2RenderingContext) {
  const q = a.array; if (q.length) return q.slice(at, at + n); const out = new (q.constructor as new (n: number) => typeof q)(n), b = ON_CARD.get(a); if (!b || !gl) throw new Error('the numbers of this shape are gone');
  gl.bindBuffer(gl.COPY_READ_BUFFER, b); gl.getBufferSubData(gl.COPY_READ_BUFFER, at * q.BYTES_PER_ELEMENT, out); gl.bindBuffer(gl.COPY_READ_BUFFER, null); return out;
}
