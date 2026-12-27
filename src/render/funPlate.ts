import * as THREE from 'three';
import type { CarModel } from './models/assemble';
import { plateMaps } from './plates';

/** Puts the number plate of the sticker book on a car. Unset = the plate of the model stays. */
export function dressPlate(m: CarModel, num?: string) {
  if (!num) return; const p = plateMaps(num), mesh = m.root.getObjectByName('plates') as THREE.Mesh | undefined; if (!p || !mesh) return;
  const mat = mesh.material as THREE.MeshPhysicalMaterial; mat.map = p.map; mat.bumpMap = p.bump; mat.needsUpdate = true;
}
