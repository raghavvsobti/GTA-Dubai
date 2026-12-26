/** Stations of the metro, the tram and the monorail: facades 110 to 114. Models: pipeline/blender/transit_stations.py. */
import type { SightGroup } from '../landmarks';

const glsl = /* glsl */`
else if ( kind == 110 ) { // gold shell. x runs around the arch from the ridge, 74.4 m in all and folded back so that both flanks are alike, y along the track. Bands of dark glass cross both flanks
  vec2 q = vWall.xy; bool hall = q.y < 90.0; float a = min( abs( q.x ), 74.4 - q.x ), fw = max( fwidth( q.x ), fwidth( q.y ) ), e = max( fw, 0.02 ), far = smoothstep( 0.5, 1.6, fw );
  // Seven stations on seven pictures: the shell is whole in the middle. Towards both ends it only covers the roof, its edge runs down to the middle in a curve with a pale rib. Beside it stand grey slats with strips of dark glass. The belly is pale concrete
  float edge = mix( 60.0, 9.0, smoothstep( 4.0, 19.0, a ) ), out_ = abs( q.y ) - edge, ew = max( fwidth( out_ ), 0.02 ), band = hall ? smoothstep( -ew, ew, out_ ) : 0.0, rib = hall ? smoothstep( -ew, ew, out_ + 0.1 ) * ( 1.0 - smoothstep( -ew, ew, out_ - 0.95 ) ) : 0.0, belly = hall ? smoothstep( -e, e, a - 25.0 ) : 0.0;
  // panels: rows around the arch, each one set off against the next
  vec2 g = vec2( q.y / 3.0, a / 1.25 ); g.x += 0.5 * mod( floor( g.y ), 2.0 ); vec2 w = max( fwidth( g ), vec2( 1e-4 ) ); w.x = min( w.x, 0.6 ); float joint = max( cover( g.x, 0.02, w.x ), cover( g.y, 0.045, w.y ) ) * ( 1.0 - 0.5 * far ), r = mix( h21( floor( g ) + 5.0 ), 0.5, far );
  vec3 metal = diffuseColor.rgb * ( 0.80 + 0.36 * r ) * ( 1.0 - 0.55 * joint ); metal = mix( metal, metal * vec3( 1.12, 1.10, 1.02 ) + 0.03, smoothstep( 11.0, 19.0, a ) );
  vec2 pane = vec2( q.y / 2.4, a / 1.6 ), pw = max( fwidth( pane ), vec2( 1e-4 ) ), size = vec2( 6.0, 2.0 ); float bar = max( cover( pane.x, 0.05, pw.x ), cover( pane.y, 0.05, pw.y ) );
  vec3 day = glaze( vec2( mod( q.y, 6.0 ), 2.0 - mod( a, 2.0 ) ), size, vec2( floor( q.y / 6.0 ), floor( a / 2.0 ) ), floor( pane ), vec3( 0.20, 0.23, 0.25 ), 1.25, 1.0 - bar, far ); day = mix( day, vec3( 0.09, 0.09, 0.088 ), bar );
  float row = floor( a / 2.48 ), slat = ( 1.0 - smoothstep( 0.60, 0.60 + max( fwidth( a ) / 0.62, 0.03 ), abs( fract( a / 0.62 ) - 0.5 ) * 2.0 ) ), sw = smoothstep( 0.35, 1.1, fwidth( a ) / 0.62 ), wide = step( 0.22, h21( vec2( row, floor( ( q.y + a * 0.55 ) / 9.0 ) ) ) ); slat = mix( slat, 0.62, sw ) * wide; day = mix( day, vec3( 0.135, 0.150, 0.172 ) * ( 0.94 + 0.12 * r ) * ( 0.62 + 0.38 * smoothstep( 0.10, 0.62, fract( a / 0.62 ) ) ), slat ); bar = max( bar, slat );
  day = mix( day, vec3( 0.56, 0.545, 0.50 ), rib ); bar = max( bar, rib );
  diffuseColor.rgb = mix( mix( metal, day, max( band, rib ) ), vec3( 0.200, 0.222, 0.250 ) * ( 0.94 + 0.12 * r ) * ( 1.0 - 0.35 * joint ), belly ); band = max( max( band, rib ) * ( 1.0 - belly ), 0.0 ); fRough = mix( fRough + 0.10 * ( r - 0.5 ), mix( 0.07, 0.4, bar ), band ); fMetal *= ( 1.0 - band ) * ( 1.0 - belly ); fRough = mix( fRough, 0.8, belly ); fGlass *= band * ( 1.0 - bar ); fTilt = fTilt * band + ( gT * ( r - 0.5 ) + gU * ( fract( r * 7.0 ) - 0.5 ) ) * 0.035 * ( 1.0 - band ) * ( 1.0 - far );
  fEmit = fEmit * band + metal * vec3( 1.0, 0.72, 0.40 ) * ( 1.0 - band ) * ( 0.10 + 0.42 * smoothstep( 8.0, 19.0, a ) );
} else if ( kind == 111 ) { // lining of the hall: ribs of light panels and two lines of lamps. Lamps burn by day too
  vec2 q = vWall.xy, g = vec2( q.y / 2.0, q.x / 1.6 ), w = max( fwidth( g ), vec2( 1e-4 ) ); float a = abs( q.x ), joint = max( cover( g.x, 0.03, w.x ), cover( g.y, 0.03, w.y ) ), e = max( fwidth( q.x ), 0.03 ), lamp = 1.0 - smoothstep( 0.22 - e, 0.22 + e, abs( a - 4.6 ) );
  diffuseColor.rgb *= 0.62 * ( 1.0 - 0.3 * joint ); totalEmissiveRadiance += vec3( 1.0, 0.86, 0.66 ) * ( lamp * 0.9 + 0.05 ); fEmit = diffuseColor.rgb * vec3( 1.0, 0.80, 0.55 ) * 0.62 + vec3( 1.0, 0.86, 0.62 ) * lamp * 1.4;
} else if ( kind == 112 ) { // platform doors: glass between steel posts, sliding pairs, a lit line on top. The platform shows through as light
  vec2 q = vWall.xy, w = max( fwidth( q ), vec2( 1e-3 ) ); float x = mod( q.x, 5.6 ), post = max( cover( q.x / 1.4, 0.055, w.x / 1.4 ), cover( ( q.y + 0.04 ) / 2.7, 0.05, w.y / 2.7 ) ), far = smoothstep( 0.4, 1.4, w.x ), door = step( abs( x - 2.8 ), 1.4 );
  float line = 1.0 - smoothstep( 0.05, 0.05 + w.y, abs( q.y - 2.32 ) ), blue = step( 1.0, q.y ) * step( q.y, 1.12 ) * ( 1.0 - door );
  vec3 day = glaze( vec2( x, q.y ), vec2( 5.6, 2.7 ), vec2( floor( q.x / 5.6 ), 1.0 ), floor( q / 1.4 ), vec3( 0.11, 0.125, 0.13 ), 1.0, 1.0 - post, far ); diffuseColor.rgb = mix( mix( day + 0.05, vec3( 0.10, 0.26, 0.50 ), blue ), diffuseColor.rgb, post ); fRough = mix( 0.08, 0.35, post );
  fEmit = vec3( 1.0, 0.88, 0.68 ) * ( ( 1.0 - post ) * 0.55 + line * 1.5 ); totalEmissiveRadiance += vec3( 1.0, 0.90, 0.74 ) * line * 0.35;
} else if ( kind == 113 ) { // floor tiles
  vec2 g = vWall.xy / 0.6, w = max( fwidth( g ), vec2( 1e-4 ) ); float far = smoothstep( 0.4, 1.3, max( w.x, w.y ) ), r = mix( h21( floor( g ) ), 0.5, far ); diffuseColor.rgb *= ( 0.93 + 0.12 * r ) * ( 1.0 - 0.22 * max( cover( g.x, 0.025, w.x ), cover( g.y, 0.025, w.y ) ) );
  fEmit = diffuseColor.rgb * vec3( 1.0, 0.86, 0.64 ) * 0.55;
} else if ( kind == 114 ) { // clear glass, a lit hall behind it
  vec2 q = vWall.xz, g = q / vec2( 1.5, 2.1 ), w = max( fwidth( g ), vec2( 1e-4 ) ); float bar = max( cover( g.x, 0.045, w.x ), cover( g.y, 0.035, w.y ) ), far = smoothstep( 0.45, 1.3, max( w.x, w.y ) );
  vec3 day = glaze( vec2( mod( q.x, 6.0 ), mod( q.y, 4.2 ) ), vec2( 6.0, 4.2 ), floor( q / vec2( 6.0, 4.2 ) ), floor( g ), vec3( 0.13, 0.15, 0.16 ), 1.35, 1.0 - bar, far ); diffuseColor.rgb = mix( day, diffuseColor.rgb, bar ); fRough = mix( 0.07, fRough, bar ); fMetal *= bar; fEmit += vec3( 1.0, 0.76, 0.46 ) * 0.22 * ( 1.0 - bar );
} else if ( kind == 115 ) { // viaduct: precast segments of 3 m, x along the track, y around the girder. Dust and water marks
  vec2 q = vWall.xy; float w = max( fwidth( q.x ) / 3.0, 1e-4 ), far = smoothstep( 0.3, 1.2, w ), r = mix( h21( vec2( floor( q.x / 3.0 ), 9.0 ) ), 0.5, far ), n = h21( floor( q * vec2( 2.2, 0.6 ) ) ), k = 1.0 - smoothstep( 0.1, 0.5, fwidth( q.x ) );
  diffuseColor.rgb *= ( 0.95 + 0.08 * r ) * ( 1.0 - 0.32 * cover( q.x / 3.0, 0.010, w ) ) * ( 1.0 + 0.05 * ( n - 0.5 ) * k ); fEmit = diffuseColor.rgb * vec3( 1.0, 0.78, 0.52 ) * 0.035;
}
`;
export default { glsl } satisfies SightGroup;
