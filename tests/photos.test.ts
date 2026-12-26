import { describe, expect, test } from 'vitest';
import { aim, album, clear, fit, marks, PHOTO, photoKey, photosIn, shows } from '../src/game/photos';
import { seenIn, sightRange, type Sight } from '../src/game/sights';

const place = (n: number, x: number, y: number, o: Partial<Sight> = {}): Sight => ({ n, id: `p${n}`, group: '', name: `Place ${n}`, ar: '', hi: '', kind: 'landmark', tags: [], district: '', x, y, h: 100, r: 30, ax: x, ay: y - 60, walk: 0, model: null, status: 'open', checked: '', dated: '', status_src: '', src: '', look: [], ...o });
const EAST = 0, NORTH = Math.PI / 2, WEST = Math.PI;

describe('photo spots', () => {
  const tower = place(1, 100, 0), list = [tower, place(2, 5000, 5000)];
  test('a rolling car takes no photo, at any speed', () => { for (const v of [1, 8, 40, -3]) expect(aim(list, { x: 0, y: 0, v, look: EAST }), `${v} m/s`).toEqual({ ok: false, why: 'moving' }); expect(aim(list, { x: 0, y: 0, v: .2, look: EAST }).ok).toBe(true); });
  test('the place has to be near', () => { expect(aim(list, { x: -3000, y: 0, v: 0, look: EAST })).toEqual({ ok: false, why: 'far' }); expect(aim([], { x: 0, y: 0, v: 0, look: EAST })).toEqual({ ok: false, why: 'far' }); expect(sightRange(tower)).toBeGreaterThan(100); });
  test('the camera has to look at the place: 40 degrees to each side count, more does not, and the note knows the way to turn', () => {
    expect(PHOTO.angle).toBe(40); const deg = (d: number) => d * Math.PI / 180;
    for (const d of [0, 20, 39, -39]) expect(aim(list, { x: 0, y: 0, v: 0, look: deg(d) }), `${d} degrees`).toEqual({ ok: true, s: tower });
    // The camera looks north, the tower stands in the east: that is to the right of the picture.
    const r = aim(list, { x: 0, y: 0, v: 0, look: NORTH }); expect(r).toMatchObject({ ok: false, why: 'turn', s: tower }); expect(r.ok === false && r.why === 'turn' && r.turn).toBe(-90);
    const l = aim(list, { x: 0, y: 0, v: 0, look: -NORTH }); expect(l.ok === false && l.why === 'turn' && l.turn).toBe(90); const back = aim(list, { x: 0, y: 0, v: 0, look: WEST }); expect(back.ok).toBe(false);
    for (const d of [41, -41, 75]) expect(aim(list, { x: 0, y: 0, v: 0, look: deg(d) }).ok, `${d} degrees`).toBe(false);
  });
  test('of two places near the car the one in the picture counts, and inside a wide place every direction shows it', () => {
    const a = place(3, 100, 0), b = place(4, 0, 100); expect(aim([a, b], { x: 0, y: 0, v: 0, look: EAST })).toEqual({ ok: true, s: a }); expect(aim([a, b], { x: 0, y: 0, v: 0, look: NORTH })).toEqual({ ok: true, s: b });
    const park = place(5, 0, 0, { r: 300 }); for (const look of [EAST, NORTH, WEST]) expect(aim([park], { x: 50, y: 20, v: 0, look })).toEqual({ ok: true, s: park });
  });
  test('the profile keeps the numbers beside the places seen, and a photo is no place seen', () => {
    const d = ['Dubai Mall', 'sight:4', photoKey(7), photoKey(12)]; expect([...photosIn(d)]).toEqual([7, 12]); expect([...seenIn(d)]).toEqual([4]);
  });
  test('the kept picture is small and keeps its shape', () => { expect(fit(3840, 2160)).toEqual([640, 360]); expect(fit(1080, 2340)).toEqual([295, 640]); expect(fit(320, 200)).toEqual([320, 200]); });
  test('without a store in the browser the album keeps the pictures as long as the page', async () => {
    const a = album('test-photos'), b = new Blob(['x'], { type: 'image/jpeg' }); expect(await a.get(3)).toBeNull(); await a.put(3, b); expect(await a.get(3)).toBe(b); await a.clear(); expect(await a.get(3)).toBeNull();
  });

  describe('the place has to be in the picture', () => {
    const tower = place(1, 300, 0, { h: 100, r: 30 }), eye = { x: 0, y: 0, z: 3 }, none = () => -Infinity, all = () => true;
    /** A block of houses between x = 100 and x = 140, as high as given. */
    const block = (top: number) => (x: number, y: number) => x >= 100 && x <= 140 && Math.abs(y) < 50 ? top : -Infinity;
    test('a free view counts', () => { expect(shows(tower, eye, 0, all, none)).toBe(true); expect(marks(tower, 5).map(m => Math.round(m.z))).toEqual([20, 40, 60, 80, 100]); });
    test('a low house in front leaves the upper part in view, a high one hides the place', () => {
      expect(shows(tower, eye, 0, all, block(12))).toBe(true); expect(shows(tower, eye, 0, all, block(200))).toBe(false);
      // The line to the top of the tower passes 35 m over the ground at the block: a house of 30 m stays below it, one of 50 m does not.
      const top = marks(tower, 0).at(-1)!; expect(clear(eye, top, block(30))).toBe(true); expect(clear(eye, top, block(50))).toBe(false);
    });
    test('the part that is free has to be inside the frame', () => {
      // The camera sees up to 30 m at the tower. Behind a house of 30 m only the top is free, and the top is above the frame.
      const frame = (p: { z: number }) => p.z <= 30; expect(shows(tower, eye, 0, frame, none)).toBe(true); expect(shows(tower, eye, 0, frame, block(30))).toBe(false); expect(shows(tower, eye, 0, () => false, none)).toBe(false);
    });
    test('the place is not in its own way, and inside a wide place every picture shows it', () => {
      const own = (x: number, y: number) => Math.hypot(x - 300, y) < 35 ? 500 : -Infinity; expect(shows(tower, eye, 0, all, own)).toBe(true);
      const park = place(3, 0, 0, { h: 5, r: 200 }); expect(shows(park, { x: 50, y: 20, z: 3 }, 0, () => false, () => 1000)).toBe(true);
    });
  });
});
