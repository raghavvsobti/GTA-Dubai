/** More ways to walk for the people on the pavement: old, at ease, in a hurry, on the phone, with a bag, in a gown. File: pipeline/blender/people_gaits.py. It comes after the figures, until then everybody walks in the usual way. */
import * as THREE from 'three';

interface Head { /** parent of each bone, -1 = none */ bones: number[]; rest: Record<'a' | 'b', [number, number, number][]>; clips: [name: string, keys: number, way: number, off: number][] }
export const WAYS = ['ease', 'old', 'brisk', 'call', 'type', 'carry', 'gown'] as const; export type Way = (typeof WAYS)[number];
/** Rows in the picture of bones for one way to walk, with the first one again at the end. */ const KEYS = 32, ROWS = KEYS + 1; export const MORE = WAYS.length * 2 * ROWS;
/** Whole matrices as half floats, three pixels per bone, along +x. first = number of the first row. Clips as in peds.ts: first row, steps, metres. */
export function readGaits(buf: ArrayBuffer, first: number): { rows: Uint16Array; clips: Record<string, [number, number, number]> } {
  const n = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))) as Head, d = new Int16Array(buf, 4 + n), N = h.bones.length, rows = new Uint16Array(h.clips.length * ROWS * N * 12), clips: Record<string, [number, number, number]> = {}; let at = 0, o = 0, row = first;
  const D = h.bones.map(() => new THREE.Quaternion()), P = h.bones.map(() => new THREE.Vector3()), q = new THREE.Quaternion(), m = new THREE.Matrix4(), v = new THREE.Vector3(), half = THREE.DataUtils.toHalfFloat;
  for (const [name, keys, way] of h.clips) {
    const rest = h.rest[name.endsWith('_a') ? 'a' : 'b'], move = at + (keys + 1) * N * 4; clips[name] = [row, KEYS, way];
    for (let r = 0; r < ROWS; r++, row++) {
      const u = r / KEYS * keys, k = Math.min(keys - 1, Math.floor(u)), f = u - k;
      for (let i = 0; i < N; i++) {
        const a = at + (k * N + i) * 4, b = a + N * 4, p = h.bones[i], R = rest[i]; q.set(d[a], d[a + 1], d[a + 2], d[a + 3]).normalize().slerp(D[i].set(d[b], d[b + 1], d[b + 2], d[b + 3]).normalize(), f); D[i].copy(q);
        if (p < 0) { const c = move + k * 3; P[i].set(R[0] + (d[c] + (d[c + 3] - d[c]) * f) / 1e4, R[1] + (d[c + 1] + (d[c + 4] - d[c + 1]) * f) / 1e4, R[2] + (d[c + 2] + (d[c + 5] - d[c + 2]) * f) / 1e4); } else { D[i].premultiply(D[p]); const S = rest[p]; P[i].set(R[0] - S[0], R[1] - S[1], R[2] - S[2]).applyQuaternion(D[p]).add(P[p]); }
        const e = m.makeRotationFromQuaternion(D[i]).elements; v.set(R[0], R[1], R[2]).applyQuaternion(D[i]).subVectors(P[i], v); const T = [v.z, v.y, -v.x]; [2, 1, 0].forEach((c, j) => { const s = c ? 1 : -1; for (let x = 0; x < 3; x++) rows[o++] = half(s * e[c + x * 4]); rows[o++] = half(T[j]); });
      }
    } at = move + (keys + 1) * 3;
  } return { rows, clips };
}
/** How somebody walks: with what the hands hold, in a gown, at that age and in that hurry. u = own number of the person, 0 to 1. */
export function wayOf(p: { v: number; bag?: boolean }, gown: boolean, grey: boolean, holds: string, u: number): Way | 'walk' {
  if (p.bag) return 'carry'; if (holds === 'phone') return 'call'; if (holds === 'text' && u < .3) return 'type'; if (grey && u < .7) return 'old'; if (gown) return u < .7 ? 'gown' : 'ease'; return p.v > 1.42 ? 'brisk' : p.v < 1.14 || u < .2 ? 'ease' : 'walk';
}
