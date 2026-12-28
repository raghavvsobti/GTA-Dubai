import { afterEach, expect, test, vi } from 'vitest';
import { PACE, screenTexture } from '../src/render/models/textures';

afterEach(() => vi.unstubAllGlobals());
test('the driver display is drawn ten times a second for the driver and once a second for a camera outside', () => {
  const g: unknown = new Proxy({}, { get: (_, k) => () => k === 'measureText' ? { width: 10 } : { addColorStop() {} }, set: () => true }); vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => g }) });
  let t = 1e6; vi.spyOn(performance, 'now').mockImplementation(() => t); const s = screenTexture()!;
  const drive = (sec: number, wait: number) => { t += 5000; const a = s.texture.version; for (let i = 0; i < sec * 60; i++) { t += 1000 / 60; s.set(i, .5, 'D', undefined, undefined, wait); } return s.texture.version - a; };
  expect(drive(10, PACE.outside)).toBeLessThanOrEqual(11); const n = drive(10, PACE.seat); expect(n).toBeGreaterThan(60); expect(n).toBeLessThanOrEqual(101);
  // Nothing new to show: no picture.
  const a = s.texture.version; for (let i = 0; i < 600; i++) { t += 1000 / 60; s.set(599, .5, 'D', undefined, undefined, PACE.seat); } expect(s.texture.version - a).toBeLessThanOrEqual(1); vi.restoreAllMocks();
});
