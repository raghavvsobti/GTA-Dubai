/** The best known towers: facade kinds 100 to 109, light shows included. Models: pipeline/blender/sights_icons.py. Script texture: pipeline/blender/sights_icons_script.py. */
import * as THREE from 'three';
import type { SightGroup } from '../landmarks';

const glsl = /* glsl */`
else if ( kind == 100 ) { // Burj Khalifa: glass between steel bands, light bars on the fins. A wall whose u starts beyond 500 has no show.
  vec2 g = vec2( vWall.x / 1.45, vWall.z / 3.3 ), w = max( fwidth( g ) * 1.1, vec2( 1e-4 ) ), id = floor( g ); float far = smoothstep( 0.45, 1.3, max( w.x, w.y ) ), band = cover( g.y, 0.27, w.y ), pipe = cover( g.y + 0.02, 0.07, w.y ) + cover( g.y - 0.21, 0.07, w.y ), mull = cover( g.x + 0.035, 0.07, w.x ), solid = 1.0 - ( 1.0 - band ) * ( 1.0 - mull );
  vec2 room = vec2( floor( g.x / 3.0 ), id.y ); float r = mix( h21( room ), 0.5, far ), lit = mix( step( 0.80, h21( room + 13.0 ) ) * ( 0.35 + 0.65 * r ), 0.10, far );
  vec3 day = glaze( vec2( vWall.x - room.x * 4.35, clamp( vWall.z - ( id.y + 0.27 ) * 3.3, 0.0, 2.41 ) ), vec2( 4.35, 2.41 ), room, id, vec3( 0.33, 0.40, 0.48 ), lit * 0.9, 1.0 - solid, far );
  diffuseColor.rgb = mix( day, mix( vec3( 0.30, 0.34, 0.37 ), diffuseColor.rgb, clamp( pipe + mull, 0.0, 1.0 ) ), solid ); fRough = mix( 0.07, fRough, solid ); fMetal = mix( 0.0, 0.7, solid );
  if ( vWall.x < 500.0 ) { // three scenes of 24 seconds: rising waves, columns that grow and fall, a slow curtain of colour
    float t = uTimeL, sc = floor( t / 24.0 ), f = fract( t / 24.0 ), z = vWall.z, c = floor( g.x + 0.5 ), n = mix( h21( vec2( c, 5.0 ) ), 0.5, smoothstep( 0.6, 2.0, w.x ) ), m = mod( sc, 3.0 ), on; vec3 col;
    if ( m < 0.5 ) { on = 0.12 + 0.88 * pow( 0.5 + 0.5 * sin( z * 0.022 - t * 1.1 + n * 0.8 ), 2.0 ); col = mix( vec3( 1.0, 0.34, 0.05 ), vec3( 1.0, 0.86, 0.62 ), 0.5 + 0.5 * sin( z * 0.011 - t * 0.5 ) ); }
    else if ( m < 1.5 ) { float top = 640.0 * ( 0.35 + 0.65 * abs( sin( t * 0.32 + n * 5.0 ) ) ); on = 1.0 - smoothstep( top - 60.0, top, z ); col = mix( vec3( 0.02, 0.55, 0.62 ), vec3( 0.55, 0.85, 1.0 ), z / 640.0 ); }
    else { on = 0.35 + 0.65 * smoothstep( -0.4, 0.6, sin( z * 0.016 + n * 2.2 + t * 0.4 ) ); col = mix( vec3( 0.62, 0.10, 0.75 ), vec3( 0.10, 0.28, 1.0 ), 0.5 + 0.5 * sin( z * 0.007 + t * 0.21 ) ); }
    fEmit += col * on * smoothstep( 0.0, 0.06, f ) * ( 1.0 - smoothstep( 0.94, 1.0, f ) ) * mix( cover( g.x + 0.12, 0.24, w.x ), 0.30, far ) * mix( 1.0 - 0.45 * band, 0.9, far ) * 1.7; }
} else if ( kind == 101 ) { // light lines on the wheel: u is the distance from the hub, v the number of the spoke
  float t = uTimeL, a = vWall.y, q = vWall.x; float on = smoothstep( 0.35, 0.55, abs( fract( q / 21.0 - t * 0.22 + 0.02 * sin( a * 0.52 + t * 0.7 ) ) - 0.5 ) * 2.0 ), h = 0.5 + 0.5 * sin( t * 0.13 );
  if ( q > 108.0 ) on = 0.55 + 0.45 * sin( a * 0.785 - t * 1.2 );
  fEmit = mix( mix( vec3( 0.06, 0.62, 1.0 ), vec3( 0.10, 0.25, 1.0 ), h ), vec3( 0.75, 0.30, 1.0 ), step( 108.0, q ) * 0.7 ) * on * 0.75; diffuseColor.rgb *= 1.0 - uNightL * 0.8;
} else if ( kind == 102 ) { // sail: twelve fields of coated fabric in two layers, a slow wash of colour at night. v counts the fields.
  vec2 g = vec2( vWall.x / 4.17, vWall.y ), w = max( fwidth( g ), vec2( 1e-4 ) ); float seam = cover( g.y + 0.012, 0.024, w.y ), thin = cover( g.x, 0.012, w.x ), k = fract( g.y );
  diffuseColor.rgb *= 1.0 - 0.34 * seam - 0.10 * thin - 0.05 * ( 1.0 - smoothstep( 0.0, 0.16, k ) ) * ( 1.0 - smoothstep( 0.3, 1.0, w.y ) );
  float t = uTimeL * 0.09, h = vWall.z / 200.0; vec3 a = 0.5 + 0.5 * cos( 6.283 * ( t + vec3( 0.02, 0.33, 0.60 ) ) ), b = 0.5 + 0.5 * cos( 6.283 * ( t + 0.22 + vec3( 0.02, 0.33, 0.60 ) ) ); fEmit = diffuseColor.rgb * mix( a, b, h ) * ( 0.62 - 0.30 * h ) * ( 1.0 - 0.4 * seam ) * ( 0.75 + 0.25 * sin( k * 3.14 ) );
} else if ( kind == 103 || kind == 104 ) { // hotel glass with white floor bands: the sail tower, two storeys a room, and the wave hotel
  bool sail = kind == 103; vec2 cell = sail ? vec2( 4.0, 7.1 ) : vec2( 4.05, 3.72 ); float sill = sail ? 0.30 : 0.20; vec2 g = vWall.xz / cell, w = max( fwidth( g ) * 1.1, vec2( 1e-4 ) ), id = floor( g ); float far = smoothstep( 0.45, 1.3, max( w.x, w.y ) );
  float band = cover( g.y, sill, w.y ), post = cover( g.x * 2.0, sail ? 0.035 : 0.05, w.x * 2.0 ), solid = 1.0 - ( 1.0 - band ) * ( 1.0 - post ), r = mix( h21( id ), 0.5, far ), lit = mix( step( 0.70, h21( id + 13.0 ) ) * ( 0.35 + 0.65 * r ), 0.20, far );
  vec3 day = glaze( vec2( vWall.x - id.x * cell.x, clamp( vWall.z - ( id.y + sill ) * cell.y, 0.0, cell.y * ( 1.0 - sill ) ) ), vec2( cell.x, cell.y * ( 1.0 - sill ) ), id, vec2( floor( g.x * 2.0 ), id.y ), sail ? vec3( 0.13, 0.21, 0.30 ) : vec3( 0.12, 0.27, 0.42 ), lit * 1.3, 1.0 - solid, far );
  diffuseColor.rgb = mix( day, diffuseColor.rgb * mix( 0.62, 1.0, max( band, far ) ), solid ); fRough = mix( 0.06, fRough, solid ); fMetal *= solid; if ( ! sail ) fEmit += vec3( 0.10, 0.32, 1.0 ) * band * 0.10;
} else if ( kind == 105 ) { // white render with small square windows
  vec2 g = vWall.xz / vec2( 4.05, 3.72 ), w = max( fwidth( g ), vec2( 1e-4 ) ), k = abs( fract( g ) - vec2( 0.5, 0.52 ) ) * vec2( 4.05, 3.72 ); float e = max( length( w ) * 1.6, 0.02 ), far = smoothstep( 0.45, 1.3, max( w.x, w.y ) ), hole = mix( 1.0 - smoothstep( -e, e, max( k.x - 0.95, k.y - 0.85 ) ), 0.21, far ), r = mix( h21( floor( g ) ), 0.5, far );
  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.045, 0.06, 0.075 ) * ( 0.6 + 0.8 * r ), hole ); fRough = mix( fRough, 0.12, hole ); fEmit = vec3( 1.0, 0.72, 0.42 ) * hole * mix( step( 0.6, r ), 0.35, far ) * 0.8 + diffuseColor.rgb * vec3( 0.75, 0.85, 1.0 ) * 0.05;
} else if ( kind == 106 ) { // Atlantis: pink wall, a recessed balcony per room with a round head on every fifth floor, a cornice below it
  vec2 g = vWall.xz / vec2( 4.6, 3.45 ), w = max( fwidth( g ), vec2( 1e-4 ) ), id = floor( g ), k = ( fract( g ) - vec2( 0.5, 0.0 ) ) * vec2( 4.6, 3.45 ); float e = max( length( w ) * 1.7, 0.03 ), far = smoothstep( 0.45, 1.3, max( w.x, w.y ) ), top = mod( id.y, 5.0 );
  float hole = max( abs( k.x ) - 1.28, max( 0.55 - k.y, k.y - 2.75 ) ); if ( top > 3.5 ) hole = max( max( abs( k.x ) - 1.28, 0.55 - k.y ), length( vec2( k.x, max( k.y - 1.75, 0.0 ) ) ) - 1.28 );
  float open = mix( 1.0 - smoothstep( -e, e, hole ), 0.33, far ), shade = mix( smoothstep( 0.0, 0.5, -hole ) * 0.55 + 0.45, 0.75, far ), rail = mix( step( k.y, 1.45 ), 0.35, far ), r = mix( h21( id + 3.0 ), 0.5, far );
  float trim = cover( g.y / 5.0 + 0.012, 0.030, w.y / 5.0 ), frame = ( 1.0 - smoothstep( 0.18 - e, 0.18 + e, abs( hole - 0.18 ) ) ) * ( 1.0 - far );
  vec3 wall = diffuseColor.rgb * ( 1.0 + 0.13 * frame + 0.12 * trim ), in_ = mix( vec3( 0.075, 0.072, 0.07 ) * ( 0.6 + 0.8 * r ), diffuseColor.rgb * 0.52, rail * 0.75 ) * shade; diffuseColor.rgb = mix( wall, in_, open ); fRough = mix( fRough, 0.4, open );
  float up = 0.30 + 0.70 * exp( - fract( vWall.z / 17.25 ) * 2.6 ); fEmit = mix( wall * vec3( 1.0, 0.60, 0.30 ) * 0.26 * up, vec3( 1.0, 0.68, 0.36 ) * mix( step( 0.62, r ), 0.35, far ) * 0.75 * ( 1.0 - 0.6 * rail ), open );
} else if ( kind == 107 ) { // gold sheets of the Frame: rings of many sizes, cut through to glass
  vec2 p = vWall.xy / 3.2; float fw = max( fwidth( p.x ), fwidth( p.y ) ), d = 9.0, disc = 0.0;
  for ( int i = 0; i < 9; i++ ) { vec2 c = floor( p ) + vec2( i % 3 - 1, i / 3 - 1 ), o = c + 0.5 + 0.34 * ( vec2( h21( c ), h21( c + 31.0 ) ) - 0.5 ); float R = 0.36 + 0.34 * h21( c + 7.0 ), l = length( p - o ); d = min( d, abs( l - R ) - 0.045 ); d = min( d, abs( l - R * 0.62 ) - 0.030 ); if ( h21( c + 19.0 ) > 0.55 ) d = min( d, l - R * 0.24 ); }
  float ring = mix( 1.0 - smoothstep( - fw * 0.7, fw * 0.7, d ), 0.55, smoothstep( 0.2, 0.7, fw ) ), panel = max( cover( vWall.x / 2.6, 0.012, fwidth( vWall.x ) / 2.6 ), cover( vWall.y / 5.2, 0.008, fwidth( vWall.y ) / 5.2 ) );
  diffuseColor.rgb = mix( diffuseColor.rgb * vec3( 0.80, 0.74, 0.64 ), diffuseColor.rgb * 1.08, ring ) * ( 1.0 - 0.3 * panel ); fRough = mix( 0.16, fRough, ring ); fMetal = mix( 0.75, fMetal, ring );
  float t = uTimeL * 0.05; vec3 c = mix( vec3( 1.0, 0.60, 0.18 ), 0.5 + 0.5 * cos( 6.283 * ( t + vWall.y / 420.0 + vec3( 0.0, 0.33, 0.67 ) ) ), smoothstep( 0.2, 0.8, 0.5 + 0.5 * sin( t * 2.4 ) ) * 0.12 ); fEmit = c * ( 0.04 + 0.20 * ( 1.0 - ring ) );
} else if ( kind == 108 ) { // white steel with a cool wash of light from below
  fEmit = diffuseColor.rgb * vec3( 0.80, 0.90, 1.0 ) * ( 0.06 + 0.15 * exp( - vWall.z / 110.0 ) );
} else if ( kind == 109 ) { // steel skin of the museum: lines of Arabic script cut as windows, robot made panels between them
  vec2 p = vWall.xy + vec2( 1.7 * sin( vWall.y * 0.11 ), 1.5 * sin( vWall.x * 0.062 + 0.6 ) + 0.5 * sin( vWall.x * 0.19 ) ), px = fwidth( vWall.xy ); float fw = max( px.x, px.y );
  float s = texture2D( uScript, p / vec2( 54.0, 27.0 ) ).r - 0.5, e = clamp( fw * 0.030, 0.012, 0.45 ), cut = min( 1.0, abs( vWall.x ) / 1.2 ), ink = ( mix( smoothstep( 0.5 - e, 0.5 + e, s + 0.5 ), 0.30, smoothstep( 3.0, 8.0, fw ) ) ) * cut, rim = ( smoothstep( 0.42 - e, 0.42 + e, s + 0.5 ) - ink ) * cut;
  vec2 g = vWall.xy / vec2( 2.9, 2.2 ), w = max( fwidth( g ), vec2( 1e-4 ) ), id = floor( g ); float joint = max( cover( g.x, 0.016, w.x ), cover( g.y, 0.022, w.y ) ), far = smoothstep( 0.4, 1.2, max( w.x, w.y ) ), r = mix( h21( id ), 0.5, far );
  fTilt = ( gT * ( h21( id + 5.0 ) - 0.5 ) + gU * ( h21( id + 9.0 ) - 0.5 ) ) * 0.035 * ( 1.0 - far ) * ( 1.0 - ink );
  diffuseColor.rgb *= ( 0.95 + 0.10 * r ) * ( 1.0 - 0.30 * joint * ( 1.0 - ink ) ) * ( 1.0 - 0.22 * rim ); fRough += 0.05 * ( r - 0.5 );
  float mul = max( cover( vWall.x / 1.45, 0.05, px.x / 1.45 ), cover( vWall.y / 1.45, 0.05, px.y / 1.45 ) ); diffuseColor.rgb = mix( diffuseColor.rgb, mix( vec3( 0.035, 0.045, 0.055 ), vec3( 0.14 ), mul ), ink ); fRough = mix( fRough, 0.06, ink ); fMetal = mix( fMetal, 0.0, ink ); fGlass = ink; fF0 = vec3( 0.08, 0.10, 0.12 ); fEmit = vec3( 1.0, 0.93, 0.80 ) * ink * ( 1.0 - 0.6 * mul ) * 0.65;
}
`;

let script: THREE.Texture | undefined;
/** The letters as a distance field: red above 0.5 is inside a letter. */
function scriptTexture(): THREE.Texture {
  if (script) return script; const base = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './';
  script = new THREE.TextureLoader().load(`${base}assets/textures/museum_script.png`); script.wrapS = script.wrapT = THREE.RepeatWrapping; script.anisotropy = 8; script.generateMipmaps = true; script.minFilter = THREE.LinearMipmapLinearFilter; return script;
}

const group: SightGroup = { glsl: glsl, head: 'uniform sampler2D uScript;', uniforms: () => ({ uScript: { value: scriptTexture() } }) };
export default group;
