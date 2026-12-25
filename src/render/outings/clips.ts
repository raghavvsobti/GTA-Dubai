import * as THREE from 'three';

interface Head { clips: { name: string; body: 'a' | 'b'; sec: number; keys: number; /** bone, number of keys (1 = it never moves), start */ bones: [string, number, number][]; /** start of the way of the hips */ move: number }[] }
/** Dances and other motions of the outings. Written by pipeline/blender/outings_anim.py. */
export const CLIP_NAMES = ['dance1', 'dance2', 'dance3', 'dance4', 'dj', 'drive', 'saddle', 'crouch', 'floor', 'floortalk', 'cup', 'pour', 'photo', 'bar', 'lead', 'lounge', 'ride'] as const;
export type ClipName = (typeof CLIP_NAMES)[number];
/** The clips of a file, for body a and for body b. */
export function readClips(buf: ArrayBuffer): Record<'a' | 'b', Map<string, THREE.AnimationClip>> {
  const n = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))) as Head, d = new Int16Array(buf, 4 + n), out = { a: new Map<string, THREE.AnimationClip>(), b: new Map<string, THREE.AnimationClip>() };
  for (const c of h.clips) {
    const times = Float32Array.from({ length: c.keys }, (_, i) => i / (c.keys - 1) * c.sec), tracks: THREE.KeyframeTrack[] = c.bones.map(([b, k, at]) => new THREE.QuaternionKeyframeTrack(`${b}_${c.body}.quaternion`, k === 1 ? [0] : times as unknown as number[], Float32Array.from(d.subarray(at, at + k * 4), v => v / 32767) as unknown as number[]));
    tracks.push(new THREE.VectorKeyframeTrack(`hips_${c.body}.position`, times as unknown as number[], Float32Array.from(d.subarray(c.move, c.move + c.keys * 3), v => v / 10000) as unknown as number[])); out[c.body].set(c.name, new THREE.AnimationClip(`${c.name}_${c.body}`, c.sec, tracks));
  } return out;
}
let clips: Promise<ReturnType<typeof readClips>> | null = null;
/** Teaches the people the motions of the outings. The file is read once. */
export async function learn(cast: { addClips(c: ReturnType<typeof readClips>): void }) { clips ??= fetch(new URL(`${(import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './'}assets/models/outings_clips.bin`, document.baseURI)).then(r => { if (!r.ok) throw new Error('outings_clips.bin ' + r.status); return r.arrayBuffer(); }).then(readClips).catch(e => { clips = null; throw e; }); cast.addClips(await clips); }
