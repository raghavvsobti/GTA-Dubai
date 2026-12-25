/** Gives the one head of the model file the face of a person: soft pushes on the points of head, hair, beard and lashes. The table is shared with pipeline/blender/people_face.py. */
import * as THREE from 'three';
import table from './faces.json';

export type Trait = keyof typeof table.push;
/** Strength of each push, about -1..1. */
export type FaceShape = Partial<Record<Trait, number>>;
const PUSH = table.push as unknown as Record<Trait, [[number, number, number], [number, number, number], [number, number, number]][]>;

/** A copy of g with moved points and turned normals. at = place between the eyes in g, unit = centimetres for one unit of g. */
export function reshape(g: THREE.BufferGeometry, face: FaceShape, at: THREE.Vector3, unit = 100): THREE.BufferGeometry {
  const list = (Object.entries(face) as [Trait, number][]).flatMap(([k, a]) => a ? (PUSH[k] ?? []).map(([c, r, m]) => ({ c, r, m, a })) : []); if (!list.length || !g.attributes.position) return g;
  const P = g.attributes.position, N = g.attributes.normal, n = P.count, p = new Float32Array(n * 3), q = new Float32Array(n * 3), out = new THREE.BufferGeometry(); out.setIndex(g.index); for (const [k, a] of Object.entries(g.attributes)) out.setAttribute(k, a); out.morphAttributes = g.morphAttributes; out.morphTargetsRelative = g.morphTargetsRelative; // the rest is shared
  for (let i = 0; i < n; i++) {
    const X = (P.getX(i) - at.x) * unit, y = (P.getY(i) - at.y) * unit, z = (P.getZ(i) - at.z) * unit, s = X < 0 ? -1 : 1, x = X * s, nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i); let dx = 0, dy = 0, dz = 0, mx = nx, my = ny, mz = nz;
    for (const { c, r, m, a } of list) {
      const u = (x - c[0]) / r[0], v = (y - c[1]) / r[1], w = (z - c[2]) / r[2], e = u * u + v * v + w * w; if (e > 9) continue;
      const k = Math.exp(-e) * a, ax = m[0] ? s * m[0] * Math.min(1, x / .8) : 0, d = (ax * nx + m[1] * ny + m[2] * nz) * 2 * k; dx += ax * k; dy += m[1] * k; dz += m[2] * k; mx += d * u / r[0] * s; my += d * v / r[1]; mz += d * w / r[2];
    }
    const l = Math.hypot(mx, my, mz) || 1; p[i * 3] = P.getX(i) + dx / unit; p[i * 3 + 1] = P.getY(i) + dy / unit; p[i * 3 + 2] = P.getZ(i) + dz / unit; q[i * 3] = mx / l; q[i * 3 + 1] = my / l; q[i * 3 + 2] = mz / l;
  }
  out.setAttribute('position', new THREE.BufferAttribute(p, 3)); out.setAttribute('normal', new THREE.BufferAttribute(q, 3)); return out;
}
