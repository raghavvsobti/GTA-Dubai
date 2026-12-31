/**
 * Dubai landmarks: `loadLandmark(id)` gives a THREE.LOD with near, mid and far meshes from landmarks_<id>.glb, in true size.
 * Axes: x forward along the footprint's long axis (`rot` in data/landmarks.json), y up, z right, metres, ground at y 0.
 * All of them share one material. Floors, mullions, windows and patterns come from the shader, so they cost no textures:
 * `aKind` picks a facade from the table below, uv.x is metres along the wall and the height gives the floor.
 */
import * as THREE from 'three';
import { again } from '../../core/again';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { loadGlb } from './load';
import { wearU } from '../dress';
import { ROOM_GLSL } from '../facade';
import { rooms } from '../textures';
import { dress } from './props';
import { openRoads } from './openings';
import { waterU } from '../water';

export const LANDMARK_IDS = ['burj_khalifa', 'museum_future', 'dubai_frame', 'burj_al_arab', 'atlantis', 'ain_dubai', 'emirates_office', 'emirates_hotel', 'cayan', 'jumeirah_beach',
  'dwtc', 'difc_gate', 'index_tower', 'address_downtown', 'address_sky_view', 'dubai_opera', 'jw_marquis', 'rose_rayhaan', 'princess_tower', 'deira_clocktower'] as const;
export type LandmarkId = typeof LANDMARK_IDS[number];
/** What data/landmarks.json and data/sights/*.json say about a model. `group` names the file in ./sights with its facades and moving parts. */
export interface LandmarkRow { id: string; x: number; y: number; rot: number; size?: number[]; height?: number; group?: string; base?: number; /** several rows share one file: landmarks_<model>.glb */ model?: string }
/** One file per group in ./sights. `glsl` adds facades: `else if (kind == N) { ... }` branches that write diffuseColor.rgb, fRough, fMetal, fEmit and fTilt.
 *  Glass with rooms behind it: `diffuseColor.rgb = mix(diffuseColor.rgb, glaze(...), share)`. uTimeL holds the seconds.
 *  `head` holds declarations and functions for these branches, `uniforms` their values.
 *  `extra` puts moving or special parts under the model and returns a function that runs each frame while the place is near: t in seconds, night 0 to 1, hour of the game day. */
export interface SightGroup { glsl?: string; head?: string; uniforms?(): Record<string, THREE.IUniform>; /** runs before each draw with the group's material: pictures that come later */ draw?(r: THREE.WebGLRenderer): void; extra?(id: string, root: THREE.Object3D, /** how much of it, for drops and other small things */ tier?: 'low' | 'medium' | 'high' | 'ultra'): void | ((t: number, night: number, hour: number) => void) }
export async function sightGroup(name?: string): Promise<SightGroup> { return name && (await again(() => import('../city'))).groups[`./models/sights/${name}.ts`] || {}; }
/** 0 by day, 1 at night: lit windows, the museum script, the sail and the wheel lights. */
export const nightUniform = { value: 0 };
/** Seconds, for light shows. A material sets it when it draws. */
const timeUniform = { value: 0 };
/** Distance at which mid and far take over, as multiples of the largest dimension. */
export const LOD_STEPS = [2.2, 8] as const;

const FACADES = /* glsl */`
uniform mediump sampler2DArray uRooms;
${ROOM_GLSL}
// floor height, bay width, share of the floor that is solid, share of the bay that is solid. Kinds 1 to 7, then 14 to 21 (17 is stone).
const vec4 FAC[16] = vec4[16]( vec4( 1.0 ), vec4( 3.4, 1.45, 0.20, 0.17 ), vec4( 3.95, 1.5, 0.42, 0.05 ), vec4( 4.05, 3.1, 0.30, 0.36 ), vec4( 3.6, 4.4, 0.42, 0.52 ), vec4( 3.7, 4.2, 0.36, 0.12 ), vec4( 3.75, 4.0, 0.46, 0.30 ), vec4( 3.5, 1.6, 0.06, 0.05 ),
  vec4( 3.9, 1.5, 0.07, 0.05 ), vec4( 4.4, 1.6, 0.04, 0.05 ), vec4( 3.9, 1.28, 0.14, 0.24 ), vec4( 1.0 ), vec4( 3.8, 3.8, 0.58, 0.55 ), vec4( 3.7, 3.2, 0.30, 0.06 ), vec4( 4.1, 1.4, 0.10, 0.06 ), vec4( 3.6, 2.5, 0.46, 0.50 ) );
const vec3 GLS[16] = vec3[16]( vec3( 0.0 ), vec3( 0.27, 0.34, 0.41 ), vec3( 0.20, 0.26, 0.32 ), vec3( 0.07, 0.09, 0.11 ), vec3( 0.06, 0.07, 0.08 ), vec3( 0.07, 0.20, 0.32 ), vec3( 0.07, 0.13, 0.18 ), vec3( 0.13, 0.21, 0.25 ),
  vec3( 0.03, 0.17, 0.33 ), vec3( 0.17, 0.135, 0.11 ), vec3( 0.055, 0.075, 0.095 ), vec3( 0.0 ), vec3( 0.05, 0.06, 0.07 ), vec3( 0.06, 0.10, 0.13 ), vec3( 0.06, 0.12, 0.19 ), vec3( 0.07, 0.09, 0.10 ) );
// What a facade branch writes: roughness, metalness, light at night, tilt of the normal in view space, share of glass and how much that glass mirrors.
float fRough, fMetal, fGlass; vec3 fEmit, fTilt, fF0;
// Wall axes in view space (along, up) and the view ray into the building (along, up, inwards).
vec3 gT, gU, gRay;
uniform float uTimeL,uShoreOn;
float h21( vec2 p ) { p = fract( p * vec2( 0.1031, 0.1137 ) ); p += dot( p, p.yx + 33.33 ); return fract( ( p.x + p.y ) * p.y * 7.13 ); }
// share of the pixel covered by the first w of every unit cell: a box filter, so far facades settle to an even tone
float cover( float x, float w, float fw ) { float a = x - fw * 0.5, b = x + fw * 0.5; return clamp( ( floor( b ) * w + min( fract( b ), w ) - floor( a ) * w - min( fract( a ), w ) ) / fw, 0.0, 1.0 ); }
// noise and its slope
vec3 wearN( vec2 p ) { vec2 i = floor( p ), f = p - i, u = f * f * ( 3.0 - 2.0 * f ), d = 6.0 * f * ( 1.0 - f ); float a = h21( i ), b = h21( i + vec2( 1.0, 0.0 ) ), c = h21( i + vec2( 0.0, 1.0 ) ), e = h21( i + 1.0 ), k = a - b - c + e; return vec3( a + ( b - a ) * u.x + ( c - a ) * u.y + k * u.x * u.y, d * ( vec2( b - a, c - a ) + k * u.yx ) ); }
float seg( vec2 p, vec2 a, vec2 b ) { p -= a; b -= a; return length( p - b * clamp( dot( p, b ) / dot( b, b ), 0.0, 1.0 ) ); }
/** Coated glass with a room behind it. Near the eye the room is one of the pictures that all houses share: homes behind kinds 3 to 6 and 18 up, offices behind the others, a hall at the ground. The low tier and far panes keep a plain box.
 *  p: metres from the lower left corner of the room's window, s: size of that window, id: the room, tint: what the coating mirrors straight on (0 to 1),
 *  lamp: light at night, 0 is a dark room, a: share of the pixel that is glass, far: 1 where the panes melt into one tone. Returns the colour by day, sets fGlass, fF0, fTilt and fEmit. */
vec3 glaze( vec2 p, vec2 s, vec2 id, vec2 pane, vec3 tint, float lamp, float a, float far ) {
  float r = h21( id + 3.7 ), r2 = h21( id + 91.0 ), q = h21( pane + 17.0 ), q2 = h21( pane + 53.0 ); fGlass = a; fF0 = tint * mix( 0.86 + 0.28 * q, 1.0, far );
  // every pane hangs a little out of line and bulges, so the mirrored sky breaks at the joints
  vec2 k = ( vec2( q, q2 ) - 0.5 ) * 0.026 + 0.006 * sin( p.yx * vec2( 1.9, 2.6 ) + 6.3 * q ); fTilt = ( gT * k.x + gU * k.y ) * ( 1.0 - far ) * a;
  vec4 gd = vec4( dFdx( vWall.xz ), dFdy( vWall.xz ) ); float px = max( length( gd.xz ), length( gd.yw ) ), near = uWear * ( 1.0 - smoothstep( 0.10, 0.26, px ) ); vec3 pic = vec3( 0.0 );
  vec3 day = vec3( 0.030, 0.032, 0.034 ), glow = mix( vec3( 1.0, 0.70, 0.40 ), vec3( 0.86, 0.90, 1.0 ), step( 0.72, r2 ) * ( 1.0 - far ) ); float l = 0.42;
  if ( far < 0.98 ) {
    float drop = step( r2, 0.42 ) * ( 0.18 + 0.72 * fract( q * 5.0 + r ) ) * s.y; vec3 d, w; float g;
    if ( s.y - p.y < drop ) { w = vec3( 0.30, 0.29, 0.265 ) * ( 0.86 + 0.14 * cos( p.y * 52.0 ) * ( 1.0 - smoothstep( 0.02, 0.06, fwidth( p.y ) ) ) ) * 0.42; g = 0.34; } // a blind, more or less down
    else { // follow the view ray to the ceiling, the floor, a side wall or the back
      float D = 5.0 + 3.0 * r, tz = D / gRay.z, ty = ( gRay.y > 0.0 ? s.y - p.y : -p.y ) / ( gRay.y + ( gRay.y > 0.0 ? 1e-3 : -1e-3 ) ), tx = ( gRay.x > 0.0 ? s.x - p.x : -p.x ) / ( gRay.x + ( gRay.x > 0.0 ? 1e-3 : -1e-3 ) ), t = min( tz, min( tx, ty ) );
      d = vec3( p, 0.0 ) + gRay * t; float in_ = 1.0 - 0.72 * d.z / D; vec3 c = mix( vec3( 0.30, 0.27, 0.23 ), vec3( 0.20, 0.23, 0.25 ), r );
      if ( t == ty ) { bool up = gRay.y > 0.0; float lm = up ? step( abs( fract( d.x / 1.8 ) - 0.5 ), 0.17 ) * step( abs( fract( d.z / 1.7 ) - 0.5 ), 0.17 ) : 0.0; w = up ? vec3( 0.34 ) : c * 0.45; g = up ? 0.55 + 2.4 * lm : 0.30; }
      else { w = c; g = 0.62 - 0.30 * d.z / D; }
      w *= 0.30 * in_; 
      if ( near > 0.0 ) { float hall = step( vWall.z, 4.4 ), hv = 2.82 / s.y, wv = min( hv, 5.5 / s.x ); bool home = vKind > 2.5 && vKind < 6.5 || vKind > 17.5; vec2 z = vec2( wv, hv );
        pic = room( mix( home ? 52.0 + floor( r * 5.99 ) : 58.0 + floor( r * 3.99 ), 63.0, hall ), vec2( ( p.x - s.x * 0.5 ) * wv, p.y * hv ), - gRay.xy / gRay.z * z, gd * z.xyxy, px < 0.05 ? 9.0 : px < 0.12 ? 5.0 : 0.0 ).rgb; w = mix( w, pic * 0.20, near ); } }
    day = mix( w, day, far ); l = mix( g, l, far ); }
  float seen = near * step( 1e-5, dot( pic, vec3( 1.0 ) ) ); /* the picture carries its own lamps */ fEmit = mix( glow * l, pic * mix( vec3( 1.0 ), glow, 0.35 ) * 0.62, seen ) * lamp * a; return day * ( 0.5 + 0.5 * vORM.x );
}
// flowing strokes, hooks and diamonds. An invented pattern, it spells nothing.
float strokes( vec2 p ) {
  float d = 1e3; vec2 q = vec2( p.x + 1.2 * sin( p.y * 0.21 ), p.y + 1.5 * sin( p.x * 0.11 ) + 0.5 * sin( p.x * 0.31 + p.y * 0.2 ) );
  float row = floor( q.y / 7.0 ), y = q.y - ( row + 0.5 ) * 7.0, x = q.x + 17.0 * h21( vec2( row, 3.0 ) );
  float c0 = floor( x / 6.0 );
  for ( float i = -1.0; i <= 1.0; i += 1.0 ) {
    float c = c0 + i, r1 = h21( vec2( c, row ) ), r2 = h21( vec2( c + 41.0, row ) ), r3 = h21( vec2( c, row + 57.0 ) ); vec2 l = vec2( x - ( c + 0.5 ) * 6.0, y );
    if ( r3 > 0.16 ) { float bow = -1.4 + 0.10 * l.x * l.x * ( r1 - 0.35 ); d = min( d, max( abs( l.y - bow ) - ( 0.42 + 0.28 * sin( l.x * 0.9 + r1 * 6.0 ) ), abs( l.x ) - 3.1 ) ); }
    if ( r1 > 0.40 ) d = min( d, seg( l, vec2( r2 * 2.0 - 1.0, -1.3 ), vec2( r2 * 2.0 - 0.3, 1.0 + 1.9 * r3 ) ) - 0.34 );
    if ( r2 > 0.45 ) { vec2 k = l - vec2( r3 * 3.0 - 1.5, 0.2 ); float a = atan( k.y, k.x ); d = min( d, max( abs( length( k * vec2( 0.8, 1.0 ) ) - 1.25 ) - 0.36 * ( 0.55 + 0.45 * sin( a + r1 * 6.0 ) ), -k.x - 1.2 * r1 ) ); }
    if ( r3 > 0.35 ) { vec2 k = abs( l - vec2( 2.6 * r1 - 1.3, -2.75 ) ); d = min( d, ( k.x + k.y - 0.55 ) * 0.7 ); if ( r1 > 0.6 ) { k = abs( l - vec2( 2.6 * r1 + 0.1, -2.75 ) ); d = min( d, ( k.x + k.y - 0.55 ) * 0.7 ); } }
  }
  return d;
}
`;
const PATTERN = /* glsl */`
fRough = vORM.y; fMetal = vORM.z; fGlass = 0.0; fEmit = fTilt = vec3( 0.0 ); fF0 = vec3( 0.04 ); int kind = int( vKind + 0.5 );
{ vec3 V = normalize( vViewPosition ), N = normalize( vNormal ); gU = normalize( viewMatrix[ 1 ].xyz ); gT = normalize( cross( gU, N ) + vec3( 1e-4 ) ); gRay = vec3( - dot( V, gT ), - dot( V, gU ), max( abs( dot( V, N ) ), 0.08 ) ); }
if ( kind >= 1 && kind <= 7 || kind >= 14 && kind <= 21 && kind != 17 ) {
  int q = kind > 7 ? kind - 6 : kind; bool mirror = kind <= 2 || kind == 7 || kind == 14 || kind == 15 || kind == 16 || kind == 19 || kind == 20; vec4 f = FAC[q]; vec2 g = vec2( vWall.x / f.y, vWall.z / f.x ), w = max( fwidth( g ) * 1.1, vec2( 1e-4 ) ); vec2 id = floor( g );
  float solid = 1.0 - ( 1.0 - cover( g.x, f.w, w.x ) ) * ( 1.0 - cover( g.y, f.z, w.y ) ), far = smoothstep( 0.45, 1.3, max( w.x, w.y ) );
  float r = mix( h21( id + float( kind ) * 7.0 ), 0.5, far ), r2 = mix( h21( id + 91.0 ), 0.5, far ), lit = mix( step( 0.64, h21( floor( id / vec2( mirror ? 3.0 : 1.0, 1.0 ) ) + 13.0 ) ) * ( 0.35 + 0.65 * r ), 0.25, far );
  vec2 room = floor( id / vec2( mirror ? 3.0 : 1.0, 1.0 ) ), size = vec2( f.y * ( mirror ? 3.0 : 1.0 ), f.x * ( 1.0 - f.z ) ), p = vec2( vWall.x - room.x * size.x, clamp( vWall.z - ( id.y + f.z ) * f.x, 0.0, size.y ) );
  vec3 tint = mirror ? 0.16 + GLS[q] * vec3( 0.95, 1.0, 1.06 ) : 0.07 + GLS[q] * 0.8; if ( kind == 15 ) tint = vec3( 0.12, 0.11, 0.10 );
  vec3 day = glaze( p, size, room, id, tint, lit * ( kind > 13 ? 1.1 : 1.9 ), 1.0 - solid, far ); diffuseColor.rgb = mix( day, diffuseColor.rgb, solid );
  fRough = mix( mirror ? 0.07 : 0.05, fRough, solid ); fMetal *= solid;
  if ( kind == 15 ) fEmit = vec3( 1.0, 0.52, 0.20 ) * ( 1.0 - solid ) * ( 0.09 + 0.12 * r + 0.24 * ( 1.0 - smoothstep( 3.0, 8.0, vWall.z ) ) + 0.12 * step( fract( vWall.z / 4.4 ), 0.3 ) ); // a hall that glows from inside, its floors brighter
} else if ( kind == 8 ) { // sail: fabric panels, lit from inside
  vec2 g = vWall.xy / vec2( 9.0, 1.0 ), w = max( fwidth( g ), vec2( 1e-4 ) ); float rib = cover( g.y + 0.06, 0.12, w.y ), s = max( rib, 0.5 * cover( g.x, 0.03, w.x ) );
  diffuseColor.rgb *= 1.0 - 0.38 * s; fEmit = mix( vec3( 0.36, 0.52, 1.0 ), vec3( 1.0, 0.62, 0.86 ), smoothstep( 40.0, 210.0, vWall.z ) ) * ( 0.42 - 0.3 * s );
} else if ( kind == 9 ) { // gold lattice of overlapping rings
  vec2 p = vWall.xy / 2.6; float fw = max( fwidth( p.x ), fwidth( p.y ) ), d = 9.0; for ( int i = 0; i < 4; i++ ) { vec2 q = fract( p + vec2( i & 1, i >> 1 ) * 0.5 ) - 0.5; d = min( d, abs( length( q ) - 0.36 ) ); }
  float ring = mix( 1.0 - smoothstep( 0.105 - fw, 0.105 + fw, d ), 0.68, smoothstep( 0.25, 0.7, fw ) ); diffuseColor.rgb = mix( vec3( 0.10, 0.075, 0.035 ), diffuseColor.rgb, ring ); fRough = mix( 0.12, fRough, ring ); fMetal = mix( 0.2, fMetal, ring ); fEmit = vec3( 1.0, 0.62, 0.22 ) * ( 0.10 + 0.22 * ( 1.0 - ring ) );
} else if ( kind == 10 ) { // brushed steel with glowing script windows
  // Approximate the footprint along the window edge. The largest UV derivative
  // alone blurs the entire band when the curved shell turns away from the camera.
  float sd = strokes( vWall.xy );
  float footprint = max( 0.0001, max( fwidth( vWall.x ), fwidth( vWall.y ) ) );
  float aa = clamp( 0.55 * fwidth( sd ), 0.2 * footprint, 0.72 * footprint );
  float reveal = 0.055 + min( 0.12, footprint * 0.12 );
  float ink = mix( 1.0 - smoothstep( reveal - aa, reveal + aa, sd ), 0.33, smoothstep( 2.0, 6.0, footprint ) );
  float rim = ( 1.0 - smoothstep( 0.025, 0.065 + aa, abs( sd - reveal ) ) ) * ( 1.0 - smoothstep( 0.04, 0.32, footprint ) );
  vec2 g = vWall.xy / vec2( 3.4, 2.2 ), w = max( fwidth( g ), vec2( 1e-4 ) ); float joint = max( cover( g.x, 0.02, w.x ), cover( g.y, 0.03, w.y ) ); vec2 id = floor( g ); float r = mix( h21( id ), 0.5, smoothstep( 0.4, 1.2, max( w.x, w.y ) ) );
  diffuseColor.rgb *= ( 0.93 + 0.14 * r ) * ( 1.0 - 0.35 * joint );
  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.006, 0.014, 0.022 ), ink ) * ( 1.0 - 0.45 * rim );
  // Recessed glass has no steel flakes or metal response. Keep room for
  // the night lighting without letting daytime sky highlights fill the cutout.
  fGlass = ink;
  fF0 = vec3( 0.016, 0.020, 0.024 );
  fRough = mix( max( 0.26, fRough + 0.08 * ( r - 0.5 ) ), 0.19, ink );
  fMetal = mix( fMetal, 0.0, ink );
  fEmit = vec3( 1.0, 0.86, 0.62 ) * ink * 1.5;
} else if ( kind == 11 ) fEmit = diffuseColor.rgb * 2.4; // lamps and light strips, own colour
else if ( kind == 13 ) { // concrete lattice with round openings in front of dark windows, washed with light at night
  vec2 g = vWall.xz / vec2( 3.1, 3.65 ), k = abs( ( fract( g ) - vec2( 0.5, 0.56 ) ) * vec2( 3.1, 3.65 ) ), w = fwidth( g ); float e = max( length( w ) * 1.6, 0.03 ), far = smoothstep( 0.45, 1.3, max( w.x, w.y ) );
  float solid = mix( smoothstep( -e, e, length( max( k - vec2( 0.32, 0.64 ), 0.0 ) ) - 0.64 ), 0.60, far ), r = mix( h21( floor( g ) ), 0.5, far ); diffuseColor.rgb = mix( vec3( 0.055, 0.052, 0.046 ) * ( 0.6 + 0.8 * r ), diffuseColor.rgb, solid ); fRough = mix( 0.25, fRough, solid );
  fEmit = mix( vec3( 1.0, 0.70, 0.40 ) * mix( step( 0.72, r ), 0.28, far ) * 0.5, diffuseColor.rgb * vec3( 1.0, 0.72, 0.42 ) * 0.20, solid );
} else if ( kind == 17 ) { // stone or concrete with light on it at night
  vec2 g = vec2( vWall.x / 2.4, vWall.z / 1.8 ), w = max( fwidth( g ), vec2( 1e-4 ) ); diffuseColor.rgb *= 1.0 - 0.10 * cover( g.y, 0.02, w.y ); fEmit = diffuseColor.rgb * vec3( 1.0, 0.76, 0.48 ) * 0.16;
} else if ( kind == 12 ) { // stone or metal panels
  vec2 g = vec2( vWall.x / 2.4, vWall.z / 1.8 ), w = max( fwidth( g ), vec2( 1e-4 ) ); diffuseColor.rgb *= 1.0 - 0.28 * max( cover( g.x, 0.015, w.x ), cover( g.y, 0.02, w.y ) );
}
`;
/** Every facade kind has its own branch. As one "else if" chain they sit 23 levels deep, and some drivers (the Android emulator, for one) refuse that with "memory exhausted".
 *  The kinds exclude each other, so the branches stand side by side. A second branch for the same kind keeps its "else". */
export function flatKinds(glsl: string): string { let last = ''; return glsl.replace(/^(\} ?)?(else )?if \( kind (?:==|>=) (\d+)/gm, (all, close = '', els, k) => { const same = k === last; last = k; return els && !same ? all.replace('else ', '') : all; }); }
/** Close to the camera stone, plaster and metal get grain, dust near the ground, rain marks and joints that catch the light. Nothing is seen from far away, and the low tier leaves it out (uWear is 0). */
export const WEAR = /* glsl */`
{ float px = max( length( dFdx( vAt ) ), length( dFdy( vAt ) ) ), w = uWear * ( 1.0 - fGlass ) * ( 1.0 - smoothstep( 0.07, 0.34, px ) );
if ( w > 0.01 && kind != 11 ) { vec3 n = normalize( vFace ); bool flat_ = abs( n.y ) > 0.7; vec2 p = flat_ ? vAt.xz : vec2( dot( vAt.xz, normalize( vec2( - n.z, n.x ) + 1e-5 ) ), vAt.y ); float fine = 1.0 - smoothstep( 0.012, 0.07, px ), metal = smoothstep( 0.4, 0.8, fMetal );
  vec3 a = wearN( p * 1.3 ), b = wearN( p * 7.0 + 3.0 ), c = fine > 0.0 ? wearN( p * 31.0 ) : vec3( 0.5, 0.0, 0.0 ); float g = 0.22 * a.x + ( 0.16 * b.x + 0.20 * c.x * fine ) * ( 1.0 - 0.7 * metal ); diffuseColor.rgb *= mix( 1.0, 0.76 + g * 0.9, w );
  if ( ! flat_ ) { float run = smoothstep( 0.52, 0.80, wearN( vec2( p.x * 2.3, p.y * 0.09 ) ).x ) * smoothstep( 0.25, 0.75, a.x + 0.2 ); diffuseColor.rgb *= 1.0 - 0.20 * run * w; diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * 0.62 + vec3( 0.135, 0.105, 0.068 ), w * 0.6 * smoothstep( 1.6, 0.0, p.y + a.x ) ); }
  else diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * 0.7 + vec3( 0.13, 0.105, 0.072 ), w * 0.45 * smoothstep( 0.35, 0.75, a.x ) );
  fTilt += ( gT * ( b.y * 0.5 + c.y * fine ) + ( flat_ ? vec3( 0.0 ) : gU * ( b.z * 0.5 + c.z * fine ) ) ) * 0.10 * w * ( 1.0 - 0.6 * metal ); fRough = clamp( fRough + 0.12 * ( b.x - 0.5 ) * w, 0.04, 1.0 );
  if ( kind == 12 || kind == 17 ) { vec2 q = abs( fract( vec2( vWall.x / 2.4, vWall.z / 1.8 ) + 0.5 ) - 0.5 ) * vec2( 2.4, 1.8 ), e = ( 1.0 - smoothstep( 0.012, 0.012 + px * 1.5, q ) ) * min( 1.0, 0.03 / max( px, 0.001 ) ), id = floor( vec2( vWall.x / 2.4, vWall.z / 1.8 ) ); diffuseColor.rgb *= ( 1.0 - 0.35 * max( e.x, e.y ) * w ) * mix( 1.0, 0.94 + 0.12 * h21( id + 5.0 ), w ); fTilt += gU * e.y * 0.3 * w; } } }
`;
/** What decides the look of each wall: the shared facades and those of one group. */
export const facadePattern = (glsl = '') => flatKinds(PATTERN.trimEnd() + '\n' + glsl);
const mats = new Map<string, THREE.MeshStandardMaterial>();
/** One material per group: each program holds the shared facades and its own. */
export function landmarkMaterial(group = '', { glsl = '', head = '', uniforms, draw }: SightGroup = {}): THREE.Material {
  const old = mats.get(group); if (old) return old;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true }); m.name = 'landmarks' + (group && '_' + group); mats.set(group, m);
  m.onBeforeCompile = s => {
    s.uniforms.uNightL = nightUniform; s.uniforms.uTimeL = timeUniform; s.uniforms.uShoreOn = waterU.uShoreOn; s.uniforms.uWear = wearU; s.uniforms.uRooms = rooms; Object.assign(s.uniforms, uniforms?.());
    s.vertexShader = 'attribute vec3 aORM; attribute float aKind; attribute vec2 aWall; varying vec3 vORM; varying float vKind; varying vec3 vWall; varying vec3 vAt; varying vec3 vFace;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vORM = aORM; vKind = aKind; vWall = vec3( aWall, position.y ); vAt = position; vFace = normal;');
    s.fragmentShader = 'uniform float uNightL; varying vec3 vORM; varying float vKind; varying vec3 vWall; varying vec3 vAt; varying vec3 vFace; uniform float uWear;\n' + FACADES + head + '\n' + s.fragmentShader
      .replace('#include <roughnessmap_fragment>', facadePattern(glsl) + WEAR + '\nfloat roughnessFactor = fRough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = fMetal;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularColor = mix( material.specularColor, fF0, fGlass ); material.specularColorBlended = mix( material.specularColorBlended, fF0, fGlass );')
      .replace('#include <normal_fragment_maps>', 'normal = normalize( normal + fTilt );').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += fEmit * uNightL;')
      .replace('#include <aomap_fragment>', `
      #if defined( USE_ENVMAP ) && defined( STANDARD )
        reflectedLight.indirectSpecular *= computeSpecularOcclusion( saturate( dot( geometryNormal, geometryViewDir ) ), vORM.x, material.roughness );
      #endif`);
  };
  m.customProgramCacheKey = () => 'ddLandmarks' + group; m.onBeforeRender = r => { timeUniform.value = performance.now() / 1000 % 3600; draw?.(r); }; return m;
}

// ---------------------------------------------------------------- fallback
/** Box or cylinder rows: [kind of shape, x, y, z, size x, y, z, colour, facade kind]. */
type Row = ['b' | 'c', number, number, number, number, number, number, number, number];
const S = 0xaab2b8, W = 0xe8e8e4, P = 0xd8a88e, Y = 0xc79a3e, B = 0xcbbfa6, G = 0xc3c1bb;
const ROWS: Record<LandmarkId, Row[]> = {
  burj_khalifa: [...[30, 150, 270].flatMap(a => [[62, 120], [44, 330], [26, 520]].map(([l, h]) => ['b', Math.cos(a * Math.PI / 180) * l / 2, h / 2, -Math.sin(a * Math.PI / 180) * l / 2, 20 + Math.abs(Math.cos(a * Math.PI / 180)) * (l - 10), h, 20 + Math.abs(Math.sin(a * Math.PI / 180)) * (l - 10), S, 1] as Row)), ['c', 0, 305, 0, 24, 610, 24, S, 1], ['c', 0, 719, 0, 7, 218, 7, S, 0]],
  museum_future: [['c', 0, 7, 0, 122, 14, 44, 0x5f7446, 0], ['b', 0, 20, -4, 80, 12, 24, S, 10], ['b', 0, 68, -5, 72, 14, 24, S, 10], ['b', -54, 42, -14, 14, 40, 18, S, 10], ['b', 38, 45, 3, 50, 46, 34, S, 10]],
  dubai_frame: [['b', -39.5, 75, 0, 14, 150, 14, Y, 9], ['b', 39.5, 75, 0, 14, 150, 14, Y, 9], ['b', 0, 143, 0, 65, 14, 14, Y, 9], ['b', 0, 5, 0, 65, 10, 14, Y, 7]],
  burj_al_arab: [['b', 10, 80, 0, 80, 160, 40, W, 6], ['b', 25, 205, -8, 50, 90, 26, W, 6], ['c', 60, 160, -24, 9, 321, 9, W, 0]],
  atlantis: [['b', -62, 30, -5, 90, 60, 28, P, 4], ['b', 72, 30, -5, 90, 60, 28, P, 4], ['b', -16, 40, -5, 22, 80, 32, P, 4], ['b', 28, 40, -5, 22, 80, 32, P, 4], ['b', 6, 62, -5, 24, 22, 26, P, 4]],
  ain_dubai: [...Array.from({ length: 24 }, (_, i): Row => { const a = i * Math.PI / 12; return ['b', Math.cos(a) * 110, 129 + Math.sin(a) * 110, 0, 12 + 20 * Math.abs(Math.sin(a)), 12 + 20 * Math.abs(Math.cos(a)), 8, W, 0]; }), ['b', 0, 129, 0, 12, 12, 30, W, 0], ['b', 0, 64, -26, 6, 128, 6, W, 0], ['b', 0, 64, 26, 6, 128, 6, W, 0]],
  emirates_office: [['c', 0, 155, 0, 48, 310, 46, S, 2], ['c', 0, 330, 26, 3, 50, 3, S, 0]], emirates_hotel: [['c', 0, 131, 0, 48, 262, 46, S, 2], ['c', 0, 285, 26, 3, 48, 3, S, 0]],
  cayan: [0, 1, 2, 3, 4, 5].map(i => ['c', 0, 25.5 + i * 51, 0, 38, 51, 34, 0xc9c5bb, 3] as Row), jumeirah_beach: [['b', -100, 28, -8, 86, 56, 15, W, 5], ['b', -15, 44, 0, 84, 88, 15, W, 5], ['b', 82, 50, 6, 110, 100, 15, W, 5]],
  dwtc: [['b', 0, 67.5, 0, 49.8, 135, 45.6, B, 13], ['c', 0, 142, 0, 42, 14, 40, B, 17], ['c', 0, 166, 0, 5, 36, 5, B, 17]],
  difc_gate: [['b', -23.6, 20, 0, 15.2, 40, 62.4, G, 18], ['b', 23.6, 20, 0, 15.2, 40, 62.4, G, 18], ['b', 0, 50, 0, 62.4, 20, 62.4, G, 17]],
  index_tower: [['b', 3.3, 163, 3.5, 76.8, 326, 25, 0x6c747a, 16], ['b', -47, 150, 3.5, 17, 300, 23, 0xcdbfa9, 17], ['b', 53.6, 150, 3.5, 17, 300, 23, 0xcdbfa9, 17]],
  address_downtown: [['b', -4, 10, -4, 168, 20, 84, 0xd8d4ca, 12], ['c', 44, 135, -2, 50, 270, 74, W, 5], ['c', 38, 288, -12, 3, 36, 3, W, 0]],
  address_sky_view: [['b', 5, 5, -2, 178, 10, 84, W, 7], ['c', -46, 132, -27, 52, 264, 34, W, 19], ['c', 46, 118, 17, 48, 236, 30, W, 19], ['b', 0, 208, -2, 80, 20, 24, W, 7]],
  dubai_opera: [['c', 6, 12, 1, 116, 24, 66, 0x4c4038, 15], ['c', 6, 28, 1, 132, 8, 77, 0xd9cdb4, 17], ['b', -16, 34, 0, 36, 12, 34, 0xd9cdb4, 12]],
  jw_marquis: [['b', 0, 18, 0, 140, 36, 42, S, 1], ...[-50.5, 46.5].flatMap((x): Row[] => [['c', x, 163, -2.5, 46, 254, 34, 0x5d6a74, 20], ['c', x, 307, -2.5, 28, 34, 20, 0x5d6a74, 20], ['c', x, 339, -2.5, 3, 32, 3, S, 0]])],
  rose_rayhaan: [['b', 0, 125, 0, 26.4, 250, 23.8, 0x8fb0c4, 14], ['c', 0, 278, 0, 22, 56, 20, W, 7], ['c', 0, 319, 0, 5, 28, 5, W, 0]],
  princess_tower: [['b', 0, 170, 0, 38, 340, 36, 0xc6c4c0, 21], ['c', 0, 360, 0, 35, 40, 35, 0xb9c1c4, 7], ['c', 0, 396, 0, 3, 36, 3, 0xc9a55c, 0]],
  deira_clocktower: [['c', 0, .5, 0, 29.6, 1, 22.8, 0xd8c9a6, 17], ['b', 0, 6, 0, 6, 11, 6, W, 17], ['b', 0, 13, 0, 3.4, 4, 3.4, W, 17], ['c', 0, 17.5, 0, 1.4, 5, 1.4, W, 17]],
};
function fallback(id: string, l?: LandmarkRow): THREE.BufferGeometry {
  const h = l?.height ?? 8, rows: Row[] = ROWS[id as LandmarkId] ?? [['b', 0, h / 2, 0, l?.size?.[0] ?? 20, h, l?.size?.[1] ?? 20, B, 12]];
  return mergeGeometries(rows.map(([k, x, y, z, sx, sy, sz, c, kind]) => {
    const g = (k === 'b' ? new THREE.BoxGeometry(sx, sy, sz) : new THREE.CylinderGeometry(.5, .5, 1, 10).scale(sx, sy, sz)).translate(x, y, z), p = g.attributes.position, n = g.attributes.normal, w = new Float32Array(p.count * 2);
    dress(g, c, .45, kind ? .3 : 0, 0).deleteAttribute('aGlow'); for (let i = 0; i < p.count; i++) { w[i * 2] = Math.abs(n.getX(i)) > .7 ? p.getZ(i) : p.getX(i); w[i * 2 + 1] = p.getY(i); }
    g.setAttribute('aWall', new THREE.BufferAttribute(w, 2)); g.setAttribute('aKind', new THREE.BufferAttribute(Float32Array.from({ length: p.count }, (_, i) => Math.abs(n.getY(i)) > .7 ? 0 : kind), 1)); return g;
  }))!;
}
function toLOD(id: string, geos: THREE.BufferGeometry[], mat = landmarkMaterial()): THREE.LOD {
  const l = new THREE.LOD(), s = geos[0]; l.name = id; s.computeBoundingBox(); const d = s.boundingBox!.getSize(new THREE.Vector3()), size = Math.max(d.x, d.y, d.z);
  geos.forEach((g, i) => { const m = new THREE.Mesh(g, mat); m.name = `${id}_${['near', 'mid', 'far'][i]}`; m.castShadow = m.receiveShadow = true; g.computeBoundingSphere(); l.addLevel(m, i ? size * LOD_STEPS[i - 1] : 0, .04); }); return l;
}
/** The small stand-in, one level, same attributes and material. */
export function fallbackLandmark(id: string, row?: LandmarkRow): THREE.LOD { return toLOD(id, [fallback(id, row)]); }

const files = new Map<string, Promise<THREE.BufferGeometry[]>>();
/** Every call returns a new LOD. Geometry and material are shared. */
export async function loadLandmark(id: string, row?: LandmarkRow): Promise<THREE.LOD> {
  if (!row && !(LANDMARK_IDS as readonly string[]).includes(id)) throw new Error(`unknown landmark "${id}"`);
  const model = row?.model ?? id; let f = files.get(model);
  if (!f) {
    f = loadGlb(`assets/models/landmarks_${model}.glb`).then(gltf => {
      gltf.scene.updateMatrixWorld(true); const got: Record<string, THREE.BufferGeometry> = {};
      gltf.scene.traverse(o => { const g = (o as THREE.Mesh).geometry; if (!g) return; for (const [a, b] of [['_orm', 'aORM'], ['_part', 'aKind'], ['uv', 'aWall']]) { const t = g.attributes[a]; if (t) { g.setAttribute(b, t); g.deleteAttribute(a); } } g.applyMatrix4(o.matrixWorld); got[o.name] = g; });
      return ['near', 'mid', 'far'].map(n => { const g = got[n]; if (!g) throw new Error(`landmarks_${model}.glb has no "${n}"`); return g; });
    }); files.set(model, f); f.catch(() => files.delete(model));
  }
  try { const g = await sightGroup(row?.group); return toLOD(id, row ? await openRoads(row.id, await f) : await f, landmarkMaterial(g.glsl ? row!.group : '', g)); } catch (e) { console.warn(`[landmarks] ${id} not used, simple shape instead:`, e); return fallbackLandmark(id, row); }
}
