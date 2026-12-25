import * as THREE from 'three';
import { env } from './materials';
import type { Scene3 } from './scene';

/** Coarse terrain of the whole emirate with a map picture on it. It sinks where detailed tiles are loaded. */
export function farTerrain(f: { x0: number; y0: number; w: number; h: number; step: number; cols: number; rows: number; z: number[] }, url: string, s: Scene3) {
  const n = f.cols * f.rows, p = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx: number[] = []; for (let j = 0; j < f.rows; j++) for (let i = 0; i < f.cols; i++) { const k = j * f.cols + i, x = f.x0 + i * f.step, y = f.y0 + j * f.step; p.set([x, f.z[k], -y], k * 3); uv.set([(x - f.x0) / f.w, (y - f.y0) / f.h], k * 2); if (i && j) { const a = k - f.cols - 1, b = k - f.cols, c = k, d = k - 1; idx.push(a, b, c, a, c, d); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); const t = new THREE.TextureLoader().load(url); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: 1 }); m.onBeforeCompile = q => { q.uniforms.uFar = env.uFar; q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nuniform float uFar;').replace('#include <project_vertex>', '{ vec4 wp = modelMatrix * vec4(transformed,1.); float d = distance(wp.xz, cameraPosition.xz); transformed.y -= 3. + 45.*(1.-smoothstep(uFar*.9, uFar*1.7+900., d)); }\n#include <project_vertex>'); };
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = -1; o.position.set(-s.ox, 0, s.oy); return o;
}
