import type { BufferAttribute, BufferGeometry } from 'three';

/** Once the graphics card has a buffer of a city tile, the page keeps no second copy. Only for geometry nobody reads or changes later:
 *  bounds must be set before, and after a dispose() it cannot be drawn again. A lost graphics context loads the page anew (Game.contextLost). */
export function cardOnly<T extends BufferGeometry>(g: T): T {
  const free = (a: BufferAttribute) => { a.onUpload(() => { a.array = new (a.array.constructor as new (n: number) => typeof a.array)(0); }); };
  for (const a of Object.values(g.attributes)) free(a as BufferAttribute); if (g.index) free(g.index); return g;
}
