import * as THREE from 'three';
import { isWebKit } from './seen';
import { FACADE, FACADE_LIB } from './facade';
import { env } from './env';
import { dressU, PART_ATTR, PART_PLACE } from './dress';
import { skyU } from './sky';
import { BEACH, DESERT, SAND_LIB } from './sandMat';
import { SHORE, WATER, WATER_LIB, WATER_LIGHT, waterU } from './water';
import { colourless, SETS, bare, maps, parts, rooms, satellite, signs, touchTextures, type SetName } from './textures';

export { env };

type Patch = { vert?: string; vertMain?: string; frag?: string; color?: string; rough?: string; /** after the colour is written */ out?: string; metal?: string; emissive?: string; /** after all lights are summed */ light?: string; sets?: SetName[] };
const HEAD = 'uniform float uNight,uWet,uRain,uTime,uDust,uFar;uniform vec3 uSunDir,uFogSun,uFogC;varying vec3 vW,vWN;\n';
/** Lattice noise repeats every 500 m. Tiles start at multiples of 1000 m and the render origin moves in steps of 500 m, so no seam ever shows. */
const NOISE = /* glsl */`
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float wn(vec2 p,float f){p*=f;float P=max(1.,floor(500.*f+.5));vec2 i=floor(p),g=fract(p);g=g*g*(3.-2.*g);vec2 a=mod(i,P),b=mod(i+1.,P);return mix(mix(h21(a),h21(vec2(b.x,a.y)),g.x),mix(h21(vec2(a.x,b.y)),h21(b),g.x),g.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
vec3 gB;float gRough,gAO,gMetal;vec2 gDx,gDy;
// The same noise on axes turned by a 3-4-5 triangle, so the lattice of one layer never lines up with the next. It still repeats when the origin moves by 500 m.
float rn(vec2 p,float f,float k){p=k>0.?vec2(p.x*.8-p.y*.6,p.x*.6+p.y*.8):vec2(p.x*.6+p.y*.8,p.y*.6-p.x*.8);p*=f;float P=max(1.,floor(100.*f+.5));vec2 i=floor(p),g=fract(p);g=g*g*(3.-2.*g);vec2 a=mod(i,P),b=mod(i+1.,P);return mix(mix(h21(a),h21(vec2(b.x,a.y)),g.x),mix(h21(vec2(a.x,b.y)),h21(b),g.x),g.y);}
// clumps of turf in three sizes with dry spots. Each size fades before it gets smaller than a pixel.
vec3 turf(vec2 p){float f=max(length(gDx),length(gDy)),a=(rn(p,31.,1.)+rn(p,23.,-1.)-1.)*(1.-smoothstep(.01,.045,f)),b=(rn(p,7.,1.)+rn(p,5.,-1.)-1.)*(1.-smoothstep(.05,.2,f)),c=rn(p,1.1,1.)+rn(p,.7,-1.)-1.;return(1.+a*.62+b*.36+c*.2)*mix(vec3(1.),vec3(1.5,1.2,.95),smoothstep(.52,.86,wn(p,.22)*.7+wn(p,1.7)*.3)*.7);}
// where grass is thick: the same number for the ground colour and for the blades
/* the stripes of the mower, a metre wide, whole numbers of them in 500 m: grass that leans away from the eye is pale, grass that leans towards it is dark. v: direction of the look */
float mow(vec2 p,vec2 v){vec2 d=vec2(.94,.34);return 1.+.24*clamp(sin(dot(p,vec2(78.,-217.))*.01256637)*2.2,-1.,1.)*dot(normalize(v+1e-4),d);}
float sward(vec2 p,float raised){return raised>.5?smoothstep(.10,.30,wn(p,.03)*.7+wn(p,.5)*.3):smoothstep(.02,.27,wn(p,.11)*.7+wn(p,.9)*.3);}
struct TX{vec3 c;vec4 n;};
`;
/** One PBR set. Colour comes back divided by its mean. High quality blends two shifted copies picked by slow noise, which hides the tile. snap keeps a bonded pattern in register. */
const SAMPLE = /* glsl */`
void at(vec2 p){gDx=dFdx(p);gDy=dFdy(p);}
// a share w of the second copy. Four pixels in ten show one copy alone: they read one
vec4 two(sampler2D B,vec2 a,vec2 b,vec2 dx,vec2 dy,float w){if(w<=0.)return textureGrad(B,a,dx,dy);vec4 o=textureGrad(B,b,dx,dy);return w>=1.?o:mix(textureGrad(B,a,dx,dy),o,w);}
TX tx(sampler2D A,sampler2D B,vec2 p,float size,vec3 mean,float snap){
 vec2 uv=p/size,dx=gDx/size,dy=gDy/size;TX o;
#if QUALITY>1
 float l=wn(p,.16)*7.,i=floor(l),f=l-i;vec2 a=fract(sin(i*vec2(3.1,7.7)+1.)*43.7),b=fract(sin((i+1.)*vec2(3.1,7.7)+1.)*43.7);if(snap>0.){a=floor(a*snap)/snap;b=floor(b*snap)/snap;}
 vec3 ca=textureGrad(A,uv+a,dx,dy).rgb/mean,cb=textureGrad(A,uv+b,dx,dy).rgb/mean;float w=smoothstep(.2,.8,f-.12*dot(ca-cb,vec3(1.)));
 o.c=mix(ca,cb,w);o.n=two(B,uv+a,uv+b,dx,dy,w);
#else
 o.c=textureGrad(A,uv,dx,dy).rgb/mean;o.n=textureGrad(B,uv,dx,dy);
#endif
 o.n.xy=o.n.xy*2.-1.;return o;}
TX mx(TX a,TX b,float t){a.c=mix(a.c,b.c,t);a.n=mix(a.n,b.n,t);return a;}
TX tn(sampler2D B,vec2 p,float size){
 vec2 uv=p/size,dx=gDx/size,dy=gDy/size;TX o;o.c=vec3(1.);
#if QUALITY>1
 float l=wn(p,.16)*7.,i=floor(l);vec2 a=fract(sin(i*vec2(3.1,7.7)+1.)*43.7),b=fract(sin((i+1.)*vec2(3.1,7.7)+1.)*43.7);o.n=two(B,uv+a,uv+b,dx,dy,smoothstep(.2,.8,l-i));
#else
 o.n=textureGrad(B,uv,dx,dy);
#endif
 o.n.xy=o.n.xy*2.-1.;return o;}
void use(TX t){gRough=t.n.z;gAO=t.n.w;}
vec3 flatB(vec2 n){return vec3(n.x,0.,-n.y);}
`;
const g3 = (v: readonly number[]) => `vec3(${v.map(x => x.toFixed(4)).join(',')})`;
/** Sizes are rounded so that 500 m holds a whole number of tiles. */
const SIZE: Record<SetName, number> = { asphalt: 4, asphalt_new: 4, concrete: 4, plaster: 4, pavers: 3.125, kerb: 2, sand: 6.25, grass: 2.5, metal: 2, glass: 3.125, water: 12.5, sea: 100 };
const T = (s: SetName, p: string, snap = 0) => colourless(s) ? `tn(n_${s},${p},${SIZE[s].toFixed(3)})` : `tx(t_${s},n_${s},${p},${SIZE[s].toFixed(3)},${g3(SETS[s].mean)},${snap.toFixed(1)})`;

/** Haze is added before tone mapping, so the picture matches with and without the post chain. */
const FOG = /* glsl */`
#ifdef USE_FOG
{float q=fogDensity*vFogDepth;vec3 f=1.-exp(-q*q-q*exp(-q)*(1.-uNight)*vec3(.20,.36,.58));vec3 vd=normalize(vW-cameraPosition);float s=max(dot(vd,uSunDir),0.);outgoingLight=mix(min(outgoingLight,vec3(14.)),uFogC+uFogSun*(s*s*s*.35+pow(s,24.)*.65),f);}
#endif
`;
/** Column of the first map tile with mountains. West of it no slope of the desert reaches the rock threshold. */
const HAJAR = 50;
/** Relief that lives in the light only. Every period fits 500 m, like the noise. */
const RELIEF = /* glsl */`
float ridge(float n){return 1.-abs(2.*n-1.);}
vec3 relief(float h,vec3 n,vec3 a,vec3 b){vec3 r=cross(b,n),q=cross(n,a);float d=dot(a,r);vec3 t=(dFdx(h)*r+dFdy(h)*q)*sign(d)/max(abs(d),1e-7);return -t*min(1.,1.1/max(length(t),1e-4));}
// broken stones: tilt of the face, width of the joint, random number of the stone
vec4 stones(vec2 p,vec2 f){vec2 P=500.*f;float d1=9.,d2=9.;p*=f;vec2 i=floor(p),g=p-i,id=i;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(x,y),c=mod(i+o,P),v=o+.08+.84*vec2(h21(c+3.),h21(c+71.))-g;float e=dot(v,v);if(e<d1){d2=d1;d1=e;id=c;}else d2=min(d2,e);}return vec4(vec2(h21(id+17.),h21(id+5.))-.5,sqrt(d2)-sqrt(d1),h21(id+41.));}
// rock of the Hajar: gullies, tilted beds on steep faces, split blocks with dark varnish, and pale scree in the gullies and at the foot. rgb is the colour, a the height, T the tilt of the blocks
vec4 hajar(vec3 w,vec3 S,float slope,float fw,float gf,out vec2 T){vec2 q=w.xz+w.y*vec2(.55,-.4);float a=mix(.5,wn(q,.02),1.-smoothstep(20.,70.,fw)),b=rn(q,.09,1.),c=rn(q,.51,-1.),g=ridge(rn(q,.04,-1.)),r=ridge(b);T=vec2(0.);
 float m0=1.-smoothstep(6.,20.,fw),m1=1.-smoothstep(1.,4.,fw),m2=1.-smoothstep(.3,1.2,fw),m3=1.-smoothstep(.05,.22,fw);
 float L=(w.y+b*6.+a*9.+c*1.6)*.22+dot(w.xz,vec2(.08,.05)),i=floor(L),bed=.5-.5*cos(6.2832*(L-i)),tone=mix(h21(vec2(mod(i,5.),3.7)),h21(vec2(mod(i+1.,5.),3.7)),smoothstep(.7,1.,L-i)),scree=smoothstep(.56,.26,g*.6+r*.4+.25*(c-.5))*smoothstep(.95,.45,slope),steep=smoothstep(.25,.7,slope);
 vec3 k=mix(S*.80,mix(vec3(.060,.049,.041),vec3(.165,.128,.098),clamp(a*.5+tone*.5*(.4+.6*steep)+.1,0.,1.)),.62);k*=mix(1.,.74+.40*bed,m1*(.3+.7*steep))*(.70+.50*mix(.5,c,m1))*(.80+.34*mix(.6,g,1.-smoothstep(10.,40.,fw)))*(.80+.40*wn(q,.004));
 vec3 e=mix(S*1.05,vec3(.20,.165,.13),.35);float st=.5;
#if QUALITY>1
 if(m1>.01){float j=wn(q,1.9)-.5;vec4 v=stones(q+vec2(c-.5+j*.5,b-c-j)*1.9,vec2(.44,.18));float o=smoothstep(.0,.05+.5*wn(q,.8)+fw*.3,v.z);k*=mix(1.,(.80+.36*v.w)*(.74+.26*o),m1*(1.-scree));T+=v.xy*1.2*m1*(1.-scree);}
 if(m2>.01){float j=wn(q,5.3)-.5;vec4 v=stones(q+vec2(c-.5+j*.5,j)*.42,vec2(2.6,1.3));float o=smoothstep(.0,.16+fw,v.z);st=mix(.5,v.w,m2);k*=mix(1.,(.80+.38*v.w)*(.66+.34*o),m2);e*=mix(1.,.62+.38*o,m2);T+=v.xy*.75*m2;}
 if(m3>.01){vec4 v=stones(q,vec2(9.2,6.4));float o=smoothstep(.0,.22+fw*4.,v.z),z=mix(1.,(.80+.38*v.w)*(.62+.38*o),m3);k*=mix(1.,z,.6);e*=z;T+=v.xy*.5*m3*(.4+.6*scree);}
#else
 if(m1>.01){vec4 v=stones(q+vec2(c-.5,b-c)*1.6,vec2(1.1,.46));float z=mix(1.,(.70+.56*v.w)*(.70+.30*smoothstep(.0,.2+fw,v.z)),m1);k*=z;e*=mix(1.,z,.5);T+=v.xy*m1*(1.-.6*scree);}
#endif
 e*=.74+.52*st;k=mix(k,e,scree*.68);return vec4(k,(g*3.6+r*1.5)*m0+bed*.5*(1.-smoothstep(.5,2.,gf))*steep*(1.-scree));}
`;
/** What lies on the ground near the camera. Each cell of a grid holds one round thing at most, so a layer costs one look. Every layer goes before it is smaller than a pixel, and all repeat after 500 m like the noise. */
const LITTER = /* glsl */`
// x how much of the pixel it covers, y shade it throws beside it, z its random number, w height. n leans outwards
vec4 pebble(vec2 p,float f,float share,float px,out vec2 n){vec2 q=p*f,i=floor(q),g=q-i,c=mod(i,500.*f);float r0=h21(c+11.);n=vec2(0.);if(r0>share)return vec4(0.);float r=(.10+.20*h21(c+29.)),a=h21(c+53.)*6.283;vec2 o=vec2(h21(c+3.),h21(c+71.))*(1.-2.*r)+r,d=g-o;d=vec2(d.x*cos(a)+d.y*sin(a),d.y*cos(a)-d.x*sin(a))*vec2(1.,1.35);vec2 k=abs(d);float l=max(max(k.x*.80+k.y*.62,k.y*1.02+k.x*.18),abs(d.x-d.y*.7)*.86)/r,e=px*f/r,m=1.-smoothstep(1.-e,1.+e*.5,l);vec2 v=(g-o)/r,S=uSunDir.xz*min(3.,.75/max(uSunDir.y,.05));n=v*m*min(1.,l*1.2);/* a shadow as long as the sun is low */return vec4(m,(1.-smoothstep(.75,1.5,length(v+S*clamp(-dot(v,S)/max(dot(S,S),.01),0.,1.))))*(1.-m),r0/share,max(0.,1.-l*l));}
`;
const shoreU = { uShore: waterU.uShore, uShoreOn: waterU.uShoreOn, uOrg: waterU.uOrg };
let quality = 2;
/** Snow lies on what is flat, thinner where it is trodden. wn is the noise of all materials. Never in the shaders of the low tier: there only the flakes fall. */
const SNOW = 'if(uSnow>.001){ float up=normalize(vWN).y,sn=uSnow*smoothstep(.45,.80,up)*smoothstep(.10,.42,wn(vW.xz,.13)*.45+wn(vW.xz,.9)*.35+uSnow*.45); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.85,.92)*(.92+.08*wn(vW.xz,3.)),sn*.88); gB*=1.-sn*.7; gRough=mix(gRough,.78,sn); gMetal*=1.-sn; }';
export function patched(p: THREE.MeshStandardMaterialParameters, s: Patch, key: string) {
  const m = new THREE.MeshStandardMaterial(p), sets = s.sets ?? [], Q = quality;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, env, m.userData.uniforms ?? {}); for (const k of sets) { sh.uniforms[`t_${k}`] = maps[`t_${k}`]; sh.uniforms[`n_${k}`] = maps[`n_${k}`]; }
    sh.vertexShader = HEAD + (s.vert ?? '') + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;vWN=normal;\n${s.vertMain ?? ''}`);
    sh.fragmentShader = `#define QUALITY ${Q}\n` + HEAD + (Q > 1 ? 'uniform float uSnow;' : '') + sets.map(k => `uniform sampler2D ${colourless(k) ? '' : `t_${k},`}n_${k};`).join('') + NOISE + SAMPLE + (s.frag ?? '') + '\n' + sh.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>\ngB=vec3(0.);gRough=roughness;gAO=1.;gMetal=metalness;\n${s.color ?? ''}\n${key === 'water' || Q <= 1 ? '' : SNOW}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor=gRough;${s.rough ?? ''}`).replace('#include <opaque_fragment>', `#include <opaque_fragment>\n${s.out ?? ''}${/* Safari lost the 3D picture with the question for numbers that are none */ isWebKit() ? 'gl_FragColor.rgb=clamp(gl_FragColor.rgb,0.,500.);' : 'if(any(isnan(gl_FragColor.rgb))||any(isinf(gl_FragColor.rgb)))gl_FragColor.rgb=vec3(0.);gl_FragColor.rgb=clamp(gl_FragColor.rgb,0.,500.);'} /* a slope at the horizon can end in no number at all: one such pixel in the picture the car mirrors (probe.ts) spread over the whole car */`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\nmetalnessFactor=gMetal;${s.metal ?? ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{vec3 w=inverseTransformDirection(normal,viewMatrix);normal=normalize((viewMatrix*vec4(normalize(w+gB),0.)).xyz);}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${s.emissive ?? ''}`)
      // Normal variance inside one pixel widens the highlight. Glass and wet asphalt stay calm in motion.
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\n{vec3 a=dFdx(normal),b=dFdy(normal);float v=min(.5*(dot(a,a)+dot(b,b)),.18),r=material.roughness;material.roughness=min(1.,sqrt(sqrt(r*r*r*r+v)));}`)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse*=gAO;reflectedLight.indirectSpecular*=gAO*gAO;reflectedLight.directDiffuse*=mix(1.,gAO,.35);' + (s.light ?? ''))
      .replace('#include <opaque_fragment>', `${FOG}#include <opaque_fragment>`).replace('#include <fog_fragment>', '');
  };
  m.onBeforeRender = r => touchTextures(r as THREE.WebGLRenderer, Q > 1 ? 'high' : 'low');
  m.customProgramCacheKey = () => `${key}${Q}`;
  return m;
}

/**
 * World materials. Colours are linear albedo: roads and ground from Sentinel-2, facades and paint contrast from the photo palette in data/reference.
 * quality 1 takes one sample per map. quality 2 hides tiling, adds repairs, cracks, recessed windows and lamp reflections.
 */
export function makeMaterials(q: number) {
  quality = q > 1 ? 2 : 1;
  const road = patched({ color: 0xffffff, roughness: .9, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }, {
    sets: ['asphalt', 'asphalt_new', 'sand'],
    vert: 'attribute vec4 aRoad,aLane,aMisc;attribute vec2 aHem;varying vec4 vR,vL,vM;varying vec2 vH;\n', vertMain: 'vR=aRoad;vL=aLane;vM=aMisc;vH=aHem;',
    frag: /* glsl */`varying vec4 vR,vL,vM;varying vec2 vH;float gPaint,gPud;vec3 gLamp;
float ln(float d,float w){float a=fwidth(d);return (1.-smoothstep(w*.5-a*.5,w*.5+a*.75,abs(d)))*min(1.,w/max(a,.0001));}
bool bit(float f,float b){return mod(floor(f/b+.001),2.)>.5;}
float box2(vec2 d,vec2 h,vec2 a){vec2 q=1.-smoothstep(h-a*.5,h+a*.5,abs(d));return q.x*q.y;}
float gEye=0.;vec3 gEyeC=vec3(0.);
` + RELIEF.slice(0, RELIEF.indexOf('// rock of the Hajar')) + `/* m: the even light where a motorway goes on */ float lampEnd(float k,float m){return k<.5?.30:k<1.5?m:k<2.5?0.:.68;}`,
    color: /* glsl */`{
 float f=floor(vL.w+.5),lw=vL.z,tot=(vL.x+vL.y)*lw,x=vR.x+tot*.5,s=vR.y; vec2 p=vW.xz; at(p);
 float big=wn(p,.06),med=wn(p,.7),age=fract(vM.w*.37); float inLane=step(0.,x)*step(x,tot);
 /* Ribbons overlap in a junction. run is 0 there and 1 along the road, so inside it only world-space terms are left and all ribbons match. */
 /* A negative number at an end without a junction of its own says where the own asphalt of the piece begins, see begins() in mesh.ts. */
 bool mot=bit(f,8.); float tA=mot?abs(vM.x):vM.x,tB=mot?abs(vM.y):vM.y;
 float dA=s-tA,dB=vR.z-s-tB,jd=min(tA>.05?dA:99.,tB>.05?dB:99.),run=smoothstep(3.,14.,jd);
 /* own: metres past the line where the own surface begins. js: the same for a motorway piece that ends among streets, inside it is a street like them. */
 float own=min(tA>.05?dA:s+min(tA,0.),tB>.05?dB:vR.z-s+min(tB,0.)),js=min(vM.x<-.05?dA:99.,vM.y<-.05?dB:99.);
 bool hw=mot&&js>0.; /* paving added on the right where a lane begins or ends, src/core/tapers.ts */ float ex=hw&&vR.x>0.?max(0.,vR.w-tot*.5-2.22):0.;
 /* Motorways: dark, smooth and a little blue. In five dashcam pictures the asphalt has 0.15 to 0.21 of the light of the white paint. */
 float fresh=hw?1.:mot?0.:(1.-smoothstep(.26,.34,age))*smoothstep(-.12,.12,own); /* a relaid piece is only a little darker, half way to a new repair */ vec3 newC=hw?vec3(.0985,.0950,.0885):mix(vec3(.090,.085,.077),vec3(.117,.110,.099),fresh);
#if QUALITY>1
 vec2 pc2=vec2(s/17.,floor(x/lw));float ph2=h21(vec2(floor(pc2.x),pc2.y+floor(vM.w+.5)*3.)),px=fract(pc2.x)*17.,pw=4.+9.*h21(vec2(ph2*91.,3.)),py=fract(x/lw)*lw;
 /* No two repairs have the same width, their edges are cut by hand, and the tar in the joint is worn away in places. A straight dark frame looks like a fault of the picture. */
 float ph3=fract(ph2*57.3),pa=.25+.75*ph3,pb=lw-.25-.75*fract(ph3*13.7),wob=(wn(p,1.4)-.5)*.13,qx=px+wob,qy=py+(wn(p+9.,1.1)-.5)*.11,tar=hw?1.:.10+.75*smoothstep(.40,.72,wn(p+21.,.8));
 float patch_=step(hw?.90:.68,ph2)*inLane*step(.5,qx)*step(qx,pw)*step(pa,qy)*step(qy,pb);
 float seal=step(hw?.90:.68,ph2)*inLane*tar*max(max(ln(qx-.5,.045),ln(qx-pw,.045))*step(pa,qy)*step(qy,pb),max(ln(qy-pa,.045),ln(qy-pb,.045))*step(.5,qx)*step(qx,pw));
#else
 float patch_=0.,seal=0.;
#endif
 patch_*=run;seal*=run*(hw?.45:1.);float nw=max(fresh,patch_*.85); TX t; vec3 as;
 if(nw<.01){t=${T('asphalt', 'p')};as=t.c*vec3(.142,.134,.125);}
 else if(nw>.99){t=${T('asphalt_new', 'p')};as=t.c*newC;}
 else {t=${T('asphalt', 'p')};TX u=${T('asphalt_new', 'p')};as=mix(t.c*vec3(.142,.134,.125),u.c*newC,nw);t=mx(t,u,nw);}

#if QUALITY>1
 /* Smaller pictures of a texture lose their contrast, and the driver sees the road at a flat angle: the grain gets back what the distance took. */
 float pxm=max(length(gDx),length(gDy)),grain=(.20+1.2*smoothstep(.004,.045,pxm)*(1.-.6*smoothstep(.15,.5,pxm)))*(hw?.65:mix(.30,1.,nw)); /* the old surface has much grain of its own */ as*=clamp(1.+(dot(t.c,vec3(.333))-1.)*grain,.5,1.6);
#endif
 use(t); gB=flatB(t.n.xy)*(hw?.85:1.25); if(hw)as=mix(mix(as,newC*dot(as/newC,vec3(.333)),.5),newC,.4)*(1.-.16*patch_); else as*=1.-.24*patch_*fresh; float even=hw?.45:.75*step(2.5,vL.x+vL.y)*run; /* wide streets are even: pictures 1531479001 and 1541055737 show no patches of light and dark */ as*=mix(.86+.28*big+.10*(med-.5),1.,even);
 float lp=fract(x/lw),tr=exp(-pow(abs(abs(lp-.5)-.23)/.09,2.))*inLane,oil=exp(-pow(abs(lp-.5)/.10,2.))*inLane*run;tr*=run;
#if QUALITY>1
 /* Every lane has its own past: one is darker from oil and rubber, one paler. The change runs along the road over some 60 m. */
 float lane=floor(x/lw)+vM.w*7.,own_=h21(vec2(lane,floor(s/64.))),nxt=h21(vec2(lane,floor(s/64.)+1.)),past=mix(own_,nxt,smoothstep(.2,.8,fract(s/64.)))-.5; as*=1.+.10*past*inLane*run*step(1.5,vL.x+vL.y);
 { /* tyres and wind draw everything on the road out along it: long thin streaks, the finest go before they are thinner than a pixel */ float ax=fwidth(x),k1=wn(vec2(s*.09+vM.w*3.,x*4.3+40.),1.),k2=wn(vec2(s*.31,x*15.+90.),1.); as*=1.+run*(hw?.9:1.)*(.26*(k1-.5)*(1.-smoothstep(.1,.3,ax))+.20*(k2-.5)*(1.-smoothstep(.025,.075,ax))); }
 oil*=.8+1.5*wn(vec2(s*.37,lane*3.),.5); tr*=.75+.6*wn(vec2(s,lane*5.),.06);
#endif
 if(hw){ /* darker where the wheels run, a faint line of oil in the middle, paler towards the lane lines */ as*=1.-.20*tr-.36*oil*(.5+.5*wn(vec2(s,x*3.),.05))+.13*smoothstep(.34,.5,abs(lp-.5))*inLane+.07*(wn(p,.35)-.5)+.05*(wn(p,2.3)-.5); as*=1.+.10*smoothstep(.1,.5,abs(vR.x)-tot*.5-ex); }
 else as*=1.-.21*tr+.10*smoothstep(.34,.5,abs(lp-.5))*inLane*run-.30*oil*(.4+.6*wn(vec2(s,x*3.),.05))+(1.-even)*fresh*(.22*(wn(p,.35)-.5)+.12*(wn(p,2.3)-.5));
 /* wheels polish the asphalt a little: against a low sun the two tracks have a soft sheen. Much smoother than the rest they turn into white stripes there */ gRough*=1.-.07*tr;
#if QUALITY>1
 /* Tar seams catch grazing light. Fade before the seam becomes subpixel. */
 float seamGloss=clamp(seal,0.,1.)*(1.-smoothstep(.035,.14,pxm));
 gRough=mix(gRough,min(gRough,.48),.62*seamGloss);
#endif
#if QUALITY>1
 /* Paving joints: a thin one along each lane line, right beside the dashes, that comes and goes, and one across the whole road where a day of work ended. */
 if((hw||tot>6.)&&run>.01){float jl=(fract(x/lw+.5)-.5)*lw-.13,jw=.45*ln(jl,.018)*smoothstep(.35,.6,wn(vec2(s,floor(x/lw+.5)*37.+vM.w),.03))*inLane,jt=h21(vec2(floor(s/70.),vM.w)),ja=ln(mod(s,70.)-8.-54.*jt,.05);as*=1.-(.42*jw+.38*ja)*run;as*=1.+.05*run*(step(8.+54.*jt,mod(s,70.))-.5)*step(.4,jt);}
 float cr=wn(p,.22)*.86+wn(p,1.6)*.14-.5,ca=fwidth(cr);float crack=(1.-smoothstep(.004,.004+ca+.008,abs(cr)))*smoothstep(hw?.36:.24,hw?.52:.42,wn(p+37.,.05))*min(1.,.014/max(ca,.001))*(hw?.8:1.-.6*fresh);
 /* old cracks closed with a band of tar */ /* measured in metres across the crack: in the plain units of the noise a flat spot became a wide black pool, so the band also ends where the noise is flat */ float cm_=abs(cr)*pxm/max(ca,1e-5),band=hw?0.:(1.-smoothstep(.030,.075+pxm,cm_+.035*(wn(p,3.)-.5)))*smoothstep(.52,.62,wn(p+11.,.045))*min(1.,.05/max(pxm,.001))*smoothstep(.05,.13,ca/max(pxm,1e-5))*step(.35,fract(vM.w*.61))*(1.-fresh)*run;
 /* where a relaid piece begins, and where a motorway piece begins among streets, a joint of tar with an uneven edge, straight across the lane */
 if(mot?js<.4:age<.32){float jn=mot?abs(js):abs(own),jt=.05+.09*wn(p+5.,.22)+.03*wn(p,.05),jf=fwidth(s);seal=max(seal,(1.-smoothstep(jt-jf*.5,jt+jf*.5+.01,jn))*min(1.,jt/max(jf,.001))*(.7+.3*wn(p,.9)));}
 /* tired asphalt breaks into plates the size of a hand, in patches along the wheels of old streets */ float plate=0.,near_=1.-smoothstep(.02,.07,pxm);
 if(!hw&&near_>0.&&fresh<.5){float m=smoothstep(.60,.70,wn(p+63.,.04)*.72+wn(p+5.,.35)*.28)*(.35+.65*tr)*run*(1.-patch_);if(m>.02){vec4 v=stones(p+(vec2(wn(p,2.1),wn(p+9.,2.1))-.5)*.16,vec2(5.2,4.4));plate=(1.-smoothstep(.02,.06+pxm*5.,v.z))*m*near_;as*=1.+.16*(v.w-.5)*m*near_;}}
 /* drops of oil under engines that waited here, dry ones pale, fresh ones dark and smooth */
 if(!hw&&run>.3&&inLane>.5&&pxm<.2){vec2 c=p/vec2(2.5),i=mod(floor(c),200.),g=(fract(c)-.5)*2.5;float r0=h21(i+31.),dk=0.;if(r0<.30){vec2 o=g-(vec2(h21(i+3.),h21(i+8.))-.5)*1.5;float r=.05+.20*r0*r0*11.,l=length(o)+(wn(p,7.)-.5)*.10+(wn(p,2.)-.5)*.12;dk=(1.-smoothstep(r*.45,r+pxm,l))*(.35+.5*h21(i+15.));}as*=1.-.62*dk;gRough=mix(gRough,.45,dk*.7);}
 float tarH=seal; seal=max(seal,max(max(crack,plate*.9)*.75,band*.55)); as=mix(as,vec3(.034),seal*.75); gRough=mix(gRough,.55,seal*.6);
 float fine_=1.-smoothstep(.02,.10,pxm),iron=0.; vec2 ab=vec2(fwidth(s),fwidth(x))+1e-4;
 /* Dark twin streaks where cars brake for a light: the last metres before the stop line, and not in every lane. */
 {bool rr=x/lw>vL.y;float dd=rr?dB:dA;if(((rr&&bit(f,16.))||(!rr&&bit(f,32.)))&&dd>0.&&dd<40.){float h=h21(vec2(floor(x/lw),vM.w)),st=3.+8.*fract(h*7.3),en=st+9.+16.*fract(h*31.7),wv=(lp-.5)*lw+.10*sin(dd*.21+h*20.),wd=exp(-pow((abs(wv)-.74)/.085,4.));as*=1.-.42*wd*smoothstep(st,st+4.,dd)*(1.-smoothstep(en-5.,en,dd))*(.55+.45*wn(vec2(s*2.,x*22.),.7))*step(.35,h)*inLane;}}
 /* A steel joint across the deck of a bridge, with teeth, every 36 m, and dark tar beside it. */
 if(f>1023.5){float q=mod(s+9.,36.)-18.,te=.025*(abs(fract(x/.16)-.5)*4.-1.)*fine_,j=ln(q-te,.05),b=ln(q,.42);as*=1.-.30*b;as=mix(as,vec3(.16,.155,.15),ln(q,.24)*.55);as=mix(as,vec3(.012),j);gRough=mix(gRough,.5,ln(q,.24)*.6);}
 /* Iron lids over the drains stand in streets, not in motorways: a round one near the middle of a lane, a grate in the gutter. */
 if(!mot&&!bit(f,64.)&&!bit(f,1024.)&&run>.5&&pxm<.25){vec2 cm=vec2(floor(s/29.),vM.w);float h=h21(cm+5.);if(h>.35){float ln_=floor(h21(cm+9.)*(vL.x+vL.y)),sx=(floor(s/29.)+.5)*29.+(h21(cm+2.)-.5)*22.;vec2 d=vec2(s-sx,x-(ln_+.5+(h21(cm+7.)-.5)*.24)*lw);float l=length(d),w=max(ab.x,ab.y),disc=1.-smoothstep(.34-w,.34+w,l),rim=ln(l-.325,.03),gap=ln(l-.29,.014),/* gone before its lines are as thin as a pixel, or they turn into loose dots */ cell=max(ln((fract(d.x/.085)-.5)*.085,.02),ln((fract(d.y/.085)-.5)*.085,.02))*(1.-smoothstep(.006,.016,max(w,pxm)));as=mix(as,vec3(.075,.068,.062)*(1.+.5*(cell-.5)*step(l,.27)+.5*rim-.7*gap)*(.85+.3*wn(p,3.)),disc);as*=1.-.35*(1.-smoothstep(.34,.52,l))*(1.-disc)*(.5+wn(p,5.)*.6);iron=max(iron,disc);}
  float eg=vR.w-abs(vR.x),gs=mod(s+h21(vec2(vM.w,sign(vR.x)))*23.,23.)-11.5;if(eg<.36&&vH.x+vH.y>1.){float g=box2(vec2(gs,eg-.17),vec2(.34,.135),ab),bars=smoothstep(.0,1.,ln((fract(gs/.068)-.5)*.068,.034));as=mix(as,mix(vec3(.010),vec3(.095,.088,.08),mix(bars,.5,1.-fine_)),g);iron=max(iron,g*mix(bars,.5,1.-fine_));} gRough=mix(gRough,.46,iron);gMetal=mix(gMetal,.35,iron);}
#endif
 float ed=vR.w-abs(vR.x),sn=wn(p,.9)*.6+wn(p,.12)*.8; float sandy=(1.-smoothstep(.0,.22+1.5*sn*sn,ed))*(bit(f,8.)?.38:.85)*run; sandy=max(sandy,uDust*smoothstep(.25,1.5,sn+.25*uDust)*.62);
 if(!bit(f,4.)){ if(bit(f,2048.))sandy*=smoothstep(2.,17.,s+2.*sn); if(bit(f,4096.))sandy*=smoothstep(2.,17.,vR.z-s+2.*sn); }
 if(bit(f,4.)){ /* a track of sand ends in a ragged edge where it meets asphalt, and thin veils of sand lie on the street */ float off=99.; if(bit(f,2048.))off=s-max(vM.x,0.); if(bit(f,4096.))off=min(off,vR.z-s-max(vM.y,0.)); off+=(wn(p,.42)-.5)*5.+(wn(p,1.7)-.5)*2.+(t.n.w-.7)*1.5; sandy=max(smoothstep(-.6,2.4,off),.45*smoothstep(-5.,1.,off)*smoothstep(.35,.7,wn(p,.8)*.6+wn(p,3.1)*.4));}
 if(sandy>.01){TX u=${T('sand', 'p')};vec3 sc=u.c*(bit(f,4.)?vec3(.31,.235,.165)*(1.-.16*tr):vec3(.30,.235,.165));float k=sandy*(bit(f,4.)?1.:clamp(.35+1.3*(1.-t.n.w)+sandy*.6,0.,1.));as=mix(as,sc,k);gB=mix(gB,flatB(u.n.xy)*.6,k);gRough=mix(gRough,.95,k);}
 if(bit(f,128.)&&!bit(f,4.)) as*=1.+.12*run;
 gPaint=0.; vec3 pc=vec3(.66,.655,.62);
 if(bit(f,2.)&&!bit(f,4.)){
  float on=smoothstep(-.3,.3,dA)*smoothstep(-.3,.3,dB); /* 3 m of paint and 6 m of gap, fitted to the ground plane of four pictures of Sheikh Zayed Road */ float per=9.,dl=3.,wl=hw?.16:.13;
  float ph=mod(s,per),aa=fwidth(s); float dash=smoothstep(-aa*.5,aa*.5+.02,ph)*(1.-smoothstep(dl-aa*.5,dl+aa*.5+.02,ph)); dash=mix(dash,dl/per,clamp(aa/per*2.-.3,0.,1.));
  float k=floor(x/lw+.5),d=x-k*lw,inner=step(.5,k)*step(k,vL.x+vL.y-.5); bool centre=vL.x>.5&&vL.y>.5&&abs(k-vL.y)<.5;
  bool right=k>vL.y; bool sol=(right&&bit(f,16.)&&dB<32.)||(!right&&bit(f,32.)&&dA<32.);
  if(centre) gPaint=max(ln(d-.13,.12),ln(d+.13,.12))*on; else gPaint=inner*ln(d,wl)*(sol?1.:dash)*on;
  float ew=hw?.19:.15,el=max(bit(f,512.)?0.:ln(x-.12,ew)*step(-.25,vH.x),bit(f,256.)?0.:ln(x-tot-ex+.12,ew)*step(-.25,vH.y))*on; /* no line inside the lanes of another road */ if(el>gPaint&&(vL.x+vL.y>1.5)){gPaint=el;pc=vec3(.60,.37,.055);} if(bit(f,256.))gPaint=max(gPaint,ln(x-tot-1.55,.22)*on);
 }
#if QUALITY>1
 /* Reflectors between the dashes of a wide road and on its yellow edges. The lamps of the car light them from far away. */
 gEye=0.;if(hw&&bit(f,2.)&&run>.5&&vL.x+vL.y>1.5){float q9=mod(s,9.)-6.,k=clamp(floor(x/lw+.5),0.,vL.x+vL.y),d=x-k*lw;bool sd=k<.5||k>vL.x+vL.y-.5;if(sd)d=k<.5?x+.10:x-tot-ex-.10;vec2 ad=vec2(fwidth(s),fwidth(x));float b=box2(vec2(q9,d),vec2(.055,.05),ad)*min(1.,.11/ad.x)*min(1.,.10/ad.y)*step(-.25,min(vH.x,vH.y));gEye=b;gEyeC=k<.5&&vL.y<.5?vec3(1.,.62,.10):sd?vec3(1.,.62,.10):vec3(1.,.97,.88);as=mix(as,gEyeC*.55,b*.9);gRough=mix(gRough,.3,b);}
#endif
 float wear=smoothstep(.16,.46,wn(p,1.2)*.35+wn(p,5.)*.2+t.n.w*.38)*(1.-.30*tr); gPaint*=mix(.50,1.,wear)*(1.-sandy*.8);
#if QUALITY>1
 if(gPaint>.001){ /* chips: thin paint breaks off the stones first, most at the edge and where wheels cross it */ float c0=wn(p,11.)*.45+wn(p,37.)*.35+(1.-t.n.w)*.5,ch=smoothstep(.60,.74,c0+.10*tr+.16*(1.-wear)+.10*(1.-smoothstep(.5,1.,gPaint))); gPaint*=1.-(hw?.55:.85)*mix(ch,.18,smoothstep(.02,.08,pxm)); }
#endif
 diffuseColor.rgb=mix(as,pc*(.88+.12*t.c),gPaint*.96); gB*=1.-.55*gPaint; gRough=mix(gRough,.62,gPaint);
#if QUALITY>1
 /* The paint is 3 mm thick: its edge catches the light. */ float rl_=1.-smoothstep(.03,.16,pxm);if(rl_>.01){ /* what a low sun shows: long shallow waves and wheel ruts, the step of a repair, tar that stands up, cracks that go down. One height for all of it */ float hh=gPaint*.0032*fine_+wn(p,.55)*(hw?.006:.013)+wn(p,2.3)*(hw?.0010:.0024)-tr*(hw?.0015:.004)+patch_*.004*(1.-sandy)+(tarH*.0020+band*.0016-(crack*.55+plate)*.0055*near_)*(1.-iron)*(1.-smoothstep(.01,.05,pxm))+iron*.004;gB+=relief(hh,vec3(0.,1.,0.),dFdx(vW),dFdy(vW))*rl_;}
#endif
 /* The road turns dark first. Water stands in the low places only once it is soaked, and is the last to go. */
 float soak=smoothstep(0.,.45,uWet),pool=smoothstep(.40,1.,uWet); gPud=smoothstep(0.,.15,pool)*smoothstep(.76-.17*pool,.84-.10*pool,wn(p,.2)*.7+med*.18+.12*(1.-t.n.w)+.10*tr); diffuseColor.rgb*=1.-soak*mix(.42,.55,gPud)*(1.-.5*gPaint); gB*=1.-.9*gPud; gRough=mix(gRough,mix(gRough*.52,mix(.10,.34,max(uRain,uNight)),gPud)/* drops keep a puddle moving, and by night a smooth one shows every street lamp as a big white patch with its own outline */,soak); gAO=mix(1.,gAO,1.-.7*gPud)*(1.-soak*mix(.12,.24,gPud)); /* houses, cars and the road itself take part of the sky away from the mirror: no white sheet over the road by day */
#if QUALITY>1
 if(uRain>.02){ /* a ring is 4 cm wide: it goes before it is thinner than two pixels */ float px=length(fwidth(vViewPosition)),fd=1.-smoothstep(.007,.019,px); if(fd>.01){ vec2 rp=vec2(0.); for(int k=0;k<2;k++){ float K=float(k); vec2 g=p*(2.9+K*1.9)+K*.37,i=floor(g); float h=h21(i+K*17.),tt=uTime*1.25+h*9.,n=mod(floor(tt),61.),a=fract(tt); vec2 d=g-i-.5-(vec2(h21(i+n*3.1),h21(i.yx+n*5.7))-.5)*.4; float r=length(d),o=r-a*.40; rp+=d/max(r,.01)*sin(o*55.)*exp(-o*o*420.)*(1.-a)*step(h21(i+n+2.),.25+uRain*.7); } gB+=vec3(rp.x,0.,rp.y)*(.10+.75*gPud)*soak*fd; } }
#endif
 gLamp=vec3(0.);
 if(vM.z>=0.&&uNight>.01){ float LZ=floor(vM.z+.5),L0=mod(LZ,32.),ea=lampEnd(mod(floor(LZ/32.),4.),mot&&vM.x>-.05?.50:.44),eb=lampEnd(mod(floor(LZ/128.),4.),mot&&vM.y>-.05?.50:.44); /* at a joint both pieces reach the same light */ float fa=vM.x>.05?smoothstep(3.,14.,dA):smoothstep(0.,12.,s),fb=vM.y>.05?smoothstep(3.,14.,dB):smoothstep(0.,12.,vR.z-s); float gap=LZ>511.5?38.:42.,q=mod(s-L0+gap*.5,gap)-gap*.5; vec2 d=vec2(q,vR.w-2.-vR.x)*vec2(.055,.075); float big_=mot?smoothstep(0.,14.,js):0.,lat=vR.w-2.-vR.x; vec3 lc=mix(vec3(1.,.84,.65),vec3(1.,.94,.84),big_); /* white lamps on motorways, warm ones in streets */ gLamp=lc*mix(eb,mix(ea,mix(1.25*exp(-dot(d,d)*1.6)+.06,.05+1.15*exp(-q*q*.0085)*(.30+.70*exp(-lat*lat*.0045)),big_),fa),fb)*(hw?.50:.58); /* a mast of a motorway throws its light over all lanes, in a pool that is dark at its ends. A piece of motorway that runs among streets has their light. src/render/lamps.ts adds the light that also falls on cars and walls */
#if QUALITY>1
  { /* The mirror of the lamps: clear in water, and on a dry road a long soft shine where wheels have polished it. */ vec2 ax=dFdx(vR.xy),ay=dFdy(vR.xy);float det=gDx.x*gDy.y-gDx.y*gDy.x;vec3 r=reflect(normalize(vW-cameraPosition),vec3(0.,1.,0.)); if(abs(det)>1e-9){vec2 k=vec2(r.x*gDy.y-r.z*gDy.x,gDx.x*r.z-gDx.y*r.x)/det,h=vR.yx+(ax*k.x+ay*k.y).yx*(9./max(r.y,.02)); h.x=mod(h.x-L0+gap*.5,gap)-gap*.5; h.y-=vR.w-2.; float sp=.45+.55*(1.-gPud); gLamp*=1.-.78*uWet; gLamp+=lc*exp(-h.x*h.x/(18.+500.*sp*sp)-h.y*h.y/(.35+7.*sp*sp))*(.55+.55*gPud)*(.03+.97*pow(1.-r.y,4.))/max(.05,dot(diffuseColor.rgb,vec3(.333)))*max(uWet*.08,(hw?.030:.018)*(1.+3.*tr)*(1.-sandy))*fa*fb; }}
#else
  /* a wet road takes the colour of the lamps far ahead, where the eye looks along it */ gLamp*=1.+uWet*2.4*pow(1.-clamp(normalize(cameraPosition-vW).y,0.,1.),7.);
#endif
 }
 if(bit(f,64.)) gLamp=max(gLamp,vec3(1.,.55,.16)*(.62+(.55+.5*cos(vR.y*.8976))*exp(-pow(max(0.,vR.w-abs(vR.x)-1.3),2.)*.07))/max(uNight,.35)); /* a pool under each lamp, 7 m apart */
}`,
    emissive: `totalEmissiveRadiance+=diffuseColor.rgb*gLamp*max(uNight,mod(floor(vL.w/64.+.001),2.)>.5?.35:0.);
#if QUALITY>1
 {float d=length(vW-cameraPosition);totalEmissiveRadiance+=gEyeC*gEye*uNight*5.*smoothstep(130.,30.,d)*smoothstep(2.,9.,d);}
#endif`,
    /* how much of a mirror the road is here, for the reflections in wetAir.ts */ out: 'gl_FragColor.a=1.+max(smoothstep(.1,.6,uWet)*mix(.40*(1.-.5*gPaint),.92,gPud),.16*uNight*(1.-.5*gPaint));',
  }, 'road');

  const walk = patched({ roughness: .9 }, {
    sets: ['pavers', 'kerb', 'grass', 'sand', 'asphalt'],
    vert: 'attribute float aKind;varying float vK;\n', vertMain: 'vK=aKind;', frag: 'varying float vK;' + RELIEF.slice(0, RELIEF.indexOf('// broken stones')),
    color: /* glsl */`{ vec2 p=vW.xz; vec3 c; TX t;
 if(vK<.5){ at(p); t=${T('pavers', 'p', 8)}; float a=wn(p,.008),b=wn(p+91.,.012); c=t.c*vec3(1.05,1.04,1.02)*mix(mix(vec3(.318,.272,.226),vec3(.296,.281,.260),smoothstep(.45,.6,a)),vec3(.33,.20,.145),smoothstep(.68,.76,b)*.8)*(.86+.28*wn(p,.09)); use(t); gB=flatB(t.n.xy); if(vK>.2)c=t.c*vec3(.40,.205,.165)*(.86+.28*wn(p,.09)); /* red paving beside Sheikh Zayed Road */ float d=uDust*.5+.18*smoothstep(.55,.9,wn(p,.3)); c=mix(c,vec3(.34,.265,.185),d);
#if QUALITY>1
  { /* years of feet: blocks that sank a little, sand that stays in the joints, spilled tea, chewing gum */ float px=max(length(gDx),length(gDy)),w=1.-smoothstep(.02,.09,px); if(w>.01){ c=mix(c,vec3(.36,.285,.20),(1.-t.n.w)*.55*w); vec2 k_=p/1.7,i=mod(floor(k_),294.),g=(fract(k_)-.5)*1.7; float r0=h21(i+7.); vec2 o=g-(vec2(h21(i+3.),h21(i+13.))-.5); float l=length(o); if(r0<.42) c*=1.-(r0<.26?.55*(1.-smoothstep(.014,.020+px,l)):.26*smoothstep(1.,.86,l/(.10+.9*(r0-.26))+(wn(p,5.)-.5)*.55))*w; gB+=relief(wn(p,1.1)*.009+wn(p,4.3)*.0016,vec3(0.,1.,0.),dFdx(vW),dFdy(vW))*w; gRough=clamp(gRough+.16*(wn(p,.8)-.5),.3,1.); } }
#endif
 }
 else if(vK<1.5){ at(p); float g=sward(p,1.); TX a=${T('sand', 'p')},b=${T('grass', 'p')}; g=clamp(g+(b.n.w-.6)*g*(1.-g)*4.,0.,1.); t=mx(a,b,g); c=mix(a.c*vec3(.29,.225,.16),b.c*vec3(.074,.094,.038)*turf(p),g); use(t); gB=flatB(t.n.xy); }
 else if(vK>7.5){ /* promenade: long slabs of pale granite with darker bands, a coping of stone at the water */ at(p); t=${T('kerb', 'p')}; vec3 N=normalize(vWN); vec2 g=p/vec2(1.2,.6); g.x+=.5*mod(floor(g.y),2.); vec2 id=floor(g),q=abs(fract(g)-.5),a=fwidth(g); float j=max(smoothstep(.496-a.x,.5,q.x)*min(1.,.012/a.x),smoothstep(.492-a.y,.5,q.y)*min(1.,.024/a.y)),cp=smoothstep(8.35,8.45,vK),bd=step(.86,fract(p.x*.083+p.y*.047)); c=mix(mix(vec3(.47,.44,.39),vec3(.40,.375,.335),h21(id)),vec3(.27,.255,.235),bd*.7)*(.86+.24*wn(p,.09)); c=mix(c,vec3(.55,.525,.475),cp)*mix(vec3(1.),t.c,.45); c*=1.-.55*j*(1.-cp); use(t); gB=flatB(t.n.xy*.35); gRough=.72; c=mix(c,vec3(.34,.265,.185),uDust*.5+.10*smoothstep(.55,.9,wn(p,.3))); }
 else if(vK>6.5){ /* ribbed slabs for blind people: 40 cm squares with round studs */ vec3 N=normalize(vWN); vec2 f=normalize(vec2(N.x,N.z)),q=vec2(dot(p,f),dot(p,vec2(-f.y,f.x))); at(p); t=${T('kerb', 'p')}; vec2 g=fract(q/.067)-.5,j=abs(fract(q/.4)-.5),a=fwidth(q); float px=max(a.x,a.y),l=length(g)/.36,m=(1.-smoothstep(.75,1.,l))*(1.-smoothstep(.02,.07,px)),jo=max(smoothstep(.485-a.x,.5,j.x),smoothstep(.485-a.y,.5,j.y))*(1.-smoothstep(.05,.2,px)); c=vec3(.50,.335,.065)*mix(vec3(1.),t.c,.6)*(.84+.3*wn(p,.6))*(1.-.5*jo)*(1.+.18*m); use(t); vec2 b=g*smoothstep(.55,1.,l)*(1.-step(1.,l))*2.2*(1.-smoothstep(.02,.07,px)); gB=vec3(0.,1.,0.)-N+vec3(f.x*b.x-f.y*b.y,0.,f.y*b.x+f.x*b.y); c=mix(c,vec3(.34,.265,.185),.10+uDust*.5); }
 else if(vK>4.5){ /* sandstone of the old quarters: rows of cut slabs, sand in the joints */ at(p); t=${T('kerb', 'p')}; vec2 g=vec2(p.x*.94+p.y*.34,p.y*.94-p.x*.34)/vec2(.80,.42); float rw=floor(g.y); g.x+=h21(vec2(rw,3.))*7.; vec2 id=floor(g),q=abs(fract(g)-.5),a=fwidth(g); float fa=smoothstep(.25,.9,max(a.x,a.y)),j=max(smoothstep(.482-a.x,.494,q.x),smoothstep(.468-a.y,.486,q.y))*(1.-fa),r=mix(h21(id),.5,fa),u=wn(p,.12); c=mix(vec3(.47,.345,.205),vec3(.52,.405,.265),r)*(.84+.22*r)*(.88+.24*u)*mix(vec3(1.),t.c,.4); c=mix(c,vec3(.27,.19,.11),j*.6); use(t); gB=flatB(t.n.xy*.35); gRough=.86; }
 else if(vK<2.5){ at(p); t=${T('asphalt', 'p')}; c=t.c*vec3(.142,.134,.125)*(.86+.28*wn(p,.06)+.10*(wn(p,.7)-.5)); use(t); gB=flatB(t.n.xy); }
 else { vec3 N=normalize(vWN),Ta=normalize(vec3(N.z,0.,-N.x)); bool tp=vK>5.5; float u=abs(Ta.x)>abs(Ta.z)?p.x:p.y; vec2 k=vec2(u,tp?dot(p,normalize(vec2(N.x,N.z)+1e-6)):-vW.y*1.5); at(k); t=${T('kerb', 'k')}; use(t); float lum=dot(t.c,vec3(.333)),chip=1.-smoothstep(.40,.64,lum),aa=clamp(fwidth(u*.5),.0001,.5),b=smoothstep(-aa,aa,abs(fract(u*.5)-.5)-.25); b=mix(b,.5,smoothstep(.25,.5,aa)); float lk=fract(vK+.05)-.05/* 2.9999 is a 3 too, or two kinds of kerb mix pixel by pixel */,st=lk>.3?0.:lk>.1?1.:wn(p,.008);
  vec3 pt=st<.42?vec3(.40,.375,.335):mix(vec3(.028),st<.72?vec3(.60,.38,.05):vec3(.66,.65,.62),b); c=mix(pt*t.c,vec3(.36,.335,.29),chip*.8); gB=tp?(vec3(0.,1.,0.)-N)*smoothstep(.90,.975,N.y)/* the round edge keeps its own */+flatB(t.n.xy)*.5:(Ta*t.n.x+vec3(0.,t.n.y,0.))*.8; if(tp)c=mix(c,vec3(.34,.28,.21),.16+.35*smoothstep(.45,.8,wn(p,.6))); float ja=fwidth(u),jo=(1.-smoothstep(.006,.006+ja,abs(fract(u+.5)-.5)))*min(1.,.012/max(ja,1e-4)); /* a joint after every stone of one metre */ c*=1.-.72*jo; c*=.80+.20*smoothstep(-.02,.12,wn(p,2.)*.1);
#if QUALITY>1
  { float px=length(fwidth(vW)),w=1.-smoothstep(.02,.08,px); if(w>.01){ if(!tp){ /* rubber where a tyre touched, dirt that rain splashed up */ float ru=smoothstep(.60,.74,wn(vec2(u*.55,vW.y*7.),1.)*.75+wn(vec2(u*3.,vW.y*30.),1.)*.25); c*=1.-.42*ru*w; } float md=(fract(u+.5)-.5); gB+=(Ta*sign(md)*-1.)*(1.-smoothstep(.004,.022,abs(md)))*-.55*w; gRough=clamp(gRough+.2*(wn(k,3.)-.5),.3,1.); } }
#endif
 }
 diffuseColor.rgb=c*(1.-.38*uWet); gRough=mix(gRough,gRough*.68,uWet); }`,
    emissive: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.82,.62)*.12*uNight;', /* wet paving shines too, less than the road */ out: 'gl_FragColor.a=1.+.10*smoothstep(.2,.7,uWet)*step(.8,vWN.y)*(vK>.5&&vK<1.5?0.:1.);',
  }, 'walk');

  const wall = patched({ roughness: .85, side: THREE.DoubleSide }, {
    sets: ['concrete', 'plaster', 'pavers'],
    vert: 'attribute vec3 aWall;varying vec3 vA;varying vec3 vLoc;\n', vertMain: 'vA=aWall;vLoc=position;', frag: /* glsl */`varying vec3 vA;varying vec3 vLoc;vec3 gTun=vec3(0.);float ln1(float d,float w,float a){return clamp((w+a)*.5-d,0.,min(w,a))/max(a,1e-4);}
/* The painted wall of the Trade Centre tunnel, our own drawing: a red panel, and a ribbon in green, white and black that waves away from it. x metres along, y above the road */
vec4 ribbon(float x,float y){float n=floor(x/64.);x-=n*64.+14.;if(mod(n,2.)>.5)x=36.-x;float a=fwidth(y)+.01,e=1.-smoothstep(8.,34.,x),w=.42*(.25+.75*e),m=3.05+.42*sin(x*.42)*smoothstep(0.,5.,x)*(.3+.7*e),k=(m+1.5*w-y)/w,c=fwidth(x)+.01;
 float in_=smoothstep(0.,a/w,k)*(1.-smoothstep(3.-a/w,3.,k))*smoothstep(-.3,-.3+c,x)*(1.-smoothstep(34.,34.+c,x)); vec3 col=k<1.?vec3(.035,.20,.075):k<2.?vec3(.72,.70,.64):vec3(.025);
 float u=x-.10*sin(y*2.),l=1.9+.45*abs(abs(u+5.)-2.6)/2.1,r=smoothstep(-9.6,-9.6+c,u)*(1.-smoothstep(-.5,-.5+c,u))*smoothstep(.42,.42+c,abs(u+5.))*smoothstep(l-a,l,y)*(1.-smoothstep(4.3,4.3+a,y)); return vec4(mix(col,vec3(.46,.035,.03),r),max(in_,r));}` + SHORE,
    color: /* glsl */`{ vec3 N=normalize(vWN),Ta=abs(N.y)>.7?vec3(1.,0.,0.):normalize(vec3(N.z,0.,-N.x)),Bi=abs(N.y)>.7?vec3(0.,0.,-1.):vec3(0.,1.,0.); vec2 k=vec2(dot(vLoc,Ta),abs(N.y)>.7?vLoc.z:-vLoc.y); at(k); TX t; vec3 c; float j=0.;
 if(vA.x>.5&&vA.x<1.5){ t=${T('plaster', 'k')}; vec2 g=k/vec2(1.5,1.5);g.x+=.5*mod(floor(g.y),2.);vec2 q=abs(fract(g)-.5),a=fwidth(g);float m=max(smoothstep(.5-.012-a.x,.5-.004,q.x),smoothstep(.5-.012-a.y,.5-.004,q.y));j=m*min(1.,.02/max(max(a.x,a.y),.02)); c=t.c*vec3(.46,.37,.265)*(.92+.16*h21(floor(g))); }
 else if(vA.x>1.5&&vA.x<2.5&&!gl_FrontFacing){ vec2 p=abs(N.y)>.7?vW.xz:k; at(p); t=${T('pavers', 'p')}; c=t.c*vec3(.37,.315,.25)*(.86+.28*wn(p,.09)); } /* a tunnel seen from outside */
 else if(vA.x>3.5){ /* smooth pale concrete of bridges: 4 deck, 5 back of the wall with upright ribs */ t=${T('concrete', 'k')}; c=mix(vec3(.385,.395,.395),t.c*vec3(.375,.385,.385),.28)*(.95+.10*wn(vW.xz+vW.y,.35)); t.n.xy*=.35; t.n.z=mix(t.n.z,.75,.5); if(fract(vA.x)>.1)c*=vec3(1.16,.87,.60); /* sand coloured bridges of Downtown */ c*=1.-.45*smoothstep(-.5,-.95,vWN.y); /* the belly lies in shade that no shadow map holds */ float a=fwidth(vA.y),sj=ln1(abs(mod(vA.y+1.5,12.)-1.5),.03,a); j=.8*sj; if(vA.x<4.5&&fract(vA.x)>.1&&vA.z>2.&&vWN.y<-.2){ /* a red brown band with a lattice and four square fields in turn on the side of the girder, picture 1531479001 */ float u=mod(vA.y,24.),v=(vA.z-2.)*.8,av=fwidth(v)+.004,au=fwidth(u)+.004,in_=smoothstep(.14,.14+av,v)*smoothstep(.66,.66-av,v),la=in_*smoothstep(3.,3.+au,u)*smoothstep(15.,15.-au,u),fi=smoothstep(.10,.10+av,v)*smoothstep(.70,.70-av,v)*step(17.5,u)*step(u,22.3)*smoothstep(.40,.40-au,abs(fract((u-17.5)/1.2)-.5)*1.); vec2 d=abs(fract(vec2(u+v,u-v)/.42)-.5)*.42; float bar=max(ln1(d.x,.07,au+av),ln1(d.y,.07,au+av)); c=mix(c,vec3(.30,.135,.07)*mix(.62,1.15,bar),la*.9); c=mix(c,vec3(.33,.16,.085)*(.8+.2*smoothstep(.1,.5,v)),fi*.9); } if(vA.x>4.5){j=max(j,.6*ln1(abs(fract(vA.y/.45)-.5)*.45,.05,a));} }
 else { t=${T('concrete', 'k')}; c=t.c*vec3(.40,.375,.33);
  if(vA.x>1.5&&vA.x<2.5){ /* a tunnel from inside. Two pictures show a dark ceiling, a row of round yellow lamps along each side and yellow light */
   float q0=abs(mod(vA.y+3.5,7.)-3.5);
   if(N.y<-.7){ c=t.c*vec3(.085,.070,.052); gTun=vec3(1.,.50,.10)*(.10+.9*exp(-pow(vA.z-1.3,2.)*.45)); }
   else { vec2 g=vec2(vA.y/1.2,vA.z/.6),q=abs(fract(g)-.5),a=fwidth(g); float low=1.-smoothstep(2.5,2.5+a.y*.6+.01,vA.z); j=low*.5*max(smoothstep(.492-a.x,.5,q.x)*min(1.,.016/a.x),smoothstep(.485-a.y,.5,q.y)*min(1.,.03/a.y));
    c=mix(t.c*vec3(.40,.37,.32),mix(vA.x>2.2?vec3(.70,.44,.10):vec3(.62,.61,.57),t.c*.5,.2),low); t.n.z=mix(t.n.z,.35,low);
    if(vA.x>2.2){ vec4 r=ribbon(vA.y,vA.z); c=mix(c,r.rgb*(.85+.15*t.c.g),r.a*.97); j*=1.-r.a; t.n.z=mix(t.n.z,.9,r.a); }
    if(vA.z<.30){ float b=fwidth(vA.y)+.01; c=mix(vec3(.60,.58,.53),vec3(.04),clamp((abs(mod(vA.y,1.)-.5)-.25)/b+.5,0.,1.)); }
    gTun=vec3(1.,.54,.14)*(.50+1.3*exp(-q0*q0*.16-max(0.,4.9-vA.z)*.46)); } } if(vA.x>2.5){ /* quay: courses of dressed stone, dark and green where the water reaches. On a beach it is wet sand */
  float up=vW.y-vA.y,u=wn(k,.4),sand=uShoreOn>.5?min(SHORE_AT(vW.xz).y*2.2,1.):0.; vec2 g=k/vec2(1.6,.55); g.x+=.5*mod(floor(g.y),2.); vec2 q=abs(fract(g)-.5),a=fwidth(g); j=max(smoothstep(.488-a.x,.5,q.x)*min(1.,.020/a.x),smoothstep(.465-a.y,.5,q.y)*min(1.,.06/a.y))*(1.-sand);
  c=t.c*vec3(.43,.385,.315)*(.74+.40*h21(floor(g)))*(.85+.3*u); c=mix(c,vec3(.30,.235,.155)*t.c,sand); float wet=smoothstep(.50,.22,up+.22*u); c*=mix(1.,.42,wet); c=mix(c,vec3(.040,.052,.026),(1.-sand)*smoothstep(.22,.02,up+.16*u)*.85); c*=1.+.35*(1.-sand)*smoothstep(.10,.0,abs(up-.62-.15*u)); t.n.z=mix(t.n.z,.24,wet); } }
 use(t); gB=Ta*t.n.x+Bi*t.n.y; c*=1.-.45*j; diffuseColor.rgb=mix(c,vec3(.36,.28,.20),uDust*.25)*(1.-.25*uWet); }`,
    emissive: 'if(vA.x>1.5&&vA.x<2.5&&gl_FrontFacing){ totalEmissiveRadiance+=diffuseColor.rgb*gTun; if(vWN.y<-.7){ vec2 l=vec2(mod(vA.y+3.5,7.)-3.5,vA.z-1.3); float a=max(fwidth(l.x),fwidth(l.y))+.01,d=length(l); totalEmissiveRadiance+=vec3(1.,.60,.16)*(16.*clamp((.26-d)/a+.5,0.,1.)*min(1.,.52/a)+.55*exp(-d*d*1.3)+.05*exp(-l.y*l.y*.8)); } } else totalEmissiveRadiance+=diffuseColor.rgb*vec3(.80,.84,1.)*.08*uNight;',
  }, 'wall'); wall.userData.uniforms = shoreU;

  const water = patched({ color: 0xffffff, roughness: .08, metalness: 0 }, {
    sets: ['water', 'sea'], frag: WATER_LIB, color: WATER, light: WATER_LIGHT,
  }, 'water'); water.userData.uniforms = { ...skyU, ...waterU };

  const building = patched({ roughness: .88, metalness: 0 }, {
    sets: ['plaster', 'concrete', 'metal', 'glass'],
    vert: 'attribute vec4 aFace,aB;attribute vec3 aRoof;varying vec4 vF;flat varying vec4 vB;flat varying vec3 vRoof;\n', vertMain: 'vF=aFace;vB=aB;vRoof=aRoof;', frag: RELIEF.slice(0, RELIEF.indexOf('// broken stones')) + FACADE_LIB, color: FACADE.replace(/@(\w+)\((\w+)\)/g, (_, k, v) => T(k as SetName, v)),
    emissive: 'totalEmissiveRadiance+=gEm*(1.+.4*uNight)+gLit*gLc*uNight*.30; totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.79,.55)*uNight*.10*(1.-smoothstep(0.,14.,vF.y))*step(vB.w,.5);', light: 'reflectedLight.directDiffuse*=gSh;reflectedLight.directSpecular*=gSh;',
  }, 'building'); building.userData.uniforms = { uSigns: signs, uRooms: rooms, uBare: bare, ...(q > 1 ? { uParts: parts } : {}) };

  const balcony = patched({ color: 0xffffff, roughness: .8, alphaToCoverage: q > 1, side: THREE.DoubleSide }, {
    sets: ['plaster'], vert: 'attribute float aT;varying float vT;varying vec3 vP;varying float vWd;\n', vertMain: 'vT=aT;vP=position;vWd=length(instanceMatrix[0].xyz);vW=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;vWN=mat3(instanceMatrix)*normal;',
    frag: 'varying float vT;varying vec3 vP;varying float vWd;',
    color: /* glsl */`{ vec2 p=vec2(vP.x*vWd+vP.z,-vW.y); at(p); TX t=${T('plaster', 'p')}; use(t); vec3 c=diffuseColor.rgb*t.c; float rail=step(.17,vP.y);
 if(rail>.5&&vT>.5){ if(vT<1.5){ float u=(abs(vP.z)<1.07?vP.z:vP.x*vWd)/.11,w=fwidth(u),b=1.-smoothstep(.16-w*.5,.16+w*.5,abs(fract(u)-.5)); b=mix(b,.34,smoothstep(.5,1.4,w)); b=max(b,step(1.04,vP.y)); diffuseColor.a=b; c=vec3(.10,.095,.09); gRough=.45; gMetal=.5; }
  else { float cap=step(1.05,vP.y); c=mix(vec3(.24,.36,.38),vec3(.55),cap); gRough=mix(.08,.35,cap); gMetal=.75; } }
 if(vP.y>1.125){ if(vT>.5) discard; c=vec3(.30,.31,.32); gRough=.4; gMetal=.5; }
 if(rail<.5&&vWN.y<-.5) gAO=.45; /* the ceiling of the storey below */
 diffuseColor.rgb=mix(c,vec3(.42,.33,.23),uDust*.22)*(1.-.18*uWet); if(diffuseColor.a<.02) discard; }`,
    emissive: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(.80,.84,1.)*uNight*.07;',
  }, 'balcony');

  /** Parts of the walls, boxes from grammar.ts. vL is the place on the box in metres, vS its size, so the edges can be worn and the root at the wall lies in shade. */
  const dress = (reach: number) => { const m = patched({ roughness: .85, metalness: 0 }, {
    sets: ['plaster', 'concrete'], vert: PART_ATTR + 'varying vec3 vL;flat varying vec3 vS;flat varying vec4 vC;\n', vertMain: PART_PLACE + 'vL=vec3((position.x+.5)*partS.x,position.y*partS.y,position.z*partS.z);vS=partS;vC=vec4(aTone.rgb*aTone.rgb*1.53787e-5,mod(aTone.a+.01,16.));vW=(modelMatrix*vec4(transformed,1.)).xyz;vWN=partN;transformedNormal=normalMatrix*partN;vNormal=normalize(transformedNormal);',
    frag: 'varying vec3 vL;flat varying vec3 vS;flat varying vec4 vC;' + RELIEF.slice(0, RELIEF.indexOf('// broken stones')),
    color: /* glsl */`{ vec3 N=normalize(vWN); float K=floor(vC.w+.5); vec2 p=abs(N.y)>.5?vW.xz:vec2(dot(vW.xz,abs(N.x)>abs(N.z)?vec2(.17,1.):vec2(1.,.17)),-vW.y); at(p); float px=length(fwidth(vL)); vec3 c=vC.rgb;
 if(K>7.5&&K<8.5){ /* leaves */ vec2 q=(abs(N.y)>.5?vL.xz:abs(dot(vWN,vec3(vWN.x,0.,vWN.z)))>.5?vec2(vL.x+vL.z,vL.y):vL.xy); vec2 e=vec2(abs(vL.x/vS.x-.5),abs(vL.y/vS.y-.5))*2.; float h=wn(q+vC.r*91.,13.)*.6+wn(q*1.7+3.,31.)*.4; if(h<.30+.42*dot(e,e)*.5) discard; c*=.55+1.1*h; gRough=.7; gAO*=.45+.55*vL.y/vS.y; }
 else if(K>9.5){ /* branches: leaves and petals in three layers, thin where a strand ends, each one turned to its own side */ bool flat_=vS.y<.05&&N.y>.75,fall=N.y>.3&&!flat_; vec2 q=flat_||fall?vec2(vL.x,vS.z-vL.z):vL.xy; float hh=flat_||fall?vS.z:vS.y,vv=q.y/max(hh,.01),uu=abs(vL.x/vS.x-.5)*2.,sd=vC.r*91.+vS.x*37.;
  float st=wn(vec2(q.x+sd,3.),4.3),low=flat_?.0:(1.-st)*.95-.12,full=smoothstep(low-.05,low+.25,vv)*(1.-smoothstep(.62+.3*st,1.,uu)); if(flat_) full=.30*(1.-uu*uu); if(vL.z<vS.z-.004&&!fall&&!flat_||N.y<-.3) discard;
  float hit=-1.; vec2 ln=vec2(0.); float sh=1.; bool pet=false; float cs=mix(.075,.11,smoothstep(.004,.02,px)); for(int i=0;i<3;i++){ vec2 g=(q+sd+vec2(float(i)*.037,float(i)*.051))/cs,id=floor(g); float h=h21(id+float(i)*17.),h2=fract(h*37.7),an=h*6.283; if(h2>full*1.15) continue; vec2 f=g-id-.5-.18*vec2(cos(an*3.),sin(an*5.)); f=mat2(cos(an),-sin(an),sin(an),cos(an))*f; float w=.30*(1.-pow(abs(f.x)/.52,2.)); if(abs(f.x)<.52&&abs(f.y)<w){ hit=float(i); sh=.62+.5*h2-.13*float(i)+.25*step(abs(f.y),.03); ln=vec2(cos(an),sin(an))*.55; pet=wn(id+sd,.21)*.6+.5*h>mix(.42,.62,vv); break; } }
  float far=smoothstep(.02,.05,px); if(hit<0.&&h21(floor(q/cs)+3.)>far*full*.9) discard; c=pet||flat_||hit<0.&&h21(floor(q/cs))>.4?c*sh:vec3(.060,.125,.030)*sh; vec3 Ta=normalize(vec3(N.z,1e-5,-N.x)); gB=Ta*ln.x+vec3(0.,ln.y,0.); gRough=.75; gAO*=mix(.55,1.,vv); }
 else if(K>8.5&&K<9.5){ vec2 q=vL.xy/vS.xy*2.-1.; float r=length(q); if(r>1.) discard; vec3 Ta=normalize(vec3(N.z,1e-5,-N.x)); gB=-(Ta*q.x+vec3(0.,q.y,0.))*.45; c*=.94+.06*step(.93,r); c=mix(c,vec3(.12),1.-smoothstep(.05,.08,r)); c*=.85+.2*wn(vL.xy+vC.r*40.,2.); gRough=.55; }
 else if(K>6.5&&K<7.5){ float f_=vL.x*21.+sin(vL.y*3.+vL.x*5.)*.8; vec3 Ta=normalize(vec3(N.z,1e-5,-N.x)); gB=Ta*cos(f_)*.35; c*=.86+.14*sin(f_); c*=mix(1.,.55+.45*step(.5,fract(vL.x*5.5)),step(.62,fract(vC.r*61.)*step(vS.y,1.))); gRough=.95; }
 else if(K<1.5||K>5.5&&K<9.5){ TX t; if(K>.5&&K<1.5) t=${T('concrete', 'p')}; else t=${T('plaster', 'p')}; use(t); vec3 Ta=normalize(vec3(N.z,1e-5,-N.x)); gB=abs(N.y)>.5?flatB(t.n.xy)*.6:(Ta*t.n.x+vec3(0.,t.n.y,0.))*.7; c*=mix(vec3(1.),t.c,.75);
  /* dust on top, rain marks that run down the front from the upper edge, edges rubbed lighter */
  c=mix(c,vec3(.40,.35,.27),smoothstep(.5,1.,N.y)*.45); float run=smoothstep(.50,.80,wn(vec2(p.x+7.,vW.y*.05),3.1))*smoothstep(.9,0.,vS.y-vL.y)*step(abs(N.y),.5); c*=1.-.20*run; c*=.90+.14*wn(p,.35);
  if(px<.05){ vec2 e=min(vL.xy,vS.xy-vL.xy); float w=1.-smoothstep(.02,.05,px),q=min(e.x,e.y); c*=1.+.14*w*(1.-smoothstep(.0,.025,q)); }
  if(K>5.5) gRough=.6; }
 else if(K<2.5){ gRough=.42; gMetal=.35; } else if(K<3.5){ gRough=.5; gMetal=.4; } else if(K<4.5){ gRough=.06; gMetal=.55; } else gRough=.6;
#if QUALITY>1
 if((K<4.5||K>5.5&&K<6.5)&&px<.06){ /* close up: a round edge that catches the light, and what the thing is made of */ float w=1.-smoothstep(.015,.06,px),sd=vC.r*91.+vS.x*7.; vec3 d=max(min(vL,vS-vL),0.); float e=max(min(d.x,d.y),min(max(d.x,d.y),d.z)) /* the middle one: the smallest is the face itself */,r=min(K<1.5?.016:.007,min(vS.x,min(vS.y,vS.z))*.3),b=1.-min(e/r,1.),h=-b*b*r*.55;
  vec2 q=abs(N.y)>.5?vL.xz:vec2(d.z<d.x?vL.x:vL.z,vL.y); if(vS.x>vS.y*1.2) q=q.yx; /* q.y runs along the length */ q+=sd;
  if(K>5.5){ /* boards with a groove between them, grain drawn out along the board, a knot here and there */ float bw=.115,bi=floor(q.x/bw),bx_=abs(fract(q.x/bw)-.5)*bw,g=1.-smoothstep(.0,.004+px,.5*bw-bx_),ph=h21(vec2(bi,3.)); vec2 z=vec2(q.x,q.y*.045+ph*9.); float gr=wn(z,31.)*.6+wn(z,97.)*.4,rg=.5+.5*sin((q.x*70.+wn(vec2(q.x*.6,q.y*.12+ph*5.),7.)*26.)); vec2 kn=vec2(fract(q.x/bw)-.5,(fract(q.y/1.3+ph)-.5)*4.); float knot=(1.-smoothstep(.10,.20,length(kn)))*step(.55,fract(ph*7.)); c*=mix(1.,(.74+.38*gr)*(.88+.18*rg)*(.88+.24*ph)*(1.-.45*knot),w); c*=1.-.65*g*w; h+=-.0035*g+.0011*gr+.0005*rg; gRough=mix(gRough,.52+.25*gr,w); }
  else if(K<1.5) h+=wn(p,1.7)*.005+wn(p,6.1)*.0012;
  else if(K<2.5){ /* powder coat: not quite flat, dull with dust, scratched, rust where water stands at the lower edge */ float s1=wn(p,.9),s2=wn(vec2(p.x*9.,p.y),2.3); h+=wn(p,2.7)*.0022+wn(p,71.)*.00006; gRough=clamp(.36+.30*s1+.10*(s2-.5),.2,.8); float ru=smoothstep(.30,.0,vL.y)*smoothstep(.58,.74,wn(vec2(p.x*3.,p.y*.8),2.1))*step(.4,fract(sd*3.7))*step(vS.x+vS.z,3.); c=mix(c,vec3(.17,.075,.03),ru*.55*w); gMetal*=1.-ru; gRough=mix(gRough,.9,ru); c*=.88+.20*s1; }
  else if(K<3.5) gRough=.38+.3*wn(p,1.3);
  else h+=wn(p,1.1)*.0035;
  gB+=relief(h,N,dFdx(vW),dFdy(vW))*w; if(K<3.5) c*=1.+.22*b*w; }
#endif
 /* no sun map holds the shade right under a slab and in the corner at the wall */ gAO*=mix(1.,.42,smoothstep(-.3,-.9,N.y)); gAO*=mix(.62,1.,smoothstep(0.,.22,vL.z+step(vS.z,.12)*.2));
 diffuseColor.rgb=mix(c,vec3(.42,.33,.23),uDust*.22)*(1.-.18*uWet); }`,
    emissive: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(.80,.84,1.)*uNight*.07; if(vC.w>4.5&&vC.w<5.5) totalEmissiveRadiance+=vC.rgb*uNight*2.2;',
  }, 'dress'); m.userData.uniforms = { ...dressU, uClass: { value: reach } }; return m; };

  /** key and base add the Sentinel-2 colour of that map tile. Without them the painted ground map is used alone.
   *  Open land (aOpen) carries the ripples and the dunes of sandMat.ts (2 marks a mesh that brings its own, it keeps plain sand), aDune the crest of a real dune, lawns and the ground beside buildings and roads carry plain soil. In the tiles of the Hajar (uHajar) slopes turn to rock and flat ground to gravel. Heights are never changed, only the light. */
  const ground = (map: THREE.Texture | null, key?: string, base = './world/') => {
    const m = patched({ map, color: 0xffffff, roughness: 1 }, {
      sets: ['sand', 'grass', 'concrete'],
      vert: 'attribute float aOpen;attribute vec3 aDune;varying float vOpen;varying vec3 vDune;varying vec3 vLoc;\n', vertMain: 'vLoc=position;vOpen=aOpen;vDune=aDune;', frag: 'varying vec3 vLoc;varying float vOpen;varying vec3 vDune;uniform sampler2D uSat,uLand;uniform float uSatOn,uHajar,uLandOn;' + SHORE + RELIEF + LITTER + SAND_LIB,
      color: /* glsl */`{ vec2 p=vW.xz,G=p+vec2(uOrg.x,-uOrg.y); at(p); vec3 M=diffuseColor.rgb; float gr=smoothstep(.015,.07,M.g-M.r*1.02),grey=(1.-smoothstep(.12,.32,(M.r-M.b)/max(M.r,.01)))*(1.-gr);
 float city=smoothstep(.022,.045,M.b-M.r)*grey; M=mix(M,vec3(.40,.375,.335),city); /* paved plots between towers, painted cold in paintSplat() */
 vec3 S=M*mix(vec3(.62,.62,.70),vec3(.70,.625,.525),grey); if(uSatOn>.5){ vec2 u=vec2(vLoc.x,1000.+vLoc.z)/1000.; u=(u*127.+.5)/128.; vec3 q=texture2D(uSat,u).rgb; float ls=dot(q,vec3(.3,.59,.11)),lm=dot(S,vec3(.3,.59,.11)); gr=max(gr,smoothstep(-.012,.020,q.g-q.r)); S=mix(q,S*ls/max(lm,.01),mix(.20,.45,max(gr,grey))); }
#if QUALITY>1
 /* Metres to the edge of a lawn (inside above 0) and to the next paving or wall (outside above 0), from turf.ts */ vec2 E=vec2(-4.,4.); if(uLandOn>.5){ E=texture2D(uLand,vec2(vLoc.x,-vLoc.z)/1000.).rg*7.96875-4.; float ew=max(length(gDx),length(gDy)); gr=smoothstep(-.02-ew*.5,.03+ew*.5,E.x+((wn(p,2.9)-.5)*.10+(rn(p,13.,1.)-.5)*.07)*(1.-smoothstep(.02,.12,ew)));
  /* bare soil between the lawns has no green of the blurred picture */ float hue_=(1.-gr)*smoothstep(-.02,.03,S.g-S.r*.86); S=mix(S,dot(S,vec3(.3,.59,.11))*vec3(1.24,.965,.70),hue_*.85); }
#endif
 /* how much of the ground is beach */ float bz=0.; vec2 sh=vec2(-64.,0.);
#if QUALITY>1
 if(uShoreOn>.5){ sh=SHORE_AT(p); float sf=smoothstep(.55,.95,sh.y); bz=(1.-gr)*min(sh.y*2.2,1.)*smoothstep(mix(16.,62.,sf),mix(7.,40.,sf),abs(sh.x)+9.*(wn(p,.05)-.5)); }
#endif
 float lot=smoothstep(.70,.80,(M.r-M.b)/max(M.r,.01)+.10*(wn(p,.31)-.5)+.07*(wn(p,1.3)-.5))*(1.-gr); if(lot>0.) S=mix(S,vec3(.47,.37,.25)*(.80+.34*wn(p,.16)),lot*.75); /* sand lot between houses, worn by cars */
 float open_=(1.-gr)*(1.-grey),fw=sqrt(length(gDx)*length(gDy)),gf=max(length(gDx),length(gDy)),Hr=0.,wild=0.; /* height of the rock. gf: the long side of the pixel on the ground, relief ends before it covers a crest */ vec2 Tl=vec2(0.);float warm=smoothstep(.36,.47,(S.r-S.b)/max(S.r,.01)); vec3 N=vWN,dX=dFdx(vW),dY=dFdy(vW);
 if(uHajar>.5&&N.y>.9999){ N=normalize(cross(dX,dY)); N*=N.y<0.?-1.:1.; } /* pieces beside roads and water carry no slope of their own */
 float slope=length(N.xz)/max(N.y,.05),rock=uHajar*smoothstep(.10,.27,slope+.07*(wn(p,.05)-.5))*(1.-gr*.8),grav=uHajar*(1.-warm)*(1.-gr)*(1.-rock),rip=open_*(1.-rock)*(1.-grav)*smoothstep(.12,.62,vOpen+.24*(wn(p,.06)-.5)); rip=max(rip,lot*.3);
 TX a,slab; bool had=rip<=.99; if(!had)a=${T('sand', 'p')}; else { slab=${T('concrete', 'p')}; a=slab; a.c=mix(vec3(1.),a.c,1.5)*(.90+.20*wn(p,1.3)); if(rip>.01){ TX b=${T('sand', 'p')}; a=mx(a,b,rip); } }
 vec3 c=S*a.c; TX t=a;
 float sandy=0.,far_=smoothstep(27000.,30500.,uOrg.x+p.x); /* round Al Lahbab the sand lies right up to the roads */ wild=(1.-gr)*(1.-rock)*(1.-grav)*max(smoothstep(.0,mix(.8,.12,far_),vOpen)*mix(.3,1.,max(warm,far_))*max(uHajar,smoothstep(12.,34.,vW.y)),smoothstep(.12,.6,vDune.y))*step(vOpen,1.5);
 if(wild>.004){${DESERT} }
 if(grav>.01){ float k=grav*(1.-grey),u=wn(p,.45),m=k*(1.-smoothstep(.06,.3,fw)); c*=mix(1.,.80+.40*u,k);
#if QUALITY>1
 if(m>.01){ vec4 v=stones(p,vec2(5.2,4.4)); float o=smoothstep(.0,.2+fw*3.,v.z),z=smoothstep(.45,.75,v.w*.7+u*.4); c*=mix(1.,mix(1.,(.62+.7*v.w)*(.6+.4*o),z),m); Tl+=v.xy*.6*z*m; }
#else
 c*=mix(1.,.72+.56*wn(p,2.7),m);
#endif
 }
 if(rock>.01){ TX b=a;
#if QUALITY>1
 bool ex=abs(N.x)>abs(N.z); gDx=ex?dX.zy:dX.xy; gDy=ex?dY.zy:dY.xy; vec2 pv=ex?vW.zy:vW.xy; b=mx(b,${T('concrete', 'pv')},smoothstep(.35,.8,slope)); at(p);
#endif
 vec2 q; vec4 R=hajar(vW,S,slope,fw,gf,q); Tl+=q*rock; vec3 k=R.rgb*mix(vec3(1.),b.c,.8); c=mix(c,k,rock); t=mx(t,b,rock); t.n.z=mix(t.n.z,.94,rock); Hr=R.a; }
 if(gr>.01){ TX b=${T('grass', 'p')}; float k=clamp(gr+(b.n.w-.62)*2.*gr*(1.-gr)-(1.-sward(p,0.))*.45*gr,0.,1.); c=mix(c,b.c*mix(vec3(.074,.094,.039),S,.20)*(.82+.36*wn(p,.05))*turf(p)*mix(mow(p,p-cameraPosition.xz),1.,smoothstep(.2,.9,length(gDx)+length(gDy))),k); t=mx(t,b,k); }
 float gk=0.; if(grey>.01){ TX b; if(had)b=slab; else b=${T('concrete', 'p')}; float yd=step(.52,h21(floor(vW.xz/140.)+3.)); vec2 sz=vec2(2.5),pg=p/sz;
#if QUALITY>1
 if(yd>.5){ sz=vec2(.2,.1); pg=vec2(p.x*.8-p.y*.6,p.x*.6+p.y*.8)/sz; } /* interlock paving in running bond, else cast slabs */
#else
 if(yd>.5){ sz=vec2(1.2,.6); pg=p/sz; }
#endif
 pg.x+=.5*yd*mod(floor(pg.y),2.); vec2 cell=floor(pg),g=abs(fract(pg)-.5),w=max((abs(gDx)+abs(gDy))/sz,vec2(1e-4)); float tn=1.-smoothstep(.25,.9,max(w.x,w.y)),jw=yd*.03; float j=max(smoothstep(.494-jw*.5-w.x,.5,g.x)*min(1.,(.012+jw)/w.x),smoothstep(.494-jw-w.y,.5,g.y)*min(1.,(.012+jw*2.)/w.y));
 float k=max(grey*smoothstep(.12,.24,wn(p,.13)*.6+wn(p,1.1)*.4+.06),city);
#if QUALITY>1
 /* paved beside walls and kerbs, bare soil in the middle of a plot, with a ragged edge where sand lies over the stones */ if(uLandOn>.5) k=grey*smoothstep(3.75,2.9,E.y+(wn(p,.31)-.5)*1.7+(wn(p,2.3)-.5)*.8+(b.n.w-.6)*.6); k=max(k,city);
#endif
 vec3 pv=b.c*S*(1.-.42*j)*mix(1.,.80+.40*h21(mod(cell,500.)+7.),tn*yd)*(1.-.16*smoothstep(.5,.8,wn(p,.8)*.6+wn(p,.16)*.4)); 
 if(city>.01){ /* squares between towers: fields of their own tone with a course of pale stone around them, spots of oil and gum, sand that the wind left */ vec2 f=p/6.4,w_=max((abs(gDx)+abs(gDy))/6.4,vec2(1e-4)),a_=abs(fract(f)-.5); float n_=1.-smoothstep(.15,.7,max(w_.x,w_.y)),co=max(smoothstep(.462-w_.x,.462+w_.x,a_.x),smoothstep(.462-w_.y,.462+w_.y,a_.y)),sp=smoothstep(.60,.78,wn(p,1.15)*.6+wn(p,.37)*.4),dr=smoothstep(.50,.80,wn(p+60.,.085)*.7+wn(p,.6)*.3);
  pv*=mix(1.,1.18*mix(1.10,mix(.86+.26*h21(floor(f)+3.),1.42,co),n_),city); pv*=1.-.26*sp*city; pv=mix(pv,vec3(.44,.37,.275)*b.c,.34*dr*city); }
 c=mix(c,pv,k); t=mx(t,b,k); gk=k; }
 float big=wn(p,.018),mid=wn(p,.11); c*=(.86+.28*big)*(.90+.20*mid);
#if QUALITY>1
 /* Bare soil near the eye: grains, small stones, a crust that breaks, sand that wheels have pressed along the kerb. */
 { float bare=(1.-gr)*(1.-rock)*(1.-gk*.85)*(1.-sandy)*(1.-bz)*step(vOpen,1.5),n1=1.-smoothstep(.012,.05,gf),n2=1.-smoothstep(.05,.30,gf),n3=1.-smoothstep(.2,1.4,gf),flat_=1.-smoothstep(.55,.95,vOpen);
  if(bare>.02&&n3>.01){ float cl=wn(p,.21)*.62+wn(p,.83)*.38,cr=wn(p,1.9)*.55+rn(p,4.7,1.)*.45,crust=smoothstep(.46,.60,cl+.22*(cr-.5))*flat_; c*=mix(1.,mix(1.07,.80,crust)*(.90+.20*cr),bare*n3*(.35+.65*flat_)); t.n.xy*=mix(1.,.45,crust*bare); /* pressed soil has no ripples */
   { /* cars and people cross an empty plot on the same lines: two ruts of a tyre and a trampled path, along slow curves */ vec2 e1=vec2(.6,0.);float a0=wn(p,.017),b0=wn(p+140.,.023);vec2 ga=vec2(wn(p+e1,.017)-a0,wn(p+e1.yx,.017)-a0)/.6,gb=vec2(wn(p+140.+e1,.023)-b0,wn(p+140.+e1.yx,.023)-b0)/.6;float da=(a0-.5)/max(length(ga),.004),db=(b0-.52)/max(length(gb),.005),rw=.13+.05*wn(p,.7),ru=(exp(-pow((abs(da)-.76)/rw,2.))+.6*exp(-pow((abs(da+2.6)-.76)/rw,2.)))*smoothstep(.35,.5,wn(p+30.,.031)),pa=exp(-pow(db/.34,4.)),tk=bare*flat_*n3;float tread=mix(1.,.72+.56*step(.5,fract((p.x*ga.y-p.y*ga.x)/max(length(ga),.001)*7.)),n2);c*=1.-.26*ru*tk*tread;c=mix(c,c*vec3(1.16,1.14,1.10),pa*tk);t.n.xy*=1.-.7*max(ru,pa)*bare;}
  if(uLandOn>.5&&E.y>-.2){ /* two ruts along the edge of the road, and pale sand blown against the kerb */ float w1=.30*(wn(p,.06)-.5)*3.+.12*(wn(p,.4)-.5),r1=E.y-1.25+w1,r2=E.y-2.75+w1,on=smoothstep(.42,.62,wn(p+70.,.022)*.7+wn(p,.13)*.3)*flat_,k=(exp(-r1*r1*26.)+exp(-r2*r2*26.))*on; c*=1.-.20*k*bare*n3; t.n.xy*=1.-.6*k*bare; float e=smoothstep(.75,.0,E.y+.5*(wn(p,.7)-.5)); c=mix(c,vec3(.40,.315,.215)*a.c,e*.55*bare*(1.-uWet)); c*=1.-.38*exp(-max(E.y,0.)*13.)*n3; }
   if(n2>.01){ vec2 q; vec4 v=pebble(p,5.2,.03+.16*smoothstep(.45,.75,cl),gf,q); v*=bare*n2*(.25+.75*flat_); float tone=fract(v.z*17.); vec3 sc=mix(mix(vec3(.23,.20,.165),vec3(.42,.36,.28),tone),vec3(.62,.60,.55),step(.95,tone)); float rub=1.+4.*smoothstep(1.8,.2,abs(E.y-.3));if(tone<.035*rub)sc=tone<.012*rub?vec3(.05,.17,.34):tone<.022*rub?vec3(.45,.05,.04):vec3(.66,.65,.60); /* a scrap of paper or plastic now and then */ c=mix(c*(1.-.45*v.y),sc,v.x); Tl+=q*.8*v.x; t.n.z=mix(t.n.z,.7,v.x); }
   if(n1>.01){ vec2 q; vec4 v=pebble(p+.37,14.,.20+.35*cl,gf,q)*bare*n1; c=mix(c*(1.-.35*v.y),c*mix(.62,1.45,fract(v.z*17.)),v.x); Tl+=q*.6*v.x; float gz=rn(p,83.,1.)+rn(p,61.,-1.)-1.; c*=1.+.42*gz*bare*n1; } } }
 if(gr>.01&&uLandOn>.5){ /* watered lawn: damp and darker in places, a trimmed dark edge, and a strip of concrete where it ends in sand */ float damp=smoothstep(.52,.80,wn(p,.35)*.6+wn(p,.09)*.4); c*=mix(1.,.74,damp*gr); c*=mix(1.,.70,(1.-smoothstep(.0,.22,E.x))*gr); }
 if(uLandOn>.5&&E.y>.30){ float w=max(gf,.004),st=smoothstep(-.135-w,-.135+w*.3,E.x)*(1.-smoothstep(-.02-w*.3,-.02+w,E.x))*min(1.,.115/w)*(1.-smoothstep(.12,.5,gf)); if(st>.003){ c=mix(c,vec3(.33,.305,.265)*(.80+.34*wn(p,1.7))*(.92+.16*rn(p,37.,1.)),st); t.n.xy*=1.-st; t.n.z=mix(t.n.z,.85,st); } }
${BEACH.replace('SANDTX', T('sand', 'p'))}#endif
 use(t); gB=flatB(t.n.xy)*mix(1.,.45,grey*(1.-bz))+N-vWN+relief(Hr,N,dX,dY)*rock*(1.-smoothstep(3.,10.,gf))+vec3(Tl.x,0.,Tl.y); c=mix(c,vec3(.36,.275,.19)*a.c,uDust*.35*(1.-gr*.5)); diffuseColor.rgb=c*(1.-.40*uWet); gRough=mix(gRough,.5,uWet*.7); }`,
      emissive: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(.80,.84,1.)*.12*uNight;',
    }, 'ground');
    m.name = 'ground'; m.userData.uniforms = { uSat: { value: null }, uSatOn: { value: 0 }, uHajar: { value: 0 }, uLand: { value: null }, uLandOn: { value: 0 }, ...shoreU }; if (key) attachSat(m, key, base); return m;
  };

  /** The land beyond the loaded tiles with the colours and the rock of the tiles. Alpha of the picture is the water mask, uHave the loaded map squares: the picture sinks under them and is left out where their neighbours are loaded too. */
  const far = (map: THREE.Texture, have: THREE.Texture, cells: THREE.Vector2) => {
    const m = patched({ map, color: 0xffffff, roughness: 1 }, {
      sets: ['water', 'sea'], light: WATER_LIGHT, vert: 'attribute float aSink;varying vec2 vCell;varying float vX;uniform sampler2D uHave;uniform vec2 uCells;\n', vertMain: 'vCell=uv*uCells;vX=position.x;transformed.y-=aSink*smoothstep(0.,.2,texture2D(uHave,uv).r);vW.y=transformed.y;',
      frag: 'varying vec2 vCell;varying float vX;uniform sampler2D uHave;uniform vec2 uCells;' + RELIEF + WATER_LIB,
      color: /* glsl */`{ if(texture2D(uHave,(floor(vCell)+.5)/uCells).r>.9)discard;
 vec2 p=vW.xz; at(p); vec3 S=diffuseColor.rgb,N=vWN,dX=dFdx(vW),dY=dFdy(vW); float wet=2.*(1.-diffuseColor.a),e=max(fwidth(wet)*.7,.02),fw=sqrt(length(gDx)*length(gDy)),gf=max(length(gDx),length(gDy)),slope=length(N.xz)/max(N.y,.05); wet=smoothstep(.5-e,.5+e,wet); diffuseColor.a=1.;
 float rock=step(${HAJAR * 1000}.,vX)*smoothstep(.10,.27,slope+.07*(wn(p,.05)-.5))*(1.-.8*smoothstep(-.012,.020,S.g-S.r)),Hr=0.; vec3 c=S;
 if(rock>.01){ vec2 q; vec4 R=hajar(vW,S,slope,fw,gf,q); c=mix(c,R.rgb,rock); Hr=R.a; }
 vec3 land=mix(c*(.86+.28*wn(p,.018))*(.90+.20*wn(p,.11)),vec3(.36,.275,.19),uDust*.35)*(1.-.40*uWet),B=relief(Hr,N,dX,dY)*rock*(1.-smoothstep(3.,10.,gf));
 ${WATER} diffuseColor.rgb=mix(land,diffuseColor.rgb,wet); gB=mix(B,gB+vec3(0.,1.,0.)-N,wet); gRough=mix(1.,gRough,wet); wW=wet; }`,
      emissive: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(.80,.84,1.)*.12*uNight;',
    }, 'far');
    m.userData.uniforms = { ...skyU, ...waterU, uHave: { value: have }, uCells: { value: cells } }; return m;
  };

  const decal = patched({ map: typeof document === 'undefined' ? null : decalAtlas(q > 1 ? 256 : 128), transparent: true, roughness: .62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -4 }, {
    color: 'vec2 p=vW.xz;float w=smoothstep(.20,.46,wn(p,1.2)*.5+wn(p,5.)*.3+wn(p,14.)*.2+.06);diffuseColor.rgb*=.80*(1.-.35*uWet);diffuseColor.a*=mix(.55,1.,w);gRough=mix(.62,.28,uWet);',
    emissive: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.82,.62)*.20*uNight;',
  }, 'decal');
  /** Blades of grass. aRoot is the place of a tuft and its turn, aTuft its random number (plus 1 on a raised median, plus 2 for a dry weed on bare soil) and the distance where it shrinks to nothing. */
  const grass = patched({ roughness: .82, side: THREE.DoubleSide }, {
    vert: 'attribute vec4 aRoot;attribute vec2 aTuft;attribute float aUp;attribute vec2 aSide,aFace;varying vec3 vTint;varying vec3 vBl;varying float vTip;uniform vec3 uEye;\n' + NOISE,
    vertMain: `{ vec3 r=aRoot.xyz; float s=fract(aTuft.x),d=distance(r,uEye),weed=step(2.,aTuft.x),size=(1.-smoothstep(aTuft.y*.78,aTuft.y,d))*(weed>.5?.75+1.1*s:sward(r.xz,floor(aTuft.x))),c=cos(aRoot.w),n=sin(aRoot.w);
 vec3 o=position*(.75+.5*s); o.xz*=1.+weed*.55*(1.-aUp)+weed*aUp*1.7; o.xz+=aSide*(1.-weed*.25)*(1.+d*d/(d+3.)*.42); vBl=vec3(aFace.x*c+aFace.y*n,0.,aFace.y*c-aFace.x*n); vTip=aUp; o=vec3(o.x*c+o.z*n,o.y*size,o.z*c-o.x*n); o.xz*=.3+.7*min(size,1.);
 o.xz+=(vec2(.07,.03)*(wn(r.xz+vec2(uTime*1.6,uTime*.5),.15)-.3)+vec2(sin(uTime*2.3+r.x*3.),cos(uTime*1.9+r.z*2.7))*.007)*aUp*aUp*size;
 transformed=r+o; vW=transformed; vWN=vec3(0.,1.,0.);
 float dry=smoothstep(.52,.86,wn(r.xz,.22)*.7+wn(r.xz,1.7)*.3)*.7; vTint=mix(vec3(.030,.044,.015),mix(vec3(.125,.190,.062),vec3(.225,.215,.100),dry+s*.25),.16+.84*aUp)*(.8+.4*s)*mow(r.xz,r.xz-uEye.xz); if(weed>.5)vTint=mix(vec3(.075,.062,.034),mix(vec3(.30,.25,.165),vec3(.165,.150,.090),step(.7,fract(s*7.))),.25+.75*aUp)*(.75+.5*fract(s*13.)); }`,
    frag: 'varying vec3 vTint;varying vec3 vBl;varying float vTip;', color: 'diffuseColor.rgb=clamp(vTint,vec3(.022,.034,.012),vec3(.34,.29,.15))*(1.-.25*uWet); /* tiny blades read the tint outside their edge */gRough=mix(.82,.5,uWet);gB=(gl_FrontFacing?vec3(0.):vec3(0.,2.,0.))+vBl*(dot(vBl,vW-cameraPosition)>0.?-.55:.55); /* light like the lawn below, turned a little to the side of the blade */',
    // Sun behind a blade shines through it, yellow green and strongest at the tip.
    light: '{ vec3 v=normalize(vW-cameraPosition); float b=max(dot(v,uSunDir),0.); reflectedLight.directDiffuse+=reflectedLight.directDiffuse/max(diffuseColor.rgb,vec3(.02))*vec3(.150,.200,.022)*(.25+.75*vTip)*(.30+1.6*b*b*b)*min(1.6,.5/max(uSunDir.y,.12)); reflectedLight.directSpecular*=.35; }',
    emissive: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(.80,.84,1.)*.05*uNight;',
  }, 'grass'); grass.userData.uniforms = { uEye: { value: new THREE.Vector3() } }; grass.name = 'grass';
  /** Sand that the wind heaped round a desert shrub: mounds.ts. Its rim is thin air, so no line lies between it and the ground. */
  const mound = patched({ roughness: 1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }, { sets: ['sand'], vert: 'varying vec3 vHeap;\n', vertMain: 'vHeap=position;vW=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;vWN=normalize(mat3(instanceMatrix)*normal);', frag: 'varying vec3 vHeap;uniform vec2 uOrg;' + SAND_LIB, color: `{ vec2 p=vW.xz,G=p+vec2(uOrg.x,-uOrg.y); at(p); TX t=${T('sand', 'p')}; use(t); float red=smoothstep(16000.,29500.,G.x+3000.*(gn(G/2600.)-.5)),e=1.-length(vHeap.xz),n1=1.-smoothstep(.022,.075,max(length(gDx),length(gDy))); vec2 r=ripple(p,vec2(6.552,4.588),(wn(p,.31)-.5)*7.+(wn(p,1.3)-.5)*2.6); diffuseColor.rgb=mix(vec3(.56,.415,.262),vec3(.570,.302,.146),red)*mix(vec3(1.),t.c,.7)*(1.-.40*uWet)*(1.+r.x*.06*n1)*mix(.62,1.,smoothstep(.0,.42,length(vHeap.xz))); diffuseColor.a=smoothstep(.0,.42,e+.22*(wn(p,1.9)-.5))*(1.-smoothstep(70.,95.,length(vViewPosition))); gB=flatB(t.n.xy)*.4-vec3(WIND.x,0.,WIND.y)*r.y*.16*n1; gRough=.96; }` }, 'mound'); mound.name = 'mound'; mound.userData.uniforms = { uOrg: waterU.uOrg };
  /** Loose stones on bare ground, instances of one shape: rubble.ts. */
  const stone = patched({ roughness: .92 }, { sets: ['concrete'], vertMain: 'vW=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;vWN=normalize(mat3(instanceMatrix)*normal);', color: `{ vec2 p=vW.xz+vW.y*vec2(.6,.8); at(p*2.); TX t=${T('concrete', 'p*2.')}; use(t); diffuseColor.rgb*=t.c*(.8+.4*wn(p,9.))*(1.-.35*uWet); gB=flatB(t.n.xy)*.5; gRough=mix(gRough,.5,uWet); }`, emissive: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(.80,.84,1.)*.05*uNight;' }, 'stone'); stone.name = 'stone';
  return { road, walk, wall, water, building, balcony, dress: [0, 1, 2].map(dress), ground, far, decal, grass, stone, mound };
}
export type Materials = ReturnType<typeof makeMaterials>;

function attachSat(m: THREE.Material, key: string, base: string) {
  const u = m.userData.uniforms as Record<'uSatOn' | 'uHajar', { value: number }> & { uSat: { value: THREE.Texture | null } }; u.uHajar.value = parseInt(key) >= HAJAR ? 1 : 0; const off = satellite(key, base, t => { u.uSat.value = t; u.uSatOn.value = t ? 1 : 0; });
  m.addEventListener('dispose', off);
}
/** For a tile hook: scene.onTile.push((t, g) => addSatellite(g, t.key, base)). */
export function addSatellite(tile: THREE.Object3D, key: string, base = './world/') {
  tile.traverse(o => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m && !Array.isArray(m) && m.name === 'ground' && !(m.userData.uniforms.uSatOn.value)) attachSat(m, key, base); });
}

/** Road paint symbols, drawn once. Forward is up in every cell. */
function decalAtlas(cell: number): THREE.Texture {
  const c = document.createElement('canvas'); c.width = c.height = cell * 4; const g = c.getContext('2d')!; const k = cell / 100;
  const at = (i: number, f: () => void) => { g.save(); g.translate((i % 4) * cell, Math.floor(i / 4) * cell); g.scale(k, k); g.beginPath(); g.rect(1, 1, 98, 98); g.clip(); g.fillStyle = g.strokeStyle = 'rgba(232,231,224,.93)'; f(); g.restore(); };
  const poly = (...p: number[]) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) i ? g.lineTo(p[i], p[i + 1]) : g.moveTo(p[0], p[1]); g.fill(); };
  const right = () => { g.lineWidth = 13; g.beginPath(); g.moveTo(44, 98); g.lineTo(44, 52); g.quadraticCurveTo(44, 36, 62, 36); g.stroke(); poly(60, 14, 98, 36, 60, 58); };
  at(0, () => g.fillRect(0, 0, 100, 100));
  at(1, () => { for (let i = 0; i < 4; i++) g.fillRect(i * 25 + 5, 0, 14, 100); });
  at(2, () => { g.fillRect(44, 36, 12, 62); poly(50, 2, 78, 40, 22, 40); });
  at(3, right);
  at(4, () => { g.fillRect(28, 32, 11, 66); poly(33.5, 2, 56, 36, 11, 36); g.lineWidth = 11; g.beginPath(); g.moveTo(34, 82); g.quadraticCurveTo(36, 60, 66, 60); g.stroke(); poly(64, 42, 96, 60, 64, 78); });
  at(5, () => { g.lineWidth = 12; g.beginPath(); g.moveTo(74, 98); g.lineTo(74, 36); g.quadraticCurveTo(74, 14, 52, 14); g.quadraticCurveTo(30, 14, 30, 40); g.lineTo(30, 54); g.stroke(); poly(8, 50, 52, 50, 30, 86); });
  at(6, () => { g.lineWidth = 11; g.beginPath(); g.moveTo(50, 98); g.lineTo(50, 40); g.stroke(); g.beginPath(); g.moveTo(26, 34); g.lineTo(74, 34); g.stroke(); poly(72, 14, 98, 34, 72, 54); poly(28, 14, 2, 34, 28, 54); });
  at(7, () => { g.save(); g.translate(50, 60); g.lineWidth = 12; g.beginPath(); g.moveTo(-14, 38); g.lineTo(-14, 10); g.lineTo(16, -22); g.stroke(); g.translate(26, -34); g.rotate(.78); poly(0, -20, 22, 14, -22, 14); g.restore(); });
  at(8, () => { for (let i = 0; i < 4; i++) poly(i * 25 + 3, 96, i * 25 + 22, 96, i * 25 + 12.5, 10); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
