import * as THREE from 'three';
import type { Now } from '../game/sky/weather';
import type { CarModel } from './models/assemble';
import type { Scene3 } from './scene';
import { env } from './env';
import { skyU } from './sky';
import { Drift } from './drift';

const NOISE = 'float r1(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}vec2 r2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}';
const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
/** The car you look at: rain stays outside of it, and its lamps light the drops in front. */
export interface Near { holder: THREE.Object3D; model: CarModel | null; lights: number; vx: number }
export interface Splash { x: number; y: number; z: number; h: number; v: number; len: number; wid: number }
/** Puffs and drops behind one car. */ const PUFF = { low: 22, medium: 30, high: 46, ultra: 58 } as const;

const FALL = 9, DROPS = { low: 2000, medium: 5000, high: 8500, ultra: 11000 } as const, CARS = 10;
/** Falling rain, blowing sand, and what wheels throw up: spray on a wet road, dust where sand lies on the road. Two draw calls, no work per drop on the processor. What the wind moves over the ground is in drift.ts. */
export class Falling {
  private g: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>; private s: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>; private last = new THREE.Vector3(); private vel = new THREE.Vector3(); private wind = new THREE.Vector3();
  readonly drift: Drift; private puffs: number;
  constructor(private S: Scene3) {
    const PUFFS = this.puffs = PUFF[S.tier.name]; this.drift = new Drift(S);
    const n = DROPS.ultra, q = new THREE.InstancedBufferGeometry(), seed = new Float32Array(n * 4); let a = 7; const rnd = () => (a = (a * 16807) % 2147483647) / 2147483647; for (let i = 0; i < n * 4; i++) seed[i] = rnd();
    q.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); q.setIndex([0, 1, 2, 0, 2, 3]); q.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 4)); q.instanceCount = 0;
    const beam = { uBeam: { value: new THREE.Vector4() }, uBeamD: { value: new THREE.Vector3() } }, common = { uTime: env.uTime, uHor: skyU.uHor, uNight: env.uNight, uFlash: skyU.uFlash, ...beam };
    this.g = new THREE.Mesh(q, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...common, uAmt: { value: 0 }, uSand: { value: 0 }, uMove: { value: new THREE.Vector3() }, uRel: { value: new THREE.Vector3() }, uCar: { value: new THREE.Matrix4() }, uDim: { value: new THREE.Vector3() }, uPix: { value: .001 }, /** the low tier has fewer and wider drops, so that rain is seen there */ uBold: { value: S.tier.name === 'low' ? 1 : 0 } },
      vertexShader: `attribute vec4 aSeed;uniform vec3 uMove,uRel,uDim,uBeamD;uniform vec4 uBeam;uniform mat4 uCar;uniform float uSand,uPix,uBold;varying vec2 vQ;varying float vA,vL;
void main(){ vec3 box=vec3(22.,11.,22.),c=cameraPosition,sp=vec3(1.,.82+.36*aSeed.w,1.); vec3 p=mod(aSeed.xyz*box+uMove*sp-c,box)-box*.5+c; vec3 v=uRel*sp,to=p-c; float d=length(to);
 float len=mix(.024,.012,uSand); vec3 tail=p-v*len; vec3 side=normalize(cross(v,to)+1e-5); float w=max(mix(.0011,.0016,uSand)*(.7+aSeed.w*.8),d*uPix*(.55+.35*uBold)); vec3 q=mix(p,tail,position.y)+side*position.x*w;
 vec3 l=(uCar*vec4(p,1.)).xyz; float inC=step(abs(l.x),uDim.x)*step(abs(l.z),uDim.z)*step(l.y,uDim.y)*step(-.4,l.y); vec3 b=p-uBeam.xyz; float f=dot(b,uBeamD),r=length(b-uBeamD*f);
 vL=uBeam.w*step(0.,f)*exp(-r*r/(.25+f*f*.09))*18./(9.+f*f*.35); vA=(1.-inC)*smoothstep(11.,6.5,d)*smoothstep(.35,1.2,d)*min(1.,mix(.0011,.0016,uSand)*(4.5+7.*uBold)/w); vQ=vec2(position.x,position.y); gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }`,
      fragmentShader: `uniform vec3 uHor;uniform float uNight,uSand,uAmt;uniform vec4 uFlash;varying vec2 vQ;varying float vA,vL;void main(){ vec3 c=mix(uHor*1.5+vec3(.030,.022,.014)*uNight,uHor*vec3(1.25,1.05,.8),uSand)+vec3(1.,.93,.80)*vL*.5+vec3(.6,.7,1.)*uFlash.w*.5; float a=vA*(1.-vQ.x*vQ.x)*smoothstep(0.,.12,vQ.y)*(1.-vQ.y*.75)*mix(.72,.42,uSand); gl_FragColor=vec4(c,a*min(1.,.6+uAmt*.5)); ${OUT}}` }));
    const m = CARS * PUFFS, k = new THREE.InstancedBufferGeometry(), id = new Float32Array(m * 4); for (let i = 0; i < m; i++) id.set([Math.floor(i / PUFFS), (i % PUFFS) / PUFFS, rnd(), rnd()], i * 4);
    k.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); k.setIndex([0, 1, 2, 0, 2, 3]); k.setAttribute('aId', new THREE.InstancedBufferAttribute(id, 4)); k.instanceCount = 0;
    this.s = new THREE.Mesh(k, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...common, uA: { value: Array.from({ length: CARS }, () => new THREE.Vector4()) }, uB: { value: Array.from({ length: CARS }, () => new THREE.Vector4()) }, uZen: skyU.uZen, uSunDir: env.uSunDir, /** 1: dust, 0: water */ uDry: { value: 0 } },
      vertexShader: `attribute vec4 aId;uniform float uDry;varying float vFine;uniform vec4 uA[${CARS}],uB[${CARS}];uniform float uTime;uniform vec4 uBeam;uniform vec3 uBeamD;varying vec2 vQ;varying float vA,vS,vL,vH;${NOISE}
void main(){ int i=int(aId.x+.5); vec4 a=uA[i],b=uB[i]; float life=.75,t=fract(uTime/life+aId.y+aId.z*.13),n=floor(uTime/life+aId.y+aId.z*.13); vec2 r=r2(vec2(n+aId.z*91.,aId.w*77.+aId.x*7.)); float sg=aId.w<.5?-1.:1.;
 vec3 fw=vec3(cos(a.w),0.,-sin(a.w)),sd=vec3(sin(a.w),0.,cos(a.w)); float back=b.y*.5-.55+t*life*b.x*(.55+.4*r.x)-(aId.z<.35?b.y*.62:0.); vec3 p=a.xyz-fw*back+sd*(sg*b.z*.40+(r.y-.5)*(.4+1.6*t))+vec3(0.,.12+t*(.35+.55*r.x)*min(1.4,b.x/16.),0.);
 float s=(.16+(.95+.75*uDry)*t)*(.6+min(1.,b.x/22.))*(.7+.6*r.y); vec2 o=position.xy*s;
 vFine=step(.60,aId.z)*(1.-uDry); if(vFine>.5){ /* single drops that the tyre throws high and to the side, on a curve */ p=a.xyz-fw*(b.y*.36+t*(.9+1.6*r.x)+(aId.w>.75?-b.y*.62:0.))+sd*(sg*b.z*.44+sg*t*(.25+1.5*r.y))+vec3(0.,.10+t*(1.0+1.7*r.x)*min(1.3,b.x/14.)-2.1*t*t,0.); s=.010+.016*r.y*r.x; vec3 go=(viewMatrix*vec4(-fw*2.+vec3(0.,2.-5.*t,0.),0.)).xyz; vec2 g=normalize(go.xy+1e-4); o=g*position.y*s*3.4+vec2(-g.y,g.x)*position.x*s; }
  vec4 v=viewMatrix*vec4(p,1.); vH=p.y-a.y+dot(vec3(o,0.),(viewMatrix*vec4(0.,1.,0.,0.)).xyz); v.xy+=o; vQ=position.xy; vS=aId.w*30.+n; vec3 q=p-uBeam.xyz; float f=dot(q,uBeamD),e=length(q-uBeamD*f); vL=uBeam.w*step(0.,f)*exp(-e*e/(.4+f*f*.10))*12./(9.+f*f*.35);
 vA=b.w*smoothstep(0.,.10,t)*mix(pow(1.-t,1.6),2.6*(1.-t*t),vFine)*smoothstep(.6,2.5,-v.z); gl_Position=projectionMatrix*v; }`,
      fragmentShader: `uniform vec3 uHor,uZen,uSunDir;uniform float uNight,uDry;varying float vFine;uniform vec4 uFlash;varying vec2 vQ;varying float vA,vS,vL,vH;${NOISE}
float n2(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(r2(i).x,r2(i+vec2(1.,0.)).x,f.x),mix(r2(i+vec2(0.,1.)).x,r2(i+1.).x,f.x),f.y);}
void main(){ float d=length(vQ),n=n2(vQ*2.2+vS)*.65+n2(vQ*5.+vS*3.)*.35; float a=mix(smoothstep(1.,.15,d+(n-.5)*.9),smoothstep(1.,.4,d),vFine)*vA*smoothstep(0.,mix(.35,.05,vFine),vH); /* no hard edge where a puff meets the road */ if(a<.003)discard; if(uDry>.5){ gl_FragColor=vec4(vec3(.52,.385,.25)*(uHor*.8+uZen*.45+vec3(1.,.88,.70)*1.2*smoothstep(-.02,.35,uSunDir.y)*(1.-uNight)*(.7+.6*n)+vec3(.075,.055,.032)*uNight+vec3(1.,.93,.8)*vL*.6),a); } else gl_FragColor=vec4((uHor*.85+uZen*.45)*(.8+.4*n)+vec3(.045,.032,.020)*uNight+vec3(1.,.93,.8)*vL*.35+vec3(.6,.7,1.)*uFlash.w*.4,a); ${OUT}}` }));
    for (const o of [this.g, this.s]) { o.frustumCulled = false; o.visible = false; o.renderOrder = 9; S.scene.add(o); }
  }
  /** around = cars on a wet road, nearest first. */
  update(now: Now, wet: number, dt: number, near: Near, around: Splash[], /** cars with spray on the low tier */ few = 3, /** plants near the camera */ trees = 0) {
    this.drift.update(now, wet, dt, trees);
    const S = this.S, sand = Math.max(0, env.uDust.value - .3) * 1.4, amt = Math.max(now.rain, sand), u = this.g.material.uniforms, c = S.camera.position, H = near.holder, on = near.model && H.visible;
    { const b = u.uBeam.value as THREE.Vector4, d = u.uBeamD.value as THREE.Vector3; if (on && near.lights) { d.set(Math.cos(H.rotation.y), -.03, -Math.sin(H.rotation.y)).normalize(); b.set(H.position.x + d.x * near.model!.dims.length * .5, H.position.y + .7, H.position.z + d.z * near.model!.dims.length * .5, near.lights * env.uNight.value); } else b.w = 0; }
    this.g.visible = amt > .02; if (this.g.visible) {
      const isSand = now.rain < sand, w = this.wind.set(now.wind * 5.5, 0, now.wind * 2.4); if (isSand) w.set(14, -.5, 6); else w.y = -FALL; this.vel.copy(c).sub(this.last).divideScalar(Math.max(dt, .004)); if (this.vel.length() > 90) this.vel.set(0, 0, 0); this.last.copy(c);
      (u.uMove.value as THREE.Vector3).addScaledVector(w, dt); const m = u.uMove.value as THREE.Vector3; m.set(m.x % 5000, m.y % 5000, m.z % 5000); (u.uRel.value as THREE.Vector3).copy(w).sub(this.vel); u.uSand.value = isSand ? 1 : 0; u.uAmt.value = amt; this.g.geometry.instanceCount = Math.round(DROPS[S.tier.name] * Math.min(1, isSand ? amt * .8 : .25 + amt * .75) * Math.min(1, amt * 6)); u.uPix.value = 2 * Math.tan(S.camera.fov * Math.PI / 360) / Math.max(300, S.view.y);
      if (on) { H.updateMatrixWorld(); (u.uCar.value as THREE.Matrix4).copy(H.matrixWorld).invert(); u.uDim.value.set(near.model!.dims.length / 2 + .05, near.model!.dims.height, near.model!.dims.width / 2 + .02); } else u.uDim.value.set(-1, -9, -1);
    } else this.last.copy(c);
    const k = this.s.material.uniforms, l = S.tier.name === 'low' ? around.slice(0, few) : around.slice(0, CARS); const dry = wet <= .2, much = dry ? .36 * this.drift.desert : Math.min(1, (wet - .2) * 1.6) * .42; k.uDry.value = dry ? 1 : 0; let n = 0;
    if (much > .02) for (const a of l) { if (a.v < 5) continue; S.p(a.x, a.y, a.z, D); (k.uA.value[n] as THREE.Vector4).set(D.x, D.y, D.z, a.h); (k.uB.value[n++] as THREE.Vector4).set(a.v, a.len, a.wid, Math.min(1, (a.v - 5) / 14) * much); } this.s.geometry.instanceCount = n * this.puffs; this.s.visible = n > 0;
  }
}
const D = new THREE.Vector3();

/** Drops on the windscreen in the driver's view. They lie on the plane of the wipers, so each blade clears exactly what it passes, and they show the street upside down like real drops. */
export class Windscreen {
  private o: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> | null = null; private wet = 0; private t = 0;
  private u = { tS: { value: null as THREE.Texture | null }, uSize: { value: new THREE.Vector2(1, 1) }, uW: { value: 0 }, uOn: { value: 0 }, uAmt: { value: 0 }, uAge: { value: 9 }, uT: { value: 0 }, uA: { value: new THREE.Vector4() }, uB: { value: new THREE.Vector4() } };
  /** After a change of car. */
  attach(m: CarModel) {
    this.o?.removeFromParent(); this.o?.geometry.dispose(); const g = m.wipers[0].parent!, h = m.wipers[1].parent!, len = (w: THREE.Object3D) => { const b = new THREE.Box3(); w.traverse(q => { const s = q as THREE.Mesh; if (s.geometry) { s.geometry.computeBoundingBox(); b.union(s.geometry.boundingBox!); } }); return [Math.max(.03, b.max.z * .07), b.max.z]; };
    g.updateMatrix(); const at = h.position.clone().applyMatrix4(g.matrix.clone().invert()), [a0, a1] = len(m.wipers[0]), [b0, b1] = len(m.wipers[1]), W = m.dims.width * .96, z0 = -W / 2 - g.position.z; this.u.uA.value.set(0, 0, a0, a1); this.u.uB.value.set(at.x, at.z, b0, b1);
    const p = new THREE.PlaneGeometry(1.1, W); p.rotateX(-Math.PI / 2); p.translate(-.50, .012, z0 + W / 2); /* up the glass is minus x */
    const mat = this.o?.material ?? new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: this.u, vertexShader: 'varying vec2 vP;void main(){vP=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform sampler2D tS;uniform vec2 uSize;uniform vec4 uA,uB;uniform float uW,uOn,uAmt,uAge,uT;varying vec2 vP;${NOISE}
/* Seconds since a blade was here. The blade swings as in CarRig.lamps. */
float since(vec4 w){ vec2 q=vP-w.xy; float r=length(q),a=atan(-q.x,q.y); if(r<w.z||r>w.w||a<0.||a>1.45||uOn<.5)return uAge; vec2 k=acos(clamp(1.-2.*(a+vec2(-.03,.03))/1.45,-1.,1.)); /* up, then down; it pushes the water ahead of it */ return min(mod(uW-k.x,6.2831853),mod(uW-6.2831853+k.y,6.2831853))/4.4; }
vec4 layer(vec2 p,float cell,float age,float rate,float slide){ vec2 g=p/cell,i=floor(g),f=g-i; vec4 o=vec4(0.); for(int a=0;a<2;a++)for(int b=0;b<2;b++){ vec2 c=i+vec2(float(a),float(b))*sign(f-.5)*vec2(1.); vec2 h=r2(c+7.3),k=r2(c*1.7+31.); float born=h.x*rate; if(age<born)continue; float sz=(.12+.30*k.x*k.x)*min(1.,.45+(age-born)*1.6); vec2 at=c+.5+(k-.5)*.55; at.x+=slide*fract(h.y*9.+uT*(.03+.05*k.y))*.9; vec2 d=(g-at)*vec2(.88,1.); d.y+=sin(d.x*7.+k.y*6.)*.05; float l=length(d)/sz; if(l<1.){ float z=sqrt(1.-l*l); o=vec4(d/sz*(.55+.45*l),smoothstep(1.,.82,l),z); } } return o; }
void main(){ float s=min(since(uA),since(uB)),amt=clamp(uAmt,0.,1.); if(amt<.01)discard; float rate=mix(5.,1.15,amt); vec2 p=vP; vec4 a=layer(p,.0085,s,rate*1.1,0.),b=layer(p+3.1,.021,s,rate*2.6,1.); vec4 d=b.z>.02?b:a; float film=smoothstep(.0,.5,s)*.10*amt; /* a thin smear right behind the blade */ float sm=uOn*smoothstep(.10,.0,s)*.35*amt;
 vec2 uv=gl_FragCoord.xy/uSize; if(d.z<.02){ vec3 c=texture2D(tS,uv+(r2(floor(vP*900.))-.5)*.006).rgb; gl_FragColor=vec4(c,max(film,sm)); }
 else { vec2 dx=dFdx(vP),dy=dFdy(vP); float det=dx.x*dy.y-dx.y*dy.x; vec2 n=d.xy; vec2 w=vec2(dy.y*n.x-dy.x*n.y,-dx.y*n.x+dx.x*n.y)/det; w/=max(length(w),1e-6); w*=length(n); vec2 q=clamp(uv-w*vec2(.075,.13)*(.4+length(n)),.01,.99); vec3 c=texture2D(tS,q).rgb; float rim=smoothstep(.55,1.,length(n)); c*=1.-.45*rim; vec3 hi=texture2D(tS,vec2(clamp(uv.x,.1,.9),.93)).rgb; c+=hi*.55*smoothstep(.40,.15,length(n-vec2(-.42,.2)))+hi*.12; gl_FragColor=vec4(c,d.z*.94); }
 ${OUT}}` });
    this.o = new THREE.Mesh(p, mat); this.o.renderOrder = 7; this.o.visible = false; g.add(this.o);
  }
  /** picture = the frame before, small. Without it there are no drops. */
  update(dt: number, show: boolean, rain: number, wiping: boolean, wipe: number, picture: THREE.Texture | null, w: number, h: number) {
    if (!this.o) return; this.t += dt; this.wet = rain > .02 ? Math.min(1, this.wet + dt * rain * .35) : Math.max(0, this.wet - dt * (wiping ? .25 : .012));
    this.o.visible = show && !!picture && this.wet > .01; if (!this.o.visible) return; const u = this.u; u.tS.value = picture; u.uSize.value.set(w, h); u.uW.value = wipe; u.uOn.value = wiping ? 1 : 0; u.uAmt.value = Math.min(1, this.wet * (.35 + rain * .8)); u.uT.value = this.t % 1000;
  }
}
