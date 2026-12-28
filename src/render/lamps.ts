import * as THREE from 'three';
import { EF, type Tile } from '../core/types';
import { terrainAt } from '../core/world';

/**
 * The light of the street lamps around the car, on everything that three.js lights: pavements, plots, walls, cars, people.
 * It is a picture of the ground from above, 320 m across, that holds for each place the light that arrives there and the direction it comes from.
 * So the ground has a pool under each lamp and about a third of it half way to the next one, a wall is lit from the side of the street,
 * and a car gets brighter and darker while it drives along. Above the street the light fades: all of it up to 5 m, half at 9 m, none above 18 m,
 * so towers stay dark with bright windows. Before, one even light from above stood for all lamps and lit towers up to the roof.
 *
 * To three.js it is a spot light far above the car that looks down and carries the picture as its map: so every lit material has the picture
 * and the place in it without a change of its own. The blue of the light is negative, that marks it for the line below.
 * The road has its own pools in its shader (materials.ts) on top of this, at the same lamps.
 */
const N = 128, SIDE = 320, HIGH = 600, STEP = 10;
/**
 * How high the light of a lamp is by its kind and how far its arm reaches over the road along h: LAMP_UP and LAMP_ARM of src/core/tile.ts.
 * WIDE: the pool is wider than that height alone gives, the lantern throws its light along the street. REACH: a pool ends so many heights out.
 */
const UP = [7, 10, 5.75], ARM = 2.5, WIDE = 1.15, REACH = 3.4;
/** The masts of a motorway have a stronger lamp that throws its light over all lanes: how much more light, and WIDE for them. */
const FAST = 1.7, FAST_WIDE = 1.35;
/** For each lamp of a tile: 1 when it stands 1 m beside a motorway, its ramps too, or a trunk road. A ramp of a trunk road has the lamps of a street, it often ends among houses. */
const besides = new WeakMap<object, Uint8Array>();
export function fast(t: Tile) {
  let r = besides.get(t.lamps); if (r) return r; besides.set(t.lamps, r = new Uint8Array(t.lamps.length)); const roads = t.edges.filter(e => !(e.flags & EF.TUNNEL) && (e.cls === 0 || e.cls === 1 && !(e.flags & EF.LINK))).map(e => { /* most lamps are nowhere near it */ let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < e.x.length; i++) { a = Math.min(a, e.x[i]); b = Math.min(b, e.y[i]); c = Math.max(c, e.x[i]); d = Math.max(d, e.y[i]); } const w = e.hw + 2; return { e, a: a - w, b: b - w, c: c + w, d: d + w }; });
  t.lamps.forEach((p, n) => { if (p.k !== 1) return; const x = t.ox + p.x, y = t.oy + p.y; for (const { e, a, b, c, d } of roads) if (x >= a && x <= c && y >= b && y <= d) for (let i = 1; i < e.x.length; i++) {
    const dx = e.x[i] - e.x[i - 1], dy = e.y[i] - e.y[i - 1], u = Math.max(0, Math.min(1, ((x - e.x[i - 1]) * dx + (y - e.y[i - 1]) * dy) / (dx * dx + dy * dy || 1))); if (Math.abs(Math.hypot(e.x[i - 1] + dx * u - x, e.y[i - 1] + dy * u - y) - e.hw - 1) < .6) { r[n] = 1; return; } } });
  return r;
}

const FIELD = /* glsl */`if ( spotLight.color.b < 0.0 ) {
				vec2 fu = abs( spotLightCoord.xy - 0.5 ); float fm = length( spotColor.rgb );
				float fh = cameraPosition.y + dot( geometryPosition, viewMatrix[ 1 ].xyz ) - spotColor.a; /* metres above the foot of the lamps */
				float fk = fm * ( 1.0 - smoothstep( 0.42, 0.5, max( fu.x, fu.y ) ) ) * ( 1.0 - 0.5 * clamp( ( fh - 5.0 ) / 4.0, 0.0, 1.0 ) - 0.5 * clamp( ( fh - 9.0 ) / 9.0, 0.0, 1.0 ) );
				directLight.visible = fk > 0.0001; directLight.color = vec3( spotLight.color.rg, - spotLight.color.b ) * fk;
				if ( directLight.visible ) {
					directLight.direction = normalize( mat3( viewMatrix ) * spotColor.rgb );
					/* the low tier: matt light only, no gloss from the lamps. decay is free for this, the light has no distance */
					if ( spotLight.decay > 1.5 ) { reflectedLight.directDiffuse += saturate( dot( geometryNormal, directLight.direction ) ) * directLight.color * BRDF_Lambert( material.diffuseColor ); directLight.visible = false; }
				}
			} else directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;`;
{ const chunk = THREE.ShaderChunk as Record<string, string>, a = 'directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;';
  if (!chunk.lights_fragment_begin.includes('spotLight.color.b < 0.0')) { if (!chunk.lights_fragment_begin.includes(a)) throw new Error('three.js changed its light shader'); const t = chunk.lights_fragment_begin.replace(a, FIELD), i = t.indexOf('spotLight.color.b < 0.0'), c = 'RE_Direct( directLight,', j = t.indexOf(c, i); if (j < 0) throw new Error('three.js changed its light shader');
    chunk.lights_fragment_begin = t.slice(0, j) + 'if ( directLight.visible ) ' + t.slice(j); } } // a spot light that does not reach a place costs nothing there: three.js shades it all the same

const A = new THREE.Vector4(), h16 = THREE.DataUtils.toHalfFloat;

export class LampField {
  /** Add it and its target to the scene. Its strength is 0 by day, so the count of lights never changes and no shader is built again at dusk. */
  readonly light = new THREE.SpotLight(0xffffff, 0, 0, Math.atan(SIDE / 2 / HIGH), 0, 0);
  private sum = new Float32Array(N * N * 5); private px = new Uint16Array(N * N * 4); private tex = new THREE.DataTexture(this.px, N, N, THREE.RGBAFormat, THREE.HalfFloatType);
  /** Share of motorway masts near the car, and the colour that follows it: warm in the streets, nearly white on a motorway. */ private white = 0; private now = 0;
  private cx = 1e9; private cy = 1e9; private seen = -1; private wait = 0;
  /** Lamps in the picture, for the tests and the debug view. */ count = 0;
  constructor() { const t = this.tex; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.generateMipmaps = false; t.needsUpdate = true; this.light.map = t; this.light.color.setRGB(1, .78, -.5); this.light.shadow.camera.far = HIGH * 3; }

  /**
   * x, y: the car in the world (east, north). tiles: what is loaded. ox, oy: the origin of the scene. level: 0 by day up to 1 at night.
   * The picture is drawn again when the car has left the middle by 10 m, when tiles came or went, and every two seconds.
   */
  update(x: number, y: number, tiles: Tile[], ox: number, oy: number, level: number, dt: number) {
    this.light.intensity = 1.25 * level; if (level < .02) return; this.now += (this.white - this.now) * Math.min(1, dt * .8); this.light.color.setRGB(1, .78 + .16 * this.now, -(.5 + .35 * this.now));
    const gx = Math.round(x / STEP) * STEP, gy = Math.round(y / STEP) * STEP; this.wait -= dt;
    if (gx === this.cx && gy === this.cy && this.seen === tiles.length && this.wait > 0) return; this.cx = gx; this.cy = gy; this.seen = tiles.length; this.wait = 2;
    // the lamps near the middle and the height of their feet
    const l: number[] = []; let foot = 0, all = .001, masts = 0;
    for (const t of tiles) { const f = fast(t); for (let q = 0; q < f.length; q++) { const p = t.lamps[q], R = SIDE / 2 + (f[q] ? UP[1] * FAST_WIDE * REACH : 40), arm = p.k < 2 ? ARM : 0, wx = t.ox + p.x + Math.cos(p.h) * arm, wy = t.oy + p.y + Math.sin(p.h) * arm; if (Math.abs(wx - gx) > R || Math.abs(wy - gy) > R) continue; const z = terrainAt(t, p.x, p.y) + p.o, near = Math.max(0, 1 - Math.hypot(wx - x, wy - y) / 70); all += near; if (f[q]) masts += near; l.push(wx - ox, z, -(wy - oy), (UP[p.k] ?? 7) * (f[q] ? FAST_WIDE : WIDE), f[q] ? FAST : 1); foot += z; } }
    this.white = masts / all; const n = this.count = l.length / 5; foot = n ? foot / n : 0;
    const L = this.light, cx = gx - ox, cz = -(gy - oy); L.position.set(cx, foot + HIGH, cz); L.target.position.set(cx, foot, cz); L.updateMatrixWorld(); L.target.updateMatrixWorld(); L.shadow.updateMatrices(L);
    // where a place on the ground lies in the picture: three.js decides how the picture is turned, so ask its matrix
    const uv = (wx: number, wz: number) => { A.set(wx, foot, wz, 1).applyMatrix4(L.shadow.matrix); return [A.x / A.w, A.y / A.w]; }, c = uv(cx, cz), ex = uv(cx + 1, cz), ez = uv(cx, cz + 1);
    const ux = ex[0] - c[0], vx = ex[1] - c[1], uz = ez[0] - c[0], vz = ez[1] - c[1], det = ux * vz - uz * vx, S = this.sum; S.fill(0); if (Math.abs(det) < 1e-12) return;
    const per = Math.hypot(ux, vx) * N; // texels per metre
    for (let i = 0; i < n; i++) {
      const lx = l[i * 5], lf = l[i * 5 + 1], lz = l[i * 5 + 2], a = l[i * 5 + 3], power = l[i * 5 + 4], reach = a * REACH, pu = (c[0] + (lx - cx) * ux + (lz - cz) * uz) * N, pv = (c[1] + (lx - cx) * vx + (lz - cz) * vz) * N, r = reach * per;
      for (let j = Math.max(0, Math.floor(pv - r)); j <= Math.min(N - 1, Math.ceil(pv + r)); j++) for (let k = Math.max(0, Math.floor(pu - r)); k <= Math.min(N - 1, Math.ceil(pu + r)); k++) {
        const du = (k + .5) / N - c[0], dv = (j + .5) / N - c[1], dx = lx - (cx + (du * vz - dv * uz) / det), dz = lz - (cz + (dv * ux - du * vx) / det), d2 = dx * dx + dz * dz, e = 1 - d2 / (reach * reach); if (e <= 0) continue;
        // a lamp at the height a over the ground: under it the light is 1 and comes from above, further out it is weaker and comes from the side
        const s2 = d2 + a * a, w = power * a * a / (s2 * Math.sqrt(s2)) * e * e, o = (j * N + k) * 5; S[o] += dx * w; S[o + 1] += a * w; S[o + 2] += dz * w; S[o + 3] += w * lf; S[o + 4] += w;
      }
    }
    const P = this.px, hf = h16(foot); for (let i = 0; i < N * N; i++) { const o = i * 5, q = i * 4, w = S[o + 4]; if (w > 0) { P[q] = h16(S[o]); P[q + 1] = h16(S[o + 1]); P[q + 2] = h16(S[o + 2]); P[q + 3] = h16(S[o + 3] / w); } else { P[q] = P[q + 1] = P[q + 2] = 0; P[q + 3] = hf; } }
    this.tex.needsUpdate = true;
  }
  dispose() { this.tex.dispose(); }
}
