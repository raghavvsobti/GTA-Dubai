import * as THREE from 'three';
import { ATLAS_W, type Boards, type Name } from './boardPlan';
import { patched } from './materials';
import type { Tier } from './scene';
import { A_PICTURE, Strips } from './send';

/** Boards with the real names of shops and houses. One call for each tile. The names are written on a canvas of the browser with the fonts of the game, so Arabic is joined as it should be.
 *  A tile gets its atlas when the camera comes near and gives it back when it is far: beyond that a letter is smaller than a pixel. */
const NEAR = 520, GONE = 760, FONT = '"Readex Pro Variable", "Noto Sans Arabic", Arial, sans-serif', /** milliseconds of one picture for writing */ SLICE = 2;
type Ctx = CanvasRenderingContext2D;

/** Box without back and top edge light: x along the wall, y up, z out of the wall. */
let box: THREE.BufferGeometry | null = null;
function unit() {
  if (box) return box; const p: number[] = [], n: number[] = [], i: number[] = [], face = (N: number[], c: number[][]) => { const v = p.length / 3; for (const q of c) { p.push(...q); n.push(...N); } i.push(v, v + 1, v + 2, v, v + 2, v + 3); };
  face([0, 0, 1], [[-.5, 0, 1], [.5, 0, 1], [.5, 1, 1], [-.5, 1, 1]]); face([-1, 0, 0], [[-.5, 0, 0], [-.5, 0, 1], [-.5, 1, 1], [-.5, 1, 0]]); face([1, 0, 0], [[.5, 0, 1], [.5, 0, 0], [.5, 1, 0], [.5, 1, 1]]); face([0, 1, 0], [[-.5, 1, 1], [.5, 1, 1], [.5, 1, 0], [-.5, 1, 0]]); face([0, -1, 0], [[-.5, 0, 0], [.5, 0, 0], [.5, 0, 1], [-.5, 0, 1]]);
  box = new THREE.BufferGeometry(); box.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); box.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); box.setIndex(i); return box;
}
const VERT = 'attribute vec4 aAt,aCell,aField,aInk;attribute vec3 aDim;attribute vec2 aHalf;varying vec3 vL;flat varying vec3 vS;flat varying vec4 vCell,vField,vInk;flat varying vec2 vHalf;flat varying float vFront;\n';
const PLACE = /* glsl */`{ vec3 U=vec3(cos(aAt.w),0.,-sin(aAt.w)),O=vec3(sin(aAt.w),0.,cos(aAt.w)),P=vec3(position.x*aDim.x,position.y*aDim.y,position.z*aDim.z); transformed=aAt.xyz+U*P.x+vec3(0.,P.y,0.)+O*P.z;
 vec3 B=U*normal.x+vec3(0.,normal.y,0.)+O*normal.z; vL=vec3(P.x,P.y-aDim.y*.5,P.z);vS=aDim;vCell=aCell;vField=vec4(pow(aField.rgb,vec3(2.2)),floor(aField.a*255.+.5));vInk=vec4(pow(aInk.rgb,vec3(2.2)),aInk.a);vHalf=aHalf;vFront=normal.z;
 vW=(modelMatrix*vec4(transformed,1.)).xyz;vWN=B;transformedNormal=normalMatrix*B;vNormal=normalize(transformedNormal); }`;
/** The letters are kept sharp when they are drawn larger than in the atlas. */
const COLOR = /* glsl */`{ vec2 q=vL.xy,e=vS.xy*.5-abs(q); float px=max(length(vec2(dFdx(q.x),dFdy(q.x))),length(vec2(dFdx(q.y),dFdy(q.y)))),K=vField.w,ink=0.; vec3 c=vField.rgb; bool front=vFront>.5; float raised=step(.45,fract(vInk.a*37.));
 if((K<1.5||K>2.5)&&front){ vec2 m=vCell.zw/max(vHalf*2.,vec2(.001)),z=1./vec2(textureSize(uNames,0)),dx=vec2(dFdx(q.x),-dFdx(q.y))*m*z*.6,dy=vec2(dFdy(q.x),-dFdy(q.y))*m*z*.6,p=vCell.xy+vec2(q.x+vHalf.x,vHalf.y-q.y)*m; float in_=step(abs(q.x),vHalf.x)*step(abs(q.y),vHalf.y),f=length(fwidth(q))*m.y; if(in_>.5){
   if(uHas>.5){ ink=textureGrad(uNames,p*z,dx,dy).r; float w=clamp(f*.6,.14,.5); ink=mix(smoothstep(.5-w,.5+w,ink),ink,smoothstep(.8,1.3,f)); if(raised>.5&&px<.03){ float s=textureGrad(uNames,(p-vec2(1.2,2.2))*z,dx,dy).r; c*=1.-.45*s*(1.-ink); } }
   } }
 if(K>.5&&K<1.5){ if(!front||ink<.35) discard; /* the colour of the day, and lit from inside at night */ c=mix(vField.rgb,vInk.rgb,uNight); gRough=.45; gBoard=vInk.rgb*(uNight*1.1+.05); }
 else if(K>1.5&&K<2.5){ /* a paper with an offer: a round spot, bars for the words, no brand */ vec2 u=q/vS.xy; float ty=floor(fract(vInk.a*51.)*4.),r=length((u-vec2(0.,.12))*vec2(vS.x/vS.y,1.)); vec3 I=vInk.rgb;
  if(ty<.5){ c=mix(c,I,1.-smoothstep(.24,.24+px,r)); c=mix(c,vField.rgb,step(abs(u.x),.17)*step(abs(u.y-.12),.045)); }
  else if(ty<1.5){ c=mix(c,I,step(.20,u.y)); vec2 g=vec2(u.x*3.+.0,(u.y+.14)*5.),k=abs(fract(g+.5)-.5); vec2 id=floor(g+.5); if(u.y<.16&&u.y>-.42&&max(k.x,k.y)<.36) c=mix(vec3(.75,.25,.12),vec3(.25,.55,.18),fract(sin(dot(id,vec2(12.9,78.2))+vInk.a*40.)*437.)); c=mix(c,vField.rgb,step(abs(u.y-.33),.045)*step(abs(u.x),.34)); }
  else if(ty<2.5){ float b=u.x*.8+u.y; c=mix(c,I,step(abs(b-.12),.15)); c=mix(c,I,step(abs(u.y+.33),.03)*step(abs(u.x),.36)); }
  else { c=mix(c,I,step(abs(u.y-.33),.07)*step(abs(u.x),.38)); }
  if(ty<.5||ty>2.5) for(int i=0;i<4;i++){ float y=u.y+(ty<1.?.22:-.10)+float(i)*.09; if(y>.36) break; c=mix(c,I,step(abs(y),.02)*step(abs(u.x+.05*float(i)*step(1.,ty)),.38-.06*float(i))*step(-.47,u.y)); } if(!front) c=vec3(.6); gRough=.5; gBoard=c*mix(.05,.42,uNight); }
 else { float ex=K>3.5?(K<4.5&&q.x<0.||K>4.5&&K<5.5&&q.x>0.?e.x:9.):e.x,edge=1.-smoothstep(.022,.022+px,min(ex,e.y)),pale=step(.33,dot(vField.rgb,vec3(.3,.59,.11))); edge*=1.-smoothstep(.04,.14,px); c=mix(c,vInk.rgb,ink); c=mix(c,vec3(.42,.43,.43),front?edge:1.); gRough=mix(.42,.38,ink); gMetal=(front?edge:1.)*.4;
  /* lamps over the board, 1.35 m apart: bright below each, darker at the foot */ float lx=fract((vW.x+vW.z*.7)/1.35)-.5,fall=.42+.95*smoothstep(-vS.y*.5,vS.y*.5,q.y)*(.72+.55*exp(-lx*lx*14.)*smoothstep(.5,.0,px));
  gBoard=front?(1.-edge)*mix(c*.14,mix(vField.rgb*mix(raised>.5?.20:.36,.36,pale)*fall,vInk.rgb*mix(.92,.03,pale),ink),uNight):vec3(0.); }
 c*=.93+.09*wn(vec2(vW.x+vW.z,vW.y),1.7); if(vWN.y>.5) c=mix(c,vec3(.40,.35,.27),.5); diffuseColor.rgb=mix(c,vec3(.42,.33,.23),uDust*.22)*(1.-.12*uWet); }`;
const FRAG = 'varying vec3 vL;flat varying vec3 vS;flat varying vec4 vCell,vField,vInk;flat varying vec2 vHalf;flat varying float vFront;uniform sampler2D uNames;uniform float uHas;vec3 gBoard;float bx1(float v,float h){return 1.-smoothstep(h*.6,h,abs(v));}';
function boardMaterial(names: { value: THREE.Texture }, has: { value: number }) {
  const m = patched({ roughness: .42, metalness: 0 }, { vert: VERT, vertMain: PLACE, frag: FRAG, color: COLOR, emissive: 'totalEmissiveRadiance+=gBoard;' }, 'names'); m.userData.uniforms = { uNames: names, uHas: has }; return m;
}
const blank = () => { const t = new THREE.DataTexture(new Uint8Array(4), 1, 1); t.needsUpdate = true; return t; };

/** One line of text, shrunk until it fits. */
function line(c: Ctx, s: string, x: number, y: number, px: number, wide: number, align: CanvasTextAlign) { const w0 = 600, set = (p: number) => { c.font = `${w0} ${p}px ${FONT}`; }; set(px); const w = c.measureText(s).width; if (w > wide) set(px * wide / w); c.direction = /[\u0600-\u06ff]/.test(s) ? 'rtl' : 'ltr'; c.textAlign = align; c.fillText(s, x, y); return Math.min(w, wide); }
/** Two halves of a name that is too long for one line. */
export function halves(s: string): [string, string] { let best = -1; for (let i = 1; i < s.length - 1; i++) if (s[i] === ' ' && (best < 0 || Math.abs(i - s.length / 2) < Math.abs(best - s.length / 2))) best = i; return best < 0 ? [s, ''] : [s.slice(0, best), s.slice(best + 1)]; }
/** Writes one name into the corner of a canvas. */
export function write(c: Ctx, n: Name, h: number) {
  c.fillStyle = '#000'; c.fillRect(0, 0, n.w + 4, h); c.fillStyle = '#fff'; c.textBaseline = 'middle'; const w = n.w - 2, m = n.w / 2;
  if (n.way === 1) { const a = n.en.length * .6, b = n.ar.length * .52, k = w / (a + b + .56); line(c, n.en, 1, h * .53, h * .92, (a + .1) * k, 'left'); line(c, n.ar, w, h * .48, h * .86, (b + .1) * k, 'right'); }
  else if (n.way === 2) { line(c, n.ar, m, h * .25, h * .5, w, 'center'); line(c, n.en, m, h * .77, h * .46, w, 'center'); }
  else if (n.way === 3) { const [a, b] = halves(n.en || n.ar); line(c, a, m, h * .275, h * .52, w, 'center'); line(c, b, m, h * .77, h * .52, w, 'center'); }
  else line(c, n.en || n.ar, m, h * .53, h * .92, w, 'center');
}

interface Held { b: Boards; x: number; y: number; mesh: THREE.Mesh; mat: THREE.Material; names: { value: THREE.Texture }; has: { value: number }; tex: THREE.DataTexture | null; at: number; data: Uint8Array | null; /** on its way to the graphics card */ way: Strips | null }
export class BoardStore {
  private held = new Map<string, Held>(); private font = false; private cv: Ctx | null = null; private none = blank(); readonly stats = { boards: 0, names: 0, bytes: 0, write: 0, send: 0 };
  constructor(private r: THREE.WebGLRenderer, private tier: Tier) {
    const ok = () => { this.font = true; if (typeof document !== 'undefined') { /* the first name of a page takes long: the browser gets its fonts ready */ const c = this.pen(); for (const way of [1, 2]) write(c, { en: 'West Zone', ar: 'سوق', way, x: 0, y: 0, w: 300 }, 48); c.getImageData(0, 0, 8, 8); } }; if (typeof document !== 'undefined' && document.fonts) { void document.fonts.load(`600 40px "Readex Pro Variable"`, 'Aأ5').then(ok, ok); setTimeout(ok, 4000); } else ok();
  }
  private mesh(b: Boards, mat: THREE.Material) {
    const u = unit(), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', u.attributes.position); g.setAttribute('normal', u.attributes.normal); g.setIndex(u.index); g.instanceCount = b.n; const I = (k: string, a: THREE.TypedArray, n: number, norm = false) => g.setAttribute(k, new THREE.InstancedBufferAttribute(a, n, norm));
    I('aAt', b.at, 4); I('aDim', b.dim, 3); I('aCell', b.cell, 4); I('aHalf', b.half, 2); I('aField', b.field, 4, true); I('aInk', b.ink, 4, true); g.boundingBox = new THREE.Box3(new THREE.Vector3(...b.box.slice(0, 3) as [number, number, number]), new THREE.Vector3(...b.box.slice(3) as [number, number, number])); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
    const o = new THREE.Mesh(g, mat); o.receiveShadow = true; o.matrixAutoUpdate = false; return o;
  }
  /** One board of no size that always stands in the scene, so the shader is linked with the first picture and not while driving. */
  seed() { const b: Boards = { n: 1, at: new Float32Array([0, -500, 0, 0]), dim: new Float32Array(3), cell: new Uint16Array(4), half: new Float32Array(2), field: new Uint8Array(4), ink: new Uint8Array(4), names: [], H: 1, px: 1, box: [-1, -1, -1, 1, 1, 1] }, o = this.mesh(b, boardMaterial({ value: this.none }, { value: 0 })); o.frustumCulled = false; return o; }
  /** x, y: corner of the tile */
  add(key: string, b: Boards, x: number, y: number) { const names = { value: this.none as THREE.Texture }, has = { value: 0 }, mat = boardMaterial(names, has), mesh = this.mesh(b, mat); this.held.set(key, { b, x, y, mesh, mat, names, has, tex: null, at: 0, data: null, way: null }); return mesh; }
  drop(key: string) { const h = this.held.get(key); if (!h) return; this.free(h); h.mesh.geometry.dispose(); h.mat.dispose(); this.held.delete(key); }
  /** Where a picture takes more than 50 ms anyway, the names take a share of it, so they do not come minutes late. */ private last = 0;
  private pen() { return this.cv ??= Object.assign(document.createElement('canvas'), { width: 1204, height: 64 }).getContext('2d', { willReadFrequently: true })!; }
  private free(h: Held) { h.tex?.dispose(); h.way?.t.dispose(); h.way = null; if (h.tex) this.stats.bytes -= h.b.H * ATLAS_W * 4 / 3; h.tex = null; h.data = null; h.at = 0; h.has.value = 0; h.names.value = this.none; }
  /** No tile near this place waits for its names. */
  idle(x: number, y: number, r = NEAR) { for (const h of this.held.values()) if (!h.tex && h.b.names.length && Math.hypot(Math.max(h.x - x, 0, x - h.x - 1000), Math.max(h.y - y, 0, y - h.y - 1000)) < Math.min(r, NEAR)) return false; return true; }
  private picture(d: Uint8Array, H: number) { const t = new THREE.DataTexture(d as Uint8Array<ArrayBuffer>, ATLAS_W, H, THREE.RedFormat); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = Math.min(8, this.tier.aniso); t.unpackAlignment = 1; t.needsUpdate = true; return t; }
  /** Once a picture, with the place of the camera. Writes a few names of the nearest tile that still has none. */
  update(x: number, y: number) {
    let next: Held | null = null, far = NEAR; for (const h of this.held.values()) { const d = Math.hypot(Math.max(h.x - x, 0, x - h.x - 1000), Math.max(h.y - y, 0, y - h.y - 1000)); if (d > GONE) { if (h.data || h.tex) this.free(h); } else if (!h.tex && h.b.names.length && d < far) { far = d; next = h; } }
    const t0 = performance.now(), slice = Math.max(SLICE, Math.min(60, (t0 - this.last - 50) * .3)); this.last = t0; if (!next || !this.font) return; const h = next, { b } = h, c = this.pen();
    h.data ??= new Uint8Array(ATLAS_W * b.H); let n = 0; while (h.at < b.names.length && (n < 1 || performance.now() - t0 < slice)) { const q = b.names[h.at++]; write(c, q, b.px); const d = c.getImageData(0, 0, q.w, b.px).data; for (let j = 0; j < b.px; j++) for (let i = 0, o = (q.y + j) * ATLAS_W + q.x, k = j * q.w * 4; i < q.w; i++, k += 4) h.data[o + i] = d[k]; n++; } this.stats.names += n; this.stats.write = Math.max(this.stats.write, performance.now() - t0);
    if (h.at < b.names.length) return;
    const t1 = performance.now(); h.way ??= new Strips(this.picture(h.data, b.H), this.r); h.way.send(A_PICTURE / 4); this.stats.send = Math.max(this.stats.send, performance.now() - t1); if (!h.way.done) return;
    const t = h.way.t; t.image.data = null as never; h.data = null; h.way = null; h.tex = t; h.names.value = t; h.has.value = 1; this.stats.bytes += b.H * ATLAS_W * 4 / 3;
  }
}
