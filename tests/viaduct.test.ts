import { describe, expect, it } from 'vitest';
import { girder, Mesher, nodes } from '../src/render/transit';

// A track that comes down from its bridge into the ground: the section changes from a girder on columns to a trough.
const down = nodes([0, 0, 9, 0, 30, 0, 6, 0, 60, 0, 3, 0, 90, 0, 0, 0], 4, 2, 3, [4, 4, 4, 4]);

describe('viaduct of the metro', () => {
  it.each([true, false])('keeps one section from the bridge down to the ground, near %s', near => {
    const m = new Mesher(); expect(() => girder(m, down, 0, 0, near)).not.toThrow();
    const g = m.build(), p = g.getAttribute('position').array; expect(p.length).toBeGreaterThan(0); expect([...p].every(Number.isFinite)).toBe(true);
  });
});
