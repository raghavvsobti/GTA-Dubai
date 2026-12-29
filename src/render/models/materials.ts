import * as THREE from 'three';
import { env } from '../env';
import { BEND, CITY, GLASS_IOR, OUTSIDE, STREET, baseCoat, gloss } from './finish';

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
/**
 * Light inside the car for the view from the seat. The sky map does not know the roof, and dark leather under it came out black on the screen.
 * By day it stands for the light of the windows and the bounce from the road, at night for the glow of the displays. on = 1 in the view from the seat.
 * fill = strength by day and at night. By day it comes from above and from the windscreen, follows the light on the road outside (warm and about half at 17:00, less under rain clouds),
 * and a part that has light already gets little: black leather stays black with grain, light and shade, a light headliner does not glare.
 * Polished black plastic and metal (the back of the mirror) get none. The world outside is not touched.
 */
export const cabin = { on: { value: 0 }, fill: { value: new THREE.Vector2(6.6, .16) } }, NONE = { value: 0 };
/** Fine noise in the space of the car, sharp at any distance: leather and moulded plastic get their grain from it. */
const NOISE3 = /* glsl */`vec3 cHash( vec3 p ) { p = fract( p * vec3( .1031, .11369, .13787 ) ); p += dot( p, p.yzx + 19.19 ); return fract( ( p.xxy + p.yzz ) * p.zyx ); }
float cNoise( vec3 p ) { vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3. - 2. * f ); vec2 e = vec2( 0., 1. ); return mix( mix( mix( cHash( i ).x, cHash( i + e.yxx ).x, f.x ), mix( cHash( i + e.xyx ).x, cHash( i + e.yyx ).x, f.x ), f.y ), mix( mix( cHash( i + e.xxy ).x, cHash( i + e.yxy ).x, f.x ), mix( cHash( i + e.xyy ).x, cHash( i + 1. ).x, f.x ), f.y ), f.z ); }
`;
/** inside = the parts of the cabin, they take the light of `cabin`. Both kinds share one shader. */
export function trimMaterial(inside = false): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, shadowSide: THREE.DoubleSide }); patchORM(m); const before = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    before.call(m, s, r); s.uniforms.uSeat = inside ? cabin.on : NONE; s.uniforms.uOut = { value: inside ? OUTSIDE : 0 }; s.uniforms.uFill = cabin.fill; s.uniforms.uNight = env.uNight; s.uniforms.uSunDir = env.uSunDir; s.vertexShader = 'varying vec3 vCar;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vCar = position;');
    // cells of about 1.6 mm with creases between them, only where the surface is neither metal nor polished
    s.fragmentShader = 'varying vec3 vCar;uniform float uSeat,uOut,uNight;uniform vec2 uFill;uniform vec3 uSunDir;\n' + NOISE3 + s.fragmentShader.replace('reflectedLight.indirectDiffuse *= ambientOcclusion;', 'reflectedLight.indirectDiffuse *= ambientOcclusion; float uCabin = max( uSeat, uOut ); if ( uCabin > 0. ) { float own = smoothstep( .15, .4, vORM.y ) * ( 1. - vORM.z ), side = .5 + .5 * dot( normal, normalize( viewMatrix[ 1 ].xyz * .8 + vec3( 0., 0., -.6 ) ) ), have = dot( reflectedLight.directDiffuse + reflectedLight.indirectDiffuse, vec3( .2126, .7152, .0722 ) ),  sun = smoothstep( 0., .7, uSunDir.y ), road = 1.;\n#if NUM_DIR_LIGHTS > 0\n road = min( 1., dot( directionalLights[ 0 ].color, vec3( .2126, .7152, .0722 ) ) * max( uSunDir.y, 0. ) / 4.5 ); /* the light on the road outside: low sun and rain clouds dim the cabin too */\n#endif\n vec3 day = mix( vec3( 1., .84, .64 ), vec3( 1., .97, .92 ), sun ) * ( uFill.x * ( .3 + .7 * road ) ) * ( diffuseColor.rgb * .05 + .035 ) * ( .3 + .7 * side ) * ( .5 + .5 * ambientOcclusion ) / ( 1. + have * 120. ), night = vec3( .45, .62, 1. ) * uFill.y * ( diffuseColor.rgb * .1 + .035 ) * ( .35 + .65 * ambientOcclusion ); reflectedLight.indirectDiffuse += uCabin * own * mix( day, night, uNight ); }').replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec3 q = vCar * 620.; float w = max( length( dFdx( q ) ), length( dFdy( q ) ) ), k = ( 1. - vORM.z ) * smoothstep( .42, .6, vORM.y ) * .55 / ( 1. + w * w * 3. );
if ( k > .02 ) { float n = cNoise( q ); vec3 g = vec3( cNoise( q + vec3( .3, 0., 0. ) ), cNoise( q + vec3( 0., .3, 0. ) ), cNoise( q + vec3( 0., 0., .3 ) ) ) - n; normal = normalize( normal - ( viewMatrix * vec4( g, 0. ) ).xyz * k ); roughnessFactor = clamp( roughnessFactor + ( .5 - n ) * k * .5, .05, 1. ); } }`);
  };
  m.customProgramCacheKey = () => 'ddTrim6'; if (inside) m.userData.cabin = cabin; return m;
}
/** Both dashboard screens in one mesh: the left half of the UV shows the driver display, the right half the centre screen. A thin glass lies on top. They lie in the shade of the roof: the glass gives back the cabin and not the whole sky, and by day the picture is brighter, as in a real car. */
export function screenMaterial(driver: THREE.Texture | null, centre: { value: THREE.Texture } | null): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.12, emissive: 0xffffff, emissiveMap: driver, emissiveIntensity: driver ? 0.85 : 0 }); if (!driver || !centre) return m;
  m.onBeforeCompile = s => { s.uniforms.tCentre = centre; s.uniforms.uNight = env.uNight; s.fragmentShader = 'uniform sampler2D tCentre;uniform float uNight;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= ( vEmissiveMapUv.x < .5 ? texture2D( emissiveMap, vec2( vEmissiveMapUv.x * 2., vEmissiveMapUv.y ) ) : texture2D( tCentre, vec2( vEmissiveMapUv.x * 2. - 1., vEmissiveMapUv.y ) ) ).rgb * mix( 2.2, 1., uNight );').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directSpecular *= .06; reflectedLight.indirectSpecular *= .035;'); };
  m.customProgramCacheKey = () => 'ddScreen2'; return m;
}
const PAINT_HEAD = /* glsl */`varying vec3 vCar;
${NOISE3}float gDust;
`;
/** Car paint: base coat with fine metal flakes that turn darker at a slant, clear coat with a slight orange peel, and dust along the sills. Solid white has few flakes. */
/** 1 = the usual film of dust on the lower half, 0 = washed, see the code CARWASH */ export const DIRT = { value: 1 };
export function paintMaterial(colour: string, metal?: number, rough = 0.32): THREE.MeshPhysicalMaterial {
  const c = baseCoat(colour), hsl = { h: 0, s: 0, l: 0 }; new THREE.Color(colour).getHSL(hsl); const solid = hsl.l > 0.8, m = new THREE.MeshPhysicalMaterial({ color: c, metalness: metal ?? (solid ? 0.12 : 0.55), roughness: rough, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1 }); patchORM(m, false);
  const before = m.onBeforeCompile, uFlake = { value: solid ? 0.05 : 0.17 }, uMetal = { value: solid ? 0 : 1 }, live = m.userData.live = { value: 0 };
  m.onBeforeCompile = (s, r) => {
    before.call(m, s, r); s.uniforms.uFlake = uFlake; s.uniforms.uMetal = uMetal; s.uniforms.uLive = live; s.uniforms.uDirt = DIRT; Object.assign(s.uniforms, gloss); s.vertexShader = 'varying vec3 vCar;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vCar = position;');
    s.fragmentShader = 'uniform float uFlake,uMetal,uEdge,uDirt;\n' + STREET + CITY + BEND + PAINT_HEAD + s.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n gDust = smoothstep( .62, .22, vCar.y ) * ( .35 + .65 * cNoise( vCar * vec3( 5., 9., 5. ) ) ) * ( .5 + .5 * cNoise( vCar * 38. ) ) * .5 * uDirt; diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .36, .29, .21 ), gDust * .55 );')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix( roughnessFactor, .8, gDust );').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor *= 1. - gDust;')
      .replace('#include <clearcoat_normal_fragment_maps>', `#include <clearcoat_normal_fragment_maps>
{ vec3 q = vCar * 1500.; float w = max( length( dFdx( q ) ), length( dFdy( q ) ) ), k = uFlake * ( .028 + .972 / ( 1. + w * w * .6 ) ); q *= exp2( - floor( log2( max( w, 1. ) ) + .5 ) ); /* far away several flakes share a pixel: cells grow with the distance, so the grain never ends in smooth plastic */ vec3 h = cHash( floor( q ) ); normal = normalize( normal + ( h - .5 ) * 2. * k * ( 1. + 2. * step( .95, h.z ) ) );
vec3 o = vCar * 170.; float ow = max( length( dFdx( o ) ), length( dFdy( o ) ) ), p = .011 / ( 1. + ow * ow * 4. ); if ( p > .0012 ) { float n = cNoise( o ); vec3 g = vec3( cNoise( o + vec3( .35, 0., 0. ) ) - n, cNoise( o + vec3( 0., .35, 0. ) ) - n, cNoise( o + vec3( 0., 0., .35 ) ) - n ); clearcoatNormal = normalize( clearcoatNormal + ( viewMatrix * vec4( g, 0. ) ).xyz * p ); } }`)
      .replace('#include <lights_physical_fragment>', `{ float slant = 1. - saturate( dot( normal, normalize( vViewPosition ) ) ); diffuseColor.rgb *= 1. - slant * slant * uMetal * uEdge; }
#include <lights_physical_fragment>
material.clearcoat *= 1. - gDust * .8; material.clearcoatF0 = vec3( uGloss.x );
material.clearcoatRoughness += ddBend( length( fwidth( normalize( vNormal ) ) ) / max( length( fwidth( vViewPosition ) ), 1e-5 ), vCar.y, inverseTransformDirection( reflect( - normalize( vViewPosition ), clearcoatNormal ), viewMatrix ).y ) * mix( 1., .38, uLive ); /* the real street has no drips, it may be sharp */`)
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
 vec3 ccR = inverseTransformDirection( reflect( - geometryViewDir, geometryClearcoatNormal ), viewMatrix ); clearcoatRadiance = clearcoatRadiance * ddStreet( ccR ) + ddCity( ccR );
 vec3 bsR = inverseTransformDirection( reflect( - geometryViewDir, geometryNormal ), viewMatrix ); radiance = radiance * mix( 1., ddStreet( bsR ), .6 ) + ddCity( bsR ) * .5;
#endif`);
  };
  m.customProgramCacheKey = () => 'ddPaint11'; return m;
}
/** Tinted panes and clear lamp covers: reflections stay at full strength whatever the tint. */
export function glassMaterial(): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 0.04, metalness: 0, premultipliedAlpha: true, ior: GLASS_IOR, envMapIntensity: 2.6 });
  m.onBeforeCompile = s => {
    // a thin film of dust: a dark pane that faces the sun is grey, not a hole. On clear panes the small share of colour keeps it away.
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = max( diffuseColor.rgb, vec3( .036, .039, .042 ) );').replace('#include <opaque_fragment>', `float gA = diffuseColor.a; outgoingLight = totalDiffuse * gA + totalSpecular; gA = clamp(gA + (1.0 - gA) * min(0.9, max(max(totalSpecular.r, totalSpecular.g), totalSpecular.b) * 0.35), 0.0, 1.0);
      gl_FragColor = vec4(outgoingLight, gA);`).replace('#include <premultiplied_alpha_fragment>', '');
  };
  m.customProgramCacheKey = () => 'ddGlass2'; m.userData.alpha = true; return m;
}
export function lampMaterial(c: number, off: number): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(c).multiplyScalar(0.5), emissive: c, emissiveIntensity: off, roughness: 0.25 });
  // a lit lamp is white where you look straight into it and has its colour towards the edge; the glow round it comes from the bloom
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ float e = max( totalEmissiveRadiance.r, totalEmissiveRadiance.b ), f = saturate( dot( normal, normalize( vViewPosition ) ) ); f *= f * f; totalEmissiveRadiance = totalEmissiveRadiance * ( .6 + .7 * f ) + vec3( e * .30 * smoothstep( 1.5, 8., e ) * f * f ); }'); };
  m.customProgramCacheKey = () => 'ddLamp1'; return m;
}
