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
/** Fine noise in the space of the car, sharp at any distance: leather and moulded plastic get their grain from it. */
const NOISE3 = /* glsl */`vec3 cHash( vec3 p ) { p = fract( p * vec3( .1031, .11369, .13787 ) ); p += dot( p, p.yzx + 19.19 ); return fract( ( p.xxy + p.yzz ) * p.zyx ); }
float cNoise( vec3 p ) { vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3. - 2. * f ); vec2 e = vec2( 0., 1. ); return mix( mix( mix( cHash( i ).x, cHash( i + e.yxx ).x, f.x ), mix( cHash( i + e.xyx ).x, cHash( i + e.yyx ).x, f.x ), f.y ), mix( mix( cHash( i + e.xxy ).x, cHash( i + e.yxy ).x, f.x ), mix( cHash( i + e.xyy ).x, cHash( i + 1. ).x, f.x ), f.y ), f.z ); }
`;
export function trimMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, shadowSide: THREE.DoubleSide }); patchORM(m); const before = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    before.call(m, s, r); s.vertexShader = 'varying vec3 vCar;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vCar = position;');
    // cells of about 1.6 mm with creases between them, only where the surface is neither metal nor polished
    s.fragmentShader = 'varying vec3 vCar;\n' + NOISE3 + s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec3 q = vCar * 620.; float w = max( length( dFdx( q ) ), length( dFdy( q ) ) ), k = ( 1. - vORM.z ) * smoothstep( .42, .6, vORM.y ) * .55 / ( 1. + w * w * 3. );
if ( k > .02 ) { float n = cNoise( q ); vec3 g = vec3( cNoise( q + vec3( .3, 0., 0. ) ), cNoise( q + vec3( 0., .3, 0. ) ), cNoise( q + vec3( 0., 0., .3 ) ) ) - n; normal = normalize( normal - ( viewMatrix * vec4( g, 0. ) ).xyz * k ); roughnessFactor = clamp( roughnessFactor + ( .5 - n ) * k * .5, .05, 1. ); } }`);
  };
  m.customProgramCacheKey = () => 'ddTrim2'; return m;
}
/** Both dashboard screens in one mesh: the left half of the UV shows the driver display, the right half the centre screen. A thin glass lies on top. */
export function screenMaterial(driver: THREE.Texture | null, centre: THREE.Texture | null): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.12, emissive: 0xffffff, emissiveMap: driver, emissiveIntensity: driver ? 0.85 : 0 }); if (!driver || !centre) return m;
  m.onBeforeCompile = s => { s.uniforms.tCentre = { value: centre }; s.fragmentShader = 'uniform sampler2D tCentre;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= ( vEmissiveMapUv.x < .5 ? texture2D( emissiveMap, vec2( vEmissiveMapUv.x * 2., vEmissiveMapUv.y ) ) : texture2D( tCentre, vec2( vEmissiveMapUv.x * 2. - 1., vEmissiveMapUv.y ) ) ).rgb;'); };
  m.customProgramCacheKey = () => 'ddScreen'; return m;
}
const PAINT_HEAD = /* glsl */`varying vec3 vCar;
${NOISE3}float gDust;
`;
/** Car paint: base coat with fine metal flakes that turn darker at a slant, clear coat with a slight orange peel, and dust along the sills. Solid white has few flakes. */
export function paintMaterial(colour: string, metal?: number, rough = 0.36): THREE.MeshPhysicalMaterial {
  const c = new THREE.Color(colour), hsl = { h: 0, s: 0, l: 0 }; c.getHSL(hsl); const solid = hsl.l > 0.8, m = new THREE.MeshPhysicalMaterial({ color: c, metalness: metal ?? (solid ? 0.12 : 0.55), roughness: rough, clearcoat: 1, clearcoatRoughness: 0.025, envMapIntensity: 1 }); patchORM(m, false);
  const before = m.onBeforeCompile, uFlake = { value: solid ? 0.05 : 0.17 };
  m.onBeforeCompile = (s, r) => {
    before.call(m, s, r); s.uniforms.uFlake = uFlake; s.vertexShader = 'varying vec3 vCar;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vCar = position;');
    s.fragmentShader = 'uniform float uFlake;\n' + PAINT_HEAD + s.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n gDust = smoothstep( .62, .22, vCar.y ) * ( .35 + .65 * cNoise( vCar * vec3( 5., 9., 5. ) ) ) * ( .5 + .5 * cNoise( vCar * 38. ) ) * .5; diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .36, .29, .21 ), gDust * .55 );')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix( roughnessFactor, .8, gDust );').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor *= 1. - gDust;')
      .replace('#include <clearcoat_normal_fragment_maps>', `#include <clearcoat_normal_fragment_maps>
{ vec3 q = vCar * 1500.; float w = max( length( dFdx( q ) ), length( dFdy( q ) ) ), k = uFlake / ( 1. + w * w * .6 ); normal = normalize( normal + ( cHash( floor( q ) ) - .5 ) * 2. * k );
vec3 o = vCar * 170.; float ow = max( length( dFdx( o ) ), length( dFdy( o ) ) ), p = .011 / ( 1. + ow * ow * 4. ); if ( p > .0012 ) { float n = cNoise( o ); vec3 g = vec3( cNoise( o + vec3( .35, 0., 0. ) ) - n, cNoise( o + vec3( 0., .35, 0. ) ) - n, cNoise( o + vec3( 0., 0., .35 ) ) - n ); clearcoatNormal = normalize( clearcoatNormal + ( viewMatrix * vec4( g, 0. ) ).xyz * p ); } }`)
      .replace('#include <lights_physical_fragment>', `{ float slant = 1. - saturate( dot( normal, normalize( vViewPosition ) ) ); diffuseColor.rgb *= 1. - slant * slant * uFlake * 2.4; }
#include <lights_physical_fragment>
material.clearcoat *= 1. - gDust * .8;`);
  };
  m.customProgramCacheKey = () => 'ddPaint2'; return m;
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
