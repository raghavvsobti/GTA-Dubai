import * as THREE from 'three';
import { SETS, maps, satellite, signs, touchTextures, type SetName } from './textures';

/** One set of uniforms drives day, night and weather for every world material. uSunDir points at the sun, uFogSun is the extra haze colour looking into it. */
export const env = { uNight: { value: 0 }, uWet: { value: 0 }, uTime: { value: 0 }, uDust: { value: 0 }, uFar: { value: 2600 }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uFogSun: { value: new THREE.Color(0, 0, 0) } };

type Patch = { vert?: string; vertMain?: string; frag?: string; color?: string; rough?: string; metal?: string; emissive?: string; sets?: SetName[] };
const HEAD = 'uniform float uNight,uWet,uTime,uDust,uFar;uniform vec3 uSunDir,uFogSun;varying vec3 vW,vWN;\n';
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
float sward(vec2 p,float raised){return raised>.5?smoothstep(.34,.50,wn(p,.03)*.8+wn(p,.5)*.2):smoothstep(.12,.42,wn(p,.11)*.7+wn(p,.9)*.3);}
struct TX{vec3 c;vec4 n;};
`;
/** One PBR set. Colour comes back divided by its mean. High quality blends two shifted copies picked by slow noise, which hides the tile. snap keeps a bonded pattern in register. */
const SAMPLE = /* glsl */`
void at(vec2 p){gDx=dFdx(p);gDy=dFdy(p);}
TX tx(sampler2D A,sampler2D B,vec2 p,float size,vec3 mean,float snap){
 vec2 uv=p/size,dx=gDx/size,dy=gDy/size;TX o;
#if QUALITY>1
 float l=wn(p,.16)*7.,i=floor(l),f=l-i;vec2 a=fract(sin(i*vec2(3.1,7.7)+1.)*43.7),b=fract(sin((i+1.)*vec2(3.1,7.7)+1.)*43.7);if(snap>0.){a=floor(a*snap)/snap;b=floor(b*snap)/snap;}
 vec3 ca=textureGrad(A,uv+a,dx,dy).rgb/mean,cb=textureGrad(A,uv+b,dx,dy).rgb/mean;float w=smoothstep(.2,.8,f-.12*dot(ca-cb,vec3(1.)));
 o.c=mix(ca,cb,w);o.n=mix(textureGrad(B,uv+a,dx,dy),textureGrad(B,uv+b,dx,dy),w);
#else
 o.c=textureGrad(A,uv,dx,dy).rgb/mean;o.n=textureGrad(B,uv,dx,dy);
#endif
 o.n.xy=o.n.xy*2.-1.;return o;}
TX mx(TX a,TX b,float t){a.c=mix(a.c,b.c,t);a.n=mix(a.n,b.n,t);return a;}
void use(TX t){gRough=t.n.z;gAO=t.n.w;}
vec3 flatB(vec2 n){return vec3(n.x,0.,-n.y);}
`;
const g3 = (v: readonly number[]) => `vec3(${v.map(x => x.toFixed(4)).join(',')})`;
/** Sizes are rounded so that 500 m holds a whole number of tiles. */
const SIZE: Record<SetName, number> = { asphalt: 4, asphalt_new: 4, concrete: 4, plaster: 4, pavers: 3.125, kerb: 2, sand: 6.25, grass: 2.5, metal: 2, glass: 3.125, water: 15.625 };
const T = (s: SetName, p: string, snap = 0) => `tx(t_${s},n_${s},${p},${SIZE[s].toFixed(3)},${g3(SETS[s].mean)},${snap.toFixed(1)})`;

/** Haze is added before tone mapping, so the picture matches with and without the post chain. */
const FOG = /* glsl */`
#ifdef USE_FOG
{float f=1.-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth);vec3 vd=normalize(vW-cameraPosition);float s=max(dot(vd,uSunDir),0.);outgoingLight=mix(min(outgoingLight,vec3(14.)),fogColor+uFogSun*(s*s*s*.35+pow(s,24.)*.65),f);}
#endif
`;
/** Column of the first map tile with mountains. West of it no slope of the desert reaches the rock threshold. */
const HAJAR = 50;
/** Relief that lives in the light only. Every period fits 500 m, like the noise. */
const RELIEF = /* glsl */`
float ridge(float n){return 1.-abs(2.*n-1.);}
vec3 relief(float h,vec3 n,vec3 a,vec3 b){vec3 r=cross(b,n),q=cross(n,a);float d=dot(a,r);vec3 t=(dFdx(h)*r+dFdy(h)*q)*sign(d)/max(abs(d),1e-7);return -t*min(1.,1.1/max(length(t),1e-4));}
// Shamal dunes. The wind comes from the northwest, so sand moves towards (.77,.64) here and every crest lies across it: a long soft rise, a shorter slip face. One dune is 64 m, a low swell on it 14 m. x is the height, y the change of the colour
vec2 dune(vec2 p,float fw){float a=wn(p,.008),b=wn(p,.028),s=fract(dot(p,vec2(.012,.010))+a*.45+b*.06),w=s<.66?s/.66:(1.-s)/.34,k=(.35+.65*smoothstep(.2,.7,wn(p+140.,.01)))*(1.-smoothstep(6.,22.,fw));w=w*w*(3.-2.*w);
 float h=w*6.2*k,c=(w-.5)*.13*k;
#if QUALITY>1
 float v=fract(dot(p,vec2(.054,.044))+a*2.+b*.3),z=v<.62?v/.62:(1.-v)/.38;z=z*z*(3.-2.*z);h+=z*.5*(.2+.8*b)*(1.-smoothstep(1.2,4.5,fw));
#endif
 return vec2(h,c);}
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
/** Open water, near and far. */
const WATER = /* glsl */`{ vec2 p=vW.xz; float d=length(vViewPosition),t=uTime; vec2 a=texture2D(n_water,p/15.625+t*vec2(.013,.009)).xy*2.-1.,b=texture2D(n_water,p.yx/6.25+t*vec2(-.021,.017)).xy*2.-1.;
#if QUALITY>1
 vec2 c=texture2D(n_water,p/62.5-t*vec2(.004,.003)).xy*2.-1.;
#else
 vec2 c=vec2(0.);
#endif
 vec2 n=(a*.42+b.yx*.30+c*.38)*(1.+uWet*.8); gB=vec3(n.x,0.,-n.y)*.55; gRough=mix(.055,.24,smoothstep(20.,1400.,d));
 float dp=wn(p,.006); diffuseColor.rgb=mix(vec3(.018,.050,.056),vec3(.030,.078,.080),dp); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10,.085,.06),uDust*.4); }`;
let quality = 2;
function patched(p: THREE.MeshStandardMaterialParameters, s: Patch, key: string) {
  const m = new THREE.MeshStandardMaterial(p), sets = s.sets ?? [], Q = quality;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, env, m.userData.uniforms ?? {}); for (const k of sets) { sh.uniforms[`t_${k}`] = maps[`t_${k}`]; sh.uniforms[`n_${k}`] = maps[`n_${k}`]; }
    sh.vertexShader = HEAD + (s.vert ?? '') + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;vWN=normal;\n${s.vertMain ?? ''}`);
    sh.fragmentShader = `#define QUALITY ${Q}\n` + HEAD + sets.map(k => `uniform sampler2D ${k === 'water' ? '' : `t_${k},`}n_${k};`).join('') + NOISE + SAMPLE + (s.frag ?? '') + '\n' + sh.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>\ngB=vec3(0.);gRough=roughness;gAO=1.;gMetal=metalness;\n${s.color ?? ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor=gRough;${s.rough ?? ''}`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\nmetalnessFactor=gMetal;${s.metal ?? ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{vec3 w=inverseTransformDirection(normal,viewMatrix);normal=normalize((viewMatrix*vec4(normalize(w+gB),0.)).xyz);}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${s.emissive ?? ''}`)
      // Normal variance inside one pixel widens the highlight. Glass and wet asphalt stay calm in motion.
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\n{vec3 a=dFdx(normal),b=dFdy(normal);float v=min(.5*(dot(a,a)+dot(b,b)),.18),r=material.roughness;material.roughness=min(1.,sqrt(sqrt(r*r*r*r+v)));}`)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse*=gAO;reflectedLight.indirectSpecular*=gAO*gAO;reflectedLight.directDiffuse*=mix(1.,gAO,.35);')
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
    vert: 'attribute vec4 aRoad,aLane,aMisc;varying vec4 vR,vL,vM;\n', vertMain: 'vR=aRoad;vL=aLane;vM=aMisc;',
    frag: /* glsl */`varying vec4 vR,vL,vM;float gPaint,gPud;vec3 gLamp;
float ln(float d,float w){float a=fwidth(d);return (1.-smoothstep(w*.5-a*.5,w*.5+a*.75,abs(d)))*min(1.,w/max(a,.0001));}
bool bit(float f,float b){return mod(floor(f/b+.001),2.)>.5;}`,
    color: /* glsl */`{
 float f=floor(vL.w+.5),lw=vL.z,tot=(vL.x+vL.y)*lw,x=vR.x+tot*.5,s=vR.y; vec2 p=vW.xz; at(p);
 float big=wn(p,.06),med=wn(p,.7),age=fract(vM.w*.37); float inLane=step(0.,x)*step(x,tot);
 /* Ribbons overlap in a junction. run is 0 there and 1 along the road, so inside it only world-space terms are left and all ribbons match. */
 float dA=s-vM.x,dB=vR.z-s-vM.y,jd=min(vM.x>.05?dA:99.,vM.y>.05?dB:99.),run=smoothstep(3.,14.,jd);
 float fresh=smoothstep(.34,.26,age)*smoothstep(-.12,.12,jd);
#if QUALITY>1
 vec2 pc2=vec2(s/17.,floor(x/lw));float ph2=h21(vec2(floor(pc2.x),pc2.y+floor(vM.w+.5)*3.)),px=fract(pc2.x)*17.,pw=4.+9.*h21(vec2(ph2*91.,3.)),py=fract(x/lw)*lw;
 float patch_=step(.90,ph2)*inLane*(1.-fresh)*step(.5,px)*step(px,pw)*step(.25,py)*step(py,lw-.25);
 float seal=step(.90,ph2)*inLane*(1.-fresh)*max(max(ln(px-.5,.07),ln(px-pw,.07))*step(.25,py)*step(py,lw-.25),max(ln(py-.25,.07),ln(py-lw+.25,.07))*step(.5,px)*step(px,pw));
#else
 float patch_=0.,seal=0.;
#endif
 patch_*=run;seal*=run;float nw=max(fresh,patch_*.85); TX t; vec3 as;
 if(nw<.01){t=${T('asphalt', 'p')};as=t.c*vec3(.142,.134,.125);}
 else if(nw>.99){t=${T('asphalt_new', 'p')};as=t.c*vec3(.088,.086,.083);}
 else {t=${T('asphalt', 'p')};TX u=${T('asphalt_new', 'p')};as=mix(t.c*vec3(.142,.134,.125),u.c*vec3(.088,.086,.083),nw);t=mx(t,u,nw);}
 use(t); gB=flatB(t.n.xy); as*=.86+.28*big+.10*(med-.5);
 float lp=fract(x/lw),tr=exp(-pow((abs(lp-.5)-.23)/.09,2.))*inLane,oil=exp(-pow((lp-.5)/.10,2.))*inLane*run;tr*=run;
 as*=1.+(.09+.20*fresh)*tr-.20*oil*(.4+.6*wn(vec2(s,x*3.),.05))+.22*fresh*(wn(p,.35)-.5)+.12*fresh*(wn(p,2.3)-.5); gRough-=.07*tr;
#if QUALITY>1
 float cr=wn(p,.22)*.86+wn(p,1.6)*.14-.5,ca=fwidth(cr);float crack=(1.-smoothstep(.004,.004+ca+.008,abs(cr)))*smoothstep(.52,.66,wn(p+37.,.05))*min(1.,.014/max(ca,.001))*(1.-fresh)*mix(1.,step(.5,age),run);
 seal=max(seal,crack*.28); as=mix(as,vec3(.030),seal*.75); gRough=mix(gRough,.55,seal*.6);
#endif
 float ed=vR.w-abs(vR.x),sn=wn(p,.9)*.6+wn(p,.12)*.8; float sandy=(1.-smoothstep(.0,.15+1.1*sn*sn,ed))*(bit(f,8.)?.30:.75)*run; sandy=max(sandy,uDust*smoothstep(.25,1.5,sn+.25*uDust)*.62);
 if(bit(f,4.)){sandy=1.;}
 if(sandy>.01){TX u=${T('sand', 'p')};vec3 sc=u.c*(bit(f,4.)?vec3(.31,.235,.165)*(1.-.16*tr):vec3(.30,.235,.165));float k=sandy*(bit(f,4.)?1.:clamp(.35+1.3*(1.-t.n.w)+sandy*.6,0.,1.));as=mix(as,sc,k);gB=mix(gB,flatB(u.n.xy)*.6,k);gRough=mix(gRough,.95,k);}
 if(bit(f,128.)&&!bit(f,4.)) as*=1.+.12*run;
 gPaint=0.; vec3 pc=vec3(.66,.655,.62);
 if(bit(f,2.)&&!bit(f,4.)){
  float on=smoothstep(-.3,.3,dA)*smoothstep(-.3,.3,dB); bool hw=bit(f,8.); float per=hw?12.:9.,dl=hw?4.:3.,wl=hw?.17:.13;
  float ph=mod(s,per),aa=fwidth(s); float dash=smoothstep(-aa*.5,aa*.5+.02,ph)*(1.-smoothstep(dl-aa*.5,dl+aa*.5+.02,ph)); dash=mix(dash,dl/per,clamp(aa/per*2.-.3,0.,1.));
  float k=floor(x/lw+.5),d=x-k*lw,inner=step(.5,k)*step(k,vL.x+vL.y-.5); bool centre=vL.x>.5&&vL.y>.5&&abs(k-vL.y)<.5;
  bool right=k>vL.y; bool sol=(right&&bit(f,16.)&&dB<32.)||(!right&&bit(f,32.)&&dA<32.);
  if(centre) gPaint=max(ln(d-.13,.12),ln(d+.13,.12))*on; else gPaint=inner*ln(d,wl)*(sol?1.:dash)*on;
  float el=max(ln(x-.12,.15),ln(x-tot+.12,.15))*on; if(el>gPaint&&(vL.x+vL.y>1.5)){gPaint=el;pc=vec3(.60,.37,.055);}
#if QUALITY>1
  if(hw&&!sol){float st=exp(-pow(max(abs(ph-8.),0.)/(.06+aa*.5),2.))*ln(d,.11)*inner*on*min(1.,.12/(.06+aa*.5));gPaint=max(gPaint,st);}
#endif
 }
 float wear=smoothstep(.16,.46,wn(p,1.2)*.35+wn(p,5.)*.2+t.n.w*.38)*(1.-.30*tr); gPaint*=mix(.55,1.,wear)*(1.-sandy*.8);
 diffuseColor.rgb=mix(as,pc*(.88+.12*t.c),gPaint*.96); gB*=1.-.55*gPaint; gRough=mix(gRough,.62,gPaint);
 gPud=uWet*smoothstep(.46,.70,wn(p,.2)*.7+med*.18+.12*(1.-t.n.w)+.10*tr); diffuseColor.rgb*=1.-uWet*mix(.42,.55,gPud)*(1.-.5*gPaint); gB*=1.-.9*gPud; gRough=mix(gRough,mix(gRough*.42,.05,gPud),uWet); gAO=mix(1.,gAO,1.-.7*gPud);
 gLamp=vec3(0.);
 if(vM.z>=0.&&uNight>.01){ float gap=vR.w>5.5?38.:42.,q=mod(s-vM.z+gap*.5,gap)-gap*.5; vec2 d=vec2(q,vR.w-2.-vR.x)*vec2(.055,.075); gLamp=vec3(1.,.72,.42)*mix(.30,exp(-dot(d,d)*1.6)+.10,run)*.62;
#if QUALITY>1
  if(uWet>.01){ vec2 ax=dFdx(vR.xy),ay=dFdy(vR.xy);float det=gDx.x*gDy.y-gDx.y*gDy.x;vec3 r=reflect(normalize(vW-cameraPosition),vec3(0.,1.,0.)); if(abs(det)>1e-9){vec2 k=vec2(r.x*gDy.y-r.z*gDy.x,gDx.x*r.z-gDx.y*r.x)/det,h=vR.yx+(ax*k.x+ay*k.y).yx*(9./max(r.y,.02)); h.x=mod(h.x-vM.z+gap*.5,gap)-gap*.5; h.y-=vR.w-2.; float sp=.10+.9*(1.-gPud); gLamp*=1.-.45*uWet; gLamp+=vec3(1.,.76,.46)*exp(-h.x*h.x/(18.+500.*sp*sp)-h.y*h.y/(.35+7.*sp*sp))*(.55+1.6*gPud)*(.06+.94*pow(1.-r.y,4.))/max(.05,dot(diffuseColor.rgb,vec3(.333)))*uWet*.42; }}
#endif
 }
 if(bit(f,64.)) gLamp=max(gLamp,vec3(.95,.85,.68)*.55/max(uNight,.35));
}`,
    emissive: 'totalEmissiveRadiance+=diffuseColor.rgb*gLamp*max(uNight,mod(floor(vL.w/64.+.001),2.)>.5?.35:0.);',
  }, 'road');

  const walk = patched({ roughness: .9 }, {
    sets: ['pavers', 'kerb', 'grass', 'sand', 'asphalt'],
    vert: 'attribute float aKind;varying float vK;\n', vertMain: 'vK=aKind;', frag: 'varying float vK;',
    color: /* glsl */`{ vec2 p=vW.xz; vec3 c; TX t;
 if(vK<.5){ at(p); t=${T('pavers', 'p', 8)}; float a=wn(p,.008),b=wn(p+91.,.012); c=t.c*mix(mix(vec3(.37,.295,.225),vec3(.335,.31,.275),smoothstep(.45,.6,a)),vec3(.33,.20,.145),smoothstep(.68,.76,b)*.8)*(.86+.28*wn(p,.09)); use(t); gB=flatB(t.n.xy); float d=uDust*.5+.18*smoothstep(.55,.9,wn(p,.3)); c=mix(c,vec3(.34,.265,.185),d); }
 else if(vK<1.5){ at(p); float g=sward(p,1.); TX a=${T('sand', 'p')},b=${T('grass', 'p')}; g=clamp(g+(b.n.w-.6)*g*(1.-g)*4.,0.,1.); t=mx(a,b,g); c=mix(a.c*vec3(.29,.225,.16),b.c*vec3(.074,.094,.038)*turf(p),g); use(t); gB=flatB(t.n.xy); }
 else if(vK<2.5){ at(p); t=${T('asphalt', 'p')}; c=t.c*vec3(.142,.134,.125)*(.86+.28*wn(p,.06)+.10*(wn(p,.7)-.5)); use(t); gB=flatB(t.n.xy); }
 else { vec3 N=normalize(vWN),Ta=vec3(N.z,0.,-N.x); float u=abs(Ta.x)>abs(Ta.z)?p.x:p.y; vec2 k=vec2(u,-vW.y*1.5); at(k); t=${T('kerb', 'k')}; use(t); float lum=dot(t.c,vec3(.333)),chip=1.-smoothstep(.55,.78,lum),aa=clamp(fwidth(u*.5),.0001,.5),b=smoothstep(-aa,aa,abs(fract(u*.5)-.5)-.25); b=mix(b,.5,smoothstep(.25,.5,aa)); float st=wn(p,.008);
  vec3 pt=st<.42?vec3(.40,.375,.335):mix(vec3(.028),st<.72?vec3(.60,.38,.05):vec3(.66,.65,.62),b); c=mix(pt*t.c,vec3(.36,.335,.29),chip*.8); gB=(Ta*t.n.x+vec3(0.,t.n.y,0.))*.8; c*=.80+.20*smoothstep(-.02,.12,wn(p,2.)*.1); }
 diffuseColor.rgb=c*(1.-.38*uWet); gRough=mix(gRough,gRough*.45,uWet); }`,
    emissive: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.74,.44)*.13*uNight;',
  }, 'walk');

  const wall = patched({ roughness: .85, side: THREE.DoubleSide }, {
    sets: ['concrete', 'plaster', 'pavers'],
    vert: 'attribute vec2 aWall;varying vec2 vA;varying vec3 vLoc;\n', vertMain: 'vA=aWall;vLoc=position;', frag: 'varying vec2 vA;varying vec3 vLoc;',
    color: /* glsl */`{ vec3 N=normalize(vWN),Ta=abs(N.y)>.7?vec3(1.,0.,0.):normalize(vec3(N.z,0.,-N.x)),Bi=abs(N.y)>.7?vec3(0.,0.,-1.):vec3(0.,1.,0.); vec2 k=vec2(dot(vLoc,Ta),abs(N.y)>.7?vLoc.z:-vLoc.y); at(k); TX t; vec3 c; float j=0.;
 if(vA.x>.5&&vA.x<1.5){ t=${T('plaster', 'k')}; vec2 g=k/vec2(1.5,1.5);g.x+=.5*mod(floor(g.y),2.);vec2 q=abs(fract(g)-.5),a=fwidth(g);float m=max(smoothstep(.5-.012-a.x,.5-.004,q.x),smoothstep(.5-.012-a.y,.5-.004,q.y));j=m*min(1.,.02/max(max(a.x,a.y),.02)); c=t.c*vec3(.46,.37,.265)*(.92+.16*h21(floor(g))); }
 else if(vA.x>1.5&&vA.x<2.5&&!gl_FrontFacing){ vec2 p=abs(N.y)>.7?vW.xz:k; at(p); t=${T('pavers', 'p')}; c=t.c*vec3(.37,.315,.25)*(.86+.28*wn(p,.09)); } /* a tunnel seen from outside */
 else { t=${T('concrete', 'k')}; c=t.c*vec3(.40,.375,.33); if(vA.x>1.5&&vA.x<2.5){ vec2 g=k/vec2(1.2,.6),q=abs(fract(g)-.5),a=fwidth(g); j=.6*max(smoothstep(.492-a.x,.5,q.x)*min(1.,.016/a.x),smoothstep(.485-a.y,.5,q.y)*min(1.,.03/a.y)); c=mix(vec3(.62,.61,.57),t.c*.5,.25); t.n.z=.35; } if(vA.x>2.5) c*=vec3(.82,.80,.74); }
 use(t); gB=Ta*t.n.x+Bi*t.n.y; c*=1.-.45*j; diffuseColor.rgb=mix(c,vec3(.36,.28,.20),uDust*.25)*(1.-.25*uWet); }`,
    emissive: 'if(vA.x>1.5&&vA.x<2.5&&gl_FrontFacing) totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.86,.66)*.34; else totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.74,.44)*.08*uNight;',
  }, 'wall');

  const water = patched({ color: 0xffffff, roughness: .08, metalness: 0 }, {
    sets: ['water'],
    color: WATER,
  }, 'water');

  const building = patched({ roughness: .88, metalness: 0 }, {
    sets: ['plaster', 'concrete', 'metal', 'glass'],
    vert: 'attribute vec4 aFace,aB;attribute vec3 aRoof;varying vec4 vF;flat varying vec4 vB;flat varying vec3 vRoof;\n', vertMain: 'vF=aFace;vB=aB;vRoof=aRoof;', frag: 'uniform sampler2D uSigns;\n' + FACADE_LIB, color: FACADE,
    emissive: 'totalEmissiveRadiance+=gLit*gLc*uNight*.30; totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.72,.42)*uNight*.10*(1.-smoothstep(0.,14.,vF.y))*step(vB.w,.5);',
  }, 'building'); building.userData.uniforms = { uSigns: signs };

  const balcony = patched({ color: 0xffffff, roughness: .8, alphaToCoverage: q > 1, side: THREE.DoubleSide }, {
    sets: ['plaster'], vert: 'attribute float aT;varying float vT;varying vec3 vP;varying float vWd;\n', vertMain: 'vT=aT;vP=position;vWd=length(instanceMatrix[0].xyz);vW=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;vWN=mat3(instanceMatrix)*normal;',
    frag: 'varying float vT;varying vec3 vP;varying float vWd;',
    color: /* glsl */`{ vec2 p=vec2(vP.x*vWd+vP.z,-vW.y); at(p); TX t=${T('plaster', 'p')}; use(t); vec3 c=diffuseColor.rgb*t.c; float rail=step(.17,vP.y);
 if(rail>.5&&vT>.5){ if(vT<1.5){ float u=(abs(vP.z)<1.07?vP.z:vP.x*vWd)/.11,w=fwidth(u),b=1.-smoothstep(.16-w*.5,.16+w*.5,abs(fract(u)-.5)); b=mix(b,.34,smoothstep(.5,1.4,w)); b=max(b,step(1.04,vP.y)); diffuseColor.a=b; c=vec3(.10,.095,.09); gRough=.45; gMetal=.5; }
  else { float cap=step(1.05,vP.y); c=mix(vec3(.24,.36,.38),vec3(.55),cap); gRough=mix(.08,.35,cap); gMetal=.75; } }
 diffuseColor.rgb=mix(c,vec3(.42,.33,.23),uDust*.22)*(1.-.18*uWet); if(diffuseColor.a<.02) discard; }`,
    emissive: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.72,.42)*uNight*.07;',
  }, 'balcony');

  /** key and base add the Sentinel-2 colour of that map tile. Without them the painted ground map is used alone.
   *  Open land (aOpen) carries ripples and the light of long dunes (2 marks a mesh that has real dunes, it keeps the ripples only), lawns and the ground beside buildings and roads carry plain soil. In the tiles of the Hajar (uHajar) slopes turn to rock and flat ground to gravel. Heights are never changed, only the light. */
  const ground = (map: THREE.Texture | null, key?: string, base = './world/') => {
    const m = patched({ map, color: 0xffffff, roughness: 1 }, {
      sets: ['sand', 'grass', 'concrete'],
      vert: 'attribute float aOpen;varying float vOpen;varying vec3 vLoc;\n', vertMain: 'vLoc=position;vOpen=aOpen;', frag: 'varying vec3 vLoc;varying float vOpen;uniform sampler2D uSat;uniform float uSatOn,uHajar;' + RELIEF,
      color: /* glsl */`{ vec2 p=vW.xz; at(p); vec3 M=diffuseColor.rgb; float gr=smoothstep(.015,.07,M.g-M.r*1.02),grey=(1.-smoothstep(.12,.32,(M.r-M.b)/max(M.r,.01)))*(1.-gr);
 vec3 S=M*mix(vec3(.62,.62,.70),vec3(.70,.625,.525),grey); if(uSatOn>.5){ vec2 u=vec2(vLoc.x,1000.+vLoc.z)/1000.; u=(u*127.+.5)/128.; vec3 q=texture2D(uSat,u).rgb; float ls=dot(q,vec3(.3,.59,.11)),lm=dot(S,vec3(.3,.59,.11)); gr=max(gr,smoothstep(-.012,.020,q.g-q.r)); S=mix(q,S*ls/max(lm,.01),mix(.20,.45,max(gr,grey))); }
 float open_=(1.-gr)*(1.-grey),fw=sqrt(length(gDx)*length(gDy)),gf=max(length(gDx),length(gDy)),Hs=0.,Hr=0.,wild=0.; /* heights of sand and rock. gf: the long side of the pixel on the ground, relief ends before it covers a crest */ vec2 Tl=vec2(0.);float warm=smoothstep(.36,.47,(S.r-S.b)/max(S.r,.01)); vec3 N=vWN,dX=dFdx(vW),dY=dFdy(vW);
 if(uHajar>.5&&N.y>.9999){ N=normalize(cross(dX,dY)); N*=N.y<0.?-1.:1.; } /* pieces beside roads and water carry no slope of their own */
 float slope=length(N.xz)/max(N.y,.05),rock=uHajar*smoothstep(.10,.27,slope+.07*(wn(p,.05)-.5))*(1.-gr*.8),grav=uHajar*(1.-warm)*(1.-gr)*(1.-rock),rip=open_*(1.-rock)*(1.-grav)*smoothstep(.12,.62,vOpen+.24*(wn(p,.06)-.5));
 TX a; if(rip>.99)a=${T('sand', 'p')}; else { a=${T('concrete', 'p')}; a.c=mix(vec3(1.),a.c,1.5)*(.90+.20*wn(p,1.3)); if(rip>.01){ TX b=${T('sand', 'p')}; a=mx(a,b,rip); } }
 vec3 c=S*a.c; TX t=a;
 wild=(1.-gr)*(1.-rock)*(1.-grav)*smoothstep(.0,1.,vOpen)*step(vOpen,1.5)*mix(.3,1.,warm)*max(uHajar,smoothstep(15.,60.,vW.y));
 if(wild>.004){ vec2 d=dune(p,fw); Hs=d.x; c*=1.+d.y*wild; }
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
 if(gr>.01){ TX b=${T('grass', 'p')}; float k=clamp(gr+(b.n.w-.62)*2.*gr*(1.-gr)-(1.-sward(p,0.))*.75*gr,0.,1.); c=mix(c,b.c*mix(vec3(.074,.094,.039),S,.45)*(.82+.36*wn(p,.05))*turf(p),k); t=mx(t,b,k); }
 if(grey>.01){ TX b=${T('concrete', 'p')}; float yd=step(.52,h21(floor(vW.xz/140.)+3.)); vec2 sz=mix(vec2(2.5),vec2(1.2,.6),yd),pg=p/sz; pg.x+=.5*yd*mod(floor(pg.y),2.); vec2 cell=floor(pg),g=abs(fract(pg)-.5),w=max((abs(gDx)+abs(gDy))/sz,vec2(1e-4)); float tn=1.-smoothstep(.25,.9,max(w.x,w.y)); float j=max(smoothstep(.494-w.x,.5,g.x)*min(1.,.012/w.x),smoothstep(.494-w.y,.5,g.y)*min(1.,.012/w.y)); float k=grey*smoothstep(.12,.24,wn(p,.13)*.6+wn(p,1.1)*.4+.06); c=mix(c,b.c*S*(1.-.42*j)*mix(1.,.86+.28*h21(cell+7.),tn*yd)*mix(1.,.80,yd*step(.86,fract(p.y/9.6))),k); t=mx(t,b,k); }
 float big=wn(p,.018),mid=wn(p,.11); c*=(.86+.28*big)*(.90+.20*mid);
 use(t); gB=flatB(t.n.xy)*mix(1.,.45,grey)+N-vWN+(relief(Hs,N,dX,dY)*wild+relief(Hr,N,dX,dY)*rock)*(1.-smoothstep(3.,10.,gf))+vec3(Tl.x,0.,Tl.y); c=mix(c,vec3(.36,.275,.19)*a.c,uDust*.35*(1.-gr*.5)); diffuseColor.rgb=c*(1.-.40*uWet); gRough=mix(gRough,.5,uWet*.7); }`,
      emissive: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.74,.44)*.05*uNight;',
    }, 'ground');
    m.name = 'ground'; m.userData.uniforms = { uSat: { value: null }, uSatOn: { value: 0 }, uHajar: { value: 0 } }; if (key) attachSat(m, key, base); return m;
  };

  /** The land beyond the loaded tiles with the colours and the rock of the tiles. Alpha of the picture is the water mask, uHave the loaded map squares: the picture sinks under them and is left out where their neighbours are loaded too. */
  const far = (map: THREE.Texture, have: THREE.Texture, cells: THREE.Vector2) => {
    const m = patched({ map, color: 0xffffff, roughness: 1 }, {
      sets: ['water'], vert: 'attribute float aSink;varying vec2 vCell;varying float vX;uniform sampler2D uHave;uniform vec2 uCells;\n', vertMain: 'vCell=uv*uCells;vX=position.x;transformed.y-=aSink*smoothstep(0.,.2,texture2D(uHave,uv).r);vW.y=transformed.y;',
      frag: 'varying vec2 vCell;varying float vX;uniform sampler2D uHave;uniform vec2 uCells;' + RELIEF,
      color: /* glsl */`{ if(texture2D(uHave,(floor(vCell)+.5)/uCells).r>.9)discard;
 vec2 p=vW.xz; at(p); vec3 S=diffuseColor.rgb,N=vWN,dX=dFdx(vW),dY=dFdy(vW); float wet=2.*(1.-diffuseColor.a),e=max(fwidth(wet)*.7,.02),fw=sqrt(length(gDx)*length(gDy)),gf=max(length(gDx),length(gDy)),slope=length(N.xz)/max(N.y,.05); wet=smoothstep(.5-e,.5+e,wet); diffuseColor.a=1.;
 float rock=step(${HAJAR * 1000}.,vX)*smoothstep(.10,.27,slope+.07*(wn(p,.05)-.5))*(1.-.8*smoothstep(-.012,.020,S.g-S.r)),Hr=0.; vec3 c=S;
 if(rock>.01){ vec2 q; vec4 R=hajar(vW,S,slope,fw,gf,q); c=mix(c,R.rgb,rock); Hr=R.a; }
 vec3 land=mix(c*(.86+.28*wn(p,.018))*(.90+.20*wn(p,.11)),vec3(.36,.275,.19),uDust*.35)*(1.-.40*uWet),B=relief(Hr,N,dX,dY)*rock*(1.-smoothstep(3.,10.,gf));
 ${WATER} diffuseColor.rgb=mix(land,diffuseColor.rgb,wet); gB=mix(B,gB+vec3(0.,1.,0.)-N,wet); gRough=mix(1.,gRough,wet); }`,
      emissive: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.74,.44)*.05*uNight;',
    }, 'far');
    m.userData.uniforms = { uHave: { value: have }, uCells: { value: cells } }; return m;
  };

  const decal = patched({ map: typeof document === 'undefined' ? null : decalAtlas(q > 1 ? 256 : 128), transparent: true, roughness: .62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -4 }, {
    color: 'vec2 p=vW.xz;float w=smoothstep(.20,.46,wn(p,1.2)*.5+wn(p,5.)*.3+wn(p,14.)*.2+.06);diffuseColor.rgb*=.80*(1.-.35*uWet);diffuseColor.a*=mix(.55,1.,w);gRough=mix(.62,.28,uWet);',
    emissive: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.72,.42)*.22*uNight;',
  }, 'decal');
  /** Blades of grass. aRoot is the place of a tuft and its turn, aTuft its random number (plus 1 on a raised median) and the distance where it shrinks to nothing. */
  const grass = patched({ roughness: .82, side: THREE.DoubleSide }, {
    vert: 'attribute vec4 aRoot;attribute vec2 aTuft;attribute float aUp;varying vec3 vTint;uniform vec3 uEye;\n' + NOISE,
    vertMain: `{ vec3 r=aRoot.xyz; float s=fract(aTuft.x),d=distance(r,uEye),size=(1.-smoothstep(aTuft.y*.78,aTuft.y,d))*sward(r.xz,floor(aTuft.x)),c=cos(aRoot.w),n=sin(aRoot.w);
 vec3 o=position*(.75+.5*s); o=vec3(o.x*c+o.z*n,o.y*size,o.z*c-o.x*n); o.xz*=.3+.7*size;
 o.xz+=(vec2(.07,.03)*(wn(r.xz+vec2(uTime*1.6,uTime*.5),.15)-.3)+vec2(sin(uTime*2.3+r.x*3.),cos(uTime*1.9+r.z*2.7))*.007)*aUp*aUp*size;
 transformed=r+o; vW=transformed; vWN=vec3(0.,1.,0.);
 float dry=smoothstep(.52,.86,wn(r.xz,.22)*.7+wn(r.xz,1.7)*.3)*.7; vTint=mix(vec3(.030,.044,.015),mix(vec3(.150,.205,.070),vec3(.235,.220,.100),dry+s*.25),.12+.88*aUp)*(.8+.4*s); }`,
    frag: 'varying vec3 vTint;', color: 'diffuseColor.rgb=clamp(vTint,vec3(.022,.034,.012),vec3(.25,.24,.12))*(1.-.25*uWet); /* tiny blades read the tint outside their edge */gRough=mix(.82,.5,uWet);gB=gl_FrontFacing?vec3(0.):vec3(0.,2.,0.); /* both sides catch the light like the lawn below */',
    emissive: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.74,.44)*.05*uNight;',
  }, 'grass'); grass.userData.uniforms = { uEye: { value: new THREE.Vector3() } }; grass.name = 'grass';
  return { road, walk, wall, water, building, balcony, ground, far, decal, grass };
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

/** Sky keys by sun height in degrees: zenith, horizon, sun colour, sun strength, exposure. Day values are the median Dubai sky of the photo set, in linear light. */
const SKY: [number, number[], number[], number[], number, number][] = [
  [-10, [.0022, .0030, .0062], [.020, .0155, .0125], [1, .4, .2], 0, 2.3],
  [-4, [.016, .024, .058], [.24, .125, .085], [1, .35, .12], 0, 1.9],
  [1, [.075, .115, .22], [.66, .36, .17], [1, .42, .14], .8, 1.42],
  [6, [.14, .200, .34], [.66, .44, .25], [1, .62, .32], 2.7, 1.20],
  [15, [.150, .270, .48], [.46, .425, .37], [1, .79, .55], 4.4, 1.04],
  [35, [.140, .300, .575], [.330, .425, .53], [1, .90, .75], 5.6, .92],
  [90, [.135, .295, .580], [.315, .43, .56], [1, .94, .82], 6.1, .87],
];
/** Weather: haze colour mix, haze colour, sun share, fog density, cloud cover. */
const AIR: Record<string, [number, number[], number, number, number]> = {
  clear: [0, [0, 0, 0], 1, .00013, .22], haze: [.72, [.50, .50, .485], .62, .00042, .15], fog: [.94, [.46, .47, .475], .16, .0062, 0],
  rain: [.92, [.185, .20, .215], .05, .0011, 1], dust: [.86, [.50, .37, .235], .30, .0021, 0], sandstorm: [.97, [.40, .255, .13], .08, .0115, 0],
};
export interface SkyState { zenith: THREE.Color; horizon: THREE.Color; sun: THREE.Color; sunI: number; exposure: number; fog: number; ground: THREE.Color; night: number; fogSun: THREE.Color; clouds: number; clear: number }
/** Everything setSky needs, from the sun height in degrees and the weather name. */
export function skyState(deg: number, weather: string): SkyState {
  let i = 0; while (i < SKY.length - 2 && deg > SKY[i + 1][0]) i++; const a = SKY[i], b = SKY[i + 1], u = THREE.MathUtils.clamp((deg - a[0]) / (b[0] - a[0]), 0, 1), L = (k: 1 | 2 | 3) => new THREE.Color(...a[k].map((v, j) => v + (b[k][j] - v) * u) as [number, number, number]);
  const [mix, hc, share, fog, clouds] = AIR[weather] ?? AIR.clear, sunI = a[4] + (b[4] - a[4]) * u, day = THREE.MathUtils.smoothstep(deg, -5, 12), night = 1 - THREE.MathUtils.smoothstep(deg, -6, 5);
  const zenith = L(1), horizon = L(2), sun = L(3), warm = 1 - THREE.MathUtils.smoothstep(deg, 2, 26);
  const h = new THREE.Color(...hc as [number, number, number]).multiplyScalar(.055 + .945 * day); h.r *= 1 + .20 * warm * day; h.b *= 1 - .28 * warm * day; if (night > .5) h.lerp(new THREE.Color(.024, .0185, .014), night * .85);
  zenith.lerp(h, mix); horizon.lerp(h, mix); const el = Math.max(0, Math.sin(deg * Math.PI / 180));
  // Light that comes back from the ground: warm sand and concrete under sun and sky.
  const ground = new THREE.Color(.27, .225, .17), sky = zenith.clone().lerp(horizon, .45); ground.r *= (sunI * share * el * sun.r / Math.PI + sky.r); ground.g *= (sunI * share * el * sun.g / Math.PI + sky.g); ground.b *= (sunI * share * el * sun.b / Math.PI + sky.b); ground.r += .030 * night; ground.g += .020 * night; ground.b += .011 * night;
  const fogSun = sun.clone().multiplyScalar(sunI * share * .10 * (1 + 1.3 * warm)); return { zenith, horizon, sun, sunI: sunI * share, exposure: (a[5] + (b[5] - a[5]) * u) * (weather === 'rain' ? 1.65 : weather === 'fog' ? .95 : 1), fog, ground, night, fogSun, clouds, clear: 1 - mix };
}
const skyU = { uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSunC: { value: new THREE.Color() }, uGnd: { value: new THREE.Color() }, uSunV: { value: new THREE.Vector3(0, 1, 0) }, uClouds: { value: 0 }, uClear: { value: 1 }, uNight: env.uNight };
export function applySky(s: SkyState, dir: THREE.Vector3) { skyU.uZen.value.copy(s.zenith); skyU.uHor.value.copy(s.horizon); skyU.uSunC.value.copy(s.sun).multiplyScalar(s.sunI); skyU.uGnd.value.copy(s.ground); skyU.uSunV.value.copy(dir); skyU.uClouds.value = s.clouds; skyU.uClear.value = s.clear; env.uFogSun.value.copy(s.fogSun); }
/** reflection true is the copy that lights the world: no sun disc, ground below the horizon, and a low skyline so glass towers mirror a city. */
export function skyMaterial(reflection = false): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { ...skyU, uRef: { value: reflection ? 1 : 0 } },
    vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*vec4(mat3(modelViewMatrix)*position,1.);\n#ifdef USE_REVERSED_DEPTH_BUFFER\ngl_Position.z=0.;\n#else\ngl_Position.z=gl_Position.w*.99999;\n#endif\n}',
    fragmentShader: /* glsl */`uniform vec3 uZen,uHor,uSunC,uGnd,uSunV;uniform float uClouds,uClear,uNight,uRef;varying vec3 vD;${NOISE.slice(0, NOISE.indexOf('vec3 gB'))}
float fb(vec2 p){return vn(p)*.5+vn(p*2.1+7.)*.27+vn(p*4.3+3.)*.15+vn(p*9.1)*.08;}
void main(){ vec3 d=normalize(vD); float y=max(d.y,0.),c=max(dot(d,uSunV),0.); vec3 col=mix(uZen,uHor,pow(1.-y,4.2));
 col+=uSunC*(.030*pow(c,5.)+.075*pow(c,40.)+.22*pow(c,420.)*(1.-uRef*.6))*(.35+.65*uClear);
 if(uClouds>0.&&d.y>.01){ vec2 p=d.xz/(d.y+.16); float wet=step(.9,uClouds); float n=fb(p*mix(vec2(.55,1.9),vec2(1.3),wet)+3.); float k=smoothstep(mix(.60,.30,wet),mix(.98,.80,wet),n)*smoothstep(.02,.30,d.y); vec3 lit=mix(uHor*1.18+uSunC*(.035+.10*pow(c,10.)),uHor*(1.35-1.0*n),wet); col=mix(col,lit,k*mix(uClouds*2.2,.85,wet)); }
 col+=uSunC*uClear*(1.-uRef)*9.*smoothstep(.99994,.99998,c)*step(-.01,d.y);
 if(uRef>.5){ float a=atan(d.x,d.z)*9.55,h=(.03+.16*pow(h21(vec2(floor(a*1.7),3.)),3.)+.05*h21(vec2(floor(a*4.),9.))); float b=smoothstep(h+.006,h-.006,d.y);
  vec3 wall=mix(uGnd*1.25,uHor*.42,.35+.4*h21(vec2(floor(a*4.),2.))); wall+=vec3(1.,.72,.42)*.10*uNight*step(.6,h21(floor(vec2(a*14.,d.y*260.))));
  col=mix(col,wall,b*.85); col=mix(col,dot(col,vec3(.3,.5,.2))*vec3(1.06,1.,.92),.60)*1.25; col=mix(col,uGnd*1.1,smoothstep(.0,-.03,d.y)); }
 else if(d.y<0.) col=uHor;
 gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}` });
}

/** Facades. vF: metres along the wall, height, wall length, wall height. vB: kind, seed, inferred, roof flag. Colours follow the clusters measured in the photo set. */
const FACADE_LIB = /* glsl */`varying vec4 vF;flat varying vec4 vB;flat varying vec3 vRoof;float gWin,gLit;vec3 gLc;
float bx(float v,float a,float b){float w=max(fwidth(v),1e-4);return smoothstep(a-w*.6,a+w*.6,v)*(1.-smoothstep(b-w*.6,b+w*.6,v));}
float bxw(float v,float a,float b,float w){return smoothstep(a-w,a+w,v)*(1.-smoothstep(b-w,b+w,v));}
/* Shop sign colours seen on Karama and Deira streets. */vec3 hue(float h){float i=floor(fract(h)*6.);return i<1.?vec3(.50,.035,.03):i<2.?vec3(.03,.22,.09):i<3.?vec3(.03,.10,.36):i<4.?vec3(.62,.36,.03):i<5.?vec3(.05,.26,.32):vec3(.30,.05,.12);}
vec3 lampC(float r){return r<.55?vec3(1.,.55,.24):r<.85?vec3(1.,.76,.48):vec3(.72,.86,1.);}
vec3 coat(float r,float q){vec3 c=r<.24?vec3(.62,.60,.545):r<.52?vec3(.58,.50,.385):r<.74?vec3(.55,.44,.315):r<.90?vec3(.50,.485,.455):vec3(.46,.315,.235);return c*(.88+.20*q);}
`;
const FACADE = /* glsl */`{
 float k=vB.x,s=vB.y,r1=fract(s*17.31),r2=fract(s*91.7),r3=fract(s*313.1),r4=fract(s*733.7); gWin=0.;gLit=0.;gLc=vec3(1.,.78,.5);
 vec3 N=normalize(vWN),Ta=normalize(vec3(N.z,1e-5,-N.x)),V=normalize(cameraPosition-vW); Ta.y=0.; vec3 base; float px=length(vec2(length(dFdx(vF.xy)),length(dFdy(vF.xy)))),far=clamp(1.35-px*.42,0.,1.);
 if(vB.w>.5){ vec2 p=vF.w>0.&&N.y>.9?vF.xy:vW.xz; at(p); TX t=${T('concrete', 'p')}; use(t); gB=flatB(t.n.xy); base=mix(vec3(.30,.28,.245),vec3(.42,.40,.36),r2); if(vRoof.g>.001) base=clamp(vRoof*1.12,vec3(.07),vec3(.72)); base*=t.c*(.80+.24*wn(p,.13)+.16*wn(p,.9));
  { vec2 j=abs(fract(p/vec2(1.05,7.5)+vec2(0.,h21(floor(p.xx/1.05))))-.5)*vec2(1.05,7.5), w=fwidth(p)*.75+.012; vec2 d=vec2(.525,3.75)-j; float seam=max(1.-smoothstep(0.,w.x*1.6,d.x),1.-smoothstep(0.,w.y*1.6,d.y))*clamp(.06/max(w.x,.012),0.,1.);
    base*=1.-.22*seam; float pud=smoothstep(.62,.80,wn(p+r1*90.,.21)*.7+wn(p,.8)*.3); base*=1.-.26*pud; base=mix(base,base*vec3(1.12,1.,.82),smoothstep(.5,.8,wn(p+r2*50.,.07))*.5); }
  if(N.y>.9){ vec2 g=p/vec2(7.,6.)+r1,i=floor(g),q=(fract(g)-.5)*vec2(7.,6.); float on=step(.62,h21(i+s*40.)); vec2 e=abs(q)-vec2(1.1,.8); float b=on*(1.-smoothstep(-.05,.05,max(e.x,e.y))),sh=on*(1.-smoothstep(-.05,.25,max(abs(q.x-.35)-1.15,abs(q.y+.35)-.85))); base*=1.-.45*sh*(1.-b)*far; base=mix(base,vec3(.50,.50,.48),b*far*.8); }
  else if(k>4.5&&k<5.5) base=t.c*vec3(.66,.61,.50); }
 else {
  float U=vF.x,Y=vF.y,L=vF.z,H=vF.w; vec4 dUY=vec4(dFdx(vF.xy),dFdy(vF.xy)); vec2 p=vec2(U+s*577.,-Y); at(p); vec3 vt=vec3(dot(V,Ta),V.y,max(dot(V,N),.12));
  bool villa=k>.5&&k<1.5,ind=k>2.5&&k<3.5,mosque=k>4.5&&k<5.5,curtain=(k>1.5&&k<2.5&&(H>16.||r4>.55))||(k>5.5&&k<6.5&&H>50.&&r4>.3)||(H>85.&&r4>.38)||(k>11.5),tower=!curtain&&H>42.;
  vec3 paint=coat(r3,r1); float fh=ind?5.:villa?3.6:k>3.5&&k<4.5?4.8:3.3; float fl=floor(Y/fh),fv=fract(Y/fh); TX t;
  if(ind){ t=${T('metal', 'p')}; float lo=smoothstep(1.2,1.1,Y); vec3 mc=r1<.55?vec3(.55,.54,.51):r1<.8?vec3(.46,.40,.31):vec3(.20,.27,.35); base=t.c*mc; base=mix(base,vec3(.42,.39,.34),lo); gB=(Ta*t.n.x*(1.-lo)+vec3(0.,t.n.y,0.)); use(t);
   float door=bx(fract(U/9.+r2),.12,.62)*(1.-smoothstep(3.9,3.95,Y))*step(8.,L); base=mix(base,vec3(.30,.31,.32)*(.86+.14*bx(fract(Y/.25),.1,.9)),door); gWin=bx(fract(U/6.),.15,.85)*bx(Y,H-1.5,H-.7)*step(6.,H); base=mix(base,vec3(.07,.09,.10),gWin); gLit=(gWin*.6+door*step(.75,h21(vec2(floor(U/9.+r2),s*70.))))*.8; gLc=vec3(.9,.95,1.); }
  else if(curtain){
   t=${T('glass', 'p')}; float bay=mix(1.35,1.9,r2),fhh=3.8; fl=floor(Y/fhh);fv=fract(Y/fhh); float cu=U/bay,id=floor(cu);cu=fract(cu); float mw=.030/bay+.012; float mul=mix(1.-bx(cu,mw,1.-mw)*bx(fv,.012,.988),mix(.06,.04,far),1.-far);
   bool band=r1>.52; float sp=band?bx(fv,0.,.26):0.; float big=step(.5,r4)*bx(fract(U/(bay*mix(4.,7.,r2))),0.,.10);
   float h=h21(vec2(id,fl)+s*50.); vec3 gc=r2<.30?vec3(.20,.36,.50):r2<.52?vec3(.20,.42,.46):r2<.68?vec3(.36,.43,.47):r2<.80?vec3(.10,.20,.33):r2<.90?vec3(.36,.31,.23):vec3(.12,.15,.17); gc*=.86+.24*h*far;
   float blind=step(.72,h21(vec2(id,fl)+s*9.))*far*bx(fv,.35+.5*h,1.); vec3 frame=r3<.45?vec3(.56,.55,.52):r3<.7?vec3(.24,.25,.26):paint; float solid=clamp(max(mul,big)+sp*(.6+.4*far),0.,1.);
   if(k>11.5){frame=vec3(.50,.37,.19);solid=max(solid,step(.4,fract(Y/H*3.)));}
   base=mix(gc*t.c,frame,solid); gWin=1.-solid; base=mix(base,vec3(.34,.33,.31),blind*gWin*.45); use(t); gRough=mix(.42,gRough,gWin); gMetal=gWin*(.90-.5*blind); vec2 j=(vec2(h,h21(vec2(fl,id)+s*3.))-.5)*.022*far; gB=(Ta*(t.n.x*.6+j.x)+vec3(0.,t.n.y*.6+j.y,0.))*gWin; 
   float rm=h21(vec2(floor(U/bay/3.),fl)+s*77.); gLit=step(.70,rm)*gWin*mix(.35,.75,h)*mix(1.,bx(fv,.30,.98),far); gLc=lampC(h21(vec2(fl,floor(U/bay/9.))+s*13.));
   if(Y<4.6&&H>16.){ float lob=bx(Y,.15,4.2); gLit=max(gLit,lob*gWin*.7); }
   float crown=smoothstep(H-1.2,H-.9,Y); base=mix(base,frame,crown*.8); gLit+=crown*step(.45,r2)*.9; if(crown>.5) gLc=mix(vec3(1.,.8,.5),hue(r3),step(.7,r1)*.6);
  } else {
   bool rough_=r4>.62; if(rough_){t=${T('concrete', 'p')};} else {t=${T('plaster', 'p')};} base=paint*mix(vec3(1.),t.c,.85); use(t); gB=Ta*t.n.x+vec3(0.,t.n.y,0.);
   float bay=villa?mix(3.8,4.8,r2):mix(2.9,4.1,r1),cnt=max(1.,floor(L/bay+.3)),cw=L/cnt,cu=U/cw,id=floor(cu);cu=fract(cu); float rh=h21(vec2(id,fl)+s*31.),style=tower?.2+.55*r2:r2; if(H>26.&&style<.30) style=.86; // Taller blocks without balconies get long strip windows. Same result as balconies() in mesh.ts: none.
   // Style: below .30 plain windows, to .62 balcony stacks, above that long strip windows.
   float stack=fract(id*.618034+fract(s*97.)),bal=villa?0.:step(.30,style)*step(style,.80)*step(tower?.25:.45,stack)*step(1.,fl)*step(2.4,cw); float strip=step(.80,style)*(villa?0.:1.);
   float w0=bal>.5?.07:strip>.5?.02:mix(.31,.22,r3),v0=bal>.5?.03:strip>.5?.34:villa?.26:.30,v1=bal>.5?.86:.80;
   if(villa){ w0=mix(.24,.34,rh); v1=.76; }
   float dep=(bal>.5?1.15:.20)*far; vec2 sh=dep*vt.xy/vt.z; float cu2=cu+sh.x/cw,fv2=fv+sh.y/fh; float aU=max(fwidth(U)/cw,1e-4),aV=max(fwidth(Y)/fh,1e-4);
   float ok=step(Y,H-(villa?.7:1.0))*step(1.5,L); if(villa) ok*=step(.22,h21(vec2(id,fl)+s*9.)); if(!villa&&!mosque&&style<.3) ok*=step(.08,rh);
   float open=bxw(cu,w0,1.-w0,aU*.6)*bxw(fv,v0,v1,aV*.6)*ok, glass=open*bxw(cu2,w0,1.-w0,aU*.7)*bxw(fv2,v0+(bal>.5?-.03:0.),v1,aV*.7);
   if(mosque){ float a=length(vec2((cu-.5)*cw,max(0.,Y-H*.60)*.8)); open=(1.-smoothstep(.70,.70+px,a))*bx(Y,H*.16,H*.84)*step(1.6,L); glass=open; base=t.c*vec3(.66,.61,.51)*(1.-.12*bx(Y,H*.90,H*.93)); }
   open=mix(open,(1.-2.*w0)*(v1-v0),1.-far); glass=mix(glass,(1.-2.*w0)*(v1-v0),1.-far);
   base*=1.-.30*bx(fv,.955,1.)*far*(1.-open); base*=.93+.07*smoothstep(.0,.05,fv);
   if(!villa&&!mosque){ float rib=step(.5,r1)*bx(cu,.0,.055)*far; base=mix(base,base*1.12,rib); }
   vec3 reveal=base*mix(.42,.62,step(cu2,w0)+step(1.-w0,cu2)); if(bal>.5) reveal=base*(.40+.25*smoothstep(1.,.3,fv));
   vec3 gl=mix(vec3(.055,.068,.075),vec3(.10,.125,.135),rh); float curt=step(.55,h21(vec2(id,fl)+s*63.))*far; gl=mix(gl,mix(vec3(.42,.39,.34),vec3(.30,.25,.19),r1),curt*.55*step(.5+.3*sin(rh*40.),cu2));
   float mu=(1.-bx(abs(cu2-.5),.012,1.))*far; if(bal>.5||strip>.5) mu=max(mu,(1.-bx(abs(fract(cu2*3.)-.5),.03,1.))*.8*far); vec3 fr=r1<.5?vec3(.55,.54,.51):vec3(.16,.13,.11); gl=mix(gl,fr,mu*glass);
   base=mix(base,reveal,open*(1.-glass)); base=mix(base,gl,glass); gWin=glass*(1.-mu);
   if(bal>.5&&far>.02){ float rail=bxw(cu,.035,.965,aU)*bx(fv,.0,.30)*ok,slab=bx(fv,.0,.055)*bxw(cu,.02,.98,aU)*ok; float bars=r3<.4?1.:r3<.75?bx(fract(U/.12),.32,.68):.35; vec3 rc=r3<.4?paint*1.05:r3<.75?vec3(.20,.19,.18):vec3(.30,.40,.42); bars=mix(bars,r3<.4?1.:.4,clamp(px*9.,0.,1.)); base=mix(base,rc,rail*bars*far); base=mix(base,paint*1.05,slab*far); gWin*=1.-rail*bars; glass*=1.-rail*bars; }
   if(!villa&&!mosque&&H<27.&&strip<.5){ float ah=h21(vec2(id+7.,fl)+s*5.); float acU=bal>.5?bxw(cu,.70,.92,aU):bxw(cu,1.-w0+.03,min(.985,1.-w0+.24),aU),acV=bal>.5?bxw(fv,.33,.50,aV):bxw(fv,.33,.50,aV); float ac=step(.38,ah)*acU*acV*far*step(fl,floor(H/fh)-1.)*step(1.,fl); float shd=step(.38,ah)*(bal>.5?bxw(cu,.70,.92,aU):bxw(cu,1.-w0+.04,min(.99,1.-w0+.26),aU))*bxw(fv,.27,.34,aV)*far*step(1.,fl); base*=1.-.45*shd*(1.-ac); vec2 fan=vec2((bal>.5?(cu-.78)*cw:(cu-(1.-w0+.11))*cw),(fv-.415)*fh); vec3 au=mix(vec3(.60,.59,.56),vec3(.13),1.-smoothstep(.17,.17+px,length(fan))); base=mix(base,au*(.85+.3*ah),ac); gWin*=1.-ac; glass*=1.-ac;
    // Rust and water marks under each unit.
    float drip=step(.38,ah)*step(1.,fl)*(bal>.5?0.:1.)*bxw(cu,1.-w0+.10,1.-w0+.15,.02)*smoothstep(0.,.33,fv)*step(fv,.33)*far; base*=1.-.25*drip; }
   float lit=step(villa?.55:.64,h21(vec2(id,fl)+s*77.)); gLit=glass*lit*(1.-mu)*mix(.25,1.,rh*rh)*(.75+.5*smoothstep(.2,.9,fv2)); gLc=lampC(h21(vec2(fl,id)+s*21.)); if(curt>.5) gLit*=.65; if(bal>.5) base+=0.;
   if((k<.5||(k>3.5&&k<4.5)||k>5.5)&&H>8.&&H<70.&&Y<4.5&&L>7.){ float sw=mix(4.2,6.5,r1),sc=U/L*max(1.,floor(L/sw)),si=floor(sc),sf=fract(sc),sr=h21(vec2(si,s*40.)); vec2 sd=.35*vt.xy/vt.z*far; float shop=bx(sf,.035,.965)*bx(Y,.12,3.0),in_=shop*bxw(sf+sd.x/sw,.035,.965,aU)*step(Y+sd.y,3.0),sign_=bx(sf,.02,.98)*bx(Y,3.12,4.05);
    vec3 hc=hue(sr*3.7); hc=mix(hc,vec3(.62,.60,.55),step(.62,fract(sr*9.))); vec3 sg=vec3(sf,(Y-3.12)/.93,floor(fract(sr*61.7)*88.)); float tx1=0.;
    { float n=max(1.,floor(L/sw)),k_=max(1.,L/n/5.12); vec2 c=vec2(mod(sg.z,4.),floor(sg.z*.25)),g=vec2(k_*n/L*.25,-1./.93*.045410),q_=vec2(.5+(sf-.5)*k_,1.-sg.y); /* 88 boards, 4 beside each other, 186 of 4096 pixels high */ if(q_.x>.004&&q_.x<.996&&q_.y>0.&&q_.y<1.) tx1=textureGrad(uSigns,vec2((c.x+q_.x)*.25,(c.y+q_.y)*.045410),vec2(dUY.x,dUY.y)*g,vec2(dUY.z,dUY.w)*g).r; }
    float door=bx(sf,.42,.60)*bx(Y,.12,2.5); vec3 goods=mix(vec3(.10,.10,.095),mix(vec3(.15,.13,.105),hue(h21(floor(vec2(sf*sw*5.,Y*3.1))+si*3.))*.5,.05)*(.75+.5*h21(floor(vec2(sf*sw*5.,Y*3.1))+7.)),.6*far*step(Y,2.1)*bx(fract(Y*3.1),.14,.98)*bx(fract(sf*sw*5.),.06,.96)); goods=mix(goods,vec3(.30,.31,.31),(1.-bx(abs(sf-.42)*sw,.03,9.))*far);
    base=mix(base,vec3(.16,.155,.15),shop*(1.-in_)); base=mix(base,mix(goods,vec3(.06,.07,.075),door*.6),in_); base=mix(base,mix(hc,mix(vec3(.78),hue(sr*23.)*.45,step(.5,hc.g)),tx1),sign_); base*=1.-.40*bx(Y,2.75,3.12)*shop; gWin=max(gWin*(1.-max(shop,sign_)),in_*.75); gLit=max(gLit*(1.-max(shop,sign_)),max(in_*step(.14,sr)*(.10+.9*dot(goods,vec3(.333))+.14*smoothstep(1.6,3.,Y+sd.y)),sign_*step(.10,sr)*.42)); gLc=mix(lampC(sr*.9+.3),mix(hc*2.2+.10,vec3(1.),tx1),sign_); gB*=1.-max(shop,sign_); gRough=mix(gRough,.5,sign_); }
   gRough=mix(gRough,.06,gWin); gB*=1.-gWin; gB+=Ta*((rh-.5)*.03)*gWin; base=mix(base,base*.6+vec3(.17,.20,.215)*(1.-curt*.6),gWin); gMetal=gWin*.62; gAO*=1.-.35*open*(1.-glass);
  }
  gLit*=mix(.5,1.,far); base*=mix(vec3(.66,.63,.58),vec3(1.),smoothstep(-.2,1.6+1.4*wn(p,.4),Y)); 
  if(k>9.5&&k<10.5){ base=mix(vec3(.40,.385,.35),vec3(.09,.085,.08),bx(fract(U/6.),.08,.92)*bx(fract(Y/3.4),.12,.90)); gWin=0.;gLit=0.;gMetal=0.; }
  if(k>7.5&&k<8.5){ float o=bx(fract(Y/3.1),.38,.86)*bx(fract(U/8.),.05,.95); base=mix(vec3(.50,.48,.44)*t.c,vec3(.045),o); gWin=0.;gMetal=0.;gLit=o*mix(.05,.30,bx(fract(Y/3.1),.72,.84))*(.6+.6*h21(vec2(floor(Y/3.1),s*50.)));gLc=vec3(.80,.92,1.); }
 }
 base=mix(base,vec3(.42,.33,.23),uDust*.22); diffuseColor.rgb=base*(1.-.18*uWet*(1.-gWin)); gRough=mix(gRough,gRough*.6,uWet);
}`;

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
