import * as THREE from 'three';
import { describe, expect, test } from 'vitest';
import { makeMaterials } from '../src/render/materials';

/** Apple devices and many phones read 16 textures in one shader. With one more the shader does not link and the thing is not drawn at all.
 *  Three.js and the light of the city take: sky, table of the metal light, map of the street lamps, three shadow maps. */
const LIMIT = 16, LIGHT = 6;
describe('no material of the city needs more textures than a phone has', () => {
  for (const q of [1, 2]) test(`quality ${q}`, () => {
    const rows = Object.entries(makeMaterials(q)).filter(([, m]) => m instanceof THREE.MeshStandardMaterial).map(([name, x]) => {
      const m = x as THREE.MeshStandardMaterial, std = THREE.ShaderLib.standard, sh = { uniforms: {}, vertexShader: std.vertexShader, fragmentShader: std.fragmentShader }; m.onBeforeCompile(sh as never, null as never);
      const f = sh.fragmentShader, own = new Set<string>(); for (const d of f.matchAll(/uniform\s+(?:(?:low|medium|high)p\s+)?[iu]?sampler\w+\s+([^;]+);/g)) for (const n of d[1].split(',')) if ((f.match(new RegExp(`\\b${n.trim()}\\b`, 'g')) ?? []).length > 1) own.add(n.trim());
      return { name, n: own.size + LIGHT + ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap', 'alphaMap'].filter(k => m[k as 'map'] || k === 'map' && ['water', 'ground', 'far'].includes(name) /* the satellite picture of a tile, set later */).length, own: [...own].join(' ') };
    });
    expect(rows.length).toBeGreaterThan(6); expect(rows.find(r => r.name === 'building')!.n).toBeGreaterThan(12); expect(rows.filter(r => r.n > LIMIT)).toEqual([]);
  });
});
