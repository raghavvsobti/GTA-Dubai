import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import models from '../data/vehicles.json';
import { CHASE, chaseBox, liftFor } from '../src/render/driveFit';

const CARS = (models as { models: { id: string; len: number; wid: number; h: number }[] }).models, SIZES = [[740, 360], [800, 450], [1280, 720], [390, 844]] as const;
/** The same view as CameraRig.update from behind, drawn with the real camera. */
function drawn(car: (typeof CARS)[number], aspect: number, v: number, lift: number) {
  const f = CHASE.fov + v * .22, c = new PerspectiveCamera(aspect < 1 ? f * 1.22 : f, aspect); c.position.set(-CHASE.dist(car.len) - v * .035, CHASE.up(car.h), 0); c.lookAt(CHASE.lead, car.h * CHASE.look, 0); c.setViewOffset(aspect * 1000, 1000, 0, lift * 1000, aspect * 1000, 1000); c.updateMatrixWorld();
  const at = (x: number, y: number, z: number) => { const p = new Vector3(x, y, z).project(c); return { x: p.x / 2 + .5, y: .5 - p.y / 2 }; }; return { wheels: at(-car.len / 2, 0, 0).y, roof: at(0, car.h, 0).y, left: at(-car.len / 2, car.h / 2, -car.wid / 2).x, horizon: at(1e7, CHASE.up(car.h), 0).y };
}
describe('the car in the view from behind', () => {
  it('is where the camera draws it', () => { for (const m of CARS) for (const [w, h] of SIZES) for (const v of [0, 33]) for (const lift of [0, .1]) { const a = drawn(m, w / h, v, lift), b = chaseBox(m, w / h, v, lift), at = `${m.id} ${w} ${v}`; expect(b.wheels, at).toBeCloseTo(a.wheels, 5); expect(b.horizon, at).toBeCloseTo(a.horizon, 4); expect(b.x0, at).toBeCloseTo(a.left, 5); expect(b.top, at).toBeLessThanOrEqual(a.roof + 1e-6); } });
  it('stands above a bar at the lower edge, at every speed', () => { for (const m of CARS) for (const [w, h] of SIZES) for (const floor of [.98, .9, .85, .8]) { const lift = liftFor(m, w / h, floor); expect(lift).toBeLessThanOrEqual(CHASE.most); if (lift < CHASE.most) for (const v of [0, 15, 40]) expect(chaseBox(m, w / h, v, lift).wheels, `${m.id} ${w} ${floor} ${v}`).toBeLessThanOrEqual(floor); } });
  it('leaves the picture alone when nothing stands there', () => { for (const m of CARS) expect(liftFor(m, 16 / 9, 1)).toBe(0); });
});
