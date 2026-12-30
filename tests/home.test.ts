import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { cached, sweepMaterials, wearing } from '../src/render/castMaterials';
import { pieces } from '../src/render/far';
import { BEHIND, isWebKit, Seen } from '../src/render/seen';
import { overEdge } from '../src/render/terrace';

describe('the home screen draws what its picture shows', () => {
  it('the edge of the terrace hides the street below it', () => {
    /* half is in radians. The same edge from two heights: the street is 46 m down, so the sight line meets it (y + 46) / y times as far away. */
    const at = (y: number, half = .4) => overEdge({ x: 0, y, z: 6 }, 0, half), edge = at(3) * 3 / 49; expect(edge).toBeGreaterThan(1); expect(at(1.6)).toBeCloseTo(edge * 47.6 / 1.6, 6);
    expect(at(3, 3)).toBeLessThan(at(3)); expect(overEdge({ x: 0, y: 3, z: 200 }, 0, .4)).toBe(0);
  });
  it('the far land falls into pieces and loses no triangle', () => {
    const g = new THREE.PlaneGeometry(90000, 90000, 40, 40).rotateX(-Math.PI / 2), l = pieces(g), tri = (q: THREE.BufferGeometry) => q.index!.count / 3;
    expect(l.length).toBeGreaterThan(4); expect(l.reduce((n, q) => n + tri(q), 0)).toBe(tri(g)); for (const q of l) expect(q.getAttribute('position')).toBe(g.getAttribute('position'));
  });
  it('leaves out what no point of the picture shows, and shows it again when the camera moves', () => {
    const root = new THREE.Group(), box = () => new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()), front = box(), back = box(), glass = box(); (glass.material as THREE.Material).transparent = true; root.add(front, back, glass);
    let open: THREE.Object3D | null = null, asked = 0, freed = 0; const of = new Map<object, THREE.Object3D>(), cam = new THREE.PerspectiveCamera(), other = new THREE.PerspectiveCamera(), on = (o: THREE.Object3D) => o.layers.isEnabled(0);
    const seen = new Seen({ begin: () => { asked++; const q = {}; of.set(q, open!); return q as WebGLQuery; }, end: () => {}, answer: q => of.get(q) === front, free: () => { freed++; } });
    const draw = (c: THREE.Camera) => { for (const o of [front, back, glass]) if (on(o)) { open = o; const a = [null, null, c, null, null, null] as unknown as Parameters<THREE.Mesh['onBeforeRender']>; o.onBeforeRender(...a); o.onAfterRender(...a); } };
    const picture = () => { seen.step(cam, [root]); draw(other); draw(cam); }; for (let i = 0; i < 60; i++) picture();
    expect([on(front), on(back), on(glass)]).toEqual([true, false, true]); expect(seen.hidden).toBe(1); expect(asked).toBe(2);
    cam.position.x = 1; picture(); expect(on(back)).toBe(true); expect(seen.hidden).toBe(0); expect(freed).toBe(asked);
  });
});

describe('Safari is not asked', () => {
  const W = 'AppleWebKit/605.1.15 (KHTML, like Gecko)', C = 'AppleWebKit/537.36 (KHTML, like Gecko)';
  it('Safari and all browsers of an iPhone are WebKit, Chrome, Edge, Android and Firefox are not', () => {
    for (const u of [`Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) ${W} Version/27.2 Safari/605.1.15`, `Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) ${W} CriOS/140.0 Mobile/15E148 Safari/604.1`, `Mozilla/5.0 (iPad; CPU OS 19_0 like Mac OS X) ${W} FxiOS/140.0 Mobile/15E148 Safari/605.1.15`, `Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) ${W} Mobile/15E148`]) expect(isWebKit(u), u).toBe(true);
    for (const u of [`Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) ${C} Chrome/140.0.0.0 Safari/537.36`, `Mozilla/5.0 (X11; Linux x86_64) ${C} HeadlessChrome/140.0.0.0 Safari/537.36`, `Mozilla/5.0 (Windows NT 10.0) ${C} Chrome/140.0.0.0 Safari/537.36 Edg/140.0`, 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:140.0) Gecko/20100101 Firefox/140.0', '']) expect(isWebKit(u), u).toBe(false);
  });
  it('leaves out the list only, and brings it back', () => {
    const root = new THREE.Group(), of = (name: string) => { const g = new THREE.Group(), m = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()); g.name = name; g.add(m); root.add(g); return m; }, mall = of(BEHIND[1]), burj = of('sight_burj_khalifa'), seen = new Seen(null), cam = new THREE.PerspectiveCamera(), on = () => [mall, burj].map(o => o.layers.isEnabled(0));
    seen.step(cam, [root], 0, BEHIND); expect(on()).toEqual([false, true]); seen.step(cam, [root], 0, []); expect(on()).toEqual([true, true]); seen.step(cam, [root], 0, BEHIND); expect(on()).toEqual([false, true]); seen.clear(); expect(on()).toEqual([true, true]);
  });
  it('asks again about what was seen: the tower in front may have loaded later', () => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()), cam = new THREE.PerspectiveCamera(); let front = false, asked = 0; const seen = new Seen({ begin: () => { asked++; return {} as WebGLQuery; }, end: () => {}, answer: () => !front, free: () => {} });
    const run = (n: number) => { for (let i = 0; i < n; i++) { seen.step(cam, [m]); if (m.layers.isEnabled(0)) { const a = [null, null, cam, null, null, null] as unknown as Parameters<THREE.Mesh['onBeforeRender']>; m.onBeforeRender(...a); m.onAfterRender(...a); } } }; run(40); expect(seen.hidden).toBe(0); expect(asked).toBe(1); front = true; run(130); expect(seen.hidden).toBe(1);
  });
  it('an open question is freed when the home screen is left', () => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()), cam = new THREE.PerspectiveCamera(); let open = 0; const seen = new Seen({ begin: () => { open++; return {} as WebGLQuery; }, end: () => {}, answer: () => null, free: () => { open--; } }), was = m.onBeforeRender;
    for (let i = 0; i < 40; i++) { seen.step(cam, [m]); const a = [null, null, cam, null, null, null] as unknown as Parameters<THREE.Mesh['onBeforeRender']>; m.onBeforeRender(...a); m.onAfterRender(...a); } expect(open).toBe(1); seen.clear(); expect(open).toBe(0); expect(m.onBeforeRender).toBe(was);
  });
});

describe('people who left are freed', () => {
  it('the materials of one person go, those of all people stay', () => {
    const make = (k: string) => cached(k, () => new THREE.MeshStandardMaterial()), gone: string[] = [], a = make('head x1'), b = make('head x2'), all = make('eye x'); for (const m of [a, b, all]) m.addEventListener('dispose', () => gone.push(m.name));
    const leave = wearing(a); sweepMaterials(0); expect(gone).toEqual(['cast head x2']); leave(); leave(); sweepMaterials(0); expect(gone).toEqual(['cast head x2', 'cast head x1']); expect(make('head x1')).not.toBe(a);
  });
});

it('Safari gets no check for numbers that are none: with it the browser lost the 3D picture on GitHub\'s Macs', () => {
  const m = readFileSync('src/render/materials.ts', 'utf8'); expect(m.match(/isnan\(/g)).toHaveLength(1); expect(m).toMatch(/isWebKit\(\) \? 'gl_FragColor\.rgb=clamp[^']*' : 'if\(any\(isnan\(/);
});
