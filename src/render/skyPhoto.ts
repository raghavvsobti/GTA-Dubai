import * as THREE from 'three';
import type { Weather } from '../game/api';
import type { Now } from '../game/sky/weather';
import { pace } from './textures';

/** Real photos of the whole sky, made small by tools/skies.py. sun: where it stands in the photo, share of the way round and degrees up. high, low: colour of the open air at 35 to 80 and 4 to 14 degrees, away from the sun. */
export const PHOTOS = {
  clear: { sun: [.6003, 43], high: [.317, .5396, 1.0434], low: [.8833, 1.406, 2.332] }, late: { sun: [.6003, 19.2], high: [.4223, .6409, 1.0559], low: [1.1597, 1.5388, 2.0487] },
  clouds: { sun: [.595, 47.9], high: [.2858, .405, .8101], low: [.6201, .7915, 1.2244] }, sunset: { sun: [.6047, 2.4], high: [.6941, .7647, 1.259], low: [.4378, .4114, .5403] },
  dusk: { sun: [.6108, 9.8], high: [.7043, .8135, 1.4224], low: [.7749, .6824, .9617] }, overcast: { sun: [.582, 23], high: [.7239, .8585, 1.1286], low: [.6674, .7295, .8524] },
} as const;
export type Photo = keyof typeof PHOTOS;
const GREY: Weather[] = ['overcast', 'drizzle', 'rain', 'storm'], VEIL: Partial<Record<Weather, number>> = { haze: .55, fog: 1, dust: .9, sandstorm: 1 }, S = THREE.MathUtils.smoothstep;
/** The photo for this height of the sun in degrees and this weather, and how much of it shows. At night the glow of the city is the sky, and thick air hides every sky. */
export function photoFor(deg: number, now: Pick<Now, 'from' | 'to' | 'k'>): { name: Photo; share: number } {
  const w = now.k > .5 ? now.to : now.from, veil = (VEIL[now.from] ?? 0) * (1 - now.k) + (VEIL[now.to] ?? 0) * now.k;
  return { name: GREY.includes(w) ? 'overcast' : deg < -4 ? 'dusk' : deg < 7 ? 'sunset' : w === 'clouds' ? 'clouds' : deg < 29 ? 'late' : 'clear', share: S(deg, -11, -6.5) * (1 - veil) };
}
const LUM = (c: readonly number[]) => c[0] * .3 + c[1] * .59 + c[2] * .11;
/** What a photo is multiplied with so that it has the brightness of our own sky at this height, and leans to its colour. */
export function gainOf(photo: readonly number[], ours: readonly number[], lean = .45): [number, number, number] { const p = LUM(photo), o = Math.max(1e-6, LUM(ours)); return [0, 1, 2].map(i => o / p * Math.pow(Math.max(.2, ours[i] / o) / (photo[i] / p), lean)) as [number, number, number]; }
/** Bends the heights of a photo so that its sun stands where ours does: 0 and 90 degrees stay. Under a high sun it stops early, or the haze at the rim of the photo climbs up and hides its clouds. */
export const bendOf = (photo: number, sun: number) => THREE.MathUtils.clamp(Math.log(photo / 90) / Math.log(THREE.MathUtils.clamp(sun, 1, 85) / 90), .6, 1.12);

const px = (v: number) => { const t = new THREE.DataTexture(new Uint8Array([v, v, v, 255]), 1, 1); t.needsUpdate = true; return t; };
const one = () => ({ base: { value: px(255) as THREE.Texture }, fine: { value: px(128) as THREE.Texture }, turn: { value: new THREE.Vector2(0, 1) }, high: { value: new THREE.Vector3(1, 1, 1) }, low: { value: new THREE.Vector3(1, 1, 1) } });
const A = one(), B = one();
/** uPic: how much of the photos shows, how far the second one is in, and the way the clouds have moved. */
export const photoU = { uPicA: A.base, uFineA: A.fine, uTurnA: A.turn, uHiA: A.high, uLoA: A.low, uPicB: B.base, uFineB: B.fine, uTurnB: B.turn, uHiB: B.high, uLoB: B.low, uPic: { value: new THREE.Vector3(0, 0, 0) }, uBlue: { value: 0 } };
/** How far a photo takes the colour of our own sky low over the city. */ const BLUE: Partial<Record<Photo, number>> = { clear: .85, late: .5, clouds: .3 };
/** For GLSL: photoSky(d) is the light from direction d. Clouds glide over the flat layer they lie in: two copies half a way apart, and each is unseen when it jumps back. */
export const PHOTO = /* glsl */`uniform sampler2D uPicA,uFineA,uPicB,uFineB;uniform vec2 uTurnA,uTurnB;uniform vec3 uHiA,uLoA,uHiB,uLoB,uPic;uniform float uBlue;
vec2 skyAt(vec3 d,vec2 T){return vec2(atan(d.x,-d.z)*.15915494+T.x,1.-pow(asin(clamp(d.y,0.,1.))*.63661977,T.y));}
vec3 glide(vec3 d,float s){vec2 q=d.xz/(d.y+.15)+vec2(.92,-.39)*s;float r=dot(q,q),a=1.+r,b=.15*r,y=(sqrt(max(0.,b*b-a*(.0225*r-1.)))-b)/a;return vec3(q*(y+.15),y);}
vec3 onePhoto(sampler2D P,sampler2D F,vec2 T,vec3 hi,vec3 lo,vec3 d){vec3 f;
#ifdef REF
 f=textureLod(F,skyAt(d,T),0.).rgb;
#else
 float t=uPic.z,u=fract(t+.5);t=fract(t);vec3 a=glide(d,(t-.5)*.36),b=glide(d,(u-.5)*.36);f=mix(textureLod(F,skyAt(a.xzy,T),0.).rgb,textureLod(F,skyAt(b.xzy,T),0.).rgb,smoothstep(.32,.68,abs(2.*t-1.)));
#endif
 return textureLod(P,skyAt(d,T),0.).rgb*exp2((f-.5)*4.)*mix(lo,hi,smoothstep(.10,.62,d.y));}
vec3 photoSky(vec3 d){vec3 c=onePhoto(uPicA,uFineA,uTurnA,uHiA,uLoA,d);if(uPic.y>.001)c=mix(c,onePhoto(uPicB,uFineB,uTurnB,uHiB,uLoB,d),uPic.y);return c;}
`;

interface Pics { base: THREE.Texture; fine: THREE.Texture; bytes: ImageBitmap; raw: Uint16Array }
/** Seconds in which one photo turns into the next. */ const FADE = 14;
/** Fetches the photo that the hour and the weather ask for, and fades to it. At most two are on the card. The low tier has none. */
export class SkyPhotos {
  private have = new Map<Photo, Pics>(); private asked = new Set<Photo>(); private failed = new Map<Photo, number>(); private a: Photo | null = null; private b: Photo | null = null; private k = 0; private want: Photo = 'clear'; private share = 0; private wide = false; private on = false; private look: { az: number; deg: number; zenith: THREE.Color; horizon: THREE.Color; air: readonly number[] } | null = null; private t = 0; private gen = 0; /** the clock has jumped and the right photo is on its way: it takes the place at once */ private late = false;
  constructor(private r: THREE.WebGLRenderer, private base: string) { r.domElement.addEventListener('webglcontextrestored', () => { for (const p of this.have.values()) { p.base.needsUpdate = true; p.fine.source.dataReady = true; p.fine.needsUpdate = true; } }); }
  /** What shows now, for the light of the world: it is drawn again when this changes. */ get state() { return `${this.a ?? '-'}${this.b ?? ''}${Math.floor(this.k * 3)}`; }
  /** True when a photo is the sky. */ get shown() { return photoU.uPic.value.x; }
  tier(n: 'low' | 'medium' | 'high' | 'ultra') { const on = n !== 'low', wide = n === 'high' || n === 'ultra'; if (on === this.on && wide === this.wide) return; this.on = on; this.wide = wide; this.gen++; for (const p of this.have.values()) this.free(p); this.have.clear(); this.asked.clear(); this.a = this.b = null; this.k = 0; photoU.uPic.value.set(0, 0, photoU.uPic.value.z); if (on) this.fetch(this.want); }
  private free(p: Pics) { p.base.dispose(); p.fine.dispose(); p.bytes.close(); }
  /** The hour, the weather and the colours of our own sky have changed. now: no fade, the clock has jumped. */
  set(deg: number, az: number, now: Pick<Now, 'from' | 'to' | 'k'>, zenith: THREE.Color, horizon: THREE.Color, air: readonly number[], jump: boolean) {
    const p = photoFor(deg, now); this.want = p.name; this.share = p.share; this.look = { az, deg, zenith, horizon, air }; if (!this.on) return; if (p.share > 0) this.fetch(p.name);
    if (jump) this.late = true; if (this.late && this.have.has(p.name)) { this.late = false; } else if (!this.late) { this.put(); return; } if (this.have.has(p.name) && this.a !== p.name) { this.a = p.name; this.b = null; this.k = 0; this.trim(); } this.put();
  }
  private fetch(n: Photo) {
    if (this.have.has(n) || this.asked.has(n) || (this.failed.get(n) ?? 0) > performance.now()) return; this.asked.add(n); const g = this.gen, get = async (f: string) => { const q = await fetch(new URL(`${this.base}assets/sky/${f}`, document.baseURI).href); if (!q.ok) throw new Error(`${f} ${q.status}`); return q; };
    void (async () => {
      const [b, w] = await Promise.all([get(`${n}.bin`).then(q => q.arrayBuffer()), get(`${n}${this.wide ? '' : '_m'}.webp`).then(q => q.blob())]), im = await createImageBitmap(w, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), raw = new Uint16Array(b);
      const base = new THREE.DataTexture(raw, 128, 32, THREE.RGBAFormat, THREE.HalfFloatType), fine = new THREE.Texture(im); for (const t of [base, fine]) { t.wrapS = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; } const p = { base, fine, bytes: im, raw };
      if (g !== this.gen) { this.free(p); return; } await this.send(fine, im); if (g !== this.gen) { this.free(p); return; } this.have.set(n, p); this.asked.delete(n); if (!this.a || this.late && n === this.want) { this.a = n; this.b = null; this.k = 0; this.late = false; } this.put(); this.trim();
    })().catch(e => { if (g !== this.gen) return; this.asked.delete(n); this.failed.set(n, performance.now() + 30000); console.warn('sky', e); });
  }
  /** Onto the card in strips, with a pause after each, so no frame waits for 16 MB. */
  private async send(t: THREE.Texture, im: ImageBitmap) {
    const r = this.r, gl = r.getContext() as WebGL2RenderingContext; if (pace.most === Infinity) { r.initTexture(t); return; } t.source.dataReady = false; r.initTexture(t); const n = Math.max(16, Math.floor(pace.most / im.width / 4));
    for (let y = 0; y < im.height; y += n) { const h = Math.min(n, im.height - y), cut = await createImageBitmap(im, 0, y, im.width, h, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), card = (r.properties.get(t) as { __webglTexture?: WebGLTexture }).__webglTexture; if (!card) { cut.close(); return; } r.state.bindTexture(gl.TEXTURE_2D, card); const S = r.state as unknown as { pixelStorei(k: number, v: number | boolean): void }; S.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); S.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); S.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, gl.RGBA, gl.UNSIGNED_BYTE, cut); cut.close(); await new Promise(q => setTimeout(q, 16)); }
  }
  private trim() { for (const [n, p] of this.have) if (n !== this.a && n !== this.b && n !== this.want) { this.free(p); this.have.delete(n); } }
  update(dt: number, wind: number) {
    const v = photoU.uPic.value; this.t = (this.t + dt * (.004 + .007 * wind)) % 1; v.z = this.t; if (!this.on || !this.a) return;
    if (!this.b && this.want !== this.a && this.have.has(this.want) && this.share > 0) { this.b = this.want; this.k = 0; this.put(); }
    if (this.b) { this.k = Math.min(1, this.k + dt / FADE); if (this.k >= 1) { this.a = this.b; this.b = null; this.k = 0; this.put(); this.trim(); } v.y = this.k * this.k * (3 - 2 * this.k); }
    const of = (n: Photo | null) => n && BLUE[n] || 0; photoU.uBlue.value = of(this.a) + (this.b ? (of(this.b) - of(this.a)) * v.y : 0);
  }
  private put() {
    const L = this.look, v = photoU.uPic.value; if (!L || !this.a) { v.x = 0; return; } v.x = this.share; v.y = this.b ? v.y : 0;
    const at = (y: number) => { const k = Math.pow(1 - y, L.air[2]); return [0, 1, 2].map(i => { const z = L.zenith.toArray()[i] * L.air[0]; return z + (L.horizon.toArray()[i] * L.air[1] - z) * k; }); }, hi = at(.82), lo = at(.15);
    /* clouds and the side of the sun are far brighter than the open air that was measured */ for (const [n, u] of [[this.a, A], [this.b, B]] as const) { const p = n && this.have.get(n); if (!n || !p) continue; const q = PHOTOS[n], dim = n === 'sunset' ? .30 + .34 * S(L.deg, -1, 6) : n === 'dusk' ? .30 : n === 'clouds' ? .62 : .84; u.base.value = p.base; u.fine.value = p.fine; const low = n === 'sunset' || n === 'dusk' || n === 'overcast'; u.turn.value.set(q.sun[0] - L.az / (2 * Math.PI), low ? 1 : bendOf(q.sun[1], L.deg)); u.high.value.set(...gainOf(q.high, hi)).multiplyScalar(dim); u.low.value.set(...gainOf(q.low, lo)).multiplyScalar(dim); }
  }
}
