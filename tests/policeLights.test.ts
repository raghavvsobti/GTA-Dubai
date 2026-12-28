import * as THREE from 'three';
import { expect, it, vi } from 'vitest';
import { emptyPolice, type PoliceUnit, type PoliceView } from '../src/game/police/types';
import { LampField } from '../src/render/lamps';
import { PoliceLook } from '../src/render/police/look';
import type { Scene3 } from '../src/render/scene';

vi.mock('../src/render/models/load', () => ({ forgetModelFile: () => {}, libraryGeometry: () => new THREE.BoxGeometry(), loadModelFile: () => Promise.resolve({}) }));

/** Every light a scene pass would see, hidden parents counted, with what makes three.js link other programs. */
const lights = (s: THREE.Scene) => { const l: string[] = []; s.traverseVisible(o => { const q = o as THREE.SpotLight; if ((q as unknown as THREE.Light).isLight) l.push(`${q.type} ${q.uuid} ${q.castShadow} ${!!q.map}`); }); return l.sort(); };
const things = (s: THREE.Scene) => { const l: string[] = []; s.traverse(o => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; l.push(o.uuid + (m ? `${m.uuid} ${m.version}` : '')); }); return l; };

it('a chase adds, removes, hides or shows no light, and makes no new object or material: with heat 0 and heat 5, by day and by night', async () => {
  const scene = new THREE.Scene(), lampField = new LampField(), camera = new THREE.PerspectiveCamera(), hemi = new THREE.HemisphereLight(); scene.add(camera, hemi, lampField.light, lampField.light.target);
  const s = { scene, lampField, camera, calm: false, onRebase: [], world: { terrain: () => 0, surface: () => ({ z: 0 }) }, p: (x: number, y: number, z: number, o = new THREE.Vector3()) => o.set(x, z, -y) } as unknown as Scene3, look = new PoliceLook(s); await look.load();
  for (const o of scene.children) if (o.name.startsWith('police')) for (let i = 0; i < 30; i++) o.onAfterRender(null!, scene, camera, null!, null!, null!); expect(look.ready).toBe(true);
  const you = { x: 0, y: 0, heading: 0, speed: 12 }, unit = (id: number, kind: PoliceUnit['kind'], x: number): PoliceUnit => ({ id, kind, x, y: 4, z: kind === 'heli' ? 30 : 0, h: .3, v: 9, steer: 0, sees: true, siren: kind !== 'officer', damage: .3 });
  const calm = emptyPolice(), hot: PoliceView = { ...emptyPolice(), level: 5, state: 'chase', units: [unit(1, 'saloon', 8), unit(2, 'suv', -9), unit(3, 'fast', 15), unit(4, 'saloon', 22), unit(5, 'suv', 30), unit(6, 'fast', -20), unit(7, 'heli', 20), unit(8, 'officer', 5)], blocks: [{ x: 60, y: 0, h: 0, w: 15, gap: 1 }] };
  const run = (v: PoliceView, night: number) => { lampField.update(0, 0, [], 0, 0, night, 1 / 60); look.update(v, 1 / 60, night, [], you); lampField.move(); return lights(scene); };
  const first = run(calm, 0), made = things(scene); expect(first).toHaveLength(2); expect(look.calls).toBe(0);
  for (const night of [0, .5, 1]) for (const v of [calm, hot, calm, { ...hot, state: 'search' as const }, hot, calm]) for (let i = 0; i < 90; i++) { expect(run(v, night)).toEqual(first); if (v !== calm) { expect(look.calls).toBeLessThanOrEqual(4); expect(lampField.beacons.length).toBeLessThanOrEqual(8); if (night === 1 && i > 60) expect(lampField.beacons.length).toBeGreaterThan(5); } }
  expect(things(scene)).toEqual(made); look.dispose(); lampField.dispose();
});
it('the low tier builds its shaders without the lights that move, the others with them', () => {
  const f = new LampField(), src = () => (THREE.ShaderChunk as Record<string, string>).lights_fragment_begin; f.low = true; expect(src()).toContain('spotLight.color.b < 0.0'); expect(src()).not.toMatch(/texelFetch|BEACON/); f.beacons.push({ x: 0, y: 1, z: 0, r: 1, g: 0, b: 0, range: 20, size: 3, cone: 0, dx: 0, dy: 0, dz: 0 }); f.light.intensity = 1; f.move(); expect(f.light.decay).toBe(2);
  f.low = false; expect(src()).toContain('texelFetch'); expect(src()).not.toContain('BEACON'); f.move(); expect(f.light.decay).toBe(4); f.dispose();
});
