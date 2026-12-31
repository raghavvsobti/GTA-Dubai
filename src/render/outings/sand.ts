import * as THREE from 'three';
import { env } from '../materials';
import { maps, SETS } from '../textures';
import type { Scene3 } from '../scene';
import { DUNES, type Field, type Way } from './dunes';

const half = THREE.DataUtils.toHalfFloat, N = 32;
/** Distance to the middle of the way of each car, in metres to the left. The shader and the cars use the same numbers. */
export const LINES = [{ a: -.95, p: 0 }, { a: .15, p: 2.1 }, { a: 1.15, p: 4.4 }] as const;
export const lineAt = (i: number, s: number) => LINES[i].a + .55 * Math.sin(s * .047 + LINES[i].p);
/** Half the distance between left and right wheels. */
export const TRACK = .83;

/** Sand of the dunes as one mesh: squares that get finer near the camera, light and shadow of the low sun, ripples, and tracks behind the cars. */
export class Sand {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.MeshStandardMaterial>; private nodes: THREE.InstancedBufferAttribute; private tex: THREE.DataTexture[] = []; private min: number; private sphere = new THREE.Sphere(); private fr = new THREE.Frustum(); private pv = new THREE.Matrix4();
  readonly u: Record<string, THREE.IUniform>;
  constructor(private s: Scene3, readonly field: Field, way: Way, /** direction to the sun on the map, radians from east */ sun: number) {
    const n = field.n, cell = field.cell, fine = s.tier.name === 'high' || s.tier.name === 'ultra'; this.min = N * cell;
    const H = this.data(field.h, n, THREE.RedFormat, THREE.FloatType, false), [look, route] = this.bake(sun, way);
    this.u = { tH: { value: H }, tN: { value: look }, tW: { value: route }, uCell: { value: cell }, uN: { value: n }, /** metres each car has driven */ uGone: { value: new THREE.Vector3(-99, -99, -99) }, /** 0 = no shadow of the sun, for the night */ uShade: { value: 1 }, uGlow: { value: 0 }, uFire: { value: new THREE.Vector3() }, uDrop: { value: 0 } };
    // One square with an apron that hides the gap to a coarser neighbour.
    const p: number[] = [], ix: number[] = [], W = N + 3, id = (i: number, j: number) => j * W + i; for (let j = -1; j <= N + 1; j++) for (let i = -1; i <= N + 1; i++) { const e = i < 0 || j < 0 || i > N || j > N; p.push(Math.min(N, Math.max(0, i)) / N, e ? 1 : 0, Math.min(N, Math.max(0, j)) / N); } for (let j = 0; j < W - 1; j++) for (let i = 0; i < W - 1; i++) { const a = id(i, j), b = id(i + 1, j), c = id(i, j + 1), d = id(i + 1, j + 1); (i + j) % 2 ? ix.push(a, b, d, a, d, c) : ix.push(a, b, c, b, d, c); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(ix); this.nodes = new THREE.InstancedBufferAttribute(new Float32Array(3 * 400), 3); this.nodes.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aNode', this.nodes); g.instanceCount = 0;
    const m = this.material(fine), o = this.mesh = new THREE.Mesh(g, m); o.name = 'dunes'; o.frustumCulled = false; o.receiveShadow = true; o.castShadow = true;
    // The shadow of a dune on cars and people. It lies 35 cm deep, so the sand does not shade itself twice.
    const d = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }); d.onBeforeCompile = q => { Object.assign(q.uniforms, this.u, { uDrop: { value: .35 } }); q.vertexShader = VERT + q.vertexShader.replace('#include <begin_vertex>', BEGIN); }; d.customProgramCacheKey = () => 'dunes-depth'; o.customDepthMaterial = d;
    s.scene.add(o); this.put(); s.onRebase.push(this.put);
  }
  private data(a: Float32Array | Uint16Array, n: number, f: THREE.PixelFormat, t: THREE.TextureDataType, linear: boolean) { const x = new THREE.DataTexture(a as Float32Array<ArrayBuffer>, n, n, f, t); x.minFilter = x.magFilter = linear ? THREE.LinearFilter : THREE.NearestFilter; x.needsUpdate = true; this.tex.push(x); return x; }
  private put = () => { this.s.p(DUNES.x, DUNES.y, 0, this.mesh.position); };

  /** Slopes, the height of the horizon towards the sun, open sky, and the way in its own coordinates. */
  private bake(sun: number, way: Way) {
    const { n, h, cell } = this.field, F = this.field, o = new Uint16Array(n * n * 4), r = new Uint16Array(n * n * 4), dx = Math.cos(sun), dy = Math.sin(sun), at = (i: number, j: number) => h[(j < 0 ? 0 : j >= n ? n - 1 : j) * n + (i < 0 ? 0 : i >= n ? n - 1 : i)];
    // Horizon on every second point, and the mean height around it for the shade in hollows.
    const m = Math.ceil(n / 2), hz = new Float32Array(m * m), low = new Float32Array(m * m), far: number[] = []; for (let d = 1.5; d < 170; d *= 1.17) far.push(d);
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
      const x = i * 2 * cell - DUNES.half, y = j * 2 * cell - DUNES.half, z = F.at(x, y); let t = -.2; for (const d of far) { const px = x + dx * d, py = y + dy * d; if (Math.abs(px) > DUNES.half || Math.abs(py) > DUNES.half) break; const q = (F.at(px, py) - z) / d; if (q > t) t = q; } hz[j * m + i] = t;
      let s = 0; for (let k = 0; k < 8; k++) { const a = k * .785, e = k % 2 ? 5 : 11; s += F.at(x + Math.cos(a) * e, y + Math.sin(a) * e); } low[j * m + i] = s / 8 - z;
    }
    const mid = (a: Float32Array, i: number, j: number) => { const u = i / 2, v = j / 2, p = Math.min(m - 2, u | 0), q = Math.min(m - 2, v | 0), f = u - p, g = v - q, k = q * m + p; return (a[k] * (1 - f) + a[k + 1] * f) * (1 - g) + (a[k + m] * (1 - f) + a[k + m + 1] * f) * g; }, off = half(99), start = half(-50);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = (j * n + i) * 4; o[k] = half((at(i + 1, j) - at(i - 1, j)) / (2 * cell)); o[k + 1] = half((at(i, j + 1) - at(i, j - 1)) / (2 * cell)); o[k + 2] = half(mid(hz, i, j)); o[k + 3] = half(Math.max(.45, Math.min(1.12, 1 - mid(low, i, j) * .13))); r[k] = off; r[k + 1] = start; }
    const best = new Float32Array(n * n).fill(1e9), R = 9; for (let s = 0; s < way.n - 1; s++) {
      const ax = way.p[s * 2], ay = way.p[s * 2 + 1], ex = way.p[s * 2 + 2] - ax, ey = way.p[s * 2 + 3] - ay, l2 = ex * ex + ey * ey || 1, i0 = Math.max(0, Math.floor((ax - R + DUNES.half) / cell)), i1 = Math.min(n - 1, Math.ceil((ax + R + DUNES.half) / cell)), j0 = Math.max(0, Math.floor((ay - R + DUNES.half) / cell)), j1 = Math.min(n - 1, Math.ceil((ay + R + DUNES.half) / cell));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const px = i * cell - DUNES.half - ax, py = j * cell - DUNES.half - ay, t = Math.max(s ? 0 : -9, Math.min(s === way.n - 2 ? 9 : 1, (px * ex + py * ey) / l2)), d = Math.hypot(px - ex * t, py - ey * t), k = j * n + i; if (d >= best[k] || d > R) continue; best[k] = d;
        const S = s + t, side = ex * py - ey * px > 0 ? 1 : -1; r[k * 4] = half(d * side); r[k * 4 + 1] = half(S); r[k * 4 + 2] = half(Math.cos(S * .7854)); r[k * 4 + 3] = half(Math.sin(S * .7854));
      }
    }
    return [this.data(o, n, THREE.RGBAFormat, THREE.HalfFloatType, true), this.data(r, n, THREE.RGBAFormat, THREE.HalfFloatType, true)];
  }

  private material(fine: boolean) {
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }); m.name = 'dunes'; const mean = `vec3(${SETS.sand.mean.map(v => v.toFixed(4)).join(',')})`;
    m.onBeforeCompile = q => {
      Object.assign(q.uniforms, env, this.u, { t_sand: maps.t_sand, n_sand: maps.n_sand });
      q.vertexShader = VERT + 'varying vec2 vG;varying vec3 vWp;\n' + q.vertexShader.replace('#include <beginnormal_vertex>', 'vec2 g0=aNode.xy+position.xz*aNode.z;vec2 sl=texture2D(tN,(g0/uCell+.5)/uN).xy;vec3 objectNormal=normalize(vec3(-sl.x,1.,sl.y));').replace('#include <begin_vertex>', BEGIN + '\nvG=g;vWp=(modelMatrix*vec4(transformed,1.)).xyz;');
      q.fragmentShader = `#define FINE ${fine ? 1 : 0}\n` + FRAG_HEAD + q.fragmentShader
        .replace('#include <map_fragment>', COLOUR.replaceAll('SANDMEAN', mean))
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;')
        .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);')
        .replace('#include <aomap_fragment>', LIGHT)
        .replace('#include <opaque_fragment>', `outgoingLight+=gC*vec3(1.,.42,.12)*uGlow*3.2/(1.+dot(vG-uFire.xy,vG-uFire.xy)*.09);\n${FOG}\n#include <opaque_fragment>`).replace('#include <fog_fragment>', '');
    };
    m.customProgramCacheKey = () => 'dunes' + fine; return m;
  }
  /** Picks the squares for this place of the camera. */
  update(cam: THREE.PerspectiveCamera) {
    this.mesh.updateMatrixWorld(); this.pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.fr.setFromProjectionMatrix(this.pv, cam.coordinateSystem, cam.reversedDepth); const c = cam.position, P = this.mesh.position, x = c.x - P.x, y = -(c.z - P.z), a = this.nodes.array as Float32Array; let n = 0;
    const F = this.field, walk = (x0: number, y0: number, w: number) => {
      const mx = x0 + w / 2, my = y0 + w / 2, d = Math.hypot(Math.max(Math.abs(x - mx) - w / 2, 0), Math.max(Math.abs(y - my) - w / 2, 0)); this.sphere.center.set(P.x + mx, F.at(mx, my), P.z - my); this.sphere.radius = w * .72 + 9; if (d > 70 && !this.fr.intersectsSphere(this.sphere)) return;
      if (w > this.min && d < w * 1.15) { const q = w / 2; walk(x0, y0, q); walk(x0 + q, y0, q); walk(x0, y0 + q, q); walk(x0 + q, y0 + q, q); return; } if (n < 400) { a[n * 3] = x0 + DUNES.half; a[n * 3 + 1] = y0 + DUNES.half; a[n * 3 + 2] = w; n++; }
    };
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) walk(-DUNES.half + i * 256, -DUNES.half + j * 256, 256); this.mesh.geometry.instanceCount = n; this.nodes.needsUpdate = true;
  }
  get tris() { return this.mesh.geometry.instanceCount * (N + 2) * (N + 2) * 2; }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.customDepthMaterial?.dispose(); this.tex.forEach(t => t.dispose()); const l = this.s.onRebase, i = l.indexOf(this.put); if (i >= 0) l.splice(i, 1); }
}

const VERT = 'attribute vec3 aNode;uniform highp sampler2D tH,tN;uniform float uCell,uN,uDrop;\n';
const BEGIN = `vec2 g=aNode.xy+position.xz*aNode.z;float hh=texelFetch(tH,ivec2(clamp(floor(g/uCell+.5),0.,uN-1.)),0).r;g-=${DUNES.half.toFixed(1)};vec3 transformed=vec3(g.x,hh-uDrop-position.y*(aNode.z*.05+.2),-g.y);`;
/** The same haze as on the ground of the map. */
const FOG = '{float q=fogDensity*vFogDepth;vec3 f=1.-exp(-q*q-q*exp(-q)*(1.-uNight)*vec3(.20,.36,.58));vec3 vd=normalize(vWp-cameraPosition);float s=max(dot(vd,uSunDir),0.);outgoingLight=mix(min(outgoingLight,vec3(14.)),uFogC+uFogSun*(s*s*s*.35+pow(s,24.)*.65),f);}';
const LIGHT = /* glsl */`{reflectedLight.directDiffuse*=gSun;reflectedLight.directSpecular*=gSun;reflectedLight.indirectDiffuse*=gA;reflectedLight.indirectSpecular*=gA*gA*.5;
 /* light that the bright slopes throw into the shade */
 reflectedLight.indirectDiffuse*=mix(vec3(1.),vec3(1.16,1.,.84),1.-gSun);
#if NUM_DIR_LIGHTS > 0
 /* grains that mirror the sun */
 if(gGlint>0.){vec3 H=normalize(normalize(cameraPosition-vWp)+uSunDir);reflectedLight.directSpecular+=directionalLights[0].color*gSun*gGlint*pow(max(dot(normalize(gN+gJit),H),0.),420.)*2.2;}
#endif
}`;
const FRAG_HEAD = /* glsl */`
uniform sampler2D tN,tW,t_sand,n_sand;uniform float uCell,uN,uNight,uShade,uGlow;uniform vec3 uGone,uSunDir,uFogSun,uFogC,uFire;varying vec2 vG;varying vec3 vWp;vec3 gN,gJit,gC;float gR,gSun,gA,gGlint;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
/* smooth at any distance: a cubic filter from four reads */
vec4 soft(sampler2D t,vec2 g){vec2 p=g/uCell+.5;
#if FINE
 p-=.5;vec2 i=floor(p),f=p-i,a=1.-f,w0=a*a*a/6.,w1=(4.-6.*f*f+3.*f*f*f)/6.,w3=f*f*f/6.,w2=1.-w0-w1-w3,s0=w0+w1,s1=w2+w3,p0=(i-.5+w1/s0)/uN,p1=(i+1.5+w3/s1)/uN;
 return mix(mix(texture2D(t,p1),texture2D(t,vec2(p0.x,p1.y)),s0.x),mix(texture2D(t,vec2(p1.x,p0.y)),texture2D(t,p0),s0.x),s0.y);
#else
 return texture2D(t,p/uN);
#endif
}
/* ripple: a slow rise and a quick fall. x is the slope, y the height */
vec2 rip(float p){float s=fract(p);return s<.68?vec2(1.,s/.68):vec2(-2.1,1.-(s-.68)/.32);}
`;
const pick = (k: 'a' | 'p') => `(i==0?${LINES[0][k].toFixed(2)}:i==1?${LINES[1][k].toFixed(2)}:${LINES[2][k].toFixed(2)})`;
/** Ground colour, tilt, shade and tracks. */
const COLOUR = /* glsl */`{
 vec2 g=vG,q=g+${DUNES.half.toFixed(1)};vec4 b=soft(tN,q);vec2 sl=b.xy;float edge=506.-max(abs(g.x),abs(g.y));
 /* near its edge the sand gives way to the ground of the map in patches, both have the same height there */
 if(edge<90.){float k=smoothstep(4.,86.,edge);if(k<.04+.92*(vn(g*.09)*.5+vn(g*.37+9.)*.3+vn(g*2.3)*.2))discard;}
 vec2 dX=dFdx(g),dY=dFdy(g);float fw=max(length(dX),length(dY)),fm=sqrt(length(dX)*length(dY)),steep=length(sl),lee=smoothstep(.40,.56,steep)*smoothstep(-.1,.25,dot(sl,vec2(-.766,.643)));
 float n1=vn(g*.031+3.),n2=vn(g*.13+7.),n3=vn(g*.71);vec3 c=mix(vec3(.376,.260,.172),mix(vec3(.405,.222,.112),vec3(.420,.268,.156),n1*.6+n2*.3),smoothstep(40.,190.,edge));/* the colour of the Sentinel picture at the edge, the redder sand of Al Lahbab inside */c*=.93+.14*n3;
 vec2 T=vec2(0.);float ao=1.;
 /* wind ripples in two sizes. Each one fades before it gets finer than the pixels */
 {vec2 wd=vec2(.766,-.643);float along=dot(g,vec2(.643,.766)),run=dot(g,wd),bend=(vn(g*.55)-.5)*2.2+(vn(vec2(along*1.6,run*.8))-.5)*1.3,bf=(vn(g*.12)-.5)*2.,quiet=(1.-lee)*smoothstep(.05,.4,n2+.25);
  float f1=abs(dot(dX,wd))+abs(dot(dY,wd)),k1=(1.-smoothstep(.02,.055,f1))*quiet,k2=(1.-smoothstep(.16,.5,f1))*quiet*smoothstep(.35,.7,vn(g*.05+20.));
  vec2 r=rip(run*8.3+bend*2.4),r2=rip(run*.92+bf*2.6+bend*.22);float m=mix(.55,1.,vn(g*1.9));
  T+=wd*(r.x*.105*k1*m+r2.x*.055*k2);c*=1.+(r.y-.5)*.15*k1*m+(r2.y-.5)*.07*k2;ao*=1.-.10*k1*(1.-r.y);}
 /* sand that slid down the steep side */
 {vec2 dn=normalize(sl+1e-5);float u=dot(g,vec2(-dn.y,dn.x)),v=dot(g,dn),st=vn(vec2(u*1.9,v*.16))*.6+vn(vec2(u*5.3,v*.33))*.4;c*=1.+(st-.5)*.16*lee;T+=vec2(-dn.y,dn.x)*(st-.5)*.16*lee;}
 {vec2 uv=g/6.25,ux=dX/6.25,uy=dY/6.25;vec3 a=textureGrad(t_sand,uv,ux,uy).rgb/SANDMEAN,a2=textureGrad(t_sand,uv*3.7+.31,ux*3.7,uy*3.7).rgb/SANDMEAN;vec4 nm=textureGrad(n_sand,uv,ux,uy);float w=1.-smoothstep(.05,.5,fm);c*=mix(vec3(1.),mix(vec3(1.),a,.55)*mix(vec3(1.),a2,.35),w);T+=(nm.xy*2.-1.)*.5*w;}
 c*=1.+(1.-smoothstep(.002,.012,fm))*.26*(h21(floor(g*620.))-.5);
 /* wheels: two flat bands with a lip of sand on both sides, and the print of the tyre */
 vec4 way=texture2D(tW,(q/uCell+.5)/uN);float cut=0.,Ht=0.;
 if(abs(way.x)<4.5){float ds=length(vec2(dFdx(way.x),dFdy(way.x))),ph=atan(way.w,way.z)*1.27324;
  for(int i=0;i<3;i++){float gone=i==0?uGone.x:i==1?uGone.y:uGone.z,on=1.-smoothstep(gone-.6,gone,way.y);if(on<=0.)continue;float o=${pick('a')}+.55*sin(way.y*.047+${pick('p')});
   for(int k=0;k<2;k++){float e=way.x-o+(k==0?${TRACK}:-${TRACK}),wv=(vn(g*2.6+float(k)*7.)-.5)*.09,a=abs(e+wv*.5),wd=.15+wv*.5,band=1.-smoothstep(wd-.035-ds*.5,wd+.015+ds*.5,a),lip=exp(-pow((a-wd-.075)/(.055+ds*.5),2.))*(.6+.8*vn(g*7.));
    float tread=(1.-smoothstep(.008,.03,ds))*band*(.5+.5*sin((ph+abs(e)*1.2)*62.83));cut=max(cut,band*on);Ht=mix(Ht,-.030*band+.038*lip-.007*tread,max(band,min(1.,lip))*on);c*=1.-on*(.11*band+.05*tread-.05*lip*(1.-band));}}}
 vec3 Nm=normalize(vec3(-sl.x,1.,sl.y));
 {vec3 A=dFdx(vWp),B=dFdy(vWp),r1=cross(B,Nm),r2=cross(Nm,A);float d=dot(A,r1);vec3 t=(dFdx(Ht)*r1+dFdy(Ht)*r2)*sign(d)/max(abs(d),1e-7);Nm=normalize(Nm-t*min(1.,1.2/max(length(t),1e-4)));T*=1.-cut;}
 gN=normalize(Nm+vec3(-T.x,0.,T.y));gA=clamp(b.w,.4,1.1)*ao;gC=c;gR=.93;
 float el=uSunDir.y/max(length(uSunDir.xz),.001);gSun=mix(1.,smoothstep(-.035,.03,el-b.z),uShade);
 gGlint=(1.-smoothstep(.0015,.007,fm))*step(.72,h21(floor(g*900.)+5.));gJit=(vec3(h21(floor(g*900.)),h21(floor(g*900.)+19.),h21(floor(g*900.)+37.))-.5)*1.3;
 diffuseColor.rgb=c;}`;
