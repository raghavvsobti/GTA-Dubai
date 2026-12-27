/** Use and weather on street furniture: sand and splashes near the ground, faint streaks where water ran down. Worked out from the place on the prop, so it needs no texture. */
export const WEAR_VERTEX = 'varying vec4 vWear;\n';
export const WEAR_BEGIN = '\n      vWear = vec4( position, aGlow < 0.5 ? 1.0 : 0.0 );';
export const WEAR_HEAD = /* glsl */`varying vec4 vWear; float gWear = 0.0;
float wHash( vec3 p ) { p = fract( p * vec3( .1031, .11369, .13787 ) ); p += dot( p, p.yzx + 19.19 ); return fract( ( p.x + p.y ) * p.z ); }
float wNoise( vec3 p ) { vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3. - 2. * f ); vec2 e = vec2( 0., 1. ); return mix( mix( mix( wHash( i ), wHash( i + e.yxx ), f.x ), mix( wHash( i + e.xyx ), wHash( i + e.yyx ), f.x ), f.y ), mix( mix( wHash( i + e.xxy ), wHash( i + e.yxy ), f.x ), mix( wHash( i + e.xyy ), wHash( i + 1. ), f.x ), f.y ), f.z ); }
`;
/** After the colour is known: gWear = share of dust, it also takes the gloss away. */
export const WEAR_COLOUR = /* glsl */`
{ vec3 q = vWear.xyz; float fade = 1. / ( 1. + length( fwidth( q ) ) * 40. ), low = smoothstep( .85, .02, q.y ), run = wNoise( vec3( q.x * 16., q.y * .8, q.z * 16. ) );
gWear = vWear.w * clamp( low * ( .18 + .55 * wNoise( q * 7. ) ) + .20 * smoothstep( .52, .86, run ) * fade, 0., .62 ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .30, .24, .17 ) * ( .45 + .55 * max( diffuseColor.r, .25 ) ), gWear ); }`;
