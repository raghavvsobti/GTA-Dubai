import { expect, it } from 'vitest';
import { TreeDetail } from '../src/render/treeDetail';

it('holds detail through camera jitter, independently for each tree and tile', () => {
  const lod = new TreeDetail(), tile = {};
  expect([26, 24, 26, 27, 28, 27].map(d => lod.level(tile, 7, d, .5))).toEqual([1, 0, 0, 0, 1, 1]);
  expect(lod.level(tile, 7, 20, .5)).toBe(0);
  expect(lod.level(tile, 14, 26, .5)).toBe(1);
  expect(lod.level({}, 7, 26, .5)).toBe(1);
});

it('staggers neighbours without extending the near mesh range', () => {
  const lod = new TreeDetail(), tile = {};
  expect(lod.level(tile, 0, 25, 0)).toBe(1);
  expect(lod.level(tile, 7, 25, 1)).toBe(0);
  expect(lod.level(tile, 7, 30, 1)).toBe(1);
});
