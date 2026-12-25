import { readFileSync, readdirSync, statSync } from 'node:fs';
import { NodeIO, type Document, type Primitive } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
// @ts-ignore the package ships no types
import draco3d from 'draco3d';
import * as THREE from 'three';
import { describe, expect, test } from 'vitest';
import { fallbackProp, PROP_IDS, SIGNAL_LAMPS } from '../src/render/models/props';
import { fallbackLandmark, LANDMARK_IDS } from '../src/render/models/landmarks';

const dir = new URL('../public/assets/models/', import.meta.url).pathname;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule() });
const prims = (d: Document) => new Map(d.getRoot().listNodes().filter(n => n.getMesh()).map(n => { expect(n.getMesh()!.listPrimitives()).toHaveLength(1); return [n.getName(), n.getMesh()!.listPrimitives()[0]]; }));
const tris = (p: Primitive) => p.getIndices()!.getCount() / 3;
/** Bounds from the decoded vertices. Also fails on NaN, infinity and normals without a direction. */
function bounds(p: Primitive, names: string[]) {
  for (const n of names) { const a = p.getAttribute(n); expect(a, n).toBeTruthy(); let bad = 0; for (const v of a!.getArray()!) if (!Number.isFinite(v)) bad++; expect(bad, n).toBe(0); }
  const a = p.getAttribute('POSITION')!, nr = p.getAttribute('NORMAL')!, b = new THREE.Box3(), v = new THREE.Vector3(), e: number[] = []; let flat = 0;
  for (let i = 0; i < a.getCount(); i++) { b.expandByPoint(v.fromArray(a.getElement(i, e))); if (v.fromArray(nr.getElement(i, e)).length() < .9) flat++; } expect(flat).toBe(0); return b;
}
const ATTR = ['POSITION', 'NORMAL', 'COLOR_0', '_ORM', '_PART'];
// near and far triangle limits, then size x, y, z in metres
const PROPS: Record<string, [number, number, number, number, number]> = {
  palm: [1050, 60, 8.2, 9.8, 8.2], ghaf: [760, 60, 6.5, 5.1, 6.4], lampSingle: [800, 120, 3.1, 10, .5], lampDouble: [900, 120, 6.1, 12, .6], lampShort: [800, 120, .6, 6, .6], signal: [1200, 120, .9, 6.8, 6.2], busShelter: [1200, 200, 6.1, 3, 2.4], bollard: [300, 60, .26, .9, .26],
  parkingMeter: [600, 60, .34, 2.2, .5], guardrail: [400, 60, 4, .77, .3], jersey: [400, 60, 4, .81, .6], radar: [800, 80, .8, 2.5, .8], tollGantry: [2000, 200, 2.2, 7.5, 21.2], signGantry: [1200, 200, 1.9, 7.5, 20.9], metroPier: [800, 80, 3, 8.1, 5.7], metroDeck: [1200, 200, 20, 2.45, 9.5],
  metroCar: [1600, 260, 17.8, 3.7, 2.8], petrolCanopy: [3200, 260, 22.1, 6.2, 13.1], crane: [3200, 400, 55, 55, 5], acCluster: [1600, 160, 5.2, 2.2, 4], waterTank: [1600, 160, 2.5, 2.9, 2.2], cone: [400, 80, .4, .75, .4],
};
describe('props.glb', async () => {
  const got = prims(await io.read(dir + 'props.glb'));
  test('is small', () => expect(statSync(dir + 'props.glb').size).toBeLessThan(600 * 1024));
  test.each(PROP_IDS)('%s', id => {
    const [near, far, ...size] = PROPS[id], n = got.get(id + '_near')!, f = got.get(id + '_far')!; expect(tris(n)).toBeLessThanOrEqual(near); expect(tris(f)).toBeLessThanOrEqual(far);
    const b = bounds(n, ATTR), s = b.getSize(new THREE.Vector3()).toArray(); size.forEach((v, i) => expect(Math.abs(s[i] - v), `axis ${i}: ${s[i]}`).toBeLessThan(Math.max(.05, v * .04))); expect(Math.abs(b.min.y)).toBeLessThan(.15); bounds(f, ATTR);
  });
  test('signal lamps are where SIGNAL_LAMPS says', () => {
    for (const lod of ['near', 'far']) {
      const p = got.get('signal_' + lod)!, pos = p.getAttribute('POSITION')!, part = p.getAttribute('_PART')!, e: number[] = [];
      for (const l of SIGNAL_LAMPS) { const b = new THREE.Box3(), c = new THREE.Vector3(...l.position); for (let i = 0; i < pos.getCount(); i++) if (part.getElement(i, e)[0] === l.state + 1) { const v = new THREE.Vector3().fromArray(pos.getElement(i, e)); if (v.distanceTo(c) < .2) b.expandByPoint(v); } expect(b.getCenter(new THREE.Vector3()).distanceTo(c), `${lod} ${l.head} ${l.colour}`).toBeLessThan(.02); }
    }
  });
});
describe('landmarks', () => {
  type Row = { id: string; name: string; ar: string; hi: string; size: number[]; height: number; model?: string };
  const rows = (u: string) => (JSON.parse(readFileSync(new URL(u, import.meta.url), 'utf8')).landmarks ?? []) as Row[], sights = readdirSync(new URL('../data/sights/', import.meta.url)).filter(f => f.endsWith('.json')), first = rows('../data/landmarks.json'), data = [...first, ...sights.flatMap(f => rows('../data/sights/' + f))];
  test('every landmark has a model', () => { expect(first.map(l => l.id).sort()).toEqual([...LANDMARK_IDS].sort()); expect(new Set(data.map(l => l.id)).size).toBe(data.length); expect(readdirSync(dir).filter(f => f.startsWith('landmarks_')).map(f => f.slice(10, -4)).sort()).toEqual([...new Set(data.map(l => l.model ?? l.id))].sort()); expect(readdirSync(dir).filter(f => f.startsWith('landmarks_'))).toHaveLength(new Set(data.map(l => l.model ?? l.id)).size); });
  test('every landmark has an English, an Arabic and a Hindi name', () => { for (const l of data) { expect(l.name, l.id).toMatch(/[A-Z]/); expect(l.ar, l.id).toMatch(/[\u0600-\u06ff]/); expect(l.hi, l.id).toMatch(/[\u0900-\u097f]/); } });
  test.each(data)('$id', async l => {
    const file = `${dir}landmarks_${l.model ?? l.id}.glb`, got = prims(await io.read(file)); expect(statSync(file).size).toBeLessThan(600 * 1024);
    for (const [name, max] of [['near', 40000], ['mid', 8000], ['far', 1200]] as const) {
      const p = got.get(name)!, b = bounds(p, [...ATTR, 'TEXCOORD_0']); expect(tris(p), name).toBeLessThanOrEqual(max); expect(b.max.y / l.height, name).toBeGreaterThan(.97); expect(b.max.y / l.height, name).toBeLessThan(1.05);
      const w = b.max.x - b.min.x; expect(w / l.size[0], name).toBeGreaterThan(.8); expect(w / l.size[0], name).toBeLessThan(1.25);
    }
  });
});
describe('fallbacks', () => {
  const sane = (g: THREE.BufferGeometry, names: string[]) => { for (const n of names) { const a = g.attributes[n]; expect(a, n).toBeTruthy(); expect(a.count).toBe(g.attributes.position.count); expect(Array.from(a.array).every(Number.isFinite)).toBe(true); } };
  test.each(PROP_IDS)('%s', id => sane(fallbackProp(id).near, ['position', 'normal', 'color', 'aORM', 'aGlow']));
  test.each(LANDMARK_IDS)('%s', id => sane((fallbackLandmark(id).levels[0].object as THREE.Mesh).geometry, ['position', 'normal', 'color', 'aORM', 'aKind', 'aWall']));
});
