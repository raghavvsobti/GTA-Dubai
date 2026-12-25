import * as THREE from 'three';
import { env } from '../materials';

/** Sand that flies from the wheels: grains on a curve and soft dust that hangs in the light. One draw call, the graphics chip moves everything. */
export class Spray {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>; private a: THREE.InstancedBufferAttribute; private v: THREE.InstancedBufferAttribute; private next = 0; private from = 1e9; private to = -1; private t = 0; private seed = 1;
  constructor(readonly n: number) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4).fill(-99), 4); this.v = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); for (const q of [this.a, this.v]) q.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aP', this.a); g.setAttribute('aV', this.v); g.instanceCount = n;
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uT: { value: 0 }, uSun: { value: new THREE.Color() }, uSky: { value: new THREE.Color() }, uSunDir: env.uSunDir }, fog: true,
      vertexShader: /* glsl */`#include <common>
#include <fog_pars_vertex>
attribute vec4 aP,aV;uniform float uT;varying vec2 vQ;varying vec3 vC;varying float vA,vS;
void main(){ float age=uT-aP.w,s=aV.w,grain=step(s,.62),life=mix(1.5+1.6*fract(s*7.),.5+.6*fract(s*13.),grain); vQ=position.xy;vS=s;
 if(age<0.||age>life){gl_Position=vec4(0.,0.,-9.,1.);vA=0.;vC=vec3(0.);return;} float u=age/life; vec3 p=aP.xyz;
 if(grain>.5) p+=aV.xyz*age+vec3(0.,-4.9*age*age,0.); else { float k=(1.-exp(-age*2.6))/2.6; p+=aV.xyz*k*.8+vec3(.9,.25,.5)*age*(.5+fract(s*31.)); }
 vec4 mv=viewMatrix*modelMatrix*vec4(p,1.); float size=mix(.14+1.15*sqrt(u)*(.7+.6*fract(s*17.)),.010+.016*fract(s*23.),grain);
 if(grain>.5){ vec3 q=(viewMatrix*vec4(aV.xyz+vec3(0.,-9.8*age,0.),0.)).xyz; vec2 d=normalize(q.xy+1e-4); mv.xy+=d*position.y*size*3.2+vec2(-d.y,d.x)*position.x*size; } else { float a=s*40.+age*(fract(s*51.)-.5); mat2 r=mat2(cos(a),sin(a),-sin(a),cos(a)); mv.xy+=r*position.xy*size; }
 vA=mix(.20*smoothstep(0.,.08,u)*pow(1.-u,1.6),.85*(1.-u*u),grain); vC=vec3(grain,u,0.); vec4 mvPosition=mv; gl_Position=projectionMatrix*mv;
 #include <fog_vertex>
}`,
      fragmentShader: /* glsl */`#include <common>
#include <fog_pars_fragment>
uniform vec3 uSun,uSky,uSunDir;varying vec2 vQ;varying vec3 vC;varying float vA,vS;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){ float r=length(vQ);if(r>1.)discard; vec3 V=normalize((vec4(0.,0.,1.,0.)*viewMatrix).xyz); float to=max(dot(-V,uSunDir),0.); vec3 lit=vec3(.47,.29,.165)*(uSky*1.1+uSun*(.24+.9*pow(to,3.)+1.9*pow(to,14.)));
 float a=vA; if(vC.x<.5){ float m=n(vQ*2.1+vS*90.)*.6+n(vQ*5.3+vS*37.)*.4; a*=smoothstep(1.,.15,r+(m-.5)*.9)*(.55+.9*m); } gl_FragColor=vec4(lit,a);
 #include <fog_fragment>
}` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6;
  }
  private rnd() { this.seed = Math.imul(this.seed, 1664525) + 1013904223 | 0; return (this.seed >>> 0) / 4294967296; }
  /** n pieces from a place in the space of the mesh, with a main direction and a spread. dust = share of soft dust. */
  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, spread: number, n: number, dust = .35) {
    for (; n > 0; n--) { if (n < 1 && this.rnd() > n) return; const i = this.next, r = () => (this.rnd() + this.rnd() - 1) * spread, w = .55 + this.rnd() * .6; this.next = (i + 1) % this.n; this.a.setXYZW(i, x + r() * .07, y + this.rnd() * .06, z + r() * .07, this.t - this.rnd() * .03); this.v.setXYZW(i, vx * w + r(), Math.max(.2, vy * w + r() * .7), vz * w + r(), this.rnd() < dust ? .63 + this.rnd() * .36 : this.rnd() * .61); this.from = Math.min(this.from, i); this.to = Math.max(this.to, i); }
  }
  step(dt: number, sun: THREE.Color, sky: THREE.Color) {
    this.t += dt; const u = this.mesh.material.uniforms; u.uT.value = this.t; (u.uSun.value as THREE.Color).copy(sun); (u.uSky.value as THREE.Color).copy(sky);
    if (this.to >= this.from) { for (const q of [this.a, this.v]) { q.clearUpdateRanges(); q.addUpdateRange(this.from * 4, (this.to - this.from + 1) * 4); q.needsUpdate = true; } this.from = 1e9; this.to = -1; }
  }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
