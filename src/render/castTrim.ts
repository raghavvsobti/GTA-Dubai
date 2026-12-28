/** Under every head lies a neck with shoulders, so that it fits each neckline. It was taken from one man, jaw included, and shows through where another chin or throat is slimmer. Here the part goes that the skin of the head covers anyway. */
import type * as THREE from 'three';

type Attr = THREE.BufferAttribute | THREE.InterleavedBufferAttribute;
/** Lengths in the space of the files, where one unit is two metres: near enough to be covered, the same at the height of the jaw, and how far the rest moves in. */
const NEAR = .013, JAW = .028, INTO = .0028;

/** Number of the connected piece of each vertex. */
export function pieces(n: number, index: ArrayLike<number>): Int32Array {
  const p = Int32Array.from({ length: n }, (_, i) => i), root = (i: number) => { while (p[i] !== i) i = p[i] = p[p[i]]; return i; };
  for (let i = 0; i < index.length; i += 3) { const a = root(index[i]); p[root(index[i + 1])] = a; p[root(index[i + 2])] = a; } for (let i = 0; i < n; i++) p[i] = root(i); return p;
}
/** Vertices of the neck piece: all of it takes its colour from one spot of the picture, and it is as wide as the shoulders. */
export function neckOf(pos: Attr, uv: Attr, index: ArrayLike<number>): Set<number> | null {
  const p = pieces(pos.count, index), box = new Map<number, number[]>(); for (let i = 0; i < pos.count; i++) { let b = box.get(p[i]); if (!b) box.set(p[i], b = [9, -9, 9, -9, 9, -9]); const v = [uv.getX(i), uv.getY(i), pos.getX(i)]; for (let k = 0; k < 3; k++) { b[k * 2] = Math.min(b[k * 2], v[k]); b[k * 2 + 1] = Math.max(b[k * 2 + 1], v[k]); } }
  for (const [k, b] of box) if (b[1] - b[0] < .03 && b[3] - b[2] < .03 && b[5] - b[4] > .05) { const s = new Set<number>(); for (let i = 0; i < pos.count; i++) if (p[i] === k) s.add(i); return s; } return null;
}
/** Takes the covered part out of the triangles and returns how many are gone. */
export function trimNeck(g: THREE.BufferGeometry): number {
  const pos = g.getAttribute('position'), uv = g.getAttribute('uv'), nor = g.getAttribute('normal'), x = g.getAttribute('_x'), at = g.index; if (!pos || !uv || !nor || !x || !at) return 0; const I = at.array, neck = neckOf(pos, uv, I); if (!neck) return 0; /* it ends 6 cm under the eyes */ let top = -9; for (const i of neck) top = Math.max(top, pos.getY(i)); const jaw = top - .037;
  // The skin of the head: its places, and which of them lie on an open edge. Vertices that a seam of the picture has split count as one.
  const key = (i: number) => `${Math.round(pos.getX(i) * 4e3)},${Math.round(pos.getY(i) * 4e3)},${Math.round(pos.getZ(i) * 4e3)}`, id = new Map<string, number>(), of = new Int32Array(pos.count).fill(-1), P: number[] = [];
  for (let i = 0; i < pos.count; i++) if (!neck.has(i) && x.getW(i) < .5) { const k = key(i); let n = id.get(k); if (n === undefined) { id.set(k, n = P.length / 3); P.push(pos.getX(i), pos.getY(i), pos.getZ(i)); } of[i] = n; }
  const N = P.length / 3, edge = new Map<number, number>(); for (let i = 0; i < I.length; i += 3) for (let k = 0; k < 3; k++) { const a = of[I[i + k]], b = of[I[i + (k + 1) % 3]]; if (a < 0 || b < 0 || a === b) continue; const e = Math.min(a, b) * N + Math.max(a, b); edge.set(e, (edge.get(e) ?? 0) + 1); }
  const open = new Uint8Array(N); for (const [e, n] of edge) if (n === 1) { open[Math.floor(e / N)] = 1; open[e % N] = 1; }
  const gone = new Set<number>(), jawbone = new Set<number>(); for (const i of neck) {
    const a = pos.getX(i), b = pos.getY(i), c = pos.getZ(i); let d = 9, q = -1; for (let j = 0; j < N; j++) { const u = P[j * 3] - a, v = P[j * 3 + 1] - b, w = P[j * 3 + 2] - c, r = u * u + v * v + w * w; if (r < d) { d = r; q = j; } } const chin = b > jaw, far = chin ? JAW : NEAR; /* the lips have an open edge too */ if (q >= 0 && (!open[q] || chin && c > .02) && d < far * far) { gone.add(i); if (chin && c > .02) jawbone.add(i); }
  }
  const keep: number[] = []; for (let i = 0; i < I.length; i += 3) { const t = [I[i], I[i + 1], I[i + 2]]; if (!t.every(v => gone.has(v)) && !t.some(v => jawbone.has(v))) keep.push(...t); }
  for (const i of gone) pos.setXYZ(i, pos.getX(i) - nor.getX(i) * INTO, pos.getY(i) - nor.getY(i) * INTO, pos.getZ(i) - nor.getZ(i) * INTO); const n = (I.length - keep.length) / 3; if (n) g.setIndex(keep); return n;
}

/** Points of a coat that stand out of the headcloth lying on it: pairs of the point and the way out of the cloth, in the units of the files. */
export function outside(coat: THREE.BufferGeometry, cloth: THREE.BufferGeometry, reach = .022, under = .004): [number, number, number, number, number][] {
  const p = coat.getAttribute('position'), c = cloth.getAttribute('position'), n = cloth.getAttribute('normal'), list: [number, number, number, number, number][] = [], S = reach, grid = new Map<string, number[]>(); let low = 9; const cell = (x: number, y: number, z: number) => `${Math.floor(x / S)},${Math.floor(y / S)},${Math.floor(z / S)}`;
  for (let i = 0; i < c.count; i++) { /* the side that looks away from the body, not the lining */ if (n.getX(i) * c.getX(i) + n.getZ(i) * c.getZ(i) < 0 && n.getY(i) < .3) continue; low = Math.min(low, c.getY(i)); const k = cell(c.getX(i), c.getY(i), c.getZ(i)); let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(i); }
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (y < low) continue; let d = reach * reach, q = -1; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let e = -1; e < 2; e++) for (const j of grid.get(cell(x + a * S, y + b * S, z + e * S)) ?? []) { const r = (c.getX(j) - x) ** 2 + (c.getY(j) - y) ** 2 + (c.getZ(j) - z) ** 2; if (r < d) { d = r; q = j; } }
    if (q < 0) continue; const u = n.getX(q), v = n.getY(q), w = n.getZ(q), s = (x - c.getX(q)) * u + (y - c.getY(q)) * v + (z - c.getZ(q)) * w; if (s > -under) list.push([i, u, v, w, s + under]); }
  return list;
}
/** Presses them under the cloth. */
export function tuck(coat: THREE.BufferGeometry, cloth: THREE.BufferGeometry): number { if (coat.userData.tucked) return 0; coat.userData.tucked = true; const p = coat.getAttribute('position'); let n = 0; /* a point can come out of the next fold */ for (let k = 0; k < 6; k++) { const l = outside(coat, cloth); n ||= l.length; for (const [i, u, v, w, s] of l) p.setXYZ(i, p.getX(i) - u * s, p.getY(i) - v * s, p.getZ(i) - w * s); } p.needsUpdate = true; return n; }
