import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { cached, sweepMaterials, wearing } from '../src/render/castMaterials';
import { pieces } from '../src/render/far';
import { Seen } from '../src/render/seen';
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

describe('people who left are freed', () => {
  it('the materials of one person go, those of all people stay', () => {
    const make = (k: string) => cached(k, () => new THREE.MeshStandardMaterial()), gone: string[] = [], a = make('head x1'), b = make('head x2'), all = make('eye x'); for (const m of [a, b, all]) m.addEventListener('dispose', () => gone.push(m.name));
    const leave = wearing(a); sweepMaterials(0); expect(gone).toEqual(['cast head x2']); leave(); leave(); sweepMaterials(0); expect(gone).toEqual(['cast head x2', 'cast head x1']); expect(make('head x1')).not.toBe(a);
  });
});
