import { readFileSync, existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { buildCar, CAR_IDS } from '../src/render/models/vehicles';
import { pedestrianGeometry, trafficGeometry, TRAFFIC_KINDS, type PedVariant } from '../src/render/models/traffic';

const finite = (g: THREE.BufferGeometry) => { for (const [k, a] of Object.entries(g.attributes)) for (let i = 0; i < a.array.length; i++) if (!Number.isFinite(a.array[i])) return `${k}[${i}]`; return ''; };
const tris = (g: THREE.BufferGeometry) => g.index!.count / 3;
const size = (o: THREE.Object3D | THREE.BufferGeometry) => { const b = new THREE.Box3(); if (o instanceof THREE.Object3D) { o.updateMatrixWorld(true); b.setFromObject(o, true); } else b.setFromBufferAttribute(o.attributes.position as THREE.BufferAttribute); return { min: b.min, max: b.max, d: b.getSize(new THREE.Vector3()) }; };

describe('player cars', () => {
  it('has all seven', () => expect([...CAR_IDS].sort()).toEqual(['barq', 'jabal', 'mina', 'noor', 'sahra', 'saqr', 'wadi']));
  it.each(CAR_IDS)('%s is complete, finite and inside its budget', id => {
    const c = buildCar(id, '#b9bdc4'); let n = 0, calls = 0;
    c.root.traverse(o => { const g = (o as THREE.Mesh).geometry; if (g) { n += tris(g); calls++; expect(finite(g), o.name).toBe(''); } });
    expect(n).toBeLessThan(120_000); expect(calls).toBeLessThan(25);
    const s = size(c.root); expect(s.d.x).toBeGreaterThan(c.dims.length - 0.05); expect(s.d.x).toBeLessThan(c.dims.length + 0.25); expect(s.max.y).toBeLessThan(c.dims.height + 0.12); expect(Math.abs(s.min.y)).toBeLessThan(0.03);
    expect(c.wheels).toHaveLength(4); expect(c.wheels[0].position.z).toBeLessThan(0); expect(c.wheels[1].position.z).toBeGreaterThan(0); expect(c.wheels[0].position.x - c.wheels[2].position.x).toBeCloseTo(c.dims.wheelbase, 3);
    expect(c.eye.z).toBeLessThan(0); // left hand drive
    for (const m of Object.values(c.mirrors)) { const uv = m.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) { expect(uv.getX(i)).toBeGreaterThan(-1e-6); expect(uv.getX(i)).toBeLessThan(1 + 1e-6); } }
  });
  it.each(CAR_IDS)('%s door mirrors are not covered by their housing', id => {
    const c = buildCar(id, '#b9bdc4'), ray = new THREE.Raycaster(); c.root.updateMatrixWorld(true);
    for (const m of [c.mirrors.left, c.mirrors.right]) { const p = m.geometry.attributes.position, n = new THREE.Vector3(0, 0, 1).transformDirection(m.matrixWorld);
      for (let i = 0; i < p.count; i++) for (const k of [0, 0.4, 0.8, 0.95]) { const at = new THREE.Vector3().fromBufferAttribute(p, i).multiplyScalar(k).applyMatrix4(m.matrixWorld); ray.set(at.addScaledVector(n, 0.06), n.clone().negate()); expect(ray.intersectObject(c.root, true)[0]?.object.name).toBe(m.name); } }
  });
  it('sahra has the agreed size', () => { const { dims } = buildCar('sahra', '#ffffff'); expect(dims.length).toBeCloseTo(4.9, 2); expect(dims.width).toBeCloseTo(1.85, 2); expect(dims.height).toBeCloseTo(1.45, 2); expect(dims.wheelbase).toBeCloseTo(2.82, 2); });
});

describe('traffic', () => {
  it.each(TRAFFIC_KINDS)('%s', k => {
    const m = trafficGeometry(k);
    for (const g of [m.near, m.mid, m.far]) { expect(finite(g)).toBe(''); const p = g.attributes.aPart; for (let i = 0; i < p.count; i++) expect(Number.isInteger(p.getX(i)) && p.getX(i) >= 0 && p.getX(i) <= 8).toBe(true); expect(Math.abs(size(g).min.y)).toBeLessThan(0.06); }
    expect(tris(m.near)).toBeGreaterThan(1500); expect(tris(m.near)).toBeLessThan(9500); expect(tris(m.mid)).toBeLessThan(tris(m.near)); expect(tris(m.far)).toBeLessThan(150);
    // every light that road users read: head, tail and both indicators (a bicycle has no indicators)
    for (const g of [m.near, m.mid]) { const has = new Set(g.attributes.aPart.array); for (const p of k === 'cyclist' ? [3, 4] : [3, 4, 5, 6]) expect(has.has(p), `part ${p}`).toBe(true); }
    const d = size(m.near).d; expect(Math.abs(d.x - m.dims.length)).toBeLessThan(0.7); expect(d.y).toBeLessThan(m.dims.height + 0.25);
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
  it.each([...CAR_IDS, 'traffic', 'people'])('%s.glb is Draco compressed', id => {
    const b = readFileSync(at(id + '.glb')), json = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12))); expect(json.extensionsRequired).toContain('KHR_draco_mesh_compression');
    const names = new Set(json.nodes.map((n: { name: string }) => n.name)); if (CAR_IDS.includes(id)) for (const n of [id, 'body', 'paint', 'steering', 'wheelFL', 'mirrorCentre', 'wiper1']) expect(names.has(n), n).toBe(true); else if (id === 'traffic') for (const k of TRAFFIC_KINDS) for (const l of ['near', 'mid', 'far']) expect(names.has(`${k}_${l}`)).toBe(true);
  });
  it('traffic LODs are inside the shipped budget', () => {
    const b = readFileSync(at('traffic.glb')), j = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12))), n = (name: string) => { const m = j.nodes.find((q: { name: string }) => q.name === name).mesh; return j.meshes[m].primitives.reduce((t: number, p: { indices: number }) => t + j.accessors[p.indices].count / 3, 0); };
    for (const k of TRAFFIC_KINDS) { expect(n(k + '_near'), k).toBeLessThanOrEqual(4000); expect(n(k + '_near'), k).toBeGreaterThanOrEqual(1500); expect(n(k + '_mid'), k).toBeLessThanOrEqual(1500); expect(n(k + '_far'), k).toBeLessThan(150); }
  });
  it.each(CAR_IDS)('%s is inside the shipped budget', id => { const e = list.find(q => q.id === id)!; expect(e.tris).toBeLessThanOrEqual(120_000); expect(e.calls).toBeLessThan(25); });
});
