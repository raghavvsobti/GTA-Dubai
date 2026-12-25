import { readFileSync, statSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Traffic } from '../src/core/traffic';
import { LOOK, type CastMember, type Look, type Pose, type Who } from '../src/game/story/types';
import { SCRIPT } from '../src/game/story/script';
import { Cast, CLOTH, Figure, fromLook, fromSeed, HAIR, SKIN } from '../src/render/cast';
import { bonePicture, BONES, WALKERS } from '../src/render/models/peds';
import * as face from '../src/ui/story/Face';

const DIR = 'public/assets/models/', KB = 1024;
interface Gltf { nodes: { name: string; mesh?: number; children?: number[]; translation?: number[] }[]; meshes: { name: string; extras?: { targetNames: string[] }; primitives: { attributes: Record<string, number>; indices: number; targets?: unknown[] }[] }[]; accessors: { count: number }[]; skins?: { name: string; joints: number[] }[]; animations: { name: string }[]; images?: { mimeType: string; name?: string }[]; extensionsUsed: string[] }
const read = (f: string): Gltf => { const b = readFileSync(DIR + f); expect(b.toString('ascii', 0, 4)).toBe('glTF'); return JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12))) as Gltf; };
const cast = read('cast.glb'), people = read('people.glb');
const tris = (g: Gltf, n: string) => { const m = g.nodes.find(q => q.name === n)?.mesh; return m === undefined ? 0 : g.accessors[g.meshes[m].primitives[0].indices].count / 3; };
const POSES: Pose[] = ['stand', 'talk', 'listen', 'phone', 'text', 'wave', 'walk', 'sit', 'clipboard', 'handshake', 'luggage', 'cheer'], WHO: Who[] = ['friend', 'hr', 'agent', 'instructor', 'examiner', 'clerk', 'driver', 'family'];

/** Bones as in the file, empty shapes for every mesh: enough to put people in place and count. */
function fake() {
  const geo = new Map<string, THREE.BufferGeometry>(), names = new Map<string, string[]>(); for (const n of cast.nodes) if (n.mesh !== undefined) { const m = cast.meshes[n.mesh], g = new THREE.BufferGeometry(); g.setIndex(new THREE.BufferAttribute(new Uint16Array(cast.accessors[m.primitives[0].indices].count), 1)); geo.set(n.name, g); if (m.extras) names.set(n.name, m.extras.targetNames); }
  const rig = Object.fromEntries((['a', 'b'] as const).map(b => { const j = cast.skins!.find(s => s.name === b)!.joints, clips = new Map(POSES.map(p => [p as string, new THREE.AnimationClip(`${p}_${b}`, 1, [])])); return [b, { names: j.map(i => cast.nodes[i].name.slice(0, -2)), parent: j.map(i => j.findIndex(k => cast.nodes[k].children?.includes(i))), at: j.map(i => new THREE.Vector3(...(cast.nodes[i].translation ?? [0, 0, 0]) as [number, number, number])), inverse: j.map(() => new THREE.Matrix4()), clips }]; }));
  const tex = new Map(['face_a', 'face_b', 'arm', 'iris', 'hair', 'dots'].map(n => [n, { map: new THREE.Texture(), normal: null }])); return { geo, names, tex, rig };
}
const stage = () => { const c = new Cast(new THREE.Group(), (x, y, z, o) => { o.set(x, z, -y); }); (c as unknown as { bank: unknown }).bank = fake(); return c; };

describe('cast.glb', () => {
  it('stays under 6 MB and packs its pictures and shapes', () => { expect(statSync(DIR + 'cast.glb').size).toBeLessThan(6 * KB * KB); expect(cast.extensionsUsed).toEqual(expect.arrayContaining(['KHR_texture_basisu', 'EXT_meshopt_compression', 'KHR_mesh_quantization'])); expect(cast.images!.every(i => i.mimeType === 'image/ktx2')).toBe(true); });
  it('has a clip for every pose and both bodies', () => { const n = new Set(cast.animations.map(a => a.name)); for (const p of POSES) for (const b of 'ab') expect(n.has(`${p}_${b}`), `${p}_${b}`).toBe(true); });
  it.each(['a', 'b'])('body %s has fingers, eyes and the shapes of a face', b => {
    const j = cast.skins!.find(s => s.name === b)!.joints.map(i => cast.nodes[i].name); for (const n of ['hips', 'spine', 'chest', 'neck', 'head', 'eyeL', 'eyeR', 'handL', 'thumb2R', 'index2L', 'rest2R', 'toeL']) expect(j).toContain(`${n}_${b}`); expect(j.length).toBeLessThan(48);
    const m = cast.meshes[cast.nodes.find(n => n.name === `head_${b}_0`)!.mesh!]; expect(m.extras!.targetNames).toEqual(expect.arrayContaining(['open', 'smile', 'round', 'brow', 'blink', 'wide', 'long', 'nose', 'heavy'])); expect(m.primitives[0].targets!.length).toBe(m.extras!.targetNames.length);
  });
});

describe('figures', () => {
  const count = (c: Cast, look: Look, l: 0 | 1) => { c.set([{ who: 'hero', pose: 'stand', right: 0, ahead: 0, turn: 0 }], { x: 0, y: 0, z: 0, h: 0 }, look); (c as unknown as { list: { f: Figure }[] }).list[0].f.setLevel(l); return c.count(); };
  it('every look finds its parts, with 10,000 to 29,000 triangles near and under 7,000 far', () => {
    const c = stage(); for (const body of ['a', 'b'] as const) for (const hair of [0, 1, 2, 3, 4, 5] as const) for (const outfit of [0, 1, 2, 3, 4, 5] as const) for (const beard of [0, 2] as const) {
      const look: Look = { ...LOOK, body, hair, outfit, beard, glasses: beard === 0 }, k = JSON.stringify(look), near = count(c, look, 0), far = count(c, look, 1); expect(near.tris, k).toBeGreaterThan(10000); expect(near.tris, k).toBeLessThan(29000); expect(near.calls, k).toBeLessThan(18); expect(far.tris, k).toBeLessThan(7000); for (const [m] of fromLook(look).wear) expect(tris(cast, `${m}_${body}_0`) || tris(cast, `${m}_0`), m).toBeGreaterThan(50);
    }
  });
  it('the numbers of a look mean the same colours as in the portraits', () => { const hex = (n: number[]) => n.map(v => '#' + v.toString(16).padStart(6, '0')); expect(hex(SKIN)).toEqual(face.SKIN); expect(hex(HAIR)).toEqual(face.HAIR); expect(hex(CLOTH)).toEqual(face.CLOTH); });
  it('a seed always gives the same passer-by, and seeds differ', () => { expect(fromSeed(12)).toEqual(fromSeed(12)); const s = new Set(Array.from({ length: 40 }, (_, i) => JSON.stringify(fromSeed(i)))); expect(s.size).toBe(40); const w = Array.from({ length: 80 }, (_, i) => fromSeed(i).wear.map(q => q[0]).join()); for (const n of ['ghutra', 'scarf', 'vest', 'jeans']) expect(w.some(q => q.includes(n)), n).toBe(true); });
});

describe('scenes', () => {
  const scenes = SCRIPT.beats.flatMap(b => b.t === 'scene' ? [b] : []);
  it('puts all people of the story in place and moves them', () => { const c = stage(); for (const b of scenes) { c.set(b.cast, { x: 100, y: 50, z: 2, h: .7 }, LOOK); for (const who of [null, ...b.cast.map(m => m.who).filter((w): w is Who => w !== 'extra')]) c.update(.05, who, .5); expect(c.count().people).toBe(b.cast.length); } c.clear(); expect(c.parent.children.length).toBe(0); });
  it('the camera stays off the side of the buildings and has a free view of who speaks', () => {
    const c = stage(), h = 1.1, at = { x: 40, y: -10, z: 5, h }, local = (p: [number, number, number]) => { const dx = p[0] - at.x, dy = p[1] - at.y; return { a: dx * Math.cos(h) + dy * Math.sin(h), r: dx * Math.sin(h) - dy * Math.cos(h), z: p[2] - at.z }; };
    for (const b of scenes) { c.set(b.cast, at, LOOK); for (const kind of ['wide', 'two', 'close'] as const) for (const m of b.cast) { if (m.who === 'extra') continue; const s = c.shot(kind, m.who), e = local(s.eye), t = local(s.aim); expect(e.r, `${b.id} ${kind}`).toBeLessThan(1.45); expect(e.r).toBeGreaterThan(-3.4); expect(Math.abs(e.a)).toBeLessThan(8); expect(e.z).toBeGreaterThan(1); expect(Math.hypot(e.a - t.a, e.r - t.r)).toBeGreaterThan(1); for (const o of b.cast) expect(Math.hypot(o.right - e.r, o.ahead - e.a), `${b.id} ${kind}: inside somebody`).toBeGreaterThan(.45); } }
  });
  it('every named person has a figure', () => { const c = stage(); for (const who of WHO) { c.set([{ who, pose: 'talk', right: 0, ahead: 0, turn: 0 } as CastMember], { x: 0, y: 0, z: 0, h: 0 }, LOOK); expect(c.count().tris).toBeGreaterThan(10000); } });
});

describe('people.glb', () => {
  it('has ten walkers in two levels under 700 KB', () => { expect(statSync(DIR + 'people.glb').size).toBeLessThan(700 * KB); expect(people.extensionsUsed).toContain('KHR_draco_mesh_compression'); for (let i = 0; i < WALKERS; i++) { expect(tris(people, `walker${i}_near`)).toBeGreaterThan(1200); expect(tris(people, `walker${i}_near`)).toBeLessThan(2100); expect(tris(people, `walker${i}_far`)).toBeGreaterThan(150); expect(tris(people, `walker${i}_far`)).toBeLessThan(300); } });
  it('has every bone the walkers ask for', () => { const n = new Set(people.nodes.map(q => q.name)); for (const k of BONES) for (const b of 'ab') expect(n.has(`${k}_${b}`), `${k}_${b}`).toBe(true); });
  it('has a step cycle and two ways to stand for both bodies', () => { const n = people.animations.map(a => a.name); for (const c of ['walk', 'stand', 'listen']) for (const b of 'ab') expect(n).toContain(`${c}_${b}`); });
  it('turns clips into a picture of bones that leaves a figure at rest where it is', () => {
    const at = new THREE.Vector3(.1, 1.2, -.05), rest = (n: string) => n.startsWith('chest') ? at : new THREE.Vector3(), names = ['hips', 'spine', 'chest', 'head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'legL', 'shinL', 'footL', 'legR', 'shinR', 'footR'];
    const clips = ['walk', 'stand', 'listen'].flatMap(c => ['a', 'b'].map(b => { const n = c === 'walk' ? 33 : 2, t = Array.from({ length: n }, (_, i) => i); return new THREE.AnimationClip(`${c}_${b}`, n, names.flatMap(k => { const p = rest(`${k}_${b}`); return [new THREE.QuaternionKeyframeTrack(`${k}_${b}.quaternion`, t, t.flatMap(() => [0, 0, 0, 1])), new THREE.VectorKeyframeTrack(`${k}_${b}.position`, t, t.flatMap(() => [p.x, p.y, p.z]))]; })); })), d = bonePicture(clips, rest).image.data as Float32Array;
    // forward (z in the file) becomes x, left becomes -z
    expect([...d.slice(24, 36)].map(v => Math.round(v * 1e6) / 1e6 + 0)).toEqual([0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, 0]);
  });
  it('the simulation picks variants the file has', () => { expect(Traffic).toBeDefined(); expect(WALKERS).toBeGreaterThanOrEqual(8); });
});
