/**
 * Old Dubai: Al Fahidi, Al Shindagha, Al Seef, the souks, the creek, the fort and three mosques. Models: pipeline/blender/sights_oldtown.py.
 * Facade kinds, wall coordinates in metres (vWall.x along the wall, vWall.y above the ground at that wall):
 * 40 gypsum and coral plaster, metalness 1 marks a room that glows at night. 41 rows of rough stone. 42 lattice screen. 43 carved door. 44 lit shop window.
 * 119 jeweller's window. 120 perfume and oud. 45 bolts of cloth. 46 Persian tiles. 47 carved star pattern on stone. 48 timber boards. 49 window with small panes.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { SightGroup } from '../landmarks';
import { dress } from '../props';
import { wakeOf } from '../../water';

const glsl = /* glsl */`
else if ( kind == 40 ) { // plaster: soft patches, streaks under the edge, lamps on the ground at night
  vec2 p = vWall.xy; float fw = max( fwidth( p.x ), fwidth( p.y ) ), near = 1.0 - smoothstep( 0.05, 0.30, fw ), n = 0.0, a = 0.5; vec2 q = p * 0.55 + floor( diffuseColor.r * 40.0 );
  for ( int i = 0; i < 4; i++ ) { vec2 c = floor( q ), f = fract( q ); f = f * f * ( 3.0 - 2.0 * f ); n += a * mix( mix( h21( c ), h21( c + vec2( 1, 0 ) ), f.x ), mix( h21( c + vec2( 0, 1 ) ), h21( c + 1.0 ), f.x ), f.y ); q = q * 2.7 + 5.3; a *= 0.5; }
  float glow = step( 0.5, fMetal ); fMetal = 0.0; diffuseColor.rgb *= mix( 1.0, 0.80 + 0.40 * n, mix( 0.45, 1.0, near ) ); fTilt = ( vec3( n, fract( n * 7.7 ), fract( n * 3.1 ) ) - 0.5 ) * 0.10 * near;
  float cone = pow( 0.5 + 0.5 * cos( p.x * 1.2566 ), 2.0 ); cone = mix( cone, 0.375, smoothstep( 0.8, 2.5, fwidth( p.x ) ) );
  fEmit = diffuseColor.rgb * vec3( 1.0, 0.66, 0.34 ) * ( 0.05 + ( 0.16 + 0.75 * cone ) * exp( -max( p.y, 0.0 ) * 0.42 ) ); fEmit = mix( fEmit, vec3( 1.0, 0.52, 0.17 ) * 0.8, glow );
} else if ( kind == 41 ) { // coral stones in rows with thick mortar
  vec2 g = vWall.xy / vec2( 0.62, 0.27 ); float row = floor( g.y ); g.x += h21( vec2( row, 7.0 ) ) * 5.0; vec2 w = max( fwidth( g ), vec2( 1e-4 ) ), id = vec2( floor( g.x ), row ); float far = smoothstep( 0.35, 1.1, max( w.x, w.y ) ), r = mix( h21( id ), 0.5, far );
  vec2 k = abs( fract( g ) - 0.5 ); float e = max( w.x, w.y ) * 0.7 + 0.06, stone = mix( 1.0 - smoothstep( 0.80 - e, 0.80 + e, length( k * vec2( 1.45, 1.75 ) ) + 0.20 * ( r - 0.5 ) ), 0.62, far ), big = h21( floor( vWall.xy / vec2( 5.0, 1.9 ) ) );
  vec2 pq = vWall.xy * 0.42; float pl = 0.0, pa = 0.5; for ( int i = 0; i < 4; i++ ) { vec2 c = floor( pq ), f = fract( pq ); f = f * f * ( 3.0 - 2.0 * f ); pl += pa * mix( mix( h21( c ), h21( c + vec2( 1, 0 ) ), f.x ), mix( h21( c + vec2( 0, 1 ) ), h21( c + 1.0 ), f.x ), f.y ); pq = pq * 2.6 + 3.1; pa *= 0.5; }
  float cov = smoothstep( 0.36, 0.60, pl ); diffuseColor.rgb *= mix( mix( 0.74, 0.90 + 0.26 * r, stone ), 0.92 + 0.30 * pl, cov ) * ( 0.95 + 0.08 * big ); stone *= 1.0 - 0.85 * cov; fTilt = ( vec3( r, fract( r * 9.1 ), fract( r * 5.7 ) ) - 0.5 ) * 0.30 * stone * ( 1.0 - far );
  float cone = mix( pow( 0.5 + 0.5 * cos( vWall.x * 0.9 ), 2.0 ), 0.375, smoothstep( 0.8, 2.5, fwidth( vWall.x ) ) ); fEmit = diffuseColor.rgb * vec3( 1.0, 0.64, 0.30 ) * ( 0.07 + ( 0.25 + 0.95 * cone ) * exp( -max( vWall.y, 0.0 ) * 0.24 ) );
} else if ( kind == 42 ) { // lattice: crossing bars, light shines through it
  vec2 q = mat2( 0.7071, -0.7071, 0.7071, 0.7071 ) * vWall.xy / 0.17, w = max( fwidth( q ), vec2( 1e-4 ) ); float bar = 1.0 - ( 1.0 - cover( q.x, 0.42, w.x ) ) * ( 1.0 - cover( q.y, 0.42, w.y ) );
  vec3 lath = diffuseColor.rgb; diffuseColor.rgb = mix( lath * 0.10, lath, bar ); fEmit = vec3( 1.0, 0.56, 0.20 ) * 0.62 * ( 1.0 - bar ) + lath * vec3( 1.0, 0.64, 0.34 ) * 0.10 * bar;
} else if ( kind == 43 ) { // carved door: two leaves, panels with a rosette, studs, a carved post in the middle
  vec2 p = vWall.xy, g = vec2( p.x / 0.52, p.y / 0.62 ), w = max( fwidth( g ), vec2( 1e-4 ) ), f = fract( g ) - 0.5; float far = smoothstep( 0.25, 0.8, max( w.x, w.y ) ), e = max( w.x, w.y ) + 0.02;
  float panel = 1.0 - smoothstep( 0.36 - e, 0.36 + e, max( abs( f.x ), abs( f.y ) ) ), l = length( f ), petal = 0.17 + 0.07 * cos( atan( f.y, f.x ) * 8.0 ), rose = 1.0 - smoothstep( -e, e, abs( l - petal ) - 0.035 ), stud = 1.0 - smoothstep( 0.05, 0.05 + e, length( abs( f ) - 0.43 ) );
  float d = 0.74 + 0.26 * ( 1.0 - panel ) + 0.45 * rose * panel; diffuseColor.rgb = mix( diffuseColor.rgb * d, vec3( 0.36, 0.26, 0.11 ), stud * 0.8 * ( 1.0 - far ) ) * mix( 1.0, 0.92, far ); fRough = mix( fRough, 0.35, stud ); fEmit = diffuseColor.rgb * vec3( 1.0, 0.66, 0.36 ) * 0.40;
} else if ( kind == 44 ) { // shop window: shelves of small bright goods in the colour of the face, lamps above
  vec2 p = vWall.xy; float shelf = fract( p.y / 0.55 ), fw = max( fwidth( p.x ), fwidth( p.y ) ), far = smoothstep( 0.03, 0.14, fw ); vec2 g = vec2( p.x / 0.16, p.y / 0.55 ), id = floor( g ); float r = mix( h21( id ), 0.55, far ), x = abs( fract( g.x ) - 0.5 );
  float item = mix( ( 1.0 - smoothstep( 0.10 + 0.22 * r, 0.16 + 0.24 * r, abs( x - 0.16 * shelf ) ) ) * step( 0.12, shelf ) * step( shelf, 0.34 + 0.52 * r ), 0.42, far ), glint = mix( step( 0.80, h21( floor( p / 0.028 ) ) ), 0.2, far ), edge = mix( step( shelf, 0.06 ), 0.06, far );
  vec3 goods = diffuseColor.rgb; diffuseColor.rgb = mix( vec3( 0.10, 0.075, 0.05 ), goods * ( 0.55 + 0.75 * r + 0.8 * glint ), item ) + edge * 0.25; fRough = 0.16; fMetal = 0.55 * item * fMetal;
  vec3 lightC = diffuseColor.rgb * vec3( 1.0, 0.90, 0.68 ); totalEmissiveRadiance += lightC * 0.55; fEmit = lightC * 1.0;
} else if ( kind == 45 ) { // bolts of cloth and scarves side by side
  vec2 p = vWall.xy; float x = p.x / 0.23, w = fwidth( x ), far = smoothstep( 0.35, 1.2, w ), i = floor( x ), r = h21( vec2( i, floor( p.y / 1.15 ) ) ), s = fract( x ) - 0.5; vec3 c = 0.5 + 0.5 * cos( 6.2832 * ( r * 1.7 + vec3( 0.02, 0.36, 0.62 ) ) ); c = mix( vec3( dot( c, vec3( 0.3, 0.55, 0.15 ) ) ) * vec3( 1.05, 0.92, 0.80 ), c, 0.52 ) * 0.82; c = mix( c, vec3( 0.86, 0.80, 0.70 ), step( 0.80, fract( r * 9.0 ) ) );
  float hem = mix( step( 0.86, fract( p.y / 0.38 + r ) ) * step( 0.5, fract( r * 5.0 ) ), 0.07, smoothstep( 0.05, 0.2, fwidth( p.y ) ) ); c = mix( c, vec3( 0.95, 0.72, 0.25 ), hem ); c = mix( c * c * ( 1.0 - 1.3 * s * s ), vec3( 0.36, 0.22, 0.18 ), far ); diffuseColor.rgb *= c * 1.25; fRough = 0.7;
  vec3 lightC = diffuseColor.rgb * vec3( 1.0, 0.82, 0.58 ); totalEmissiveRadiance += lightC * 0.12; fEmit = lightC * 0.95;
} else if ( kind == 46 ) { // Persian tiles: vines and rosettes on blue, bands with turquoise lattice
  vec2 p = vWall.xy; float fw = max( fwidth( p.x ), fwidth( p.y ) ), far = smoothstep( 0.05, 0.35, fw ); vec2 g = p / 1.1, f = fract( g ) - 0.5, id = floor( g ), g2 = fract( g + 0.5 ) - 0.5; float a = atan( f.y, f.x ), l = length( f ), e = fw / 1.1 + 0.012;
  float rose = 1.0 - smoothstep( -e, e, l - 0.17 - 0.045 * cos( a * 8.0 ) ), core = 1.0 - smoothstep( 0.07 - e, 0.07 + e, l ), vine = 1.0 - smoothstep( 0.0, 0.035 + e, abs( length( g2 ) - 0.30 - 0.05 * sin( atan( g2.y, g2.x ) * 6.0 ) ) ), bud = 1.0 - smoothstep( 0.055, 0.055 + e, length( abs( g2 ) - 0.21 ) );
  vec3 blue = diffuseColor.rgb, c = mix( blue, vec3( 0.70, 0.66, 0.52 ), vine * 0.8 ); c = mix( c, vec3( 0.03, 0.36, 0.36 ), bud ); c = mix( c, vec3( 0.72, 0.62, 0.38 ), rose ); c = mix( c, vec3( 0.50, 0.14, 0.05 ), core * step( 0.5, h21( id ) ) ); c = mix( c, vec3( 0.05, 0.10, 0.45 ), core * step( h21( id ), 0.5 ) );
  diffuseColor.rgb = mix( c, blue * 0.62 + vec3( 0.15, 0.145, 0.115 ), far ); fRough = 0.28; fMetal = 0.0; fEmit = diffuseColor.rgb * vec3( 1.0, 0.86, 0.66 ) * ( 0.16 + 0.42 * exp( -max( vWall.y, 0.0 ) * 0.12 ) );
} else if ( kind == 47 ) { // carved stars and diamonds, tone in tone
  vec2 g = vWall.xy / 1.05; float fw = max( fwidth( g.x ), fwidth( g.y ) ), far = smoothstep( 0.18, 0.8, fw ), e = fw + 0.03; vec2 f = abs( fract( g ) - 0.5 ), h = abs( fract( g + 0.5 ) - 0.5 ); float dia = abs( f.x + f.y - 0.5 ), star = abs( max( f.x + f.y * 0.55, f.y + f.x * 0.55 ) - 0.27 ), ring = abs( length( h ) - 0.17 );
  float line = 1.0 - smoothstep( 0.03, 0.03 + e, min( min( dia, star ), ring ) ); diffuseColor.rgb *= mix( 0.80 + 0.26 * line, 0.90, far ); fTilt = vec3( f.x - 0.25, f.y - 0.25, 0.0 ) * 0.5 * line * ( 1.0 - far ); fEmit = diffuseColor.rgb * vec3( 1.0, 0.70, 0.40 ) * ( 0.30 + 0.12 * line * ( 1.0 - far ) );
} else if ( kind == 48 ) { // boards and beams under warm lamps
  vec2 g = vec2( vWall.x / 0.19, vWall.y / 2.6 ), w = max( fwidth( g ), vec2( 1e-4 ) ); float far = smoothstep( 0.4, 1.2, w.x ), r = mix( h21( vec2( floor( g.x ), 3.0 ) ), 0.5, far ), gap = cover( g.x, 0.09, w.x );
  diffuseColor.rgb *= ( 0.74 + 0.52 * r ) * ( 1.0 - 0.6 * gap ); fEmit = diffuseColor.rgb * vec3( 1.0, 0.60, 0.28 ) * 0.55;
} else if ( kind == 49 ) { // small panes in a timber frame
  vec2 g = vWall.xy / vec2( 0.46, 0.56 ), w = max( fwidth( g ), vec2( 1e-4 ) ), id = floor( vWall.xy / vec2( 1.7, 2.6 ) ); float bar = 1.0 - ( 1.0 - cover( g.x + 0.07, 0.15, w.x ) ) * ( 1.0 - cover( g.y + 0.06, 0.13, w.y ) ), r = h21( id + 5.0 ); vec3 wood = diffuseColor.rgb;
  diffuseColor.rgb = mix( vec3( 0.035, 0.040, 0.042 ) * ( 0.7 + 0.6 * h21( floor( g ) ) ), wood, bar ); fRough = mix( 0.10, fRough, bar ); fEmit = vec3( 1.0, 0.60, 0.26 ) * ( 1.0 - bar ) * ( r > 0.38 ? 0.30 + 0.55 * r : 0.03 ) + wood * 0.05;
} else if ( kind == 122 || kind == 124 ) { // lawn, and flowers over green leaves
  vec2 p = kind == 122 ? vWall.xy : vWall.xy + vec2( vWall.z * 1.7, 0.0 ); float f = max( fwidth( p.x ), fwidth( p.y ) ), near = 1.0 - smoothstep( 0.02, 0.10, f ), n = h21( floor( p * 17.0 ) ), n2 = h21( floor( p * 3.3 + 7.0 ) );
  if ( kind == 122 ) diffuseColor.rgb *= ( 0.95 + 0.10 * sin( p.x * 0.9 + 2.0 * sin( p.y * 0.7 ) ) ) * mix( 0.98, 0.74 + 0.44 * n, near ) * ( 0.90 + 0.20 * n2 );
  else { vec2 c = p / 0.075, q = fract( c ) - 0.5; float bloom = step( 0.34, h21( floor( c ) ) ) * ( 1.0 - smoothstep( 0.30, 0.46, length( q ) ) ); diffuseColor.rgb = mix( vec3( 0.045, 0.085, 0.022 ), diffuseColor.rgb * ( 0.75 + 0.5 * h21( floor( c ) + 3.0 ) ), mix( 0.52, bloom, near ) ); } fRough = 0.95; fEmit = diffuseColor.rgb * 0.05;
} else if ( kind == 123 ) { // basin: ripples run out from the jets, pale tiles below, lamps at night
  vec2 p = vWall.xy; float far = smoothstep( 0.05, 0.3, max( fwidth( p.x ), fwidth( p.y ) ) ); vec2 g = vec2( 0.0 ); for ( int i = 0; i < 4; i++ ) { float a = float( i ) * 1.9 + 0.4, k = 3.1 + float( i ) * 1.7; vec2 d = vec2( cos( a ), sin( a ) ); g += d * cos( dot( p, d ) * k + uTimeL * ( 1.6 + 0.5 * float( i ) ) + 1.7 * sin( p.y * 0.8 + float( i ) ) ); }
  vec2 t = p / 0.32 + g * 0.05; float j = max( cover( t.x, 0.06, max( fwidth( t.x ), 1e-4 ) ), cover( t.y, 0.06, max( fwidth( t.y ), 1e-4 ) ) ) * ( 1.0 - far ); diffuseColor.rgb *= ( 0.92 + 0.10 * g.x * ( 1.0 - far ) ) * ( 1.0 + 0.22 * j ); fTilt = vec3( g, 0.0 ) * 0.045 * ( 1.0 - far ); fRough = 0.05; fMetal = 0.0; fEmit = vec3( 0.10, 0.42, 0.50 ) * 0.55;
} else if ( kind == 119 ) { // jeweller: rings in trays, bangles on bars, necklaces on busts, wide bibs above
  vec2 p = vWall.xy; float fw = max( fwidth( p.x ), fwidth( p.y ) ), far = smoothstep( 0.010, 0.060, fw ), e = fw * 0.9 + 0.0015, id = floor( p.x / 0.46 ), x = ( fract( p.x / 0.46 ) - 0.5 ) * 0.46, ax = abs( x ), g = 0.0, body = 0.0, bead = 0.72 + 0.28 * sin( x * 420.0 ), shop = h21( vec2( floor( p.x / 3.7 ), 5.0 ) ), r = h21( vec2( id, 3.0 ) );
  vec3 gold = diffuseColor.rgb, cloth = shop < 0.4 ? vec3( 0.16, 0.012, 0.022 ) : shop < 0.7 ? vec3( 0.02, 0.02, 0.028 ) : vec3( 0.50, 0.44, 0.35 ), bust = shop < 0.7 ? vec3( 0.55, 0.49, 0.40 ) : vec3( 0.045, 0.035, 0.035 );
  if ( p.y > 2.02 ) { for ( int k = 0; k < 6; k++ ) { float A = 0.10 + 0.085 * float( k ) + 0.05 * r, B = 0.215, d = abs( p.y - 2.86 + A * ( 1.0 - ax * ax / ( B * B ) ) + 0.02 ) / sqrt( 1.0 + pow( 2.0 * A * ax / ( B * B ), 2.0 ) ); g = max( g, ( 1.0 - smoothstep( 0.010, 0.010 + e, d ) ) * step( ax, B ) * ( k % 2 == 0 ? bead : 0.95 ) ); } g = max( g, 1.0 - smoothstep( 0.035, 0.035 + e, length( vec2( x, p.y - 2.27 + 0.05 * r ) ) ) ); }
  else if ( p.y > 1.32 ) { float y = p.y - 1.34, w = y < 0.30 ? 0.185 - 0.25 * y * y : mix( 0.162, 0.048, smoothstep( 0.30, 0.44, y ) ); body = ( 1.0 - smoothstep( w - e, w + e, ax ) ) * step( y, 0.60 );
    for ( int k = 0; k < 4; k++ ) { float A = 0.07 + 0.075 * float( k ) + 0.04 * r, B = 0.060 + 0.024 * float( k ), d = abs( y - 0.45 + A * ( 1.0 - ax * ax / ( B * B ) ) ) / sqrt( 1.0 + pow( 2.0 * A * ax / ( B * B ), 2.0 ) ); g = max( g, ( 1.0 - smoothstep( 0.007 + 0.002 * float( k ), 0.008 + 0.002 * float( k ) + e, d ) ) * step( ax, B ) * body * bead ); } g = max( g, 1.0 - smoothstep( 0.024, 0.024 + e, length( vec2( x, ( y - 0.115 + 0.04 * r ) * 0.7 ) ) ) ); }
  else if ( p.y > 0.86 ) { float row = floor( ( p.y - 0.86 ) / 0.23 ), y = fract( ( p.y - 0.86 ) / 0.23 ) * 0.23 - 0.115, c = x + 0.023, u = ( fract( p.x / 0.021 ) - 0.5 ) * 0.021, on = step( abs( x ), 0.20 ) * step( h21( vec2( id, row ) ), 0.92 ); g = ( 1.0 - smoothstep( 0.0062, 0.0062 + e, abs( u ) + 0.010 * smoothstep( 0.055, 0.092, abs( y ) ) ) ) * step( abs( y ), 0.092 ) * on * ( 0.65 + 0.45 * h21( vec2( floor( p.x / 0.021 ), row ) ) ); body = ( 1.0 - smoothstep( 0.017, 0.017 + e, abs( y ) ) ) * 0.6; }
  else { vec2 c = p / vec2( 0.052, 0.047 ), f = ( fract( c ) - 0.5 ) * vec2( 0.052, 0.047 ); g = 1.0 - smoothstep( 0.0035, 0.0035 + e, abs( length( f * vec2( 1.0, 1.25 ) ) - 0.0145 ) ); g = max( g, step( 0.72, h21( floor( c ) ) ) * ( 1.0 - smoothstep( 0.006, 0.006 + e, length( f - vec2( 0.0, 0.013 ) ) ) ) ); body = step( abs( x ), 0.21 ) * 0.75; }
  float shelf = max( max( 1.0 - smoothstep( 0.008, 0.008 + e, abs( p.y - 1.33 ) ), 1.0 - smoothstep( 0.008, 0.008 + e, abs( p.y - 2.03 ) ) ), 1.0 - smoothstep( 0.008, 0.008 + e, abs( p.y - 0.865 ) ) );
  g = mix( g, 0.40, far ); body = mix( body, 0.30, far ); float spot = 0.62 + 0.55 * exp( -abs( x ) * 5.0 ) * smoothstep( 0.3, 2.8, p.y ), glint = step( 0.93, h21( floor( p / 0.011 ) ) ) * ( 1.0 - far );
  diffuseColor.rgb = mix( mix( cloth, bust, body ), gold * ( 0.78 + 1.1 * glint ), g ) * spot + shelf * 0.16 * ( 1.0 - far ); fRough = mix( 0.7, 0.22, g ); fMetal = 0.55 * g;
  vec3 lightC = diffuseColor.rgb * vec3( 1.0, 0.92, 0.74 ); totalEmissiveRadiance += lightC * ( 0.30 + 0.25 * g ); fEmit = lightC * 1.0;
} else if ( kind == 120 ) { // perfume: glass flacons with stoppers on lit shelves, jars of oud chips and resin between them. The bottles stand 7 cm and the back 20 cm behind the pane, so both move against each other
  vec2 pane = vWall.xy, slant = clamp( gRay.xy / gRay.z, -2.5, 2.5 ), p = pane + slant * 0.07, pb = pane + slant * 0.20; float fw = max( fwidth( pane.x ), fwidth( pane.y ) ), far = smoothstep( 0.012, 0.07, fw ), e = fw * 0.9 + 0.0015, row = floor( p.y / 0.42 ), y = fract( p.y / 0.42 ) * 0.42 - 0.004; bool oud = mod( row + floor( p.x / 3.7 ), 3.0 ) < 0.5; float W = oud ? 0.26 : 0.15, id = floor( p.x / W ), x = ( fract( p.x / W ) - 0.5 ) * W, r = h21( vec2( id, row ) ), r2 = fract( r * 17.0 ), r3 = fract( r * 53.0 );
  bool ball = !oud && r3 > 0.72; float hh = oud ? 0.20 : 0.10 + 0.12 * r, ww = oud ? 0.095 : 0.032 + 0.024 * r2, round = r3 < 0.4 ? 0.03 : 0.008; vec2 q = abs( vec2( x, y - hh * 0.5 ) ) - vec2( ww, hh * 0.5 ) + round; float d = length( max( q, 0.0 ) ) + min( max( q.x, q.y ), 0.0 ) - round; if ( ball ) { d = length( vec2( x, y - 0.062 ) ) - 0.060; ww = 0.060; }
  float top = ball ? 0.122 : hh, neck = max( abs( x ) - 0.012, abs( y - top - 0.012 ) - 0.014 ), cap = oud ? max( abs( x ) - ww * 0.9, abs( y - hh - 0.018 ) - 0.018 ) : r2 < 0.5 ? length( vec2( x, y - top - 0.045 ) ) - 0.022 : max( abs( x ) - 0.019, abs( y - top - 0.046 ) - 0.022 );
  float stopper = 1.0 - smoothstep( 0.0, e, min( neck, cap ) ), glass = ( 1.0 - smoothstep( 0.0, e, d ) ) * ( 1.0 - stopper ), nx = clamp( x / ( ball ? sqrt( max( 0.0036 - ( y - 0.062 ) * ( y - 0.062 ), 1e-4 ) ) : ww ), -1.0, 1.0 ), bulge = sqrt( max( 0.0, 1.0 - nx * nx ) ), line = y - top * ( 0.55 + 0.35 * r2 ), fill = glass * step( line, 0.0 ) * smoothstep( 0.004, 0.012, y ), lean = slant.x * 0.30;
  vec3 hue = r < 0.40 ? vec3( 0.60, 0.29, 0.06 ) : r < 0.52 ? vec3( 0.42, 0.07, 0.10 ) : r < 0.62 ? vec3( 0.06, 0.20, 0.26 ) : r < 0.72 ? vec3( 0.26, 0.13, 0.28 ) : vec3( 0.66, 0.45, 0.20 ), chips = mix( vec3( 0.09, 0.045, 0.02 ), vec3( 0.34, 0.19, 0.08 ), h21( floor( vec2( p.x + p.y * 0.6, p.y ) / vec2( 0.022, 0.011 ) ) ) ); if ( r3 < 0.35 ) chips = chips * 1.6 + vec3( 0.12, 0.07, 0.0 );
  float yb = fract( pb.y / 0.42 ); vec3 wood = mix( vec3( 0.30, 0.22, 0.14 ), diffuseColor.rgb, 0.45 ), back = wood * ( 0.38 + 0.85 * smoothstep( 0.0, 1.0, yb ) ) * ( 1.0 - 0.30 * ( 1.0 - smoothstep( 0.0, 0.05, d ) ) );
  /* The board between two rows: its lip in the pane, then its top or its underside up to the back. */ float cut0 = floor( pane.y / 0.42 ), cut1 = floor( pb.y / 0.42 ), hit = cut0 == cut1 ? 9.0 : ( max( cut0, cut1 ) * 0.42 - pane.y ) / slant.y; vec3 board = ( slant.y < 0.0 ? vec3( 0.60, 0.53, 0.41 ) : vec3( 0.17, 0.13, 0.09 ) ) * ( 1.0 - 2.2 * min( hit, 0.2 ) ), c = hit < 1.0 ? board : back;
  vec3 liquid = hue * ( 0.42 + 0.75 * bulge ) * ( 0.75 + 0.6 * smoothstep( top, 0.0, y ) ) + hue * 0.55 * exp( -14.0 * ( nx - 0.45 + lean ) * ( nx - 0.45 + lean ) ), body = mix( c * 0.72 + 0.05, oud ? chips * ( 0.55 + 0.55 * bulge ) : liquid, fill * ( oud ? 1.0 : 0.88 ) );
  body += ( 1.0 - smoothstep( 0.0012, 0.0012 + e, abs( line ) ) ) * 0.16 * glass; body *= 1.0 - 0.45 * smoothstep( 0.80, 0.97, abs( nx ) ); body += 0.55 * smoothstep( 0.17, 0.05, abs( nx + 0.52 + lean ) ) * smoothstep( top, top - 0.02, y ) * smoothstep( 0.008, 0.03, y ) + 0.16 * smoothstep( 0.10, 0.03, abs( nx - 0.72 + lean ) ) + 0.10 * smoothstep( 0.010, 0.0, y );
  float cx = clamp( x / ( oud ? ww * 0.9 : 0.021 ), -1.0, 1.0 ); vec3 metal = vec3( 0.74, 0.52, 0.20 ) * ( 0.30 + 0.75 * sqrt( 1.0 - cx * cx ) + 0.9 * exp( -30.0 * ( cx + 0.4 + lean ) * ( cx + 0.4 + lean ) ) ); if ( hit > 0.07 ) { c = mix( c, body, glass ); c = mix( c, metal, stopper ); }
  float lip = 1.0 - smoothstep( 0.012, 0.012 + e, abs( fract( pane.y / 0.42 + 0.5 ) - 0.5 ) * 0.42 ); c = mix( c, vec3( 0.66, 0.58, 0.44 ), lip ); c = mix( c, vec3( 0.36, 0.23, 0.15 ), far ); diffuseColor.rgb = c; fRough = 0.12; fMetal = 0.4 * stopper * ( 1.0 - far ); vec3 lightC = c * vec3( 1.0, 0.91, 0.76 ); totalEmissiveRadiance += lightC * 0.42; fEmit = lightC * 0.95;
}`;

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

const extra: SightGroup['extra'] = (id, root) => id === 'deira_clocktower' ? clocktower(root) : ROUTES[id] ? ferries(id, root) : FLAGS[id] ? flags(id, root) : undefined;
export default { glsl, extra } satisfies SightGroup;
