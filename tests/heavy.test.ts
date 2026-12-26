import { NodeIO, type Document, type Primitive } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
// @ts-ignore the package ships no types
import draco3d from 'draco3d';
import { existsSync, statSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import table from '../data/vehicles_heavy.json';
import { CONSIST } from '../src/core/rail';
import { HEAVY } from '../src/render/models/heavy';

const dir = new URL('../public/assets/models/', import.meta.url).pathname, io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule() });
const prims = (d: Document) => new Map(d.getRoot().listNodes().filter(n => n.getMesh()).map(n => { expect(n.getMesh()!.listPrimitives()).toHaveLength(1); return [n.getName(), n.getMesh()!.listPrimitives()[0]]; }));
const tris = (p?: Primitive) => p ? p.getIndices()!.getCount() / 3 : 0;
const box = (p: Primitive) => { const a = p.getAttribute('POSITION')!, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], e: number[] = []; for (let i = 0; i < a.getCount(); i++) a.getElement(i, e).forEach((v, k) => { if (!Number.isFinite(v)) throw new Error('not a number'); lo[k] = Math.min(lo[k], v); hi[k] = Math.max(hi[k], v); }); return { lo, hi, size: hi.map((v, k) => v - lo[k]), mid: hi.map((v, k) => (v + lo[k]) / 2) }; };

describe('traffic_heavy.glb', async () => {
  const file = dir + 'traffic_heavy.glb', got = prims(await io.read(file)), rows = table.models.filter(m => !HEAVY[m.id]);
  test('the file holds every vehicle of the table and stays small', () => { for (const m of rows) for (const l of ['near', 'mid', 'far']) expect(got.has(`${m.id}_${l}`), `${m.id}_${l}`).toBe(true); expect(statSync(file).size).toBeLessThan(3.2 * 1024 * 1024); });
  test('all meshes share one set of attributes', () => { for (const [n, p] of got) { expect(p.listSemantics().sort(), n).toEqual(['COLOR_0', 'NORMAL', 'POSITION', '_HUB', '_ORM', '_PART']); expect(p.getAttribute('_HUB')!.getElementSize(), n).toBe(2); } });
  test('part numbers are known, wheels have a hub, plates have a place on the sheet of numbers', () => {
    for (const [n, p] of got) { const q = p.getAttribute('_PART')!, h = p.getAttribute('_HUB')!, e: number[] = []; let wheels = 0, plate = 0; for (let i = 0; i < q.getCount(); i++) { const v = q.getScalar(i); expect(v <= 10 && Number.isInteger(v)).toBe(true); h.getElement(i, e); if (v === 7) { wheels++; expect(e[1], n).toBeGreaterThan(.08); } else if (v === 9 && e[0] > .5) { plate++; for (const q of [e[0], e[1]]) { expect(q, n).toBeGreaterThan(.99); expect(q, n).toBeLessThan(2.01); } } else expect(Math.abs(e[0]) + Math.abs(e[1]), n).toBeLessThan(.03); } if (!n.endsWith('_glass')) expect(wheels, n).toBeGreaterThan(0); if (/_near$/.test(n) && !/^(bike|cyclist|scooter)/.test(n)) expect(plate, `${n}: plate with picture coordinates`).toBeGreaterThan(3); }
  });
  test.each(rows.map(m => [m.id, m] as const))('%s has the size of the table and few triangles', (id, m) => {
    const parts = 'hinge' in m && m.hinge ? [[id, m.hinge], [id + '_rear', m.len - m.hinge]] as const : [[id, m.len]] as const;
    for (const [k, len] of parts) {
      const near = got.get(k + '_near')!, b = box(near); expect(b.lo[1]).toBeGreaterThan(-.03); expect(b.lo[1]).toBeLessThan(.03);
      if (parts.length === 1) { expect(Math.abs(b.size[0] - len), 'length').toBeLessThan(Math.max(.14, len * .015)); expect(Math.abs(b.mid[0]), 'middle').toBeLessThan(.12); expect(Math.abs(b.hi[1] - m.h - (id === 'taxi_van' ? .17 : 0)), 'height, plus the roof sign of the taxi').toBeLessThan(.13); }
      expect(b.size[2], 'width').toBeGreaterThan(m.wid * .9); expect(b.size[2], 'width with mirrors').toBeLessThan(m.wid + .75);
      expect(tris(near) + tris(got.get(k + '_glass'))).toBeLessThan(14_000); expect(tris(got.get(k + '_mid'))).toBeLessThan(3000); expect(tris(got.get(k + '_far'))).toBeLessThan(520);
    }
  });
  test('riders and drivers are part 10, so a parked vehicle stands empty', () => { for (const id of ['bike_delivery', 'bike_touring', 'cyclist', 'scooter', 'bus_city', 'truck_tipper']) { const q = got.get(id + '_near')!.getAttribute('_PART')!.getArray()!; expect(q.includes(10), id).toBe(true); } });
});

describe('trains.glb', async () => {
  const got = prims(await io.read(dir + 'trains.glb'));
  test('every car of the timetable has a model of its length', () => { for (const [k, c] of Object.entries(CONSIST)) for (const q of c.cars) { const b = box(got.get(q.model + '_near')!); expect(got.has(q.model + '_far')).toBe(true); expect(Math.abs(b.size[0] - q.len), `${k} ${q.model}`).toBeLessThan(.7); } });
  test('few triangles', () => { for (const [n, p] of got) expect(tris(p), n).toBeLessThan(n.endsWith('_far') ? 700 : 16_000); });
});

describe('cars with a livery', () => {
  test('each has a row in the table', () => { for (const id of Object.keys(HEAVY)) { const m = table.models.find(q => q.id === id)!, d = HEAVY[id]().body; expect(m, id).toBeTruthy(); expect(Math.abs(d.L - m.len), id).toBeLessThan(.06); } });
  test('the table names a source for every size', () => { for (const m of table.models) expect((m as { source?: string; sources?: unknown }).source ?? (m as { sources?: unknown }).sources, m.id).toBeTruthy(); });
  test('station models exist', () => { for (const f of ['metro_shell', 'metro_entrance', 'tram_stop', 'tram_stop_one', 'mono_station']) expect(existsSync(`${dir}landmarks_${f}.glb`)).toBe(true); });
});
