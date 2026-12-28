import * as THREE from 'three';
import { env } from '../env';
import { FAN, HUB } from './places';

/** Helicopter: colours and baked shade at the corners, the rotors turn in the shader, so the whole of it is one draw call. */
export function airMaterial(): THREE.MeshStandardMaterial {
  const m = kitMaterial(), was = m.onBeforeCompile, f = (n: number) => n.toFixed(3);
  m.onBeforeCompile = (s, r) => {
    was(s, r); Object.assign(s.uniforms, { uTime: env.uTime, uBeacon: env.uBeacon, uNight: env.uNight });
    s.vertexShader = 'attribute float aPart;uniform float uTime;varying float vP;\n' + s.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
vP=floor(aPart+.5);float an=vP==1.?mod(uTime*38.,6.28319):vP==2.?mod(uTime*61.,6.28319):0.;float ca=cos(an),sa=sin(an);if(vP==1.)objectNormal.xz=mat2(ca,-sa,sa,ca)*objectNormal.xz;else if(vP==2.)objectNormal.xy=mat2(ca,sa,-sa,ca)*objectNormal.xy;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
if(vP==1.)transformed.xz=vec2(${f(HUB[0])},${f(HUB[2])})+mat2(ca,-sa,sa,ca)*(transformed.xz-vec2(${f(HUB[0])},${f(HUB[2])}));else if(vP==2.)transformed.xy=vec2(${f(FAN[0])},${f(FAN[1])})+mat2(ca,sa,-sa,ca)*(transformed.xy-vec2(${f(FAN[0])},${f(FAN[1])}));`);
    s.fragmentShader = 'uniform vec2 uBeacon;uniform float uNight;varying float vP;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif(vP>2.5){float k=vP<3.5?uBeacon.x*7.:vP<4.5?uBeacon.y*7.:vP<7.5?1.5:.3+6.*uNight;totalEmissiveRadiance+=vColor.rgb*k;}');
  };
  m.customProgramCacheKey = () => 'police-air'; return m;
}
/** Things of plastic with the shade that was baked into them. */
export function kitMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, envMapIntensity: 1.2 });
  m.onBeforeCompile = s => {
    s.vertexShader = 'attribute vec3 aORM;varying vec3 vO;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=aORM;');
    s.fragmentShader = 'varying vec3 vO;\n' + s.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor=max(.05,vO.y);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vO.z;').replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=vO.x;reflectedLight.indirectSpecular*=vO.x;');
  };
  m.customProgramCacheKey = () => 'police-kit'; return m;
}
