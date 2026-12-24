import * as THREE from 'three';

/** Opaque trim: vertex colour with per vertex roughness and metalness, so chrome, rubber and plastic share one draw call. */
export function patchRM(m: THREE.MeshStandardMaterial): void {
  m.onBeforeCompile = s => {
    s.vertexShader = 'attribute vec2 aRM; varying vec2 vRM;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vRM = aRM;');
    s.fragmentShader = 'varying vec2 vRM;\n' + s.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vRM.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vRM.y;');
  };
  m.customProgramCacheKey = () => 'ddRM'; m.userData.rm = true;
}
export function trimMaterial(): THREE.MeshStandardMaterial { const m = new THREE.MeshStandardMaterial({ vertexColors: true }); patchRM(m); return m; }
export function paintMaterial(colour: string, metal = 0.55, rough = 0.38): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({ color: new THREE.Color(colour), metalness: metal, roughness: rough, clearcoat: 1, clearcoatRoughness: 0.035, envMapIntensity: 1 });
}
/** Tinted panes and clear lamp covers: reflections stay at full strength whatever the tint. */
export function glassMaterial(): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 0.04, metalness: 0, premultipliedAlpha: true, ior: 1.52 });
  m.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `float gA = diffuseColor.a; outgoingLight = totalDiffuse * gA + totalSpecular; gA = clamp(gA + (1.0 - gA) * min(0.9, max(max(totalSpecular.r, totalSpecular.g), totalSpecular.b) * 0.35), 0.0, 1.0);
      gl_FragColor = vec4(outgoingLight, gA);`).replace('#include <premultiplied_alpha_fragment>', '');
  };
  m.customProgramCacheKey = () => 'ddGlass'; m.userData.alpha = true; return m;
}
export function lampMaterial(c: number, off: number): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(c).multiplyScalar(0.5), emissive: c, emissiveIntensity: off, roughness: 0.25 }); return m;
}
