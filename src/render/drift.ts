/** What the wind moves near the ground: dry leaves and paper in the town, ribbons of sand over the roads of the desert. One draw call for each, the graphics chip moves every piece. */
import * as THREE from 'three';
import { GROUND, groundOf } from '../core/ground';
import { still } from '../core/heard';
import type { Now } from '../game/sky/weather';
import { env } from './env';
import type { Scene3 } from './scene';
import { skyU } from './sky';

/** Pieces of leaf and paper, ribbons of sand. */
export const LOOSE: Record<Scene3['tier']['name'], [leaves: number, ribbons: number]> = { low: [18, 12], medium: [44, 24], high: [90, 40], ultra: [140, 60] };
/** Share that is left for people who asked for less motion. */ const CALM = .3;
/** The height of the ground is known on a net of points round the camera: N by N, GAP metres apart. */
const N = 7, GAP = 9, HALF = (N - 1) * GAP / 2;
/** Where the wind of rain.ts blows to, as a direction. */ const WAY = [.917, .4] as const;

const HEAD = `uniform float uTime,uGo,uAmt,uG[${N * N}];uniform vec2 uAt;float h1(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float floorAt(vec2 p){ vec2 q=clamp((p-uAt)/${GAP.toFixed(1)}+${((N - 1) / 2).toFixed(1)},0.,${(N - 1.001).toFixed(3)}),f=fract(q); int i=int(q.x)+int(q.y)*${N}; return mix(mix(uG[i],uG[i+1],f.x),mix(uG[i+${N}],uG[i+${N + 1}],f.x),f.y); }\n`;
const SKY = 'uniform vec3 uHor,uZen,uSunDir;uniform float uNight;vec3 lit(float up){return uHor*.75+uZen*.45+vec3(1.,.90,.74)*1.5*smoothstep(-.02,.35,uSunDir.y)*up*(1.-uNight)+vec3(.075,.055,.032)*uNight;}\n';
const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

export class Drift {
  readonly leaves: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>; readonly sand: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private g = new Float32Array(N * N); private at = new THREE.Vector2(1e9, 0); private go = { value: 0 }; private wait = 0; private flat = true; private ox = NaN; private oy = NaN;
  /** 0 to 1: how much of the land round the camera is open sand. rain.ts takes it for the dust behind wheels. */ desert = 0;
  constructor(private s: Scene3) {
    const [nl, ns] = LOOSE[s.tier.name]; let a = 29; const rnd = () => (a = (a * 16807) % 2147483647) / 2147483647, seeds = (n: number) => { const f = new Float32Array(n * 4); for (let i = 0; i < f.length; i++) f[i] = rnd(); return new THREE.InstancedBufferAttribute(f, 4); };
    const common = { uTime: env.uTime, uGo: this.go, uG: { value: this.g }, uAt: { value: this.at }, uHor: skyU.uHor, uZen: skyU.uZen, uSunDir: env.uSunDir, uNight: env.uNight };
    // A piece is a bent card of two halves. It slides over the ground, a gust lifts it, it turns over and comes down again.
    const l = new THREE.InstancedBufferGeometry(); l.setAttribute('position', new THREE.Float32BufferAttribute([-1, .35, -1, 1, .35, -1, -1, 0, 0, 1, 0, 0, -1, .35, 1, 1, .35, 1], 3)); l.setIndex([0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5]); l.setAttribute('aSeed', seeds(nl)); l.instanceCount = 0;
    this.leaves = new THREE.Mesh(l, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...common, uAmt: { value: 0 } },
      vertexShader: HEAD + `attribute vec4 aSeed;varying vec2 vQ;varying vec4 vS;varying vec3 vN;varying float vA;
void main(){ float box=34.,own=.55+.9*aSeed.w; vec2 way=vec2(${WAY}),c=cameraPosition.xz; vec2 p=mod(aSeed.xy*box+way*uGo*own+vec2(-way.y,way.x)*sin(uTime*(.5+aSeed.z)+aSeed.w*40.)*.5-c,box)-box*.5+c;
 float t=uTime*(.55+.5*aSeed.z)+aSeed.x*30.,n=floor(t),f=fract(t),jump=h1(n+aSeed.y*91.)*uAmt; float up=4.*f*(1.-f)*jump*jump*(.35+1.7*aSeed.w); /* paper flies higher */ float paper=step(.90,aSeed.z); up*=1.+paper*.8;
 float turn=(n+smoothstep(0.,1.,f))*3.1416*step(.12,jump),a=aSeed.w*6.283+n*1.7*h1(n*3.1+aSeed.x)+f*jump*3.; float size=mix(.022+.020*aSeed.x,.045+.035*aSeed.x,paper); vec3 q=position*vec3(size*mix(1.6,1.35,paper),size,size);
 float cs=cos(turn),sn=sin(turn); vec3 nn=vec3(0.,1.,position.z*-.35); q=vec3(q.x,q.y*cs-q.z*sn,q.y*sn+q.z*cs); nn=vec3(0.,nn.y*cs-nn.z*sn,nn.y*sn+nn.z*cs); float cy=cos(a),sy=sin(a); q.xz=vec2(q.x*cy+q.z*sy,q.z*cy-q.x*sy); nn.xz=vec2(nn.x*cy+nn.z*sy,nn.z*cy-nn.x*sy);
 vec3 w=vec3(p.x,floorAt(p)+size*.6+.012+up,p.y)+q; vQ=position.xz; vS=aSeed; vN=normalize(nn); float d=distance(p,c); vA=smoothstep(16.8,13.,d); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: SKY + `varying vec2 vQ;varying vec4 vS;varying vec3 vN;varying float vA;
void main(){ float paper=step(.90,vS.z); vec2 q=vQ; if(paper<.5){ /* the outline of a leaf with its rib */ if(abs(q.y)>.82*(1.-q.x*q.x)*(1.-.25*q.x))discard; } else if(abs(q.x)>.97-.05*sin(q.y*9.+vS.x*20.)||abs(q.y)>.97-.05*sin(q.x*7.+vS.y*20.))discard; if(vA<fract(vS.x*7.+vS.y*3.))discard;
 vec3 c=mix(mix(vec3(.17,.105,.045),vec3(.24,.19,.065),fract(vS.x*13.)),vec3(.085,.115,.04),step(.66,fract(vS.y*17.))); c*=1.-.35*smoothstep(.10,.03,abs(q.y)); if(paper>.5)c=mix(vec3(.62,.60,.55),vec3(.50,.40,.26),step(.6,fract(vS.y*11.)))*(1.-.12*step(.5,fract(q.y*4.))*step(abs(q.x),.7));
 gl_FragColor=vec4(c*lit(.35+.65*abs(dot(vN,uSunDir))),1.); ${OUT}}` }));
    // A ribbon is a strip in the direction of the wind that follows the ground.
    const g = new THREE.InstancedBufferGeometry(), p: number[] = [], ix: number[] = []; for (let i = 0; i <= 5; i++) { p.push(i / 5, 0, -1, i / 5, 0, 1); if (i < 5) { const b = i * 2; ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.setAttribute('aSeed', seeds(ns)); g.instanceCount = 0;
    this.sand = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, uniforms: { ...common, uAmt: { value: 0 } },
      vertexShader: HEAD + `attribute vec4 aSeed;varying vec2 vQ;varying float vA,vS;
void main(){ float box=52.,life=2.6+2.4*aSeed.z,k=uTime/life+aSeed.w,n=floor(k),f=k-n; vec2 way=vec2(${WAY}),sd=vec2(-way.y,way.x),c=cameraPosition.xz; vec2 o=mod(vec2(h1(n+aSeed.x*71.),h1(n*1.7+aSeed.y*53.))*box-c,box)-box*.5+c;
 float len=5.+7.*aSeed.x,wide=.35+.9*aSeed.y; vec2 p=o+way*(position.x*len+(f-.5)*life*(3.+4.*uAmt))+sd*(position.z*wide+sin(position.x*3.+uTime*1.3+aSeed.y*30.)*.35); float d=distance(p,c);
 vQ=vec2(position.x*len,position.z); vS=aSeed.x*50.+n*3.; vA=uAmt*sin(f*3.1416)*smoothstep(26.,17.,d)*sin(clamp(position.x,0.,1.)*3.1416); gl_Position=projectionMatrix*viewMatrix*vec4(p.x,floorAt(p)+.035+.0025*d+.05*abs(position.z),p.y,1.); }`,
      fragmentShader: SKY + `uniform float uTime;varying vec2 vQ;varying float vA,vS;float hh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float n2(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1.,0.)),f.x),mix(hh(i+vec2(0.,1.)),hh(i+1.),f.x),f.y);}
void main(){ float e=1.-vQ.y*vQ.y,x=vQ.x-uTime*2.4,n=n2(vec2(x*.9+vS,vQ.y*3.+vS))*.55+n2(vec2(x*3.1,vQ.y*9.-vS))*.45,a=vA*e*smoothstep(.36,.86,n)*.62; if(a<.004)discard; gl_FragColor=vec4(vec3(.50,.345,.205)*lit(.6),a); ${OUT}}` }));
    for (const o of [this.leaves, this.sand]) { o.frustumCulled = false; o.visible = false; s.scene.add(o); } this.leaves.name = 'loose-leaves'; this.sand.name = 'loose-sand'; this.sand.renderOrder = 2;
  }
  /** What lies round a place: the heights, and how much of it is open sand. A hand full of questions, asked anew after some metres. */
  private look(x: number, y: number, z: number) {
    const w = this.s.world; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) this.g[j * N + i] = w.surface(x - HALF + i * GAP, y + HALF - j * GAP, z).z; this.s.p(x, y, 0, P); this.at.set(P.x, P.z); this.ox = this.s.ox; this.oy = this.s.oy;
    let n = 0; const t = w.tiles.get(`${Math.floor(x / 1000)}_${Math.floor(y / 1000)}`), open = !!t && t.buildings.length <= 120; if (open) for (let i = 0; i < 8; i++) { const a = i * .785, r = i & 1 ? 55 : 28; if (groundOf(w.tiles, x + Math.cos(a) * r, y + Math.sin(a) * r) === GROUND.sand) n++; } this.desert = Math.max(0, n - 3) / 5;
  }
  /** trees: plants near the camera, they lose the leaves. */
  update(now: Now, wet: number, dt: number, trees: number) {
    const s = this.s, c = s.camera.position, x = c.x + s.ox, y = s.oy - c.z; this.wait -= dt; this.go.value = (this.go.value + dt * (.5 + 3.4 * now.wind)) % 34000;
    if (this.ox !== s.ox || this.oy !== s.oy || Math.hypot(c.x - this.at.x, c.z - this.at.y) > 7 && this.wait <= 0) { this.wait = .12; const z = s.world.surface(x, y, c.y).z; this.look(x, y, z); this.flat = c.y - z < 22 && c.y > z - 1; }
    const dry = 1 - Math.min(1, wet * 2.5), some = (still.on ? CALM : 1) * (this.flat ? 1 : 0), L = this.leaves, G = this.sand, al = Math.min(1, trees / 60) * (1 - this.desert) * (.25 + .75 * dry), as = Math.min(1, this.desert * (.30 + 1.1 * now.wind) + env.uDust.value * .5) * dry;
    L.geometry.instanceCount = Math.round(LOOSE[s.tier.name][0] * al * some); L.visible = L.geometry.instanceCount > 0; L.material.uniforms.uAmt.value = Math.min(1, .42 + now.wind * .9);
    G.geometry.instanceCount = as > .06 ? Math.round(LOOSE[s.tier.name][1] * Math.min(1, .45 + as) * some) : 0; G.visible = G.geometry.instanceCount > 0; G.material.uniforms.uAmt.value = as;
  }
}
const P = new THREE.Vector3();
