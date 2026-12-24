import * as THREE from 'three';

/** One set of uniforms drives day, night and weather for every world material. */
export const env = { uNight: { value: 0 }, uWet: { value: 0 }, uTime: { value: 0 }, uDust: { value: 0 }, uFar: { value: 2600 } };

type Patch = { vert?: string; vertMain?: string; frag?: string; color?: string; rough?: string; metal?: string; emissive?: string; normal?: string };
function patched(p: THREE.MeshStandardMaterialParameters, s: Patch, key: string) {
  const m = new THREE.MeshStandardMaterial(p);
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, env, m.userData.uniforms ?? {});
    const U = 'uniform float uNight,uWet,uTime,uDust,uFar;\n';
    sh.vertexShader = U + (s.vert ?? '') + 'varying vec3 vW;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;\n${s.vertMain ?? ''}`);
    sh.fragmentShader = U + NOISE + 'varying vec3 vW;\n' + (s.frag ?? '') + '\n' + sh.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>\n${s.color ?? ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${s.rough ?? ''}`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${s.metal ?? ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${s.normal ?? ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${s.emissive ?? ''}`);
  };
  m.customProgramCacheKey = () => key;
  return m;
}
const NOISE = /* glsl */`
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
`;

export function makeMaterials(quality: number) {
  const road = patched({ color: 0xffffff, roughness: .94, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }, {
    vert: 'attribute vec4 aRoad,aLane,aMisc;varying vec4 vR,vL,vM;varying vec3 vLoc;\n', vertMain: 'vR=aRoad;vL=aLane;vM=aMisc;vLoc=position;',
    frag: /* glsl */`varying vec4 vR,vL,vM;varying vec3 vLoc;float gPaint;float gPud;
float ln(float d,float w){float a=fwidth(d);return (1.-smoothstep(w*.5-a*.5,w*.5+a*.75,abs(d)))*min(1.,w/max(a,.0001));}
bool bit(float f,float b){return mod(floor(f/b+.001),2.)>.5;}`,
    color: /* glsl */`{
 float f=floor(vL.w+.5),lw=vL.z,tot=(vL.x+vL.y)*lw,x=vR.x+tot*.5,s=vR.y;
 vec2 p=vLoc.xz; float n=vn(p*1.7)*.5+vn(p*6.)*.3+vn(p*23.)*.2, big=vn(p*.06);
 float age=fract(vM.w*.37);
 vec3 as=mix(vec3(.105,.107,.112),vec3(.17,.166,.158),age*.6+big*.3)*(.82+.36*n);
 float lp=fract(x/lw); float track=exp(-pow((abs(lp-.5)-.24)/.09,2.)); as*=1.-.13*track*step(0.,x)*step(x,tot);
 float crack=smoothstep(.485,.5,vn(p*.55+3.))*smoothstep(.52,.505,vn(p*.55+3.)); as*=1.-.25*crack*age;
 float edge=smoothstep(.0,1.4,vR.w-abs(vR.x)); as=mix(vec3(.44,.37,.27)*(.7+.5*n),as,mix(.45,1.,edge));
 if(bit(f,4.)) as=mix(vec3(.47,.38,.26),vec3(.60,.49,.34),n)*(1.-.18*track);
 else if(bit(f,128.)) as=mix(as,as*1.25+.02,.6);
 gPaint=0.; vec3 pc=vec3(.80,.80,.77);
 float dA=s-vM.x,dB=vR.z-s-vM.y;
 if(bit(f,2.)&&!bit(f,4.)){
  float on=smoothstep(-.3,.3,dA)*smoothstep(-.3,.3,dB);
  bool hw=bit(f,8.); float per=hw?12.:9.,dl=hw?4.:3.,wl=hw?.17:.13;
  float ph=mod(s,per),aa=fwidth(s); float dash=smoothstep(0.,aa+.02,ph)*(1.-smoothstep(dl,dl+aa+.02,ph));
  dash=mix(dash,dl/per,clamp(aa/per*2.-.3,0.,1.));
  float k=floor(x/lw+.5); float d=x-k*lw; float inner=step(.5,k)*step(k,vL.x+vL.y-.5);
  bool centre=vL.x>.5&&vL.y>.5&&abs(k-vL.y)<.5;
  bool right=k>vL.y; bool sol=(right&&bit(f,16.)&&dB<32.)||(!right&&bit(f,32.)&&dA<32.);
  if(centre) gPaint=max(ln(d-.13,.12),ln(d+.13,.12))*on; else gPaint=inner*ln(d,wl)*(sol?1.:dash)*on;
  float el=max(ln(x-.12,.15),ln(x-tot+.12,.15))*on; if(el>gPaint&&(vL.x+vL.y>1.5)){gPaint=el; pc=vec3(.83,.58,.13);}
 }
 float wear=smoothstep(.12,.5,vn(p*3.1)*.6+vn(p*11.)*.4+.12); gPaint*=wear*(.82+.18*n);
 diffuseColor.rgb=mix(as,pc,gPaint*.93);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.49,.33)*(.8+.3*n),uDust*smoothstep(.35,.8,big*.6+n*.5)*.55);
 gPud=uWet*smoothstep(.42,.72,vn(p*.19)*.75+n*.25);
 diffuseColor.rgb*=1.-.42*uWet;
}`,
    rough: 'roughnessFactor=mix(roughnessFactor-.12*gPaint,mix(.32,.05,gPud),uWet);',
    emissive: /* glsl */`{ if(vM.z>=0.&&uNight>.01){ float gap=vL.w>=0.&&vR.w>5.5?38.:42.; float q=mod(vR.y-vM.z+gap*.5,gap)-gap*.5; vec2 d=vec2(q,vR.w-2.-vR.x)*vec2(.055,.075); float pool=exp(-dot(d,d)*1.6)+.10;
 totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.74,.44)*pool*2.1*uNight; } if(mod(floor(vL.w/64.+.001),2.)>.5) totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.82,.6)*.9; }`,
  }, 'road');

  const walk = patched({ roughness: .9 }, {
    vert: 'attribute float aKind;varying float vK;varying vec3 vLoc;\n', vertMain: 'vK=aKind;vLoc=position;', frag: 'varying float vK;varying vec3 vLoc;',
    color: /* glsl */`{ vec2 p=vLoc.xz; float n=vn(p*2.3)*.6+vn(p*9.)*.4; vec3 c;
 if(vK<.5){ vec2 g=p/vec2(.4,.2); g.x+=.5*mod(floor(g.y),2.); vec2 q=abs(fract(g)-.5); float aa=clamp(1.-max(fwidth(g.x),fwidth(g.y))*1.4,0.,1.); float j=smoothstep(.44,.5,max(q.x,q.y)); float id=h21(floor(g)); c=mix(vec3(.50,.40,.33),vec3(.62,.55,.46),step(.72,vn(p*.22)))*(.86+.2*id*aa)*(1.-.3*j*aa)*(.85+.3*n); }
 else if(vK<1.5){ c=mix(vec3(.23,.31,.12),vec3(.60,.50,.35),smoothstep(.45,.62,vn(p*.09)))*(.7+.6*n); }
 else if(vK<2.5){ c=vec3(.135,.135,.137)*(.82+.36*n); }
 else { float b=step(.5,fract((p.x+p.y)*.5)); c=mix(vec3(.62,.61,.58),vec3(.55,.54,.52),b)*(.85+.25*n); }
 diffuseColor.rgb=c*(1.-.35*uWet); }`,
    rough: 'roughnessFactor=mix(roughnessFactor,.35,uWet);', emissive: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.74,.44)*.22*uNight;',
  }, 'walk');

  const wall = patched({ roughness: .85, side: THREE.DoubleSide }, {
    vert: 'attribute vec2 aWall;varying vec2 vA;varying vec3 vLoc;\n', vertMain: 'vA=aWall;vLoc=position;', frag: 'varying vec2 vA;varying vec3 vLoc;',
    color: /* glsl */`{ float n=vn(vec2(vLoc.x+vLoc.z,vLoc.y)*1.3)*.6+vn(vec2(vLoc.x-vLoc.z,vLoc.y)*6.)*.4; vec3 c=vec3(.60,.57,.52); if(vA.x>.5&&vA.x<1.5) c=vec3(.64,.55,.43)*(1.-.18*step(.94,fract(vA.y/3.))); if(vA.x>1.5&&vA.x<2.5) c=vec3(.72,.71,.68); if(vA.x>2.5) c=vec3(.50,.47,.42); diffuseColor.rgb=c*(.78+.35*n); }`,
    emissive: 'if(vA.x>1.5&&vA.x<2.5) totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.85,.62)*.55; else totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.74,.44)*.12*uNight;',
  }, 'wall');

  const water = patched({ color: 0x1c5a63, roughness: .12, metalness: .0 }, {
    normal: /* glsl */`{ vec2 p=vW.xz*.12; float t=uTime*.35; float d=clamp(1.-length(vViewPosition)/900.,.08,1.); vec2 g=vec2(vn(p+vec2(t,0.))-vn(p-vec2(t*.7,3.)),vn(p.yx+vec2(t*.8,5.))-vn(p.yx-vec2(t,1.)))+.5*vec2(vn(p*4.+t)-.5,vn(p.yx*4.-t)-.5); normal=normalize(normal+(viewMatrix*vec4(g.x,0.,g.y,0.)).xyz*.16*d); }`,
    color: 'diffuseColor.rgb*=.75+.4*vn(vW.xz*.01);',
  }, 'water');

  const building = patched({ roughness: .85, metalness: 0 }, {
    vert: 'attribute vec4 aFace,aB;varying vec4 vF;flat varying vec4 vB;\n', vertMain: 'vF=aFace;vB=aB;',
    frag: /* glsl */`varying vec4 vF;flat varying vec4 vB;float gWin,gGlass,gLit;vec3 gLc;
float bx(float v,float a,float b){float w=fwidth(v);return smoothstep(a-w,a+w,v)*(1.-smoothstep(b-w,b+w,v));}`,
    color: /* glsl */`{
 float k=vB.x,s=vB.y,r1=fract(s*17.31),r2=fract(s*91.7),r3=fract(s*313.1); gWin=0.;gGlass=0.;gLit=0.;gLc=vec3(1.,.78,.5);
 vec3 base; float n=vn(vW.xz*.7+vW.y*.5)*.5+vn(vec2(vW.x+vW.z,vW.y)*2.1)*.5;
 vec3 sand=mix(vec3(.72,.62,.48),vec3(.83,.76,.64),r1),pale=mix(vec3(.80,.78,.73),vec3(.66,.52,.42),r2*r2);
 base=mix(sand,pale,step(.45,r3)); if(k>.5&&k<1.5) base=mix(vec3(.80,.72,.59),vec3(.88,.84,.76),r1); if(k>2.5&&k<3.5) base=mix(vec3(.62,.62,.60),vec3(.70,.63,.52),r1); if(k>4.5&&k<5.5) base=vec3(.86,.80,.69); if(k>9.5&&k<10.5) base=vec3(.55,.53,.50);
 bool curtain=(k>1.5&&k<2.5)||(k>5.5&&k<6.5&&vF.w>50.)||(vF.w>85.);
 if(vB.w>.5){ base=mix(vec3(.60,.57,.52),vec3(.70,.66,.58),r2)*(.8+.3*n); vec2 g=abs(fract(vF.xy*.09)-.5); base*=1.-.1*step(.48,max(g.x,g.y)); }
 else {
  float U=vF.x,V=vF.y,L=vF.z,H=vF.w; float fh=k>2.5&&k<4.5?5.:k>.5&&k<1.5?3.6:3.4; float far=clamp(1.-fwidth(V)*.55,0.,1.);
  float fl=floor(V/fh),fv=fract(V/fh);
  if(k>2.5&&k<3.5){ base*=.92+.08*step(.5,fract(U*3.)); gWin=bx(fv,.62,.86)*step(1.,fl)*bx(fract(U/6.),.15,.85)*.8; }
  else if(curtain){
   float bay=mix(1.5,3.2,r2); float cu=fract(U/bay); float mul=mix(1.-bx(cu,.045,.955)*bx(fv,.04,.96),.10,1.-far); float sp=bx(fv,0.,.2+.12*r1);
   vec3 gc=mix(mix(vec3(.10,.17,.21),vec3(.16,.24,.26),r1),mix(vec3(.24,.21,.17),vec3(.08,.10,.14),r3),step(.62,r2));
   vec3 frame=mix(vec3(.72,.70,.66),vec3(.34,.35,.37),step(.5,r3)); float fin=step(.55,r1)*bx(fract(U/(bay*3.)),.0,.14); 
   float solid=clamp(mul+sp*.55*far+fin,0.,1.); base=mix(gc*(.8+.4*h21(vec2(floor(U/bay),fl)+s*50.)*far),frame,solid); gGlass=1.-solid; gWin=gGlass;
   gLit=step(.62,h21(vec2(floor(U/bay/2.),fl)+s*77.))*bx(fv,.25,.92)*gGlass;
  } else {
   float bay=k>.5&&k<1.5?4.2:mix(3.1,4.6,r1); float cnt=max(1.,floor(L/bay+.25)); float cu=U/L*cnt; float id=floor(cu); cu=fract(cu);
   float bal=step(.35,r2)*step(.42,h21(vec2(id,floor(s*900.))))*step(1.,fl); 
   float w0=mix(.26,.16,bal),win=bx(cu,w0,1.-w0)*bx(fv,mix(.30,.10,bal),.80); win*=step(V,H-1.2)*step(1.6,L);
   if(k>.5&&k<1.5) win*=step(.3,h21(vec2(id,fl)+s*9.));
   if(k>4.5&&k<5.5){ float a=length(vec2((cu-.5)*bay,max(0.,(V-H*.62)))); win=(1.-smoothstep(.75,.82,a))*step(H*.18,V)*step(V,H*.86); }
   float slab=bx(fv,.93,1.)*.5*far; base*=(.86+.22*n)*(1.-slab*.35); 
   if(bal>.5){ base=mix(base,base*.45,bx(cu,.06,.94)*bx(fv,.02,.88)*.8*far); float rail=bx(cu,.06,.94)*bx(fv,.02,.30); base=mix(base,mix(vec3(.78,.75,.70),vec3(.45,.55,.58),step(.5,r3)),rail*far); win*=1.-rail; }
   gWin=mix(win,.16,1.-far); base=mix(base,mix(vec3(.10,.13,.15),vec3(.20,.24,.25),h21(vec2(id,fl)+s*31.)),gWin);
   float ac=step(.7,h21(vec2(id+7.,fl)+s*5.))*bx(cu,.80,.94)*bx(fv,.32,.52)*far*(1.-step(k,1.5)*step(.5,k)); base=mix(base,vec3(.78),ac*.8);
   gLit=win*step(.58,h21(vec2(id,fl)+s*77.));
   if(k<.5&&H>9.&&H<60.&&V<4.4&&L>8.){ float sc=U/L*max(1.,floor(L/5.)); float si=floor(sc),sf=fract(sc); float shop=bx(sf,.05,.95)*bx(V,.3,2.9); float sign_=bx(sf,.03,.97)*bx(V,3.05,3.95); vec3 hue=.5+.5*cos(6.283*(h21(vec2(si,s*40.))+vec3(0.,.33,.67))); base=mix(base,vec3(.09,.11,.12),shop); base=mix(base,mix(hue*.6,vec3(.8),.25),sign_); gWin=max(gWin,shop); gLit=max(shop*.9,sign_*.8); gLc=mix(vec3(1.,.9,.72),hue,sign_*.7); }
  }
  gLit*=mix(.35,1.,far);
  base*=mix(.72,1.,smoothstep(0.,3.,V)); 
 }
 diffuseColor.rgb=base*(1.-.15*uDust);
}`,
    rough: 'roughnessFactor=mix(roughnessFactor,.09,gWin*.95);', metal: 'metalnessFactor=gGlass*.72;',
    emissive: 'totalEmissiveRadiance+=gLit*gLc*uNight*.95; totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.72,.42)*uNight*.10*(1.-smoothstep(0.,14.,vF.y));',
  }, 'building');

  const ground = (map: THREE.Texture | null) => patched({ map, color: 0xffffff, roughness: 1 }, {
    vert: 'varying vec3 vLoc;\n', vertMain: 'vLoc=position;', frag: 'varying vec3 vLoc;',
    color: /* glsl */`{ vec2 p=vLoc.xz; float n=vn(p*.9)*.4+vn(p*4.)*.35+vn(p*17.)*.25,b=vn(p*.035); float gr=smoothstep(.02,.09,diffuseColor.g-diffuseColor.r);
 float rip=sin((p.x*.8+p.y*.5+vn(p*.3)*5.)*2.2)*.5+.5; diffuseColor.rgb*=mix(.80+.34*n+.07*rip*(1.-gr)*step(.4,b),.55+.8*n,gr*.6)*(.92+.16*b); diffuseColor.rgb*=1.-.3*uWet; }`,
    emissive: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.74,.44)*.05*uNight;',
  }, 'ground');

  const decal = new THREE.MeshStandardMaterial({ map: typeof document === 'undefined' ? null : decalAtlas(quality > 1 ? 256 : 128), transparent: true, roughness: .8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -4 });
  return { road, walk, wall, water, building, ground, decal };
}
export type Materials = ReturnType<typeof makeMaterials>;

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
