import { describe, expect, test } from 'vitest';
import { readFileSync, statSync } from 'node:fs';
import { bendOf, gainOf, PHOTO, PHOTOS, photoFor, type Photo } from '../src/render/skyPhoto';
import { graded, moodOf, MOODS } from '../src/render/grade';
import type { Weather } from '../src/game/api';

const at = (deg: number, w: Weather) => photoFor(deg, { from: w, to: w, k: 1 }), lum = (c: readonly number[]) => c[0] * .3 + c[1] * .59 + c[2] * .11;
describe('photos of the sky', () => {
  test('each hour and weather has its own, the night and thick air have none', () => {
    expect([at(60, 'clear').name, at(20, 'clear').name, at(60, 'clouds').name, at(3, 'clear').name, at(-6, 'clear').name, at(40, 'rain').name]).toEqual(['clear', 'late', 'clouds', 'sunset', 'dusk', 'overcast']);
    expect(at(60, 'clear').share).toBe(1); expect(at(-12, 'clear').share).toBe(0); expect(at(60, 'fog').share).toBe(0); expect(at(60, 'sandstorm').share).toBe(0);
  });
  test('each is small, the base is 128 by 32 half floats, and the first load has none of them', () => {
    for (const n of Object.keys(PHOTOS) as Photo[]) { const f = (s: string) => statSync(`public/assets/sky/${n}${s}`).size; expect(f('.bin')).toBe(128 * 32 * 8); expect(f('.bin') + f('.webp')).toBeLessThan(400_000); expect(f('_m.webp')).toBeLessThan(60_000); }
  });
  test('the open air of a photo gets the brightness of our own sky, and leans to its colour', () => { const own = [.11, .25, .55]; for (const p of Object.values(PHOTOS)) { const g = gainOf(p.high, own), c = p.high.map((v, i) => v * g[i]); expect(lum(c) / lum(own)).toBeGreaterThan(.8); expect(lum(c) / lum(own)).toBeLessThan(1.3); } });
  test('heights bend so that the sun of the photo stands where ours does', () => { for (const [photo, sun] of [[43, 43], [47.9, 35], [19.2, 15]]) expect(90 * Math.pow(sun / 90, bendOf(photo, sun))).toBeCloseTo(photo, 0); expect(bendOf(43, 64)).toBeLessThan(1.2); });
  test('the picture that lights the world does not glide, so it needs no new light every second', () => expect(PHOTO.split('#ifdef REF')[1].split('#else')[0]).not.toContain('uPic.z'));
});
describe('the film table', () => {
  test('moods add up to one at every height of the sun and in all weather', () => { for (let d = -40; d < 80; d += 3) for (const r of [0, .5, 1]) for (const g of [0, .85]) { const w = moodOf(d, d < 0 ? 1 : 0, r, g); expect(w.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 5); expect(Math.min(...w)).toBeGreaterThanOrEqual(0); } });
  test('grey stays in order from black to white, white stays white and black nearly black', () => { for (const m of MOODS) { let last = -1; for (let i = 0; i <= 64; i++) { const c = graded(m, [i / 64, i / 64, i / 64]), l = c[0] * .2126 + c[1] * .7152 + c[2] * .0722; expect(l, `${m} ${i}`).toBeGreaterThan(last); last = l; } expect(last).toBeGreaterThan(.97); expect(Math.max(...graded(m, [0, 0, 0]))).toBeLessThan(.04); } });
  test('the night takes the brown out of lamp light but leaves a red lamp red', () => { const wall = graded('night', [.42, .33, .22]), red = graded('night', [.9, .08, .06]); expect((wall[0] - wall[2]) / wall[0]).toBeLessThan(.36); expect(red[0]).toBeGreaterThan(.85); expect(red[1]).toBeLessThan(.12); });
});
test('light from surface to surface runs in the big tiers only, and the shadow code asks how far the edge is', () => { const p = readFileSync('src/render/post.ts', 'utf8'); expect(p).toContain("s.ao > 1 ? 'SHARP LIT ' : ''"); expect(readFileSync('src/render/sun.ts', 'utf8')).toContain('size >= 2048'); });
