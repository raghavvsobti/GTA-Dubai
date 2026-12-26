import { describe, expect, it } from 'vitest';
import { girder, Mesher, nodes } from '../src/render/transit';

// A track between its bridge and the ground: the section changes from a girder on columns to a trough.
const down = [0, 0, 9, 0, 30, 0, 6, 0, 60, 0, 3, 0, 90, 0, 0, 0], up = [0, 0, 0, 0, 30, 0, 3, 0, 60, 0, 6, 0, 90, 0, 9, 0];

describe('viaduct of the metro', () => {
  it.each([['down', down, true], ['down', down, false], ['up', up, true], ['up', up, false]] as const)('keeps one section on the way %s, %#', (_, line, near) => {
    const m = new Mesher(); expect(() => girder(m, nodes(line, 4, 2, 3, [4, 4, 4, 4]), 0, 0, near)).not.toThrow();
    const g = m.build(), p = g.getAttribute('position').array; expect(p.length).toBeGreaterThan(0); expect([...p].every(Number.isFinite)).toBe(true);
  });
});
