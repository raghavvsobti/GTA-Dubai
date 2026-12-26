import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { env } from './materials';

export type PostTier = 'low' | 'medium' | 'high' | 'ultra';
type TierLike = PostTier | { name: PostTier };
const SPEC: Record<PostTier, { samples: number; bloom: boolean; ao: boolean }> = {
  low: { samples: 0, bloom: false, ao: false }, medium: { samples: 2, bloom: false, ao: false }, high: { samples: 4, bloom: true, ao: true }, ultra: { samples: 4, bloom: true, ao: true },
};
const VS = 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}';
const TONE: Partial<Record<THREE.ToneMapping, string>> = { [THREE.ACESFilmicToneMapping]: 'ACESFilmicToneMapping', [THREE.AgXToneMapping]: 'AgXToneMapping', [THREE.NeutralToneMapping]: 'NeutralToneMapping', [THREE.ReinhardToneMapping]: 'ReinhardToneMapping', [THREE.CineonToneMapping]: 'CineonToneMapping', [THREE.LinearToneMapping]: 'LinearToneMapping' };
const mat = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, defines: Record<string, unknown> = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending });

const FINAL = /* glsl */`
#include <common>
#include <tonemapping_pars_fragment>
uniform sampler2D tC,tB,tA;uniform float uBloom,uSeed,uNight;uniform vec2 uPx,uFull;varying vec2 vU;
void main(){
 vec3 c=texture2D(tC,vU).rgb;
#ifdef SHARP
 {vec3 n=texture2D(tC,vU+vec2(0.,uFull.y)).rgb,s=texture2D(tC,vU-vec2(0.,uFull.y)).rgb,e=texture2D(tC,vU+vec2(uFull.x,0.)).rgb,w=texture2D(tC,vU-vec2(uFull.x,0.)).rgb,lo=min(c,min(min(n,s),min(e,w))),hi=max(c,max(max(n,s),max(e,w)));c=clamp(c+(c*4.-n-s-e-w)*.09,lo,hi);}
#endif
#ifdef AO
 /* Occlusion darkens the ambient part most: bright sunlit pixels keep their light. */
 {vec2 m=texture2D(tA,vU).rg;float a=m.r,w=1.;for(int i=0;i<8;i++){vec2 o=vec2(float(i%3)-1.,float(i/3)-1.);if(i>3)o=vec2(float((i+1)%3)-1.,float((i+1)/3)-1.);vec2 q=texture2D(tA,vU+o*uPx*1.6).rg;float k=exp(-abs(q.g-m.g)*90.);a+=q.r*k;w+=k;}a/=w;float l=dot(c,vec3(.3,.59,.11));c*=mix(1.,a,mix(.95,.55,smoothstep(.25,1.1,l)));}
#endif
#ifdef BLOOM
 c+=texture2D(tB,vU).rgb*uBloom;
#endif
 c=TONE(c);
 /* Grade: deeper shadows, richer colour, warm lights against cool shade. */
 {float l=dot(c,vec3(.2126,.7152,.0722));c=max(mix(vec3(l),c,1.13),0.);c=mix(c,c*c*(3.-2.*c),.19*(1.-uNight*.6));c*=mix(vec3(.985,1.,1.025),vec3(1.018,1.003,.975),smoothstep(.05,.6,l));}
 vec2 q=vU-.5; c*=1.-dot(q,q)*.16; c=mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(.41666))-.055,step(vec3(.0031308),c));
 float n=fract(52.9829189*fract(dot(gl_FragCoord.xy+uSeed,vec2(.06711056,.00583715))))-.5; gl_FragColor=vec4(c+n/255.,1.); // The dither hides banding in the sky.
}`;
const DOWN = /* glsl */`uniform sampler2D tC;uniform vec2 uPx;uniform float uCut;varying vec2 vU;
vec3 s(vec2 o){vec3 c=texture2D(tC,vU+o*uPx).rgb;if(uCut>0.){c=min(c,vec3(24.));float l=max(c.r,max(c.g,c.b));c*=smoothstep(uCut,uCut*2.5,l)/(1.+l*.08);}return c;}
void main(){gl_FragColor=vec4(s(vec2(0.))*.5+(s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.)))*.125,1.);}`;
const UP = /* glsl */`uniform sampler2D tC,tB;uniform vec2 uPx;varying vec2 vU;
void main(){vec3 c=vec3(0.);c+=(texture2D(tC,vU+vec2(-1.,-1.)*uPx).rgb+texture2D(tC,vU+vec2(1.,-1.)*uPx).rgb+texture2D(tC,vU+vec2(-1.,1.)*uPx).rgb+texture2D(tC,vU+uPx).rgb)*2.+(texture2D(tC,vU+vec2(-2.,0.)*uPx).rgb+texture2D(tC,vU+vec2(2.,0.)*uPx).rgb+texture2D(tC,vU+vec2(0.,2.)*uPx).rgb+texture2D(tC,vU+vec2(0.,-2.)*uPx).rgb);gl_FragColor=vec4(texture2D(tB,vU).rgb+c/12.*.85,1.);}`;
/** Horizon ambient occlusion at half size from the depth buffer. */
const GTAO = /* glsl */`uniform highp sampler2D tD;uniform mat4 uInv,uProj;uniform vec2 uPx;uniform float uRev,uR;varying vec2 vU;
vec3 P(vec2 u){float d=texture2D(tD,u).r;vec4 v=uInv*vec4(u*2.-1.,uRev>.5?d:d*2.-1.,1.);return v.xyz/v.w;}
void main(){float d0=texture2D(tD,vU).r;if(uRev>.5?d0<=0.:d0>=1.){gl_FragColor=vec4(1.);return;}
 vec3 p=P(vU);if(-p.z>160.){gl_FragColor=vec4(1.);return;} vec3 l=P(vU-vec2(uPx.x,0.)),r=P(vU+vec2(uPx.x,0.)),b=P(vU-vec2(0.,uPx.y)),t=P(vU+vec2(0.,uPx.y));
 vec3 dx=abs(l.z-p.z)<abs(r.z-p.z)?p-l:r-p,dy=abs(b.z-p.z)<abs(t.z-p.z)?p-b:t-p,n=normalize(cross(dx,dy)); p+=n*(.004-p.z*.0012);
 float R=clamp(uR*uProj[1][1]*.5/-p.z,2.*uPx.y,.22),j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),occ=0.;
 for(int i=0;i<6;i++){float a=(float(i)+j)*1.0471976;vec2 dir=vec2(cos(a)*uPx.x/uPx.y,sin(a))*R;float h=0.;
  for(int k=1;k<=4;k++){float f=(float(k)-.5*fract(j*7.+float(i)*.618))/4.;vec3 s=P(vU+dir*f*f)-p;float e=length(s);h=max(h,(dot(s,n)/max(e,1e-4)-.08)*(1.-smoothstep(uR*.6,uR,e)));}
  occ+=h*h*.5+h*.5;}
 gl_FragColor=vec4(clamp(1.-occ/6.*1.25,0.,1.),-p.z/160.,0.,1.);}`;

/** Owns the frame after the scene: MSAA in linear light, occlusion, bloom, then tone mapping and sRGB once. The low tier draws straight to the canvas. */
export class Post {
  /** Extra edge filter. Off by default. On the low tier it costs two full-screen passes. */
  fxaa = false;
  private tier: PostTier; private w = 1; private h = 1; private rt: THREE.WebGLRenderTarget | null = null; private ao: THREE.WebGLRenderTarget | null = null; private chain: THREE.WebGLRenderTarget[] = []; private up: THREE.WebGLRenderTarget[] = []; private ldr: THREE.WebGLRenderTarget | null = null;
  private quad = new FullScreenQuad(); private half: boolean; private frame = 0; private tone: THREE.ToneMapping | null = null; private lastP = 0;
  private final: THREE.ShaderMaterial | null = null;
  private down = mat(DOWN, { tC: { value: null }, uPx: { value: new THREE.Vector2() }, uCut: { value: 0 } });
  private upm = mat(UP, { tC: { value: null }, tB: { value: null }, uPx: { value: new THREE.Vector2() } });
  private gtao = mat(GTAO, { tD: { value: null }, uInv: { value: new THREE.Matrix4() }, uProj: { value: new THREE.Matrix4() }, uPx: { value: new THREE.Vector2() }, uRev: { value: 0 }, uR: { value: 2.4 } });
  private fx = mat(FXAAShader.fragmentShader, { tDiffuse: { value: null }, resolution: { value: new THREE.Vector2() } });

  /** A small copy of the frame before, for drops on glass. Only while someone needs it. */
  keep = false; private small: THREE.WebGLRenderTarget | null = null; get before() { return this.small?.texture ?? null; }
  /** Inside a room: how much lamps glow, 0..1. null = in the city, where the night decides. */
  mood: number | null = null;
  /** Drawn first, behind the scene: the living city around a boat or a terrace. */
  back: { scene: THREE.Scene; camera: THREE.PerspectiveCamera } | null = null; private behind: THREE.WebGLRenderTarget | null = null;
  constructor(private renderer: THREE.WebGLRenderer, public scene: THREE.Scene, private camera: THREE.PerspectiveCamera, tier: TierLike) {
    this.tier = typeof tier === 'string' ? tier : tier.name; this.half = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
    this.fx.vertexShader = FXAAShader.vertexShader.replace(/projectionMatrix \* modelViewMatrix \* vec4\( position, 1.0 \)/, 'vec4( position.xy, 0.0, 1.0 )');
    const c = renderer.domElement; this.resize(c.clientWidth || c.width, c.clientHeight || c.height);
  }
  get active() { return this.half && (SPEC[this.tier].samples > 0 || this.fxaa); }
  setTier(t: TierLike) { const n = typeof t === 'string' ? t : t.name; if (n === this.tier) return; this.tier = n; this.free(); }
  /** CSS pixels. The renderer's pixel ratio is applied here. */
  resize(w: number, h: number) { this.w = w; this.h = h; this.free(); }

  private build() {
    const p = this.lastP = this.renderer.getPixelRatio(), W = Math.max(8, Math.floor(this.w * p)), H = Math.max(8, Math.floor(this.h * p)), s = SPEC[this.tier], o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false };
    const depthTexture = s.ao ? new THREE.DepthTexture(W, H, THREE.FloatType) : undefined; if (depthTexture) depthTexture.minFilter = depthTexture.magFilter = THREE.NearestFilter;
    this.rt = new THREE.WebGLRenderTarget(W, H, { ...o, samples: Math.min(s.samples, this.renderer.capabilities.maxSamples), depthBuffer: true, ...(depthTexture ? { depthTexture } : {}), resolveDepthBuffer: s.ao }); this.rt.texture.name = 'scene';
    if (s.ao) this.ao = new THREE.WebGLRenderTarget(W >> 1, H >> 1, { type: THREE.UnsignedByteType, format: THREE.RGFormat, depthBuffer: false });
    if (s.bloom) for (let i = 0, a = W >> 1, b = H >> 1; i < 6 && Math.min(a, b) >= 8; i++, a >>= 1, b >>= 1) { this.chain.push(new THREE.WebGLRenderTarget(a, b, { ...o, depthBuffer: false })); if (i) this.up.push(new THREE.WebGLRenderTarget(a * 2, b * 2, { ...o, depthBuffer: false })); }
  }
  private pass(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) { this.quad.material = m; this.renderer.setRenderTarget(to); this.quad.render(this.renderer); }

  render(_dt: number) {
    const r = this.renderer; if (!r.info.autoReset) r.info.reset(); if (!this.active) { r.setRenderTarget(null); if (this.back) { const clear = r.autoClear; r.render(this.back.scene, this.back.camera); r.autoClear = false; r.clearDepth(); r.render(this.scene, this.camera); r.autoClear = clear; } else r.render(this.scene, this.camera); return; }
    if (this.rt && this.lastP !== r.getPixelRatio()) this.free(); if (!this.rt) this.build(); const rt = this.rt!, s = SPEC[this.tier];
    // The samples of a target are gone after a pass, so the city gets its own target and becomes the background.
    if (this.back) { this.behind ??= new THREE.WebGLRenderTarget(rt.width, rt.height, { type: THREE.HalfFloatType, generateMipmaps: false, samples: rt.samples }); r.setRenderTarget(this.behind); r.render(this.back.scene, this.back.camera); this.scene.background = this.behind.texture; } else if (this.behind) { this.behind.dispose(); this.behind = null; }
    const dusk = env.uNight.value; if (this.mood !== null) env.uNight.value = this.mood; const clear = r.autoClear; r.autoClear = true; r.setRenderTarget(rt); r.render(this.scene, this.camera); r.autoClear = false;
    if (this.ao) { const u = this.gtao.uniforms; u.tD.value = rt.depthTexture; u.uInv.value.copy(this.camera.projectionMatrixInverse); u.uProj.value.copy(this.camera.projectionMatrix); u.uPx.value.set(1 / this.ao.width, 1 / this.ao.height); u.uRev.value = (this.camera as any).reversedDepth ? 1 : 0; u.uR.value = this.mood === null ? 2.4 : .4; this.pass(this.gtao, this.ao); }
    if (this.keep) { this.small ??= new THREE.WebGLRenderTarget(rt.width >> 2, rt.height >> 2, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false }); const d = this.down.uniforms; d.tC.value = rt.texture; d.uPx.value.set(1.4 / rt.width, 1.4 / rt.height); d.uCut.value = 0; this.pass(this.down, this.small); } else if (this.small) { this.small.dispose(); this.small = null; }
    // Bloom fades in with the lamps, so a day frame pays nothing for it.
    const glow = s.bloom && this.chain.length > 1 ? THREE.MathUtils.smoothstep(env.uNight.value, .05, .6) : 0;
    if (glow > 0) {
      let src: THREE.Texture = rt.texture; const d = this.down.uniforms, n = this.chain.length;
      this.chain.forEach((c, i) => { d.tC.value = src; d.uPx.value.set(1 / (c.width * 2), 1 / (c.height * 2)); d.uCut.value = i ? 0 : .32; this.pass(this.down, c); src = c.texture; });
      const u = this.upm.uniforms; for (let i = n - 2; i >= 0; i--) { u.tC.value = src; u.tB.value = this.chain[i].texture; u.uPx.value.set(.5 / this.chain[i + 1].width, .5 / this.chain[i + 1].height); this.pass(this.upm, this.up[i]); src = this.up[i].texture; }
    }
    if (!this.final || this.tone !== r.toneMapping) { this.final?.dispose(); this.tone = r.toneMapping; this.final = mat(FINAL, { tC: { value: null }, tB: { value: null }, tA: { value: null }, uBloom: { value: 0 }, uSeed: { value: 0 }, uPx: { value: new THREE.Vector2() }, uFull: { value: new THREE.Vector2() }, uNight: env.uNight, toneMappingExposure: { value: 1 } }, { TONE: TONE[r.toneMapping] ?? 'saturate' }); }
    const f = this.final, u = f.uniforms, want = { ...(this.ao ? { SHARP: '' } : {}), ...(this.ao ? { AO: '' } : {}), ...(glow > 0 ? { BLOOM: '' } : {}) } as Record<string, string>;
    if (('AO' in f.defines) !== ('AO' in want) || ('BLOOM' in f.defines) !== ('BLOOM' in want)) { f.defines = { TONE: f.defines.TONE, ...want }; f.needsUpdate = true; }
    u.tC.value = rt.texture; u.tB.value = this.up[0]?.texture ?? null; u.tA.value = this.ao?.texture ?? null; if (this.ao) u.uPx.value.set(1 / this.ao.width, 1 / this.ao.height); u.uFull.value.set(1 / rt.width, 1 / rt.height); u.uBloom.value = glow * .16; u.uSeed.value = this.frame = (this.frame + 5.588238) % 64; u.toneMappingExposure.value = r.toneMappingExposure;
    if (this.fxaa) { this.ldr ??= new THREE.WebGLRenderTarget(rt.width, rt.height, { depthBuffer: false }); this.pass(f, this.ldr); this.fx.uniforms.tDiffuse.value = this.ldr.texture; this.fx.uniforms.resolution.value.set(1 / rt.width, 1 / rt.height); this.pass(this.fx, null); } else this.pass(f, null);
    env.uNight.value = dusk; r.autoClear = clear; r.setRenderTarget(null);
  }
  /** Bytes held by the frame targets, samples included. */
  get memory() { const px = (t: THREE.WebGLRenderTarget | null, b: number) => t ? t.width * t.height * b : 0, s = this.rt?.samples ?? 0; return px(this.rt, 8 + (s ? s * 12 : 4) + (this.ao ? 4 : 0)) + px(this.ao, 2) + px(this.ldr, 4) + [...this.chain, ...this.up].reduce((a, t) => a + px(t, 8), 0); }
  private free() { this.rt?.depthTexture?.dispose(); for (const t of [this.rt, this.small, this.behind, this.ao, this.ldr, ...this.chain, ...this.up]) t?.dispose(); this.rt = this.small = this.behind = this.ao = this.ldr = null; this.chain = []; this.up = []; }
  dispose() { this.free(); for (const m of [this.final, this.down, this.upm, this.gtao, this.fx]) m?.dispose(); this.quad.dispose(); }
}
