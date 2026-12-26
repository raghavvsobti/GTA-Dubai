import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

/** A shader that samples a texture set its material does not load fails to compile, and the whole mesh vanishes without an error in the other tests. */
test('each world material samples only the texture sets that it loads', () => {
  const parts = readFileSync('src/render/materials.ts', 'utf8').split(/\bsets: \[/).slice(1); expect(parts.length).toBeGreaterThan(3); let used = 0;
  for (const p of parts) { const sets = p.slice(0, p.indexOf(']')); for (const m of p.matchAll(/\$\{T\('(\w+)'/g)) { used++; expect(sets, `sets: [${sets}] and T('${m[1]}')`).toContain(`'${m[1]}'`); } }
  expect(used).toBeGreaterThan(8);
});
