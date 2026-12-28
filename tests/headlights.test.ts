import { expect, test } from 'vitest';
import * as THREE from 'three';
import { Probe } from '../src/render/probe';
import { RearCam } from '../src/render/rearcam';
import { CarRig } from '../src/render/rig';
import type { Scene3 } from '../src/render/scene';
import { BIG_SHADOW } from '../src/render/sun';
import { WaterSystem } from '../src/render/water';

/** The lights that three.js counts for a picture. Another number needs another program for every material, and all of them are linked inside that one picture. */
const lights = (s: THREE.Scene, cam: THREE.Camera) => { let n = 0; s.traverseVisible(o => { if ((o as THREE.Light).isLight && o.layers.test(cam.layers)) n++; }); return n; };
function street() {
  const scene = new THREE.Scene(), moved: ((x: number, y: number) => void)[] = [], camera = new THREE.PerspectiveCamera(), seen: number[] = []; scene.add(new THREE.DirectionalLight(), new THREE.HemisphereLight(), new THREE.SpotLight());
  const renderer = { shadowMap: { autoUpdate: true }, autoClear: true, toneMapping: 0, toneMappingExposure: 1, getRenderTarget: () => null, setRenderTarget() {}, clear() {}, getDrawingBufferSize: (v: THREE.Vector2) => v.set(800, 600), render: (s: THREE.Scene, c: THREE.Camera) => { seen.push(lights(s, c)); } };
  const s = { scene, camera, renderer, onRebase: moved, tier: { name: 'medium', mirrors: true }, p: (x: number, y: number, z: number, o: THREE.Vector3) => o.set(x, z, -y) } as unknown as Scene3, rig = new CarRig(s);
  const part = () => new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial()), root = new THREE.Group(), mirrors = { centre: part(), left: part(), right: part() }; root.add(mirrors.centre, mirrors.left, mirrors.right); rig.holder.add(root); rig.holder.visible = true;
  rig.model = { root, body: root, dims: { length: 4.6, width: 1.9, height: 1.5, wheelRadius: .33 }, mirrors } as never; return { scene, camera, seen, moved, renderer, s, rig };
}
test('no picture without the car has a light less than the picture of the street', () => {
  const { scene, camera, seen, rig, s, renderer } = street(), n = lights(scene, camera); expect(n).toBe(4); const did = (name: string, f: () => void, some = 1) => { seen.length = 0; f(); expect(seen.length, `${name} draws`).toBeGreaterThanOrEqual(some); for (const q of seen) expect(q, name).toBe(n); expect(rig.holder.visible, `${name} brings the car back`).toBe(true); };
  const rear = new RearCam(s); did('the rear camera', () => rear.update(rig, { spec: { width: 1.9, length: 4.6, wheelbase: 2.7 }, steer: 0 } as never, true, false, false, .1));
  (rig as unknown as { mirrors(): void }).mirrors(); did('the mirrors', () => { for (let i = 0; i < 3; i++) rig.renderMirrors(true); }, 3);
  const cube = Object.assign(Object.create(Probe.prototype), { r: renderer, scene, rt: { texture: null }, cam: Object.assign(new THREE.Group(), {}), pm: { fromCubemap: () => ({ texture: null }) }, out: null, side: 0, n: 0, primed: false, mats: [], owner: null, light: 1, at: new THREE.Vector3(), here: new THREE.Vector3() }) as unknown as { cam: THREE.Group; update(car: THREE.Object3D, skip: null, height: number, every: number): void };
  for (let i = 0; i < 6; i++) cube.cam.add(new THREE.PerspectiveCamera()); did('the reflection on the car', () => cube.update(rig.holder, null, 1, 1), 6);
  const sea = Object.assign(Object.create(WaterSystem.prototype), { s, near: { d: 100, z: 0 }, lit: -1e9, eye: new THREE.PerspectiveCamera(), rt: null, tick: 0 }) as unknown as { mirror(): void }; camera.position.y = 5; did('the reflection in the water', () => sea.mirror()); expect(BIG_SHADOW).toBeGreaterThan(0);
});
test('the first reverse gear draws nothing that was not prepared before the drive', () => {
  const { s, rig, renderer } = street(), made = new Set<THREE.Material>(), drawn = new Set<THREE.Material>(), mat = (o: THREE.Object3D) => (o as THREE.Mesh).material as THREE.Material | undefined; let into: unknown = null, screen = 0; const car = new Set<THREE.Object3D>(); rig.holder.traverse(o => car.add(o));
  Object.assign(renderer, { domElement: { clientWidth: 800, clientHeight: 600 }, setViewport() {}, setScissor() {}, setScissorTest() {}, setRenderTarget: (t: unknown) => { into = t; }, compile: (o: THREE.Object3D) => { o.traverse(q => { const m = mat(q); if (!m) return; made.add(m); expect((q as THREE.Mesh).geometry.hasAttribute('position'), 'three.js makes another program without it').toBe(true); }); if (!into) screen++; }, render: (o: THREE.Scene) => o.traverseVisible(q => { const m = mat(q); if (m && !car.has(q)) drawn.add(m); }) });
  const rear = new RearCam(s); rear.prepare(); expect(screen).toBe(1); /* the picture is for the screen, the lines for their target */ rear.update(rig, { spec: { width: 1.9, length: 4.6, wheelbase: 2.7 }, steer: 0 } as never, true, false, false, .1); rear.overlay({ x: 0, y: 0, w: 300, h: 200 } as never);
  expect(drawn.size).toBe(2); for (const m of drawn) { expect(made.has(m)).toBe(true); expect(m.transparent && m.side === THREE.DoubleSide && !m.forceSinglePass, 'two programs for one material').toBe(false); }
});
test('the head lamps follow the car, go dark without it, and the car moves with the origin of the scene', () => {
  const { scene, camera, moved, rig } = street(), n = lights(scene, camera), spot = rig.beam.children[0] as THREE.SpotLight; (rig as unknown as { power: number }).power = 16;
  rig.holder.position.set(700, 2, -300); for (const f of moved) f(500, 100); expect(rig.holder.position.toArray()).toEqual([200, 2, -200]); expect(rig.beam.position.toArray()).toEqual([200, 2, -200]); expect(spot.intensity).toBe(16);
  rig.hide(); expect(spot.intensity).toBe(0); expect(rig.holder.visible).toBe(false); expect(lights(scene, camera)).toBe(n);
});
