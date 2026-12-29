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
/** Made from foot_clips.bin: the fast run of both bodies, and for officers a stand with the right hand on the roof of a car. */
export const RUN_ROWS = ROWS * 3;
/** Which way the bones of the right arm point in the rest pose and with the hand on the roof: z ahead, x left, y up. */
const ROOF: Record<string, [number[], number[]]> = { armR: [[-.1997, -.1924, .006], [-.12, -.02, .27]], foreR: [[-.0832, -.0894, .0486], [.02, .012, .13]], twistR: [[-.0832, -.0894, .0486], [.02, .012, .13]], handR: [[-.0832, -.0894, .0486], [.02, -.01, .13]] };
const headOf = (b: ArrayBuffer) => JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, new DataView(b).getUint32(0, true)))) as { rest: Record<string, [string, string | null, number, number, number][]> };
/** Four dances of the outings for the people on the pavement, both bodies, 8 seconds each. */
export const DANCES = 4, DANCE_KEYS = 128, DANCE_ROWS = DANCES * 2 * (DANCE_KEYS + 1);
export function readDances(buf: ArrayBuffer, bones: ArrayBuffer, first: number, names: readonly string[]): { rows: Uint16Array; clips: Record<string, [number, number, number]> } {
  const rows = new Uint16Array(DANCE_ROWS * names.length * 12), clips: Record<string, [number, number, number]> = {}; let at = 0, row = first;
  for (const body of ['a', 'b'] as const) for (let i = 1; i <= DANCES; i++) { const q = readRun(buf, row, names, `dance${i}`, null, { body, keys: DANCE_KEYS, bones }); rows.set(q.rows, at); at += q.rows.length; clips[`dance${i}_${body}`] = [row, DANCE_KEYS, 8]; row += DANCE_KEYS + 1; } return { rows, clips };
}
export function readRun(buf: ArrayBuffer, first: number, names: readonly string[], clip = 'run', bent: typeof ROOF | null = null, o_: { body: 'a' | 'b'; /** steps, with the first one again at the end */ keys: number; /** a file with the bones, when this one has none */ bones?: ArrayBuffer } = { body: 'a', keys: KEYS }): { rows: Uint16Array; clip: [number, number, number] } {
  const n = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))) as { clips: { name: string; body: string; keys: number; bones: [string, number, number][]; move: number; way: number }[]; rest: Record<string, [string, string | null, number, number, number][]> }, d = new Int16Array(buf, 4 + n), c = h.clips.find(q => q.name === clip && q.body === o_.body)!, rest = (o_.bones ? headOf(o_.bones) : h).rest[o_.body], N = o_.keys, rows = new Uint16Array((N + 1) * names.length * 12), half = THREE.DataUtils.toHalfFloat;
  const track = new Map(c.bones.map(q => [q[0], q])), at = new Map(rest.map((q, i) => [q[0], i])), up = rest.map(q => q[1] === null ? -1 : at.get(q[1])!), J = rest.map(() => new THREE.Vector3()), D = rest.map(() => new THREE.Quaternion()), P = rest.map(() => new THREE.Vector3()), q = new THREE.Quaternion(), m = new THREE.Matrix4(), v = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(); let o = 0; rest.forEach((b, i) => { J[i].set(b[2], b[3], b[4]); if (up[i] >= 0) J[i].add(J[up[i]]); });
  for (let r = 0; r <= N; r++) {
    const u = r / N * (c.keys - 1), k = Math.min(c.keys - 2, Math.floor(u)), f = u - k;
    rest.forEach((b, i) => { const t = track.get(b[0]), get = (key: number, to: THREE.Quaternion) => t ? to.fromArray(d, t[2] + (t[1] === 1 ? 0 : key) * 4).normalize() : to.identity(); get(k, D[i]).slerp(get(k + 1, q), f); const p = up[i]; if (p < 0) { const a = c.move + k * 3; P[i].set(...[0, 1, 2].map(x => (d[a + x] + (d[a + 3 + x] - d[a + x]) * f) / 1e4) as [number, number, number]); } else { D[i].premultiply(D[p]); const w = bent?.[b[0]]; if (w) D[i].setFromUnitVectors(A.set(...w[0] as [number, number, number]).normalize(), B.set(...w[1] as [number, number, number]).normalize()); P[i].set(b[2], b[3], b[4]).applyQuaternion(D[p]).add(P[p]); } });
    for (const name of names) { const i = at.get(name)!, e = m.makeRotationFromQuaternion(D[i]).elements; v.copy(J[i]).applyQuaternion(D[i]).subVectors(P[i], v); const T = [v.z, v.y, -v.x]; [2, 1, 0].forEach((w, j) => { const s = w ? 1 : -1; for (let x = 0; x < 3; x++) rows[o++] = half(s * e[w + x * 4]); rows[o++] = half(T[j]); }); }
  }
  return { rows, clip: [first, N, c.way] };
}
/** The run and the clip of the police in one block of RUN_ROWS rows. */
export function readPolice(buf: ArrayBuffer, first: number, names: readonly string[]): { rows: Uint16Array; clips: Record<string, [number, number, number]> } {
  const a = readRun(buf, first, names), b = readRun(buf, first + ROWS, names, 'around', ROOF), c = readRun(buf, first + ROWS * 2, names, 'run', null, { body: 'b', keys: KEYS }), rows = new Uint16Array(a.rows.length * 3); rows.set(a.rows); rows.set(b.rows, a.rows.length); rows.set(c.rows, a.rows.length * 2); return { rows, clips: { run_a: a.clip, run_b: c.clip, roof_a: [first + ROWS, KEYS, 14] } };
}
/** How somebody walks: with what the hands hold, in a gown, at that age and in that hurry. u = own number of the person, 0 to 1. */
export function wayOf(p: { v: number; bag?: boolean }, gown: boolean, grey: boolean, holds: string, u: number): Way | 'walk' {
  if (p.bag) return 'carry'; if (holds === 'phone') return 'call'; if (holds === 'text' && u < .3) return 'type'; if (grey && u < .7) return 'old'; if (gown) return u < .7 ? 'gown' : 'ease'; return p.v > 1.42 ? 'brisk' : p.v < 1.14 || u < .2 ? 'ease' : 'walk';
}
