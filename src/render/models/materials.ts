import * as THREE from 'three';

const AO_CHUNK = `float ambientOcclusion = vORM.x; reflectedLight.indirectDiffuse *= ambientOcclusion;
#if defined( USE_CLEARCOAT )
	clearcoatSpecularIndirect *= ambientOcclusion;
#endif
#if defined( USE_ENVMAP ) && defined( STANDARD )
	float dotNVao = saturate( dot( geometryNormal, geometryViewDir ) ); reflectedLight.indirectSpecular *= computeSpecularOcclusion( dotNVao, ambientOcclusion, material.roughness );
#endif`;
/** Vertex colour plus `aORM` (baked occlusion, roughness, metalness), so chrome, rubber, leather and plastic share one draw call. */
export function patchORM(m: THREE.MeshStandardMaterial, rm = true): void {
  m.onBeforeCompile = s => {
    s.vertexShader = 'attribute vec3 aORM; varying vec3 vORM;' + (rm ? '\n' : ' varying float vEnd;\n') + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vORM = aORM;' + (rm ? '' : ' vEnd = smoothstep( 1.5, 1.7, abs( position.x ) );'));
    let f = (rm ? '' : 'varying float vEnd; ') + 'varying vec3 vORM;\n' + s.fragmentShader.replace('#include <aomap_fragment>', AO_CHUNK);
    // the walls of the door gaps lie in the shade of their own panel; nose and tail keep their light
    if (!rm) f = f.replace('float ambientOcclusion = vORM.x;', 'float ambientOcclusion = vORM.x, lit = max( smoothstep( .45, .68, vORM.x ), vEnd ); reflectedLight.directDiffuse *= lit; reflectedLight.directSpecular *= lit;\n#ifdef USE_CLEARCOAT\n clearcoatSpecularDirect *= lit;\n#endif\n');
    if (rm) f = f.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vORM.y;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vORM.z;');
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'ddORM' + rm; m.userData.rm = true;
}
export function trimMaterial(): THREE.MeshStandardMaterial { const m = new THREE.MeshStandardMaterial({ vertexColors: true, shadowSide: THREE.DoubleSide }); patchORM(m); return m; }
export function paintMaterial(colour: string, metal = 0.55, rough = 0.38): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(colour), metalness: metal, roughness: rough, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1 }); patchORM(m, false); return m;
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
