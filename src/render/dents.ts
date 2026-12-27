/** What a crash leaves on the own car: the shell is pushed in and scratched round the place of the hit, a lamp there breaks, and after a hard one a piece of the bumper hangs. No texture is added: a few numbers go to the shaders of the car. */
import * as THREE from 'three';
import type { CarModel } from './models/assemble';
import { trimMaterial } from './models/materials';

/** x forward and z to the right of the car, metres from its middle. v = speed of the hit, m/s. */
export interface Dent { x: number; z: number; v: number }
export const MAX_DENTS = 4;
/** from this speed of the hit a lamp near it breaks, and a piece of the bumper hangs */
export const BREAKS = 4.5, HANGS = 7;
const size = (v: number) => ({ r: Math.min(1.05, .45 + v * .05), deep: Math.min(.17, .025 + v * .011) });

/** A list of dents with the newest last. A hit near an old one deepens that one. */
export function addDent(l: Dent[], d: Dent) {
  if (d.v < 1.5) return false; const near = l.find(q => Math.hypot(q.x - d.x, q.z - d.z) < .6);
  if (near) { if (d.v <= near.v * 1.05) return false; near.v = d.v; } else { l.push({ ...d }); if (l.length > MAX_DENTS) l.shift(); } return true;
}
/** The place of a hit on the map as a place on the car. */
export function onCar(c: { x: number; y: number; heading: number; spec: { length: number; width: number } }, x: number, y: number, v: number): Dent {
  const dx = x - c.x, dy = y - c.y, ch = Math.cos(c.heading), sh = Math.sin(c.heading), l = c.spec.length / 2, w = c.spec.width / 2, cl = (n: number, m: number) => Math.max(-m, Math.min(m, n));
  return { x: cl(dx * ch + dy * sh, l), z: cl(dx * sh - dy * ch, w), v };
}

const HEAD = /* glsl */`
uniform vec4 uDent[${MAX_DENTS}]; uniform vec4 uDentDir[${MAX_DENTS}];
float dentAt( vec3 p, int i ) { if ( uDent[ i ].w <= 0.0 ) return 0.0; float f = 1.0 - smoothstep( uDent[ i ].w * 0.25, uDent[ i ].w, distance( p, uDent[ i ].xyz ) ); return f; }
float dentN( vec3 p ) { return sin( p.x * 17.0 + sin( p.y * 23.0 ) * 2.0 ) * sin( p.z * 19.0 + sin( p.x * 13.0 ) * 2.0 ); }
`;
function patch(m: THREE.Material, u: Record<string, { value: unknown }>, kind: 'paint' | 'trim' | 'lamp') {
  const before = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    before.call(m, s, r); Object.assign(s.uniforms, u);
    s.vertexShader = HEAD + 'uniform mat4 uDentTo; varying vec3 vDent;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
vDent = ( uDentTo * vec4( position, 1.0 ) ).xyz;
for ( int i = 0; i < ${MAX_DENTS}; i ++ ) { float f = dentAt( vDent, i ); if ( f > 0.0 ) transformed += ( vec4( uDentDir[ i ].xyz, 0.0 ) * uDentTo ).xyz * ( uDentDir[ i ].w * f * ( 0.8 + 0.35 * dentN( vDent ) ) ); }`);
    let f = HEAD + 'varying vec3 vDent;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
float dentF = 0.0; for ( int i = 0; i < ${MAX_DENTS}; i ++ ) dentF = max( dentF, dentAt( vDent, i ) * min( 1.0, uDentDir[ i ].w * 14.0 ) );
if ( dentF > 0.0 ) { ${kind === 'lamp' ? 'float crack = step( 0.86, abs( dentN( vDent * 4.0 ) ) ); diffuseColor.rgb = mix( diffuseColor.rgb, mix( vec3( 0.015 ), vec3( 0.55 ), crack ), step( 0.25, dentF ) );' : `float line = vDent.y * 90.0 + dentN( vDent * 2.0 ) * 5.0, scratch = step( 0.9, sin( line ) ) * step( 0.1, dentN( vDent * 3.0 + 4.0 ) );
  diffuseColor.rgb *= 1.0 - 0.45 * dentF * ( 0.6 + 0.4 * dentN( vDent * 1.7 ) ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.55, 0.54, 0.52 ), scratch * smoothstep( 0.05, 0.6, dentF ) );`} }`);
    if (kind === 'lamp') f = f.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= 1.0 - step( 0.25, dentF );');
    else f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
if ( dentF > 0.0 ) normal = normalize( normal + vec3( dentN( vDent * 1.3 ), dentN( vDent * 1.3 + 2.0 ), dentN( vDent * 1.3 + 5.0 ) ) * dentF * 0.35 );`).replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
${kind === 'paint' ? 'material.clearcoat *= 1.0 - dentF * 0.7;' : ''}`);
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => key + 'dent-' + kind; m.needsUpdate = true;
}

export class Dents {
  private model: CarModel | null = null; private places = Array.from({ length: MAX_DENTS }, () => new THREE.Vector4()); private dirs = Array.from({ length: MAX_DENTS }, () => new THREE.Vector4()); private hang: THREE.Mesh | null = null; private shown = '';
  /** Once for each car model: its own materials learn to bend. */
  private attach(m: CarModel) {
    this.model = m; this.shown = ''; this.hang = null; m.root.updateMatrixWorld(true); const back = m.root.matrixWorld.clone().invert(), take = (mesh: THREE.Mesh, mat: THREE.Material, kind: 'paint' | 'trim' | 'lamp') => { mesh.material = mat; patch(mat, { uDent: { value: this.places }, uDentDir: { value: this.dirs }, uDentTo: { value: back.clone().multiply(mesh.matrixWorld) } }, kind); };
    const paint = m.root.getObjectByName('paint') as THREE.Mesh | undefined, trim = m.root.getObjectByName('trim') as THREE.Mesh | undefined; if (paint) take(paint, paint.material as THREE.Material, 'paint');
    if (trim) { const t = trimMaterial(); take(trim, t, 'trim'); }
    for (const list of [m.lights.head, m.lights.tail, m.lights.left, m.lights.right, m.lights.brake, m.lights.reverse]) for (const q of list) { const mesh = q as THREE.Mesh, old = mesh.material as THREE.MeshStandardMaterial, mat = old.clone() as THREE.MeshStandardMaterial; mat.onBeforeCompile = old.onBeforeCompile; mat.customProgramCacheKey = old.customProgramCacheKey.bind(old); old.dispose(); take(mesh, mat, 'lamp'); }
  }
  /** Shows this list on this car. Cheap when nothing changed. */
  show(m: CarModel, l: readonly Dent[]) {
    if (m !== this.model) { if (!l.length) return; this.attach(m); }
    const key = l.map(d => `${d.x.toFixed(2)},${d.z.toFixed(2)},${d.v.toFixed(1)}`).join(';'); if (key === this.shown) return; this.shown = key;
    const L = m.dims.length, W = m.dims.width, H = m.dims.height;
    this.places.forEach((p, i) => {
      const d = l[i]; if (!d) { p.set(0, 0, 0, 0); this.dirs[i].set(0, 0, 0, 0); return; } const { r, deep } = size(d.v);
      // Pushed towards the middle of the car, from the side that was hit.
      const fx = Math.abs(d.x) / (L / 2), fz = Math.abs(d.z) / (W / 2), ax = -Math.sign(d.x) * fx ** 4, az = -Math.sign(d.z) * fz ** 4, n = Math.hypot(ax, az) || 1;
      p.set(d.x, H * .42, d.z, r); this.dirs[i].set(ax / n, -.12, az / n, deep);
    });
    if (this.hang) { this.hang.removeFromParent(); this.hang.geometry.dispose(); (this.hang.material as THREE.Material).dispose(); this.hang = null; }
    const hard = [...l].reverse().find(d => d.v >= HANGS && Math.abs(d.x) > L * .35);
    if (hard) {
      const end = Math.sign(hard.x), side = Math.sign(hard.z) || 1, long = W * .72, paint = (m.root.getObjectByName('paint') as THREE.Mesh).material as THREE.MeshPhysicalMaterial;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(.09, .15, long), new THREE.MeshStandardMaterial({ color: paint.color.clone().multiplyScalar(.7), roughness: .55, metalness: .3 })); bar.name = 'hanging-bumper';
      // One end still holds at its height, the other has dropped to the road.
      const top = H * .29, drop = top - .09, a = Math.asin(Math.min(.9, drop / long)); bar.position.set(end * (L / 2 + .02), top - drop / 2, side * (W / 2 - long / 2 * Math.cos(a) - .08)); bar.rotation.x = side * a; bar.castShadow = true; m.body.add(bar); this.hang = bar;
    }
  }
}
