/**
 * Old Dubai: Al Fahidi, Al Shindagha, Al Seef, the souks, the creek, the fort and three mosques. Models: pipeline/blender/sights_oldtown.py.
 * Facade kinds, wall coordinates in metres (vWall.x along the wall, vWall.y above the ground at that wall):
 * 40, 128 plaster with dirt, rain marks and places where the coral stone shows, metalness 1 of 40 marks a room that glows at night. 41 coral stone. 42 screen. 43 carved door. 48 boards. 49 small panes. 127 any picture of heritage.ktx2: windows, doors, shutter, lantern, goods.
 * 46 Persian tiles. 47 carved star pattern on stone. 126 a jeweller's room behind a glass door. 129 grains.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { SightGroup } from '../landmarks';
import { dress } from '../props';
import { wakeOf } from '../../water';
import { maps } from '../../textures';
import { CELLS, heritage, needHeritage } from '../../heritage';

/** What the branches below share. A lamp lights what lies around it: row 0 of uLamps holds the places, the rest names the four nearest lamps of each square of 4 m. */
const head = /* glsl */`uniform mediump sampler2DArray uHer; uniform sampler2D uPlA, uPlN; uniform highp sampler2D uLamps; uniform vec4 uGrid;
const vec2 CELL[ ${CELLS.length} ] = vec2[ ${CELLS.length} ]( ${CELLS.map(c => `vec2( ${c[1].toFixed(2)}, ${c[2].toFixed(2)} )`).join(', ')} );
float noise2( vec2 p ) { vec2 c = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h21( c ), h21( c + vec2( 1, 0 ) ), f.x ), mix( h21( c + vec2( 0, 1 ) ), h21( c + 1.0 ), f.x ), f.y ); }
float fbm( vec2 p ) { return 0.53 * noise2( p ) + 0.27 * noise2( p * 2.7 + 5.3 ) + 0.13 * noise2( p * 7.1 + 11.9 ) + 0.07 * noise2( p * 19.0 + 3.1 ); }
vec3 lampAt( vec3 p, vec3 n ) { ivec2 c = ivec2( floor( ( p.xz - uGrid.xy ) / 4.0 ) ); if ( c.x < 0 || c.y < 0 || c.x >= int( uGrid.z ) || c.y >= int( uGrid.w ) ) return vec3( 0.0 );
  vec4 id = texelFetch( uLamps, ivec2( c.x, c.y + 1 ), 0 ); float e = 0.0; for ( int i = 0; i < 4; i ++ ) { if ( id[ i ] < 0.0 ) break; vec3 d = texelFetch( uLamps, ivec2( int( id[ i ] + 0.5 ), 0 ), 0 ).xyz - p; float r = max( length( d ), 0.05 ); e += ( 0.18 + 0.82 * max( dot( n, d ) / r, 0.0 ) ) * smoothstep( 9.0, 5.0, r ) / ( 0.6 + 0.42 * r * r ); }
  return vec3( 1.0, 0.70, 0.40 ) * e * 1.5; }
`;
/** Lanterns of one model, x, height, z, ground below, sorted into squares of 4 m. */
function lampGrid(L: number[] = []): { tex: THREE.DataTexture; grid: THREE.Vector4 } {
  const n = L.length / 4, R = 9, X = L.filter((_, i) => i % 4 === 0), Z = L.filter((_, i) => i % 4 === 2), x0 = n ? Math.min(...X) - R : 0, z0 = n ? Math.min(...Z) - R : 0, gw = n ? Math.ceil((Math.max(...X) + R - x0) / 4) : 0, gh = n ? Math.ceil((Math.max(...Z) + R - z0) / 4) : 0, w = Math.max(gw, n, 1), D = new Float32Array(w * (gh + 1) * 4).fill(-1);
  for (let i = 0; i < n; i++) D.set([L[i * 4], L[i * 4 + 1], L[i * 4 + 2], 1], i * 4);
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const a = x0 + i * 4 + 2, b = z0 + j * 4 + 2; Array.from({ length: n }, (_, k) => [Math.hypot(X[k] - a, Z[k] - b), k]).filter(q => q[0] < R + 2.9).sort((p, q) => p[0] - q[0]).slice(0, 4).forEach((q, k) => { D[((j + 1) * w + i) * 4 + k] = q[1]; }); }
  const tex = new THREE.DataTexture(D, w, gh + 1, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true; return { tex, grid: new THREE.Vector4(x0, z0, gw, gh) };
}
const uniforms: SightGroup['uniforms'] = lamps => { const { tex, grid } = lampGrid(lamps); return { uHer: heritage, uPlA: maps.t_plaster, uPlN: maps.n_plaster, uLamps: { value: tex }, uGrid: { value: grid } }; };

const glsl = /* glsl */`
else if ( kind == 128 || kind == 40 || kind == 41 ) { // plaster on coral stone. 128: vWall holds the height above the ground and the way down from the edge above. The roughness of 40 and 128 is the age from 0 to .5, metalness the number of the house
  bool wall = kind == 128, rock = kind == 41, flat_ = abs( vFace.y ) > 0.7; float H = wall ? vWall.x : flat_ ? 9.0 : vWall.y, drop = wall ? vWall.y : 9.0, age = rock ? 1.0 : vORM.y < 0.5 ? vORM.y * 2.0 : 0.25, seed = rock ? 0.3 : vORM.z; vec2 T = normalize( vec2( vFace.z, -vFace.x ) + 1e-5 ), p = ( flat_ ? vLoc.xz : rock ? vWall.xy : wall ? vec2( dot( vLoc.xz, T ), vLoc.y ) : abs( vFace.x ) > abs( vFace.z ) ? vLoc.zy : vLoc.xy ) + floor( seed * 97.0 );
  float px = length( vec2( length( dFdx( p ) ), length( dFdy( p ) ) ) ), near = 1.0 - smoothstep( 0.03, 0.35, px ), m = fbm( p * 0.21 ), m2 = fbm( p * 1.3 + 40.0 ), glow = kind == 40 ? step( 0.9, vORM.z ) : 0.0; vec3 tint = diffuseColor.rgb, sheet = texture( uPlA, vec2( p.x, -p.y ) * 0.25 ).rgb / vec3( .6083, .5485, .4537 ); vec4 n = texture( uPlN, vec2( p.x, -p.y ) * 0.25 ); vec2 tilt = ( n.xy * 2.0 - 1.0 ) * 1.25;
  vec3 col = tint * mix( vec3( 1.0 ), sheet, 0.9 ) * ( 0.84 + 0.32 * m ) * mix( vec3( 1.03, 1.0, 0.97 ), vec3( 0.98, 0.95, 0.86 ), m2 ); fRough = clamp( n.z * 1.02, 0.6, 1.0 ); fMetal = 0.0; float ao = mix( 1.0, n.w, 0.7 );
  float foot = exp( -max( H, 0.0 ) / ( 0.16 + 0.55 * m2 * m2 + 0.25 * age ) ) * ( 0.55 + 0.35 * age ); col = mix( col, col * vec3( 0.60, 0.52, 0.43 ), foot * smoothstep( 0.25, 0.6, m2 + 0.4 * exp( -max( H, 0.0 ) * 4.0 ) ) );
  if ( drop < 5.0 ) { float line = smoothstep( 0.42, 0.78, noise2( vec2( p.x * 6.3, 3.0 + p.y * 0.12 ) ) * 0.65 + noise2( vec2( p.x * 21.0, 9.0 + p.y * 0.3 ) ) * 0.35 ), len = 0.18 + 1.5 * pow( noise2( vec2( p.x * 1.7, 21.0 ) ), 2.0 ); float st = max( line * exp( -drop / len ), 0.55 * exp( -drop / 0.045 ) ) * ( 0.45 + 0.55 * age ); col *= 1.0 - st * vec3( 0.42, 0.47, 0.54 ) * mix( 0.35, 1.0, near ); }
  float e = fbm( p * 0.62 + 17.0 ) + 0.10 * ( sheet.g - 1.0 ) + 0.05 * ( m2 - 0.5 ) + 0.10 * foot + 0.05 * exp( -drop * 1.5 ), thr = 0.86 - 0.44 * age, gone = smoothstep( thr - 0.010, thr + 0.010, e ), rim = smoothstep( thr - 0.045, thr, e ) * ( 1.0 - gone );
  if ( gone > 0.0 ) { vec4 g = vec4( dFdx( p ), dFdy( p ) ) / 2.56; g.yw *= -1.0; vec2 u = vec2( p.x, -p.y ) / 2.56; if ( near > 0.5 ) u += vec2( -gRay.x, gRay.y ) / gRay.z / 2.56 * ( textureGrad( uHer, vec3( u, 0.0 ), g.xy, g.zw ).a - 0.56 ) * 0.5 * vec2( 1.0, 1.0 ); vec4 a = textureGrad( uHer, vec3( u, 0.0 ), g.xy, g.zw ), b = textureGrad( uHer, vec3( u, 1.0 ), g.xy, g.zw );
    col = mix( col, a.rgb * a.rgb * 2.0 * mix( tint, vec3( 0.50, 0.42, 0.32 ), rock ? 0.12 : 0.5 ) * ( 0.86 + 0.28 * m ), gone ); tilt = mix( tilt, ( b.xy * 2.0 - 1.0 ) * 1.1, gone ); fRough = mix( fRough, 0.95, gone ); ao = mix( ao, b.w, gone ); }
  col *= ( 1.0 - 0.22 * rim ) * ao; diffuseColor.rgb = col; tilt *= near; fTilt = gT * tilt.x + gU * tilt.y; vec3 N = normalize( vFace ), L = normalize( N + vec3( T.x * tilt.x, tilt.y, T.y * tilt.x ) );
  fEmit = col * ( lampAt( vLoc, L ) + vec3( 1.0, 0.68, 0.38 ) * ( rock ? 0.06 + ( 0.25 + 0.95 * mix( pow( 0.5 + 0.5 * cos( vWall.x * 0.9 ), 2.0 ), 0.375, smoothstep( 0.8, 2.5, fwidth( vWall.x ) ) ) ) * exp( -max( vWall.y, 0.0 ) * 0.24 ) : 0.045 + 0.10 * exp( -max( H, 0.0 ) * 0.4 ) ) ); fEmit = mix( fEmit, vec3( 1.0, 0.52, 0.17 ) * 0.8, glow );
} else if ( kind == 127 || kind == 42 || kind == 43 || kind == 48 || kind == 49 ) { // pictures with depth from heritage.ktx2. 127: roughness times 32 is the picture, metalness the light behind it, from .5 on the picture is turned over. 42 screens, 43 doors, 48 boards and 49 panes come in metres
  int id = kind == 127 ? int( vORM.y * 32.0 + 0.5 ) : kind == 42 ? ( vORM.z > 0.6 ? 3 : vORM.z > 0.2 ? 2 : 1 ) : kind == 43 ? 9 : kind == 48 ? 4 : 5; bool deep = id > 12, tile = id < 5, turn = kind == 127 && vORM.z > 0.49; float light = kind == 127 ? min( 1.0, ( turn ? vORM.z - 0.5 : vORM.z ) * 2.17 ) : kind == 42 ? 0.45 : kind == 49 ? 0.4 : 0.0, l = float( id ) * 2.0; vec2 S = CELL[ id ], uv = kind == 127 ? vWall.xy : vWall.xy / S;
  uv = vec2( turn ? -uv.x : uv.x, -uv.y ); vec4 g = vec4( dFdx( uv ), dFdy( uv ) ); float px = length( vec2( length( g.xy * S ), length( g.zw * S ) ) ); if ( ! tile ) { g *= min( 1.0, 0.06 / max( max( length( g.xy ), length( g.zw ) ), 1e-6 ) ); uv = fract( uv ); }
  vec2 mv = vec2( turn ? -1.0 : 1.0, -1.0 ) / S, sl = clamp( -gRay.xy / gRay.z, -3.5, 3.5 ) * mv; float top = deep ? 0.0 : 0.05, low = deep ? -0.47 : id < 3 ? -0.10 : -0.14, K = deep ? 1.0 : 0.5, h = 0.0, near = 1.0 - smoothstep( 0.010, 0.030, px );
#define HGT( Q ) ( ( textureGrad( uHer, vec3( tile ? ( Q ) : clamp( Q, 0.002, 0.998 ), l ), g.xy, g.zw ).a - 0.5 ) * K )
  if ( near > 0.0 && id != 4 ) { float a = top, b = top, N = deep ? 16.0 : 10.0; for ( float i = 1.0; i <= N; i ++ ) { b = mix( top, low, i / N ); if ( HGT( uv + sl * b ) >= b ) break; a = b; } for ( int i = 0; i < 5; i ++ ) { float c = 0.5 * ( a + b ); if ( HGT( uv + sl * c ) >= c ) b = c; else a = c; } h = b * near; uv += sl * h; }
  if ( ! tile ) uv = clamp( uv, 0.002, 0.998 ); vec4 a = textureGrad( uHer, vec3( uv, l ), g.xy, g.zw ), b = textureGrad( uHer, vec3( uv, l + 1.0 ), g.xy, g.zw ); vec3 c = a.rgb * a.rgb, tint = diffuseColor.rgb; float glass = deep ? 0.0 : 1.0 - smoothstep( 0.07, 0.13, b.z ), wood = deep ? 0.0 : smoothstep( 0.49, 0.51, b.z ) * ( 1.0 - smoothstep( 0.71, 0.73, b.z ) ), paint = deep ? 0.0 : smoothstep( 0.72, 0.76, b.z ), hole = id < 4 ? smoothstep( -0.03, -0.07, ( a.a - 0.5 ) * 0.5 ) : 0.0; vec2 tilt = b.xy * 2.0 - 1.0; if ( turn ) tilt.x = -tilt.x; tilt /= sqrt( clamp( 1.0 - dot( tilt, tilt ), 0.15, 1.0 ) );
  if ( deep ) { diffuseColor.rgb = c * 0.55; fRough = 0.14; fMetal = 0.0; vec3 lit = c * vec3( 1.0, 0.92, 0.78 ); totalEmissiveRadiance += lit * 0.42; fEmit = lit * 0.95; }
  else {
    c = mix( mix( c * mix( 0.55, 1.0, vORM.x ), c * tint * vec3( 9.8, 23.6, 56.8 ), wood ), c * tint * 2.0, paint ) * mix( 0.75 + 0.25 * b.w, 1.0, glass );
#if NUM_DIR_LIGHTS > 0
    if ( near > 0.0 && ! ( id == 4 ) ) { vec3 D = directionalLights[ 0 ].direction, su = vec3( dot( D, gT ), dot( D, gU ), dot( D, normalize( vNormal ) ) ); if ( su.z > 0.05 ) { vec2 sm = su.xy / max( su.z, 0.15 ) * mv; float d = 0.0; for ( float i = 1.0; i <= 5.0; i ++ ) { float t = mix( h, top, i / 5.0 ); d = max( d, ( HGT( uv + sm * ( t - h ) ) - t - 0.004 ) * ( 90.0 - i * 10.0 ) ); } c *= 1.0 - 0.5 * clamp( d, 0.0, 1.0 ) * near * ( 1.0 - uNightL ); } }
#endif
    diffuseColor.rgb = c; fRough = mix( b.z, 0.06, glass ); fMetal = ( 1.0 - glass ) * ( 1.0 - wood ) * ( 1.0 - paint ) * 0.45; fGlass = glass; fF0 = vec3( 0.07 ); tilt *= ( 1.0 - glass ) * ( 1.0 - smoothstep( 0.05, 0.4, px ) ); fTilt = gT * tilt.x + gU * tilt.y; vec3 N = normalize( vFace ), L = normalize( N + vec3( N.z * tilt.x, tilt.y, -N.x * tilt.x ) );
    fEmit = c * ( lampAt( vLoc, L ) + vec3( 1.0, 0.68, 0.38 ) * 0.055 ) * ( 1.0 - glass );
    if ( id == 12 ) fEmit = mix( fEmit, vec3( 1.0, 0.62, 0.26 ) * ( 2.2 + 3.4 * smoothstep( 0.30, 0.05, length( ( uv - 0.5 ) * vec2( 0.63, 1.0 ) ) ) ), glass );
    else fEmit += vec3( 1.0, 0.60, 0.26 ) * light * ( glass * ( 0.45 + 0.55 * uv.y ) * ( id == 7 ? 0.6 + 1.4 * c / max( max( c.r, max( c.g, c.b ) ), 0.02 ) : vec3( 1.0 ) ) + 0.9 * hole ); }
} else if ( kind == 129 ) { // spices, soil, sacking: grains
  vec2 p = abs( vFace.y ) > 0.6 ? vLoc.xz : vec2( dot( vLoc.xz, vec2( vFace.z, -vFace.x ) ), vLoc.y ); vec2 q = p / 0.014; float near = 1.0 - smoothstep( 0.3, 1.2, max( fwidth( q.x ), fwidth( q.y ) ) ), n = h21( floor( q ) ), n2 = noise2( p * 9.0 ); vec2 f = fract( q ) - 0.5; diffuseColor.rgb *= mix( 0.95, ( 0.62 + 0.70 * n ) * ( 1.12 - 1.1 * dot( f, f ) ), near ) * ( 0.82 + 0.36 * n2 ); fTilt = ( gT * f.x + gU * f.y ) * 0.8 * near; fRough = 0.95; fEmit = diffuseColor.rgb * ( lampAt( vLoc, normalize( vFace ) ) + 0.05 );
} else if ( kind == 46 ) { // Persian tiles: vines and rosettes on blue, bands with turquoise lattice
  vec2 p = vWall.xy; float fw = max( fwidth( p.x ), fwidth( p.y ) ), far = smoothstep( 0.05, 0.35, fw ); vec2 g = p / 1.1, f = fract( g ) - 0.5, id = floor( g ), g2 = fract( g + 0.5 ) - 0.5; float a = atan( f.y, f.x ), l = length( f ), e = fw / 1.1 + 0.012;
  float rose = 1.0 - smoothstep( -e, e, l - 0.17 - 0.045 * cos( a * 8.0 ) ), core = 1.0 - smoothstep( 0.07 - e, 0.07 + e, l ), vine = 1.0 - smoothstep( 0.0, 0.035 + e, abs( length( g2 ) - 0.30 - 0.05 * sin( atan( g2.y, g2.x ) * 6.0 ) ) ), bud = 1.0 - smoothstep( 0.055, 0.055 + e, length( abs( g2 ) - 0.21 ) );
  vec3 blue = diffuseColor.rgb, c = mix( blue, vec3( 0.70, 0.66, 0.52 ), vine * 0.8 ); c = mix( c, vec3( 0.03, 0.36, 0.36 ), bud ); c = mix( c, vec3( 0.72, 0.62, 0.38 ), rose ); c = mix( c, vec3( 0.50, 0.14, 0.05 ), core * step( 0.5, h21( id ) ) ); c = mix( c, vec3( 0.05, 0.10, 0.45 ), core * step( h21( id ), 0.5 ) );
  diffuseColor.rgb = mix( c, blue * 0.62 + vec3( 0.15, 0.145, 0.115 ), far ); fRough = 0.28; fMetal = 0.0; fEmit = diffuseColor.rgb * vec3( 1.0, 0.86, 0.66 ) * ( 0.16 + 0.42 * exp( -max( vWall.y, 0.0 ) * 0.12 ) );
} else if ( kind == 47 ) { // carved stars and diamonds, tone in tone
  vec2 g = vWall.xy / 1.05; float fw = max( fwidth( g.x ), fwidth( g.y ) ), far = smoothstep( 0.18, 0.8, fw ), e = fw + 0.03; vec2 f = abs( fract( g ) - 0.5 ), h = abs( fract( g + 0.5 ) - 0.5 ); float dia = abs( f.x + f.y - 0.5 ), star = abs( max( f.x + f.y * 0.55, f.y + f.x * 0.55 ) - 0.27 ), ring = abs( length( h ) - 0.17 );
  float line = 1.0 - smoothstep( 0.03, 0.03 + e, min( min( dia, star ), ring ) ); diffuseColor.rgb *= mix( 0.80 + 0.26 * line, 0.90, far ); fTilt = vec3( f.x - 0.25, f.y - 0.25, 0.0 ) * 0.5 * line * ( 1.0 - far ); fEmit = diffuseColor.rgb * vec3( 1.0, 0.70, 0.40 ) * ( 0.30 + 0.12 * line * ( 1.0 - far ) );
} else if ( kind == 126 ) { // a jeweller's room behind a closed glass door: panelled walls, lit cabinets, a glass counter. The line of sight meets floor, ceiling, counter or back wall
  vec2 pane = vWall.xy, s = clamp( gRay.xy / gRay.z, -4.0, 4.0 ); float B = 3.0, tf = s.y < -0.001 ? -pane.y / s.y : 99.0, tc = s.y > 0.001 ? ( 2.9 - pane.y ) / s.y : 99.0, t = min( B, min( tf, tc ) ); vec2 h = pane + s * t; vec3 c, hot = vec3( 0.0 ); float e = 0.004 + 1.5 * max( fwidth( h.x ), fwidth( h.y ) ), dim = 1.0 - 0.45 * t / B;
  if ( t == tf ) { vec2 g = vec2( h.x, t ) / 0.6, q = abs( fract( g ) - 0.5 ); c = vec3( 0.26, 0.19, 0.12 ) * ( 0.85 + 0.3 * h21( floor( g ) ) ) * ( 1.0 - 0.35 * smoothstep( 0.47, 0.49, max( q.x, q.y ) ) ); }
  else if ( t == tc ) { vec2 q = vec2( fract( h.x / 1.2 ) - 0.5, fract( t / 1.1 ) - 0.5 ); c = vec3( 0.15, 0.10, 0.06 ); hot = vec3( 1.6, 1.3, 0.85 ) * ( 1.0 - smoothstep( 0.05, 0.11, length( q ) ) ); }
  else { float x = fract( h.x / 0.9 ) - 0.5, y = ( h.y - 0.95 ) / 0.42, row = floor( y ), g = 0.0; c = vec3( 0.16, 0.085, 0.040 ) * ( 0.85 + 0.25 * step( 0.46, abs( x ) ) ); float in_ = ( 1.0 - smoothstep( 0.42, 0.42 + e, abs( x ) ) ) * step( 0.0, y ) * step( y, 3.0 ); if ( in_ > 0.0 ) { float u = fract( x * 6.0 ) - 0.5, v = fract( y ), drop = 0.72 - 0.42 * ( 1.0 - 4.0 * u * u ); g = max( smoothstep( 0.10 + e * 3.0, 0.05, abs( v - drop ) ), smoothstep( 0.12, 0.07, length( vec2( u, v - 0.24 ) ) ) ); c = mix( c, mix( vec3( 0.34, 0.19, 0.10 ) * ( 0.5 + 0.9 * v ), vec3( 0.95, 0.62, 0.16 ), g ) * mix( 1.0, 0.45, step( 0.94, v ) ), in_ ); hot = c * 0.7 * in_; } }
  { float d = 1.5, y = pane.y + s.y * d, x = pane.x + s.x * d; if ( d < t && y < 0.98 ) { float lit = step( 0.62, y ) * step( y, 0.94 ); vec2 q = vec2( fract( x / 0.11 ) - 0.5, ( y - 0.74 ) / 0.11 ); c = lit > 0.5 ? mix( vec3( 0.40, 0.30, 0.20 ), vec3( 0.95, 0.64, 0.18 ), smoothstep( 0.10, 0.05, abs( length( q ) - 0.3 ) ) ) : vec3( 0.12, 0.062, 0.030 ) * ( 0.8 + 0.3 * step( 0.05, fract( x / 0.8 ) ) ); hot = c * lit * 0.6; dim = 0.8; } }
  diffuseColor.rgb = c * 0.35; fRough = 0.06; fMetal = 0.0; vec3 lightC = c * dim * vec3( 1.0, 0.86, 0.66 ) + hot; totalEmissiveRadiance += lightC * 0.42; fEmit = lightC * 0.9;
} else if ( kind == 122 || kind == 124 ) { // lawn, and flowers over green leaves
  vec2 p = kind == 122 ? vWall.xy : vWall.xy + vec2( vWall.z * 1.7, 0.0 ); float f = max( fwidth( p.x ), fwidth( p.y ) ), near = 1.0 - smoothstep( 0.02, 0.10, f ), n = h21( floor( p * 17.0 ) ), n2 = h21( floor( p * 3.3 + 7.0 ) );
  if ( kind == 122 ) diffuseColor.rgb *= ( 0.95 + 0.10 * sin( p.x * 0.9 + 2.0 * sin( p.y * 0.7 ) ) ) * mix( 0.98, 0.74 + 0.44 * n, near ) * ( 0.90 + 0.20 * n2 );
  else { vec2 c = p / 0.075, q = fract( c ) - 0.5; float bloom = step( 0.34, h21( floor( c ) ) ) * ( 1.0 - smoothstep( 0.30, 0.46, length( q ) ) ); diffuseColor.rgb = mix( vec3( 0.045, 0.085, 0.022 ), diffuseColor.rgb * ( 0.75 + 0.5 * h21( floor( c ) + 3.0 ) ), mix( 0.52, bloom, near ) ); } fRough = 0.95; fEmit = diffuseColor.rgb * 0.05;
} else if ( kind == 123 ) { // basin: ripples run out from the jets, pale tiles below, lamps at night
  vec2 p = vWall.xy; float far = smoothstep( 0.05, 0.3, max( fwidth( p.x ), fwidth( p.y ) ) ); vec2 g = vec2( 0.0 ); for ( int i = 0; i < 4; i++ ) { float a = float( i ) * 1.9 + 0.4, k = 3.1 + float( i ) * 1.7; vec2 d = vec2( cos( a ), sin( a ) ); g += d * cos( dot( p, d ) * k + uTimeL * ( 1.6 + 0.5 * float( i ) ) + 1.7 * sin( p.y * 0.8 + float( i ) ) ); }
  vec2 t = p / 0.32 + g * 0.05; float j = max( cover( t.x, 0.06, max( fwidth( t.x ), 1e-4 ) ), cover( t.y, 0.06, max( fwidth( t.y ), 1e-4 ) ) ) * ( 1.0 - far ); diffuseColor.rgb *= ( 0.92 + 0.10 * g.x * ( 1.0 - far ) ) * ( 1.0 + 0.22 * j ); fTilt = vec3( g, 0.0 ) * 0.045 * ( 1.0 - far ); fRough = 0.05; fMetal = 0.0; fEmit = vec3( 0.10, 0.42, 0.50 ) * 0.55;
}
`;

// ---------------------------------------------------------------- moving abras and flags
/** Where the abras cross, map metres: the ferry lines of OpenStreetMap, with a berth beside the pontoon at both ends. Each line hangs on the station row that is named first. */
const ROUTES: Record<string, { row: [number, number, number]; line: [number, number][]; boats: number }> = {
  abra_station_deira: { row: [-202.5, 2452.5, -165.2], boats: 6, line: [[-222, 2424], [-227, 2404], [-281, 2368], [-387, 2322], [-448, 2297], [-516, 2274], [-600, 2250], [-632, 2242], [-660, 2235], [-676, 2222], [-682, 2203]] },
  abra_station_sabkha: { row: [318.6, 2465.9, 169], boats: 6, line: [[299, 2447], [294, 2428], [280, 2408], [232, 2387], [169, 2364], [89, 2335], [34, 2322], [-46, 2312], [-147, 2303], [-237, 2299], [-315, 2290], [-414, 2272], [-446, 2260], [-459, 2241]] },
};
const WATER = 0.6, SPEED = 3.1, WAIT = 26;
/** Flag poles on the fort: x, y in the map, height of the middle of the cloth above the row, width. The same poles stand in FLAGS of the Blender script. */
const FLAGS: Record<string, { row: [number, number, number]; at: [number, number, number, number][] }> = { al_fahidi_fort: { row: [-279, 2028, 17], at: [[-292.6, 2030.9, 17.4, 2.4], [-271.0, 2034.6, 10.7, 2.7], [-283.0, 2030.4, 10.7, 2.7]] } };

const local = ([x, y, r]: [number, number, number], p: readonly number[]): [number, number] => { const a = -r * Math.PI / 180, dx = p[0] - x, dy = p[1] - y; return [dx * Math.cos(a) - dy * Math.sin(a), -(dx * Math.sin(a) + dy * Math.cos(a))]; };
const bx = (sx: number, sy: number, sz: number, x: number, y: number, z: number, c: number, rough = .75, glow = 0) => dress(new THREE.BoxGeometry(sx, sy, sz).toNonIndexed().translate(x, y, z), c, rough, 0, glow);
/** Wooden ferry with its passengers, bow along x, waterline at y 0. */
function abra(seed: number): THREE.BufferGeometry {
  const P: number[] = [], g: THREE.BufferGeometry[] = [], n = 11, ring = (i: number) => { const t = -1 + 2 * i / (n - 1), w = 1.45 * (1 - Math.abs(t) ** 2.6 * .93), up = .75 + .75 * Math.abs(t) ** 2.4, x = t * 5.2; return [[x * .86, -.35, 0], [x * .95, .1, w * .8], [x, up, w], [x * .95, .1, -w * .8], [x, up, -w]]; };
  const quad = (a: number[], b: number[], c: number[], d: number[]) => P.push(...a, ...b, ...c, ...a, ...c, ...d), low = (a: number[]) => [a[0], a[1] - .12, a[2]], part = (c: number, r: number) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); q.computeVertexNormals(); g.push(dress(q, c, r, 0, 0)); P.length = 0; };
  for (let i = 0; i < n - 1; i++) { const A = ring(i), B = ring(i + 1); quad(A[0], B[0], B[1], A[1]); quad(A[1], B[1], B[2], A[2]); quad(B[0], A[0], A[3], B[3]); quad(B[3], A[3], A[4], B[4]); } part(0x4a3020, .7);
  for (let i = 0; i < n - 1; i++) { const A = ring(i), B = ring(i + 1); quad(low(A[2]), low(B[2]), low(B[4]), low(A[4])); } part(0x7b5433, .7);
  const E = 3.5; for (const s of [1, -1]) { const a = [-E, 2.55, 1.3 * s], b = [E, 2.55, 1.3 * s], c = [E, 2.9, 0], d = [-E, 2.9, 0]; if (s > 0) { quad(a, b, c, d); quad(d, c, b, a); } else { quad(d, c, b, a); quad(a, b, c, d); } } part([0xe8e4d8, 0xb8352a][seed % 2], .85);
  g.push(bx(5.6, .55, 1, 0, .9, 0, [0x8c2f22, 0x2f5f8a, 0x3a6d4c][seed % 3]), bx(.7, .7, .5, 3.6, 1, 0, 0x7b5433), bx(7, .2, .04, 0, 2.48, 1.3, 0xe8e4d8), bx(7, .2, .04, 0, 2.48, -1.3, 0xe8e4d8), bx(.26, .2, .26, 0, 2.5, 0, 0xffd9a0, .5, 1));
  for (const x of [-2.9, -1, 1, 2.9]) for (const z of [-1, 1]) g.push(bx(.07, 2, .07, x, 1.6, z, 0x6e4a30));
  g.push(bx(.05, 1.5, .05, -4.7, 2, 0, 0xdedbd2), bx(.62, .12, .03, -5.02, 2.66, 0, 0x1a7a3c), bx(.62, .12, .03, -5.02, 2.54, 0, 0xeeeeea), bx(.62, .12, .03, -5.02, 2.42, 0, 0x151515));
  const wear = [0xe9e6dd, 0x3f6d94, 0xa8432f, 0x4d5a3c, 0xc9a86a, 0x5a3f63, 0x26303a, 0xd8d3c6], skin = [0x9a6a48, 0x7a4e34, 0xb98662];
  for (let i = 0; i < 14; i++) { const s = i % 2 ? 1 : -1, x = -2.55 + (i >> 1) * .82 + (i * 37 + seed * 11) % 7 * .02; if ((i * 5 + seed * 3) % 7 === 0) continue; const c = wear[(i * 3 + seed * 5) % 8]; g.push(bx(.42, .58, .28, x, 1.46, s * .42, c), bx(.36, .16, .5, x, 1.2, s * .68, c), bx(.34, .42, .16, x, .92, s * .88, 0x2f3338)); g.push(dress(new THREE.IcosahedronGeometry(.13, 1).translate(x, 1.89, s * .44), skin[(i + seed) % 3], .8, 0, 0)); }
  g.push(bx(.3, .62, .44, 3.05, 1.5, 0, 0xe9e6dd), dress(new THREE.IcosahedronGeometry(.13, 1).translate(3.05, 1.95, 0), 0x7a4e34, .8, 0, 0)); return mergeGeometries(g)!;
}
/** Foam behind a boat: a wedge that fades out. */
function wake(): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(), P: number[] = [], C: number[] = [], L = 17; const v = (x: number, z: number, a: number) => { P.push(x, 0, z); C.push(1, 1, 1, a); };
  for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { const a = i / 8, b = (i + 1) / 8, w = (t: number) => .5 + 2.6 * t, in_ = (t: number) => .95 * t * t * 2, f = (t: number) => .55 * (1 - t) ** 1.5, X = (t: number) => 2.5 - L * t; const q = [[X(a), w(a) * s, f(a) * .2], [X(b), w(b) * s, 0], [X(b), in_(b) * s, f(b)], [X(a), in_(a) * s, f(a)]]; for (const i of s > 0 ? [0, 3, 2, 0, 2, 1] : [0, 1, 2, 0, 2, 3]) v(q[i][0], q[i][1], q[i][2]); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.computeVertexNormals(); return g;
}

/** Clock tower of Deira: hands that show the hour of the game, and water that arcs from the rim of the basin to the foot of the tower. The marks and basins stand in landmarks_city.py. */
function clocktower(root: THREE.Object3D) {
  const hand = (l: number, w: number, z: number) => new THREE.InstancedMesh(new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-w * .6, -.2), new THREE.Vector2(w * .6, -.2), new THREE.Vector2(w, l * .55), new THREE.Vector2(0, l), new THREE.Vector2(-w, l * .55)]), { depth: .02, bevelEnabled: false }).translate(0, 0, z), ink, 4), ink = new THREE.MeshStandardMaterial({ color: 0x15181c, roughness: .4 });
  const hands = [hand(.70, .08, .02), hand(1.0, .055, .05)], M = new THREE.Matrix4(), T = new THREE.Matrix4(); for (const h of hands) { h.frustumCulled = false; root.add(h); }
  const P: number[] = [], U: number[] = [], S = 14, K = 6; for (let i = 0; i < 12; i++) { const a = Math.PI * 2 * i / 12, A = [8.3 * Math.cos(a), .95, -7 * Math.sin(a)], B = [5.3 * Math.cos(a), .85, -4.9 * Math.sin(a)], top = 1.5;
    const at = (s: number, k: number) => { const t = s / S, r = .035 + .11 * t * t, o = Math.PI * 2 * k / K, x = -Math.sin(a), z = -Math.cos(a); return [A[0] + (B[0] - A[0]) * t + x * Math.cos(o) * r, A[1] + (B[1] - A[1]) * t + 4 * top * t * (1 - t) + Math.sin(o) * r, A[2] + (B[2] - A[2]) * t + z * Math.cos(o) * r, t, k / K + i]; };
    for (let s = 0; s < S; s++) for (let k = 0; k < K; k++) for (const [p, q] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const v = at(s + p, k + q); P.push(v[0], v[1], v[2]); U.push(v[3], v[4]); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.computeVertexNormals(); const uT = { value: 0 }, uN = { value: 0 }, m = new THREE.MeshStandardMaterial({ color: 0xeaf3f5, roughness: .25, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  m.defines!.USE_UV = ''; m.onBeforeCompile = s => { s.uniforms.uT = uT; s.uniforms.uN = uN; s.fragmentShader = 'uniform float uT, uN; float hj( vec2 p ) { return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); } float nj( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( hj( i ), hj( i + vec2( 1, 0 ) ), f.x ), mix( hj( i + vec2( 0, 1 ) ), hj( i + 1.0 ), f.x ), f.y ); }\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    { float t = vUv.x, b = nj( vec2( t * 9.0 - uT * 2.6, vUv.y * 6.0 ) ), d = nj( vec2( t * 34.0 - uT * 8.0, vUv.y * 14.0 ) ); diffuseColor.a = smoothstep( 0.0, 0.02, t ) * mix( 0.62, smoothstep( 0.35, 0.75, 0.55 * b + 0.45 * d ) * 0.75, smoothstep( 0.1, 0.8, t ) ); }`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3( 0.55, 0.80, 0.85 ) * uN * 0.5;'); };
  const jets = new THREE.Mesh(g, m); jets.renderOrder = 3; root.add(jets);
  return (t: number, night: number, hour: number) => { uT.value = t % 600; uN.value = night; hands.forEach((h, n) => { const a = -Math.PI * 2 * (n ? hour % 1 : hour % 12 / 12); for (let i = 0; i < 4; i++) { const f = i * Math.PI / 2; M.makeRotationY(f).setPosition(Math.sin(f) * 1.84, 12.7, Math.cos(f) * 1.84); h.setMatrixAt(i, M.multiply(T.makeRotationZ(a))); } h.instanceMatrix.needsUpdate = true; }); };
}
/** Colours from the vertices; what has aGlow shines at night and throws a little light on the rest. */
function boatMaterial(night: { value: number }): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .75 });
  m.onBeforeCompile = sh => { sh.uniforms.uN = night; sh.vertexShader = 'attribute float aGlow; varying vec2 vG;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vG = vec2( aGlow, position.y );'); sh.fragmentShader = 'uniform float uN; varying vec2 vG;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * uN * mix( vec3( 1.0, 0.72, 0.42 ) * 0.30 * smoothstep( 0.4, 1.4, vG.y ), vec3( 2.6 ), vG.x );'); };
  return m;
}

function ferries(id: string, root: THREE.Object3D): (t: number, night: number) => void {
  const R = ROUTES[id], pts = R.line.map(p => local(R.row, p)), curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal'), N = 240, len = curve.getLength(), at = new Float32Array((N + 1) * 3), p = new THREE.Vector3(), d = new THREE.Vector3();
  for (let i = 0; i <= N; i++) { curve.getPointAt(i / N, p); curve.getTangentAt(i / N, d); at.set([p.x, p.z, Math.atan2(-d.z, d.x)], i * 3); if (i) { const k = i * 3 + 2; while (at[k] - at[k - 3] > Math.PI) at[k] -= 2 * Math.PI; while (at[k] - at[k - 3] < -Math.PI) at[k] += 2 * Math.PI; } }
  const dark = { value: 0 }, mat = boatMaterial(dark), kinds = 2, boats = Array.from({ length: kinds }, (_, k) => new THREE.InstancedMesh(abra(k), mat, Math.ceil((R.boats - k) / kinds))), foam = new THREE.InstancedMesh(wake(), new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: .6 }), R.boats);
  for (const b of boats) { b.castShadow = true; b.receiveShadow = true; b.frustumCulled = false; root.add(b); } foam.frustumCulled = false; foam.renderOrder = 3; root.add(foam);
  const trip = len / SPEED, period = 2 * (trip + WAIT), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), S = new THREE.Vector3(1, 1, 1), ease = (u: number) => { const a = .06; return u < a ? u * u / (2 * a) / (1 - a) : u > 1 - a ? 1 - (1 - u) ** 2 / (2 * a) / (1 - a) : (u - a / 2) / (1 - a); };
  return (t, night) => { dark.value = night;
    for (let i = 0; i < R.boats; i++) {
      const k = (t + i * period / R.boats) % period, back = k >= period / 2, h = back ? k - period / 2 : k, go = h < trip, u = go ? ease(h / trip) : 1, s = back ? 1 - u : u, f = Math.min(N - 1e-3, Math.max(0, s * N)), j = Math.floor(f), w = f - j, a = j * 3, turn = go ? 0 : THREE.MathUtils.smoothstep(h - trip, WAIT * .35, WAIT), v = go ? Math.min(1, Math.min(h, trip - h) / 12) : 0;
      let yaw = at[a + 2] * (1 - w) + at[a + 5] * w; const lane = 4.5 * (back ? -1 : 1) * (1 - 2 * turn), base = yaw, nx = Math.sin(base), nz = Math.cos(base); if (back) yaw += Math.PI; yaw += turn * Math.PI;
      p.set(at[a] * (1 - w) + at[a + 3] * w + nx * lane, WATER + .04 + .05 * Math.sin(t * 1.1 + i * 2.1), at[a + 1] * (1 - w) + at[a + 4] * w + nz * lane); E.set(.025 * Math.sin(t * .9 + i), yaw, .012 * Math.sin(t * 1.3 + i * 3) + .02 * v); Q.setFromEuler(E); S.set(1, 1, 1); boats[i % kinds].setMatrixAt(Math.floor(i / kinds), M.compose(p, Q, S));
      p.y = WATER + .03; E.set(0, yaw, 0); { const own = wakeOf(id + i, root, p.x, p.z, yaw, v * SPEED) || !v ? 1e-4 : v; S.set(own, 1, own); } foam.setMatrixAt(i, M.compose(p, Q.setFromEuler(E), S));
    }
    for (const b of boats) b.instanceMatrix.needsUpdate = true; foam.instanceMatrix.needsUpdate = true;
  };
}

/** The flag of the Emirates, 1 to 2, waving in the shader. */
function flags(id: string, root: THREE.Object3D): (t: number, night: number) => void {
  const F = FLAGS[id], col = [0x00732f, 0xf4f4f0, 0x121212, 0xd01c24].map(h => new THREE.Color(h));
  const strips = [[0, .25, 0, 0, 3], [.25, 1, 1 / 12, .25, 0], [.25, 1, -1 / 12, 1 / 12, 1], [.25, 1, -.25, -1 / 12, 2]] as const, parts = strips.map(([x0, x1, y0, y1, k]) => { const [a, b] = k === 3 ? [-.25, .25] : [y0, y1], q = new THREE.PlaneGeometry(x1 - x0, b - a, k === 3 ? 3 : 10, 3).translate((x0 + x1) / 2, (a + b) / 2, 0), n = q.attributes.position.count, C = new Float32Array(n * 3); for (let i = 0; i < n; i++) C.set(col[k].toArray(), i * 3); q.setAttribute('color', new THREE.BufferAttribute(C, 3)); return q; });
  const time = { value: 0 }, dark = { value: 0 }, mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .8 });
  mat.onBeforeCompile = sh => { sh.uniforms.uT = time; sh.uniforms.uN = dark; sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position; float k = position.x, ph = k * 7.0 - uT * 5.2 + modelMatrix[3].x; transformed.z += k * 0.16 * sin( ph ); transformed.y -= k * k * 0.10 + k * 0.03 * sin( ph * 0.7 );').replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize( vec3( -0.9 * position.x * cos( position.x * 7.0 - uT * 5.2 + modelMatrix[3].x ), 0.0, 1.0 ) );'); sh.fragmentShader = 'uniform float uN;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * uN * 0.35;'); };
  const geo = mergeGeometries(parts)!; for (const [x, y, z, w] of F.at) { const m = new THREE.Mesh(geo, mat), [a, b] = local(F.row, [x, y]); m.position.set(a, z, b); m.scale.set(w, w, w); m.rotation.y = -F.row[2] * Math.PI / 180 - .5; m.castShadow = true; root.add(m); }
  return (t, night) => { time.value = t; dark.value = night; };
}

/** Light of the lanterns on the ground: brightens what is there and adds a little of its own. */
const poolNight = { value: 0 }, pool = new THREE.ShaderMaterial({ uniforms: { uN: poolNight }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor,
  vertexShader: 'varying vec2 vP; varying float vH; void main() { vP = position.xz * 7.5; vH = instanceMatrix[ 1 ][ 1 ]; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4( position, 1.0 ); }', fragmentShader: 'uniform float uN; varying vec2 vP; varying float vH; void main() { float r2 = dot( vP, vP ), d2 = r2 + vH * vH, e = vH / sqrt( d2 ) / ( 0.6 + 0.42 * d2 ) * smoothstep( 7.5, 4.5, sqrt( r2 ) ) * uN * 1.5; gl_FragColor = vec4( vec3( 1.0, 0.70, 0.40 ) * vec3( 0.30, 0.25, 0.19 ) * e, 1.0 + 2.5 * e ); }' });
function pools(root: THREE.Object3D): (night: number) => void {
  let L: number[] = []; root.traverse(o => { const g = (o as THREE.Mesh).geometry; if (g?.userData.lamps) L = g.userData.lamps as number[]; }); const n = L.length / 4; if (!n) return () => {};
  const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), pool, n), M = new THREE.Matrix4(); for (let i = 0; i < n; i++) { const [x, y, z, g] = L.slice(i * 4, i * 4 + 4); m.setMatrixAt(i, M.makeScale(7.5, Math.max(.5, y - g), 7.5).setPosition(x, g + .16, z)); } m.renderOrder = 2; m.visible = false; root.add(m); m.computeBoundingSphere();
  return night => { poolNight.value = night; m.visible = night > .02; };
}
const extra: SightGroup['extra'] = (id, root) => { const move = id === 'deira_clocktower' ? clocktower(root) : ROUTES[id] ? ferries(id, root) : FLAGS[id] ? flags(id, root) : undefined, light = pools(root); return (t, night, hour) => { move?.(t, night, hour); light(night); }; };
export default { glsl, head, own: true, uniforms, before: needHeritage, extra } satisfies SightGroup;
