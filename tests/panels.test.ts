import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
// @ts-ignore the package ships no types
import draco3d from 'draco3d';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import data from '../data/vehicles.json';
import { CAR_IDS } from '../src/render/models/vehicles';
import { findPanels, panelsOf, putBack, takePanel } from '../src/render/models/panels';

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule() });
async function paint(id: string) {
  const d = await io.read(new URL(`../public/assets/models/${id}.glb`, import.meta.url).pathname), p = d.getRoot().listNodes().find(n => n.getName() === 'paint')!.getMesh()!.listPrimitives()[0], a = p.getAttribute('POSITION')!, e: number[] = [], g = new THREE.BufferGeometry(), v = new Float32Array(a.getCount() * 3);
  for (let i = 0; i < a.getCount(); i++) v.set(a.getElement(i, e), i * 3); g.setAttribute('position', new THREE.BufferAttribute(v, 3)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(p.getIndices()!.getArray()!), 1)); return g;
}
const length = (id: string) => (data.models as { id: string; len: number }[]).find(m => m.id === id)!.len;

/** Bumpers of bright metal belong to the trim, not to the painted shell. */
const METAL: Record<string, string[]> = { f150: ['bumperFront', 'bumperRear'], hilux: ['bumperRear'] };

describe('panels that can come loose', () => {
  it.each(CAR_IDS.filter(i => i !== 'gclass'))('%s has bumpers, a bonnet, doors and mirrors', async id => {
    const l = length(id), g = await paint(id), p = findPanels(g, l), by = new Map(p.map(q => [q.name, q]));
    for (const n of ['bumperFront', 'bumperRear', 'bonnet', 'doorFL', 'doorFR', 'mirrorL', 'mirrorR'] as const) expect(by.has(n), n).toBe(!METAL[id]?.includes(n));
    if (by.has('bumperFront')) expect(by.get('bumperFront')!.hi.x).toBeGreaterThan(l / 2 - .2); if (by.has('bumperRear')) expect(by.get('bumperRear')!.lo.x).toBeLessThan(-l / 2 + .2); expect(by.get('bonnet')!.lo.x).toBeGreaterThan(.2); expect(by.get('doorFL')!.hi.z).toBeLessThan(0); expect(by.get('doorFR')!.lo.z).toBeGreaterThan(0);
    const tri = p.flatMap(q => Array.from({ length: q.index.length / 3 }, (_, t) => q.index.slice(t * 3, t * 3 + 3).join())); expect(new Set(tri).size).toBe(tri.length); // no triangle in two panels
  });
  it('a panel leaves a hole and goes back on', async () => {
    const m = new THREE.Mesh(await paint('sunny'), new THREE.MeshBasicMaterial()), l = length('sunny'), all = m.geometry.index!.count, n = panelsOf(m, l).find(p => p.name === 'bumperRear')!.index.length;
    const part = takePanel(m, 'bumperRear', l)!; expect(part.geometry.index!.count).toBe(n); expect(m.geometry.index!.count).toBe(all - n); expect(takePanel(m, 'bumperRear', l)).toBeNull(); expect(part.userData.middle.x).toBeLessThan(-1.5); putBack(m); expect(m.geometry.index!.count).toBe(all);
  });
});
