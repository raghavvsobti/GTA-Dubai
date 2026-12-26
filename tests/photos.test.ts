import { describe, expect, test } from 'vitest';
import { aim, album, fit, PHOTO, photoKey, photosIn } from '../src/game/photos';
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
});
