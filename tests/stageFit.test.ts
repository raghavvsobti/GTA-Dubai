import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import models from '../data/vehicles.json';
import { stageFit } from '../src/render/stageFit';

/** The same view as CameraRig.arcRotate, drawn with the real camera. */
function seen(car: { len: number; wid: number; h: number }, az: number, el: number, angle: number, aspect: number, free: { x: number; y: number; w: number; h: number }) {
  const f = stageFit(car, .7, az, el, angle, aspect, free, 6.2), c = new PerspectiveCamera(angle, aspect), t = new Vector3(0, .7, 0), w = aspect * 1000;
  c.position.set(t.x - Math.cos(az) * Math.cos(el) * f.dist, t.y + Math.sin(el) * f.dist, t.z + Math.sin(az) * Math.cos(el) * f.dist); c.lookAt(t); c.setViewOffset(w, 1000, -(free.x + free.w / 2 - .5 - f.x) * w, -(free.y + free.h / 2 - .5 - f.y) * 1000, w, 1000); c.updateMatrixWorld();
  const p: Vector3[] = []; for (const x of [-1, 1]) for (const z of [-1, 1]) for (const y of [0, car.h]) p.push(new Vector3(x * car.len / 2, y, z * car.wid / 2).project(c)); const X = p.map(v => v.x / 2 + .5), Y = p.map(v => .5 - v.y / 2);
  return { x0: Math.min(...X), x1: Math.max(...X), y0: Math.min(...Y), y1: Math.max(...Y), dist: f.dist };
}
const AREAS = { menu: [16 / 9, { x: .5, y: .08, w: .48, h: .6 }], garage: [16 / 9, { x: .02, y: .1, w: .6, h: .8 }], 'small phone': [740 / 360, { x: .6, y: .15, w: .38, h: .45 }], upright: [390 / 844, { x: .04, y: .1, w: .92, h: .3 }] } as const;

describe('the car on the stage', () => {
  for (const [name, [aspect, free]] of Object.entries(AREAS)) it(`stands whole in the free area: ${name}`, () => {
    for (const m of (models as { models: { id: string; len: number; wid: number; h: number }[] }).models) for (let az = -3; az <= 3; az += .5) for (const el of [0, .05, .5]) {
      const b = seen(m, az, el, aspect < 1 ? 56 * 1.22 : 44, aspect, free), at = `${m.id} ${az} ${el}`; expect(b.x0, at).toBeGreaterThanOrEqual(free.x); expect(b.x1, at).toBeLessThanOrEqual(free.x + free.w); expect(b.y0, at).toBeGreaterThanOrEqual(free.y); expect(b.y1, at).toBeLessThanOrEqual(free.y + free.h);
    }
  });
  it('keeps the wanted distance when there is room', () => { expect(stageFit({ len: 3.8, wid: 1.7, h: 1.4 }, .7, 0, .05, 44, 16 / 9, { w: 1, h: 1 }, 6.2).dist).toBe(6.2); });
});
