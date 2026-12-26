import { readFileSync, statSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { LOOK, type Who } from '../src/game/story/types';
import { whoIs } from '../src/render/castPeople';
import { BONES, choose, CLIPS, Crowd, MIDDLE, NEAR, outfit, ROWS, WALKERS, WEAR, type Walker } from '../src/render/models/peds';
import walkers from '../src/render/walkers.json';
import { Walkers, type Ped } from '../src/core/walkers';
import { World } from '../src/core/world';
import { inside } from '../src/core/vehicle';
import { loadTile } from './util';

const DIR = 'public/assets/models/', KB = 1024;
interface Gltf { nodes: { name: string; mesh?: number; children?: number[]; translation?: number[] }[]; meshes: { name: string; extras?: { targetNames: string[] }; primitives: { attributes: Record<string, number>; indices: number; targets?: unknown[] }[] }[]; accessors: { count: number }[]; skins?: { name: string; joints: number[] }[]; animations: { name: string }[]; images?: { mimeType: string; name?: string }[]; extensionsUsed: string[] }
const read = (f: string): Gltf => { const b = readFileSync(DIR + f); expect(b.toString('ascii', 0, 4)).toBe('glTF'); return JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12))) as Gltf; };
const people = read('walkers/people.glb'), WHO: Who[] = ['friend', 'hr', 'agent', 'instructor', 'examiner', 'clerk', 'driver', 'family'];
const tris = (g: Gltf, n: string) => { const m = g.nodes.find(q => q.name === n)?.mesh; return m === undefined ? 0 : g.accessors[g.meshes[m].primitives[0].indices].count / 3; };

describe('the people of the streets', () => {
  const W = DIR + 'walkers/';
  it('are 24 different figures, half of them women, in three levels under 4 MB, and 1.8 MB on a phone', () => {
    expect(WALKERS).toBeGreaterThanOrEqual(20); expect(new Set(walkers.walkers.map(w => w.join())).size).toBe(WALKERS); expect(walkers.walkers.filter(w => w[2] === 'b').length).toBeGreaterThanOrEqual(WALKERS * .4);
    const kb = (f: string) => statSync(W + f).size / KB, both = kb('people.glb') + kb('steps.bin'); expect(both + kb('people.ktx2')).toBeLessThan(4 * KB); expect(both + kb('people_small.ktx2')).toBeLessThan(1.8 * KB); expect(people.extensionsUsed).toContain('KHR_draco_mesh_compression');
    for (let i = 0; i < WALKERS; i++) { const [a, b, c] = [0, 1, 2].map(l => tris(people, `walker${i}_${l}`)); expect(a).toBeGreaterThan(2500); expect(a).toBeLessThanOrEqual(4300); expect(b).toBeLessThan(1400); expect(b).toBeGreaterThan(700); expect(c).toBeLessThan(700); expect(c).toBeGreaterThan(150); }
  });
  it('have a step cycle, four ways to stand and a seat in or on a vehicle for both bodies', () => { const raw = readFileSync(W + 'steps.bin'); expect(raw.length).toBe(ROWS * BONES.length * 12 * 2); let end = 0; for (const b of 'ab') for (const c of ['drive', 'ride', 'walk', 'stand', 'phone', 'text', 'look']) { const [at, n] = CLIPS[`${c}_${b}`]; expect(at).toBe(end); end = at + n + 1; } expect(end).toBe(ROWS); });
  it('step without sliding: one cycle covers what the simulation walks in it', () => { for (const b of 'ab') expect(CLIPS['walk_' + b][2] * 4.4 / (2 * Math.PI)).toBeCloseTo(1, 1); });
  it('look along +x and end the cycle where it began', () => {
    const raw = readFileSync(W + 'steps.bin'), h = new Uint16Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)), at = (row: number, bone: number, k: number) => THREE.DataUtils.fromHalfFloat(h[(row * BONES.length + bone) * 12 + k]), head = BONES.indexOf('head');
    for (const b of 'ab') { const [a, n] = CLIPS['walk_' + b]; for (let k = 0; k < 12; k++) expect(at(a, head, k)).toBeCloseTo(at(a + n, head, k), 2); expect(at(a, head, 2)).toBeGreaterThan(.8); expect(at(a, head, 5)).toBeGreaterThan(.85); expect(at(a, head, 8)).toBeLessThan(-.0 + .5); }
  });
  it('have clothes for every body, no builder in a dyed vest', () => { for (const w of walkers.walkers) expect(WEAR, w[1]).toHaveProperty(w[1]); const v = walkers.walkers.findIndex(w => w[1].startsWith('construction')); for (let s = 0; s < 1; s += .1) expect(outfit(v, s).top[0]).toBe(-1); const top = new Set(Array.from({ length: 40 }, (_, i) => outfit(3, i / 40).top.join())); expect(top.size).toBeGreaterThan(4); });
  it('no head of a person with a name walks past, apart from the headscarf and headdress ones', () => { const cloth = ['m_a21', 'm_a19', 'm_a15', 'f_a10', 'f_a06'], own = WHO.map(who => whoIs({ who, pose: 'stand' }, LOOK).head).filter(h => !cloth.includes(h)); expect(own.length).toBeGreaterThan(3); for (const w of walkers.walkers) expect(own, w[0]).not.toContain(w[0]); });
  it.each([false, true])('at most one in ten is a builder on a busy pavement, none in a souk, few twins side by side, phone %s', low => {
    let n = 0, all = 0, crew = 0, twins = 0; for (let t = 0; t < 20; t++) { const own = new Map<Walker, number>(), list = Array.from({ length: 70 }, (_, i) => ({ x: (i * 37 + t * 11) % 300, y: i % 2 * 14, z: 0, h: 0, v: 1.2, phase: 0, variant: 0 }) as Walker); for (const p of list) { const [, v] = choose(p, list, q => own.get(q), low, () => n++); all++; if (walkers.walkers[v][1].startsWith('construction')) crew++; if (list.some(q => q !== p && own.get(q) === v && Math.hypot(q.x - p.x, q.y - p.y) < 14)) twins++; own.set(p, v); expect(walkers.walkers[choose({ ...p, shop: true }, list, q => own.get(q), low, () => n++)[1]][1]).not.toMatch(/^construction/); } }
    expect(crew / all).toBeLessThan(.1); expect(twins / all).toBeLessThan(.02);
  });
  it('load only when somebody is near', () => { const c = new Crowd(); expect(c.ready || c.coming).toBe(false); c.update([], new THREE.Vector3(), () => new THREE.Matrix4()); expect(c.coming).toBe(false); expect(NEAR).toBeLessThan(MIDDLE); void ({} as Walker); });
});

describe('people who meet on a pavement', () => {
  const road = { id: 1, a: 1, b: 2, cls: 5, flags: 0, hw: 4, len: 600, o: [0], lanes: 2 } as never;
  const street = (list: Partial<Ped>[]) => {
    const flat = { tiles: new Map(), nodes: new Map(), edges: new Map([[1, road]]), edgesNear: () => [], buildingsNear: () => [], parked: { blocked: () => false }, at: (_: unknown, __: number, s: number, lat: number) => ({ x: s, y: lat, z: 0, h: 0, o: 0 }) }, k = new Walkers(flat as never, () => .5);
    k.peds = list.map(q => ({ x: q.s!, y: q.lat!, z: 0, h: 0, variant: 0, phase: 0, cross: null, e: road, to: 0, waitT: -1, last: null, own: .25, now: q.v!, ...q }) as Ped); return k;
  };
  const run = (k: Walkers, seconds: number, each: () => void) => { for (let i = 0; i < seconds * 15; i++) { k.step(1 / 15, { x: 300, y: 0, h: 0 }, 0, false, { clear: () => true }); each(); } };
  it.each([1, -1])('pass each other with half a metre between them, side %i', sd => {
    const k = street([{ s: 200, dir: 1, v: 1.3, lat: sd * 5.4 + .25 }, { s: 240, dir: -1, v: 1.2, lat: sd * 5.4 - .25 }]), [a, b] = k.peds; let near = 9; run(k, 40, () => { near = Math.min(near, Math.hypot(a.x - b.x, a.y - b.y)); }); expect(a.x).toBeGreaterThan(b.x); expect(near).toBeGreaterThanOrEqual(.499);
    expect(Math.sign(a.y - sd * 5.4)).toBe(1); expect(Math.sign(b.y - sd * 5.4)).toBe(-1);
  });
  it('a fast one stays behind two slow ones', () => { const k = street([{ s: 200, dir: 1, v: 1.6, lat: 5.65 }, { s: 204, dir: 1, v: 1.3, lat: 5.65 }, { s: 206, dir: 1, v: 1.1, lat: 5.65 }]), [a, b, c] = k.peds; let near = 9; run(k, 60, () => { near = Math.min(near, b.x - a.x, c.x - b.x); }); expect(near).toBeGreaterThan(.8); expect(a.x).toBeGreaterThan(262); });
  it.each([['Al Karama', 460, 330], ['Dubai Marina', -15600, -17300]] as const)('nobody stands still for long, on the carriageway or in a wall: %s', async (_, x, y) => {
    const w = new World(); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) await loadTile(`${Math.floor(x / 1000) + i}_${Math.floor(y / 1000) + j}`).then(t => w.add(t)).catch(() => {});
    let seed = 7; const k = new Walkers(w, () => (seed = (seed * 16807) % 2147483647) / 2147483647), was = new Map<Ped, [number, number, number]>(), bad: string[] = []; let n = 0, close = 0, pairs = 0;
    for (let i = 0; i < 300 * 10; i++) {
      k.step(.1, { x, y, h: 0 }, 70, !i, { clear: () => true }); if (i % 10) continue;
      for (const q of k.peds) {
        n++; const o = was.get(q); if (!o || Math.hypot(q.x - o[0], q.y - o[1]) > 1) was.set(q, [q.x, q.y, i]); else if (i - o[2] > 200) bad.push(`stuck ${q.x.toFixed(1)} ${q.y.toFixed(1)}`); if (q.cross) continue;
        if (w.buildingsNear(q.x, q.y).some(({ t, b }) => inside(b.rings[0], q.x - t.ox, q.y - t.oy))) bad.push(`wall ${q.x.toFixed(1)} ${q.y.toFixed(1)}`);
        if (w.edgesNear(q.x, q.y).some(e => { if (e.cls > 7) return false; const p = w.project(e, q.x, q.y); return Math.abs(p.lat) < e.hw - .3 && p.s > .5 && p.s < e.len - .5 && Math.abs(w.at(e, 1, p.s, p.lat).z - q.z) < 2; })) bad.push(`road ${q.x.toFixed(1)} ${q.y.toFixed(1)}`);
        for (const u of k.peds) if (u !== q && !u.cross && u.e === q.e && u.lat * q.lat > 0) { pairs++; if (Math.hypot(u.x - q.x, u.y - q.y) < .45) close++; }
      }
    }
    expect(close / n).toBeLessThan(.01); expect([...new Set(bad)].slice(0, 5)).toEqual([]); expect(n).toBeGreaterThan(5000);
  }, 120000);
});
