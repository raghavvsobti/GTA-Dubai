import type * as THREE from 'three';
import { expect, test } from 'vitest';
import { Dents } from '../src/render/dents';
import { buildCar } from '../src/render/models/vehicles';

test('soot darkens the cabin and goes away again, and the black glass of the screens never turns white', () => {
  const m = buildCar('sunny', '#ffffff'), d = new Dents(), colour = (n: string) => ((m.root.getObjectByName(n) as THREE.Mesh).material as THREE.MeshStandardMaterial).color.getHex(), before = ['screens', 'cabin'].map(colour);
  d.show(m, []); expect(['screens', 'cabin'].map(colour)).toEqual(before); expect((before[0] >> 16) & 255).toBeLessThan(40);
  d.show(m, [], { stage: 2, soot: 1, burnt: 1, glow: 0 }); expect(colour('cabin')).toBeLessThan(before[1]);
  d.show(m, []); expect(['screens', 'cabin'].map(colour)).toEqual(before);
});
