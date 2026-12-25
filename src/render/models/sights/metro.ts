/** Stations of the metro, the tram and the monorail: facades 110 to 114. Models: pipeline/blender/transit_stations.py. */
import type { SightGroup } from '../landmarks';

const glsl = /* glsl */`
else if ( kind == 110 ) { // gold shell. x runs around the arch from the ridge, y along the track. Bands of dark glass cross both flanks
  vec2 q = vWall.xy; bool hall = q.y < 90.0; float a = abs( q.x ), fw = max( fwidth( q.x ), fwidth( q.y ) ), e = max( fw, 0.02 ), far = smoothstep( 0.5, 1.6, fw );
  float bay = abs( fract( ( q.y + 6.0 ) / 12.0 ) - 0.5 ) * 12.0, taper = 1.0 - smoothstep( 40.0, 50.0, abs( q.y ) ), low = 17.2, high = mix( 15.0, 9.2, taper );
  float band = hall ? smoothstep( -e, e, bay - 1.9 ) * smoothstep( -e, e, a - high ) * ( 1.0 - smoothstep( -e, e, a - low ) ) * step( 8.0, abs( q.y ) + 2.1 ) : 0.0;
  // panels: rows around the arch, each one set off against the next
  vec2 g = vec2( q.y / 3.0, a / 1.25 ); g.x += 0.5 * mod( floor( g.y ), 2.0 ); vec2 w = max( fwidth( g ), vec2( 1e-4 ) ); w.x = min( w.x, 0.6 ); float joint = max( cover( g.x, 0.02, w.x ), cover( g.y, 0.045, w.y ) ) * ( 1.0 - 0.5 * far ), r = mix( h21( floor( g ) + 5.0 ), 0.5, far );
  vec3 metal = diffuseColor.rgb * ( 0.80 + 0.36 * r ) * ( 1.0 - 0.55 * joint ); metal = mix( metal, metal * vec3( 1.12, 1.10, 1.02 ) + 0.03, smoothstep( 11.0, 19.0, a ) );
  vec2 pane = vec2( q.y / 1.5, a / 2.0 ), pw = max( fwidth( pane ), vec2( 1e-4 ) ), size = vec2( 6.0, 2.0 ); float bar = max( cover( pane.x, 0.05, pw.x ), cover( pane.y, 0.05, pw.y ) );
  vec3 day = glaze( vec2( mod( q.y, 6.0 ), 2.0 - mod( a, 2.0 ) ), size, vec2( floor( q.y / 6.0 ), floor( a / 2.0 ) ), floor( pane ), vec3( 0.20, 0.23, 0.25 ), 1.25, 1.0 - bar, far ); day = mix( day, vec3( 0.09, 0.09, 0.088 ), bar );
  diffuseColor.rgb = mix( metal, day, band ); fRough = mix( fRough + 0.10 * ( r - 0.5 ), mix( 0.07, 0.4, bar ), band ); fMetal *= 1.0 - band; fGlass *= band; fTilt = fTilt * band + ( gT * ( r - 0.5 ) + gU * ( fract( r * 7.0 ) - 0.5 ) ) * 0.035 * ( 1.0 - band ) * ( 1.0 - far );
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
