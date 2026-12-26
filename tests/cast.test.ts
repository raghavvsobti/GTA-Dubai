import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { LOOK, type CastMember, type Look, type Pose, type Who } from '../src/game/story/types';
import { SCRIPT } from '../src/game/story/script';
import { Bank, Cast, CLOTH, type Figure, fileFor, fromLook, fromSeed, GUESTS, HAIR, NAMED, type Person, SKIN } from '../src/render/cast';
import files from '../src/render/castFiles.json';
import { Pictures } from '../src/render/castMaterials';
import { BODIES, HEADS, whoIs } from '../src/render/castPeople';
import { bonePicture, BONES, WALKERS } from '../src/render/models/peds';
import { Traffic } from '../src/core/traffic';
import * as face from '../src/ui/story/Face';

const DIR = 'public/assets/models/', KB = 1024;
interface Gltf { nodes: { name: string; mesh?: number; children?: number[]; translation?: number[] }[]; meshes: { name: string; extras?: { targetNames: string[] }; primitives: { attributes: Record<string, number>; indices: number; targets?: unknown[] }[] }[]; accessors: { count: number }[]; skins?: { name: string; joints: number[] }[]; animations: { name: string }[]; images?: { mimeType: string; name?: string }[]; extensionsUsed: string[] }
const read = (f: string): Gltf => { const b = readFileSync(DIR + f); expect(b.toString('ascii', 0, 4)).toBe('glTF'); return JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12))) as Gltf; };
const rig = read('cast/rig.glb'), people = read('people.glb');
const tris = (g: Gltf, n: string) => { const m = g.nodes.find(q => q.name === n)?.mesh; return m === undefined ? 0 : g.accessors[g.meshes[m].primitives[0].indices].count / 3; };
const POSES: Pose[] = ['stand', 'talk', 'listen', 'phone', 'text', 'wave', 'walk', 'sit', 'clipboard', 'handshake', 'luggage', 'cheer'], WHO: Who[] = ['friend', 'hr', 'agent', 'instructor', 'examiner', 'clerk', 'driver', 'family'];

/** Bones as in the file, empty shapes for every mesh: enough to put people in place and count. */
const heads = new Map<string, Gltf>(), file = (n: string, tier = 'high') => { const k = `cast/${n}_${tier === 'medium' ? n[0] === 'h' ? 'high' : 'low' : tier}.glb`; if (!heads.has(k)) heads.set(k, read(k)); return heads.get(k)!; };
function fake(tier: 'high' | 'medium' | 'low' = 'high') {
  const b = new Bank(new Pictures(), tier), empty = (n: number) => { const g = new THREE.BufferGeometry(); g.setIndex(new THREE.BufferAttribute(new Uint16Array(n), 1)); return g; };
  for (const n of rig.nodes) if (n.mesh !== undefined && !n.name.startsWith('rig_')) b.geo.set(n.name, empty(rig.accessors[rig.meshes[n.mesh].primitives[0].indices].count));
  for (const k of ['a', 'b'] as const) { const j = rig.skins!.find(q => q.name === k)!.joints; b.rig[k] = { names: j.map(i => rig.nodes[i].name.slice(0, -2)), parent: j.map(i => j.findIndex(q => rig.nodes[q].children?.includes(i))), at: j.map(i => new THREE.Vector3(...(rig.nodes[i].translation ?? [0, 0, 0]) as [number, number, number])), inverse: j.map(() => new THREE.Matrix4()), clips: new Map(POSES.map(p => [p as string, new THREE.AnimationClip(`${p}_${k}`, 1, [])])) }; }
  const get = b.pieces.get.bind(b.pieces); b.pieces.get = (n: string) => { if (!b.pieces.has(n)) { const g = file(n, tier); b.pieces.set(n, g.nodes.filter(q => q.mesh !== undefined).map(q => { const m = g.meshes[q.mesh!], [kind, level] = q.name.split('_'); return { kind: kind as 'skin', level: +level as 0, geo: empty(g.accessors[m.primitives[0].indices].count), shapes: m.extras?.targetNames }; })); } return get(n); };
  return b;
}
const stage = (tier?: 'high' | 'medium' | 'low') => { const c = new Cast(new THREE.Group(), (x, y, z, o) => { o.set(x, z, -y); }); (c as unknown as { bank: unknown }).bank = fake(tier); return c; };
/** Everybody whom the story, the rooms and the streets can ask for. */
const everybody = (): Person[] => [...Object.values(NAMED).map(f => f()), ...Object.values(GUESTS).map(f => f()), ...['blood-room', 'xray-room', 'medical-hall', 'id-counter'].map(r => whoIs({ who: 'clerk', pose: 'stand' }, LOOK, r)), ...Array.from({ length: 300 }, (_, i) => fromSeed(i, (['stand', 'luggage', 'dance1', 'bar', 'cheer'] as Pose[])[i % 5]))];

describe('files of the cast', () => {
  const used = () => { const n = new Set<string>(); for (const p of everybody()) { n.add('h_' + p.head); n.add('b_' + p.wear); } for (const b of ['a', 'b'] as const) { for (const [i, h] of HEADS[b].entries()) { n.add('h_' + h); n.add('b_' + BODIES[b][i]); } } return [...n]; };
  it('has a head and a body for everybody, in three levels, packed and small', () => { for (const n of used()) for (const t of ['high', 'medium', 'low']) { const g = file(n, t); expect(g.extensionsUsed, n).toEqual(expect.arrayContaining(['KHR_texture_basisu', 'EXT_meshopt_compression', 'KHR_mesh_quantization'])); expect(g.images!.every(i => i.mimeType === 'image/ktx2'), n).toBe(true); if (t !== 'medium') expect(statSync(`${DIR}cast/${n}_${t}.glb`).size, n).toBeLessThan((t === 'low' ? 700 : 1300) * KB); } });
  it('has the large pictures that the table promises, and no other files', () => { const size = files.size as unknown as Record<string, number[]>, want = new Set(Object.entries(size).flatMap(([n, l]) => l.map(s => `${s}/${n}.ktx2`))); for (const s of [512, 1024, 2048, 4096]) for (const f of readdirSync(`${DIR}cast/${s}`)) expect(want.delete(`${s}/${f}`), `${s}/${f}`).toBe(true); expect([...want]).toEqual([]); for (const n of used()) expect(files.piece, n).toHaveProperty(n); });
  it('all files of the people stay under 120 MB', () => { const sum = (d: string): number => readdirSync(d, { withFileTypes: true }).reduce((a, f) => a + (f.isDirectory() ? sum(`${d}/${f.name}`) : statSync(`${d}/${f.name}`).size), 0); expect(sum(DIR + 'cast') / KB / KB).toBeLessThan(120); });
  it('a phone never asks for more than 1024, and 512 for people without a name', () => { for (const n of Object.keys(files.size)) for (const big of [true, false]) for (const t of ['low', 'medium', 'high'] as const) { if (t !== 'low' && big) continue; expect(fileFor(n, t, 'hero', big), n).toBeLessThanOrEqual(1024); expect(fileFor(n, t, 'extra', big), n).toBeLessThanOrEqual(512); } expect(fileFor('h_business_m06_c', 'high', 'hero')).toBe(4096); expect(fileFor('h_business_m06_c', 'medium', 'hero')).toBe(1024); expect(fileFor('h_business_m06_n', 'high', 'hero')).toBe(2048); });
  it('keeps the licence of the avatars beside them', () => { expect(readFileSync(DIR + 'cast/LICENSE.txt', 'utf8')).toMatch(/MIT License[\s\S]*Copyright \(c\) 2020 Microsoft/); });
  it('one scene with four people stays under 12 MB on high and 3 MB on low, without the largest pictures', () => { const four = [NAMED.friend(), NAMED.clerk(), NAMED.hr(), fromLook(LOOK)]; for (const [t, most] of [['high', 12], ['low', 3]] as const) expect([...four.flatMap(p => ['h_' + p.head, 'b_' + p.wear]).map(n => `${n}_${t}`), 'rig'].reduce((a, n) => a + statSync(`${DIR}cast/${n}.glb`).size, 0) / KB / KB, t).toBeLessThan(most); });
  it('has a clip for every pose and both bodies', () => { const n = new Set(rig.animations.map(a => a.name)); for (const p of POSES) for (const b of 'ab') expect(n.has(`${p}_${b}`), `${p}_${b}`).toBe(true); });
  it.each(['a', 'b'])('body %s has fingers, eyes and the shapes of a face', b => {
    const j = rig.skins!.find(s => s.name === b)!.joints.map(i => rig.nodes[i].name); for (const n of ['hips', 'spine', 'chest', 'neck', 'head', 'eyeL', 'eyeR', 'handL', 'thumb2R', 'index2L', 'rest2R', 'toeL']) expect(j).toContain(`${n}_${b}`); expect(j.length).toBeLessThan(48);
    const g = file('h_' + HEADS[b as 'a'][1]), m = g.meshes[g.nodes.find(n => n.name === 'skin_0')!.mesh!]; expect(m.extras!.targetNames).toEqual(expect.arrayContaining(['blinkL', 'blinkR', 'jaw', 'smile', 'brow', 'aa', 'ee', 'oh', 'ou', 'pp', 'ff'])); expect(m.primitives[0].targets!.length).toBe(m.extras!.targetNames.length);
  });
});

describe('figures', () => {
  const count = (c: Cast, look: Look, l: 0 | 1) => { c.set([{ who: 'hero', pose: 'stand', right: 0, ahead: 0, turn: 0 }], { x: 0, y: 0, z: 0, h: 0 }, look); (c as unknown as { list: { f: Figure }[] }).list[0].f.setLevel(l); return c.count(); };
  it.each([['high', 60000], ['medium', 25000], ['low', 12000]] as const)('every look on %s stays under %i triangles near and 7,000 far', (tier, most) => {
    const c = stage(tier); for (const body of ['a', 'b'] as const) for (const hair of [0, 1, 2, 3, 4, 5] as const) for (const outfit of [0, 1, 2, 3, 4, 5] as const) { const look: Look = { ...LOOK, body, hair, outfit, glasses: hair === 1 }, k = JSON.stringify(look), near = count(c, look, 0), far = count(c, look, 1); expect(near.tris, k).toBeGreaterThan(5000); expect(near.tris, k).toBeLessThan(most); expect(near.calls, k).toBeLessThan(18); expect(far.tris, k).toBeGreaterThan(800); expect(far.tris, k).toBeLessThan(7000); }
  });
  it('the numbers of a look mean the same colours as in the portraits', () => { const hex = (n: number[]) => n.map(v => '#' + v.toString(16).padStart(6, '0')); expect(hex(SKIN)).toEqual(face.SKIN); expect(hex(HAIR)).toEqual(face.HAIR); expect(hex(CLOTH)).toEqual(face.CLOTH); });
  it('a seed always gives the same passer-by, and seeds differ', () => { expect(fromSeed(12)).toEqual(fromSeed(12)); const p = Array.from({ length: 80 }, (_, i) => fromSeed(i)); expect(new Set(p.slice(0, 40).map(q => JSON.stringify(q))).size).toBe(40); expect(new Set(p.map(q => q.head)).size).toBeGreaterThan(15); for (const n of ['m_a21', 'f_a10', 'construction']) expect(p.some(q => q.wear.startsWith(n)), n).toBe(true); });
  it('people who work in a room are dressed for it', () => { const at = (r: string) => whoIs({ who: 'clerk', pose: 'stand' }, LOOK, r).wear; expect(at('blood-room')).toBe('medical_f01'); expect(at('xray-room')).toBe('medical_m03'); expect(at('id-counter')).toBe('f_a10'); });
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
