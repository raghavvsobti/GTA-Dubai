import { describe, expect, it } from 'vitest';
import { facadePattern, sightGroup } from '../src/render/models/landmarks';

const GROUPS = ['', 'coast', 'creekside', 'downtown', 'icons', 'metro', 'nature', 'oldtown', 'palm', 'parks'];
/** The branches on the outer level: text after "if (" up to its closing bracket, and whether an "else" ties it to the one before. */
function branches(glsl: string) {
  const out: { cond: string; els: boolean }[] = [];
  for (const m of glsl.matchAll(/^(?:\} ?)?(else )?if \( (kind [^\n]*)/gm)) { let d = 1, i = 0; const t = m[2]; for (; i < t.length && d; i++) d += t[i] === '(' ? 1 : t[i] === ')' ? -1 : 0; out.push({ cond: t.slice(0, i - 1).trim(), els: !!m[1] }); }
  return out;
}
const holds = (cond: string, kind: number, fRough: number) => new Function('kind', 'fRough', `return ${cond}`)(kind, fRough) as boolean;

describe('facade kinds in the landmark shader', () => {
  for (const g of GROUPS) it(`${g || 'shared'}: one branch per kind, no deep chain`, async () => {
    const list = branches(facadePattern((await sightGroup(g)).glsl)); expect(list.length).toBeGreaterThan(7);
    let depth = 0; for (const b of list) { depth = b.els ? depth + 1 : 0; expect(depth, b.cond).toBeLessThanOrEqual(1); }
    // for each kind and roughness the flat list runs at most one branch, as the chain did
    for (let kind = 0; kind <= 130; kind++) for (const rough of [.2, .96, .99]) { let ran = 0, before = false; for (const b of list) { const ok: boolean = holds(b.cond, kind, rough) && !(b.els && before); if (ok) ran++; before = b.els ? before || ok : ok; } expect(ran, `kind ${kind}`).toBeLessThanOrEqual(1); }
  });
});
