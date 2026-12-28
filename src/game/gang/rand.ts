/** Chance that can be repeated: the same number gives the same person and the same list of the day. */
export const part = (seed: number, salt = 0) => { let a = (Math.floor(seed) ^ Math.imul(salt + 1, 0x9e3779b1)) >>> 0; a = Math.imul(a ^ a >>> 15, a | 1); a ^= a + Math.imul(a ^ a >>> 7, a | 61); return ((a ^ a >>> 14) >>> 0) / 4294967296; };
