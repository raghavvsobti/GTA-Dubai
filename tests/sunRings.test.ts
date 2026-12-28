import * as THREE from 'three';
import { expect, test } from 'vitest';
import { Sun } from '../src/render/sun';

/** Runs n frames and lists which rings are drawn in each. */
const frames = (s: Sun, n: number, dir: THREE.Vector3, at = new THREE.Vector3()) => Array.from({ length: n }, () => { s.update(at, 1, 0, dir); return s.lights.map((l, i) => { const on = l.shadow.needsUpdate; l.shadow.needsUpdate = false; return on ? i : -1; }).filter(i => i >= 0).join(''); });

test('a new tile and a small step of the sun draw one of the wide rings a frame, a jump draws all at once', () => {
  const s = new Sun(new THREE.Scene()), d = new THREE.Vector3(.5, .7, .4).normalize(); s.tier(1024);
  expect(frames(s, 1, d)).toEqual(['012']); const calm = frames(s, 42, d); expect(calm.filter(q => q.includes('2')).length).toBe(3); expect(calm.every(q => q !== '012')).toBe(true); expect(calm.every(q => q.includes('0'))).toBe(true);
  s.soon(); expect(frames(s, 3, d)[2]).toContain('2');
  d.applyAxisAngle(new THREE.Vector3(0, 1, 0), .0018); const small = frames(s, 3, d); expect(small[1]).toContain('1'); expect(small[2]).toContain('2'); expect(small[0]).not.toBe('012');
  d.applyAxisAngle(new THREE.Vector3(0, 1, 0), .3); expect(frames(s, 1, d)).toEqual(['012']); s.touch(); expect(frames(s, 1, d)).toEqual(['012']);
});
