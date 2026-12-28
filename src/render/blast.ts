/** A blast: flash, fireball, smoke column, a ring of dust on the ground, sparks and pieces of sheet metal. Two shapes, built at load and only drawn while something flies, so the street has no lag and no new light when it happens. */
import * as THREE from 'three';
import { env } from './env';
import { skyU } from './sky';
import type { Scene3 } from './scene';

export const SLOTS = 4; /** seconds until nothing is left */ export const LAST = 9; const PARTS = 30;
const VS = `attribute vec4 aId;uniform vec4 uAt[${SLOTS}];uniform float uAge[${SLOTS}];uniform vec3 uWind;varying vec2 vQ;varying float vT,vA,vKind,vSeed;
void main(){ int i=int(aId.x+.5); vec4 at=uAt[i]; float t=uAge[i],S=at.w,kind=aId.y,u=aId.z,r=aId.w; vKind=kind; vQ=position.xy; vSeed=r*31.+u*7.; vT=0.; vA=0.; gl_Position=vec4(2.,2.,2.,1.); if(t<0.||t>${LAST}.)return; float a=u*6.2832;
 if(kind<.5){ /* ring of dust, flat on the ground */ if(t>1.5)return; float R=S*(1.5+13.*(1.-exp(-t*4.))); vT=t/1.5; vA=(1.-vT)*(1.-vT); vec3 p=vec3(at.x,at.y-.55*S,at.z)+vec3(position.x,0.,position.y)*R; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); return; }
 if(kind<1.5){ /* glow on the ground */ if(t>2.2)return; vT=t/2.2; vA=pow(1.-vT,2.5); vec3 p=vec3(at.x,at.y-.5*S,at.z)+vec3(position.x,0.,position.y)*15.*S; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); return; }
 if(kind<2.5){ /* smoke: a cap and a stem that go with the wind */ float t0=.12+r*.9; if(t<t0)return; float k=t-t0,l=${LAST}.-.5-t0; vT=k/l; float h=(1.-exp(-k*.55))*(3.2+6.5*u)*S, w=(.5+1.7*u)*S*(1.-exp(-k*1.6)); vec3 p=at.xyz+vec3(cos(a*7.)*w,h,sin(a*7.)*w)+uWind*k*k*.09; float s=(.9+1.9*(1.-exp(-k*.8))+r)*S; vA=smoothstep(0.,.25,k)*(1.-vT)*(1.-vT)*.9; vec4 v=viewMatrix*vec4(p,1.); float c=cos(r*6.+k*.25),n=sin(r*6.+k*.25); v.xy+=mat2(c,n,-n,c)*position.xy*s; vA*=smoothstep(.6,2.5,-v.z); gl_Position=projectionMatrix*v; return; }
 if(kind<3.5){ /* fire */ float l=.55+.6*r; if(t>l)return; vT=t/l; float o=1.-exp(-t*7.); vec3 d=normalize(vec3(cos(a*5.),.25+r*1.1,sin(a*5.))); vec3 p=at.xyz+d*(.4+2.5*u)*S*o+vec3(0.,t*t*3.2,0.); float s=(.7+1.7*o)*(1.-.35*vT)*S*(.7+.6*r); vA=1.-smoothstep(.55,1.,vT); vec4 v=viewMatrix*vec4(p,1.); v.xy+=position.xy*s; gl_Position=projectionMatrix*v; return; }
 if(kind<4.5){ /* flash */ if(t>.16)return; vT=t/.16; vA=1.-vT; vec4 v=viewMatrix*vec4(at.xyz,1.); v.xy+=position.xy*(2.+3.5*vT)*S; v.z+=1.5; gl_Position=projectionMatrix*v; return; }
 /* sparks: thin streaks along their way */ float l=.5+.8*r; if(t>l)return; vT=t/l; vec3 d=normalize(vec3(cos(a),.35+r*1.3,sin(a)))*(9.+9.*fract(r*17.))*S; vec3 p=at.xyz+d*t-vec3(0.,4.9*t*t,0.),q=p+(d-vec3(0.,9.8*t,0.))*.045; p.y=max(p.y,at.y-.5*S); q.y=max(q.y,at.y-.5*S); vec4 A=viewMatrix*vec4(p,1.),B=viewMatrix*vec4(q,1.); vec2 n=normalize(vec2(-(B.y-A.y),B.x-A.x)+1e-5); vec4 v=mix(A,B,position.y*.5+.5); v.xy+=n*position.x*.035*S; vA=1.-vT; gl_Position=projectionMatrix*v; }`;
const FS = `uniform vec3 uHor,uZen;uniform float uNight;varying vec2 vQ;varying float vT,vA,vKind,vSeed;
float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float n2(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+1.),f.x),f.y);}
void main(){ float d=length(vQ),a=0.,hide=0.; vec3 col=vec3(0.); vec3 sky=(uZen*.5+uHor*.6)+vec3(.1,.07,.04)*uNight;
 if(vKind<.5){ float e=smoothstep(.62,.9,d)*smoothstep(1.,.92,d); a=e*vA*(.45+.55*n2(vec2(atan(vQ.y,vQ.x)*6.,d*4.)+vSeed)); col=sky*vec3(.8,.7,.56); hide=1.; }
 else if(vKind<1.5){ a=vA*pow(max(0.,1.-d),2.); col=vec3(1.,.42,.1)*(.5+.9*uNight); }
 else if(vKind<2.5){ float n=n2(vQ*1.9+vSeed)*.62+n2(vQ*4.6-vSeed)*.38; a=smoothstep(1.,.25,d+(n-.5)*1.1)*vA; vec3 lit=sky*(.65+.5*vQ.y+.2*n); col=lit*mix(.07,.26,vT)+vec3(1.,.35,.06)*max(0.,.22-vT)*3.*n; hide=1.; }
 else if(vKind<3.5){ float n=n2(vQ*2.2+vSeed+vec2(0.,-vT*2.))*.6+n2(vQ*5.+vSeed)*.4; a=smoothstep(1.,.3,d+(n-.5)*1.2)*vA; float heat=clamp(1.25-d*.8-vT*.95+(n-.5)*.9,0.,1.); col=mix(vec3(.16,.03,.01),vec3(1.,.33,.03),smoothstep(0.,.45,heat)); col=mix(col,vec3(1.,.86,.5),smoothstep(.5,.95,heat))*(1.3+2.4*heat); hide=.75; }
 else if(vKind<4.5){ a=vA*pow(max(0.,1.-d),1.6); col=vec3(1.,.86,.6)*2.4; }
 else { a=vA*(1.-abs(vQ.x)); col=mix(vec3(1.,.35,.05),vec3(1.,.85,.5),1.-vT)*3.; }
 if(a<.004)discard; gl_FragColor=vec4(col*a,a*hide);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
interface Piece { x: number; y: number; z: number; vx: number; vy: number; vz: number; g: number; a: number; b: number; wa: number; wb: number; s: number; t: number }
const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), NONE = new THREE.Matrix4().makeScale(0, 0, 0);
export class BlastShow {
  private mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>; private parts: THREE.InstancedMesh; private at = Array.from({ length: SLOTS }, () => new THREE.Vector4()); private age: number[] = Array(SLOTS).fill(-1); private src = Array.from({ length: SLOTS }, () => ({ x: 0, y: 0, z: 0, s: 1 })); private next = 0; private wind = new THREE.Vector3(); private bits: Piece[] = Array.from({ length: PARTS }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, a: 0, b: 0, wa: 0, wb: 0, s: 1, t: 0 })); private bit = 0;
  constructor(private s: Scene3, low = false) {
    // in the order they are drawn over each other
    const n = low ? [1, 1, 9, 8, 1, 10] : [1, 1, 26, 20, 1, 34], per = n.reduce((a, b) => a + b), id = new Float32Array(SLOTS * per * 4), g = new THREE.InstancedBufferGeometry(); let o = 0, a = 29; const rnd = () => (a = (a * 16807) % 2147483647) / 2147483647;
    for (let e = 0; e < SLOTS; e++) for (let k = 0; k < 6; k++) for (let i = 0; i < n[k]; i++) { id.set([e, k, (i + rnd() * .6) / n[k], rnd()], o); o += 4; }
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aId', new THREE.InstancedBufferAttribute(id, 4)); g.instanceCount = SLOTS * per;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uAt: { value: this.at }, uAge: { value: this.age }, uWind: { value: this.wind }, uNight: env.uNight, uHor: skyU.uHor, uZen: skyU.uZen }, vertexShader: VS, fragmentShader: FS })); this.mesh.name = 'blast'; this.mesh.renderOrder = 11;
    this.parts = new THREE.InstancedMesh(new THREE.BoxGeometry(.62, .035, .42), new THREE.MeshStandardMaterial({ color: 0x1a1816, roughness: .8, metalness: .35 }), PARTS); this.parts.name = 'blast-parts'; for (let i = 0; i < PARTS; i++) this.parts.setMatrixAt(i, NONE); for (const m of [this.mesh, this.parts]) { m.frustumCulled = false; m.visible = false; s.scene.add(m); }
  }
  boom(x: number, y: number, z: number, size: number) {
    const i = this.next = (this.next + 1) % SLOTS, q = this.src[i]; q.x = x; q.y = y; q.z = z; q.s = size; this.age[i] = 0; this.mesh.visible = true; const n = Math.round(9 * Math.min(1, size));
    for (let k = 0; k < n; k++) { const b = this.bits[this.bit = (this.bit + 1) % PARTS], a = Math.random() * 6.28, v = 3 + Math.random() * 7; b.x = x; b.y = y; b.z = z + .3; b.g = z - .75 * size; b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v; b.vz = 5 + Math.random() * 7; b.a = Math.random() * 6; b.b = Math.random() * 6; b.wa = (Math.random() - .5) * 18; b.wb = (Math.random() - .5) * 18; b.s = .4 + Math.random() * 1.1; b.t = 14; } this.parts.visible = true;
  }
  update(dt: number, wind: number) {
    if (this.mesh.visible) { let any = false; this.wind.set(.3 + wind * 2, 0, .15 + wind); for (let i = 0; i < SLOTS; i++) { if (this.age[i] < 0) continue; if ((this.age[i] += dt) > LAST) { this.age[i] = -1; continue; } any = true; const q = this.src[i]; this.s.p(q.x, q.y, q.z, P); this.at[i].set(P.x, P.y, P.z, q.s); } this.mesh.visible = any; }
    if (!this.parts.visible) return; let any = false;
    for (let i = 0; i < PARTS; i++) { const b = this.bits[i]; if (b.t <= 0) { this.parts.setMatrixAt(i, NONE); continue; } any = true; b.t -= dt; b.vz -= 9.81 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.a += b.wa * dt; b.b += b.wb * dt; if (b.z < b.g) { b.z = b.g; if (b.vz < -2) { b.vz *= -.25; b.wa *= .4; b.wb *= .4; } else { b.vz = 0; b.wa = b.wb = 0; b.a *= 1 - Math.min(1, dt * 12); b.b *= 1 - Math.min(1, dt * 12); } b.vx *= Math.exp(-dt * 9); b.vy *= Math.exp(-dt * 9); }
      this.s.p(b.x, b.y, b.z + .03, P); this.parts.setMatrixAt(i, M.compose(P, Q.setFromEuler(E.set(b.a, i, b.b)), S.set(b.s, 1, b.s * (.5 + (i % 3) * .3)).multiplyScalar(Math.min(1, b.t)))); }
    this.parts.visible = any; this.parts.instanceMatrix.needsUpdate = true;
  }
}
