/** Palm Jumeirah, Dubai Marina, JBR, Bluewaters, The World: facade kinds 60 to 69 and the moving parts (parachutes and the jump plane, zip line riders, boats). Models: pipeline/blender/sights_palm.py. */
import { again } from '../../../core/again';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { landmarkMaterial, type SightGroup } from '../landmarks';

const glsl = /* glsl */`
else if ( kind == 60 ) { // villa: two floors of arched windows in a plaster wall
  vec2 g = vec2( vWall.x / 3.5, vWall.z / 3.7 ), q = vec2( ( fract( g.x ) - 0.5 ) * 3.5, fract( g.y ) * 3.7 ); float fw = max( fwidth( vWall.x ), fwidth( vWall.z ) ), far = smoothstep( 0.8, 2.6, fw ), top = 2.05 + 0.75 * sqrt( max( 0.0, 1.0 - q.x * q.x / 0.56 ) ), d = min( 0.75 - abs( q.x ), min( top - q.y, q.y - 0.55 ) );
  float s = mix( smoothstep( -fw, fw, d ), 0.27, far ), e = smoothstep( -fw, fw, d + 0.20 ) * ( 1.0 - s ) * ( 1.0 - far ), r = mix( h21( floor( g ) + 5.0 ), 0.5, far ); diffuseColor.rgb = mix( mix( diffuseColor.rgb, vec3( 0.80, 0.74, 0.62 ), e ), vec3( 0.045, 0.06, 0.07 ) * ( 0.7 + 0.6 * r ), s ); fRough = mix( fRough, 0.12, s ); fEmit = vec3( 1.0, 0.70, 0.40 ) * s * mix( step( 0.45, r ), 0.5, far ) * 0.6 + diffuseColor.rgb * vec3( 1.0, 0.72, 0.42 ) * 0.10;
} else if ( kind == 61 ) { // terraces: slab, glass rail, shade behind it
  vec2 g = vec2( vWall.x / 7.6, vWall.z / 3.7 ), w = max( fwidth( g ), vec2( 1e-4 ) ); float far = smoothstep( 0.45, 1.3, w.y ), slab = cover( g.y, 0.17, w.y ), rail = cover( g.y, 0.46, w.y ) - slab, wall_ = cover( g.x, 0.07, w.x ) * ( 1.0 - slab ), mul = cover( vWall.x / 1.9, 0.05, fwidth( vWall.x / 1.9 ) + 1e-4 ), r = mix( h21( floor( g ) ), 0.5, far ), sh = mix( 0.55 + 0.45 * smoothstep( 1.0, 0.45, fract( g.y ) ), 0.8, far );
  vec3 c = diffuseColor.rgb, gl = mix( vec3( 0.055, 0.085, 0.105 ) * ( 0.7 + 0.7 * r ), c * 0.35, mul * 0.6 ); gl = mix( gl, c * 0.62 * sh, wall_ ); gl = mix( gl, vec3( 0.20, 0.30, 0.33 ), rail * 0.55 ); diffuseColor.rgb = mix( gl, c, slab ); fRough = mix( 0.12, fRough, max( slab, wall_ ) ); fMetal = mix( 0.25, fMetal, slab );
  fEmit = mix( vec3( 1.0, 0.68, 0.38 ), vec3( 0.88, 0.92, 1.0 ), step( 0.8, r ) * ( 1.0 - far ) ) * ( 1.0 - max( slab, wall_ ) ) * mix( step( 0.58, fract( r * 7.7 ) ) * ( 0.3 + 0.6 * r ), 0.24, far );
} else if ( kind == 62 ) { // sandstone tower: small windows, every fourth bay a deep balcony
  vec2 g = vec2( vWall.x / 3.2, vWall.z / 3.5 ), w = max( fwidth( g ), vec2( 1e-4 ) ), id = floor( g ); float far = smoothstep( 0.45, 1.3, max( w.x, w.y ) ), b = mix( step( 2.5, mod( id.x, 4.0 ) ), 0.25, far ), lo = mix( 0.30, 0.10, b ); float open_ = ( 1.0 - cover( g.x - lo * 0.5 + 0.5 * lo, lo * 2.0, w.x ) ) * ( 1.0 - cover( g.y, mix( 0.50, 0.32, b ), w.y ) ); float r = mix( h21( id + 3.0 ), 0.5, far );
  diffuseColor.rgb *= 1.0 - 0.10 * cover( g.y, 0.05, w.y ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.05, 0.055, 0.06 ) * ( 0.7 + 0.9 * r ) + 0.03 * b, open_ ); fRough = mix( fRough, 0.18, open_ ); fEmit = vec3( 1.0, 0.68, 0.36 ) * open_ * mix( step( 0.60, r ) * ( 0.3 + 0.7 * fract( r * 9.0 ) ), 0.26, far ) * 0.8 + diffuseColor.rgb * vec3( 1.0, 0.7, 0.4 ) * 0.10 * ( 1.0 - open_ ) * ( 1.0 - smoothstep( 6.0, 60.0, vWall.z ) );
} else if ( kind == 63 ) { // hotel rooms behind curved terraces: glass doors, bronze frames, curtains
  vec2 g = vec2( vWall.x / 2.3, vWall.z / 4.0 ), w = max( fwidth( g ), vec2( 1e-4 ) ), id = floor( g ); float far = smoothstep( 0.45, 1.3, max( w.x, w.y ) ), f = cover( g.x, 0.06, w.x ), fl = cover( g.y, 0.14, w.y ), r = mix( h21( floor( id / vec2( 2.0, 1.0 ) ) ), 0.5, far ), cu = mix( smoothstep( 0.55, 0.75, r ), 0.35, far ) * 0.5;
  vec3 c = diffuseColor.rgb, gl = mix( vec3( 0.075, 0.075, 0.07 ) * ( 0.6 + 0.8 * r ), c * vec3( 0.62, 0.55, 0.46 ), cu ); diffuseColor.rgb = mix( mix( gl, vec3( 0.30, 0.22, 0.14 ), f ), c, fl ); fRough = mix( 0.10, fRough, max( f, fl ) ); fMetal = mix( 0.30, 0.1, fl ); fEmit = vec3( 1.0, 0.66, 0.34 ) * ( 1.0 - max( f, fl ) ) * mix( step( 0.58, fract( r * 5.3 ) ) * ( 0.14 + 0.42 * r ), 0.13, far );
} else if ( kind == 64 ) { // pool and lagoon water, lit from below at night
  vec2 p = vWall.xy * 0.9; float fw = max( fwidth( p.x ), fwidth( p.y ) ), far = smoothstep( 0.25, 1.1, fw ), a = sin( p.x * 1.7 + 1.3 * sin( p.y * 1.1 ) ) * sin( p.y * 1.9 + 1.4 * sin( p.x * 0.8 ) ), n = mix( pow( 1.0 - abs( a ), 5.0 ), 0.22, far ); diffuseColor.rgb = diffuseColor.rgb * ( 0.72 + 0.35 * n ) + vec3( 0.10, 0.16, 0.16 ) * n; fTilt = vec3( a, 0.0, sin( p.x * 2.1 - p.y ) ) * 0.05 * ( 1.0 - far ); fEmit = vec3( 0.05, 0.55, 0.68 ) * ( 0.42 + 0.5 * n );
} else if ( kind == 65 ) { // shop front: glass bays, a sign band over them, plain wall above
  float z = mod( vWall.z, 6.6 ), gx = vWall.x / 3.3, wx = fwidth( gx ) + 1e-4, wz = fwidth( vWall.z ), far = smoothstep( 0.4, 1.2, wx ), r = mix( h21( vec2( floor( gx / 2.0 ), floor( vWall.z / 6.6 ) ) ), 0.5, far ), gl = ( 1.0 - cover( gx, 0.05, wx ) ) * ( 1.0 - smoothstep( 3.9 - wz, 3.9 + wz, z ) ), sg = smoothstep( 4.15 - wz, 4.15 + wz, z ) * ( 1.0 - smoothstep( 4.95 - wz, 4.95 + wz, z ) ), sx = step( 0.2, fract( gx / 2.0 ) ) * step( fract( gx / 2.0 ), 0.8 ) * step( 0.25, r ); sg *= mix( sx, 0.35, far );
  vec3 c = diffuseColor.rgb, sc = mix( 0.5 + 0.45 * cos( 6.283 * ( r * 3.0 + vec3( 0.0, 0.33, 0.67 ) ) ), vec3( 0.55, 0.5, 0.42 ), 0.35 ); sc = mix( sc, vec3( 0.42, 0.38, 0.34 ), far ); diffuseColor.rgb = mix( mix( c, sc * 0.7, sg ), vec3( 0.10, 0.095, 0.085 ) * ( 0.7 + 0.8 * r ), gl ); fRough = mix( fRough, 0.10, gl ); fEmit = vec3( 1.0, 0.78, 0.52 ) * gl * ( 0.55 + 0.5 * r ) + sc * sg * 1.3 + c * vec3( 1.0, 0.74, 0.46 ) * 0.12 * ( 1.0 - gl ) * ( 1.0 - sg );
} else if ( kind == 66 ) { // sand: grain, darker where the sea wets it
  vec2 p = vWall.xy * 0.07; float n = sin( p.x + 1.7 * sin( p.y * 1.3 ) ) * sin( p.y * 1.1 + 1.2 * sin( p.x * 0.7 ) ); diffuseColor.rgb *= ( 0.95 + 0.07 * n ) * mix( 0.62, 1.0, smoothstep( 0.0, 0.8, vWall.z ) ); fRough = mix( 0.35, 0.95, smoothstep( 0.0, 0.5, vWall.z ) );
} else if ( kind == 67 ) { // louvres
  float g = vWall.z / 0.62, w = fwidth( g ) + 1e-4, s = cover( g, 0.44, w ); diffuseColor.rgb *= mix( 1.0, 0.20, s ); fEmit = vec3( 1.0, 0.82, 0.58 ) * s * 0.10;
} else if ( kind == 68 ) { // screens and coloured light
  vec2 p = vWall.xz / vec2( 7.0, 5.0 ); vec3 c = 0.55 + 0.45 * cos( 6.283 * ( 0.16 * p.x + 0.10 * p.y + 0.12 * sin( p.x * 2.0 + p.y ) + vec3( 0.0, 0.28, 0.6 ) ) ); diffuseColor.rgb = mix( diffuseColor.rgb, c, 0.55 ) * 0.75; fRough = 0.25; fEmit = c * diffuseColor.rgb * 2.6;
} else if ( kind == 69 ) { // pale stone with a carved net of diamonds in every second panel
  vec2 g = vWall.xz / vec2( 6.4, 5.4 ), wg = max( fwidth( g ), vec2( 1e-4 ) ), p = vec2( vWall.x + vWall.z, vWall.x - vWall.z ) / 1.35; float fw = max( fwidth( p.x ), fwidth( p.y ) ), far = smoothstep( 0.35, 1.0, fw ), d = min( 0.5 - abs( fract( p.x ) - 0.5 ), 0.5 - abs( fract( p.y ) - 0.5 ) ), on = mix( step( 0.5, fract( floor( g.x ) * 0.5 ) + 0.01 ), 0.5, smoothstep( 0.4, 1.2, wg.x ) ), net = mix( 1.0 - smoothstep( 0.13 - fw, 0.13 + fw, d ), 0.45, far ), j = max( cover( g.x, 0.02, wg.x ), cover( g.y, 0.025, wg.y ) );
  float hole = on * ( 1.0 - net ); diffuseColor.rgb *= ( 1.0 - 0.52 * hole ) * ( 1.0 - 0.25 * j ); fEmit = vec3( 1.0, 0.74, 0.42 ) * ( hole * 0.42 + 0.10 );
}
`;

// ---- moving parts. Local frame of a model: x along the row, y up, z to its right.
const C = (h: number) => new THREE.Color(h), paint = (g: THREE.BufferGeometry, h: number) => { const n = g.attributes.position.count, c = C(h), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; };
const rod = (a: number[], b: number[], r: number, h: number) => { const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), d = q.clone().sub(p), g = new THREE.CylinderGeometry(r, r, d.length(), 4, 1, true); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(...p.add(q).multiplyScalar(0.5).toArray()); return paint(g, h); };
const blob = (w: number, h: number, d: number, x: number, y: number, z: number, c: number, r = 0) => paint(new THREE.BoxGeometry(w, h, d).rotateZ(r).translate(x, y, z), c);
const skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide });
/** A person in a harness, lying along x (rider) or hanging upright (jumper). */
const person = (lie: boolean) => { const p = [blob(0.62, 0.26, 0.42, 0, 0, 0, 0x20507a), blob(0.8, 0.17, 0.32, -0.7, -0.02, 0, 0x2a2d33), blob(0.24, 0.22, 0.2, 0.45, 0.04, 0, 0xd8d8d4), blob(0.55, 0.1, 0.1, 0.35, -0.04, 0.3, 0x20507a), blob(0.55, 0.1, 0.1, 0.35, -0.04, -0.3, 0x20507a)]; const g = mergeGeometries(p)!; return lie ? g : g.rotateZ(Math.PI / 2 - 0.12); };
const canopy = () => { // a ram-air wing of nine cells with its lines, 8 m wide
  const n = 9, V: number[] = [], W: number[] = [], pt = (i: number, f: number, up: number) => { const a = (i / n - 0.5) * 1.5, r = 5.6 + up; return [1.5 - f * 2.9, r * Math.cos(a) + 1.0, r * Math.sin(a)]; }, quad = (a: number[], b: number[], c: number[], d: number[], h: number) => { const q = C(h); for (const p of [a, b, c, a, c, d]) { V.push(...p); W.push(q.r, q.g, q.b); } };
  for (let i = 0; i < n; i++) { const h = i % 2 ? 0xffffff : 0xd9d9d9; quad(pt(i, 0.06, 0.42), pt(i + 1, 0.06, 0.42), pt(i + 1, 0.4, 0.5), pt(i, 0.4, 0.5), h); quad(pt(i, 0.4, 0.5), pt(i + 1, 0.4, 0.5), pt(i + 1, 1, 0.06), pt(i, 1, 0.06), h); quad(pt(i, 0, 0), pt(i, 1, 0), pt(i + 1, 1, 0), pt(i + 1, 0, 0), 0xb8b8b8); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(W, 3)); g.computeVertexNormals(); return g;
};
const lines = () => mergeGeometries([0, 3, 6, 9].flatMap(i => [0.15, 0.85].map(f => { const a = (i / 9 - 0.5) * 1.5; return rod([0, 0.6, i < 5 ? -0.2 : 0.2], [1.5 - f * 2.9, 5.6 * Math.cos(a) + 1, 5.6 * Math.sin(a)], 0.012, 0x55585c); })))!;
const plane = () => { // high wing, two propellers
  const body = new THREE.CylinderGeometry(0.22, 0.95, 7, 10).rotateZ(Math.PI / 2).translate(-4.4, 0, 0), nose = new THREE.SphereGeometry(0.95, 10, 8).scale(2.6, 1, 0.95).translate(-0.9 + 1.2, 0, 0), mid = new THREE.CylinderGeometry(0.95, 0.95, 2, 10).rotateZ(Math.PI / 2).translate(-0.3, 0, 0);
  return mergeGeometries([paint(body, 0xf4f4f2), paint(nose, 0xf4f4f2), paint(mid, 0xf4f4f2), blob(1.9, 0.2, 19.8, -0.6, 1.1, 0, 0xf4f4f2), blob(1.2, 0.14, 6.2, -7.2, 1.5, 0, 0x1f4f9a), blob(1.7, 2.4, 0.18, -7.4, 1.1, 0, 0x1f4f9a, 0.25), blob(3.2, 0.62, 0.62, 0.1, 0.85, 2.7, 0x1f4f9a), blob(3.2, 0.62, 0.62, 0.1, 0.85, -2.7, 0x1f4f9a), blob(2.2, 0.5, 1.94, 1.1, 0.35, 0, 0x22282e), blob(0.4, 0.7, 0.24, 2.0, -1.4, 0, 0x22262a), blob(0.5, 0.7, 0.24, -1.2, -1.4, 1.7, 0x22262a), blob(0.5, 0.7, 0.24, -1.2, -1.4, -1.7, 0x22262a)])!;
};

/** The jump plane flies its circle, eight parachutes turn down to the grass, land, and start again from the height of the plane. */
function jumps(root: THREE.Object3D) {
  const N = 8, wing = new THREE.InstancedMesh(canopy(), skin, N), rope = new THREE.InstancedMesh(lines(), skin, N), body = new THREE.InstancedMesh(person(false), skin, N), fly = new THREE.Mesh(plane(), skin), prop = new THREE.Mesh(mergeGeometries([2.7, -2.7].map(z => new THREE.CircleGeometry(1.25, 14).rotateY(Math.PI / 2).translate(1.8, 0.85, z)))!, new THREE.MeshBasicMaterial({ color: 0x8a9096, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }));
  [0xe8412f, 0x2f7fd8, 0xf2b632, 0x31a868, 0xe86ab0, 0xf27a2a, 0x7a57c8, 0x2fc0c8].forEach((h, i) => wing.setColorAt(i, C(h))); for (const m of [wing, rope, body, fly, prop]) { m.frustumCulled = false; m.castShadow = m !== prop && m !== rope; root.add(m); } fly.add(prop);
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), gx = 217, gz = 13, top = 620, T = 150; // the landing field in the frame of the row
  return (t: number) => {
    for (let i = 0; i < N; i++) {
      const u = ((t / T + i / N + 0.03 * Math.sin(i * 7.1)) % 1 + 1) % 1, z = Math.max(0, top * (1 - u / 0.93)), f = z / top, r = 14 + 260 * f, a = i * 2.4 + 9 * f * (i % 2 ? 1 : -1), down = u > 0.93, w = down ? Math.max(0.02, 1 - (u - 0.93) / 0.03) : 1;
      p.set(gx + r * Math.cos(a) + 8 * Math.sin(i * 5), z + 1.05, gz + r * Math.sin(a) + 8 * Math.cos(i * 3)); e.set((i % 2 ? 1 : -1) * 0.3 * f, -a + (i % 2 ? -1 : 1) * -Math.PI / 2, 0); q.setFromEuler(e); M.compose(p, q, one); body.setMatrixAt(i, M); if (w < 1) M.scale(one.set(w, w, w)), one.set(1, 1, 1); wing.setMatrixAt(i, M); rope.setMatrixAt(i, M);
    }
    wing.instanceMatrix.needsUpdate = rope.instanceMatrix.needsUpdate = body.instanceMatrix.needsUpdate = true; const a = t * 0.075; fly.position.set(520 * Math.cos(a), 660, 520 * Math.sin(a)); fly.rotation.set(0.28, -a - Math.PI / 2, 0, 'YXZ');
  };
}
/** Pairs of riders on the two cables of the XLine. The height follows XZ() of sights_palm.py. */
function riders(root: THREE.Object3D) {
  const N = 4, mesh = new THREE.InstancedMesh(mergeGeometries([person(true), rod([-0.2, 0.1, 0], [-0.1, 0.95, 0], 0.02, 0x22262a), rod([0.25, 0.1, 0], [0.1, 0.95, 0], 0.02, 0x22262a), blob(0.5, 0.16, 0.1, 0, 1, 0, 0xd0a030)])!, skin, N), M = new THREE.Matrix4(); mesh.frustumCulled = false; mesh.castShadow = true; root.add(mesh);
  const Z = (u: number) => 171.5 - 154.5 * u - 33 * u * (1 - u);
  return (t: number) => { for (let i = 0; i < N; i++) { const u = Math.min(1, ((t / 60 + (i >> 1) * 0.5 + (i & 1) * 0.012) % 1) / 0.72), d = (Z(u + 0.01) - Z(u - 0.01)) / 18.8; M.makeRotationZ(Math.atan(d)); M.setPosition(-469 + 938 * u, Z(u) - 1.08, i & 1 ? 1.1 : -1.1); mesh.setMatrixAt(i, M); } mesh.instanceMatrix.needsUpdate = true; };
}
export default { glsl, extra(id, root) { if (id === 'skydive_dubai') return jumps(root); if (id === 'xline') return riders(root); if (id === 'the_beach') { /* umbrellas and loungers, places estimated */ const near = new THREE.Group(), lod = new THREE.LOD(); lod.addLevel(near, 0); lod.addLevel(new THREE.Object3D(), 700); root.add(lod); void Promise.all([again(() => import('./coast')), again(() => import('./jbr_seats.json'))]).then(([c, j]) => c.seats(near, id, j.default, landmarkMaterial('palm'))).catch(e => console.warn('[sights] palm', id, e)); } } } satisfies SightGroup;
