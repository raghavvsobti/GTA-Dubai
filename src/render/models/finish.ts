/** The last touch of the player's car: how bright its paint may be, what glass lets through from outside, the light over the number plate. */
import * as THREE from 'three';

/**
 * Colour of the base coat. White paint in the sun gives back a little more than half of the light once its clear coat has taken its part.
 * The colours of the menu are screen colours and went far over that: creases, seams and shade of a white car drowned in plain white.
 */
export function baseCoat(colour: string): THREE.Color {
  const c = new THREE.Color(colour), l = .2126 * c.r + .7152 * c.g + .0722 * c.b, top = .38, k = l > top ? (top + (l - top) * .2) / l : 1; return c.multiplyScalar(k);
}

/**
 * Glass seen from outside: two surfaces reflect, so a pane throws back twice as much sky as one layer, and at a slant much more.
 * Behind it seats and headrests get the light that falls through all windows, see `cabin` in materials.ts. OUTSIDE = its strength beside the view from the seat.
 */
export const GLASS_IOR = 1.78, OUTSIDE = 1.3;

/** Two small lamps light the plate at the back as soon as the car has its lights on. The front plate lies in the same mesh and stays dark. */
export function plateMaterial(map: THREE.Texture | null, bump: THREE.Texture | null): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial({ map, bumpMap: bump, bumpScale: 1.6, roughness: .42, clearcoat: .5, clearcoatRoughness: .2 }), on = { value: 0 }; m.userData.light = on;
  m.onBeforeCompile = s => {
    s.uniforms.uPlate = on; s.vertexShader = 'varying vec3 vPl;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vPl = vec3( position.x, uv );');
    s.fragmentShader = 'varying vec3 vPl;uniform float uPlate;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n if ( vPl.x < 0. ) { vec2 q = vec2( abs( abs( vPl.y - .5 ) - .17 ) * 2.6, 1.05 - vPl.z ); totalEmissiveRadiance += diffuseColor.rgb * vec3( 1., .93, .82 ) * uPlate * ( .10 + .30 / ( 1. + dot( q, q ) * 5. ) ); }');
  };
  m.customProgramCacheKey = () => 'ddPlate'; return m;
}
export function plateLight(plates: THREE.Object3D | undefined, on: boolean) { const l = ((plates as THREE.Mesh | undefined)?.material as THREE.Material | undefined)?.userData.light as { value: number } | undefined; if (l) l.value = on ? 1 : 0; }

/**
 * What clear coat shows of a street. f0 = share of the light that lacquer throws back when you look straight at it. Real lacquer has .04, but a screen has no glare and
 * no two eyes, so it gets a little more. The own colour has to win except at flat angles: with .16 a red car turned pink under the sky. sky = gain of the open sky, line = what is left in the dark line of the horizon, road = what is left under it,
 * edge = how much darker a metallic base gets at a flat angle.
 */
export const gloss = { uGloss: { value: new THREE.Vector4(.07, 1.35, .30, .55) }, uEdge: { value: .6 }, /** light of shops and street lamps on the shoulder at night: night times town, set by the scene */ uCity: { value: 0 } };
/**
 * The invented street slides past with the way driven: the way is added to the angle a. Never multiply it with r: a kilometre from the origin that packs 25 roofs into 60 degrees, and they show as white teeth and stripes on every car.
 */
/** For GLSL after `lights_fragment_maps`. r = mirrored direction in the world, live = 1 when the picture of the street is a real one (probe.ts), else roofs are drawn into the open sky. */
export const STREET = /* glsl */`uniform vec4 uGloss; uniform float uLive;
float ddStreet( vec3 r ) {
	float a = atan( r.z, r.x ) + ( cameraPosition.x + cameraPosition.z ) * .015, h = .17 + .09 * sin( a * 3. + 1. ) + .05 * sin( a * 7.3 ), y = r.y;
	float open = smoothstep( h - .09, h + .13, y ), sky = mix( mix( .46, uGloss.y, open ), mix( 1., uGloss.y, smoothstep( .12, .5, y ) ), uLive );
	float k = mix( uGloss.w + .35 * smoothstep( -.75, -.12, y ), sky, smoothstep( -.02, .03, y ) );
	return k * mix( uGloss.z, 1., smoothstep( .015, .085, abs( y + .015 ) ) );
}
`;
/** Lit shop fronts and lamps along a street at night, as lacquer shows them: a warm band above the horizon that breaks up into single lights. */
export const CITY = /* glsl */`uniform float uCity;
vec3 ddCity( vec3 r ) {
	float a = atan( r.z, r.x ) + ( cameraPosition.x + cameraPosition.z ) * .015, y = r.y, shop = smoothstep( .0, .10, y ) * smoothstep( .42, .16, y ), lamp = exp( -pow( ( y - .56 ) / .13, 2. ) ) * pow( .5 + .5 * sin( a * 3.7 + sin( a * 1.3 ) ), 3. );
	return uCity * ( vec3( 1., .80, .56 ) * shop * ( .7 + .3 * sin( a * 3. + 2. ) ) + vec3( 1., .84, .62 ) * 1.3 * lamp );
}
`;
/**
 * How far lacquer blurs the street. Gaps of sky between houses turn into drips and bars on a car, so the picture loses its detail towards the horizon and below it, on tight bends and near the ground.
 * Open sky and the light on roof and shoulder stay sharp. c = bend in 1/m, y = height on the car, r = height of the mirrored direction.
 */
export const BEND = 'float ddBend( float c, float y, float r ) { return min( .55, .16 * smoothstep( 1.5, 7., c ) + .22 * smoothstep( 1.02, .72, y ) + .30 * smoothstep( .55, .12, r ) ); }\n';
/** Puts the live picture of the street, or the open sky, into paint. */
export function setLive(m: THREE.Material, on: boolean) { const l = m.userData.live as { value: number } | undefined; if (l) l.value = on ? 1 : 0; }
