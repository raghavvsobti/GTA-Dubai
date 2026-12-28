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

/** the part of each end that is the bumper: metres in from the end, and height */
const CUT = .4, TOP = .66;
const HEAD = /* glsl */`
uniform vec4 uDent[${MAX_DENTS}]; uniform vec4 uDentDir[${MAX_DENTS}];
/* uWreck: bonnet lift in metres, soot, burnt, glow of the fire. uBody: nose x, height, half width, side of the lost mirror (0 none). uCrack: place and strength of the cracked glass. */
uniform vec4 uWreck; uniform vec4 uBody; uniform vec4 uCrack;
/* uGone: the end whose bumper is off (1 nose, -1 tail, 0 none). */
uniform float uGone;
float bumpF( vec3 p ) { return uGone == 0.0 ? 0.0 : step( uBody.x - ${CUT}, p.x * uGone ) * step( p.y, ${TOP} ); }
/* smooth large patches, about half a metre */
float bigN( vec3 p ) { return sin( p.x * 3.7 + sin( p.z * 2.9 ) * 1.6 ) * sin( p.y * 4.3 + p.z * 2.1 + 1.0 ) + 0.5 * sin( p.x * 6.1 - p.z * 4.7 + sin( p.y * 5.0 ) ); }
float dentAt( vec3 p, int i ) { if ( uDent[ i ].w <= 0.0 ) return 0.0; float f = 1.0 - smoothstep( uDent[ i ].w * 0.25, uDent[ i ].w, distance( p, uDent[ i ].xyz ) ); return f; }
float dentN( vec3 p ) { return sin( p.x * 17.0 + sin( p.y * 23.0 ) * 2.0 ) * sin( p.z * 19.0 + sin( p.x * 13.0 ) * 2.0 ); }
`;
/** The bonnet folds up in its middle, and the mirror of one side is gone. */
const BEND = /* glsl */`
{ vec3 p = vDent; float L = uBody.x, H = uBody.y, W = uBody.z, d = 0.0, in_ = 0.0;
  if ( uWreck.x > 0.0 ) d = uWreck.x * smoothstep( L * 0.42, L * 0.64, p.x ) * ( 1.0 - smoothstep( L * 0.66, L * 0.94, p.x ) ) * smoothstep( H * 0.42, H * 0.54, p.y ) * ( 1.0 - smoothstep( W * 0.55, W * 0.86, abs( p.z ) ) ) * ( 1.0 + 0.3 * sin( p.z * 11.0 ) );
  if ( uBody.w != 0.0 && p.z * uBody.w > W * 0.98 && p.y > H * 0.52 && p.y < H * 0.85 && p.x > 0.0 ) in_ = ( W * 0.82 - abs( p.z ) ) * uBody.w;
  transformed += ( vec4( 0.0, d, in_, 0.0 ) * uDentTo ).xyz; }`;
/** How far a place belongs to the burning front. */
const FRONT = 'smoothstep( -uBody.x * 0.2, uBody.x * 0.75, vDent.x )';
function patch(m: THREE.Material, u: Record<string, { value: unknown }>, kind: 'paint' | 'trim' | 'lamp' | 'glass') {
  const before = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    before.call(m, s, r); Object.assign(s.uniforms, u);
    s.vertexShader = HEAD + 'uniform mat4 uDentTo; varying vec3 vDent;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
vDent = ( uDentTo * vec4( position, 1.0 ) ).xyz;
for ( int i = 0; i < ${MAX_DENTS}; i ++ ) { float f = dentAt( vDent, i ); if ( f > 0.0 ) transformed += ( vec4( uDentDir[ i ].xyz, 0.0 ) * uDentTo ).xyz * ( uDentDir[ i ].w * f * ( 0.8 + 0.35 * dentN( vDent ) ) ); }` + (kind === 'glass' ? '' : BEND));
    let f = HEAD + 'varying vec3 vDent;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
float dentF = 0.0; for ( int i = 0; i < ${MAX_DENTS}; i ++ ) dentF = max( dentF, dentAt( vDent, i ) * min( 1.0, uDentDir[ i ].w * 14.0 ) );
${kind === 'glass' ? `{ vec3 q = vDent - uCrack.xyz; float r = length( q ), a = atan( q.y, q.z ); float spoke = step( 0.9994 - 0.0012 * r, abs( sin( a * 5.0 + dentN( vDent * 0.8 ) * 0.25 ) ) ), ring = step( 0.985, sin( r * 34.0 + a * 0.5 ) ) * step( r, 0.22 ) * step( -0.1, dentN( vDent * 3.0 ) ), cr = max( spoke, ring ) * uCrack.w * ( 1.0 - smoothstep( 0.2, 0.75, r ) ) + uCrack.w * ( 1.0 - smoothstep( 0.02, 0.09, r ) );
 diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.75, 0.8, 0.82 ), cr ); diffuseColor.a = max( diffuseColor.a, cr * 0.85 ); float s = max( uWreck.z, uWreck.y * ${FRONT} ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.012 ), s * 0.9 ); diffuseColor.a = max( diffuseColor.a, s * 0.82 ); if ( uWreck.z > 0.5 ) discard; }` : ''}
if ( dentF > 0.0 && ${kind !== 'glass'} ) { ${kind === 'lamp' ? 'float crack = step( 0.86, abs( dentN( vDent * 4.0 ) ) ); diffuseColor.rgb = mix( diffuseColor.rgb, mix( vec3( 0.015 ), vec3( 0.55 ), crack ), step( 0.25, dentF ) );' : `float line = vDent.y * 90.0 + dentN( vDent * 2.0 ) * 5.0, scratch = step( 0.9, sin( line ) ) * step( 0.1, dentN( vDent * 3.0 + 4.0 ) );
  diffuseColor.rgb *= 1.0 - 0.45 * dentF * ( 0.6 + 0.4 * dentN( vDent * 1.7 ) ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.55, 0.54, 0.52 ), scratch * smoothstep( 0.05, 0.6, dentF ) );`} }` + (kind === 'glass' ? '' : `
float sootF = max( uWreck.z, uWreck.y * ${FRONT} * ( 0.85 + 0.15 * bigN( vDent ) ) );
if ( sootF > 0.0 ) diffuseColor.rgb = mix( diffuseColor.rgb, mix( vec3( 0.011, 0.01, 0.01 ), vec3( 0.105, 0.04, 0.014 ), uWreck.z * smoothstep( 0.05, 0.75, bigN( vDent * 0.8 ) ) ), sootF );
if ( bumpF( vDent ) > 0.0 ) { diffuseColor.rgb = vec3( 0.016 ) + vec3( 0.03 ) * step( 0.8, sin( vDent.y * 70.0 ) ); sootF = max( sootF, 0.9 ); }`));
    if (kind === 'lamp') f = f.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= ( 1.0 - step( 0.25, dentF ) ) * ( 1.0 - step( 0.3, uWreck.z + uWreck.y * step( 0.0, vDent.x ) ) );');
    else if (kind !== 'glass') f = f.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3( 1.0, 0.3, 0.04 ) * uWreck.w * smoothstep( uBody.x * 0.15, uBody.x * 0.6, vDent.x ) * smoothstep( uBody.y * 0.3, uBody.y * 0.55, vDent.y ) * ( 0.5 + 0.5 * max( 0.0, dentN( vDent * 2.2 ) ) );`);
    if (kind === 'paint' || kind === 'trim') f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
if ( dentF > 0.0 ) normal = normalize( normal + vec3( dentN( vDent * 1.3 ), dentN( vDent * 1.3 + 2.0 ), dentN( vDent * 1.3 + 5.0 ) ) * dentF * 0.35 * ( 1.0 - sootF ) );`).replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1.0 - sootF; roughnessFactor = mix( roughnessFactor, 1.0, sootF );').replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
material.roughness = mix( material.roughness, 1.0, sootF ); material.specularColor *= 1.0 - 0.9 * sootF; ${kind === 'paint' ? 'material.clearcoat *= ( 1.0 - dentF * 0.7 ) * ( 1.0 - sootF ); material.clearcoat *= 1.0 - sootF;' : ''}`);
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => key + 'dent-' + kind; m.needsUpdate = true;
}

/** What the fire and the heavy damage add to the shape of the dents, see core/burn.ts. */
export interface Wreck { stage: number; soot: number; burnt: number; glow: number }
const WHOLE: Wreck = { stage: 0, soot: 0, burnt: 0, glow: 0 };

/** The triangles of a mesh that make up one end's bumper, around their own middle, in the axes of the car. One corner is torn off. */
export function bumper(geo: THREE.BufferGeometry, to: THREE.Matrix4, end: number, L: number, W: number): THREE.BufferGeometry | null {
  const P = geo.getAttribute('position'), I = geo.index, n = I ? I.count : P.count, out: number[] = [], v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], cx = end * (L / 2 - .2), cy = (TOP + .2) / 2, N = geo.getAttribute('normal'), turn = new THREE.Matrix3().getNormalMatrix(to), q = new THREE.Vector3(), nor: number[] = [];
  for (let t = 0; t + 2 < n; t += 3) {
    for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(P, I ? I.getX(t + k) : t + k).applyMatrix4(to);
    if (!v.every(p => p.x * end > L / 2 - CUT && p.y < TOP && p.y > .16)) continue;
    // The torn end: a jagged line near one side.
    if (v.some(p => p.z > W * (.34 + .05 * Math.sin(p.y * 41) + .03 * Math.sin(p.y * 97)))) continue;
    for (let k = 0; k < 3; k++) { out.push(v[k].x - cx, v[k].y - cy, v[k].z); q.fromBufferAttribute(N, I ? I.getX(t + k) : t + k).applyMatrix3(turn).normalize(); nor.push(q.x, q.y, q.z); }
  }
  if (!out.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return g;
}

export class Dents {
  private model: CarModel | null = null; private places = Array.from({ length: MAX_DENTS }, () => new THREE.Vector4()); private dirs = Array.from({ length: MAX_DENTS }, () => new THREE.Vector4()); private shown = '';
  private wreck = new THREE.Vector4(); private body = new THREE.Vector4(); private crack = new THREE.Vector4(); private gone = { value: 0 }; private cabin: THREE.MeshStandardMaterial[] = []; private loose: THREE.Group[] = []; private skins: THREE.MeshStandardMaterial[] = []; private wheels: THREE.MeshStandardMaterial[] = [];
  /** Once for each car model, as soon as it is there: its own materials learn to bend, so nothing is compiled at the moment of a crash. */
  private attach(m: CarModel) {
    this.model = m; this.shown = ''; m.root.updateMatrixWorld(true); const back = m.root.matrixWorld.clone().invert(), take = (mesh: THREE.Mesh, mat: THREE.Material, kind: 'paint' | 'trim' | 'lamp' | 'glass') => { mesh.material = mat; patch(mat, { uDent: { value: this.places }, uDentDir: { value: this.dirs }, uWreck: { value: this.wreck }, uBody: { value: this.body }, uCrack: { value: this.crack }, uGone: this.gone, uDentTo: { value: back.clone().multiply(mesh.matrixWorld) } }, kind); };
    const paint = m.root.getObjectByName('paint') as THREE.Mesh | undefined, trim = m.root.getObjectByName('trim') as THREE.Mesh | undefined, glass = m.root.getObjectByName('glass') as THREE.Mesh | undefined; if (paint) take(paint, paint.material as THREE.Material, 'paint');
    if (trim) { const t = trimMaterial(); take(trim, t, 'trim'); }
    if (glass) take(glass, glass.material as THREE.Material, 'glass');
    for (const list of [m.lights.head, m.lights.tail, m.lights.left, m.lights.right, m.lights.brake, m.lights.reverse]) for (const q of list) { const mesh = q as THREE.Mesh, old = mesh.material as THREE.MeshStandardMaterial, mat = old.clone() as THREE.MeshStandardMaterial; mat.onBeforeCompile = old.onBeforeCompile; mat.customProgramCacheKey = old.customProgramCacheKey.bind(old); old.dispose(); take(mesh, mat, 'lamp'); }
    this.wheels = m.wheels.flatMap(w => { const l: THREE.MeshStandardMaterial[] = []; w.traverse(o => { const q = o as THREE.Mesh; if (q.isMesh) { const old = q.material as THREE.Material, c = old.clone(); c.onBeforeCompile = old.onBeforeCompile; c.customProgramCacheKey = old.customProgramCacheKey.bind(old); q.material = c; l.push(q.material as THREE.MeshStandardMaterial); } }); return l; });
    this.cabin = []; m.interior.traverse(o => { const q = o as THREE.Mesh, old = q.material as THREE.MeshStandardMaterial | undefined; if (q.isMesh && old && !Array.isArray(old) && old.color && !(old as THREE.Material as THREE.ShaderMaterial).isShaderMaterial) { const c = old.clone(); c.onBeforeCompile = old.onBeforeCompile; c.customProgramCacheKey = old.customProgramCacheKey.bind(old); c.userData.own = c.color.clone(); q.material = c; this.cabin.push(c); } });
    // The bumpers as they are on this car, cut out of its shell and its trim: they are there from the start so that their shader is ready.
    this.skins = [new THREE.MeshStandardMaterial({ roughness: .4, metalness: .25, side: THREE.DoubleSide }), new THREE.MeshStandardMaterial({ roughness: .8, color: 0x0c0d0e, side: THREE.DoubleSide })];
    this.loose = [1, -1].map(end => { const g = new THREE.Group(); g.name = 'loose-bumper'; [paint, trim].forEach((mesh, k) => { if (!mesh) return; const geo = bumper(mesh.geometry, back.clone().multiply(mesh.matrixWorld), end, m.dims.length, m.dims.width); if (!geo) return; const q = new THREE.Mesh(geo, this.skins[k]); q.castShadow = q.receiveShadow = true; g.add(q); }); g.visible = false; m.body.add(g); return g; });
  }
  /** Shows this damage on this car. Cheap when nothing changed. */
  show(m: CarModel, l: readonly Dent[], w: Wreck = WHOLE) {
    if (m !== this.model) this.attach(m);
    const L = m.dims.length, W = m.dims.width, H = m.dims.height, worst = l.reduce<Dent | null>((a, d) => a && a.v >= d.v ? a : d, null), side = Math.sign(worst?.z ?? 0) || 1, front = !worst || worst.x > 0;
    this.wreck.set(w.stage >= 2 ? front ? .2 : .08 : 0, w.soot, w.burnt, w.glow);
    const key = `${w.stage};${w.burnt > .5};` + l.map(d => `${d.x.toFixed(2)},${d.z.toFixed(2)},${d.v.toFixed(1)}`).join(';'); if (key === this.shown) return; this.shown = key;
    this.body.set(L / 2, H, W / 2, w.stage >= 2 ? side : 0);
    // Glass breaks with a hard hit: the windscreen for one from the front or the side, the rear window for one from behind.
    this.crack.set(front ? L * .13 : -L * .24, H * .76, (worst?.z ?? 0) * .5, worst && (worst.v >= BREAKS || w.stage >= 2) ? 1 : 0);
    m.mirrors.left.visible = !(w.stage >= 2 && side < 0); m.mirrors.right.visible = !(w.stage >= 2 && side > 0);
    // The wheel next to the worst hit leans.
    m.wheels.forEach((o, i) => { o.rotation.x = w.stage >= 2 && i === (front ? 0 : 2) + (side > 0 ? 1 : 0) ? .2 * side : 0; });
    for (const q of this.wheels) q.color.setScalar(w.burnt > .5 ? .12 : 1);
    this.places.forEach((p, i) => {
      const d = l[i]; if (!d) { p.set(0, 0, 0, 0); this.dirs[i].set(0, 0, 0, 0); return; } const { r, deep } = size(d.v);
      // Pushed towards the middle of the car, from the side that was hit.
      const fx = Math.abs(d.x) / (L / 2), fz = Math.abs(d.z) / (W / 2), ax = -Math.sign(d.x) * fx ** 4, az = -Math.sign(d.z) * fz ** 4, n = Math.hypot(ax, az) || 1;
      p.set(d.x, H * .42, d.z, r); this.dirs[i].set(ax / n, -.12, az / n, deep);
    });
    for (const q of this.cabin) q.color.copy(q.userData.own as THREE.Color).multiplyScalar(w.burnt > .5 ? .07 : 1); /* from its own colour: set to 1, the black glass of the screens was white paint */
    const hard = [...l].reverse().find(d => d.v >= HANGS && Math.abs(d.x) > L * .35) ?? (w.stage >= 3 ? { x: front ? L / 2 : -L / 2, z: side * W * .3, v: HANGS } : null), end = hard ? Math.sign(hard.x) || 1 : 0;
    this.gone.value = end; this.loose.forEach((g, i) => g.visible = end === (i ? -1 : 1));
    if (hard) {
      const g = this.loose[end > 0 ? 0 : 1], s = Math.sign(hard.z) || 1, paint = (m.root.getObjectByName('paint') as THREE.Mesh).material as THREE.MeshPhysicalMaterial;
      this.skins[0].color.copy(paint.color).multiplyScalar(w.burnt > .5 ? .03 : .85); this.skins[0].roughness = w.burnt > .5 ? 1 : .4; this.skins[0].metalness = w.burnt > .5 ? 0 : .25;
      // One end still holds, the other has dropped to the road. After a heavy crash all of it lies there, tipped on its back.
      if (w.stage >= 3) { g.rotation.set(0, s * .45, end * 1.3, 'YZX'); g.position.set(end * (L / 2 + .55), .13, s * .3); }
      else { const hold = new THREE.Vector3(end * (L / 2 - .2), TOP - .12, s * W * .42), a = -s * Math.asin(Math.min(.9, .26 / (W * .84))), mid = new THREE.Vector3(end * (L / 2 - .2), (TOP + .2) / 2, 0); g.rotation.set(a, end * s * .06, 0, 'XYZ'); g.position.copy(mid).sub(hold).applyEuler(g.rotation).add(hold); g.position.x += end * .07; }
    }
  }
}
