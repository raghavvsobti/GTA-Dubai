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
import { loadTile, loadWorld, square } from './util';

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
  it('have a step cycle, ways to stand, talk and sit, and a seat in or on a vehicle for both bodies', () => { const raw = readFileSync(W + 'steps.bin'); expect(raw.length).toBe(ROWS * BONES.length * 12 * 2); let end = 0; for (const b of 'ab') for (const c of ['drive', 'ride', 'walk', 'stand', 'phone', 'text', 'look', 'talk', 'listen', 'sit']) { const [at, n] = CLIPS[`${c}_${b}`]; expect(at).toBe(end); end = at + n + 1; } expect(end).toBe(ROWS); });
  it('all 24 stand on the ground at every step, and the foot on the ground goes back as fast as the person goes on', async () => {
    const [{ NodeIO }, { ALL_EXTENSIONS }, draco] = await Promise.all([import('@gltf-transform/core'), import('@gltf-transform/extensions'), import('draco3d' as string)]), io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await (draco as unknown as { default: { createDecoderModule(): Promise<unknown> } }).default.createDecoderModule() }), doc = await io.read(W + 'people.glb');
    const raw = readFileSync(W + 'steps.bin'), h = new Uint16Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)), M = Float32Array.from(h, v => THREE.DataUtils.fromHalfFloat(v)), out: string[] = [];
    for (let v = 0; v < WALKERS; v++) {
      const p = doc.getRoot().listNodes().find(n => n.getName() === `walker${v}_0`)!.getMesh()!.listPrimitives()[0], P = p.getAttribute('POSITION')!, B = p.getAttribute('_B')!, F = p.getAttribute('_M')!, feet: { p: number[]; b: number[] }[] = []; for (let i = 0; i < P.getCount(); i++) { const q = P.getElement(i, []), b = B.getElement(i, []), k = BONES[Math.floor(b[0] / 8)]; if (!F.getElement(i, [])[2] && /foot|toe/.test(k)) feet.push({ p: q, b }); }
      const at = (row: number, f: { p: number[]; b: number[] }) => { const w = f.b[2] / 255, o = [0, 0]; for (const [k, u] of [[Math.floor(f.b[0] / 8), w], [Math.floor(f.b[1] / 8), 1 - w]]) for (const c of [0, 1]) { const m = (row * BONES.length + k) * 12 + c * 4; o[c] += u * (M[m] * f.p[0] + M[m + 1] * f.p[1] + M[m + 2] * f.p[2] + M[m + 3]); } return o; };
      const [a, n, len] = CLIPS['walk_' + walkers.walkers[v][2]], low: number[] = [], slip: number[] = []; for (let f = 0; f < n; f++) { let y = 9, best = feet[0]; for (const q of feet) { const u = at(a + f, q); if (u[1] < y) { y = u[1]; best = q; } } low.push(y); slip.push((at(a + f + 1, best)[0] - at(a + f, best)[0]) * n / len); }
      const mean = slip.sort((x, y) => x - y)[n >> 1], lo = Math.min(...low), hi = Math.max(...low); if (lo < -.03 || hi > .035 || mean < -1.12 || mean > -.88) out.push(`${v} ${walkers.walkers[v][1]} ${lo.toFixed(3)} ${hi.toFixed(3)} ${mean.toFixed(2)}`);
    }
    expect(out).toEqual([]);
  }, 60000);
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

describe('people on a pavement', () => {
  const road = { id: 1, a: 1, b: 2, cls: 5, flags: 0, hw: 4, len: 600, o: [0], lanes: 2 } as never;
  /** A straight road along x at y = 500 with paving of this width on both sides. */
  const street = (list: Partial<Ped>[], wide = 2.5, items: number[][] = []) => {
    const lane = (a: number, b: number) => [Float32Array.from([0, a, 600, a, 600, b, 0, b])], tile = { key: '0_0', ox: 0, oy: 0, crossings: [], sidewalks: [lane(504, 504 + wide), lane(496 - wide, 496)], lamps: [], bus: [], signals: [] };
    const flat = { tiles: new Map([['0_0', tile]]), nodes: new Map(), edges: new Map([[1, road]]), edgesNear: () => [], buildingsNear: () => [], parked: { rev: 0, blocked: () => false, cars: () => [], each: (_: string, __: number, ___: number, ____: number, f: (t: unknown, d: Float32Array, o: number) => void) => { for (const q of items) f(tile, Float32Array.from(q), 0); } }, at: (_: unknown, __: number, s: number, lat: number) => ({ x: s, y: 500 - lat, z: 0, h: 0, o: 0 }), project: (_: unknown, x: number, y: number) => ({ s: x, lat: 500 - y, over: 0 }) }, k = new Walkers(flat as never, () => .5);
    k.peds = list.map(q => ({ x: q.s!, y: 500 - q.lat!, z: 0, h: 0, variant: 0, phase: 0, cross: null, e: road, to: 0, waitT: -1, last: null, own: .5, now: q.v!, still: 0, mate: null, slot: 0, bag: false, next: 1e9, want: Math.abs(q.lat!) - 4, think: 0, file: 0, held: 0, n: 0, ...q }) as Ped); return k;
  };
  const run = (k: Walkers, seconds: number, each: () => void) => { for (let i = 0; i < seconds * 15; i++) { k.step(1 / 15, { x: 300, y: 500, h: 0 }, 0, false, { clear: () => true }); each(); } }, gap = (a: Ped, b: Ped) => Math.hypot(a.x - b.x, a.y - b.y);
  it.each([[1, 2.5], [-1, 2.5], [1, 1.2], [-1, 1.2]])('two who meet pass with half a metre between them, side %i, %f m wide', (sd, wide) => {
    const k = street([{ s: 200, dir: 1, v: 1.3, lat: sd * (4 + wide / 2) }, { s: 240, dir: -1, v: 1.2, lat: sd * (4 + wide / 2) }], wide), [a, b] = k.peds; let near = 9; run(k, 40, () => { near = Math.min(near, gap(a, b)); }); expect(a.x).toBeGreaterThan(b.x + 10); expect(near).toBeGreaterThanOrEqual(.5);
  });
  it('a fast one keeps its distance behind a slow one, and goes past where there is room', () => {
    for (const wide of [1.1, 2.5]) { const k = street([{ s: 200, dir: 1, v: 1.6, lat: 4.6 }, { s: 204, dir: 1, v: 1, lat: 4.6 }], wide), [a, b] = k.peds; let near = 9, line = 9; run(k, 60, () => { near = Math.min(near, gap(a, b)); if (Math.abs(a.y - b.y) < .3) line = Math.min(line, gap(a, b)); }); expect(near).toBeGreaterThan(.5); expect(line).toBeGreaterThan(.8); if (wide > 2) expect(a.x).toBeGreaterThan(b.x + 5); }
  });
  it('three friends walk side by side, and one behind the other past a pot', () => {
    const k = street([{ s: 200, dir: 1, v: 1.1, lat: 5.9, n: 2 }, { s: 199, dir: 1, v: 1.1, lat: 5.2, slot: 1 }, { s: 198, dir: 1, v: 1.1, lat: 4.6, slot: 2 }], 2.5, [[230, 494, 0, 0, 1, 15, 0]]), [a, b, c] = k.peds; b.mate = c.mate = a; let near = 9, pot = 9, abreast = 0, n = 0; run(k, 50, () => { near = Math.min(near, gap(a, b), gap(b, c)); for (const q of [a, b, c]) pot = Math.min(pot, Math.hypot(q.x - 230, q.y - 494)); if (a.x > 208 && a.x < 220) { n++; if (Math.abs(a.x - c.x) < .4 && Math.abs(a.y - c.y) > 1.1) abreast++; } });
    expect(abreast / n).toBeGreaterThan(.9); expect(near).toBeGreaterThan(.45); expect(pot).toBeGreaterThan(.5 + .35); expect(Math.min(a.x, b.x, c.x)).toBeGreaterThan(240);
  });
  it.each([['Al Karama', 460, 330], ['Deira', -240, 2700], ['Dubai Marina', -15600, -17300]] as const)('five minutes in %s: nobody stuck, in a wall, on the road or in a pot; tracks, groups and people who stand', async (_, x, y) => {
    const w = new World(); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) await loadTile(`${Math.floor(x / 1000) + i}_${Math.floor(y / 1000) + j}`).then(t => w.add(t)).catch(() => {});
    let seed = 7; const k = new Walkers(w, () => (seed = (seed * 16807) % 2147483647) / 2147483647), was = new Map<Ped, [number, number, number]>(), bad: string[] = [], off: number[] = []; let n = 0, close = 0, still = 0, groups = 0, float = 0; const say = (what: string, q: Ped) => bad.push(`${what} ${q.x.toFixed(1)} ${q.y.toFixed(1)}`);
    for (let i = 0; i < 300 * 10; i++) {
      k.step(.1, { x, y, h: 0 }, 70, !i, { clear: () => true }); if (i % 10) continue;
      for (const q of k.peds) {
        n++; if (q.still > 0) still++; else if (q.mate || q.n) groups++; const o = was.get(q); if (!o || Math.hypot(q.x - o[0], q.y - o[1]) > 1) was.set(q, [q.x, q.y, i]); else if (i - o[2] > 200 && q.still <= 0) say('stuck', q); if (q.cross || q.seat) continue;
        if (Math.abs(q.z - w.at(q.e, 1, q.s, q.lat).z - .15) > .02) float++; if (!q.mate && q.still <= 0) off.push(Math.abs(q.lat) - q.e.hw);
        if (w.buildingsNear(q.x, q.y).some(({ t, b }) => inside(b.rings[0], q.x - t.ox, q.y - t.oy))) say('wall', q); for (const d of k.solids(q.x, q.y, 1)) if (Math.hypot(q.x - d.x, q.y - d.y) < d.r + .35 - .01) say('post ' + (d.r + .35 - Math.hypot(q.x - d.x, q.y - d.y)).toFixed(2), q);
        if (w.edgesNear(q.x, q.y).some(e => { if (e.cls > 7) return false; const p = w.project(e, q.x, q.y); return Math.abs(p.lat) < e.hw - .3 && p.s > .5 && p.s < e.len - .5 && Math.abs(w.at(e, 1, p.s, p.lat).z - q.z) < 2; })) say('road', q);
        for (const u of k.peds) if (u !== q && !u.cross && u.e === q.e && u.lat * q.lat > 0 && Math.hypot(u.x - q.x, u.y - q.y) < .45) { close++; }
      }
    }
    const mean = off.reduce((a, b) => a + b, 0) / off.length, spread = Math.sqrt(off.reduce((a, b) => a + (b - mean) ** 2, 0) / off.length);
    expect([...new Set(bad)].slice(0, 5)).toEqual([]); expect(n).toBeGreaterThan(5000); expect(close / n).toBeLessThan(.01); expect(still / n).toBeGreaterThan(.1); expect(still / n).toBeLessThan(.32); expect(groups / n).toBeGreaterThan(.2); expect(spread).toBeGreaterThan(.4); expect(float).toBe(0);
  }, 120000);
  it('cross a road without a light in bunches and leave the cars a gap between them', async () => {
    const w = await loadWorld(square(-1, -1, 1, 1)); const lit = new Set<number>(); for (const t of w.tiles.values()) for (const g of t.signals) for (const a of g.ap) lit.add(a.edge);
    let seed = 3; const k = new Walkers(w, () => (seed = (seed * 16807) % 2147483647) / 2147483647), on = new Map<object, { from: number; last: number }>(), had = new Set<Ped>(), bad: string[] = []; let starts = 0;
    for (let i = 0; i < 300 * 10; i++) {
      k.step(.1, { x: 471, y: 333, h: 0 }, 110, !i, { clear: () => true }); const t = i / 10, now = new Set<Ped>();
      for (const q of k.peds) if (q.cross && q.waitT < 0 && !lit.has(q.cross.edge)) { now.add(q); const f = on.get(q.cross); if (!had.has(q)) { starts++; if (!f) on.set(q.cross, { from: t, last: t }); else if (t - f.last > 1) { if (t - f.last < 8.8) bad.push(`gap of ${(t - f.last).toFixed(1)} s`); f.from = t; } else if (t - f.from > 3.3) bad.push(`steps out ${(t - f.from).toFixed(1)} s after the first`); } on.get(q.cross)!.last = t; }
      had.clear(); for (const q of now) had.add(q);
    }
    expect(starts).toBeGreaterThan(8); expect(bad).toEqual([]);
  }, 120000);
});
