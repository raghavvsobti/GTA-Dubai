import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

/** Where clouds are, the same for the sky and for their shadows on the ground. p = metres east and south, c = cover 0 to 1. */
export const COVER = /* glsl */`
float ch21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float cvn(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(ch21(i),ch21(i+vec2(1.,0.)),f.x),mix(ch21(i+vec2(0.,1.)),ch21(i+1.),f.x),f.y);}
float cloudAt(vec2 p,float c){float n=cvn(p/2300.+vec2(311.,97.))*.56+cvn(p/860.+vec2(17.,451.))*.44,t=mix(.86,-.12,c);return smoothstep(t,t+.30,n);}
`;
/** Height of the cloud base over the ground in metres. */
export const BASE = 1150;

/** One picture of the whole sky, azimuth across and height above the horizon upwards. Red: sunlight that a cloud sends to you. Green: share of its light that comes from the open sky above it. Blue: thin ice clouds high up. Alpha: how much a cloud hides. */
const FRAG = /* glsl */`precision highp sampler3D;
uniform sampler3D tN;uniform vec3 uEye,uSun;uniform vec4 uAir;uniform vec2 uWindow;uniform float uSteps,uTime;varying vec2 vU;${COVER}
const float B=${BASE}.;
/* uAir: cover, thickness, how even the layer is, ice clouds */
float dens(vec3 p,bool fine){ float T=mix(620.,1500.,uAir.y),h=(p.y-B)/T; if(h<0.||h>1.)return 0.; float c=cloudAt(p.xz,uAir.x); if(c<.01)return 0.;
 vec3 q=vec3(p.xz*mat2(.829,.559,-.559,.829)/5200.,p.y/2600.); float b=texture(tN,q).r*.72+texture(tN,q.yzx*2.37+.31).r*.28;
 float top=mix(.30+.70*c,1.,uAir.z),pr=smoothstep(0.,mix(.10,.04,uAir.z),h)*(1.-smoothstep(top*.45,top,h));
 float d=b*pr*mix(1.,1.15,uAir.z)-(1.-c)*.62-mix(.30,.10,uAir.z); if(d<=0.)return 0.;
 if(fine){ vec3 w=p.xzy+vec3(uTime*1.5,0.,0.); float g=texture(tN,w/1050.).g*.55+texture(tN,w.yzx/330.).g*.45; d-=(1.-g)*.58*(1.-smoothstep(.08,.75,d)); }
 return clamp(d*4.2,0.,1.); }
float hg(float c,float g){float k=1.+g*g-2.*g*c;return (1.-g*g)/(k*sqrt(k));}
void main(){ float az=(uWindow.x+vU.x*uWindow.y)*6.2831853,y=pow(vU.y,1.7); y=clamp(y,.004,1.); vec3 d=vec3(sin(az)*sqrt(1.-y*y),y,cos(az)*sqrt(1.-y*y));
 /* The layer follows the round earth, so it comes down to the horizon. */
 float T=mix(620.,1500.,uAir.y),t0=B/(y+.012),t1=(B+T)/(y+.012); float len=min(t1-t0,9000.); float n=uSteps,ds=len/n,j=fract(52.9829189*fract(dot(gl_FragCoord.xy+mod(uTime,64.)*5.588,vec2(.06711056,.00583715))));
 float Tr=1.,S=0.,A=0.,c=dot(d,uSun),ph=.55+.45*min(3.,hg(c,.55)*.9); vec3 L=normalize(vec3(uSun.x,max(uSun.y,.05),uSun.z)); float sig=.0052*mix(1.,.62,uAir.z);
 for(float i=0.;i<40.;i++){ if(i>=n||Tr<.02)break; float t=t0+(i+j)*ds; vec3 p=vec3(uEye.x+d.x*t,B+(t-t0)/(t1-t0)*T,uEye.z+d.z*t); float q=dens(p,t<26000.); if(q<=.003)continue;
  float o=dens(p+L*70.,true)*70.+dens(p+L*210.,false)*170.+dens(p+L*520.,false)*330.; float h=(p.y-B)/T;
  float a=1.-exp(-q*sig*ds),sun=exp(-o*sig*.9)*.72+exp(-o*sig*.20)*.28,pow_=1.-.55*exp(-q*3.5);
  float sky=smoothstep(-.10,1.05,h)*mix(1.,.55,q*(1.-h)); S+=Tr*a*sun*pow_; A+=Tr*a*sky; Tr*=1.-a; }
 float al=1.-Tr; if(al>.001){S/=al;A/=al;}
 /* A closed layer hangs down in rolls and rags, so its base has dark and light places. */
 if(uAir.z>.01){ vec2 u=uEye.xz+d.xz*t0; u+=(vec2(cvn(u/2600.),cvn(u/2600.+7.))-.5)*900.; float m=texture(tN,vec3(u/11000.,.2)).r*.50+texture(tN,vec3(u.x/4200.,u.y/3000.,.6)).r*.30+texture(tN,vec3(u/1500.,.4)).g*.20; m=smoothstep(.34,.72,m); A=mix(A,mix(.02,1.,m),uAir.z*.9); }
 vec2 w=d.xz/(y+.22)*9000.+uEye.xz*.35; vec2 v=mat2(.8,.6,-.6,.8)*w; v+=(vec2(cvn(v/8000.),cvn(v/8000.+9.))-.5)*2600.; float ci=texture(tN,vec3(v.x/23000.,v.y/9500.,.3)).r*.50+texture(tN,vec3(v.x/7600.,v.y/3000.,.7)).g*.32+texture(tN,vec3(v.x/2500.,v.y/900.,.1)).g*.18; ci=smoothstep(.40,.95,ci)*smoothstep(.30,.75,cvn(w/9000.+5.))*uAir.w;
 gl_FragColor=vec4(sqrt(clamp(S*ph*.5,0.,1.)),A,ci,al*smoothstep(.008,.05,y)); }`;

/** The steps through the clouds start at another depth in each pixel. The mean of nine neighbours takes that grain away. Colour counts by how much cloud there is. */
const SOFT = 'uniform sampler2D tC;uniform vec2 uPx;varying vec2 vU;void main(){vec4 s=vec4(0.);vec2 c=vec2(0.);for(int i=0;i<9;i++){vec4 q=texture2D(tC,vU+vec2(float(i%3)-1.,float(i/3)-1.)*uPx);c+=q.rg*(q.a+.002);s.ba+=q.ba;}gl_FragColor=vec4(c/(s.a+.018),s.b/9.,s.a/9.);}';
const SIZE = { low: [768, 160, 9], medium: [1280, 288, 13], high: [2048, 448, 20], ultra: [2560, 576, 26] } as const;
/** Seconds for one full redraw. The sky fades from one picture to the next in the same time, so clouds move without steps. */
const TURN = 1.6;
/** Uniforms that the sky, water and stars read. */
export interface CloudOut { a: { value: THREE.Texture | null }; b: { value: THREE.Texture | null }; k: { value: number }; on: { value: number } }
export interface CloudAir { cover: number; thick: number; even: number; ice: number; wind: number }

/** Clouds as a picture of the sky that a few narrow strips per frame keep up to date. The cost does not depend on the size of the screen, and the light of the world, glass and water use the same picture. */
export class Clouds {
  private raw: THREE.WebGLRenderTarget | null = null; private b: THREE.ShaderMaterial; private soft: { render(r: THREE.WebGLRenderer, to: THREE.WebGLRenderTarget): void; dispose(): void };
  private quad: FullScreenQuad; private m: THREE.ShaderMaterial; private rt: THREE.WebGLRenderTarget[] = []; private at = 0; private size: readonly [number, number, number] = SIZE.low; private done = 0; private drift = new THREE.Vector2(); private ready = false; private full = true; private parts = 24;
  /** the picture that fades out, the one that comes in, how far */ readonly out: CloudOut;
  /** metres the layer has moved, for the shadows on the ground */ get moved() { return this.drift; }
  constructor(private r: THREE.WebGLRenderer, out: CloudOut) {
    this.out = out;
    this.m = new THREE.ShaderMaterial({ glslVersion: null, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: FRAG, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending, uniforms: { tN: { value: null }, uEye: { value: new THREE.Vector3() }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uAir: { value: new THREE.Vector4() }, uWindow: { value: new THREE.Vector2(0, 1) }, uSteps: { value: 12 }, uTime: { value: 0 } } }); this.quad = new FullScreenQuad(this.m);
    this.b = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: SOFT, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending, uniforms: { tC: { value: null }, uPx: { value: new THREE.Vector2() } } }); const q = new FullScreenQuad(this.b); this.soft = { render: (g, to) => { g.setRenderTarget(to); q.render(g); }, dispose: () => q.dispose() };
  }
  async load(url: string) {
    const b = await createImageBitmap(await (await fetch(url)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(b, 0, 0); b.close(); const p = g.getImageData(0, 0, 512, 512).data, d = new Uint8Array(64 * 64 * 64 * 2);
    for (let z = 0; z < 64; z++) for (let x = 0; x < 64; x++) for (let y = 0; y < 64; y++) { const s = (((z >> 3) * 64 + x) * 512 + (z & 7) * 64 + y) * 4, o = (z * 4096 + y * 64 + x) * 2; d[o] = p[s]; d[o + 1] = p[s + 1]; }
    const t = new THREE.Data3DTexture(d, 64, 64, 64); t.format = THREE.RGFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; this.m.uniforms.tN.value = t; this.ready = true; this.full = true;
  }
  tier(n: keyof typeof SIZE) { const s = SIZE[n]; if (s === this.size && this.rt.length) return; this.size = s; this.rt.forEach(t => t.dispose()); this.rt = [0, 1].map(() => { const t = new THREE.WebGLRenderTarget(s[0], s[1], { depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); t.texture.wrapS = THREE.RepeatWrapping; return t; }); this.m.uniforms.uSteps.value = s[2]; this.b.uniforms.uPx.value.set(1 / s[0], 1 / s[1]); this.raw?.dispose(); this.raw = new THREE.WebGLRenderTarget(s[0], s[1], { depthBuffer: false, generateMipmaps: false }); this.raw.texture.wrapS = THREE.RepeatWrapping; this.full = true; }
  /** The whole sky at once: at the start and after a jump of the clock. */
  jump() { this.full = true; }
  /** x, y = the camera in the world, metres east and north. Returns true when a new picture is complete. */
  update(dt: number, x: number, y: number, sun: THREE.Vector3, air: CloudAir): boolean {
    if (!this.ready || !this.rt.length) return false; const u = this.m.uniforms, v = 6 + air.wind * 16; this.drift.x += dt * v * .92; this.drift.y -= dt * v * .39;
    if (!this.done || this.full) { u.uEye.value.set(x - this.drift.x, 0, -y - this.drift.y); u.uSun.value.copy(sun); u.uAir.value.set(air.cover, air.thick, air.even, air.ice); u.uTime.value = (u.uTime.value + TURN) % 3600; }
    const r = this.r, old = r.getRenderTarget(), clear = r.autoClear, [w, h] = this.size, to = this.raw!; r.autoClear = false;
    const strip = (i: number, n: number) => { const a = Math.floor(w * i / this.parts), b = Math.floor(w * (i + n) / this.parts); to.viewport.set(a, 0, b - a, h); to.scissor.set(a, 0, b - a, h); to.scissorTest = true; u.uWindow.value.set(a / w, (b - a) / w); r.setRenderTarget(to); this.quad.render(r); };
    let turned = false; if (this.full) { strip(0, this.parts); this.done = 0; this.full = false; this.next(); this.out.a.value = this.out.b.value; turned = true; }
    else { const n = Math.min(this.parts - this.done, Math.max(1, Math.min(6, Math.round(dt / TURN * this.parts)))); strip(this.done, n); this.done += n; this.out.k.value = this.done / this.parts; if (this.done >= this.parts) { this.done = 0; this.next(); turned = true; } }
    r.autoClear = clear; r.setRenderTarget(old); return turned;
  }
  private next() { this.out.a.value = this.out.b.value; this.at = 1 - this.at; const r = this.r; this.b.uniforms.tC.value = this.raw!.texture; this.soft.render(r, this.rt[this.at]); this.out.b.value = this.rt[this.at].texture; this.out.k.value = 0; this.out.on.value = 1; }
  dispose() { this.rt.forEach(t => t.dispose()); this.raw?.dispose(); this.b.dispose(); this.soft.dispose(); (this.m.uniforms.tN.value as THREE.Texture | null)?.dispose(); this.m.dispose(); this.quad.dispose(); }
}
