import * as THREE from 'three';
import { BASE, COVER } from './clouds';

/** Shadow rings around the car: half width, look-ahead, bias, normal bias, blur in texels, frames between redraws. */
const RINGS = [
  { r: 24, ahead: 13, bias: .035, nb: .018, blur: 2.2, every: 1 },
  { r: 105, ahead: 55, bias: .12, nb: .07, blur: 1.5, every: 2 },
  { r: 620, ahead: 260, bias: .7, nb: .45, blur: 1.3, every: 14 },
] as const;
/** Metres from the middle where the last shadow ends. */ export const WIDEST = RINGS[2].r;
const DEPTH = 3200;
/** Buildings and bridges also draw into the widest ring. Lamps, cars and trees do not. */
export const BIG_SHADOW = 3;

/** The three rings act as one sun: a pixel takes the sharpest ring that covers it and fades into the next one at its edge. */
const RING_GLSL = /* glsl */`
#if ( NUM_DIR_LIGHTS == 3 ) && defined( RE_Direct ) && defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS == 3 )
{
  getDirectionalLightInfo( directionalLights[ 0 ], directLight );
  /* Shadows of the clouds. The other two lights carry numbers: where a point of this light ray meets the cloud layer. */
  if ( directionalLightShadows[ 1 ].shadowIntensity > .01 ) { vec3 cs = vec3( vDirectionalShadowCoord[ 2 ].xy, 1. ); directLight.color *= 1. - directionalLightShadows[ 1 ].shadowIntensity * cloudAt( vec2( dot( directionalLights[ 1 ].color, cs ), dot( directionalLights[ 2 ].color, cs ) ), directionalLightShadows[ 0 ].shadowIntensity ); }
  if ( receiveShadow ) {
    vec3 ra = abs( vDirectionalShadowCoord[ 0 ].xyz * 2. - 1. ), rb = abs( vDirectionalShadowCoord[ 1 ].xyz * 2. - 1. ), rc = abs( vDirectionalShadowCoord[ 2 ].xyz * 2. - 1. );
    float ea = 1. - smoothstep( .86, .98, max( ra.x, ra.y ) ), eb = 1. - smoothstep( .88, .98, max( rb.x, rb.y ) ), ec = 1. - smoothstep( .85, .98, max( rc.x, rc.y ) ), sh = 1.;
    #define RING( k ) getShadow( directionalShadowMap[ k ], directionalLightShadows[ k ].shadowMapSize, 1., directionalLightShadows[ k ].shadowBias, directionalLightShadows[ k ].shadowRadius, vDirectionalShadowCoord[ k ] )
    if ( ea < 1. ) { if ( eb < 1. ) sh = ec > 0. ? mix( 1., RING( 2 ), ec ) : 1.; if ( eb > 0. ) sh = mix( sh, RING( 1 ), eb ); }
    if ( ea > 0. ) sh = mix( sh, RING( 0 ), ea );
    directLight.color *= sh;
  }
  RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
}
#elif ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )`;
const chunk = THREE.ShaderChunk as Record<string, string>;
if (!chunk.lights_fragment_begin.includes('RING(')) {
  const a = '#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )'; if (!chunk.lights_fragment_begin.includes(a)) throw new Error('three.js changed its light shader');
  chunk.lights_fragment_begin = chunk.lights_fragment_begin.replace(a, RING_GLSL);
  chunk.lights_pars_begin += `\n#if ( NUM_DIR_LIGHTS == 3 ) && defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS == 3 )\n${COVER}\n#endif\n`;
}

/** Sun or moon with three shadow rings. */
export class Sun {
  readonly lights = RINGS.map(() => new THREE.DirectionalLight(0xffffff, 0)); private frame = 0; private dirty = true; /** Frames until a ring is drawn out of its turn, -1 for none. */ private due = [-1, -1, -1]; private on = false; private last = new THREE.Vector3();
  private X = new THREE.Vector3(); private Y = new THREE.Vector3(); private C = new THREE.Vector3();
  constructor(scene: THREE.Scene) {
    this.lights.forEach((l, i) => { const g = RINGS[i], s = l.shadow, c = s.camera; scene.add(l, l.target); c.left = c.bottom = -g.r; c.right = c.top = g.r; c.near = 1; c.far = DEPTH; s.bias = -g.bias / DEPTH; s.normalBias = g.nb; s.radius = g.blur; s.autoUpdate = false; if (i === 2) c.layers.set(BIG_SHADOW); });
  }
  set(color: THREE.Color, intensity: number) { const l = this.lights[0]; l.color.copy(color); l.intensity = intensity; }
  get shaded() { return this.on; }
  get color() { return this.lights[0].color; }
  /** size 0 turns shadows off. The other two lights then rest, so only one lights the world. */
  tier(size: number) { this.on = size > 0; this.lights.forEach((l, i) => { l.castShadow = this.on; l.visible = this.on || !i; const n = i === 2 ? Math.min(size, 2048) : size; if (size && l.shadow.mapSize.x !== n) { l.shadow.mapSize.set(n, n); l.shadow.map?.dispose(); l.shadow.map = null; } }); this.dirty = true; }
  /** A car that stands on the terrace over the city: only the sharpest ring has something that moves, the wide ones are drawn anew now and then. */ rest = false; /** one of the two wide rings is drawn in this picture */ wide = true;
  /** Redraw all rings in the next frame: after a moved origin or a jump of the clock. */
  touch() { this.dirty = true; }
  /** Redraw all rings, one in each of the next frames: after a new tile or a small step of the sun. The sharpest is the first. */
  soon() { for (let i = 0; i < 3; i++) this.due[i] = i; }
  /** at is the car in render space, (fx, fz) its heading times speed look-ahead. */
  update(at: THREE.Vector3, fx: number, fz: number, dir: THREE.Vector3, sky: { cover: number; dark: number; moved: THREE.Vector2; ox: number; oy: number } | null = null) {
    const step = dir.distanceToSquared(this.last); if (step > 1e-7) { this.last.copy(dir); if (step > 1e-4) this.dirty = true; else this.soon(); } const f = this.frame++, n = Math.hypot(fx, fz) || 1;
    this.X.set(0, 1, 0).cross(dir).normalize(); this.Y.copy(dir).cross(this.X);
    this.lights.forEach((l, i) => {
      const g = RINGS[i]; const own = this.due[i]-- === 0; if (this.on && !this.dirty && !own && f % (this.rest && i ? 30 * i : g.every) !== i % g.every) return; if (this.due[i] < 0 || this.dirty) this.due[i] = -1; const k = Math.min(1, n / 20);
      this.C.set(at.x + fx / n * g.ahead * k, at.y, at.z + fz / n * g.ahead * k);
      // Move in whole texels, so edges do not crawl.
      const t = 2 * g.r / l.shadow.mapSize.x, x = this.C.dot(this.X), y = this.C.dot(this.Y); this.C.addScaledVector(this.X, Math.round(x / t) * t - x).addScaledVector(this.Y, Math.round(y / t) * t - y);
      l.target.position.copy(this.C); l.position.copy(this.C).addScaledVector(dir, DEPTH * .55); l.updateMatrixWorld(); l.target.updateMatrixWorld(); l.shadow.needsUpdate = true;
    });
    this.dirty = false; const [l0, l1, l2] = this.lights; this.wide = l1.shadow.needsUpdate || l2.shadow.needsUpdate; l1.intensity = l2.intensity = 1; l0.shadow.intensity = sky?.cover ?? 0; l1.shadow.intensity = sky ? sky.dark * Math.min(1, Math.max(0, dir.y * 9 - .5)) : 0; if (!sky) return;
    // From the frame of the widest ring to the height of the clouds: q = X u + Y v along the light, then up the ray.
    const c = l2.target.position, X = this.X, Y = this.Y, R = 2 * RINGS[2].r, up = 1 / Math.max(.14, dir.y), w = (BASE + 200 - c.y) * up, k = Y.y * up, row = (o: number, x: number, y: number, d: number) => { const a = x * R, b = (y - d * k) * R; return [a, b, o + d * w - (a + b) / 2] as const; };
    const e = row(c.x + sky.ox - sky.moved.x, X.x, Y.x, dir.x), s = row(c.z - sky.oy - sky.moved.y, X.z, Y.z, dir.z); l1.color.setRGB(...e); l2.color.setRGB(...s);
  }
}
