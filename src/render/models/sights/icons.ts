/** The best known towers: facade kinds 100 to 110, light shows included. Models: pipeline/blender/sights_icons.py. Writing on the museum: pipeline/blender/sights_icons_script.py. */
import * as THREE from 'three';
import { unpacker } from '../../ktx';
import { Blocks } from '../../send';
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
} else if ( kind == 109 ) { // steel skin of the museum: letters cut half a metre deep, dark glass at the bottom, a line of light around each at night
  vec2 q = vec2( vWall.x, - vWall.y ) / vec2( 320.0, 128.0 ), qx = dFdx( q ), qy = dFdy( q ); vec3 V = normalize( vViewPosition ), N = normalize( vNormal ), E = - dFdx( vViewPosition ), F = - dFdy( vViewPosition );
  float ee = dot( E, E ), ff = dot( F, F ), ef = dot( E, F ), det = max( ee * ff - ef * ef, 1e-12 ), fw = sqrt( sqrt( ee * ff ) ), w = clamp( fw * 0.75, 0.035, 0.6 ), close = 1.0 - smoothstep( 0.18, 0.60, fw ), cosV = max( dot( V, N ), 0.28 );
  // Fall back to the procedural windows from landmarks.ts during download
  // and offline. Their signed distance has the opposite sign to the atlas.
  float bold = 0.045 + 0.025 * smoothstep( 0.25, 0.9, fw );
  float d = uInk > 0.5 ? textureGrad( uScript, q, qx, qy ).g * 1.2 - 0.6 : -strokes( vWall.xy );
  d += bold;
  float deep = d, slope = 1.0; vec3 g = vec3( 0.0 );
  if ( close > 0.0 ) { // look into the cut along the view ray; g points from the edge into the letter
    vec3 t = ( N * dot( V, N ) - V ) / cosV * 0.30; float a = dot( t, E ), b = dot( t, F ); vec2 o = ( a * ff - b * ef ) / det * qx + ( b * ee - a * ef ) / det * qy; if ( uInk > 0.5 ) deep = textureGrad( uScript, q + o, qx, qy ).g * 1.2 - 0.6 + bold;
    float gx = dFdx( d ), gy = dFdy( d ); g = E * ( ( gx * ff - gy * ef ) / det ) + F * ( ( gy * ee - gx * ef ) / det ); slope = mix( 1.0, clamp( length( g ), 0.3, 1.0 ), close ); g /= max( length( g ), 0.35 ); }
  float cut = clamp( 0.5 + 0.5 * d / w, 0.0, 1.0 ), pane = mix( cut, min( cut, clamp( 0.5 + 0.5 * deep / w, 0.0, 1.0 ) ), close ), side = cut - pane, led = clamp( 0.5 + 0.5 * d / ( w * slope ), 0.0, 1.0 ) - clamp( 0.5 + 0.5 * ( d / slope - 0.05 ) / w, 0.0, 1.0 ), lip = smoothstep( -0.20, -0.02, d ) * ( 1.0 - cut ) * close;
  vec2 j = q * vec2( 104.0, 44.0 ), jw = max( fwidth( j ), vec2( 1e-4 ) ); float joint = max( cover( j.x, 0.010, jw.x ), cover( j.y, 0.014, jw.y ) ), far = smoothstep( 0.4, 1.2, max( jw.x, jw.y ) ), r = mix( h21( floor( j ) ), 0.5, far ), steel = 1.0 - cut;
  vec3 skin = diffuseColor.rgb * mix( vec3( 0.34, 0.39, 0.46 ), vec3( 0.47, 0.48, 0.50 ), smoothstep( -0.7, 0.2, vFace.y ) ) * ( 0.97 + 0.06 * r ) * ( 1.0 - 0.30 * joint ), glow = vec3( 1.0, 0.97, 0.90 );
  fTilt = ( gT * ( h21( floor( j ) + 5.0 ) - 0.5 ) + gU * ( h21( floor( j ) + 9.0 ) - 0.5 ) ) * 0.016 * ( 1.0 - far ) * steel + g * ( 0.42 * lip + 1.6 * side );
  float mul = max( cover( j.x * 2.0, 0.045, jw.x * 2.0 ), cover( j.y * 2.0, 0.045, jw.y * 2.0 ) );
  diffuseColor.rgb = skin * steel + mix( vec3( 0.010, 0.017, 0.026 ), vec3( 0.075, 0.080, 0.085 ), mul * close ) * pane + skin * 0.35 * side; fRough = mix( 0.17, fRough + 0.04 * ( r - 0.5 ) + 0.10 * side, 1.0 - pane ); fMetal = mix( 0.0, fMetal, 1.0 - pane ); fGlass = pane; fF0 = vec3( 0.024, 0.030, 0.040 );
  fEmit = glow * ( led * mix( 0.7, 1.5, close ) + 0.10 * side ) + diffuseColor.rgb * vec3( 1.0, 0.93, 0.78 ) * steel * ( 0.10 + 0.06 * abs( N.y ) ) + glow * 0.012 * pane;
} else if ( kind == 110 ) { // entrance glass of the museum: thin black frames, a white hall that shines at night
  vec2 k = vWall.xz / vec2( 2.9, 4.4 ), kw = max( fwidth( k ), vec2( 1e-4 ) ); float bar = max( cover( k.x, 0.028, kw.x ), cover( k.y + 0.018, 0.018, kw.y ) ), far = smoothstep( 0.45, 1.3, max( kw.x, kw.y ) ), low = smoothstep( 4.6, 3.6, vWall.z ), r = mix( h21( floor( k ) ), 0.5, far );
  vec3 hall = mix( vec3( 0.34, 0.35, 0.35 ), vec3( 0.20, 0.20, 0.21 ), low ) * ( 0.8 + 0.4 * r ); diffuseColor.rgb = mix( hall * 0.62, vec3( 0.02 ), bar ); fRough = mix( 0.06, 0.4, bar ); fMetal = 0.0; fGlass = 1.0 - bar; fF0 = vec3( 0.10, 0.11, 0.12 );
  fEmit = mix( vec3( 1.0, 0.97, 0.90 ), vec3( 0.86, 0.80, 0.98 ), low * step( 0.6, r ) ) * ( 0.40 - 0.16 * low ) * ( 0.55 + 0.9 * r ) * ( 1.0 - bar );
}
`;

const ink = { value: 0 }, blank = new THREE.DataTexture(new Uint8Array(4), 1, 1), script: { value: THREE.Texture } = { value: blank }; blank.needsUpdate = true;
let attempts = 0, retryAt = 0, busy = false, frame = -1;
let load: Blocks | null = null, pending: THREE.Texture | null = null;

function failed(error: unknown) {
  pending?.dispose(); pending = null; load = null; busy = false;
  retryAt = performance.now() + (attempts === 1 ? 2000 : 8000);
  console.warn('[landmarks] museum writing:', error);
}

async function requestScript(r: THREE.WebGLRenderer) {
  busy = true; attempts++;
  try {
    const base = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './';
    const t = await unpacker(r).loadAsync(`${base}assets/textures/museum_script.ktx2`);
    pending = t;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.minFilter = THREE.LinearMipmapLinearFilter; t.colorSpace = THREE.NoColorSpace;
    load = Blocks.of(t, r);
    if (!load) {
      r.initTexture(t);
      script.value = t; ink.value = 1; pending = null; busy = false;
    }
  } catch (e) { failed(e); }
}

/** Only retry while drawing the group. Keep procedural windows until every mip is ready. */
function writing(r: THREE.WebGLRenderer) {
  if (ink.value) return;
  if (!busy && attempts < 3 && performance.now() >= retryAt) void requestScript(r);
  if (!load || frame === r.info.render.frame) return;
  frame = r.info.render.frame;
  try {
    load.send(1.2e6);
    if (load.done) {
      script.value = pending!; ink.value = 1;
      pending = null; load = null; busy = false;
    }
  } catch (e) { failed(e); }
}

const group: SightGroup = { glsl: glsl, head: 'uniform sampler2D uScript; uniform float uInk;', uniforms: () => ({ uScript: script, uInk: ink }), draw: writing };
export default group;
