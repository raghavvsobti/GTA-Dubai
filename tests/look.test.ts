import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { LookStage, shift } from '../src/game/story/director';
import { lookOf } from '../src/game/look';
import { newProfile, save } from '../src/game/save';
import { newStory } from '../src/game/story/engine';
import { SCRIPT } from '../src/game/story/script';
import { FIRST, LOOK } from '../src/game/story/types';
import { fileFor } from '../src/render/cast';
import { Eye } from '../src/render/outings/live';

const stage = (aspect: number, free: { x: number; y: number; w: number; h: number }) => {
  const camera = new THREE.PerspectiveCamera(50, aspect, .1, 100), scene = new THREE.Scene(), went: number[] = [], room = { mark: { x: 0, y: 0, z: 0, h: 0 }, shots: new Map(), goes: [], extras: [], gazes: [], grips: [], scene, key: new THREE.DirectionalLight(), tier: 'low', id: 'twobed', feet() {}, step() {}, before() {}, close() {} }, cast = { fine: false, set() {}, update() {}, watch() {}, clear() {}, go(_: string, __: number, ___: number, turn: number) { went.push(turn); } };
  const s = new LookStage({ renderer: { shadowMap: { enabled: true }, toneMappingExposure: 1 }, camera } as never, room as never, cast as never, LOOK); s.free = free;
  /** Place on the screen of a height above the feet, in shares of the free area. */
  const at = (z: number, side = 0) => { camera.updateMatrixWorld(); camera.updateProjectionMatrix(); const m = room.mark, v = new THREE.Vector3(m.x - Math.sin(m.h) * side, z, -(m.y + Math.cos(m.h) * side)).project(camera); return [((v.x + 1) / 2 - free.x) / free.w, ((1 - v.y) / 2 - free.y) / free.h]; };
  return { s, at, went, cast, scene, run: (n = 200) => { for (let i = 0; i < n; i++) s.step(1 / 60, 0, true); } };
};
describe('the character screen', () => {
  it.each([['wide screen', 16 / 9, { x: .3375, y: 0, w: .6625, h: 1 }], ['upright phone', 390 / 844, { x: 0, y: 0, w: 1, h: .4 }], ['tablet', 4 / 3, { x: .42, y: 0, w: .58, h: 1 }]] as const)('shows the person from the hip up in the middle of the free part: %s', (_, aspect, free) => {
    const { at, run } = stage(aspect, free); run(1); const [x, top] = at(1.80), hip = at(.95)[1]; expect(x).toBeCloseTo(.5, 1); expect(top).toBeGreaterThan(.03); expect(top).toBeLessThan(.2); expect(hip).toBeGreaterThan(.75); expect(hip).toBeLessThan(1); for (const side of [-.33, .33]) { const [u] = at(1.2, side); expect(u).toBeGreaterThan(.03); expect(u).toBeLessThan(.97); }
  });
  it('turns with a finger, and goes from the face to the whole person', () => {
    const { s, at, run, went } = stage(16 / 9, { x: .34, y: 0, w: .66, h: 1 }); run(); const was = went.at(-1)!; s.orbit(200, 0); run(); expect(went.at(-1)! - was).toBeGreaterThan(60);
    s.orbit(0, 0, 30); run(); expect(at(1.80)[1]).toBeGreaterThan(.02); expect(at(1.45)[1]).toBeGreaterThan(.8); s.orbit(0, 0, -60); run(); expect(at(1.80)[1]).toBeGreaterThan(.02); expect(at(0)[1]).toBeLessThan(1);
  });
  it('has large pictures and its own lights for one person, and gives them back', () => {
    const { s, cast, scene } = stage(16 / 9, { x: 0, y: 0, w: 1, h: 1 }), lamps = () => scene.children.filter(o => (o as THREE.SpotLight).isSpotLight).length; expect(cast.fine).toBe(true); expect(lamps()).toBe(4); s.close(); expect(cast.fine).toBe(false); expect(lamps()).toBe(0);
    for (const n of ['h_m_a02_c', 'h_f_a05_c']) { expect(fileFor(n, 'low', 'hero', false, true), n).toBeGreaterThanOrEqual(2048); expect(fileFor(n, 'low', 'hero', false), n).toBeLessThanOrEqual(1024); }
  });
  it('nobody is drawn wide in front of the city either: the camera of the outings keeps the shape of the screen', () => {
    for (const a of [16 / 9, 390 / 844]) for (const f of [{ x: .34, y: 0, w: .66, h: 1 }, { x: 0, y: 0, w: 1, h: .55 }]) {
      const c = new THREE.PerspectiveCamera(40, a, .1, 100); new Eye({ camera: c } as never).lens(40, f); const at = (x: number, y: number) => new THREE.Vector3(x, y, -5).project(c), o = at(0, 0); expect((at(1, 0).x - o.x) * a / (at(0, 1).y - o.y)).toBeCloseTo(1, 5); expect((o.x + 1) / 2).toBeCloseTo(f.x + f.w / 2, 5);
    }
  });
  it('nobody is drawn wide: a metre is as wide as it is high, with a panel on the screen too', () => {
    for (const a of [16 / 9, 390 / 844]) for (const f of [null, { x: .34, y: 0, w: .66, h: 1 }, { x: 0, y: 0, w: 1, h: .55 }]) {
      const c = new THREE.PerspectiveCamera(40, a, .1, 100); shift(c, f); shift(c, f); const at = (x: number, y: number) => new THREE.Vector3(x, y, -5).project(c), o = at(0, 0), w = (at(1, 0).x - o.x) * a, h = at(0, 1).y - o.y;
      expect(w / h).toBeCloseTo(1, 5); if (f) { expect((o.x + 1) / 2).toBeCloseTo(f.x + f.w / 2, 5); expect((1 - o.y) / 2).toBeCloseTo(f.y + f.h / 2, 5); }
    }
  });
});

describe('the first standard look', () => {
  const file = (o: object) => save.read(JSON.stringify({ ...newProfile('A'), ...o }))!;
  it('gives way to the new one once, and can be chosen again', () => {
    expect(lookOf(file({ figure: undefined, look: FIRST }))).toEqual(LOOK); expect(file({ figure: undefined, look: FIRST }).figure).toBe(2); expect(lookOf(file({ figure: 2, look: FIRST }))).toEqual(FIRST);
  });
  it('leaves a look of one\'s own alone', () => { const own = { ...FIRST, outfit: 2, colour: 1 }; expect(lookOf(file({ figure: undefined, look: own }))).toEqual(own); expect(lookOf(file({ figure: undefined, look: LOOK }))).toEqual(LOOK); });
  it('gives way in a story of an old save too', () => { const story = { ...newStory(SCRIPT, FIRST) }; expect(lookOf(file({ figure: undefined, look: undefined, story }))).toEqual(LOOK); });
});
