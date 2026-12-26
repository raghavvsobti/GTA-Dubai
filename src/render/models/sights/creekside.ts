/** Places along the Creek and inland (25, 42, 44, 60, 61, 64, 67, 69, 70, 85, 86, 93, 97): facades 50 to 59 and 116 to 118, and what moves there. Models: pipeline/blender/sights_creekside.py. */
import * as THREE from 'three';
import type { SightGroup } from '../landmarks';

const glsl = /* glsl */`
else if ( kind == 50 ) { // white panels folded into triangles, washed with warm light from below
  vec2 g = vWall.xy / vec2( 2.6, 2.6 ), q = fract( g ), w = max( fwidth( g ), vec2( 1e-4 ) ); vec2 id = floor( g ); float fw = max( w.x, w.y ), far = smoothstep( 0.35, 1.1, fw ); if ( mod( id.x + id.y, 2.0 ) > 0.5 ) q.x = 1.0 - q.x;
  float up = step( q.x, q.y ), r = h21( id + up * 31.0 ), j = max( max( cover( g.x, 0.022, w.x ), cover( g.y, 0.022, w.y ) ), ( 1.0 - smoothstep( 0.012, 0.012 + fw, abs( q.x - q.y ) * 0.7 ) ) * 0.7 ) * ( 1.0 - 0.6 * far );
  fTilt = ( gT * ( up > 0.5 ? -0.13 : 0.13 ) + gU * ( r - 0.5 ) * 0.20 ) * ( 1.0 - far ); diffuseColor.rgb *= mix( 0.90 + 0.14 * r, 0.96, far ) * ( 1.0 - 0.30 * j );
  fEmit = diffuseColor.rgb * mix( vec3( 1.0, 0.78, 0.52 ), vec3( 0.95, 0.92, 0.88 ), smoothstep( 6.0, 32.0, vWall.z ) ) * mix( 0.16 + 0.12 * r, 0.22, far );
} else if ( kind == 51 ) { // fluted aluminium cassettes
  vec2 g = vec2( vWall.x / 0.24, vWall.z / 4.4 ), w = max( fwidth( g ), vec2( 1e-4 ) ); float far = smoothstep( 0.3, 1.0, w.x ), s = sin( 6.2832 * g.x ), j = max( cover( vWall.x / 1.2, 0.02, max( fwidth( vWall.x / 1.2 ), 1e-4 ) ), cover( g.y, 0.008, w.y ) );
  fTilt = gT * cos( 6.2832 * g.x ) * 0.30 * ( 1.0 - far ); diffuseColor.rgb *= mix( 0.90 + 0.10 * s, 0.90, far ) * ( 1.0 - 0.30 * j ); fRough += 0.10 * far; fEmit = diffuseColor.rgb * vec3( 1.0, 0.86, 0.68 ) * ( 0.04 + 0.16 * exp( -max( vWall.z - 4.0, 0.0 ) * 0.12 ) );
} else if ( kind == 52 ) { // sandstone courses with an invented relief in registers. The signs spell nothing.
  vec2 q = vWall.xz, w = max( fwidth( q ), vec2( 1e-4 ) ); float row = floor( q.y / 0.8 ), f0 = max( w.x, w.y ), far = smoothstep( 0.4, 1.6, f0 ), sh = 0.5 * mod( row, 2.0 ), tone = mix( h21( vec2( floor( q.x / 1.5 + sh ), row ) ), 0.5, far );
  float joint = max( cover( q.y / 0.8, 0.03, w.y / 0.8 ), cover( q.x / 1.5 + sh, 0.018, w.x / 1.5 ) ) * ( 1.0 - 0.6 * far ); vec3 base = diffuseColor.rgb * ( 0.92 + 0.15 * tone ) * ( 1.0 - 0.26 * joint );
  vec2 c = vec2( 1.25, 1.6 ), g = q / c, id = floor( g ), p = ( fract( g ) - 0.5 ) * c; float r = h21( id + 5.0 ), r2 = h21( id + 29.0 ), field = step( 0.38, h21( floor( vec2( q.x / 6.25, q.y / 6.4 ) ) + 2.0 ) ), d = 9.0;
  if ( r < 0.22 ) d = abs( length( p * vec2( 1.0, 0.62 ) ) - 0.30 ); else if ( r < 0.42 ) d = min( seg( p, vec2( -0.35, -0.3 ), vec2( 0.05, 0.42 ) ), seg( p, vec2( 0.05, 0.42 ), vec2( 0.36, -0.3 ) ) ); else if ( r < 0.60 ) d = min( abs( p.y + 0.12 * sin( p.x * 16.0 ) ), abs( p.y - 0.3 + 0.12 * sin( p.x * 16.0 ) ) ); else if ( r < 0.8 ) d = min( seg( p, vec2( 0.0, -0.5 ), vec2( 0.0, 0.2 ) ), abs( length( p - vec2( 0.0, 0.38 ) ) - 0.17 ) ); else d = min( seg( p, vec2( -0.38, -0.42 ), vec2( 0.38, -0.42 ) ), length( p - vec2( 0.0, 0.1 ) ) - 0.2 );
  float cut = mix( ( 1.0 - smoothstep( 0.035, 0.035 + f0 * 1.4 + 0.02, d ) ), 0.12, smoothstep( 0.06, 0.35, f0 ) ) * field * step( 1.4, q.y ); diffuseColor.rgb = base * ( 1.0 - 0.34 * cut );
  fEmit = base * vec3( 1.0, 0.70, 0.38 ) * ( 0.05 + 0.42 * exp( -max( vWall.z, 0.0 ) * 0.13 ) ) * ( 1.0 - 0.45 * cut );
} else if ( kind == 53 ) { // shop fronts: tall panes between slim posts, a lit band above
  vec2 f = vec2( 1.9, 4.6 ), g = vec2( vWall.x / f.x, vWall.z / f.y ), w = max( fwidth( g ) * 1.1, vec2( 1e-4 ) ), id = floor( g ), room = floor( id / vec2( 4.0, 1.0 ) ); float solid = 1.0 - ( 1.0 - cover( g.x, 0.05, w.x ) ) * ( 1.0 - cover( g.y, 0.16, w.y ) ), far = smoothstep( 0.45, 1.3, max( w.x, w.y ) ), r = mix( h21( room + 9.0 ), 0.5, far );
  vec2 size = vec2( f.x * 4.0, f.y * 0.84 ), p = vec2( vWall.x - room.x * size.x, clamp( vWall.z - ( id.y + 0.16 ) * f.y, 0.0, size.y ) ); vec3 day = glaze( p, size, room, id, vec3( 0.15, 0.17, 0.18 ), 1.6 + r, 1.0 - solid, far ); float band = smoothstep( 0.80, 0.82, fract( g.y ) ) * ( 1.0 - far ) * ( 1.0 - solid );
  vec3 hue = mix( vec3( 0.85, 0.82, 0.74 ), 0.5 + 0.5 * cos( 6.2832 * ( r + vec3( 0.0, 0.33, 0.67 ) ) ), 0.45 ); diffuseColor.rgb = mix( mix( day, diffuseColor.rgb, solid ), hue * 0.5, band ); fEmit += hue * band * 1.1; fRough = mix( 0.08, fRough, solid );
} else if ( kind == 54 ) { // hotel glass between white sills. In the evening a moving picture lies over it.
  vec2 g = vec2( vWall.x / 1.6, vWall.z / 3.6 ), w = max( fwidth( g ) * 1.1, vec2( 1e-4 ) ), id = floor( g ), room = floor( id / vec2( 3.0, 1.0 ) ); float solid = 1.0 - ( 1.0 - cover( g.x, 0.06, w.x ) ) * ( 1.0 - cover( g.y, 0.34, w.y ) ), far = smoothstep( 0.45, 1.3, max( w.x, w.y ) );
  vec2 size = vec2( 4.8, 3.6 * 0.66 ), p = vec2( vWall.x - room.x * 4.8, clamp( vWall.z - ( id.y + 0.34 ) * 3.6, 0.0, size.y ) ); vec3 day = glaze( p, size, room, id, vec3( 0.16, 0.24, 0.31 ), 0.5 * step( 0.6, h21( room + 13.0 ) ), 1.0 - solid, far ); diffuseColor.rgb = mix( day, diffuseColor.rgb, solid ); fRough = mix( 0.07, fRough, solid );
  vec2 s = vec2( vWall.x, vWall.z ) * 0.045; float t = uTimeL * 0.22, a = sin( s.x * 2.0 + t * 2.1 + 1.7 * sin( s.y * 1.6 - t ) ), b = sin( length( s - vec2( sin( t ), 2.4 + cos( t * 0.7 ) ) ) * 4.0 - t * 5.0 ); vec3 hue = 0.5 + 0.5 * cos( 6.2832 * ( 0.10 * a + 0.13 * b + t * 0.09 + vec3( 0.0, 0.30, 0.62 ) ) );
  fEmit += hue * hue * ( 0.20 + 0.50 * smoothstep( -0.2, 0.9, a * b ) ) * mix( 0.55, 1.0, solid );
} else if ( kind == 55 ) { // overlapping scales
  vec2 p = vWall.xy / vec2( 0.9, 0.7 ); float fw = max( fwidth( p.x ), fwidth( p.y ) ), far = smoothstep( 0.3, 1.0, fw ), row = floor( p.y ), best = 0.0, r = 0.5; for ( float i = 0.0; i < 2.0; i += 1.0 ) { float y = row - i; vec2 c = vec2( floor( p.x + 0.5 * mod( y, 2.0 ) ) + 0.5 - 0.5 * mod( y, 2.0 ), y ), q = ( p - c ) * vec2( 1.0, 0.62 ); float l = length( q ); if ( l < 0.62 ) { best = l / 0.62; r = h21( c ); } if ( l < 0.62 ) break; }
  diffuseColor.rgb *= mix( ( 0.72 + 0.44 * r ) * ( 1.12 - 0.5 * smoothstep( 0.72, 1.0, best ) ), 0.86, far ); fTilt = gU * ( 0.5 - best ) * 0.20 * ( 1.0 - far ); fEmit = diffuseColor.rgb * vec3( 1.0, 0.74, 0.44 ) * ( 0.10 + 0.22 * exp( -max( vWall.z, 0.0 ) * 0.2 ) );
} else if ( kind == 56 ) { // shell: ribs, growth lines, a faint pearl sheen, cool light at night
  vec2 g = vec2( vWall.x / 2.0, vWall.y / 1.5 ), w = max( fwidth( g ), vec2( 1e-4 ) ); float far = smoothstep( 0.3, 1.1, max( w.x, w.y ) ), s = sin( 6.2832 * g.x ), y = g.y + 0.35 * abs( fract( g.x ) - 0.5 ) + 0.2 * sin( g.x * 0.7 ), line = cover( y, 0.10, max( fwidth( y ), 1e-4 ) ), r = mix( h21( vec2( 3.0, floor( y ) ) ), 0.5, far );
  fTilt = gT * cos( 6.2832 * g.x ) * 0.22 * ( 1.0 - far ); vec3 pearl = 0.94 + 0.08 * cos( 6.2832 * ( 1.6 * abs( dot( normalize( vNormal ), normalize( vViewPosition ) ) ) + vec3( 0.0, 0.33, 0.67 ) ) ); diffuseColor.rgb *= pearl * ( 0.86 + 0.16 * r + 0.06 * s * ( 1.0 - far ) ) * ( 1.0 - 0.22 * line ); fEmit = diffuseColor.rgb * vec3( 0.42, 0.72, 1.0 ) * ( 0.10 + 0.12 * r );
} else if ( kind == 57 ) { // water in basins
  vec2 p = vWall.xy + vec2( 0.25, 0.17 ) * uTimeL; float f = max( fwidth( p.x ), fwidth( p.y ) ), k = 1.0 - smoothstep( 0.4, 1.6, f ), a = sin( p.x * 1.6 + 1.2 * sin( p.y * 1.0 + uTimeL * 0.6 ) ), b = sin( p.y * 2.0 + 1.4 * sin( p.x * 0.8 - uTimeL * 0.5 ) );
  diffuseColor.rgb *= 0.92 + 0.12 * a * b * k; fTilt = ( gT * a + gU * b ) * 0.030 * k; fRough = 0.06; fEmit = diffuseColor.rgb * vec3( 0.5, 0.85, 1.0 ) * ( 0.55 + 0.25 * a * k );
} else if ( kind == 58 ) { // roof underside: triangular panels with light on them
  vec2 p = vWall.xy / vec2( 4.4, 4.4 ); p.x += 0.5 * p.y; vec2 c = floor( p ), q = fract( p ); float up = step( 1.0, q.x + q.y ), fw = max( fwidth( p.x ), fwidth( p.y ) ), far = smoothstep( 0.4, 1.2, fw ), r = mix( h21( c + up * 19.0 ), 0.5, far ), e = min( min( min( q.x, q.y ), min( 1.0 - q.x, 1.0 - q.y ) ), abs( 1.0 - q.x - q.y ) * 0.7 ), j = ( 1.0 - smoothstep( 0.014, 0.014 + fw, e ) ) * ( 1.0 - far );
  diffuseColor.rgb *= ( 0.90 + 0.12 * r ) * ( 1.0 - 0.42 * j ); fEmit = diffuseColor.rgb * vec3( 0.95, 0.95, 1.0 ) * ( 0.34 + 0.14 * r );
} else if ( kind == 59 ) { // planting, thatch and slats: a fine uneven grain along the wall
  vec2 p = vWall.xz * vec2( 5.0, 3.0 ) + vWall.y * 1.3; float f = max( fwidth( p.x ), fwidth( p.y ) ), far = smoothstep( 0.4, 1.6, f ), n = h21( floor( p ) ), n2 = h21( floor( p * 0.31 + 7.0 ) ); diffuseColor.rgb *= mix( 0.62 + 0.50 * n + 0.22 * n2, 0.98, far ); fEmit = diffuseColor.rgb * vec3( 1.0, 0.82, 0.55 ) * 0.05;
} else if ( kind == 116 ) { // mown turf: blades close by, patches further away
  vec2 p = vWall.xy; float f = max( fwidth( p.x ), fwidth( p.y ) ), n = h21( floor( p * 14.0 ) ), n2 = h21( floor( p * 3.0 + 7.0 ) ), a = sin( p.x * 0.21 + 2.0 * sin( p.y * 0.13 ) ) * sin( p.y * 0.17 + 1.7 * sin( p.x * 0.09 ) );
  diffuseColor.rgb *= ( 0.97 + 0.07 * a ) * mix( 0.80 + 0.34 * n, 0.97, smoothstep( 0.03, 0.14, f ) ) * mix( 0.93 + 0.14 * n2, 1.0, smoothstep( 0.15, 0.6, f ) ); fRough = 0.96; fEmit = diffuseColor.rgb * 0.05;
} else if ( kind == 117 ) { // harrowed sand
  vec2 p = vWall.xy; float f = max( fwidth( p.x ), fwidth( p.y ) ), n = h21( floor( p * 20.0 ) ), n2 = h21( floor( p * 4.0 + 3.0 ) ), a = sin( p.x * 0.16 + 2.2 * sin( p.y * 0.11 ) ) * sin( p.y * 0.14 );
  diffuseColor.rgb *= ( 0.98 + 0.05 * a ) * mix( 0.84 + 0.28 * n, 0.98, smoothstep( 0.02, 0.10, f ) ) * mix( 0.92 + 0.16 * n2, 1.0, smoothstep( 0.12, 0.5, f ) ); fRough = 0.98; fEmit = diffuseColor.rgb * 0.05;
} else if ( kind == 121 ) { // edge of the sand: y runs from sand (0) to grass (1), a wavy and soft line between them
  vec2 p = vWall.xy; float w = 0.0, a = 0.5; for ( int i = 0; i < 3; i++ ) { float x = p.x * ( i == 0 ? 0.55 : i == 1 ? 1.4 : 3.7 ), u = fract( x ), c = floor( x ); w += a * mix( h21( vec2( c, float( i ) ) ), h21( vec2( c + 1.0, float( i ) ) ), u * u * ( 3.0 - 2.0 * u ) ); a *= 0.5; }
  float f = fwidth( p.y ), k = smoothstep( 0.18 - f, 0.72 + f, p.y + ( w - 0.44 ) * 0.5 ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.090, 0.112, 0.045 ), k ) * ( 1.0 + 0.10 * ( h21( floor( p * vec2( 14.0, 20.0 ) ) ) - 0.5 ) * ( 1.0 - smoothstep( 0.02, 0.10, f ) ) ); fRough = 0.97; fEmit = diffuseColor.rgb * 0.05;
} else if ( kind == 118 ) { // the long video screen: dark by day, slow colours at night, no picture of anybody
  vec2 p = vWall.xy; vec3 hue = 0.5 + 0.5 * cos( 6.2832 * ( p.x * 0.006 + 0.15 * sin( p.y * 0.4 + uTimeL * 0.4 ) + uTimeL * 0.02 + vec3( 0.55, 0.45, 0.30 ) ) ); diffuseColor.rgb = mix( diffuseColor.rgb, hue * 0.16, 0.7 ); fRough = 0.35; fEmit = hue * 0.5;
}
`;

const JET = /* glsl */`
attribute vec4 aJet; uniform float uT, uOn; varying float vY, vA; varying vec3 vC; // aJet: height, phase, half width, sway
void main() { float k = uOn * ( 0.35 + 0.65 * pow( max( 0.0, sin( uT * 0.45 + aJet.y ) ), 1.5 ) ), h = aJet.x * k; vec3 p = instanceMatrix[ 3 ].xyz; vec4 c = modelViewMatrix * vec4( p.x + position.y * position.y * aJet.w * sin( uT * 0.6 + aJet.y * 2.0 ), p.y + position.y * h, p.z, 1.0 );
  c.x += position.x * aJet.z * ( 0.35 + 1.6 * position.y ); vY = position.y; vA = position.x; vC = 0.55 + 0.45 * cos( 6.2832 * ( aJet.y * 0.12 + uT * 0.03 + vec3( 0.0, 0.33, 0.67 ) ) ); gl_Position = projectionMatrix * c; }`;
/** The evening show in the bay of Festival City: a water screen, jets and beams. Nothing of it is drawn by day. */
function show(root: THREE.Object3D) {
  const u = { uT: { value: 0 }, uOn: { value: 0 } }, add = { uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }, n = 46, q = new THREE.PlaneGeometry(2, 1, 1, 8).translate(0, .5, 0), a = new Float32Array(n * 4), g = new THREE.Group(), m4 = new THREE.Matrix4();
  const jets = new THREE.InstancedMesh(q, new THREE.ShaderMaterial({ ...add, vertexShader: JET, fragmentShader: `uniform float uOn, uT; varying float vY, vA; varying vec3 vC; void main() { float e = exp( -vA * vA * 5.0 ) * ( 1.0 - vY ) * smoothstep( 0.0, 0.02, vY ), s = 0.75 + 0.25 * sin( vY * 60.0 - uT * 9.0 + vA * 7.0 ); gl_FragColor = vec4( mix( vC, vec3( 1.0 ), 0.35 ) * e * s * uOn * 0.9, 1.0 ); }` }), n);
  for (let i = 0; i < n; i++) { const c = i < 30, t = c ? (i / 30) * Math.PI * 2 : 0, x = c ? Math.cos(t) * 27 : -21 + (i - 30) * 2.8, z = c ? Math.sin(t) * 9 : -3; m4.makeTranslation(x, .8, z); jets.setMatrixAt(i, m4); a.set([c ? 26 + 24 * Math.abs(Math.cos(t * 1.5)) : 12 + 5 * (i % 2), c ? t * 2 : i * .7, c ? 1.3 : .8, c ? 3 : 1], i * 4); }
  q.setAttribute('aJet', new THREE.InstancedBufferAttribute(a, 4)); jets.frustumCulled = false;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(45, 20, 1, 1).translate(0, 11, 1), new THREE.ShaderMaterial({ ...add, side: THREE.DoubleSide, vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: `uniform float uT, uOn; varying vec2 vU; float s( float x ) { return sin( x ) * 0.5 + 0.5; } void main() { vec2 p = ( vU - vec2( 0.5, 0.0 ) ) * vec2( 2.25, 1.0 ); float r = length( p * vec2( 0.9, 1.0 ) ), fan = smoothstep( 1.0, 0.72, r ) * smoothstep( 0.0, 0.06, vU.y ), a = atan( p.x, p.y );
      float w = s( a * 9.0 + uT * 0.8 ) * s( r * 16.0 - uT * 2.2 ) + 0.5 * s( a * 5.0 - uT * 0.5 + r * 6.0 ), mist = 0.65 + 0.35 * sin( a * 70.0 + 3.0 * sin( r * 9.0 - uT * 4.0 ) ); vec3 c = 0.5 + 0.5 * cos( 6.2832 * ( 0.3 * r + 0.12 * sin( a * 3.0 + uT * 0.3 ) + uT * 0.04 + vec3( 0.55, 0.30, 0.10 ) ) ); gl_FragColor = vec4( ( c * w * 0.85 + 0.10 ) * fan * mist * uOn, 1.0 ); }` }));
  g.add(jets, screen); g.visible = false; root.add(g);
  return (t: number, night: number) => { g.visible = night > .4; u.uT.value = t; u.uOn.value = Math.min(1, Math.max(0, (night - .4) * 2.5)); };
}

export default { glsl, extra: (id, root) => id === 'dfc_imagine' ? show(root) : undefined } satisfies SightGroup;
