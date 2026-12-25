/** Parks, pavilions and the race track: facade kinds 80 to 89 and the moving parts (coasters, wheel, swing ride, projection, flags). Models: pipeline/blender/sights_parks.py. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { SightGroup } from '../landmarks';
import PATH from './parks.path.json';

const glsl = /* glsl */`
else if ( kind == 80 ) { // carved white screen: stars in a square net, a warm hall behind
  vec2 p = vWall.xy / 1.18, q = abs( fract( p ) - 0.5 ); float fw = max( fwidth( p.x ), fwidth( p.y ) ), d = abs( max( q.x + q.y * 0.42, q.y + q.x * 0.42 ) - 0.44 ); d = min( d, abs( q.x - q.y ) * 0.7 + 0.012 ); d = min( d, abs( length( q ) - 0.17 ) ); d = min( d, 0.5 - max( q.x, q.y ) );
  float s = mix( 1.0 - smoothstep( 0.045 - fw * 0.7, 0.045 + fw * 0.7, d ), 0.56, smoothstep( 0.2, 0.6, fw ) ); diffuseColor.rgb = mix( vec3( 0.13, 0.115, 0.09 ), diffuseColor.rgb, s ); fRough = mix( 0.4, fRough, s ); fEmit = mix( vec3( 1.0, 0.66, 0.30 ) * 0.62, diffuseColor.rgb * vec3( 1.0, 0.80, 0.55 ) * 0.10, s );
} else if ( kind == 81 ) { // open lattice of rings: what lies between them is not drawn
  vec2 p = vWall.xy / 11.0; float fw = max( fwidth( p.x ), fwidth( p.y ) ), d = 9.0, r = 9.0; for ( int i = 0; i < 4; i++ ) { vec2 q = fract( p + vec2( i & 1, i >> 1 ) * 0.5 ) - 0.5; float l = length( q ); d = min( d, abs( l - 0.352 ) ); r = min( r, abs( l - 0.10 ) ); if ( l < 0.352 && l > 0.10 ) { float a = atan( q.y, q.x ); d = min( d, abs( sin( a * 4.0 ) ) * l * 0.25 + 0.006 ); } }
  d = min( d, r ); float s = 1.0 - smoothstep( 0.021 - fw * 0.5, 0.021 + fw * 0.5, d ), far = smoothstep( 0.03, 0.16, fw ); s = mix( s, 0.40, far );
  if ( s < mix( 0.5, fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ), far ) ) discard;
  fEmit = vec3( 0.55, 0.30, 0.85 ) * 0.16;
} else if ( kind == 82 ) { // polished steel bands with a line of light under each
  float g = vWall.z / 1.45, w = max( fwidth( g ), 1e-4 ), gap = cover( g, 0.30, w ), k = fract( g ); diffuseColor.rgb = mix( diffuseColor.rgb * ( 0.80 + 0.35 * smoothstep( 0.3, 1.0, k ) * ( 1.0 - smoothstep( 0.4, 1.2, w ) ) ), vec3( 0.03, 0.035, 0.04 ), gap ); fRough = mix( fRough, 0.5, gap ); fMetal = mix( fMetal, 0.1, gap ); fEmit = vec3( 0.72, 0.84, 1.0 ) * gap * 0.55;
} else if ( kind == 83 ) { // solar cells
  vec2 g = vWall.xy / vec2( 1.05, 1.7 ), w = max( fwidth( g ), vec2( 1e-4 ) ); float f = max( cover( g.x, 0.05, w.x ), cover( g.y, 0.03, w.y ) ), far = smoothstep( 0.4, 1.2, max( w.x, w.y ) ), c = max( cover( g.x * 6.0, 0.06, w.x * 6.0 ), cover( g.y * 10.0, 0.06, w.y * 10.0 ) ), r = mix( h21( floor( g ) ), 0.5, far );
  diffuseColor.rgb = mix( diffuseColor.rgb * ( 0.8 + 0.4 * r ) + 0.03 * c, vec3( 0.42, 0.44, 0.46 ), f ); fRough = mix( 0.14, 0.5, f ); fMetal = 0.35; fTilt = ( vec3( r, fract( r * 7.0 ), fract( r * 13.0 ) ) - 0.5 ) * 0.02 * ( 1.0 - far );
} else if ( kind == 84 ) { // painted front with rows of bulbs
  vec2 g = vWall.xy / 0.55, w = max( fwidth( g ), vec2( 1e-4 ) ); float fw = max( w.x, w.y ), s = mix( 1.0 - smoothstep( 0.24 - fw, 0.24 + fw, length( fract( g ) - 0.5 ) ), 0.18, smoothstep( 0.4, 1.0, fw ) ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.95, 0.88, 0.70 ), s ); fEmit = diffuseColor.rgb * 0.22 + vec3( 1.0, 0.72, 0.36 ) * s * 1.6;
} else if ( kind == 85 ) { // large coloured triangles
  vec2 p = vWall.xy / 7.0; p.y *= 1.1547; p.x += p.y * 0.5; vec2 c = floor( p ), q = fract( p ); float up = step( 1.0, q.x + q.y ), fw = max( fwidth( p.x ), fwidth( p.y ) ), far = smoothstep( 0.5, 1.4, fw ), r = mix( h21( c + up * 37.0 ), 0.5, far ), r2 = mix( h21( c + up * 37.0 + 5.0 ), 0.5, far );
  float e = min( min( min( q.x, q.y ), abs( 1.0 - q.x - q.y ) * 0.7 ), min( 1.0 - q.x, 1.0 - q.y ) ), j = ( 1.0 - smoothstep( 0.012, 0.012 + fw, e ) ) * ( 1.0 - far ); diffuseColor.rgb *= mix( vec3( 0.62 ), vec3( 1.28, 1.22, 1.12 ), r ) * ( 1.0 - 0.45 * j ); fEmit = diffuseColor.rgb * ( 0.18 + 0.55 * r2 * r2 );
} else if ( kind == 86 ) { // timber trestle, open between posts, ledgers and braces
  vec2 g = vWall.xz / vec2( 2.75, 2.75 ), q = fract( g ); float fw = max( fwidth( g.x ), fwidth( g.y ) ), far = smoothstep( 0.12, 0.5, fw ), dg = mod( floor( g.x ) + floor( g.y ), 2.0 ) < 0.5 ? abs( q.x - q.y ) : abs( 1.0 - q.x - q.y ), d = min( min( min( q.x, 1.0 - q.x ) - 0.02, min( q.y, 1.0 - q.y ) ), dg * 0.7 + 0.012 ); float s = mix( 1.0 - smoothstep( 0.045 - fw * 0.5, 0.045 + fw * 0.5, d ), 0.34, far );
  if ( s < mix( 0.5, fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ), far ) ) discard;
  fEmit = diffuseColor.rgb * vec3( 1.0, 0.7, 0.45 ) * 0.10;
} else if ( kind == 87 ) { // toy bricks
  vec2 g = vWall.xz / vec2( 1.6, 0.8 ); g.x += 0.5 * mod( floor( g.y ), 2.0 ); vec2 w = max( fwidth( g ), vec2( 1e-4 ) ); float far = smoothstep( 0.45, 1.3, max( w.x, w.y ) ), j = max( cover( g.x, 0.03, w.x ), cover( g.y, 0.05, w.y ) ), r = mix( h21( floor( g ) ), 0.5, far ); diffuseColor.rgb *= ( 0.90 + 0.2 * r ) * ( 1.0 - 0.38 * j ); fRough = 0.28; fEmit = diffuseColor.rgb * 0.16;
} else if ( kind == 88 ) { // festive front: pointed arches with light in them, a tiled frieze above
  vec2 g = vec2( vWall.x / 3.6, vWall.z / 5.2 ), q = vec2( fract( g.x ) - 0.5, fract( g.y ) ); float fw = max( fwidth( g.x ), fwidth( g.y ) ), far = smoothstep( 0.3, 1.0, fw ), h = 0.70 - 0.62 * pow( abs( q.x ) / 0.33, 1.6 ) * 0.33, in_ = smoothstep( -fw, fw, min( 0.33 - abs( q.x ), min( h - q.y, q.y - 0.08 ) ) ), ed = smoothstep( -fw, fw, min( 0.39 - abs( q.x ), min( h + 0.07 - q.y, q.y - 0.03 ) ) ) * ( 1.0 - in_ );
  vec2 t = vec2( vWall.x, vWall.z ) / 0.65; float ft = max( fwidth( t.x ), fwidth( t.y ) ), dm = mix( smoothstep( 0.35 + ft, 0.35 - ft, abs( fract( t.x ) - 0.5 ) + abs( fract( t.y ) - 0.5 ) ), 0.35, smoothstep( 0.4, 1.0, ft ) ), fr = step( 0.86, q.y ) * ( 1.0 - far );
  vec3 c0 = diffuseColor.rgb, alt = c0.bgr * 0.7 + 0.05; c0 = mix( c0, alt, fr * dm ); c0 = mix( c0, vec3( 0.80, 0.62, 0.28 ), ed * ( 1.0 - far ) ); in_ = mix( in_, 0.30, far ); diffuseColor.rgb = mix( c0, vec3( 0.07, 0.06, 0.055 ), in_ ); fRough = mix( fRough, 0.25, in_ ); fEmit = mix( c0 * 0.34 + vec3( 1.0, 0.72, 0.30 ) * ( ed + fr * dm ) * 0.5, vec3( 1.0, 0.66, 0.28 ) * 0.75, in_ );
} else if ( kind == 89 ) { // rows of seats
  vec2 g = vWall.xy / vec2( 0.52, 0.85 ), w = max( fwidth( g ), vec2( 1e-4 ) ); float s = ( 1.0 - cover( g.x, 0.16, w.x ) ) * ( 1.0 - cover( g.y, 0.34, w.y ) ); diffuseColor.rgb = mix( vec3( 0.30, 0.29, 0.27 ), diffuseColor.rgb, s ); fEmit = diffuseColor.rgb * 0.05;
}
`;

/** A piece in one colour. `glow` 1 lets it shine at night. */
const piece = (g: THREE.BufferGeometry, hex: number, glow = 0) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, c = new THREE.Color(hex), a = new Float32Array(n * 3), e = new Float32Array(n).fill(glow); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.setAttribute('aGlow', new THREE.BufferAttribute(e, 1)); g.deleteAttribute('uv'); return g; };
const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const UP = new THREE.Vector3(0, 1, 0), rod = (a: THREE.Vector3, b: THREE.Vector3, r: number, n = 5) => { const d = b.clone().sub(a), l = d.length(); return new THREE.CylinderGeometry(r, r, l, n, 1, true).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); };
/** Paint for the moving parts, with lamps that come on at night. */
const paint = (u: { uOn: { value: number }; uT: { value: number } }, rough = .4, metal = .25) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: metal }); m.onBeforeCompile = s => { Object.assign(s.uniforms, u);
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aGlow; varying float vGlow; varying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow; vAt = position;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uOn, uT; varying float vGlow; varying vec3 vAt;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif ( vGlow > 0.5 ) { float r = length( vAt.xy ), a = atan( vAt.y, vAt.x ); vec3 c = vGlow > 1.5 ? 0.55 + 0.45 * cos( 6.2832 * ( r * 0.02 - uT * 0.05 + vec3( 0.0, 0.33, 0.67 ) ) + 3.0 * sin( a * 5.0 + uT * 0.25 ) ) : diffuseColor.rgb; totalEmissiveRadiance += c * uOn * ( vGlow > 1.5 ? 2.2 : 1.1 ); }'); }; m.customProgramCacheKey = () => 'parks-ride'; return m; };
const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), P = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();

/** The train of the wooden coaster: seven cars that keep to the course, slow on the lift, then as fast as the height lets them (g h, some loss), then a stop in the station. */
function coaster(root: THREE.Object3D) {
  const n = PATH.length / 4, at = (k: number, i: number) => PATH[((i % n + n) % n) * 4 + k], ds: number[] = [], time: number[] = [0], CARS = 7, GAP = 3.1; let top = 0, len = 0;
  for (let i = 0; i < n; i++) { ds.push(Math.hypot(at(0, i + 1) - at(0, i), at(1, i + 1) - at(1, i), at(2, i + 1) - at(2, i))); len += ds[i]; if (at(2, i) > at(2, top)) top = i; }
  let e = 6.0 ** 2 / 2 + 9.81 * at(2, top), v = 2; const stop = 25;
  for (let i = 0; i < n; i++) { if (i <= top) v = at(2, i + 1) - at(2, i) > .3 ? 3.4 : i < 14 ? 4 : 3.4; else { e -= ds[i] * .185; v = Math.sqrt(Math.max(12, 2 * (e - 9.81 * at(2, i)))); const left = n - i; if (left < 12) v = Math.min(v, 1.5 + left * .8); } time.push(time[i] + ds[i] / v); }
  const total = time[n] + stop, run = [0]; for (const d of ds) run.push(run[run.length - 1] + d);
  const u = { uOn: { value: 0 }, uT: { value: 0 } }, body = mergeGeometries([piece(box(2.7, .28, 1.5, 0, .32, 0), 0x2a2d31), piece(box(2.6, .55, 1.62, 0, .72, 0), 0x4b2a80), piece(box(.18, .8, 1.5, -.95, 1.2, 0), 0xf0f0ec), piece(box(.18, .8, 1.5, .25, 1.2, 0), 0xf0f0ec), piece(box(2.62, .1, 1.66, 0, 1.0, 0), 0xcfa040),
    ...[-.35, .85].flatMap(x => [-.36, .36].flatMap((z, k) => [piece(box(.3, .5, .36, x - .32, 1.25, z), [0x9c3d33, 0x2f6b8c, 0xd8c08a, 0x3f7d55][(x > 0 ? 2 : 0) + k]), piece(new THREE.SphereGeometry(.13, 6, 5).translate(x - .32, 1.64, z), 0x9a6f50)])), piece(box(.08, .12, 1.3, 1.34, .72, 0), 0xfff0c8, 1)])!;
  const cars = new THREE.InstancedMesh(body, paint(u), CARS); cars.frustumCulled = false; cars.castShadow = true; root.add(cars);
  const place = (d: number, out: THREE.Matrix4) => { d = (d % len + len) % len; let a = 0, b = n; while (b - a > 1) { const c = (a + b) >> 1; if (run[c] <= d) a = c; else b = c; } const f = (d - run[a]) / ds[a], w = (k: number) => at(k, a) * (1 - f) + at(k, a + 1) * f, g1 = (k: number) => (at(k, a + 1) - at(k, a - 1)) * (1 - f) + (at(k, a + 2) - at(k, a)) * f;
    X.set(g1(0), g1(2), -g1(1)).normalize(); Z.crossVectors(X, UP).normalize(); Y.crossVectors(Z, X); const r = w(3), c = Math.cos(r), s = Math.sin(r); P.copy(Z).multiplyScalar(c).addScaledVector(Y, -s); Y.multiplyScalar(c).addScaledVector(Z, s); out.makeBasis(X, Y, P); out.setPosition(w(0), w(2), -w(1)); };
  return (t: number, night: number) => { u.uOn.value = night; const c = t % total; let d = 0; if (c > stop) { const k = c - stop; let a = 0, b = n; while (b - a > 1) { const q = (a + b) >> 1; if (time[q] <= k) a = q; else b = q; } d = run[a] + ds[a] * (k - time[a]) / (time[a + 1] - time[a]); }
    for (let i = 0; i < CARS; i++) { place(d - i * GAP, M); cars.setMatrixAt(i, M); } cars.instanceMatrix.needsUpdate = true; };
}

/** The swing ride: a ring climbs the mast with twelve double seats on chains; the faster it turns, the further they swing out. */
function flyer(root: THREE.Object3D) {
  const u = { uOn: { value: 0 }, uT: { value: 0 } }, mat = paint(u), N = 12, R = 7.2, L = 9, v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const parts = [piece(new THREE.CylinderGeometry(2.6, 2.9, 1.5, 20, 1, true), 0x31348c), piece(new THREE.TorusGeometry(R, .16, 5, 40).rotateX(Math.PI / 2), 0xcfa040), piece(new THREE.TorusGeometry(R + .25, .09, 4, 60).rotateX(Math.PI / 2).translate(0, .1, 0), 0xffffff, 1), piece(new THREE.TorusGeometry(2.8, .2, 5, 24).rotateX(Math.PI / 2).translate(0, .8, 0), 0xcfa040)];
  for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); parts.push(piece(rod(v(2.4 * c, .5, 2.4 * s), v(R * c, 0, R * s), .12), 0xe9ebec), piece(rod(v(2.4 * c, 2.6, 2.4 * s), v(R * c, 0, R * s), .05, 4), 0xe9ebec), piece(new THREE.SphereGeometry(.16, 6, 4).translate(R * c, .22, R * s), 0xfff0c0, 1)); }
  const ring = new THREE.Mesh(mergeGeometries(parts)!, mat), seat = mergeGeometries([...[-.55, .55].flatMap(z => [-.22, .22].map(x => piece(rod(v(x * .4, 0, z), v(x, -L, z), .02, 3), 0xaab0b4))), piece(box(.5, .1, 1.5, 0, -L - .1, 0), 0x31348c), piece(box(.1, .7, 1.5, -.26, -L + .25, 0), 0x31348c), ...[-.36, .36].flatMap((z, i) => [piece(box(.26, .55, .36, 0, -L + .25, z), i ? 0xc9572f : 0x3a77a8), piece(new THREE.SphereGeometry(.13, 6, 5).translate(0, -L + .66, z), 0x9a6f50), piece(box(.16, .5, .3, .3, -L - .25, z), 0x2b3440)])])!;
  const seats = new THREE.InstancedMesh(seat, mat, N), g = new THREE.Group(), C = 150; ring.castShadow = seats.castShadow = true; seats.frustumCulled = false; g.add(ring, seats); root.add(g); let spin = 0, last = -1; const st = (a: number, b: number, x: number) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  return (t: number, night: number) => { u.uOn.value = night; const c = t % C, up = st(24, 66, c) * (1 - st(96, 136, c)), w = st(20, 44, c) * (1 - st(110, 142, c)); if (last >= 0) spin += Math.min(.1, Math.max(0, t - last)) * w * .82; last = t; g.position.y = 11.2 + up * 112; ring.rotation.y = spin; const out = w * .62;
    for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2 - spin; E.set(0, -a, out + .02 * Math.sin(t * 1.7 + i) * w, 'YXZ'); Q.setFromEuler(E); M.makeRotationFromQuaternion(Q); M.setPosition(R * Math.cos(a), 0, R * Math.sin(a)); seats.setMatrixAt(i, M); } seats.instanceMatrix.needsUpdate = true; };
}

/** The wheel: spokes with coloured light and thirty cabins that stay level. */
function wheel(root: THREE.Object3D) {
  const u = { uOn: { value: 0 }, uT: { value: 0 } }, mat = paint(u), N = 30, R = 26.5, H = 32.8, v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), b = (i + .5) / N * Math.PI * 2; for (const z of [-1.35, 1.35]) parts.push(piece(rod(v(1.2 * c, 1.2 * s, z * 1.9), v(R * c, R * s, z), .075, 4), 0xeceeef, 2), piece(rod(v((R - 1.8) * Math.cos(b), (R - 1.8) * Math.sin(b), z), v(R * c, R * s, z), .06, 3), 0xeceeef, 2)); parts.push(piece(rod(v(R * c, R * s, -1.35), v(R * c, R * s, 1.35), .09, 4), 0xd9a441)); }
  const turn = new THREE.Mesh(mergeGeometries(parts)!, mat); turn.position.y = H; const roof = new THREE.CylinderGeometry(.35, 1.15, .55, 10).translate(0, -.75, 0), cabin = mergeGeometries([piece(roof, 0xffffff), piece(new THREE.CylinderGeometry(1.1, 1.1, .12, 10).translate(0, -1.05, 0), 0xffe6b0, 1), piece(new THREE.CylinderGeometry(1.12, .85, .95, 10).translate(0, -2.5, 0), 0xffffff), ...[0, 1, 2, 3, 4].map(i => piece(rod(v(1.02 * Math.cos(i * 1.257), -2.1, 1.02 * Math.sin(i * 1.257)), v(1.02 * Math.cos(i * 1.257), -1.0, 1.02 * Math.sin(i * 1.257)), .045, 4), 0xe8e8e8))])!;
  const cabins = new THREE.InstancedMesh(cabin, mat, N), hue = [0xc4412f, 0xe0a030, 0x2b7f9a, 0x3f8a57, 0x8a3f8c, 0xd9702c]; for (let i = 0; i < N; i++) cabins.setColorAt(i, new THREE.Color(hue[i % 6])); cabins.frustumCulled = false; turn.castShadow = cabins.castShadow = true; root.add(turn, cabins);
  return (t: number, night: number) => { u.uOn.value = night; u.uT.value = t; const a0 = t * .052; turn.rotation.z = a0; for (let i = 0; i < N; i++) { const a = a0 + i / N * Math.PI * 2; M.makeRotationZ(.03 * Math.sin(t * .9 + i)); M.setPosition(R * Math.cos(a), H + R * Math.sin(a), 0); cabins.setMatrixAt(i, M); } cabins.instanceMatrix.needsUpdate = true; };
}

/** Light pictures on the inside of the dome of Al Wasl, at night only. */
function projection(root: THREE.Object3D) {
  const prof = [[56, 10], [61.5, 17], [64, 26], [62.6, 35], [57.5, 44], [49, 52], [38, 58.6], [25, 63.4], [11.5, 66]].map(([r, y]) => new THREE.Vector2(r, y)), g = new THREE.LatheGeometry(new THREE.SplineCurve(prof).getPoints(24), 72), u = { uT: { value: 0 }, uOn: { value: 0 } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
 #include <logdepthbuf_vertex>
}`, fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uT, uOn; varying vec3 vP; float s( float x ) { return sin( x ) * 0.5 + 0.5; }
void main() {
 #include <logdepthbuf_fragment>
 float a = atan( vP.z, vP.x ), h = ( vP.y - 10.0 ) / 56.0, k = smoothstep( 0.3, 0.7, s( uT * 0.09 ) ); // star rosettes that change to slow waves
 float star = pow( s( a * 12.0 + 3.0 * sin( h * 9.0 - uT * 0.35 ) ) * s( h * 26.0 - uT * 0.5 + 2.0 * cos( a * 6.0 ) ), 1.6 ), wave = pow( s( a * 4.0 + h * 11.0 + uT * 0.4 + 1.6 * sin( a * 3.0 - uT * 0.2 ) ), 2.5 );
 vec3 c1 = 0.5 + 0.5 * cos( 6.2832 * ( h * 0.5 + uT * 0.018 + vec3( 0.62, 0.38, 0.12 ) ) ), c2 = 0.5 + 0.5 * cos( 6.2832 * ( h * 0.35 - uT * 0.012 + vec3( 0.05, 0.25, 0.55 ) ) );
 gl_FragColor = vec4( ( mix( c1 * star, c2 * wave, k ) + 0.05 * c1 ) * uOn * 0.62 * smoothstep( 0.0, 0.06, h ), 1.0 );
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}` })); m.visible = false; m.renderOrder = 3; root.add(m);
  return (t: number, night: number) => { const on = Math.min(1, Math.max(0, (night - .35) * 2)); m.visible = on > 0; u.uT.value = t; u.uOn.value = on; };
}

const RIDES: Record<string, (root: THREE.Object3D) => (t: number, night: number) => void> = { wasl_plaza: projection, real_madrid_coaster: coaster, real_madrid_flyer: flyer, gv_wheel: wheel };
export default { glsl, extra: (id, root) => RIDES[id]?.(root) } satisfies SightGroup;
