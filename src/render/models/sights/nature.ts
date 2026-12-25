import * as THREE from 'three';
import { parkedMaterial, plantDepth, plantMaterial } from '../../streetMat';
import type { SightGroup } from '../landmarks';
import { gltfLoader, loadTraffic } from '../load';
import PLACED from './nature_plants.json';

/** Nature sights: gardens, lakes, desert and Hatta. Facade kinds 90 to 99, the list is in pipeline/blender/sights_nature_kit.py.
 *  NOI writes smooth noise to a float. TILT turns a height in metres into a tilt of the normal. Both are macros, because this code sits inside main(). */
const glsl = /* glsl */`
#define NOI(o,q) { vec2 p_=q,i_=floor(p_),f_=fract(p_); f_=f_*f_*(3.-2.*f_); o=mix(mix(h21(i_),h21(i_+vec2(1.,0.)),f_.x),mix(h21(i_+vec2(0.,1.)),h21(i_+vec2(1.,1.)),f_.x),f_.y); }
#define TILT(h,k) { vec3 a_=dFdx(-vViewPosition),b_=dFdy(-vViewPosition),n_=normalize(vNormal),r1_=cross(b_,n_),r2_=cross(n_,a_); float d_=dot(a_,r1_); vec3 t_=(dFdx(h)*r1_+dFdy(h)*r2_)*sign(d_)*(k)/max(abs(d_),1e-7); fTilt-=t_*min(1.,1.4/max(length(t_),1e-4)); }
#define STONES(p,d1,d2,id) { vec2 i_=floor(p),f_=fract(p); d1=9.;d2=9.;id=vec2(0.); for(int y_=-1;y_<=1;y_++)for(int x_=-1;x_<=1;x_++){ vec2 g_=vec2(x_,y_),c_=i_+g_,o_=g_+.12+.76*vec2(h21(c_+3.),h21(c_+71.))-f_; float e_=dot(o_,o_); if(e_<d1){d2=d1;d1=e_;id=c_;}else d2=min(d2,e_); } d1=sqrt(d1);d2=sqrt(d2); }
else if ( kind == 90 ) { // sand: ripples of the wind close by, soft waves further out
  vec2 p = vWall.xy; float fw = max( length( dFdx( p ) ), length( dFdy( p ) ) ), a, b, c; NOI( a, p * 0.045 ) NOI( b, p * 0.23 + 17.0 ) NOI( c, p * 1.9 + 5.0 )
  float near = 1.0 - smoothstep( 0.02, 0.07, fw ), mid = 1.0 - smoothstep( 0.25, 0.9, fw ), s = fract( dot( p, vec2( 0.89, 0.46 ) ) * 6.6 + a * 9.0 + b * 3.2 + c * 0.55 ), r = smoothstep( 0.0, 0.7, s ) - smoothstep( 0.72, 1.0, s ), w = sin( dot( p, vec2( 0.8, 0.6 ) ) * 2.1 + b * 7.0 );
  diffuseColor.rgb *= ( 0.87 + 0.26 * a ) * ( 0.93 + 0.14 * b ) * mix( 1.0, 0.90 + 0.17 * r, near ) * ( 1.0 + near * 0.16 * ( h21( floor( p * 90.0 ) ) - 0.5 ) ); fRough = 0.96;
  TILT( ( r * 0.013 * near + ( w * 0.018 + c * 0.05 + b * 0.10 ) * mid ), 1.0 )
} else if ( kind == 91 ) { // a carpet of blossoms over dark leaves
  vec2 p = vWall.xy / 0.17; float fw = max( length( dFdx( p ) ), length( dFdy( p ) ) ), far = smoothstep( 0.35, 1.4, fw ), big; NOI( big, vWall.xy * 0.9 ) vec2 id = floor( p ), f = fract( p ) - 0.5; float r = h21( id ), r2 = h21( id + 37.0 ); f += ( vec2( r, r2 ) - 0.5 ) * 0.36;
  float d = length( f ), an = atan( f.y, f.x ), pet = 0.40 + 0.075 * cos( an * 5.0 + r * 6.0 ), on = ( 1.0 - smoothstep( pet - 0.05 - fw * 0.3, pet + 0.05 + fw * 0.3, d ) ) * step( 0.10, r2 ), eye = 1.0 - smoothstep( 0.05, 0.11, d );
  vec3 leaf = vec3( 0.030, 0.062, 0.016 ) * ( 0.6 + 0.8 * r ), blos = diffuseColor.rgb * ( 0.72 + 0.62 * r ) * ( 0.62 + 0.9 * d ); blos = mix( blos, vec3( 0.75, 0.55, 0.12 ), eye * 0.55 );
  diffuseColor.rgb = mix( mix( leaf, blos, on ), mix( leaf * 1.2, diffuseColor.rgb, 0.70 ) * ( 0.86 + 0.28 * r * ( 1.0 - smoothstep( 1.4, 4.0, fw ) ) ), far ) * ( 0.80 + 0.40 * big ); fRough = 0.78;
  fTilt = vec3( f * 1.5 * on, 0.0 ) * ( 1.0 - far ) + ( vec3( r, r2, 0.5 ) - 0.5 ) * 0.5 * ( 1.0 - smoothstep( 1.0, 5.0, fw ) ); fEmit = diffuseColor.rgb * vec3( 1.0, 0.86, 0.66 ) * 0.30;
} else if ( kind == 92 ) { // stones: broken rock on slopes, or a wall laid in mud when the roughness is below 0.9
  bool wallS = fRough < 0.9; vec2 p = vWall.xy * ( wallS ? vec2( 2.9, 4.6 ) : vec2( 2.1, 2.4 ) ), id; float fw = max( length( dFdx( p ) ), length( dFdy( p ) ) ), d1, d2, a; STONES( p, d1, d2, id ) NOI( a, vWall.xy * 0.13 ) float far = smoothstep( 0.45, 1.5, fw ), r = h21( id + 5.0 ), r2 = h21( id + 19.0 ), gap = smoothstep( 0.02, 0.16 + fw, d2 - d1 );
  vec3 tone = mix( vec3( 0.80, 0.78, 0.76 ), mix( vec3( 1.28, 1.12, 0.90 ), vec3( 0.86, 0.98, 0.98 ), r2 ), 0.75 ) * ( 0.50 + 1.0 * r ), joint = wallS ? vec3( 1.02, 0.86, 0.62 ) * 0.85 : vec3( 0.16 );
  diffuseColor.rgb *= mix( mix( joint, tone, gap ), vec3( 0.86, 0.84, 0.80 ), far ) * ( 0.80 + 0.40 * a ); fRough = 0.92; float h = ( smoothstep( 0.0, 0.5, d2 - d1 ) + 0.5 * r ) * ( wallS ? 0.05 : 0.16 ); TILT( h, ( 1.0 - far ) * 0.8 ) fEmit = wallS ? diffuseColor.rgb * vec3( 1.0, 0.70, 0.40 ) * 0.22 : vec3( 0.0 );
} else if ( kind == 93 ) { // mosaic on the dam: an invented picture of peaks, sun and water in small tiles. x and y run from 0 to 28 and 0 to 80 metres
  vec2 q = vWall.xy, c = ( floor( q / 0.42 ) + 0.5 ) * 0.42, u = vec2( c.x / 28.0, c.y / 80.0 ); float fw = max( length( dFdx( q ) ), length( dFdy( q ) ) ) / 0.42, far = smoothstep( 0.4, 1.2, fw ), r = mix( h21( floor( q / 0.42 ) ), 0.5, far ), n1, n2, n3; if ( far > 0.5 ) u = q / vec2( 28.0, 80.0 );
  NOI( n1, vec2( u.x * 5.0, 1.3 ) ) NOI( n2, vec2( u.x * 8.0 + 4.0, 7.7 ) ) NOI( n3, vec2( u.x * 13.0 + 9.0, 3.1 ) ) float k1 = 0.60 + 0.26 * n1 + 0.05 * n3, k2 = 0.40 + 0.24 * n2 + 0.06 * n3, k3 = 0.22 + 0.16 * n3 + 0.05 * n1, sun = length( ( u - vec2( 0.60, 0.80 ) ) * vec2( 1.0, 2.86 ) );
  vec3 m = mix( vec3( 0.80, 0.42, 0.17 ), vec3( 0.10, 0.30, 0.42 ), smoothstep( 0.55, 1.0, u.y ) ); m = mix( m, vec3( 0.92, 0.66, 0.24 ), step( sun, 0.36 ) * ( 0.75 + 0.25 * step( fract( sun * 14.0 ), 0.6 ) ) ); m = mix( m, vec3( 0.86, 0.74, 0.52 ), step( abs( sun - 0.41 ), 0.022 ) );
  m = mix( m, mix( vec3( 0.40, 0.20, 0.13 ), vec3( 0.68, 0.38, 0.20 ), step( 0.5, fract( u.x * 9.0 + u.y * 5.0 ) ) ), step( u.y, k1 ) ); m = mix( m, mix( vec3( 0.22, 0.12, 0.10 ), vec3( 0.48, 0.25, 0.15 ), step( 0.55, fract( u.x * 11.0 - u.y * 9.0 ) ) ), step( u.y, k2 ) ); m = mix( m, mix( vec3( 0.05, 0.26, 0.28 ), vec3( 0.18, 0.52, 0.50 ), step( 0.5, fract( u.y * 34.0 + 0.6 * sin( u.x * 11.0 ) ) ) ), step( u.y, k3 ) );
  vec2 g = q / 0.42, w = max( fwidth( g ), vec2( 1e-4 ) ); float j = max( cover( g.x, 0.09, w.x ), cover( g.y, 0.09, w.y ) ); diffuseColor.rgb = m * ( 0.72 + 0.56 * r ) * mix( 1.0, 0.62, j ); fRough = 0.34; fEmit = diffuseColor.rgb * 0.75;
} else if ( kind == 94 ) { // mud plaster: hand marks, straw, rain stains and a lighter dusty foot
  vec2 p = vWall.xy + vWall.zz * vec2( 0.31, 0.0 ); float fw = max( length( dFdx( p ) ), length( dFdy( p ) ) ), a, b, c, d; NOI( a, p * 0.55 ) NOI( b, p * 2.3 + 9.0 ) NOI( c, p * vec2( 9.0, 6.0 ) ) NOI( d, vec2( p.x * 3.1, p.y * 0.35 ) + 40.0 ) float near = 1.0 - smoothstep( 0.03, 0.14, fw );
  float straw = step( 0.985, h21( floor( p * vec2( 46.0, 130.0 ) ) ) ) * near; diffuseColor.rgb *= ( 0.80 + 0.36 * a ) * ( 0.90 + 0.20 * b ) * ( 1.0 - 0.16 * smoothstep( 0.55, 0.85, d ) ); diffuseColor.rgb += vec3( 0.10, 0.085, 0.05 ) * straw; fRough = 0.95; TILT( ( c * 0.016 * near + b * 0.045 + a * 0.05 ), 1.0 )
  fEmit = diffuseColor.rgb * vec3( 1.0, 0.66, 0.34 ) * ( 0.06 + 0.26 * exp( -max( vWall.y, 0.0 ) * 0.55 ) );
} else if ( kind == 95 ) { // palm leaf mats: stems side by side, bound in rows
  vec2 p = vWall.xy; float fx = fwidth( p.x ) * 22.0, st = h21( vec2( floor( p.x * 22.0 ), floor( p.y * 0.8 ) ) ), n; NOI( n, p * vec2( 1.7, 0.6 ) ) float far = smoothstep( 0.5, 1.6, fx ), s = abs( fract( p.x * 22.0 ) - 0.5 ) * 2.0; st = mix( st, 0.5, far );
  float tie = cover( p.y / 0.62, 0.05, max( fwidth( p.y / 0.62 ), 1e-4 ) ); diffuseColor.rgb *= ( 0.55 + 0.75 * st ) * mix( 1.0 - 0.45 * s * s, 0.82, far ) * ( 0.78 + 0.44 * n ) * ( 1.0 - 0.45 * tie ); fRough = 0.9; fTilt = normalize( vNormal.yzx + 0.3 ) * ( st - 0.5 ) * 0.5 * ( 1.0 - far ); fEmit = diffuseColor.rgb * vec3( 1.0, 0.68, 0.36 ) * 0.22;
} else if ( kind == 96 ) { // woven cloth: stripes across the width, on some rows a band of diamonds
  vec2 p = vWall.xy; float w1 = fwidth( p.x ) * 5.5, far = smoothstep( 0.5, 1.5, w1 ), g = p.x * 2.7, id = floor( g ), f = fract( g ), r = h21( vec2( id, 3.0 ) ); vec3 base = diffuseColor.rgb; float lum = dot( base, vec3( 0.33 ) ); vec3 light = lum < 0.06 ? vec3( 0.46, 0.40, 0.31 ) : vec3( 0.62, 0.52, 0.36 ), dark = base * 0.35;
  float line = step( 0.40, f ) * step( f, 0.46 ) + step( 0.54, f ) * step( f, 0.60 ), dia = step( abs( fract( p.y * 4.4 ) - 0.5 ) * 0.34 + abs( f - 0.5 ) * 0.62, 0.105 ) * step( 0.45, r ); vec3 c = mix( base, dark, step( 0.72, f ) * step( f, 0.90 ) * 0.8 ); c = mix( c, light, max( line * step( r, 0.45 ), dia ) );
  diffuseColor.rgb = mix( c, base * 0.92 + light * 0.08, far ); float th = h21( floor( p * vec2( 160.0, 90.0 ) ) ); diffuseColor.rgb *= 0.88 + 0.24 * mix( th, 0.5, smoothstep( 0.003, 0.012, fwidth( p.x ) ) ); fRough = 0.94; fEmit = diffuseColor.rgb * vec3( 1.0, 0.72, 0.46 ) * 0.28;
} else if ( kind == 97 ) { // bare rock of the Hajar: split blocks with a dark skin of desert varnish, the same look as the slopes in ../../materials.ts
  vec2 p = vWall.xy + vWall.z * vec2( 0.55, -0.4 ), id; float fw = sqrt( length( dFdx( vWall ) ) * length( dFdy( vWall ) ) ), a, b, c, j, k, d1, d2; NOI( a, p * 0.021 ) NOI( b, p * 0.09 ) NOI( c, p * 0.51 ) NOI( j, p * 1.9 ) NOI( k, p * 5.3 )
  float m1 = 1.0 - smoothstep( 1.0, 4.0, fw ), m2 = 1.0 - smoothstep( 0.3, 1.2, fw ), bed = 0.5 - 0.5 * cos( ( vWall.z + b * 6.0 + a * 9.0 + c * 1.6 + dot( p, vec2( 0.36, 0.23 ) ) ) * 1.38 ); vec2 t = vec2( 0.0 );
  diffuseColor.rgb *= vec3( 0.80, 0.86, 0.92 ) * ( 0.62 + 0.55 * a ) * ( 0.70 + 0.50 * c ) * mix( 1.0, 0.76 + 0.36 * bed, m1 );
  if ( m1 > 0.01 ) { vec2 q = ( p + vec2( c - 0.5 + ( j - 0.5 ) * 0.5, b - c - j + 0.5 ) * 1.9 ) * vec2( 0.44, 0.18 ); STONES( q, d1, d2, id ) float r = h21( id + 41.0 ); diffuseColor.rgb *= mix( 1.0, ( 0.80 + 0.36 * r ) * ( 0.74 + 0.26 * smoothstep( 0.0, 0.3, d2 - d1 ) ), m1 ); t += ( vec2( h21( id + 17.0 ), h21( id + 5.0 ) ) - 0.5 ) * 1.2 * m1; }
  if ( m2 > 0.01 ) { vec2 q = ( p + vec2( c - 0.5 + ( k - 0.5 ) * 0.5, k - 0.5 ) * 0.42 ) * vec2( 2.6, 1.3 ); STONES( q, d1, d2, id ) float r = h21( id + 41.0 ); diffuseColor.rgb *= mix( 1.0, ( 0.80 + 0.38 * r ) * ( 0.66 + 0.34 * smoothstep( 0.0, 0.16 + fw, d2 - d1 ) ), m2 ); t += ( vec2( h21( id + 17.0 ), h21( id + 5.0 ) ) - 0.5 ) * 0.75 * m2; }
  fRough = 0.94; fTilt = ( viewMatrix * vec4( t.x, 0.0, t.y, 0.0 ) ).xyz;
} else if ( kind == 98 ) { // white letters, lit from below
  vec2 g = vWall.xz / vec2( 2.4, 2.4 ), w = max( fwidth( g ), vec2( 1e-4 ) ); diffuseColor.rgb *= 1.0 - 0.16 * max( cover( g.x, 0.012, w.x ), cover( g.y, 0.012, w.y ) ); fEmit = vec3( 1.0, 0.95, 0.86 ) * ( 0.40 + 0.35 * exp( -vWall.y * 0.10 ) );
} else if ( kind == 99 ) { // shallow water in a basin
  vec2 p = vWall.xy; float a, b; NOI( a, p * 0.9 ) NOI( b, p * 2.7 + 11.0 ) fRough = 0.05; fMetal = 0.0; TILT( ( a * 0.05 + b * 0.016 ), 1.0 - smoothstep( 0.1, 0.6, max( length( dFdx( p ) ), length( dFdy( p ) ) ) ) ) fEmit = diffuseColor.rgb * vec3( 0.7, 1.0, 1.0 ) * 0.8;
}
`;
/** Places in the frame of the model: x along its front, y to the left, z up. Written by pipeline/blender/sights_nature_rows.py. */
interface Placed { plants?: number[][]; cars?: number[][]; /** mosaic of the dam: left, right, foot, top, height of the foot and of the top */ fall?: number[]; /** camp fire */ fire?: number[] }
const PLANTS = ['datePalm', 'washingtonia', 'ghaf', 'neem', 'bougainvillea', 'hedge', 'shrub', 'flowers'], PAINT = [[.68, .68, .66], [.64, .61, .54], [.05, .055, .06], [.39, .34, .24]];
const M = new THREE.Matrix4(), I = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), C = new THREE.Vector4();
const plain = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) => { const n = a.itemSize, o = new Float32Array(a.count * n); for (let i = 0; i < a.count; i++) for (let k = 0; k < n; k++) o[i * n + k] = a.getComponent(i, k); return new THREE.BufferAttribute(o, n); };
function shape(src: THREE.BufferGeometry, map: Record<string, string>) { const g = new THREE.BufferGeometry(); for (const [to, from] of Object.entries(map)) { const a = src.attributes[from]; if (!a) throw new Error(`no ${from}`); g.setAttribute(to, plain(a)); } g.setIndex(src.index); return g; }
interface Item { near: number; mid: number; x: number; y: number; z: number; h: number; k: number; c: number[] }
/** One draw call for the plants or the cars of a sight. Shapes get simpler with the distance. */
function batch(geos: THREE.BufferGeometry[], mat: THREE.Material, items: Item[], cut: number) {
  let v = 0, n = 0; for (const g of geos) { v += g.attributes.position.count; n += g.index!.count; } const b = new THREE.BatchedMesh(items.length, v, n, mat); for (const g of geos) b.addGeometry(g);
  const lod = items.map(() => -1); items.forEach((q, i) => { b.addInstance(q.mid); b.setMatrixAt(i, M.compose(P.set(q.x, q.z, -q.y), Q.setFromAxisAngle(UP, q.h), new THREE.Vector3(q.k, q.k, q.k))); b.setColorAt(i, C.fromArray(q.c)); }); b.sortObjects = false; b.castShadow = b.receiveShadow = true;
  b.computeBoundingSphere(); b.onBeforeRender = (r, s, cam) => { P.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(I.copy(b.matrixWorld).invert()); items.forEach((q, i) => { const l = Math.hypot(q.x - P.x, q.y + P.z) < cut ? q.near : q.mid; if (l !== lod[i]) b.setGeometryIdAt(i, lod[i] = l); }); THREE.BatchedMesh.prototype.onBeforeRender.call(b, r, s, cam, b.geometry, mat, null as unknown as THREE.Group); };
  return b;
}
async function plants(root: THREE.Object3D, rows: number[][]) {
  const g = await gltfLoader().loadAsync(new URL(`${import.meta.env.BASE_URL}assets/plants/plants.glb`, document.baseURI).href), LEAF = { position: 'position', normal: 'normal', uv: 'uv', aLeaf: 'color' }, kinds = [...new Set(rows.map(r => r[0]))], geos: THREE.BufferGeometry[] = [];
  for (const k of kinds) for (const l of ['near', 'mid']) { const o = g.scene.getObjectByName(`${PLANTS[k]}_${l}`) as THREE.Mesh | undefined; if (!o?.geometry) throw new Error(`no plant ${PLANTS[k]}`); o.updateWorldMatrix(true, false); geos.push(shape(o.geometry, LEAF).applyMatrix4(o.matrixWorld)); }
  const b = batch(geos, plantMaterial(false), rows.map(([k, x, y, z, s, h]) => { const j = kinds.indexOf(k) * 2, r = (h * 7.3) % 1, v = .88 + r * .24; return { near: j, mid: j + 1, x, y, z, h, k: s, c: [v, v, v * .95, r] }; }), 70); b.customDepthMaterial = plantDepth(); root.add(b);
}
async function cars(root: THREE.Object3D, rows: number[][]) {
  const { suv } = await loadTraffic(), CAR = { position: 'position', normal: 'normal', color: 'color', aORM: 'aORM', aPart: 'aPart' }; root.add(batch([shape(suv.near, CAR), shape(suv.far, CAR)], parkedMaterial(), rows.map(([x, y, z, h], i) => ({ near: 0, mid: 1, x, y, z, h, k: 1, c: [...PAINT[i % 4], .7] })), 90));
}
const quad = (p: number[][]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p.flatMap(([x, y, z]) => [x, z, -y]), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals(); return g; };
const NOISE = 'float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}';
const fog = '#include <common>\n#include <fog_pars_vertex>\n', lit = (u: Record<string, THREE.IUniform>, frag: string, blend: THREE.Blending) => new THREE.ShaderMaterial({ uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...u }, fog: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: blend, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: fog + 'varying vec2 v;void main(){v=uv;vec4 mvPosition=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}', fragmentShader: `#include <common>\n#include <fog_pars_fragment>\nvarying vec2 v;uniform float t,night;${NOISE}void main(){${frag}\n#include <fog_fragment>\n}` });
/** Thin sheets of water that run over the mosaic. */
function fall(root: THREE.Object3D, [l, r, foot, top, z0, z1]: number[]) {
  const u = { t: { value: 0 }, night: { value: 0 } }, m = new THREE.Mesh(quad([[l, foot, z0 + .1], [r, foot, z0 + .1], [r, top, z1 + .1], [l, top, z1 + .1]]), lit(u, 'float s=n(vec2(v.x*46.,v.y*7.+t*1.5))*.6+n(vec2(v.x*120.,v.y*16.+t*2.6))*.4,b=smoothstep(.40,.75,n(vec2(v.x*7.,t*.05)))+.25,f=smoothstep(.10,.0,v.y);gl_FragColor=vec4(vec3(.86,.93,.95)*mix(1.,.30,night),clamp(smoothstep(.45,.95,s)*b*.55+f*.5*s,0.,.8));', THREE.NormalBlending)); m.renderOrder = 2; root.add(m); return u;
}
/** Flames: three crossed sheets, and the light on the sand round them. */
function fire(root: THREE.Object3D, [x, y, z]: number[]) {
  const u = { t: { value: 0 }, night: { value: 0 } }, f = lit(u, 'vec2 q=vec2(v.x-.5,v.y);float w=n(vec2(q.x*5.,q.y*3.-t*2.6))*.6+n(vec2(q.x*11.,q.y*7.-t*4.5))*.4,d=1.-abs(q.x+(w-.5)*.35*q.y)*2.5/(1.05-q.y*.8)-q.y*.9+(w-.5)*.9;float a=smoothstep(.0,.5,d)*smoothstep(0.,.06,v.y);gl_FragColor=vec4(mix(vec3(1.,.22,.02),vec3(1.,.78,.32),smoothstep(.1,.9,d))*a*mix(1.4,2.6,night),a);', THREE.AdditiveBlending);
  for (let i = 0; i < 3; i++) { const c = Math.cos(i * 1.047) * .75, s = Math.sin(i * 1.047) * .75; root.add(new THREE.Mesh(quad([[x - c, y - s, z + .15], [x + c, y + s, z + .15], [x + c, y + s, z + 1.9], [x - c, y - s, z + 1.9]]), f)); }
  root.add(new THREE.Mesh(quad([[x - 9, y - 9, z + .16], [x + 9, y - 9, z + .16], [x + 9, y + 9, z + .16], [x - 9, y + 9, z + .16]]), lit(u, 'float d=length(v-.5)*2.;gl_FragColor=vec4(vec3(1.,.42,.12)*pow(max(0.,1.-d),2.2)*(.75+.25*n(vec2(t*5.,1.)))*night*.55,1.);', THREE.AdditiveBlending))); return u;
}
function extra(id: string, root: THREE.Object3D) {
  const d = (PLACED as unknown as Record<string, Placed>)[id]; if (!d) return; const warn = (e: unknown) => console.warn('[sights] nature', id, e), u = [d.fall && fall(root, d.fall), d.fire && fire(root, d.fire)].filter(q => !!q);
  if (d.plants?.length) plants(root, d.plants).catch(warn); if (d.cars?.length) cars(root, d.cars).catch(warn);
  if (u.length) return (t: number, night: number) => { for (const q of u) { q.t.value = t % 1000; q.night.value = night; } };
}
export default { glsl, extra } satisfies SightGroup;
