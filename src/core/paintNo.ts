/** The number between 0 and 1 that chooses the paint of a car of the traffic, from its id. The drawing and a car that somebody takes over read the same one. */
export const paintNo = (n: number) => { let h = Math.imul(n ^ 0x5bd1e995, 0x85ebca6b); h = Math.imul(h ^ h >>> 13, 0xc2b2ae35); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
