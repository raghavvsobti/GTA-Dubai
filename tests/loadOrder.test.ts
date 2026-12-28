import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { Warm } from '../src/render/warm';
import { AT_ONCE, SEEN, Sights } from '../src/render/sights';
import { Fleet } from '../src/render/fleet';
import type { Scene3 } from '../src/render/scene';

const asked = vi.hoisted(() => [] as string[]);
vi.mock('../src/render/models/load', () => ({ forgetModelFile: () => {}, loadModelFile: (name: string) => { asked.push(name); return Promise.reject(new Error('none')); } }));

/** A card without parallel compile: every getUniforms of a new program is one wait for its link. */
function card(parallel = false) {
  const log: string[] = [], programs = new Map<string, { isReady(): boolean; getUniforms(): void }>(), of = new Map<THREE.Material, unknown>();
  return { log, getRenderTarget: () => null, setRenderTarget: () => {}, extensions: { has: () => parallel }, properties: { get: (m: THREE.Material) => ({ currentProgram: of.get(m) }) },
    compile(o: THREE.Object3D) { const m = (o as THREE.Mesh).material as THREE.Material; if (!programs.has(m.name)) programs.set(m.name, { isReady: () => true, getUniforms: () => { log.push(m.name); } }); of.set(m, programs.get(m.name)); return new Set<THREE.Material>(); } };
}
const mesh = (program: string) => { const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial()); (m.material as THREE.Material).name = program; return m; };

describe('shaders before the first picture', () => {
  const make = () => { const r = card(), scene = new THREE.Scene(), warm = new Warm(r as never, scene, new THREE.Camera(), () => null, () => 0); return { r, scene, warm }; };
  const shown = (warm: Warm, l: THREE.Mesh[], most?: number) => { let got: boolean[] = []; warm.hold(() => { got = l.map(m => m.visible); }, most); return got; };
  it('waits for one link a picture and leaves out what is not linked', async () => {
    const { r, scene, warm } = make(), l = ['road', 'wall', 'water'].map(mesh); scene.add(...l);
    let done = false; void warm.done().then(() => { done = true; });
    expect(shown(warm, l)).toEqual([false, false, false]);
    for (let n = 1; n <= 3; n++) { warm.step(); expect(r.log).toHaveLength(n); expect(shown(warm, l).filter(Boolean)).toHaveLength(n); }
    expect(l.every(m => m.visible)).toBe(true); warm.step(); await Promise.resolve(); expect(done).toBe(true);
  });
  it('links for as long as a picture takes when the device is slow, and one a picture when it is fast', () => {
    const pictures = (paint: number, link: number) => {
      let t = 0; const r = card(), scene = new THREE.Scene(), l = Array.from({ length: 60 }, (_, i) => mesh('p' + i)); scene.add(...l); const push = r.log.push.bind(r.log); r.log.push = (...x: string[]) => { t += link; return push(...x); };
      const warm = new Warm(r as never, scene, new THREE.Camera(), () => null, () => t); let n = 0; while (r.log.length < 60 && n < 99) { warm.step(); shown(warm, l); t += paint; n++; } return n;
    };
    expect(pictures(3000, 100)).toBeLessThan(9); expect(pictures(16, 100)).toBe(60);
  });
  it('shows a new piece with a known program in the same picture, and never hides what was drawn', () => {
    const { scene, warm } = make(), a = mesh('ground'); scene.add(a); warm.step(); shown(warm, [a]);
    const b = mesh('ground'); scene.add(b); (a.material as THREE.Material).needsUpdate = true; warm.step();
    expect(shown(warm, [a, b])).toEqual([true, true]);
  });
  it('takes a few new materials into a picture that nobody sees', () => {
    const { scene, warm } = make(), l = Array.from({ length: 5 }, () => mesh('wall')); scene.add(...l); warm.step(); warm.step();
    expect(shown(warm, l, 2).filter(Boolean)).toHaveLength(2); expect(warm.more).toBe(true);
    expect(shown(warm, l, 3).filter(Boolean)).toHaveLength(5); expect(warm.more).toBe(false);
  });
  it('does not wait for what came after the call', async () => {
    const { scene, warm } = make(), a = mesh('a'); scene.add(a); const p = warm.done(); warm.step(); shown(warm, [a]); scene.add(mesh('b')); warm.step(); await p;
  });
});

describe('landmarks', () => {
  it('builds the nearest first, a few at a time, and nothing that the air hides', async () => {
    const asked: string[] = [], open: (() => void)[] = [], density = 2.3e-4, far = SEEN / density;
    const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0, density);
    const s = new Sights({ scene, onRebase: [], onTile: [], world: { terrain: () => 0 }, p: () => new THREE.Vector3(), hour: 12 } as unknown as Scene3);
    const rows = [['c', 3000], ['a', 100], ['hidden', far + 500], ['e', 5000], ['b', 200], ['d', 4000]].map(([id, x]) => ({ id: String(id), x: Number(x), y: 0, rot: 0, height: 300 }));
    await s.set(rows as never, { loadLandmark: (id: string) => { asked.push(id); return new Promise<THREE.LOD>(ok => open.push(() => ok(new THREE.LOD()))); }, sightGroup: async () => ({}) });
    s.update(0, 0, .016, 0); expect(asked).toEqual(['a', 'b', 'c'].slice(0, AT_ONCE));
    for (let i = 0; i < 6; i++) { open.shift()?.(); await new Promise(f => setTimeout(f)); s.update(0, 0, .016, 0); expect(open.length).toBeLessThanOrEqual(AT_ONCE); }
    expect(asked).toEqual(['a', 'b', 'c', 'd', 'e']);
    s.update(1000, 0, 2, 0); expect(asked.at(-1)).toBe('hidden');
  });
});

describe('traffic', () => {
  it('asks for lorries and buses only when the city stands', async () => {
    const f = new Fleet({ tier: { name: 'low', props: 400 }, scene: new THREE.Scene(), world: { parked: { watch: () => ({}) } }, onTile: [], onDrop: [], onRebase: [] } as unknown as Scene3); vi.spyOn(console, 'warn').mockImplementation(() => {});
    void f.load(); await new Promise(r => setTimeout(r, 10)); expect(asked).toEqual(['traffic_cars']);
    f.rest(); await f.whole; expect(asked).toEqual(['traffic_cars', 'traffic_heavy', 'police']);
  });
});
