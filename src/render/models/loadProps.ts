/**
 * Loads public/assets/models/props.glb and hands out merged geometries for THREE.InstancedMesh.
 *
 *   const lib = await loadProps(), mesh = new THREE.InstancedMesh(lib.palm.near, propMaterial(), 200);
 *
 * Attributes: position, normal, color (linear, with baked occlusion), aORM (occlusion, roughness, metalness, as on the cars)
 * and aGlow (0 none, 1 lit at night, 2 red lens, 3 amber lens, 4 green lens). Street lights follow `glow.value`.
 * A signal needs one more attribute per instance. Clone the geometry first, the library copy is shared:
 *   geometry.setAttribute('aState', new THREE.InstancedBufferAttribute(new Float32Array(count), 1)); // 0 off, 1 red, 2 amber, 3 green
 */
import * as THREE from 'three';
import { gltfLoader } from './load';
import { WEAR_BEGIN, WEAR_COLOUR, WEAR_HEAD, WEAR_VERTEX } from './wear';
import { fallbackProp, PROP_IDS, type PropId, type PropLods } from './props';

export { SIGNAL_LAMPS, PROP_IDS, GANTRY_SPAN, PIER_HEIGHT, DECK_LENGTH, DECK_RAIL, DECK_TRACKS, METRO_CAR_PITCH } from './props';
export type { PropId, PropLods } from './props';

/** Night factor for every lit surface, 0 by day to 1 at night. Shared by all prop materials. */
export const glow = { value: 0 };
let mat: THREE.MeshStandardMaterial | null = null, lib: Promise<Record<PropId, PropLods>> | null = null;

/** Lenses of a signal: rows of small lamps up close, an even disc from far away with the same light in sum. */
const LENS = /* glsl */`
if ( vLit.z > 1.5 ) { vec2 q = vWear.zy / .024; q.x += .5 * mod( floor( q.y ), 2. ); float w = fwidth( q.y ), d = 1. - smoothstep( .26, .42, length( fract( q ) - .5 ) ); gLed = mix( .28 + 2.1 * d, 1., smoothstep( .25, .7, w ) ); diffuseColor.rgb *= mix( .55, 1.5, gLed * .5 ); }`;

/** One material for every prop, so a street needs one shader program. Two sided, because leaves and beams are single sheets. */
export function propMaterial(): THREE.Material {
  if (mat) return mat;
  const m = mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide }); m.name = 'props';
  m.onBeforeCompile = s => {
    s.uniforms.uGlow = glow;
    s.vertexShader = 'attribute vec3 aORM; attribute float aGlow; attribute float aState; varying vec3 vORM; varying vec3 vLit;\n' + WEAR_VERTEX + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vORM = aORM; vLit = vec3( 0.0 );
      if ( aGlow > 0.5 && aGlow < 1.5 ) vLit.x = 1.0;
      else if ( aGlow > 1.5 && abs( aGlow - aState - 1.0 ) < 0.25 ) vLit = vec3( 0.0, 1.0, aGlow );
      else if ( aGlow > 1.5 ) vLit.z = aGlow;` + WEAR_BEGIN);
    s.fragmentShader = 'uniform float uGlow; varying vec3 vORM; varying vec3 vLit; float gLed = 1.0;\n' + WEAR_HEAD + s.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>' + WEAR_COLOUR + LENS)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix( vORM.y, .85, gWear );').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vORM.z * ( 1. - gWear );')
      .replace('#include <emissivemap_fragment>', `
      totalEmissiveRadiance += vec3( 1.0, 0.80, 0.52 ) * ( vLit.x * uGlow * mix( 0.5, 6.0, smoothstep( 0.2, 0.9, diffuseColor.g ) ) );
      if ( vLit.y > 0.5 ) totalEmissiveRadiance += 1.6 * gLed * ( vLit.z < 2.5 ? vec3( 1.0, 0.012, 0.008 ) : vLit.z < 3.5 ? vec3( 1.0, 0.30, 0.0 ) : vec3( 0.0, 0.85, 0.26 ) );`)
      // the colour already carries the diffuse part of the occlusion
      .replace('#include <aomap_fragment>', `
      #if defined( USE_ENVMAP ) && defined( STANDARD )
        reflectedLight.indirectSpecular *= computeSpecularOcclusion( saturate( dot( geometryNormal, geometryViewDir ) ), vORM.x, material.roughness );
      #endif`);
  };
  m.customProgramCacheKey = () => 'ddProps3'; return m;
}

/** Every prop, near and far. A prop that is missing from the file comes from the small fallback in props.ts. */
export function loadProps(): Promise<Record<PropId, PropLods>> {
  return lib ??= (async () => {
    const got = new Map<string, THREE.BufferGeometry>();
    try {
      const base = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './', gltf = await gltfLoader().loadAsync(`${base}assets/models/props.glb`);
      gltf.scene.updateMatrixWorld(true);
      gltf.scene.traverse(o => {
        const g = (o as THREE.Mesh).geometry; if (!g) return;
        for (const [from, to] of [['_orm', 'aORM'], ['_part', 'aGlow']]) { const a = g.attributes[from]; if (a) { g.setAttribute(to, a); g.deleteAttribute(from); } }
        g.deleteAttribute('uv'); g.applyMatrix4(o.matrixWorld); g.name = o.name; g.computeBoundingSphere(); got.set(o.name, g);
      });
    } catch (e) { console.warn('[props] props.glb not used, building in code:', e); }
    return Object.fromEntries(PROP_IDS.map(id => { const near = got.get(id + '_near'), far = got.get(id + '_far'); return [id, near && far ? { near, far } : fallbackProp(id)]; })) as Record<PropId, PropLods>;
  })();
}
