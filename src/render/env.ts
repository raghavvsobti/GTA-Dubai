import * as THREE from 'three';

/** One set of uniforms drives day, night and weather for every world material. uSunDir points at the sun, uFogSun is the extra haze colour looking into it. */
export const env = { uNight: { value: 0 }, uWet: { value: 0 }, /** drops that fall now */ uRain: { value: 0 }, uTime: { value: 0 }, /** red and blue of every light bar now, see police/flash.ts */ uBeacon: { value: new THREE.Vector2() }, uDust: { value: 0 }, uFar: { value: 2600 }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uFogSun: { value: new THREE.Color(0, 0, 0) }, /** The haze, always linear. The fogColor of three.js is in screen colours when a tier draws straight to the canvas, and far towers turned white at night there. */ uFogC: { value: new THREE.Color(0, 0, 0) } };
