/** Snow that falls, for the code SNOWDUBAI: points with a small shader of their own. It is made when the code goes on, no other shader knows of it. */
import * as THREE from 'three';
import { env } from '../env';
import type { Scene3 } from '../scene';
import { skyU } from '../sky';

const MANY = { low: 3000, medium: 5000, high: 7000, ultra: 9000 } as const;
export class Flakes {
  private o: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>; private go = new THREE.Vector3(); /** 0 to 1 */ amount = 0;
  constructor(private s: Scene3) {
    const n = MANY[s.tier.name], g = new THREE.BufferGeometry(), seed = new Float32Array(n * 4); let a = 5; const rnd = () => (a = (a * 16807) % 2147483647) / 2147483647; for (let i = 0; i < n * 4; i++) seed[i] = rnd(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
    this.o = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: env.uTime, uNight: env.uNight, uHor: skyU.uHor, uGo: { value: this.go }, uAmt: { value: 0 }, uH: { value: 600 } },
      vertexShader: `attribute vec4 aSeed;uniform vec3 uGo;uniform float uTime,uAmt,uH;varying float vA;
void main(){ vec3 box=vec3(26.,13.,26.),c=cameraPosition; vec3 p=mod(aSeed.xyz*box+uGo*(.8+.4*aSeed.w)-c,box)-box*.5+c; p.x+=sin(uTime*(.7+aSeed.w)+aSeed.x*40.)*.22; p.z+=cos(uTime*(.6+aSeed.w)+aSeed.z*40.)*.22; vec4 v=viewMatrix*vec4(p,1.); float d=length(v.xyz); gl_Position=projectionMatrix*v; gl_PointSize=clamp(uH*(.034+.044*aSeed.w*aSeed.w)*projectionMatrix[1][1]*.5/max(-v.z,.1),2.2,26.); vA=uAmt*smoothstep(13.,9.,d)*smoothstep(.6,1.8,d); }`,
      fragmentShader: `uniform vec3 uHor;uniform float uNight;varying float vA;void main(){ float r=length(gl_PointCoord-.5)*2.; if(r>1.||vA<.01)discard; gl_FragColor=vec4(mix(uHor*1.2+.45,vec3(.30,.33,.40),uNight*.8),vA*smoothstep(1.,.35,r)*.92);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` })); this.o.frustumCulled = false; this.o.renderOrder = 9; this.o.name = 'cheat-snow'; s.scene.add(this.o);
  }
  update(dt: number) { const g = this.go; g.x = (g.x + dt * .7) % 5200; g.y = (g.y - dt * 1.15) % 5200; g.z = (g.z + dt * .3) % 5200; const u = this.o.material.uniforms; u.uAmt.value = this.amount; u.uH.value = this.s.view.y; this.o.visible = this.amount > .02; }
}
