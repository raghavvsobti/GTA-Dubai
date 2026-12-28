import { afterEach, expect, test, vi } from 'vitest';
import { displayPace, PACE, screenTexture } from '../src/render/models/textures';

afterEach(() => vi.unstubAllGlobals());
test('the driver display is drawn ten times a second for the driver and not at all on the way for a camera outside', () => {
  const g: unknown = new Proxy({}, { get: (_, k) => () => k === 'measureText' ? { width: 10 } : { addColorStop() {} }, set: () => true }); vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => g }) });
  let t = 1e6; vi.spyOn(performance, 'now').mockImplementation(() => t); const s = screenTexture()!;
  const drive = (sec: number, wait: number) => { t += 5000; const a = s.texture.version; for (let i = 0; i < sec * 60; i++) { t += 1000 / 60; s.set(i, .5, 'D', undefined, undefined, wait); } return s.texture.version - a; };
  const n = drive(10, PACE.seat); expect(n).toBeGreaterThan(60); expect(n).toBeLessThanOrEqual(101);
  // Nothing new to show: no picture.
  const a = s.texture.version; for (let i = 0; i < 600; i++) { t += 1000 / 60; s.set(599, .5, 'D', undefined, undefined, PACE.seat); } expect(s.texture.version - a).toBeLessThanOrEqual(1); vi.restoreAllMocks();
});
test('a camera outside gets one picture of the display when the car stops, and somebody who is near gets all of them', () => {
  const due = displayPace(); expect(due(false, 80)).toBe(Infinity); for (let i = 0; i < 600; i++) expect(due(false, 80 + i % 3)).toBe(Infinity);
  expect(due(false, 0)).toBe(0); expect(due(false, 0)).toBe(Infinity); expect(due(true, 0)).toBe(PACE.seat); expect(due(true, 90)).toBe(PACE.seat); expect(due(false, 90)).toBe(Infinity); expect(due(false, .2)).toBe(0);
});
