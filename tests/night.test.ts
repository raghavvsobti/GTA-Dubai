import { describe, expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { Eye, OPEN } from '../src/game/eye';
import type { World } from '../src/core/world';
import { EF } from '../src/core/types';

/** One long road that lies in a tunnel or not. */
const road = (tunnel: boolean) => ({ edgesNear: () => [{ flags: tunnel ? EF.TUNNEL : 0, hw: 5 }], project: (_e: unknown, _x: number, _y: number, p = { over: 0, lat: 0, i: 0, t: 0 }) => Object.assign(p, { over: 0, lat: 0, i: 0, t: 0 }), centreZ: () => 0, buildingsNear: () => [] }) as unknown as World;
const at = { x: 0, y: 0, z: 0 }, run = (e: Eye, w: World, s: number, night = 0) => { for (let i = 0; i < s * 60; i++) e.step(w, at, night, 1 / 60); return e.k; };

describe('the eye', () => {
  test('gets used to a tunnel slowly and to the sun faster', () => { const e = new Eye(); expect(run(e, road(false), 1)).toBe(1); expect(run(e, road(true), .4)).toBeLessThan(1.15); expect(run(e, road(true), 8)).toBeCloseTo(OPEN, 1); expect(run(e, road(false), .3)).toBeGreaterThan(1.1); expect(run(e, road(false), 5)).toBeCloseTo(1, 2); });
  test('has nothing to do at night, and rests in the menus', () => { const e = new Eye(); expect(run(e, road(true), 5, 1)).toBe(1); run(e, road(true), 5); expect(e.step(null, null, 0, .1)).toBe(1); });
});
test('the light in the air is a picture and no light: the shaders of the city stay as they are', () => {
  const s = readFileSync('src/render/halo.ts', 'utf8'); expect(s).not.toMatch(/new THREE\.\w+Light\(/); expect(s).toContain("'high'"); const p = readFileSync('src/render/post.ts', 'utf8'); expect(p).toContain('s.bloom ? { STREAK');
});
test('no surface writes light that is no number or below zero, or the mirror picture of the car turns it black', () => expect(readFileSync('src/render/materials.ts', 'utf8')).toMatch(/isnan\(gl_FragColor\.rgb\)[^;]*\)gl_FragColor\.rgb=vec3\(0\.\);gl_FragColor\.rgb=clamp/));
test('the light under a lamp stays in the middle of its cone', () => { const s = readFileSync('src/render/halo.ts', 'utf8'); expect(s).toContain('vQ=vec3((uv.x*2.-1.)*w,v,w)'); expect(s).toContain('q=vQ.x/vQ.z'); });
