type View = Float32Array | Float64Array | Uint32Array | Int32Array | Uint16Array | Int16Array | Uint8Array | Int8Array | Uint8ClampedArray;

/**
 * A tile is some thousand small number arrays: outlines, centre lines, heights. Each with memory of its own is a piece of work for the page when the tile
 * comes over from the worker, and one more for every garbage collection after that. This puts all of them into one block of memory. The arrays stay what they
 * were, they only look into the block. Arrays whose memory is in `out` go over on their own and are left alone. Changes o in place and returns the block.
 */
export function gather(o: unknown, out: Iterable<unknown> = []): ArrayBuffer {
  const skip = new Set(out), found = new Map<View, View | null>(), seen = new Set<object>(), places: [any, string | number, View][] = []; let n = 0;
  const walk = (v: unknown, at: any, key: string | number) => {
    if (!v || typeof v !== 'object') return;
    if (ArrayBuffer.isView(v)) { const a = v as View; if (skip.has(a.buffer)) return; if (!found.has(a)) { found.set(a, null); n += a.byteLength + 7 & ~7; } places.push([at, key, a]); return; }
    const p = Object.getPrototypeOf(v); if (seen.has(v) || p !== Object.prototype && p !== Array.prototype && p !== null) return; seen.add(v);
    if (Array.isArray(v)) { for (let i = 0; i < v.length; i++) walk(v[i], v, i); } else for (const k in v) walk((v as Record<string, unknown>)[k], v, k);
  };
  walk(o, null, ''); const all = new ArrayBuffer(n); let at = 0;
  for (const a of found.keys()) { const q = new (a.constructor as new (b: ArrayBuffer, at: number, n: number) => View)(all, at, a.length); q.set(a); found.set(a, q); at += a.byteLength + 7 & ~7; }
  for (const [v, k, a] of places) if (v) v[k] = found.get(a); return all;
}
