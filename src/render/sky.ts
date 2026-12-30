import * as THREE from 'three';
import type { Weather } from '../game/api';
import type { Now } from '../game/sky/weather';
import type { CloudAir } from './clouds';
import { env } from './env';
import { PHOTO, photoU } from './skyPhoto';

const M = THREE.MathUtils;
/** Sky keys by sun height in degrees: zenith, horizon, sun colour, sun strength, exposure. The blue of dusk goes out slowly down to 18 degrees under the horizon. The light of the city is not in here, see town.ts. Day values follow the dashcam pictures of docs/ROADS.md: dust and damp air make the sky pale, nearly white above the horizon. */
const SKY: [number, number[], number[], number[], number, number][] = [
  [-18, [.0018, .0025, .0052], [.0048, .0050, .0070], [1, .4, .2], 0, 2.3],
  [-12, [.0040, .0066, .0165], [.0140, .0165, .0260], [1, .4, .2], 0, 2.25],
  [-8, [.0082, .0135, .0350], [.0560, .0490, .0540], [1, .38, .15], 0, 2.1],
  [-4, [.016, .024, .058], [.24, .125, .085], [1, .35, .12], 0, 1.9],
  [1, [.075, .115, .22], [.66, .36, .17], [1, .42, .14], .8, 1.42],
  [6, [.130, .215, .36], [.80, .50, .215], [1, .56, .24], 3.5, 1.06],
  [15, [.132, .262, .455], [.60, .505, .345], [1, .74, .43], 5.7, .77],
  [35, [.118, .262, .55], [.505, .505, .485], [1, .922, .79], 6.5, .61],
  [90, [.108, .254, .56], [.490, .515, .52], [1, .968, .89], 7.0, .545],
];
/** What a kind of weather does to the air. mix, colour: how far the sky turns into that colour. share: sun that reaches the ground. fog, fogDay: haze density, and what the day adds. pale: the damp, bright air of a clear day. */
interface Air extends CloudAir { mix: number; colour: number[]; share: number; fog: number; fogDay: number; pale: number; expo: number; dust: number }
const air = (mix: number, colour: number[], share: number, fog: number, fogDay: number, pale: number, expo: number, cover: number, thick: number, even: number, ice: number, dust = 0): Air => ({ mix, colour, share, fog, fogDay, pale, expo, cover, thick, even, ice, wind: 0, dust });
const AIR: Record<Weather, Air> = {
  clear: air(0, [.50, .51, .50], 1, .00013, .00023, 1, 1, .10, .1, 0, .15), clouds: air(.02, [.50, .51, .51], 1, .00012, .00018, .45, 1, .50, .45, 0, .30),
  overcast: air(.74, [.345, .365, .385], .13, .00030, .00012, 0, 1.80, .93, .75, .72, 0), drizzle: air(.86, [.262, .282, .302], .07, .00062, 0, 0, 1.62, 1, .9, .85, 0), rain: air(.92, [.185, .200, .215], .05, .0011, 0, 0, 1.80, 1, 1, .85, 0), storm: air(.94, [.118, .134, .150], .02, .0014, 0, 0, 1.62, 1, 1, .62, 0),
  haze: air(.72, [.50, .50, .485], .62, .00042, 0, 0, 1.22, .10, .2, 0, .2), fog: air(.94, [.46, .47, .475], .16, .0062, 0, 0, 1.34, 0, 0, 0, 0), dust: air(.86, [.50, .37, .235], .30, .0021, 0, 0, 1.28, 0, 0, 0, 0, .6), sandstorm: air(.97, [.40, .255, .13], .08, .0115, 0, 0, 1.28, 0, 0, 0, 0, 1),
};
/** The air between two kinds of weather. Fog and sunlight fade by ratio, so half way looks like half way. */
export function airOf(n: Pick<Now, 'from' | 'to' | 'k' | 'wind'>): Air {
  const a = AIR[n.from], b = AIR[n.to], k = n.k, l = (q: Exclude<keyof Air, 'colour'>) => a[q] + (b[q] - a[q]) * k, g = (q: 'fog' | 'share') => Math.exp(Math.log(a[q]) * (1 - k) + Math.log(b[q]) * k), w = a.mix * (1 - k) + b.mix * k || 1;
  return { mix: l('mix'), colour: a.colour.map((v, i) => (v * a.mix * (1 - k) + b.colour[i] * b.mix * k) / w), share: g('share'), fog: g('fog'), fogDay: l('fogDay'), pale: l('pale'), expo: l('expo'), cover: l('cover'), thick: l('thick'), even: l('even'), ice: l('ice'), wind: n.wind, dust: l('dust') };
}

export interface SkyState {
  zenith: THREE.Color; horizon: THREE.Color; sun: THREE.Color; sunI: number; exposure: number; fog: number; ground: THREE.Color; night: number; fogSun: THREE.Color; clear: number; /** how much brighter the damp air looks than the light it gives: zenith, horizon, how far the pale band reaches up */ air: [number, number, number];
  /** 0 to 1: street lamps and car lamps are on. Night, and dark clouds as well */ lamps: number; /** how bright the world is, to scale the light between two pictures of the sky */ light: number;
  /** clouds: sunlight on them, light from the open sky, light from below, haze in front of them */ cloudSun: THREE.Color; cloudSky: THREE.Color; cloudLow: THREE.Color; cloudHaze: number; dust: number; layer: CloudAir;
  /** glow of the city in the air at the horizon, and the last red where the sun went down */ glow: THREE.Color; dusk: THREE.Color;
}
const lum = (c: THREE.Color) => c.r * .3 + c.g * .59 + c.b * .11;
/** Everything setSky needs, from the sun height in degrees, the weather and the light of the town around (0 to 1, see town.ts). */
export function skyState(deg: number, now: Pick<Now, 'from' | 'to' | 'k' | 'wind'>, town = .7): SkyState {
  let i = 0; while (i < SKY.length - 2 && deg > SKY[i + 1][0]) i++; const a = SKY[i], b = SKY[i + 1], u = M.clamp((deg - a[0]) / (b[0] - a[0]), 0, 1), L = (k: 1 | 2 | 3) => new THREE.Color(...a[k].map((v, j) => v + (b[k][j] - v) * u) as [number, number, number]);
  const w = airOf(now), sunI = a[4] + (b[4] - a[4]) * u, day = M.smoothstep(deg, -5, 12), night = 1 - M.smoothstep(deg, -6, 5);
  const zenith = L(1), horizon = L(2), sun = L(3), warm = 1 - M.smoothstep(deg, 2, 26);
  const h = new THREE.Color(...w.colour as [number, number, number]).multiplyScalar(.055 + .945 * day); h.r *= 1 + .20 * warm * day; h.b *= 1 - .28 * warm * day; if (night > .5) h.lerp(new THREE.Color(.0190, .0172, .0166).multiplyScalar(.25 + .85 * town), night * .85);
  zenith.lerp(h, w.mix); horizon.lerp(h, w.mix); const el = Math.max(0, Math.sin(deg * Math.PI / 180));
  // Light that comes back from the ground: warm sand and concrete under sun and sky.
  const ground = new THREE.Color(.27, .225, .17), sky = zenith.clone().lerp(horizon, .45), s = sunI * w.share; ground.r *= (s * el * sun.r / Math.PI + sky.r); ground.g *= (s * el * sun.g / Math.PI + sky.g); ground.b *= (s * el * sun.b / Math.PI + sky.b); ground.r += .026 * night; ground.g += .0205 * night; ground.b += .0145 * night;
  // Clouds stand high: they still have sun when the ground has none, and then it is red and comes from below. At night the city lights them from below.
  const late = M.smoothstep(deg, -6.5, -1) * (1 - M.smoothstep(deg, 2, 9)), open = 1 - w.even * .80, cloudSun = sun.clone().multiplyScalar(sunI * .165).add(new THREE.Color(1, .34, .15).multiplyScalar(late * .62)).multiplyScalar(open);
  const cloudSky = zenith.clone().multiplyScalar(.95).add(horizon.clone().multiplyScalar(.50)).multiplyScalar(1 + .60 * w.even), cloudLow = horizon.clone().multiplyScalar(.27 + .05 * w.even).add(zenith.clone().multiplyScalar(.20)).add(ground.clone().multiplyScalar(.22)).lerp(new THREE.Color(.115, .085, .115), .55 * late); cloudLow.add(new THREE.Color(.0238, .0205, .0186).multiplyScalar(night * (.15 + .95 * town) * (1 - .40 * w.even))); cloudSky.add(new THREE.Color(.011, .0095, .0095).multiplyScalar(night * (.15 + .95 * town)));
  const lux = (lum(zenith) + lum(horizon)) * Math.PI / 2 + s * el, lamps = Math.max(1 - M.smoothstep(lux, .38, .86), w.dust * .55, now.from === 'fog' || now.to === 'fog' ? .5 * (now.from === now.to ? 1 : now.to === 'fog' ? now.k : 1 - now.k) : 0);
  const lit = (1 - M.smoothstep(deg, -10, -2)) * (1 - .8 * w.mix), glow = new THREE.Color(.062, .046, .036).multiplyScalar(lit), dusk = new THREE.Color(.150, .070, .040).multiplyScalar(M.smoothstep(deg, -16, -5) * (1 - M.smoothstep(deg, -5, -1)) * (1 - .9 * w.mix));
  const fogSun = sun.clone().multiplyScalar(s * .10 * (1 + 1.3 * warm)), p = w.pale * day; return { zenith, horizon, sun, sunI: s, exposure: (a[5] + (b[5] - a[5]) * u) * (1 + (w.expo - 1) * day), fog: w.fog + w.fogDay * day, /* towers fade by day, nights stay as they are */ ground, night, fogSun, clear: 1 - w.mix, air: [1 + .12 * p, 1 + .5 * p, 4.2 + 1.6 * p], lamps, light: lux + .02, cloudSun, cloudSky, cloudLow, cloudHaze: .000016 + w.fog * .10 + w.fogDay * .04, dust: w.dust, layer: w, glow, dusk };
}
const C = () => ({ value: new THREE.Color() });
/** Draw order of the sky: last of the solid things. The mirror of the water finds the sky by it. */
export const SKY_ORDER = 60;
export const skyU = { uZen: C(), uHor: C(), uSunC: C(), uGnd: C(), uGlow: C(), uDusk: C(), /** thick air in front of the sky, the colour that fades the buildings too, and its density */ uFogC: env.uFogC, uFogD: { value: 0 }, uFogSun: env.uFogSun, /** where the light of the city is (x, z), how strong it is here and there */ uTown: { value: new THREE.Vector4(0, 1, .7, 0) }, uCSun: C(), uCSky: C(), uCLow: C(), uCHaze: { value: 0 }, uSunV: { value: new THREE.Vector3(0, 1, 0) }, uMoon: { value: new THREE.Vector4(0, 1, 0, 0) }, uClear: { value: 1 }, uAir: { value: new THREE.Vector3(1, 1, 4.2) }, /** direction of a flash, and its power */ uFlash: { value: new THREE.Vector4(0, 0, 1, 0) }, uBolt: { value: 0 }, uPa: { value: null as THREE.Texture | null }, uPb: { value: null as THREE.Texture | null }, uPk: { value: 0 }, uPOn: { value: 0 }, uNight: env.uNight };
export function applySky(s: SkyState, dir: THREE.Vector3) { const u = skyU; u.uZen.value.copy(s.zenith); u.uHor.value.copy(s.horizon); u.uSunC.value.copy(s.sun).multiplyScalar(s.sunI); u.uGnd.value.copy(s.ground); u.uGlow.value.copy(s.glow); u.uDusk.value.copy(s.dusk); u.uCSun.value.copy(s.cloudSun); u.uCSky.value.copy(s.cloudSky); u.uCLow.value.copy(s.cloudLow); u.uCHaze.value = s.cloudHaze; u.uSunV.value.copy(dir); u.uClear.value = s.clear; u.uAir.value.set(...s.air); env.uFogSun.value.copy(s.fogSun); u.uFogD.value = Math.max(0, s.fog - .0006); }

/** Night air over a city: warm and bright at the horizon, blue grey high up. From the desert it is a low dome where the city lies. y = height of the view, c = cosine to the sun. */
export const NIGHT_AIR = /* glsl */`uniform vec3 uGlow,uDusk;uniform vec4 uTown;
vec3 nightAir(vec3 d,float y,float c){ float h=length(d.xz),k=max(dot(d.xz,uTown.xy)/max(h,.001),0.); return uGlow*(uTown.z*(pow(1.-y,7.)+uTown.z*.55*pow(1.-y,2.5)+vec3(.17,.250,.44))+uTown.w*(.80-.62*uTown.z)*(.25+.75*k*k*k)*pow(1.-y,18.))+uDusk*(pow(c,3.)*pow(1.-y,9.)*.75+vec3(.03,.07,.20)*c*pow(1.-y,3.)); }`;
const NOISE = /* glsl */`float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+1.),f.x),f.y);}`;
/** One draw for air, sun, moon, clouds and lightning. reflection true is the copy that lights the world: no sun disc, ground below the horizon, and a low soft skyline, so glass towers mirror a city. */
export function skyMaterial(reflection = false): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { ...skyU, ...photoU }, defines: reflection ? { REF: '' } : {},
    vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*vec4(mat3(modelViewMatrix)*position,1.);\n#ifdef USE_REVERSED_DEPTH_BUFFER\ngl_Position.z=0.;\n#else\ngl_Position.z=gl_Position.w*.99999;\n#endif\n}',
    fragmentShader: /* glsl */`uniform vec3 uZen,uHor,uSunC,uGnd,uSunV,uAir,uCSun,uCSky,uCLow,uFogC,uFogSun;uniform float uFogD;uniform vec4 uMoon,uFlash;uniform float uClear,uNight,uCHaze,uBolt,uPk,uPOn;uniform sampler2D uPa,uPb;varying vec3 vD;${NOISE}${NIGHT_AIR}${PHOTO}
void main(){ vec3 d=normalize(vD); float y=max(d.y,0.),c=max(dot(d,uSunV),0.);
#ifdef REF
 vec3 A=vec3(1.,1.,4.2);
#else
 vec3 A=uAir;
#endif
 vec3 H=uHor*A.y,night=nightAir(d,y,c),col=mix(uZen*A.x,H,pow(1.-y,A.z)); float pic=0.;
 /* the photo stands on the haze of the horizon, which has the colour that also fades the towers */
 if(uPic.x>.001&&d.y>0.){ pic=uPic.x*smoothstep(0.,.11,y); vec3 q=photoSky(d);
#ifdef REF
  q/=mix(vec3(uAir.y),vec3(uAir.x),smoothstep(.1,.62,y));
#endif
  /* low over the city a clear photo is pale and grey: there it takes the blue of our own sky and keeps its own light and shade */ const vec3 LU=vec3(.3,.59,.11); float ql=dot(q,LU),cl0=max(dot(col,LU),1e-4); q=mix(q,col*mix(1.,ql/cl0,.45),uBlue*(1.-smoothstep(.22,.75,y)));
  col=mix(col,q,pic); }
 col+=night;
#ifdef REF
 col+=uSunC*(.030*pow(c,5.)*(1.-pic)+.075*pow(c,40.)*(1.-.6*pic)+.088*pow(c,420.))*(.35+.65*uClear);
#else
 col+=uSunC*(.030*pow(c,5.)*(1.-pic)+.075*pow(c,40.)*(1.-.6*pic)+.22*pow(c,420.))*(.35+.65*uClear);
 if(uMoon.w>.001){ float m=dot(d,uMoon.xyz); if(m>.99){ vec3 X=normalize(cross(vec3(0.,1.,0.),uMoon.xyz)),Y=cross(uMoon.xyz,X); vec2 q=vec2(dot(d,X),dot(d,Y))/.0062; float r=length(q),e=1.-smoothstep(.95,1.03,r); float sea=smoothstep(.35,.75,vn(q*1.5+vec2(3.,8.))*.7+vn(q*4.+1.)*.3); col=mix(col,vec3(1.,.96,.88)*(.62-.26*sea)*(.75+.25*sqrt(max(0.,1.-r*r))),e*uMoon.w); col+=vec3(.55,.62,.80)*(.020*pow(m,3000.)+.0045*pow(m,260.))*uMoon.w; } }
#endif
 float cl=0.,gl=.5;
 if(uPOn>.5&&d.y>.002&&uPic.x<.999){ vec2 q=vec2(atan(d.x,d.z)*.15915494,pow(y,.58823529)); q.x=fract(q.x);
  vec4 p=mix(textureLod(uPa,q,0.),textureLod(uPb,q,0.),uPk); float s=p.r*p.r*2.; cl=p.a; gl=p.g; col=mix(col,mix(uCSky*.75+H*.35,uCSun*2.1+H*.25,.62),(1.-uPic.x)*p.b*(.55+.45*uClear)*smoothstep(.03,.25,y));
  vec3 l=uCSun*s*(1.+2.6*pow(c,9.)*(1.-.75*cl)+1.1*pow(1.-cl,2.)*smoothstep(.0,.25,cl)) /* the thin edge lets the sun through */+mix(uCLow,uCSky,p.g); l=mix(col,l,exp(-uCHaze*1150./(y+.006))); cl*=1.-uPic.x; col=mix(col,l,cl); }
#ifndef REF
 col+=uSunC*uClear*uClear*9.*pow(1.-cl,3.)*smoothstep(.99994,.99998,c)*step(-.01,d.y); /* a cloud hides the disc */
 if(uFogD>0.){ float q=uFogD*min(9000.,340./(y+.03)); col=mix(col,uFogC+uFogSun*(c*c*c*.35+pow(c,24.)*.65),1.-exp(-q*q)); } /* same colour as on the towers, or they stand in fog as cut paper */
#endif
 if(uFlash.w>.001){ float f=max(dot(normalize(d+vec3(0.,.02,0.)),uFlash.xyz),0.); col+=vec3(.62,.72,1.)*uFlash.w*(.05+.42*pow(f,6.)+.95*pow(f,90.))*(.2+.8*cl)*(.45+1.1*gl);
#ifndef REF
  if(uBolt>.001&&d.y<.42){ vec2 e=normalize(uFlash.xz); float a=atan(d.x*e.y-d.z*e.x,dot(d.xz,e)); if(abs(a)<.2){ float t=d.y*34.,x=(vn(vec2(t*.55,7.+uBolt*31.))-.5)*.085+(vn(vec2(t*2.3,3.))-.5)*.022+(vn(vec2(t*9.,5.))-.5)*.006,b=(vn(vec2(t*1.3,19.))-.5)*.05+(d.y-.30)*.32; float g=exp(-abs(a-x)*900.)*4.+exp(-abs(a-x)*90.)*.35; g+=step(d.y,.30)*(exp(-abs(a-x-b)*1300.)*1.6+exp(-abs(a-x-b)*140.)*.12)*smoothstep(.08,.28,d.y); col+=vec3(.75,.82,1.)*g*uFlash.w*(1.-smoothstep(.34,.42,d.y))*3.; } }
#endif
 }
#ifdef REF
 { float a=atan(d.x,d.z)*9.55,h=.025+.17*pow(vn(vec2(a*1.7,3.)),3.)+.05*vn(vec2(a*4.,9.)); float b=smoothstep(h+.03,h-.03,d.y);
  vec3 wall=mix(uGnd*1.25,uHor*.42,.35+.4*vn(vec2(a*4.,2.))); wall+=vec3(1.,.72,.42)*.10*uNight*step(.6,h21(floor(vec2(a*14.,d.y*260.))));
  col=mix(col,wall,b*.85); col=mix(col,dot(col,vec3(.3,.5,.2))*mix(vec3(.93,1.,1.07),vec3(.90,.98,1.12),uNight),mix(.60,.80,uPic.x))*1.25; /* open sky, cooler than the sun: this is the colour of all shade */ col=mix(col,uGnd*mix(1.45,1.1,uNight),smoothstep(.0,-.03,d.y)); }
#else
 if(d.y<0.) col=H+nightAir(d,0.,c);
#endif
 gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}` });
}

/** Stars and their brightness by a fixed rule. Clouds hide them. */
export function starField(): THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const n = 1500, p = new Float32Array(n * 3), a = new Float32Array(n * 2), r = (i: number, k: number) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
  for (let i = 0; i < n; i++) { const y = .03 + r(i, 1) * .97, q = Math.sqrt(1 - y * y), t = r(i, 2) * Math.PI * 2; p.set([Math.cos(t) * q * 9000, y * 9000, Math.sin(t) * q * 9000], i * 3); a.set([Math.pow(r(i, 3), 5), r(i, 4)], i * 2); }
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, uniforms: { uA: { value: 0 }, uTime: env.uTime, uPa: skyU.uPa, uPb: skyU.uPb, uPk: skyU.uPk, uPOn: skyU.uPOn },
    vertexShader: 'attribute vec2 aStar;uniform float uA,uTime,uPk,uPOn;uniform sampler2D uPa,uPb;varying vec3 vC;void main(){vec3 d=normalize(position);float al=0.;if(uPOn>.5){vec2 q=vec2(fract(atan(d.x,d.z)*.15915494),pow(d.y,.58823529));al=mix(textureLod(uPa,q,0.).a,textureLod(uPb,q,0.).a,uPk);}float b=(.10+.90*aStar.x)*(.82+.18*sin(uTime*(2.+5.*aStar.y)+aStar.y*40.))*smoothstep(.02,.30,d.y)*(1.-al)*uA;vC=mix(vec3(1.,.86,.70),vec3(.74,.84,1.),aStar.y)*b*.9;gl_PointSize=b<.004?0.:1.5+1.6*aStar.x;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 vC;void main(){vec2 q=gl_PointCoord-.5;gl_FragColor=vec4(vC*smoothstep(.5,.1,length(q)),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const o = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p, 3)).setAttribute('aStar', new THREE.BufferAttribute(a, 2)), m); o.frustumCulled = false; o.renderOrder = -5; return o;
}
