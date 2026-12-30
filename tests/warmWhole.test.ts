/** A person comes into the picture whole or not at all, however late the shader of one piece is, and does not wait behind the city. */
import { expect, test } from 'vitest';
import * as THREE from 'three';
import { Warm } from '../src/render/warm';

function place() {
  const slow = new Set<string>(), order: string[] = [], of = new Map<THREE.Material, object>();
  const r = { getRenderTarget: () => null, setRenderTarget: () => {}, extensions: { has: () => true }, properties: { get: (m: THREE.Material) => ({ currentProgram: of.get(m) }) },
    compile(o: THREE.Object3D) { const m = (o as THREE.Mesh).material as THREE.Material; if (!of.has(m)) { order.push(m.name); of.set(m, { isReady: () => !slow.has(m.name), getUniforms: () => {} }); } } };
  const scene = new THREE.Scene(), warm = new Warm(r as never, scene, new THREE.Camera(), () => null, () => 0);
  const add = (name: string, to: THREE.Object3D = scene) => { const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial()); (m.material as THREE.Material).name = name; to.add(m); return m; };
  const person = () => { const g = new THREE.Group(); g.userData.whole = true; scene.add(g); return g; };
  const shown = (most?: number) => { const l: string[] = []; warm.hold(() => scene.traverseVisible(o => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m) l.push(m.name); }), most); return l; };
  return { slow, order, warm, add, person, shown };
}

test('a head does not float while the body is on its way', () => {
  const c = place(), p = c.person(); c.add('road'); for (const n of ['head', 'hair', 'body']) c.add(n, p); c.slow.add('body');
  for (let i = 0; i < 4; i++) { c.warm.step(true); expect(c.shown()).toEqual(['road']); }
  c.slow.clear(); c.warm.step(true); expect(c.shown().sort()).toEqual(['body', 'hair', 'head', 'road']); expect(c.warm.idle).toBe(true);
});
test('a small number of new things in one picture does not cut a person in parts', () => {
  const c = place(), p = c.person(); for (const n of ['head', 'hair', 'body']) c.add(n, p); c.warm.step(); expect(c.shown(2)).toHaveLength(3); expect(c.warm.idle).toBe(true);
  const q = c.person(); c.add('wall'); c.add('gate'); for (const n of ['head 2', 'hair 2', 'body 2']) c.add(n, q); c.warm.step(); for (let i = 0; i < 9 && !c.warm.idle; i++) { const n = c.shown(1).filter(k => k.endsWith('2')).length; expect(n === 0 || n === 3).toBe(true); } expect(c.warm.idle).toBe(true);
});
test('people come before the city, and who was seen does not go away for a new piece', () => {
  const c = place(); for (const n of ['wall', 'tower', 'tree']) c.add(n); const p = c.person(); c.add('head', p); c.add('body', p); c.warm.step(true); expect(c.order.slice(0, 2)).toEqual(['head', 'body']); expect(c.shown()).toContain('body');
  c.slow.add('cap'); c.add('cap', p); c.warm.step(true); const l = c.shown(); expect(l).toContain('head'); expect(l).toContain('body'); expect(l).not.toContain('cap');
});
