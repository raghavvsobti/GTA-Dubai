import { existsSync, readdirSync, statSync } from 'node:fs';
import { NodeIO, type Document, type Node } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
// @ts-expect-error the package has no types
import draco3d from 'draco3d';
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { ROOM_SIZE } from '../src/core/roomSize';
import { homes, homeView } from '../src/game/life';
import { SCRIPT } from '../src/game/story/script';
import type { CastMember, RoomId } from '../src/game/story/types';

const MODELS = 'public/assets/models/', PICS = 'public/assets/rooms/', MB = 1024 * 1024, SIDE = { low: 1024, medium: 2048, high: 4096 } as const, LIMIT = { low: 3, medium: 8, high: 12 } as const;
const IDS = readdirSync(MODELS).filter(f => f.startsWith('room_') && f.endsWith('.glb')).map(f => f.slice(5, -4) as RoomId).sort();
type V = [number, number, number];
interface Mark { box: number[]; side?: number; light: string[] }
interface Loaded { doc: Document; node(n: string): Node | undefined; at(n: Node): V; heading(n: Node): number; mark: Mark; solid: THREE.Mesh[] }
const all = new Map<RoomId, Loaded>();

beforeAll(async () => {
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule() });
  for (const id of IDS) {
    const doc = await io.read(`${MODELS}room_${id}.glb`), nodes = doc.getRoot().listNodes(), node = (n: string) => nodes.find(q => q.getName() === n), solid: THREE.Mesh[] = [];
    for (const n of nodes) for (const p of n.getMesh()?.listPrimitives() ?? []) {
      if (/^(glass|emit|view)/.test(p.getMaterial()?.getName() ?? '')) continue; const g = new THREE.BufferGeometry(), a = p.getAttribute('POSITION')!, k = p.getIndices()!, xyz = new Float32Array(a.getCount() * 3), q: V = [0, 0, 0]; for (let i = 0; i < a.getCount(); i++) { a.getElement(i, q); xyz.set(q, i * 3); }
      g.setAttribute('position', new THREE.BufferAttribute(xyz, 3)); g.setIndex(Array.from(k.getArray()!)); g.applyMatrix4(new THREE.Matrix4().fromArray(n.getWorldMatrix())); g.computeBoundingSphere(); g.computeBoundingBox(); solid.push(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))); solid.at(-1)!.name = n.getName(); solid.at(-1)!.userData.both = p.getMaterial()?.getDoubleSided();
    }
    // room coordinates: x east, y north, z up
    all.set(id, { doc, node, solid, mark: node('mark')?.getExtras() as unknown as Mark, at: n => { const t = n.getWorldTranslation(); return [t[0], -t[2], t[1]]; }, heading: n => { const m = n.getWorldMatrix(); return Math.atan2(-m[2], m[0]); } });
  }
}, 60000);

/** Pictures that one tier loads, the same way as src/render/rooms.ts. */
function files(id: RoomId, tier: keyof typeof SIDE) {
  const r = all.get(id)!, out = new Set([`${MODELS}room_${id}.glb`, `${PICS}${Math.min(SIDE[tier], r.mark.side ?? 4096)}/${id}_${r.mark.light[0]}.webp`]);
  for (const m of r.doc.getRoot().listMaterials()) { const i = m.getExtras() as { set?: string; pic?: string; max?: number }; if (i.set) for (const k of ['albedo', 'nra']) out.add(`${PICS}${Math.min(SIDE[tier], i.max ?? 4096)}/${i.set}_${k}.ktx2`); if (i.pic) out.add(`${PICS}${Math.min(SIDE[tier], i.max ?? 2048)}/${i.pic}.webp`); }
  return [...out];
}

it('has rooms for the papers', () => { for (const id of ['blood-room', 'xray-room', 'id-counter'] as const) expect(IDS).toContain(id); });
describe.each(IDS)('room %s', id => {
  const R = () => all.get(id)!;
  it('has a mark, three cameras and its size in the table', () => {
    const r = R(); for (const n of ['mark', 'cam_a', 'cam_b', 'cam_c']) expect(r.node(n), n).toBeDefined(); const b = r.mark.box, size = [b[3] - b[0], b[4] - b[1], b[5] - b[2]]; ROOM_SIZE[id]!.forEach((v, i) => expect(v).toBeCloseTo(size[i], 2));
  });
  it('keeps the mark and all cameras inside', () => {
    const r = R(), b = r.mark.box, inside = (p: V, d: number) => p.every((v, i) => v >= b[i] + (i === 2 && d === .3 ? -.001 : d) && v <= b[i + 3] - d); expect(inside(r.at(r.node('mark')!), .3)).toBe(true);
    for (const n of r.doc.getRoot().listNodes()) if (n.getName().startsWith('cam_')) { const e = n.getExtras() as { aim: V; fov: number }; expect(inside(r.at(n), .05), n.getName()).toBe(true); expect(e.aim).toHaveLength(3); expect(e.fov).toBeGreaterThan(20); expect(e.fov).toBeLessThan(80); }
  });
  it.each(['low', 'medium', 'high'] as const)('has all files on %s and stays small', tier => { const f = files(id, tier); for (const p of f) expect(existsSync(p), p).toBe(true); expect(f.reduce((s, p) => s + statSync(p).size, 0) / MB).toBeLessThan(LIMIT[tier]); });
  it('shows the people: nothing stands between a camera and a face', () => {
    const r = R(), m = r.at(r.node('mark')!), h = r.heading(r.node('mark')!), c = Math.cos(h), s = Math.sin(h), ray = new THREE.Raycaster(), y = (p: V) => new THREE.Vector3(p[0], p[2], -p[1]);
    for (const beat of SCRIPT.beats) { if (!('room' in beat) || beat.room !== id || !beat.cast) continue;
      const place = (q: CastMember): V => { const g = r.node(`go_start_${q.who}`); if (g) { const p = r.at(g); return [p[0], p[1], m[2] + (g.getExtras().pose === 'sit' ? 1.15 : 1.58)]; } return [m[0] + c * q.ahead + s * q.right, m[1] + s * q.ahead - c * q.right, m[2] + (q.pose === 'sit' ? 1.15 : 1.58)]; };
      for (const [cam, who] of [['a', beat.cast.filter(q => q.who !== 'extra')], ['b', beat.cast.filter(q => q.who === 'hero')], ['c', beat.cast.filter(q => q.who !== 'hero' && q.who !== 'extra').slice(0, 1)]] as const) for (const q of who) {
        const n = r.node('cam_' + cam)!, e = n.getExtras() as unknown as { aim: V; fov: number }, from = y(r.at(n)), to = y(place(q)), d = to.clone().sub(from), L = d.length(); ray.set(from, d.normalize()); ray.far = L - .3; ray.near = .02; const hit = ray.intersectObjects(r.solid, false)[0]; expect(hit?.object.name, `${beat.id}: camera ${cam}, ${q.who}`).toBeUndefined();
        // and the face is in the picture on a wide screen
        const v = new THREE.PerspectiveCamera(e.fov, 16 / 9, .1, 100); v.position.copy(from); v.lookAt(y(e.aim)); v.updateMatrixWorld(); const p = to.clone().project(v); expect(Math.max(Math.abs(p.x), Math.abs(p.y)), `${beat.id}: camera ${cam} shows ${q.who}`).toBeLessThan(.96);
      }
    }
  });
  it.runIf(['medical-hall', 'blood-room', 'xray-room', 'id-counter'].includes(id))('has no surface that is inside out', () => {
    const r = R(), ray = new THREE.Raycaster(), y = (p: V) => new THREE.Vector3(p[0], p[2], -p[1]), wrong = new Map<string, number>(); let looks = 0;
    for (const n of ['a', 'b', 'c'].map(k => r.node('cam_' + k)!)) { const e = n.getExtras() as unknown as { aim: V; fov: number }, v = new THREE.PerspectiveCamera(e.fov, 16 / 9, .05, 100); v.position.copy(y(r.at(n))); v.lookAt(y(e.aim)); v.updateMatrixWorld();
      for (let i = 0; i < 12; i++) for (let j = 0; j < 7; j++) { ray.setFromCamera(new THREE.Vector2(i / 5.5 - 1, j / 3 - 1).multiplyScalar(.97), v); const h = ray.intersectObjects(r.solid, false)[0]; if (!h) continue; looks++; if (!h.object.userData.both && h.face!.normal.dot(ray.ray.direction) > 0) wrong.set(h.object.name, (wrong.get(h.object.name) ?? 0) + 1); } }
    expect(looks).toBeGreaterThan(150); for (const [n, k] of wrong) expect(k, n).toBeLessThan(3);
  }, 60000);
  it('shows the hands of a step above the buttons of the game', () => {
    const r = R(), y = (p: V) => new THREE.Vector3(p[0], p[2], -p[1]);
    for (const n of r.doc.getRoot().listNodes()) { const q = n.getExtras() as { step?: string; who?: string }, cam = n.getName().startsWith('hand_') && r.node('cam_' + q.step); if (!cam || q.who !== 'hero') continue;
      const e = cam.getExtras() as unknown as { aim: V; fov: number }, v = new THREE.PerspectiveCamera(e.fov, 16 / 9, .05, 100); v.position.copy(y(r.at(cam))); v.lookAt(y(e.aim)); v.updateMatrixWorld(); const p = y(r.at(n)).project(v); expect(p.z, n.getName()).toBeLessThan(1); expect(Math.abs(p.x), n.getName()).toBeLessThan(1); expect(p.y, n.getName()).toBeLessThan(.86); expect(p.y, n.getName()).toBeGreaterThan(-.52); }
  });
});

/** The way up: five homes, each larger than the one before, with the same things of the hero inside. */
describe('the five homes', () => {
  const HOMES = (['partition', 'studio', 'onebed', 'twobed', 'penthouse'] as const).filter(id => IDS.includes(id)), mats = (id: RoomId) => all.get(id)!.doc.getRoot().listMaterials().map(m => ({ name: m.getName(), ...(m.getExtras() as { set?: string; pic?: string }) }));
  it('grow from the partition to the penthouse', () => { const floor = HOMES.map(id => ROOM_SIZE[id]![0] * ROOM_SIZE[id]![1]); expect(HOMES.length).toBeGreaterThan(0); floor.forEach((a, i) => { if (i) expect(a, HOMES[i]).toBeGreaterThan(floor[i - 1]); }); });
  it('have light for the day and the evening', () => { for (const id of HOMES) { expect(all.get(id)!.mark.light, id).toEqual(['day', 'night']); const n = mats(id).map(m => m.name).join(' '); expect(n, id).toMatch(/(emit|view)_day/); expect(n, id).toMatch(/emit_night/); } });
  it('keep the family picture with the hero', () => { for (const id of HOMES) expect(mats(id).some(m => m.pic === 'homes_print'), id).toBe(true); });
  it('show the district of the home behind the glass, by day and by night', () => {
    for (const id of HOMES) if (id !== 'partition') for (const t of ['day', 'night']) expect(mats(id).some(m => m.name === `view_${t}_city` && m.pic?.startsWith('homes_') && m.pic.endsWith(`_${t}`)), `${id} ${t}`).toBe(true);
    for (const h of homes()) { const v = homeView(h.id); if (h.room === 'partition') { expect(v, h.id).toBe(''); continue; } expect(v, h.id).not.toBe(''); for (const n of [1024, 2048, 4096]) for (const t of ['day', 'night']) expect(existsSync(`${PICS}${n}/homes_${v}_${t}.webp`), `${n} ${v} ${t}`).toBe(true); }
  });
  it('have a seat and a place at the window for the player', () => { for (const id of HOMES) for (const s of ['sit', 'stand']) { const n = all.get(id)!.node(`go_home-${s}_hero`); expect(n, `${id} ${s}`).toBeDefined(); const p = all.get(id)!.at(n!), b = all.get(id)!.mark.box; expect(p[0] > b[0] && p[0] < b[3] && p[1] > b[1] && p[1] < b[4], `${id} ${s}`).toBe(true); } });
  it('are light enough to draw', () => { for (const id of HOMES) { let tris = 0, calls = 0; for (const n of all.get(id)!.doc.getRoot().listNodes()) for (const p of n.getMesh()?.listPrimitives() ?? []) { calls++; tris += p.getIndices()!.getCount() / 3; } expect(tris, id).toBeLessThan(350000); expect(calls, id).toBeLessThan(45); } });
});
