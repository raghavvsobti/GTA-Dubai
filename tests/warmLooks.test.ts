import { expect, test } from 'vitest';
import * as THREE from 'three';
import { Warm } from '../src/render/warm';

/** Counts the links: a program is known by the name of its material and by the look of the scene. */
function city() {
  const log: string[] = [], made = new Map<string, object>(), of = new Map<THREE.Material, unknown>(); let look = 'shadows', target: unknown = null;
  const r = { getRenderTarget: () => null, setRenderTarget: (t: unknown) => { target = t; }, extensions: { has: () => true }, properties: { get: (m: THREE.Material) => ({ currentProgram: of.get(m) }) },
    compile(o: THREE.Object3D) { o.traverse(q => { const m = (q as THREE.Mesh).material as THREE.Material; if (!m) return; const k = `${m.type === 'MeshDepthMaterial' ? 'depth ' + (m.name || 'plain') + (target === SHADOW ? '' : ' in the wrong target') : m.name} ${look}`; if (!made.has(k)) { log.push(k); made.set(k, { isReady: () => true, getUniforms: () => {} }); } of.set(m, made.get(k)); }); } };
  const SHADOW = new THREE.WebGLRenderTarget(1, 1), scene = new THREE.Scene(), warm = new Warm(r as never, scene, new THREE.Camera(), () => null, () => 0, () => look, () => look === 'shadows' ? SHADOW : null);
  const add = (name: string, cast = false) => { const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial()); (m.material as THREE.Material).name = name; m.castShadow = cast; scene.add(m); return m; };
  const shown = () => { let l: string[] = []; warm.hold(() => { l = scene.children.filter(o => o.visible).map(o => ((o as THREE.Mesh).material as THREE.Material).name); }); return l; };
  return { log, warm, add, shown, scene, set: (l: string) => { look = l; } };
}

test('another tier links all its programs in the steps, none in the picture, and the way back needs none', () => {
  const c = city(); for (const n of ['road', 'wall', 'water']) c.add(n); c.warm.step(); expect(c.shown()).toHaveLength(3); expect(c.warm.missing).toBe(0);
  c.log.length = 0; c.set('plain'); expect(c.warm.missing).toBe(3); expect(c.log).toHaveLength(0); expect(c.shown()).toHaveLength(0); // nothing of it is drawn with a program that is not there
  c.warm.step(); expect(c.log).toEqual(['road plain', 'wall plain', 'water plain']); expect(c.warm.missing).toBe(0); expect(c.shown()).toHaveLength(3);
  c.log.length = 0; c.set('shadows'); expect(c.warm.missing).toBe(0); expect(c.shown()).toHaveLength(3); c.warm.step(); expect(c.log).toHaveLength(0);
});
test('the program for the shadow of an object is linked with it', () => {
  const c = city(), a = c.add('walker', true); a.customDepthMaterial = new THREE.MeshDepthMaterial(); a.customDepthMaterial.name = 'walker'; c.add('tower', true); c.add('glass'); c.warm.step();
  expect(c.log).toEqual(['walker shadows', 'depth walker shadows', 'tower shadows', 'depth plain shadows', 'glass shadows']);
  const d = city(); d.set('plain'); d.add('tower', true); d.warm.step(); expect(d.log).toEqual(['tower plain']);
});
test('what is hidden now is linked before the drive and not in it', async () => {
  const c = city(); c.add('road'); const rain = c.add('rain'); rain.visible = false; let ready = false; void c.warm.done().then(() => { ready = true; }); c.warm.step(true); c.shown(); expect(c.log).toEqual(['road shadows']); await Promise.resolve(); expect(ready).toBe(false);
  c.warm.step(); c.warm.step(); await Promise.resolve(); expect(c.log).toEqual(['road shadows', 'rain shadows']); expect(ready).toBe(true); rain.visible = true; expect(c.warm.missing).toBe(0); expect(c.shown()).toEqual(['road', 'rain']);
});
