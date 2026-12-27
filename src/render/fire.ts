/** Steam, smoke, flames and the glow on the road of crashed cars: one mesh of turned quads with a noise shader, drawn for at most EMIT cars. Built at load, so nothing compiles at a crash.
 *  The puffs are lit by the sky, the sun and at night the warm street lamps. They fade where they meet the ground and near the eye. */
import * as THREE from 'three';
import { env } from './env';
import { skyU } from './sky';
import type { Scene3 } from './scene';

export const EMIT = 6;
/** x, y, z of the map at the engine, heading, height of the road */
export interface Source { x: number; y: number; z: number; h: number; ground: number; steam: number; smoke: number; flame: number }

const NOISE = 'float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float n2(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+1.),f.x),f.y);}';
const VS = `attribute vec4 aId;uniform vec4 uAt[${EMIT}],uHow[${EMIT}];uniform float uTime,uCalm;uniform vec3 uWind;varying vec2 vQ;varying float vA,vT,vKind,vSeed,vH;
void main(){ int i=int(aId.x+.5); vec4 at=uAt[i],how=uHow[i]; float kind=aId.y; vKind=kind; vQ=position.xy; vec3 fw=vec3(cos(at.w),0.,-sin(at.w)),sd=vec3(sin(at.w),0.,cos(at.w));
 float amt=kind<.5?how.y:kind<1.5?how.z:kind<2.5?max(how.x,0.):kind<3.5?how.z:step(how.x,-.5); if(amt<=.001){gl_Position=vec4(2.,2.,2.,1.);vA=0.;vT=0.;vSeed=0.;vH=0.;return;}
 if(kind>3.5){ /* ash and scorched ground under a burnt car */ vec3 p=vec3(at.x,how.w+.045,at.z)-fw*1.4+(fw*position.x*3.7+sd*position.y*2.5); vA=1.; vT=0.;vSeed=float(i)*7.3;vH=1.; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); return; }
 if(kind>2.5){ /* the glow lies flat on the road */ vec3 p=vec3(at.x,how.w+.06,at.z)+vec3(position.x,0.,position.y)*4.2; vA=amt*(uCalm>.5?1.:.8+.2*sin(uTime*11.+float(i))*sin(uTime*7.3)); vT=0.;vSeed=0.;vH=1.; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); return; }
 float life=kind<.5?3.6:kind<1.5?.75:1.5, k=uTime/life+aId.z, n=floor(k), t=fract(k); float r=fract(sin(n*91.7+aId.w*437.)*43758.5),q=fract(sin(n*57.3+aId.z*913.)*24634.6);
 float rise=kind<.5?2.1:kind<1.5?.95:1.3; vec3 p=at.xyz+sd*((r-.5)*(kind<1.5&&kind>.5?1.25:.55))+fw*((q-.5)*.6)+vec3(0.,t*life*rise*(.8+.4*q),0.)+uWind*(t*t*life*(kind<1.5&&kind>.5?.3:1.))+sd*sin(t*5.+r*6.)*.15*t;
 float s=kind<.5?.28+1.5*t*(.7+.6*r):kind<1.5?(.34+.22*r)*(1.-.55*t)*(.55+.45*amt):.14+.6*t*(.7+.5*r);
 vec4 v=viewMatrix*vec4(p,1.); vec2 o=position.xy*s; if(kind>.5&&kind<1.5)o.y*=1.45; v.xy+=o; vH=p.y-how.w+(vec4(o,0.,0.)*viewMatrix).y; vT=t; vSeed=r*31.+n;
 vA=amt*smoothstep(0.,kind<1.5&&kind>.5?.18:.1,t)*(1.-t)*smoothstep(.5,2.,-v.z); gl_Position=projectionMatrix*v; }`;
const FS = `uniform vec3 uHor,uZen,uSunDir;uniform float uNight,uTime;varying vec2 vQ;varying float vA,vT,vKind,vSeed,vH;${NOISE}
void main(){ float d=length(vQ); vec3 col; float a, hide;
 if(vKind>3.5){ float n=n2(vQ*3.+vSeed)*.6+n2(vQ*8.+vSeed)*.4; a=smoothstep(1.,.68,d+(n-.5)*.7)*.93; col=mix(vec3(.022,.019,.017),vec3(.17,.16,.15),smoothstep(.55,.8,n2(vQ*9.-vSeed)*.6+n2(vQ*23.)*.4))*(1.-.6*uNight); gl_FragColor=vec4(col*a,a); }
 else if(vKind>2.5){ a=vA*pow(max(0.,1.-d),2.); col=vec3(1.,.36,.06)*(.16+.55*uNight); hide=0.; gl_FragColor=vec4(col*a,0.); }
 else {
  vec2 p=vQ*2.1+vSeed; bool fire=vKind>.5&&vKind<1.5; if(fire)p.y-=uTime*3.2;
  float n=n2(p)*.62+n2(p*2.3+7.)*.38;
#ifndef LOW
  n=n*.82+n2(p*5.1-uTime*.4)*.18;
#endif
  a=smoothstep(1.,.2,d+(n-.5)*1.25)*vA*smoothstep(0.,.3,vH); if(a<.004)discard;
  if(fire){ float heat=clamp(1.2-d-vT*.75+(n-.5)*.9,0.,1.); col=mix(vec3(.55,.04,0.),vec3(1.,.36,.02),smoothstep(0.,.45,heat)); col=mix(col,vec3(1.,.82,.35),smoothstep(.5,.95,heat))*(1.7+1.6*heat); a=min(1.,a*1.5); hide=.45; }
  else { /* a puff lit as a ball */ vec3 N=normalize(vec3(vQ+(n-.5)*.8,sqrt(max(0.,1.-d*d))+.2)); vec3 L=normalize((viewMatrix*vec4(uSunDir,0.)).xyz); float sun=max(0.,dot(N,L))*(1.-uNight), top=.5+.5*N.y;
   vec3 sky=uZen*.5+uHor*.6, light=sky*(.6+.6*top)+vec3(1.,.9,.75)*sun*.7+vec3(.11,.075,.04)*uNight;
   float steam=step(1.5,vKind); col=light*mix(mix(.045,.16,vT),.85,steam)*(.8+.4*n); col+=vec3(1.,.32,.04)*(1.-steam)*max(0.,1.-vT*4.)*.35; a*=mix(1.,.55,steam); hide=1.; }
  gl_FragColor=vec4(col*a,a*hide);
 }
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;

export class Fire {
  private mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>; private at = Array.from({ length: EMIT }, () => new THREE.Vector4()); private how = Array.from({ length: EMIT }, () => new THREE.Vector4()); private wind = new THREE.Vector3(); private v = new THREE.Vector3();
  constructor(private s: Scene3, low = false) {
    // per car: smoke, flames, steam, one glow
    const n = low ? [8, 7, 4, 0, 1] : [26, 22, 10, 1, 1], per = n[0] + n[1] + n[2] + n[3] + n[4], g = new THREE.InstancedBufferGeometry(), id = new Float32Array(EMIT * per * 4); let o = 0, a = 11; const rnd = () => (a = (a * 16807) % 2147483647) / 2147483647;
    // steam and smoke first, so that the flames are drawn over them
    for (let e = 0; e < EMIT; e++) for (const kind of [4, 3, 0, 2, 1]) for (let i = 0; i < n[kind]; i++) { id.set([e, kind, (i + rnd() * .5) / n[kind], rnd()], o); o += 4; }
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aId', new THREE.InstancedBufferAttribute(id, 4)); g.instanceCount = EMIT * per;
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, defines: low ? { LOW: '' } : {}, uniforms: { uAt: { value: this.at }, uHow: { value: this.how }, uTime: env.uTime, uNight: env.uNight, uSunDir: env.uSunDir, uHor: skyU.uHor, uZen: skyU.uZen, uWind: { value: this.wind }, uCalm: { value: 0 } }, vertexShader: VS, fragmentShader: FS });
    this.mesh = new THREE.Mesh(g, m); this.mesh.name = 'fire'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 10; this.mesh.visible = false; s.scene.add(this.mesh);
  }
  /** wind 0 to 1. calm: no flicker, for reduced motion. */
  set(list: readonly Source[], wind: number, calm: boolean) {
    for (let i = 0; i < EMIT; i++) { const q = list[i]; if (!q) { this.how[i].set(0, 0, 0, 0); continue; } this.s.p(q.x, q.y, q.z, this.v); this.at[i].set(this.v.x, this.v.y, this.v.z, q.h); this.how[i].set(q.steam, q.smoke, q.flame, this.v.y - (q.z - q.ground)); }
    this.wind.set(.2 + wind * 1.6, 0, .1 + wind * .7); this.mesh.material.uniforms.uCalm.value = calm ? 1 : 0; this.mesh.visible = list.length > 0;
  }
}
