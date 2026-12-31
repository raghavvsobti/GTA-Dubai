import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { SMAABlendShader, SMAAEdgesShader, SMAAWeightsShader } from 'three/addons/shaders/SMAAShader.js';
import { env } from './materials';
import { GRADE, Grade } from './grade';
import { BOUNCE, CALM, MIRROR, SHAFTS } from './wetAir';

export type PostTier = 'low' | 'medium' | 'high' | 'ultra';
type TierLike = PostTier | { name: PostTier };
/** samples: MSAA of the scene. edge: the filter for thin lines and stairs on the finished picture. ao: 0 none, 1 light (4 directions, 3 steps), 2 full. */
const SPEC: Record<PostTier, { samples: number; bloom: boolean; ao: 0 | 1 | 2; edge: 'none' | 'fxaa' | 'smaa' }> = {
  low: { samples: 0, bloom: false, ao: 0, edge: 'none' }, medium: { samples: 2, bloom: false, ao: 1, edge: 'fxaa' }, high: { samples: 4, bloom: true, ao: 2, edge: 'smaa' }, ultra: { samples: 4, bloom: true, ao: 2, edge: 'smaa' },
};
/** Above this many drawn pixels the high tier takes two samples: at that density the edge filter does the rest, and four samples of a 4K frame need 460 MB. */
const MANY = 6e6;
const VS = 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}';
const TONE: Partial<Record<THREE.ToneMapping, string>> = { [THREE.ACESFilmicToneMapping]: 'ACESFilmicToneMapping', [THREE.AgXToneMapping]: 'AgXToneMapping', [THREE.NeutralToneMapping]: 'NeutralToneMapping', [THREE.ReinhardToneMapping]: 'ReinhardToneMapping', [THREE.CineonToneMapping]: 'CineonToneMapping', [THREE.LinearToneMapping]: 'LinearToneMapping' };
const mat = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, defines: Record<string, unknown> = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending });

const FINAL = /* glsl */`
#include <common>
#include <tonemapping_pars_fragment>
uniform sampler2D tC,tB,tA,tR,tL;uniform vec3 uLight;uniform vec2 uHalf;uniform float uBloom,uSeed,uNight,uAo;uniform vec4 uLook;uniform float uRich,uEnd;uniform vec2 uPx,uFull;varying vec2 vU;
${GRADE}
#ifdef LIT
uniform sampler2D tI;uniform vec2 uQ;uniform vec4 uSoak;
#endif
void main(){
 vec4 c4=texture2D(tC,vU);vec3 c=c4.rgb;
#ifdef SHARP
 {vec3 n=texture2D(tC,vU+vec2(0.,uFull.y)).rgb,s=texture2D(tC,vU-vec2(0.,uFull.y)).rgb,e=texture2D(tC,vU+vec2(uFull.x,0.)).rgb,w=texture2D(tC,vU-vec2(uFull.x,0.)).rgb,lo=min(c,min(min(n,s),min(e,w))),hi=max(c,max(max(n,s),max(e,w)));c=clamp(c+(c*4.-n-s-e-w)*.09,lo,hi);}
#endif
#ifdef AO
 /* Occlusion darkens the ambient part most: bright sunlit pixels keep their light. */
 {vec2 m=texture2D(tA,vU).rg;float a=m.r,w=1.;for(int i=0;i<8;i++){vec2 o=vec2(float(i%3)-1.,float(i/3)-1.);if(i>3)o=vec2(float((i+1)%3)-1.,float((i+1)/3)-1.);vec2 q=texture2D(tA,vU+o*uPx*1.6).rg;float k=exp(-abs(q.g-m.g)*90.);a+=q.r*k;w+=k;}a=pow(a/w,uAo);float l=dot(c,vec3(.3,.59,.11));c*=mix(1.,a,mix(.95,.55,smoothstep(.25,1.1,l)));}
#endif
#ifdef LIT
 /* What the neighbours throw on this place, taken in by its own colour. In the shade the colour is what we see over the light of the sky there; uSoak.a is the most a surface takes in. */
 {float z=texture2D(tA,vU).g;vec4 s=vec4(0.);for(int i=0;i<9;i++){vec4 q=texture2D(tI,vU+vec2(float(i%3)-1.,float(i/3)-1.)*uQ*1.3);s+=vec4(q.rgb,1.)*exp(-abs(q.a-z)*90.);}c+=min(c/max(uSoak.rgb,vec3(1e-3)),vec3(uSoak.a))*s.rgb/max(s.a,1e-4);}
#endif
#ifdef WET
 if(c4.a>1.02){vec4 r=texture2D(tR,vU)*.4+(texture2D(tR,vU+uHalf*vec2(.9,.6))+texture2D(tR,vU+uHalf*vec2(-.9,-.6))+texture2D(tR,vU+uHalf*vec2(-.6,.9))+texture2D(tR,vU+uHalf*vec2(.6,-.9)))*.15;float m=min(1.,c4.a-1.);c=c*(1.-min(1.,r.a)*m)+r.rgb*m;}
#endif
#ifdef AIR
 {float l=0.;for(int i=0;i<9;i++)l+=texture2D(tL,vU+vec2(float(i%3)-1.,float(i/3)-1.)*uHalf*1.4).r;c+=uLight*l/9.;}
#endif
#ifdef BLOOM
 c+=texture2D(tB,vU).rgb*uBloom;
#endif
 /* Contrast around middle grey in scene light, before the film curve: sun and shade move apart, hues stay. */
 vec3 p=max(c,vec3(0.)); /* the light of the scene, for the last line of the grade */
 c=max(pow(p/.18,vec3(uLook.x))*.18,c*.8); /* the deepest shade loses a fifth at most, leaves keep their inside */
 c=TONE(c);
 /* Grade: deeper shadows, richer colour, warm lights against cool shade. */
 {c=max(c-uLook.y,0.)/(1.-uLook.y);float l=dot(c,vec3(.2126,.7152,.0722));c=max(mix(vec3(l),c,uLook.z),0.);c=mix(c,c*c*(3.-2.*c),uLook.w*(1.+uNight*.3));c*=mix(vec3(.998,1.,1.004),vec3(1.018,1.003,.975),smoothstep(.05,.6,l));}
 /* A dark colour with a strong hue keeps it. The film curve has a deep toe and the grade cuts weak channels to nothing, so dark blue car paint in the sun came out black.
    By day no channel of such a colour falls below a line of its own, at a bit under half of the straight line through middle grey: more makes blue and red paint chalky. Green bears up to twice as much. Grey shade, white walls and bright colours are not touched. */
 {float v=max(p.r,max(p.g,p.b)),s=(v-min(p.r,min(p.g,p.b)))/max(v,1e-5);c=max(c,p*(uRich*(1.+clamp((p.g-max(p.r,p.b))/max(v,1e-5),0.,1.))*smoothstep(.3,.8,s)*(1.-smoothstep(.1,.5,v*uRich/.27))));}
 /* the end of a life: every colour goes but the warm one, see game/khalas */ if(uEnd>0.){float l=dot(c,vec3(.2126,.7152,.0722)),m=max(c.r,1e-4),w=smoothstep(.12,.45,(c.r-c.b)/m)*smoothstep(.02,.2,(c.r-c.g)/m);c=mix(c,mix(vec3(l)*vec3(.94,1.,1.03)*.82,c*1.12,w),uEnd);}
 vec2 q=vU-.5; c*=1.-dot(q,q)*.16; c=mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(.41666))-.055,step(vec3(.0031308),c)); c=film(c);
 float n=fract(52.9829189*fract(dot(gl_FragCoord.xy+uSeed,vec2(.06711056,.00583715))))-.5; gl_FragColor=vec4(c+n/255.,1.); // The dither hides banding in the sky.
}`;
/** Stretches a smaller picture to the screen: Catmull-Rom from five taps, then a sharpening that never leaves the range of the neighbours. tC holds display values. */
const STRETCH = /* glsl */`uniform sampler2D tC;uniform vec2 uSrc;uniform float uSharp,uSeed;varying vec2 vU;
vec3 cr(vec2 uv){vec2 p=uv/uSrc-.5,f=fract(p),t=(floor(p)+.5)*uSrc,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w12=w1+w2,a=t-uSrc,b=t+w2/w12*uSrc,c=t+2.*uSrc;
 vec4 s=vec4(texture2D(tC,vec2(b.x,a.y)).rgb,1.)*(w12.x*w0.y)+vec4(texture2D(tC,vec2(a.x,b.y)).rgb,1.)*(w0.x*w12.y)+vec4(texture2D(tC,b).rgb,1.)*(w12.x*w12.y)+vec4(texture2D(tC,vec2(c.x,b.y)).rgb,1.)*(w3.x*w12.y)+vec4(texture2D(tC,vec2(b.x,c.y)).rgb,1.)*(w12.x*w3.y);return s.rgb/s.a;}
void main(){vec3 c=cr(vU),n=texture2D(tC,vU+vec2(0.,uSrc.y)).rgb,s=texture2D(tC,vU-vec2(0.,uSrc.y)).rgb,e=texture2D(tC,vU+vec2(uSrc.x,0.)).rgb,w=texture2D(tC,vU-vec2(uSrc.x,0.)).rgb,lo=min(min(n,s),min(e,w)),hi=max(max(n,s),max(e,w));
 c=clamp(c+(c*4.-n-s-e-w)*uSharp,min(lo,c)-.02,max(hi,c)+.02);
 float d=fract(52.9829189*fract(dot(gl_FragCoord.xy+uSeed,vec2(.06711056,.00583715))))-.5;gl_FragColor=vec4(c+d/255.,1.);}`;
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
 for(int i=0;i<DIRS;i++){float a=(float(i)+j)*6.2831853/float(DIRS);vec2 dir=vec2(cos(a)*uPx.x/uPx.y,sin(a))*R;float h=0.;
  for(int k=1;k<=STEPS;k++){float f=(float(k)-.5*fract(j*7.+float(i)*.618))/float(STEPS);vec3 s=P(vU+dir*f*f)-p;float e=length(s);h=max(h,(dot(s,n)/max(e,1e-4)-.08)*(1.-smoothstep(uR*.6,uR,e)));}
  occ+=h*h*.5+h*.5;}
 gl_FragColor=vec4(clamp(1.-occ/float(DIRS)*1.25,0.,1.),-p.z/160.,0.,1.);}`;

/** The two lookup pictures of SMAA come with three.js as PNG data. */
function smaaMaps() {
  const of = (src: string, nearest: boolean) => { const im = new Image(), t = new THREE.Texture(im); im.onload = () => { t.needsUpdate = true; }; im.src = src; t.generateMipmaps = false; t.flipY = false; t.minFilter = nearest ? THREE.NearestFilter : THREE.LinearFilter; t.magFilter = nearest ? THREE.NearestFilter : THREE.LinearFilter; return t; };
  const p = SMAAPass.prototype as unknown as { _getAreaTexture(): string; _getSearchTexture(): string }; return { area: of(p._getAreaTexture(), false), search: of(p._getSearchTexture(), true) };
}

/** Owns the frame after the scene: MSAA in linear light, occlusion, bloom, then tone mapping and sRGB once, an edge filter on the finished picture,
 *  and a sharp stretch when the scene has fewer pixels than the canvas. The low tier draws straight to the canvas. */
export class Post {
  /** 0 to 1: colour leaves the picture, only a warm tone stays */ drain = 0;
  /** Extra edge filter on tiers that have none of their own. On the low tier it costs two full-screen passes. */
  fxaa = false;
  private tier: PostTier; private w = 8; private h = 8; private ow = 8; private oh = 8; private rt: THREE.WebGLRenderTarget | null = null; private ao: THREE.WebGLRenderTarget | null = null; private chain: THREE.WebGLRenderTarget[] = []; private up: THREE.WebGLRenderTarget[] = []; private ldr: THREE.WebGLRenderTarget | null = null; private ldr2: THREE.WebGLRenderTarget | null = null; private edges: THREE.WebGLRenderTarget | null = null; private weights: THREE.WebGLRenderTarget | null = null;
  private quad = new FullScreenQuad(); private half: boolean; private frame = 0; private tone: THREE.ToneMapping | null = null;
  /** the last pass that is shown now */ private final: THREE.ShaderMaterial | null = null; private finals = new Map<string, THREE.ShaderMaterial>(); private uni: Record<string, THREE.IUniform> = {}; private linking = new Set<THREE.ShaderMaterial>(); private linked = new Set<THREE.ShaderMaterial>(); private sheet = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, 3, 0, -1, -1, 0, 3, -1, 0], 3)).setAttribute('uv', new THREE.Float32BufferAttribute([0, 2, 0, 0, 2, 0], 2)) /* what it has is part of the name of a program */);
  private drop() { for (const m of this.finals.values()) { m.dispose(); this.linking.delete(m); this.linked.delete(m); } this.finals.clear(); this.final = null; }
  /** Begins to link a pass for this target, or looks whether it is there. The card links beside the pictures. */
  private link(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null): boolean {
    if (this.linked.has(m)) return true; const r = this.renderer; if (!this.linking.has(m)) { this.linking.add(m); this.sheet.material = m; r.setRenderTarget(to); r.compile(this.sheet, this.camera); }
    const p = (r.properties.get(m) as { currentProgram?: { isReady(): boolean } }).currentProgram; if (p && !p.isReady()) return false; this.linked.add(m); return true;
  }
  /** The last pass with these parts. Rain, dusk and low sun each need another program, and to link it when it is needed stops the game. So all of them are linked early, one a picture, and until one is there the pass from before stays. */
  private kind(base: string, parts: string, to: THREE.WebGLRenderTarget | null): THREE.ShaderMaterial {
    const at = (to ? '|' : 'canvas|') + base /* the program of the canvas is another one */, get = (k: string) => { let m = this.finals.get(at + k); if (!m) this.finals.set(at + k, m = mat(FINAL, this.uni, { TONE: TONE[this.tone!] ?? 'saturate', ...Object.fromEntries((base + k).split(' ').filter(Boolean).map(d => [d, ''])) })); return m; }, want = get(parts), same = this.final && [...this.finals].some(([k, m]) => m === this.final && k.startsWith(at) && (base || !/SHARP|AO/.test(k)));
    if (this.photo || !same || this.link(want, to)) this.final = want;
    if (!this.photo) { const all: [THREE.ShaderMaterial, THREE.WebGLRenderTarget | null][] = []; if (this.chain.length > 1) all.push([this.down, this.chain[0]], [this.upm, this.up[0]]); for (const b of this.chain.length > 1 ? ['', 'BLOOM '] : ['']) for (const w of this.mir ? ['', 'WET '] : ['']) for (const a of this.lit ? ['', 'AIR '] : ['']) all.push([get(b + w + a), to]); const next = all.find(q => !this.linking.has(q[0])); if (next) this.link(...next); }
    return this.final!;
  }
  private down = mat(DOWN, { tC: { value: null }, uPx: { value: new THREE.Vector2() }, uCut: { value: 0 } });
  private upm = mat(UP, { tC: { value: null }, tB: { value: null }, uPx: { value: new THREE.Vector2() } });
  private gtao = mat(GTAO, { tD: { value: null }, uInv: { value: new THREE.Matrix4() }, uProj: { value: new THREE.Matrix4() }, uPx: { value: new THREE.Vector2() }, uRev: { value: 0 }, uR: { value: 2.4 } }, { DIRS: 6, STEPS: 4 });
  private fx = mat(FXAAShader.fragmentShader, { tDiffuse: { value: null }, resolution: { value: new THREE.Vector2() } });
  private stretch = mat(STRETCH, { tC: { value: null }, uSrc: { value: new THREE.Vector2() }, uSharp: { value: .1 }, uSeed: { value: 0 } });
  private smaa: { maps: { area: THREE.Texture; search: THREE.Texture }; e: THREE.ShaderMaterial; w: THREE.ShaderMaterial; b: THREE.ShaderMaterial } | null = null; private noSmaa = false;

  /** How dark corners and contact get: the occlusion is raised to this power. cut: what is brighter than this glows at night, in scene light. glow: how much of it comes back. */
  shade = 2.2; cut = .32; glow = .16; /** How strong light from surface to surface is, 0 none. */ bounce = 1; /** Light of the open sky in the shade, set by the scene. */ soak = new THREE.Vector4(.3, .3, .3, .7); /** The film look. */ readonly grade = new Grade(); private near: THREE.WebGLRenderTarget | null = null; private quart: THREE.WebGLRenderTarget | null = null; private bnc: THREE.ShaderMaterial | null = null; private calm = mat(CALM, { tC: { value: null }, uPx: { value: new THREE.Vector2() } });
  /** The look of the finished picture. punch: contrast around middle grey in scene light, by day. black: what is taken off the darkest values, by day. colour: saturation. curve: share of an S curve on the display values, by day (the night keeps .19). reach: metres over which corners darken. */
  look = { punch: 1.07, black: .003, colour: 1.17, curve: .22, reach: 3.5, rich: .27 };
  /** The sun with its shadows, for beams in the air. null: none. */
  sun: { lights: THREE.DirectionalLight[]; shaded: boolean } | null = null; /** How strong the beams are. */ beams = .6; /** How strong lamps, signs and tail lights lie on the road at night. */ streaks = 30; /** The eye: 1 in the open, more under a roof. */ eye = 1; private mir: THREE.WebGLRenderTarget | null = null; private lit: THREE.WebGLRenderTarget | null = null; private wet: THREE.ShaderMaterial | null = null; private air: THREE.ShaderMaterial | null = null; private clock = 0; private fresh = false;
  private get beamed() { return this.spec.ao > 0 && !!this.sun; }
  /** Parts of the tier set by hand: for a screen that shows one figure, and to measure what each part costs. {} gives the tier back. */
  private tune: Partial<(typeof SPEC)[PostTier]> = {}; private get spec() { return { ...SPEC[this.tier], ...this.tune }; } setTune(t: Partial<(typeof SPEC)[PostTier]>) { this.tune = t; this.free(); }
  /** A small copy of the frame before, for drops on glass. Only while someone needs it. */
  keep = false; private small: THREE.WebGLRenderTarget | null = null; get before() { return this.small?.texture ?? null; }
  /** Inside a room: how much lamps glow, 0..1. null = in the city, where the night decides. */
  mood: number | null = null;
  /** Drawn first, behind the scene: the living city around a boat or a terrace. */
  back: { scene: THREE.Scene; camera: THREE.PerspectiveCamera } | null = null; private behind: THREE.WebGLRenderTarget | null = null;
  constructor(private renderer: THREE.WebGLRenderer, public scene: THREE.Scene, private camera: THREE.PerspectiveCamera, tier: TierLike) {
    this.tier = typeof tier === 'string' ? tier : tier.name; this.half = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
    this.fx.vertexShader = FXAAShader.vertexShader.replace(/projectionMatrix \* modelViewMatrix \* vec4\( position, 1.0 \)/, 'vec4( position.xy, 0.0, 1.0 )');
    const c = renderer.domElement; this.resize(c.width, c.height);
  }
  /** False on the low tier and where the device cannot draw into half floats: the scene then goes straight to the canvas, and the canvas itself carries the drawn size. */
  get active() { return this.half && (this.spec.samples > 0 || this.fxaa); }
  setTier(t: TierLike) { const n = typeof t === 'string' ? t : t.name; if (n === this.tier) return; this.tier = n; this.free(); }
  /** w, h: pixels the scene is drawn with. ow, oh: pixels of the canvas. Both in real pixels. */
  resize(w: number, h: number, ow = w, oh = h) { w = Math.max(8, Math.round(w)); h = Math.max(8, Math.round(h)); ow = Math.max(w, Math.round(ow)); oh = Math.max(h, Math.round(oh)); if (w === this.w && h === this.h && ow === this.ow && oh === this.oh) return; this.w = w; this.h = h; this.ow = ow; this.oh = oh; this.free(); }
  /** What the frame is made of now, for the settings screen, the overlay and the tests. */
  get info() { const s = this.spec; return { w: this.w, h: this.h, ow: this.ow, oh: this.oh, active: this.active, samples: this.rt?.samples ?? 0, edge: this.edge(), ao: s.ao, bloom: s.bloom }; }
  private samples() { const s = this.spec.samples; return Math.min(this.photo ? this.photo.samples : this.tier === 'high' && this.w * this.h > MANY ? 2 : s, this.renderer.capabilities.maxSamples); }
  private edge(): 'none' | 'fxaa' | 'smaa' { const e = this.spec.edge; return e === 'smaa' && this.noSmaa ? 'fxaa' : e === 'none' && this.fxaa ? 'fxaa' : e; }

  private build() {
    const W = this.w, H = this.h, s = this.spec, o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false };
    const depthTexture = s.ao ? new THREE.DepthTexture(W, H, THREE.FloatType) : undefined; if (depthTexture) depthTexture.minFilter = depthTexture.magFilter = THREE.NearestFilter;
    this.rt = new THREE.WebGLRenderTarget(W, H, { ...o, samples: this.samples(), depthBuffer: true, ...(depthTexture ? { depthTexture } : {}), resolveDepthBuffer: !!s.ao }); this.rt.texture.name = 'scene';
    if (s.ao) { this.ao = new THREE.WebGLRenderTarget(W >> 1, H >> 1, { type: THREE.UnsignedByteType, format: THREE.RGFormat, depthBuffer: false }); const d = this.gtao.defines, n = s.ao > 1 ? [6, 4] : [4, 3]; if (d.DIRS !== n[0]) { d.DIRS = n[0]; d.STEPS = n[1]; this.gtao.needsUpdate = true; } }
    if (s.ao) { const n = { ...o, depthBuffer: false }, D = { tD: { value: null }, uInv: { value: new THREE.Matrix4() }, uRev: { value: 0 }, uCam: { value: new THREE.Matrix4() } }; this.fresh = true; /* both draw once at the start, so no rain and no sunset waits for a shader */
      this.mir = new THREE.WebGLRenderTarget(W >> 1, H >> 1, n); const st = s.ao > 1 ? 30 : 18; const sk = s.bloom ? { STREAK: this.tier === 'ultra' ? 30 : 24 } : {}; if (!this.wet || this.wet.defines.STEPS !== st || this.wet.defines.STREAK !== (sk as { STREAK?: number }).STREAK) { this.wet?.dispose(); this.wet = mat(MIRROR, { ...THREE.UniformsUtils.clone(D), tC: { value: null }, uProj: { value: new THREE.Matrix4() }, uUp: { value: new THREE.Vector3() }, uTime: { value: 0 }, uRain: env.uRain, ...(s.bloom ? { tB: { value: null }, uStreak: { value: 0 } } : {}) }, { STEPS: st, ...sk }); }
      if (this.beamed) { this.lit = new THREE.WebGLRenderTarget(W >> 1, H >> 1, { ...n, format: THREE.RedFormat }); this.air ??= mat(SHAFTS, { ...THREE.UniformsUtils.clone(D), tS: { value: null }, uSm: { value: new THREE.Matrix4() }, uSun: env.uSunDir, uEye: { value: new THREE.Vector3() }, uSeed: { value: 0 } }, { STEPS: this.tier === 'ultra' ? 20 : 14 }); const n_ = this.tier === 'ultra' ? 20 : s.ao > 1 ? 14 : 8; if (this.air.defines.STEPS !== n_) { this.air.defines.STEPS = n_; this.air.needsUpdate = true; } }
      if (s.ao > 1) { this.near = new THREE.WebGLRenderTarget(W >> 2, H >> 2, n); this.quart = new THREE.WebGLRenderTarget(W >> 2, H >> 2, n); const taps = this.tier === 'ultra' ? 32 : 20; this.bnc ??= mat(BOUNCE, { ...THREE.UniformsUtils.clone(D), tC: { value: null }, uProj: { value: new THREE.Matrix4() }, uPx: { value: new THREE.Vector2() }, uR: { value: 7 } }, { TAPS: taps }); if (this.bnc.defines.TAPS !== taps) { this.bnc.defines.TAPS = taps; this.bnc.needsUpdate = true; } } }
    if (s.bloom) for (let i = 0, a = W >> 1, b = H >> 1; i < 6 && Math.min(a, b) >= 8; i++, a >>= 1, b >>= 1) { this.chain.push(new THREE.WebGLRenderTarget(a, b, { ...o, depthBuffer: false })); if (i) this.up.push(new THREE.WebGLRenderTarget(a * 2, b * 2, { ...o, depthBuffer: false })); }
  }
  private pass(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) { this.quad.material = m; this.renderer.setRenderTarget(to); this.quad.render(this.renderer); }
  private plain(w: number, h: number) { return new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); }
  private morph() {
    if (this.smaa || this.noSmaa) return this.smaa;
    try { const maps = smaaMaps(), of = (s: { vertexShader: string; fragmentShader: string; defines?: Record<string, unknown>; uniforms: Record<string, THREE.IUniform> }) => new THREE.ShaderMaterial({ vertexShader: s.vertexShader, fragmentShader: s.fragmentShader, defines: { ...s.defines }, uniforms: THREE.UniformsUtils.clone(s.uniforms), depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending });
      const e = of(SMAAEdgesShader), w = of(SMAAWeightsShader), b = of(SMAABlendShader); e.defines.SMAA_THRESHOLD = '0.075'; w.defines.SMAA_MAX_SEARCH_STEPS = '12'; w.uniforms.tArea.value = maps.area; w.uniforms.tSearch.value = maps.search; this.smaa = { maps, e, w, b };
    } catch (e) { console.warn('smaa', e); this.noSmaa = true; }
    return this.smaa;
  }

  /** out = where the finished picture goes: the canvas, or a target of ow by oh pixels for a photo. */
  render(_dt: number, out: THREE.WebGLRenderTarget | null = this.photo?.out ?? null) {
    const r = this.renderer; if (!r.info.autoReset) r.info.reset(); if (!this.active) { r.setRenderTarget(out); if (this.back) { const clear = r.autoClear; r.render(this.back.scene, this.back.camera); r.autoClear = false; r.clearDepth(); r.render(this.scene, this.camera); r.autoClear = clear; } else r.render(this.scene, this.camera); r.setRenderTarget(null); return; }
    if (!this.rt) this.build(); const rt = this.rt!, s = this.spec;
    // The samples of a target are gone after a pass, so the city gets its own target and becomes the background.
    if (this.back) { this.behind ??= new THREE.WebGLRenderTarget(rt.width, rt.height, { type: THREE.HalfFloatType, generateMipmaps: false, samples: rt.samples }); r.setRenderTarget(this.behind); r.render(this.back.scene, this.back.camera); this.scene.background = this.behind.texture; } else if (this.behind) { this.behind.dispose(); this.behind = null; }
    const dusk = env.uNight.value; if (this.mood !== null) env.uNight.value = this.mood; const clear = r.autoClear; r.autoClear = true; r.setRenderTarget(rt); r.render(this.scene, this.camera); r.autoClear = false;
    if (this.ao) { const u = this.gtao.uniforms; u.tD.value = rt.depthTexture; u.uInv.value.copy(this.camera.projectionMatrixInverse); u.uProj.value.copy(this.camera.projectionMatrix); u.uPx.value.set(1 / this.ao.width, 1 / this.ao.height); u.uRev.value = (this.camera as any).reversedDepth ? 1 : 0; u.uR.value = this.mood === null ? this.look.reach : .4; this.pass(this.gtao, this.ao); }
    // Bloom fades in with the lamps, so a day frame pays nothing for it.
    const glow = s.bloom && this.chain.length > 1 ? THREE.MathUtils.smoothstep(env.uNight.value, .05, .6) : 0;
    if (glow > 0) {
      let src: THREE.Texture = rt.texture; const d = this.down.uniforms, n = this.chain.length;
      this.chain.forEach((c, i) => { d.tC.value = src; d.uPx.value.set(1 / (c.width * 2), 1 / (c.height * 2)); d.uCut.value = i ? 0 : this.cut; this.pass(this.down, c); src = c.texture; });
      const u = this.upm.uniforms; for (let i = n - 2; i >= 0; i--) { u.tC.value = src; u.tB.value = this.chain[i].texture; u.uPx.value.set(.5 / this.chain[i + 1].width, .5 / this.chain[i + 1].height); this.pass(this.upm, this.up[i]); src = this.up[i].texture; }
    }
    const city = this.mood === null && !this.back, view = (m: THREE.ShaderMaterial) => { const u = m.uniforms; u.tD.value = rt.depthTexture; u.uInv.value.copy(this.camera.projectionMatrixInverse); u.uCam.value.copy(this.camera.matrixWorld); u.uRev.value = (this.camera as any).reversedDepth ? 1 : 0; return u; }; this.clock = (this.clock + _dt) % 600;
    const dark = s.bloom ? THREE.MathUtils.smoothstep(env.uNight.value, .3, .8) : 0, wet = city && !!this.mir && (env.uWet.value > .1 || dark > 0); if (this.mir && this.wet && (wet || this.fresh)) { const u = view(this.wet); u.tC.value = rt.texture; u.uProj.value.copy(this.camera.projectionMatrix); u.uUp.value.set(0, 1, 0).transformDirection(this.camera.matrixWorldInverse); u.uTime.value = this.clock; if (u.tB) { u.tB.value = this.chain[2]?.texture ?? null; u.uStreak.value = this.chain[2] ? dark * this.streaks * (1 - .7 * env.uWet.value) : 0; } this.pass(this.wet, this.mir); }
    if (this.quart && this.bnc && this.near && city) { const d = this.down.uniforms; d.tC.value = rt.texture; d.uPx.value.set(1.4 / rt.width, 1.4 / rt.height); d.uCut.value = 0; this.pass(this.down, this.near); const u = view(this.bnc); u.tC.value = this.near.texture; u.uProj.value.copy(this.camera.projectionMatrix); u.uPx.value.set(1 / this.quart.width, 1 / this.quart.height); u.uR.value = 7 + 9 * env.uNight.value; this.pass(this.bnc, this.quart); this.calm.uniforms.tC.value = this.quart.texture; this.calm.uniforms.uPx.value.set(1 / this.quart.width, 1 / this.quart.height); this.pass(this.calm, this.near); }
    const l0 = this.sun?.lights[0], ring = this.sun?.lights[2].shadow, fog = (this.scene.fog as THREE.FogExp2 | null)?.density ?? 0, light = city && l0 && this.sun!.shaded && ring?.map?.depthTexture ? l0.intensity * fog * 1.2 * this.beams * (1 + 3.6 * (1 - THREE.MathUtils.smoothstep(env.uSunDir.value.y, .12, .5))) * THREE.MathUtils.smoothstep(l0.intensity, .15, .6) : 0;
    if (this.lit && this.air && ring?.map?.depthTexture && (light > 0 || this.fresh)) { const u = view(this.air); u.tS.value = ring.map.depthTexture; u.uSm.value.copy(ring.matrix); u.uEye.value.setFromMatrixPosition(this.camera.matrixWorld); u.uSeed.value = 0; this.pass(this.air, this.lit); } this.fresh = false;
    if (this.keep) { this.small ??= new THREE.WebGLRenderTarget(rt.width >> 2, rt.height >> 2, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false }); const d = this.down.uniforms; d.tC.value = rt.texture; d.uPx.value.set(1.4 / rt.width, 1.4 / rt.height); d.uCut.value = 0; this.pass(this.down, this.small); } else if (this.small) { this.small.dispose(); this.small = null; }
    if (!this.final || this.tone !== r.toneMapping) { this.drop(); this.tone = r.toneMapping; this.uni = { tC: { value: null }, tB: { value: null }, tA: { value: null }, tR: { value: null }, tL: { value: null }, tI: { value: null }, tG: { value: this.grade.table }, uQ: { value: new THREE.Vector2() }, uSoak: { value: new THREE.Vector4() }, uLight: { value: new THREE.Color() }, uHalf: { value: new THREE.Vector2() }, uBloom: { value: 0 }, uSeed: { value: 0 }, uPx: { value: new THREE.Vector2() }, uFull: { value: new THREE.Vector2() }, uNight: env.uNight, uAo: { value: 1 }, uLook: { value: new THREE.Vector4() }, uRich: { value: 0 }, uEnd: { value: 0 }, toneMappingExposure: { value: 1 } }; }
    const u = this.uni, base = `${s.ao > 1 ? 'SHARP LIT ' : ''}${this.ao ? 'AO ' : ''}`, edge = this.edge(), grow = this.ow !== rt.width || this.oh !== rt.height, to = edge === 'none' && !grow ? out : this.ldr ??= this.plain(rt.width, rt.height), f = this.kind(base, `${glow > 0 ? 'BLOOM ' : ''}${wet ? 'WET ' : ''}${light > 0 && this.lit ? 'AIR ' : ''}`, to);
    u.tI.value = this.near?.texture ?? null; if (this.quart) u.uQ.value.set(1 / this.quart.width, 1 / this.quart.height); (u.uSoak.value as THREE.Vector4).copy(this.soak).w *= this.bounce * (1 + 1.6 * env.uNight.value) * (city ? 1 : 0); u.tR.value = this.mir?.texture ?? null; u.tL.value = this.lit?.texture ?? null; if (this.mir) u.uHalf.value.set(1 / this.mir.width, 1 / this.mir.height); if (light > 0) u.uLight.value.copy(l0!.color).multiplyScalar(light);
    u.tC.value = rt.texture; u.tB.value = this.up[0]?.texture ?? null; u.tA.value = this.ao?.texture ?? null; if (this.ao) u.uPx.value.set(1 / this.ao.width, 1 / this.ao.height); u.uFull.value.set(1 / rt.width, 1 / rt.height); u.uBloom.value = glow * this.glow; u.uAo.value = this.shade; { const k = this.look, d = Math.max(0, 1 - env.uNight.value * 3.3) /* full from 5 degrees of sun up, nothing from 1 degree down: dusk and night keep their picture */; (u.uLook.value as THREE.Vector4).set(1 + (k.punch - 1) * d, k.black * d, k.colour, .19 + (k.curve - .19) * d); u.uEnd.value = this.drain; u.uRich.value = k.rich * d * r.toneMappingExposure / .6; } u.uSeed.value = this.frame = (this.frame + 5.588238) % 64; u.toneMappingExposure.value = r.toneMappingExposure * this.eye;
    // The finished picture: an edge filter at the drawn size, then the stretch to the canvas. A frame that needs neither goes straight out.
    const px = this.fx.uniforms.resolution.value as THREE.Vector2; px.set(1 / rt.width, 1 / rt.height);
    if (edge === 'none' && !grow) this.pass(f, out);
    else {
      this.pass(f, to); let pic = this.ldr!; const next = grow ? this.ldr2 ??= this.plain(rt.width, rt.height) : out, m = edge === 'smaa' ? this.morph() : null;
      if (m && (m.maps.area.image as HTMLImageElement).naturalWidth > 0 && (m.maps.search.image as HTMLImageElement).naturalWidth > 0) {
        this.edges ??= this.plain(rt.width, rt.height); this.weights ??= this.plain(rt.width, rt.height); for (const q of [m.e, m.w, m.b]) (q.uniforms.resolution.value as THREE.Vector2).copy(px);
        m.e.uniforms.tDiffuse.value = pic.texture; r.setRenderTarget(this.edges); r.clear(); this.pass(m.e, this.edges); m.w.uniforms.tDiffuse.value = this.edges.texture; this.pass(m.w, this.weights); m.b.uniforms.tDiffuse.value = this.weights.texture; m.b.uniforms.tColor.value = pic.texture; this.pass(m.b, next); if (grow) pic = this.ldr2!;
      } else if (edge !== 'none') { this.fx.uniforms.tDiffuse.value = pic.texture; this.pass(this.fx, next); if (grow) pic = this.ldr2!; }
      if (grow) { const q = this.stretch.uniforms; q.tC.value = pic.texture; (q.uSrc.value as THREE.Vector2).copy(px); q.uSharp.value = .06 + .22 * (1 - rt.width / this.ow); q.uSeed.value = this.frame; this.pass(this.stretch, out); }
    }
    env.uNight.value = dusk; r.autoClear = clear; r.setRenderTarget(null);
  }
  private photo: { out: THREE.WebGLRenderTarget; samples: number } | null = null;
  /** A photo with the best this device can do, whatever the tier: w by h pixels, MSAA, occlusion, bloom and the edge filter. draw must lead to render() once.
   *  Returns display pixels, bottom row first, or null when the device has no room for it. The frame targets of the game are built again afterwards. */
  shot(w: number, h: number, samples: number, draw: () => void): Uint8Array | null {
    const r = this.renderer, gl = r.getContext(), max = Math.min(r.capabilities.maxTextureSize, gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) as number); if (!this.half || w > max || h > max || gl.isContextLost()) return null;
    const keep = { tier: this.tier, w: this.w, h: this.h, ow: this.ow, oh: this.oh }, out = this.plain(w, h); let px: Uint8Array | null = null; while (gl.getError() !== gl.NO_ERROR) { /* old errors are not ours */ }
    try { this.photo = { out, samples }; this.tier = 'ultra'; this.free(); this.w = this.ow = w; this.h = this.oh = h; draw(); if (gl.getError() === gl.NO_ERROR && !gl.isContextLost()) { px = new Uint8Array(w * h * 4); r.readRenderTargetPixels(out, 0, 0, w, h, px); if (gl.getError() !== gl.NO_ERROR) px = null; } }
    catch (e) { console.warn('photo', e); px = null; }
    finally { this.photo = null; this.tier = keep.tier; this.free(); this.w = keep.w; this.h = keep.h; this.ow = keep.ow; this.oh = keep.oh; out.dispose(); }
    return px;
  }
  /** Bytes held by the frame targets, samples included. */
  get memory() { const px = (t: THREE.WebGLRenderTarget | null, b: number) => t ? t.width * t.height * b : 0, s = this.rt?.samples ?? 0; return px(this.rt, 8 + (s ? s * 12 : 4) + (this.ao ? 4 : 0)) + px(this.ao, 2) + px(this.behind, 8 + s * 8) + px(this.mir, 8) + px(this.lit, 2) + px(this.small, 8) + [this.ldr, this.ldr2, this.edges, this.weights].reduce((a, t) => a + px(t, 4), 0) + [...this.chain, ...this.up].reduce((a, t) => a + px(t, 8), 0); }
  private free() { this.rt?.depthTexture?.dispose(); for (const t of [this.rt, this.mir, this.lit, this.small, this.behind, this.ao, this.ldr, this.ldr2, this.edges, this.weights, this.near, this.quart, ...this.chain, ...this.up]) t?.dispose(); this.near = this.quart = null; this.rt = this.mir = this.lit = this.small = this.behind = this.ao = this.ldr = this.ldr2 = this.edges = this.weights = null; this.chain = []; this.up = []; }
  dispose() { this.free(); this.drop(); this.grade.dispose(); for (const m of [this.wet, this.air, this.bnc, this.calm, this.down, this.upm, this.gtao, this.fx, this.stretch, this.smaa?.e, this.smaa?.w, this.smaa?.b]) m?.dispose(); this.smaa?.maps.area.dispose(); this.smaa?.maps.search.dispose(); this.quad.dispose(); }
}
