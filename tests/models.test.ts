import { readFileSync, existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import data from '../data/vehicles.json';
import heavy from '../data/vehicles_heavy.json';
import { buildCar, CAR_IDS } from '../src/render/models/vehicles';
import { HEAVY } from '../src/render/models/heavy';
import { carLods } from '../src/render/models/lods';
import { REAL } from '../src/render/models/cars';
import { pedestrianGeometry, type PedVariant } from '../src/render/models/traffic';

const finite = (g: THREE.BufferGeometry) => { for (const [k, a] of Object.entries(g.attributes)) for (let i = 0; i < a.array.length; i++) if (!Number.isFinite(a.array[i])) return `${k}[${i}]`; return ''; };
const tris = (g: THREE.BufferGeometry) => g.index!.count / 3;
const size = (o: THREE.Object3D | THREE.BufferGeometry) => { const b = new THREE.Box3(); if (o instanceof THREE.Object3D) { o.updateMatrixWorld(true); b.setFromObject(o, true); } else b.setFromBufferAttribute(o.attributes.position as THREE.BufferAttribute); return { min: b.min, max: b.max, d: b.getSize(new THREE.Vector3()) }; };

/** Cars the player drives or rides in, and the rows with the size of all cars on our bodies. */
const PLAYER = [...CAR_IDS, 'taxi_camry', 'school_car'], LIGHT = { ...REAL, ...HEAVY }, ROWS = [...data.models, ...heavy.models.filter(m => m.id in HEAVY)];

describe('player cars', () => {
  const built = new Map<string, ReturnType<typeof buildCar>>(), make = (id: string) => built.get(id) ?? built.set(id, buildCar(id, '#b9bdc4')).get(id)!;
  it('has a body for every car in the data file', () => expect([...CAR_IDS].sort()).toEqual(data.models.map(m => m.id).sort()));
  it.each(PLAYER)('%s is complete, finite and inside its budget', id => {
    const c = make(id); let n = 0, calls = 0;
    c.root.traverse(o => { const g = (o as THREE.Mesh).geometry; if (g) { n += tris(g); calls++; expect(finite(g), o.name).toBe(''); } });
    expect(n).toBeLessThan(120_000); expect(calls).toBeLessThan(25);
    const s = size(c.root); expect(s.d.x).toBeGreaterThan(c.dims.length - 0.05); expect(s.d.x).toBeLessThan(c.dims.length + 0.25); expect(s.max.y).toBeLessThan(c.dims.height + (id === 'taxi_camry' ? 0.25 : 0.12)); expect(Math.abs(s.min.y)).toBeLessThan(0.03);
    expect(c.wheels).toHaveLength(4); expect(c.wheels[0].position.z).toBeLessThan(0); expect(c.wheels[1].position.z).toBeGreaterThan(0); expect(c.wheels[0].position.x - c.wheels[2].position.x).toBeCloseTo(c.dims.wheelbase, 3);
    expect(c.eye.z).toBeLessThan(0); // left hand drive
    for (const m of Object.values(c.mirrors)) { const uv = m.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) { expect(uv.getX(i)).toBeGreaterThan(-1e-6); expect(uv.getX(i)).toBeLessThan(1 + 1e-6); } }
  });
  it.each(PLAYER)('%s door mirrors are not covered by their housing', id => {
    const c = make(id), ray = new THREE.Raycaster(); c.root.updateMatrixWorld(true);
    for (const m of [c.mirrors.left, c.mirrors.right]) { const p = m.geometry.attributes.position, n = new THREE.Vector3(0, 0, 1).transformDirection(m.matrixWorld);
      for (let i = 0; i < p.count; i++) for (const k of [0, 0.4, 0.8, 0.95]) { const at = new THREE.Vector3().fromBufferAttribute(p, i).multiplyScalar(k).applyMatrix4(m.matrixWorld); ray.set(at.addScaledVector(n, 0.06), n.clone().negate()); expect(ray.intersectObject(c.root, true)[0]?.object.name).toBe(m.name); } }
  });
  it.each(data.models)('$id has the published size', m => { const { dims } = make(m.id); expect(dims.length).toBeCloseTo(m.len, 2); expect(Math.abs(dims.width - m.wid)).toBeLessThan(.03); expect(dims.height).toBeCloseTo(m.h, 2); expect(dims.wheelbase).toBeCloseTo(m.wheelbase, 2); expect(dims.wheelRadius).toBeCloseTo(m.wheelR, 3); });
});

describe('traffic and parked cars', () => {
  it.each(Object.keys(LIGHT))('%s', id => {
    const m = carLods(LIGHT[id]()), row = ROWS.find(q => q.id === id)!;
    for (const g of [m.near, m.mid, m.far, m.glass]) { expect(finite(g)).toBe(''); const p = g.attributes.aPart; for (let i = 0; i < p.count; i++) expect(Number.isInteger(p.getX(i)) && p.getX(i) >= 0 && p.getX(i) <= 10).toBe(true); }
    for (const g of [m.near, m.mid, m.far]) expect(Math.abs(size(g).min.y)).toBeLessThan(0.06);
    expect(tris(m.near)).toBeGreaterThan(1500); expect(tris(m.near)).toBeLessThan(12_000); expect(tris(m.mid)).toBeLessThan(tris(m.near)); expect(tris(m.far)).toBeLessThan(250);
    // every light that road users read: head, tail and both indicators
    for (const g of [m.near, m.mid, m.far]) { const has = new Set(g.attributes.aPart.array); for (const p of [3, 4, 5, 6]) expect(has.has(p), `part ${p}`).toBe(true); }
    const d = size(m.near).d; expect(Math.abs(d.x - row.len)).toBeLessThan(0.3); expect(d.y).toBeLessThan(row.h + (id === 'taxi_camry' ? 0.25 : 0.12)); // the taxi row leaves out the roof sign
  });
});

describe('people', () => {
  it.each([0, 1, 2, 3] as PedVariant[])('variant %i', v => {
    const g = pedestrianGeometry(v), s = size(g); expect(finite(g)).toBe(''); expect(tris(g)).toBeLessThan(600); expect(s.max.y).toBeGreaterThan(1.6); expect(s.max.y).toBeLessThan(1.9);
    const w = g.attributes.aSwing.array as Float32Array; expect(Math.min(...w)).toBeGreaterThanOrEqual(-1); expect(Math.max(...w)).toBeLessThanOrEqual(1); expect(Math.min(...w)).toBeLessThan(0); expect(Math.max(...w)).toBeGreaterThan(0);
  });
});

describe('shipped files', () => {
  const at = (f: string) => new URL(`../public/assets/models/${f}`, import.meta.url), list = existsSync(at('manifest.json')) ? JSON.parse(readFileSync(at('manifest.json'), 'utf8')) as { id: string; tris: number; calls: number }[] : [];
  it.each([...PLAYER, 'traffic_cars', 'walkers/people'])('%s.glb is Draco compressed', id => {
    const b = readFileSync(at(id + '.glb')), json = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12))); expect(json.extensionsRequired).toContain('KHR_draco_mesh_compression');
    const names = new Set(json.nodes.map((n: { name: string }) => n.name)); if (PLAYER.includes(id)) for (const n of [id, 'body', 'paint', 'steering', 'wheelFL', 'mirrorCentre', 'wiper1']) expect(names.has(n), n).toBe(true); else if (id === 'traffic_cars') for (const k of Object.keys(LIGHT)) for (const l of ['near', 'mid', 'far', 'glass']) expect(names.has(`${k}_${l}`)).toBe(true);
  });
  it('traffic LODs are inside the shipped budget', () => {
    const b = readFileSync(at('traffic_cars.glb')), j = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12))), n = (name: string) => { const m = j.nodes.find((q: { name: string }) => q.name === name).mesh; return j.meshes[m].primitives.reduce((t: number, p: { indices: number }) => t + j.accessors[p.indices].count / 3, 0); };
    // 12,000 / 3,000 / 600 since the bodies with their own panels (docs/VEHICLES.md)
    for (const k of Object.keys(LIGHT)) { expect(n(k + '_near') + n(k + '_glass'), k).toBeLessThanOrEqual(12_000); expect(n(k + '_near'), k).toBeGreaterThanOrEqual(3000); expect(n(k + '_mid'), k).toBeLessThanOrEqual(3000); expect(n(k + '_far'), k).toBeLessThan(600); }
  });
  it('the bodies made of panels for traffic close by have the published size and stay inside their budget', () => {
    const b = readFileSync(at('traffic_close.glb')), j = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12))), g = (name: string) => { const p = j.meshes[j.nodes.find((q: { name: string }) => q.name === name).mesh].primitives; expect(p).toHaveLength(1); const a = j.accessors[p[0].attributes.POSITION]; return { n: j.accessors[p[0].indices].count / 3, min: a.min as number[], max: a.max as number[] }; };
    for (const k of ['gclass', 'lc300', 'patrol', 'police_lc', 'fortuner', 'yukon', 'f150', 'hilux', 'tucson', 'sportage', 'pajero', 'jetour', 'lx600', 'x5', 'rangerover', 'defence_pickup', 'camry', 'taxi_camry', 'police_camry', 'corolla', 'civic', 'sunny', 'mustang', 'p911', 'sclass', 'modely', 'mini', 'school_car']) { const c = g(k + '_close'), row = ROWS.find(q => q.id === k)!; expect(c.n + g(k + '_pane').n, k).toBeLessThanOrEqual(57_000); expect(Math.abs(c.max[0] - c.min[0] - row.len), k).toBeLessThan(.06); expect(Math.abs(c.min[1]), k).toBeLessThan(.03); expect(c.max[1], k).toBeLessThan(row.h + (k === 'taxi_camry' ? .25 : .12)); }
  });
  it.each(PLAYER)('%s is inside the shipped budget', id => { const e = list.find(q => q.id === id)!; expect(e.tris).toBeLessThanOrEqual(120_000); expect(e.calls).toBeLessThan(25); expect(readFileSync(at(id + '.glb')).length).toBeLessThan(1_500_000); });
});
