import { expect, test } from 'vitest';
import { Scene3, TIERS } from '../src/render/scene';

/** A canvas that gets a width is empty at once, also with the same width. The last picture stays on it while the programs of a new tier are linked. */
test('a new tier does not touch the canvas', () => {
  let sizes = 0; const s = Object.assign(Object.create(Scene3.prototype), { renderer: { shadowMap: { enabled: true }, setSize: () => { sizes++; }, setPixelRatio: () => { sizes++; }, getPixelRatio: () => 1, domElement: { clientWidth: 8, clientHeight: 8 } }, sun: { tier() {} }, clouds: { tier() {} }, photos: { tier() {} } }) as Scene3;
  for (const n of ['low', 'medium', 'high', 'ultra'] as const) s.applyTier(TIERS[n]); expect(sizes).toBe(0);
});
