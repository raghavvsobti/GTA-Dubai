/** Malls, souks, beaches and the water park along the coast: facades 70 to 79, and what moves there. Models: pipeline/blender/sights_coast.py. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { plantDepth, plantMaterial } from '../../streetMat';
import { landmarkMaterial, type SightGroup } from '../landmarks';
import { gltfLoader } from '../load';
import { wakeOf, waterU } from '../../water';
import PLACED from './coast.json';

const glsl = /* glsl */`
else if ( kind == 70 || kind == 71 ) { // sandstone blocks; 70 adds arched windows with wooden screens
  vec2 q = vWall.xz, w = max( fwidth( q ), vec2( 1e-4 ) ); float row = floor( q.y / 0.62 ), far = smoothstep( 0.5, 1.6, max( w.x, w.y ) );
  float joint = max( cover( q.y / 0.62, 0.055, w.y / 0.62 ), 0.7 * cover( q.x / 1.24 + 0.5 * mod( row, 2.0 ), 0.028, w.x / 1.24 ) ) * ( 1.0 - 0.6 * far ), tone = mix( h21( vec2( floor( q.x / 1.24 + 0.5 * mod( row, 2.0 ) ), row ) ), 0.5, far );
  vec3 base = diffuseColor.rgb * ( 0.90 + 0.18 * tone ) * ( 1.0 - 0.24 * joint ); float glow = 0.05 + 0.34 * exp( -max( vWall.z, 0.0 ) * 0.16 );
  fEmit = base * vec3( 1.0, 0.66, 0.34 ) * glow; diffuseColor.rgb = base;
  if ( kind == 70 ) {
    vec2 c = vec2( 3.5, 3.7 ), g = vec2( q.x, q.y - 0.3 ) / c, id = floor( g ), p = ( fract( g ) - vec2( 0.5, 0.0 ) ) * c; float r = h21( id + 3.0 ), e = max( length( w ), 0.02 );
    float d = max( abs( p.x ) - 0.62, 0.85 - p.y ); d = p.y > 2.2 ? length( vec2( p.x, p.y - 2.2 ) ) - 0.62 : max( d, p.y - 2.21 );
    float open = mix( 1.0 - smoothstep( -e, e, d ), 0.21, far ), rim = mix( ( 1.0 - smoothstep( -e, e, d - 0.16 ) ) * ( 1.0 - open ), 0.0, far );
    float lat = max( cover( p.x / 0.2, 0.42, w.x / 0.2 ), cover( p.y / 0.2, 0.42, w.y / 0.2 ) ), wood = mix( step( 0.45, r ), 0.55, far ); vec3 pane = mix( vec3( 0.045, 0.055, 0.062 ), mix( vec3( 0.03 ), vec3( 0.20, 0.115, 0.06 ), lat ), wood );
    diffuseColor.rgb = mix( base * ( 1.0 + 0.16 * rim ), pane, open ); fRough = mix( fRough, mix( 0.12, 0.7, wood ), open ); fEmit = mix( fEmit, vec3( 1.0, 0.62, 0.28 ) * mix( step( 0.42, h21( id + 17.0 ) ), 0.55, far ) * 0.62 * ( 1.0 - 0.7 * wood * lat ), open );
  }
} else if ( kind == 72 ) { // silver skin of the ski hall: seams, panels, soft light at night
  vec2 g = vec2( vWall.x / 0.6, vWall.y / 9.0 ), w = max( fwidth( g ), vec2( 1e-4 ) ); float seam = cover( g.x, 0.09, w.x ), far = smoothstep( 0.5, 1.6, max( w.x, w.y ) ), r = mix( h21( floor( g / vec2( 10.0, 1.0 ) ) ), 0.5, far );
  diffuseColor.rgb *= ( 0.90 + 0.18 * r ) * ( 1.0 - 0.30 * seam ) * ( 1.0 - 0.30 * cover( g.y, 0.012, w.y ) ); fRough += 0.10 * ( r - 0.5 ); fEmit = mix( vec3( 0.20, 0.34, 0.80 ), vec3( 0.55, 0.72, 1.0 ), smoothstep( 30.0, 85.0, vWall.z ) ) * 0.13;
} else if ( kind == 73 ) { // corrugated sheet
  float x = vWall.x / 0.28, w = max( fwidth( x ), 1e-4 ), far = smoothstep( 0.3, 1.0, w ), s = sin( 6.2832 * x ); diffuseColor.rgb *= mix( 0.86 + 0.16 * s, 0.86, far ) * ( 1.0 - 0.18 * cover( vWall.z / 3.2, 0.012, max( fwidth( vWall.z / 3.2 ), 1e-4 ) ) ) * ( 0.94 + 0.10 * h21( floor( vec2( vWall.x / 1.12, vWall.z / 3.2 ) ) ) );
  fEmit = diffuseColor.rgb * vec3( 1.0, 0.80, 0.56 ) * 0.22 * exp( -max( vWall.z, 0.0 ) * 0.25 );
} else if ( kind == 74 ) { // double polycarbonate: fluted, milky, a lantern at night
  vec2 g = vec2( vWall.x / 0.09, vWall.z / 2.0 ), w = max( fwidth( g ), vec2( 1e-4 ) ); float far = smoothstep( 0.3, 1.0, w.x ); diffuseColor.rgb *= mix( 0.88 + 0.12 * sin( 6.2832 * g.x ), 0.88, far ) * ( 1.0 - 0.10 * cover( g.y, 0.02, w.y ) ) * ( 1.0 - 0.25 * cover( vWall.x / 1.2, 0.02, max( fwidth( vWall.x / 1.2 ), 1e-4 ) ) );
  fEmit = vec3( 1.0, 0.93, 0.80 ) * ( 0.62 + 0.25 * smoothstep( 0.0, 7.0, vWall.z ) ) * diffuseColor.rgb;
} else if ( kind == 75 ) { // painted render with scored bands and light from below
  vec2 g = vec2( vWall.x / 3.0, vWall.z / 1.5 ), w = max( fwidth( g ), vec2( 1e-4 ) ); float n = h21( floor( vWall.xz * vec2( 0.7, 0.5 ) ) ); diffuseColor.rgb *= ( 0.96 + 0.06 * mix( n, 0.5, smoothstep( 0.5, 1.5, w.x * 2.0 ) ) ) * ( 1.0 - 0.13 * max( cover( g.x, 0.012, w.x ), cover( g.y, 0.022, w.y ) ) );
  fEmit = diffuseColor.rgb * vec3( 1.0, 0.76, 0.50 ) * ( 0.06 + 0.42 * exp( -max( vWall.z, 0.0 ) * 0.11 ) );
} else if ( kind == 76 ) { // pool water
  vec2 p = vWall.xy; float f = max( fwidth( p.x ), fwidth( p.y ) ), t = uTimeL * 0.9, a = sin( p.x * 1.7 + t + 1.3 * sin( p.y * 1.1 - t * 0.7 ) ) + sin( p.y * 2.1 - t * 1.2 + 1.5 * sin( p.x * 0.9 + t * 0.4 ) ), k = 1.0 - smoothstep( 0.4, 1.4, f ); float c = pow( max( 0.0, 1.0 - abs( a ) * 0.9 ), 3.0 ) * k;
  diffuseColor.rgb *= 0.86 + 0.10 * a * k + 0.55 * c; fTilt = vec3( cos( p.x * 1.7 + t + 1.3 * sin( p.y * 1.1 - t * 0.7 ) ), 0.0, cos( p.y * 2.1 - t * 1.2 ) ) * 0.035 * k; fEmit = diffuseColor.rgb * 0.75;
} else if ( kind == 77 && fRough > 0.97 ) { // beach sand of the model. Where the ground draws the shore itself (medium and up, sandMat.ts) it is left out, or two beaches lie on each other
  if ( uShoreOn > 0.5 ) discard;
  vec2 p = vWall.xy; float f = max( fwidth( p.x ), fwidth( p.y ) ), k = 1.0 - smoothstep( 0.02, 0.10, f ), k2 = 1.0 - smoothstep( 0.4, 1.6, f ), n = h21( floor( p * 40.0 ) ), d = sin( p.x * 2.1 + 2.0 * sin( p.y * 0.8 ) ) * sin( p.y * 2.6 + 1.7 * sin( p.x * 0.6 ) );
  diffuseColor.rgb = vec3( 0.57, 0.48, 0.355 ); /* one colour: the colours of the model change from one triangle to the next */ diffuseColor.rgb *= 0.97 + 0.10 * ( n - 0.5 ) * k + 0.05 * d * k2; fTilt = vec3( d, 0.0, cos( p.x * 2.1 + p.y ) ) * 0.05 * k2; float wet = smoothstep( -0.70, -1.25, vWall.z + 0.06 * d ); diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.60, 0.55, 0.50 ), wet ); fRough = mix( 0.95, 0.35, wet );
} else if ( kind == 77 ) { // layered rock
  vec2 p = vWall.xz; float f = fwidth( p.y ), n = h21( floor( vec2( p.x * 0.5, p.y * 1.6 ) ) ), k = 1.0 - smoothstep( 0.3, 1.2, f ); float s = sin( p.y * 5.0 + 1.6 * sin( p.x * 0.7 ) + 0.8 * sin( p.x * 2.3 ) ); diffuseColor.rgb *= 0.92 + k * ( 0.12 * s + 0.14 * ( n - 0.5 ) ); fEmit = diffuseColor.rgb * vec3( 1.0, 0.68, 0.40 ) * 0.14;
} else if ( kind == 78 ) { // glazed tiles: eight-pointed stars in a grid
  vec2 p = vWall.xy / 0.9; float f = max( fwidth( p.x ), fwidth( p.y ) ), far = smoothstep( 0.25, 0.8, f ); vec2 q = abs( fract( p ) - 0.5 ), h = vec2( q.x + q.y, abs( q.x - q.y ) ) * 0.7071; float star = min( max( q.x, q.y ), max( h.x, h.y ) ) - 0.30;
  float s = mix( smoothstep( -f, f, star ), 0.55, far ), l = mix( 1.0 - smoothstep( 0.0, f + 0.03, abs( star ) - 0.02 ), 0.12, far ); vec3 other = mix( diffuseColor.rgb, vec3( 0.80, 0.80, 0.72 ), 0.55 ); diffuseColor.rgb = mix( mix( diffuseColor.rgb, other, s ), vec3( 0.62, 0.45, 0.16 ), l ); fRough = 0.22; fEmit = diffuseColor.rgb * vec3( 1.0, 0.85, 0.65 ) * 0.34;
} else if ( kind == 79 ) { // glass roof on a steel grid
  vec2 g = vWall.xy / vec2( 2.4, 1.6 ), w = max( fwidth( g ), vec2( 1e-4 ) ); float bar = max( cover( g.x, 0.07, w.x ), cover( g.y, 0.08, w.y ) ), r = mix( h21( floor( g ) ), 0.5, smoothstep( 0.4, 1.2, max( w.x, w.y ) ) );
  vec3 steel = diffuseColor.rgb; diffuseColor.rgb = mix( vec3( 0.13, 0.20, 0.20 ) * ( 0.75 + 0.5 * r ), steel, bar ); fRough = mix( 0.08, 0.45, bar ); fMetal = mix( 0.35, 0.2, bar ); fTilt = ( vec3( r, fract( r * 7.3 ), fract( r * 3.7 ) ) - 0.5 ) * 0.04 * ( 1.0 - bar ); fEmit = vec3( 1.0, 0.80, 0.52 ) * 0.42 * ( 1.0 - bar ) * ( 0.7 + 0.4 * r );
}
`;

/** Positions in the frame of the model: x along its front, y to the left, z up. Written by pipeline/blender/sights_coast_plan.py. */
interface Placed { plants?: number[][]; seats?: number[][]; shore?: number[][]; kites?: number[][]; boats?: number[][][] }
type Tick = (t: number, night: number) => void;
const PLANTS = ['datePalm', 'washingtonia', 'ghaf', 'neem', 'bougainvillea', 'hedge', 'shrub'], UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1), M = new THREE.Matrix4(), P = new THREE.Vector3(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), C = new THREE.Color();
/** Gives a plain shape the attributes of the landmark material. */
function dress(g: THREE.BufferGeometry, color: number, rough = .75, kind = 0) {
  if (g.index) g = g.toNonIndexed(); g.computeVertexNormals(); const n = g.attributes.position.count, fill = (k: string, v: number[]) => { const a = new Float32Array(n * v.length); for (let i = 0; i < a.length; i++) a[i] = v[i % v.length]; g.setAttribute(k, new THREE.BufferAttribute(a, v.length)); };
  C.set(color); fill('color', [C.r, C.g, C.b]); fill('aORM', [1, rough, 0]); fill('aKind', [kind]); fill('aWall', [0, 0]); g.deleteAttribute('uv'); return g;
}
const box = (x: number, y: number, z: number, sx: number, sy: number, sz: number, c: number, tilt = 0, kind = 0) => dress(new THREE.BoxGeometry(sx, sy, sz).rotateZ(tilt).translate(x, y, z), c, .75, kind);
/** Skin over rows of points. */
function loft(R: number[][][], c: number, both = false, kind = 0) { const v: number[] = []; for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < R[i].length - 1; j++) { const [a, b, d, e] = [R[i][j], R[i + 1][j], R[i + 1][j + 1], R[i][j + 1]]; v.push(...a, ...b, ...d, ...a, ...d, ...e); if (both) v.push(...a, ...d, ...b, ...a, ...e, ...d); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); return dress(g, c, .7, kind); }
const many = (g: THREE.BufferGeometry, n: number, mat = landmarkMaterial('coast', group)) => { const m = new THREE.InstancedMesh(g, mat, n); m.castShadow = m.receiveShadow = true; m.instanceMatrix.setUsage(THREE.StaticDrawUsage); return m; };

async function plants(root: THREE.Object3D, rows: number[][]) {
  const g = await gltfLoader().loadAsync(new URL(`${import.meta.env.BASE_URL}assets/plants/plants.glb`, document.baseURI).href), kinds = [...new Set(rows.map(r => r[0]))], geos: THREE.BufferGeometry[] = [];
  for (const k of kinds) for (const l of ['near', 'mid']) {
    const o = g.scene.getObjectByName(`${PLANTS[k]}_${l}`) as THREE.Mesh | undefined; if (!o?.geometry) throw new Error(`no plant ${PLANTS[k]}`); o.updateWorldMatrix(true, false); const q = new THREE.BufferGeometry();
    for (const [to, from] of [['position', 'position'], ['normal', 'normal'], ['uv', 'uv'], ['aLeaf', 'color']]) { const a = o.geometry.attributes[from], n = a.itemSize, f = new Float32Array(a.count * n); for (let i = 0; i < a.count; i++) for (let c = 0; c < n; c++) f[i * n + c] = a.getComponent(i, c); q.setAttribute(to, new THREE.BufferAttribute(f, n)); } q.setIndex(o.geometry.index); geos.push(q.applyMatrix4(o.matrixWorld));
  }
  let v = 0, n = 0; for (const q of geos) { v += q.attributes.position.count; n += q.index!.count; } const mat = plantMaterial(false), b = new THREE.BatchedMesh(rows.length, v, n, mat), T = new THREE.Vector4(), I = new THREE.Matrix4(), lod = rows.map(() => 1); for (const q of geos) b.addGeometry(q);
  rows.forEach(([k, x, y, z, s, h], i) => { const r = (h * 7.3) % 1, c = .88 + r * .24; b.addInstance(kinds.indexOf(k) * 2 + 1); b.setMatrixAt(i, M.compose(P.set(x, z - (z < .1 ? SAND : 0), -y), Q.setFromAxisAngle(UP, h), S.setScalar(s))); b.setColorAt(i, T.set(c, c, c * .95, r)); });
  b.sortObjects = false; b.castShadow = b.receiveShadow = true; b.customDepthMaterial = plantDepth(); b.computeBoundingSphere();
  b.onBeforeRender = (r, s, cam) => { P.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(I.copy(b.matrixWorld).invert()); rows.forEach(([k, x, y], i) => { const l = Math.hypot(x - P.x, y + P.z) < 70 ? 0 : 1; if (l !== lod[i]) { lod[i] = l; b.setGeometryIdAt(i, kinds.indexOf(k) * 2 + l); } }); THREE.BatchedMesh.prototype.onBeforeRender.call(b, r, s, cam, b.geometry, mat, null as unknown as THREE.Group); };
  root.add(b);
}

/** Umbrellas with two loungers and a side table. x points to the sea. */
const SHADES: Record<string, number[]> = { kite_beach: [0x2f8fc4, 0xf3c23a, 0xf4f1e8, 0x2aa39a], public_beach: [0x2f6fb4, 0xf4f1e8], the_beach: [0x2aa39a, 0xf4f1e8, 0x2f8fc4], j1_beach: [0xf3ead6, 0xd9a878, 0xf4f1e8, 0x9fae86, 0xc97f5c, 0xe8dcc0] };
/** The drawn ground lies this far under the level of a model, see GROUND_DROP: what stands on the sand goes down by it. */ const SAND = .1;
export function seats(root: THREE.Object3D, id: string, rows: number[][], mat = landmarkMaterial('coast', group)) {
  const WOOD = 0xa67c52, CLOTH = 0xf2eee4, parts: THREE.BufferGeometry[] = [dress(new THREE.CylinderGeometry(.03, .035, 2.45, 6, 1, true).translate(0, 1.22, 0), WOOD), dress(new THREE.CylinderGeometry(.24, .28, .08, 8).translate(0, .06, 0), 0xb9b2a4), box(0, .36, 0, .42, .04, .42, WOOD)];
  for (const z of [-.85, .85]) parts.push(box(.42, .3, z, 1.35, .05, .62, WOOD), box(-.5, .52, z, .68, .05, .62, WOOD, -.75), box(.42, .37, z, 1.33, .09, .58, CLOTH), box(-.47, .59, z, .66, .09, .58, CLOTH, -.75), box(1.0, .14, z, .06, .28, .56, WOOD), box(-.2, .14, z, .06, .28, .56, WOOD));
  const top = [mergeGeometries([dress(new THREE.CylinderGeometry(.05, 1.45, .55, 8, 1, true).translate(0, 2.45, 0), 0xffffff, .8, 17), dress(new THREE.CylinderGeometry(1.45, 1.45, .14, 8, 1, true).translate(0, 2.11, 0), 0xffffff, .8, 17), dress(new THREE.CylinderGeometry(.05, 1.44, .53, 8, 1, true).scale(1, 1, -1).translate(0, 2.43, 0), 0xbdb8ad, .9)])!][0];
  const a = many(mergeGeometries(parts)!, rows.length, mat), b = many(top, rows.length, mat), pal = SHADES[id] ?? SHADES.public_beach;
  rows.forEach(([x, y, h, k], i) => { M.compose(P.set(x, -SAND, -y), Q.setFromAxisAngle(UP, h), ONE); a.setMatrixAt(i, M); b.setMatrixAt(i, M); b.setColorAt(i, C.set(pal[k % pal.length])); }); root.add(a, b);
}

/** Low waves that run up the sand, with lace behind them. */
function surf(root: THREE.Object3D, shore: number[][]) {
  const pos: number[] = [], uv: number[] = [], ix: number[] = [], col = [[7.4, -.84], [10.3, -1.355], [32, -1.355]]; let run = 0;
  shore.forEach(([x, y], i) => { const a = shore[Math.max(0, i - 1)], b = shore[Math.min(shore.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l; if (i) run += Math.hypot(x - a[0], y - a[1]); for (const [s, z] of col) { pos.push(x + nx * s, z, -(y + ny * s)); uv.push(run, s); } if (i) for (let j = 0; j < 2; j++) { const o = i * 3 + j; ix.push(o - 3, o - 2, o, o, o - 2, o + 1); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); const u = { t: { value: 0 }, night: { value: 0 } };
  const m = new THREE.ShaderMaterial({ uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...u }, fog: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: '#include <common>\n#include <fog_pars_vertex>\n#include <logdepthbuf_pars_vertex>\nvarying vec2 v;void main(){v=uv;vec4 mvPosition=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mvPosition;\n#include <logdepthbuf_vertex>\n#include <fog_vertex>\n}',
    fragmentShader: `#include <common>\n#include <fog_pars_fragment>\n#include <logdepthbuf_pars_fragment>\nvarying vec2 v;uniform float t,night;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}
void main(){\n#include <logdepthbuf_fragment>\nfloat a=0.,far=smoothstep(.25,1.5,max(fwidth(v.x),fwidth(v.y))),lace=n(v*vec2(1.1,1.7)+t*.12)*.55+n(v*vec2(3.1,4.3)-t*.2)*.45;
for(int k=0;k<3;k++){float f=float(k),w=n(vec2(v.x*.021+f*7.,f*3.+floor(t*.09+f/3.)*5.)),p=fract(t*.09+f/3.),y=mix(25.,8.1,p)+(w-.5)*7.*(1.-p*.6)+.5*n(vec2(v.x*.5,f)),d=v.y-y,b=smoothstep(-.25,.05,d)*(1.-smoothstep(.3,mix(.8,5.5,p),d)),e=smoothstep(.0,.25,p)*(1.-smoothstep(.90,1.,p))*smoothstep(.25,.5,w+p*.4);a=max(a,b*e*mix(smoothstep(.38,.62,lace+.35*(1.-smoothstep(0.,1.1,d))),.55,far));}
a=max(a,.55*(1.-smoothstep(.0,1.3,abs(v.y-10.2-1.1*n(vec2(v.x*.13,t*.15)))))*mix(smoothstep(.42,.62,lace),.4,far));gl_FragColor=vec4(vec3(.93,.96,.95)*mix(1.,.16,night),a*.86*(1.-smoothstep(28.,32.,v.y)));\n#include <colorspace_fragment>\n#include <fog_fragment>\n}` });
  const o = new THREE.Mesh(g, m); o.renderOrder = 2; root.add(o); const w = m.uniforms; return (t: number, night: number) => { o.visible = waterU.uShoreOn.value < .5; w.t.value = t % 2000; w.night.value = night; };
}

/** Kite surfers: they ride along the shore and back, the kite pulls ahead of them on four lines. */
function kites(root: THREE.Object3D, rows: number[][]): Tick {
  const COL = [0xe2452f, 0x2f8fc4, 0xf3b62a, 0x6bb344, 0xe0559a, 0xf2efe7], arc = (k: number, lift = 0) => Array.from({ length: 13 }, (_, i) => { const a = (i / 12 - .5) * 2.5, c = k * (1 - .55 * Math.abs(i / 6 - 1) ** 2.2); return [c - .35 * Math.abs(i / 6 - 1) ** 2 * 1.6, 2.9 * Math.cos(a) - 2.9 + lift, 3.3 * Math.sin(a)]; });
  const wing = mergeGeometries([loft([arc(.75), arc(.3, .16), arc(-.3, .12), arc(-.95)], 0xffffff, true), loft([arc(.80, .02), arc(.84, .16), arc(.70, .2), arc(.62, .06)], 0x2a2f36, true), ...[-1.9, 0, 1.9].map(z => box(-.1, -.62 * Math.abs(z / 1.9) + .1, z, 1.5, .1, .12, 0x2a2f36))])!;
  const limb = (a: number[], b: number[], r: number, c: number) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), g = new THREE.CylinderGeometry(r * .8, r, d.length(), 7, 1); g.translate(0, d.length() / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())).translate(a[0], a[1], a[2]); return dress(g, c); }, SKIN = 0x9a6a48, SUIT = 0x1d2430;
  const man = mergeGeometries([box(0, .07, 0, 1.4, .05, .42, 0xf2efe7), limb([.32, .1, 0], [.12, .52, .04], .07, SKIN), limb([.12, .52, .04], [-.02, .92, .1], .09, SUIT), limb([-.32, .1, 0], [-.14, .5, .06], .07, SKIN), limb([-.14, .5, .06], [-.02, .92, .1], .09, SUIT), limb([-.02, .9, .1], [-.1, 1.42, .34], .16, SUIT), limb([-.06, 1.34, .34], [.32, 1.28, .0], .05, SKIN), limb([-.14, 1.34, .34], [.28, 1.26, -.1], .05, SKIN), dress(new THREE.SphereGeometry(.12, 9, 7).translate(-.12, 1.62, .38), SKIN), box(.33, 1.27, -.05, .04, .04, .55, 0x15181c), loft([[[-.7, .02, -.2], [-.7, .02, .2]], [[-3.4, .03, -.9], [-3.4, .03, .9]]], 0xeaf3f2, true)])!;
  const K = many(wing, rows.length), R = many(man, rows.length), line = new Float32Array(rows.length * 12), lg = new THREE.BufferGeometry(); K.instanceMatrix.setUsage(THREE.DynamicDrawUsage); R.instanceMatrix.setUsage(THREE.DynamicDrawUsage); K.castShadow = R.castShadow = K.frustumCulled = R.frustumCulled = false;
  lg.setAttribute('position', new THREE.BufferAttribute(line, 3)); const L = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x9aa0a4, transparent: true, opacity: .55 })); L.frustumCulled = false; rows.forEach((q, i) => K.setColorAt(i, C.set(COL[q[3] % 6]))); root.add(K, R, L);
  const tick: Tick = t => {
    rows.forEach(([x, y, ph], i) => {
      const w = .055 + (i % 3) * .012, a = t * w + ph, dir = Math.cos(a) >= 0 ? 1 : -1, k = Math.min(1, Math.abs(Math.cos(a)) * 3), X = x + 75 * Math.sin(a), Z = -y + 6 * Math.sin(a * 2.3), up = -1.33 + .10 * Math.sin(t * 1.7 + ph * 3), yaw = dir > 0 ? 0 : Math.PI;
      R.setMatrixAt(i, M.compose(P.set(X, up, Z), Q.setFromEuler(E.set(-.28 * k * dir * (dir > 0 ? 1 : -1), yaw, 0, 'YXZ')), S.set(1, 1, dir > 0 ? 1 : -1)));
      const s = t * .8 + ph * 5, kx = X + dir * (13 * k + 3) + 2.2 * Math.sin(s), ky = 16.5 + 3 * Math.sin(s * 2) * .5 + 3.5 * (1 - k), kz = Z - 9 + 1.5 * Math.cos(s * .7); K.setMatrixAt(i, M.compose(P.set(kx, ky, kz), Q.setFromEuler(E.set(-.55, yaw + .35 * Math.sin(s), .35 + .2 * Math.cos(s), 'YXZ')), S.setScalar(1.5)));
      for (let j = 0; j < 2; j++) line.set([X + .33 * dir, up + 1.27, Z + (j - .5) * .5, ...P.set(-.2, -2, (j - .5) * 6).applyMatrix4(M).toArray()], i * 12 + j * 6);
    }); K.instanceMatrix.needsUpdate = R.instanceMatrix.needsUpdate = lg.attributes.position.needsUpdate = true;
  }; tick(0, 0); return tick;
}

/** Abras of the resort: wooden boats with a roof and lanterns, up and down the canals between the bridges. */
function boats(root: THREE.Object3D, paths: number[][][]): Tick {
  const HULL = 0x5f3f26, DECK = 0xa77c50, n = 11, rib = (i: number, k: number) => { const u = i / (n - 1) * 2 - 1, b = 1.08 * (1 - Math.abs(u) ** 2.6) + .03, top = .62 + .55 * Math.abs(u) ** 3.2; return [[u * 4.1 * k, top, -b * k], [u * 3.8, -.1, -b * .72], [u * 3.5, -.38, 0], [u * 3.8, -.1, b * .72], [u * 4.1 * k, top, b * k]]; }, R = Array.from({ length: n }, (_, i) => rib(i, 1));
  const hull = [loft(R.map(r => [...r].reverse()), HULL, true), loft(R.map(r => [[r[0][0], .34, r[0][2] * .92], [r[4][0], .34, r[4][2] * .92]]).slice(1, -1), DECK, true), ...[-1, 1].map(s => loft(R.map(r => { const q = r[s < 0 ? 0 : 4]; return [[q[0], q[1] + .02, q[2] * 1.05], [q[0], q[1] + .09, q[2] * .93]]; }), 0xc99f66, true))], roof = Array.from({ length: 7 }, (_, i) => { const a = (i / 6 - .5) * 2.1; return [0, 2.28 + .34 * Math.cos(a), 1.12 * Math.sin(a) / Math.sin(1.05)]; });
  const g = mergeGeometries([...hull, loft([-2.3, 2.3].map(x => roof.map(p => [x, p[1], p[2]])), 0xe9dcc0, true, 17), ...[-2.1, 0, 2.1].flatMap(x => [-.98, .98].map(z => dress(new THREE.CylinderGeometry(.035, .035, 1.95, 5).translate(x, 1.45, z), HULL))), ...[-.5, .5].map(z => box(0, .62, z, 3.6, .08, .42, DECK)), box(0, .86, 0, 3.6, .46, .06, DECK), ...[-2.3, 2.3].map(x => box(x, 2.2, 0, .16, .24, .16, 0xffc878, 0, 11)), box(-3.0, .7, 0, .5, .6, .5, HULL), dress(new THREE.CylinderGeometry(.17, .13, .62, 8).translate(-2.75, 1.3, 0), 0xf2efe7), dress(new THREE.SphereGeometry(.12, 9, 7).translate(-2.75, 1.75, 0), 0x8a5c3c)])!, m = many(g, paths.length); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; root.add(m);
  const len = paths.map(p => { const d = [0]; for (let i = 1; i < p.length; i++) d.push(d[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return d; }), at = (k: number, s: number) => { const d = len[k], p = paths[k], v = Math.max(0, Math.min(d[d.length - 1], s)); let i = 1; while (i < d.length - 1 && d[i] < v) i++; const f = (v - d[i - 1]) / (d[i] - d[i - 1] || 1); return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * f, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * f]; };
  const tick: Tick = t => { // each end takes 12 seconds: slow down, turn round, go back
    paths.forEach((_, k) => { const l = len[k][len[k].length - 1], go = l / 1.3, T = 2 * (go + 12), c = (t + k * 37) % T, back = c > T / 2, q = back ? c - T / 2 : c, f = Math.min(1, q / go), s = back ? l * (1 - f) : l * f, a = at(k, s - 1.5), b = at(k, s + 1.5), turn = Math.max(0, Math.min(1, (q - go) / 12)), h = Math.atan2(b[1] - a[1], b[0] - a[0]) + (back ? Math.PI : 0) + Math.PI * turn * turn * (3 - 2 * turn);
      m.setMatrixAt(k, M.compose(P.set((a[0] + b[0]) / 2, -1.36 + .025 * Math.sin(t * 1.3 + k), -(a[1] + b[1]) / 2), Q.setFromEuler(E.set(.018 * Math.sin(t * 1.1 + k * 2), h, 0, 'YXZ')), ONE)); wakeOf('resort' + k, root, P.x, P.z, h, f < 1 ? 1.3 : 0); }); m.instanceMatrix.needsUpdate = true; }; tick(0, 0); return tick;
}

function extra(id: string, root: THREE.Object3D): void | Tick {
  const d = (PLACED as unknown as Record<string, Placed>)[id]; if (!d) return; const near = new THREE.Group(), lod = new THREE.LOD(), run: Tick[] = []; near.name = id + '_things'; lod.addLevel(near, 0); lod.addLevel(new THREE.Object3D(), id === 'kite_beach' ? 2200 : 1500); root.add(lod);
  if (d.plants?.length) plants(near, d.plants).catch(e => console.warn('[sights] coast', id, e));
  if (d.seats?.length) seats(near, id, d.seats); if (d.shore?.length) run.push(surf(near, d.shore)); if (d.kites?.length) run.push(kites(near, d.kites)); if (d.boats?.length) run.push(boats(near, d.boats));
  if (run.length) return (t, night) => { for (const f of run) f(t, night); };
}
const group: SightGroup = { glsl, extra };
export default group;
