/** FIREWORKS: a ball of coloured stars where a shot ends. One draw call, made and warmed when the code goes on. */
import * as THREE from 'three';
import type { Scene3 } from '../scene';

const SLOTS = 10, STARS = 70, LAST = 1.7;
export class Fireworks {
  private o: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>; private at = Array.from({ length: SLOTS }, () => new THREE.Vector4(0, 0, 0, -1)); private src = Array.from({ length: SLOTS }, () => ({ x: 0, y: 0, z: 0 })); private hue: number[] = Array(SLOTS).fill(0); private next = 0;
  constructor(private s: Scene3) {
    const n = SLOTS * STARS, id = new Float32Array(n * 4), g = new THREE.BufferGeometry(); let a = 11; const rnd = () => (a = (a * 16807) % 2147483647) / 2147483647; for (let i = 0; i < n; i++) id.set([Math.floor(i / STARS), rnd(), rnd(), rnd()], i * 4);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aId', new THREE.BufferAttribute(id, 4));
    this.o = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uAt: { value: this.at }, uHue: { value: this.hue }, uH: { value: 600 } },
      vertexShader: `attribute vec4 aId;uniform vec4 uAt[${SLOTS}];uniform float uHue[${SLOTS}],uH;varying vec4 vC;
void main(){ int i=int(aId.x+.5); vec4 a=uAt[i]; float t=a.w; vC=vec4(0.); gl_PointSize=0.; gl_Position=vec4(2.,2.,2.,1.); if(t<0.||t>${LAST})return; float z=aId.y*2.-1.,w=aId.z*6.2832,r=sqrt(1.-z*z),k=t/${LAST}; vec3 d=vec3(r*cos(w),z,r*sin(w))*(aId.w<.3?.45:.92+.16*aId.w);
 vec3 p=a.xyz+d*3.6*(1.-exp(-t*3.2))-vec3(0.,1.1*t*t,0.); vec4 v=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; gl_PointSize=clamp(uH*.11*(1.-k*.6)/-v.z,1.5,26.); float h=uHue[i]+(aId.w<.3?.45:0.); vec3 c=clamp(abs(fract(h+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.); c=mix(vec3(1.),c,.35+.6*smoothstep(0.,.3,k)); float tw=k>.55?.45+.55*sin(t*40.+aId.y*60.):1.; vC=vec4(c*2.6,(1.-k*k)*tw); }`,
      fragmentShader: `varying vec4 vC;void main(){ float r=length(gl_PointCoord-.5)*2.; if(r>1.)discard; gl_FragColor=vec4(vC.rgb*(.5+.9*smoothstep(.5,0.,r)),vC.a*pow(1.-r,1.4));
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` })); this.o.frustumCulled = false; this.o.renderOrder = 12; this.o.name = 'cheat-fireworks'; s.scene.add(this.o); void s.renderer.compileAsync(this.o, s.camera, s.scene).catch(() => {}).then(() => { this.o.visible = false; });
  }
  burst(x: number, y: number, z: number) { const i = this.next = (this.next + 1) % SLOTS; this.src[i] = { x, y, z }; this.at[i].w = 0; this.hue[i] = Math.random(); this.o.visible = true; }
  update(dt: number) { if (!this.o.visible) return; let any = false; this.o.material.uniforms.uH.value = this.s.view.y; for (let i = 0; i < SLOTS; i++) { const a = this.at[i]; if (a.w < 0) continue; const t = a.w + dt, q = this.src[i]; this.s.p(q.x, q.y, q.z, V); a.set(V.x, V.y, V.z, t > LAST ? -1 : t); any ||= t <= LAST; } this.o.visible = any; }
}
const V = new THREE.Vector3();
