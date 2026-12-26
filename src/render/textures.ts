import * as THREE from 'three';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';

/** Tileable PBR sets from art/textures. Each has an albedo map and one packed map: normal x, normal y, roughness, occlusion. */
export const SETS = {
  /** metres per tile, then the mean linear albedo. Shaders divide by the mean and multiply by a measured colour. */
  asphalt: { size: 4, mean: [.1368, .1272, .1157] },
  asphalt_new: { size: 4, mean: [.0535, .0531, .0534] },
  concrete: { size: 4, mean: [.4433, .4168, .3734] },
  plaster: { size: 4, mean: [.6083, .5485, .4537] },
  pavers: { size: 3.2, mean: [.3692, .2944, .2244] },
  kerb: { size: 2, mean: [.7381, .7301, .7069] },
  sand: { size: 6, mean: [.3622, .2866, .2045] },
  grass: { size: 2.4, mean: [.0974, .1240, .0357] },
  metal: { size: 2, mean: [.5518, .5424, .5223] },
  glass: { size: 3, mean: [.8554, .8685, .8600] },
  water: { size: 12.5, mean: [1, 1, 1] },
  sea: { size: 100, mean: [1, 1, 1] },
} as const;
export type SetName = keyof typeof SETS;
export type TextureTier = 'low' | 'medium' | 'high' | 'ultra';
export const TIER_SIZE: Record<TextureTier, number> = { low: 512, medium: 1024, high: 2048, ultra: 4096 };
const ANISO: Record<TextureTier, number> = { low: 2, medium: 4, high: 8, ultra: 16 };
/** Most visible first. */
const ORDER: SetName[] = ['asphalt', 'sand', 'sea', 'water', 'pavers', 'asphalt_new', 'plaster', 'concrete', 'glass', 'grass', 'kerb', 'metal'];
type Kind = 'albedo' | 'nra';
const flat = (r: number, g: number, b: number, a: number, srgb: boolean) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
const srgb8 = (v: number) => Math.round(255 * (v < .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055));

/** Waves: slope, height and breaking crests, no colour. See art/textures/make_water.py. */
const isWave = (s: SetName) => s === 'water' || s === 'sea';
/** Shared uniforms. Materials hold these objects, so a new tier appears everywhere when `value` changes. */
export const maps = Object.fromEntries(ORDER.flatMap(s => [[`t_${s}`, { value: flat(srgb8(SETS[s].mean[0]), srgb8(SETS[s].mean[1]), srgb8(SETS[s].mean[2]), 255, true) as THREE.Texture }], [`n_${s}`, { value: (isWave(s) ? flat(128, 128, 128, 0, false) : flat(128, 128, s === 'glass' ? 18 : 220, 255, false)) as THREE.Texture }]])) as Record<`t_${SetName}` | `n_${SetName}`, { value: THREE.Texture }>;

/** Boards of the shops, white lettering on black. Drawn by tools/shopsigns.mjs. */
export const signs = { value: flat(0, 0, 0, 255, false) as THREE.Texture }; const signUrl = (t: TextureTier) => new URL(`${base}shopsigns_${TIER_SIZE[t] > 1024 ? 4096 : 2048}.webp`, document.baseURI).href;
/** Two texture arrays for the facades, see facade.ts: rooms behind glass, and relief of windows and shop fronts. bare is large until the relief is here, then 0. The low tier has rooms only. */
const stack = (l: number[][]) => { const t = new THREE.DataArrayTexture(new Uint8Array(l.flat()), 1, 1, l.length); t.needsUpdate = true; return { value: t as THREE.Texture }; };
export const rooms = stack([[70, 66, 60, 200], [70, 66, 60, 200]]), parts = stack([[180, 180, 180, 128], [128, 128, 230, 255]]), bare = { value: .5 };
const noParts = parts.value, ARRAYS = { rooms, parts }, arrayNames = (t: TextureTier) => (t === 'low' ? ['rooms'] : ['rooms', 'parts']) as (keyof typeof ARRAYS)[], arraySize = (t: TextureTier) => t === 'low' ? 1024 : t === 'medium' || !desk() ? 2048 : 4096, arrayUrl = (k: string, n: number) => new URL(`${base}${n}/facade_${k}.ktx2`, document.baseURI).href;
let base = './assets/textures/', renderer: THREE.WebGLRenderer | null = null, tier: TextureTier | null = null, loader: KTX2Loader | null = null, run = 0;
const loaded = new Map<string, { size: number; tex: THREE.Texture; bytes: number }>();
/** Kerbs, cladding and glass are never seen from close by, so 2048 is their largest size. */
const FAR_SETS = new Set<SetName>(['kerb', 'metal', 'glass']);
/** What a driver sees from close by. A computer gets these at 4096 on the high tier too. A phone or tablet keeps 2048, its memory is short. */
const NEAR_SETS = new Set<SetName>(['asphalt', 'asphalt_new', 'pavers', 'plaster', 'concrete']); const desk = () => typeof matchMedia === 'function' && !matchMedia('(pointer: coarse)').matches;
const sizeOf = (s: SetName, n: number) => n === 4096 && FAR_SETS.has(s) ? 2048 : n === 2048 && NEAR_SETS.has(s) && desk() ? 4096 : n;
const url = (s: SetName, k: Kind, size: number) => new URL(`${base}${size}/${s}_${k}.ktx2`, document.baseURI).href;
const kinds = (s: SetName): Kind[] => isWave(s) ? ['nra'] : ['albedo', 'nra'];

/** Every file a tier needs. Hand the list to the offline cache. */
export function textureUrls(t: TextureTier): string[] {
  return [...['js', 'wasm'].map(e => new URL(`${base}basis/basis_transcoder.${e}`, document.baseURI).href), signUrl(t), ...arrayNames(t).flatMap(k => [...new Set([FIRST[k], arraySize(t)])].map(n => arrayUrl(k, n))), ...ORDER.flatMap(s => kinds(s).map(k => url(s, k, sizeOf(s, TIER_SIZE[t]))))];
}
/** Texture memory in bytes, counted from the uploaded mip levels. */
export const textureMemory = () => [...loaded.values()].reduce((a, l) => a + l.bytes, 0);
export const textureState = () => ({ tier, size: tier ? TIER_SIZE[tier] : 0, loaded: [...loaded].filter(([k, l]) => k !== 'signs' && !(k in ARRAYS) && tier && l.size >= Math.min(2048, TIER_SIZE[tier])).length, of: ORDER.reduce((a, s) => a + kinds(s).length, 0), bytes: textureMemory() });

/** Starts streaming. Materials call this on first draw, so nothing else has to. Call again to change the tier. */
export function setTextures(r: THREE.WebGLRenderer, t: TextureTier, path?: string): Promise<void> {
  if (path) base = path; const cap = r.capabilities.maxTextureSize; while (TIER_SIZE[t] > cap && t !== 'low') t = t === 'ultra' ? 'high' : t === 'high' ? 'medium' : 'low';
  if (r === renderer && t === tier) return Promise.resolve(); if (r !== renderer) r.domElement.addEventListener('webglcontextrestored', () => { loaded.clear(); void stream(++run); }); renderer = r; tier = t; return stream(++run);
}
/** Used by materials when nobody has picked a tier yet. */
export function touchTextures(r: THREE.WebGLRenderer, t: TextureTier) { if (!tier) void setTextures(r, t); }

const EMPTY = new Uint8Array(0); // The GPU holds the only copy. A lost context streams the files again.
async function stream(id: number) {
  const r = renderer!, t = tier!, want = TIER_SIZE[t]; loader ??= new KTX2Loader().setTranscoderPath(new URL(`${base}basis/`, document.baseURI).href).setWorkerLimit(2).detectSupport(r);
  // Small maps first, so the road is never bare and every shop has its window and its name. Then the wanted size, one file at a time to keep frames smooth.
  const steps = loaded.size || want <= 1024 ? [want] : [512, want];
  if (t === 'low' && loaded.has('parts')) { bare.value = .5; const old = loaded.get('parts')!; parts.value = noParts; old.tex.dispose(); loaded.delete('parts'); }
  for (const step of steps) { for (const s of ORDER) for (const k of kinds(s)) {
    if (id !== run) return; const size = sizeOf(s, step), key = `${s}_${k}`, have = loaded.get(key); if (have?.size === size) continue;
    let tex: THREE.CompressedTexture; try { tex = await loader.loadAsync(url(s, k, size)); } catch (e) { console.debug('texture', key, e); continue; } // Offline and not cached: keep the size we have.
    if (id !== run) { tex.dispose(); return; }
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = Math.min(ANISO[t], r.capabilities.getMaxAnisotropy()); tex.colorSpace = k === 'albedo' ? THREE.SRGBColorSpace : THREE.NoColorSpace; tex.needsUpdate = true;
    const bytes = (tex.mipmaps as { data: ArrayBufferView }[]).reduce((a, m) => a + m.data.byteLength, 0); r.initTexture(tex);
    maps[`${k === 'albedo' ? 't' : 'n'}_${s}`].value = tex; have?.tex.dispose(); loaded.set(key, { size, tex, bytes }); for (const m of tex.mipmaps as { data: Uint8Array }[]) m.data = EMPTY; await new Promise(f => setTimeout(f, 30));
  }
    await facade(r, t, id, step === 512); if (id !== run) return; await boards(r, t, id); if (id !== run) return;
  }
}
const FIRST = { rooms: 1024, parts: 2048 };
/** Rooms and relief of the facades. */
async function facade(r: THREE.WebGLRenderer, t: TextureTier, id: number, first: boolean) {
  for (const k of arrayNames(t)) {
    const size = Math.min(first ? FIRST[k] : arraySize(t), r.capabilities.maxTextureSize), have = loaded.get(k); if (have?.size === size) continue;
    try {
      const tex = await loader!.loadAsync(arrayUrl(k, size)); if (id !== run) { tex.dispose(); return; } tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = Math.min(ANISO[t], 4, r.capabilities.getMaxAnisotropy()); tex.colorSpace = THREE.NoColorSpace; tex.needsUpdate = true;
      const mips = tex.mipmaps as { data: Uint8Array }[], bytes = mips.reduce((a, m) => a + m.data.byteLength, 0); r.initTexture(tex); ARRAYS[k].value = tex; if (k === 'parts') bare.value = 0; have?.tex.dispose(); loaded.set(k, { size, tex, bytes }); for (const m of mips) m.data = EMPTY;
    } catch (e) { console.debug('texture', k, e); }
  }
}
/** The lettering of the shops. */
async function boards(r: THREE.WebGLRenderer, t: TextureTier, id: number) {
  const file = signUrl(t), had = loaded.get('signs'); if (had?.tex.name === file) return;
  try {
    const im = await new THREE.ImageLoader().loadAsync(file); if (id !== run) return; const tex = new THREE.Texture(im); tex.name = file; tex.format = THREE.RedFormat; tex.flipY = false; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = Math.min(ANISO[t], r.capabilities.getMaxAnisotropy()); tex.needsUpdate = true;
    r.initTexture(tex); signs.value = tex; had?.tex.dispose(); loaded.set('signs', { size: im.width, tex, bytes: im.width * im.height * 4 / 3 });
  } catch (e) { console.debug('texture', 'signs', e); }
}

const sat = new Map<string, { tex: THREE.Texture; users: number }>(), images = new THREE.ImageLoader();
/** Sentinel-2 ground colour of one map tile. Returns null through `done` when the tile has none. */
export function satellite(key: string, path: string, done: (t: THREE.Texture | null) => void): () => void {
  let e = sat.get(key), dead = false; const release = () => { if (dead) return; dead = true; const s = sat.get(key); if (s && --s.users <= 0) { s.tex.dispose(); sat.delete(key); } };
  if (e) { e.users++; done(e.tex); return release; }
  const tex = new THREE.Texture(); tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; sat.set(key, e = { tex, users: 1 });
  images.load(new URL(`${path}sat/${key}.webp`, document.baseURI).href, im => { if (dead) return; tex.image = im; tex.needsUpdate = true; done(tex); }, undefined, () => { if (!dead) done(null); });
  return release;
}
