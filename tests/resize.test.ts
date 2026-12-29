import { afterEach, expect, test, vi } from 'vitest';
import { onResize } from '../src/ui/resize';

afterEach(() => { vi.unstubAllGlobals(); });

test('a new size is told in the next picture, once, and not after the end', () => {
  let fire = () => { }, frames: (() => void)[] = [], off = 0, seen = 0, told = 0;
  vi.stubGlobal('ResizeObserver', class { constructor(f: () => void) { fire = f; } observe() { seen++; } disconnect() { off++; } });
  vi.stubGlobal('requestAnimationFrame', (f: () => void) => frames.push(f)); vi.stubGlobal('cancelAnimationFrame', (id: number) => { frames[id - 1] = () => { }; });
  const end = onResize([{} as Element, null], () => { told++; }); expect(seen).toBe(1);
  fire(); fire(); expect(told).toBe(0); expect(frames.length).toBe(1); frames[0](); expect(told).toBe(1);
  fire(); end(); frames[1](); expect(told).toBe(1); expect(off).toBe(1);
});
test('a browser without the observer is left alone', () => { vi.stubGlobal('ResizeObserver', undefined); expect(() => onResize([{} as Element], () => { })()).not.toThrow(); });
