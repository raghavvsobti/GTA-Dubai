import * as THREE from 'three';
import type { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { unpacker } from './ktx';
import { BYTES, MEANS, ROOMS, ROOMS_SIZE } from './textureMeans';
import { TextureQueue, type Job } from './textureQueue';
import { Blocks } from './send';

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
const ANISO: Record<TextureTier, number> = { low: 2, medium: 16, high: 16, ultra: 16 };
/** Most visible first. */
const ORDER: SetName[] = ['asphalt', 'sand', 'sea', 'water', 'pavers', 'asphalt_new', 'plaster', 'concrete', 'glass', 'grass', 'kerb', 'metal'];
type Kind = 'albedo' | 'nra';
const flat = (r: number, g: number, b: number, a: number, srgb: boolean) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };

/** Waves: slope, height and breaking crests, no colour. See art/textures/make_water.py. */
const isWave = (s: SetName) => s === 'water' || s === 'sea';
/** Sets without a colour map. That of glass was one plain grey, and the wall of a building has no texture unit to spare for it: many devices, all of Apple, have 16. */
export const colourless = (s: SetName) => isWave(s) || s === 'glass';
/** Shared uniforms. Materials hold these objects, so a new tier appears everywhere when `value` changes. */
/** Until a file is here its average colour, slope and roughness stand in for it. */
const standIn = (s: SetName, k: Kind) => { const [r, g, b, a] = MEANS[`${s}_${k}`]; return flat(r, g, b, a, k === 'albedo'); };
export const maps = Object.fromEntries(ORDER.flatMap(s => [[`t_${s}`, { value: (colourless(s) ? flat(255, 255, 255, 255, true) : standIn(s, 'albedo')) as THREE.Texture }], [`n_${s}`, { value: standIn(s, 'nra') as THREE.Texture }]])) as Record<`t_${SetName}` | `n_${SetName}`, { value: THREE.Texture }>;

/** Boards of the shops, white lettering on black. Drawn by tools/shopsigns.mjs. */
export const signs = { value: flat(0, 0, 0, 255, false) as THREE.Texture }; const signUrl = (t: TextureTier) => new URL(`${base}shopsigns_${TIER_SIZE[t] > 1024 ? 4096 : 2048}.webp`, document.baseURI).href;
/** Two texture arrays for the facades, see facade.ts: rooms behind glass, and relief of windows and shop fronts. bare is large until the relief is here, then 0. The low tier has rooms only. */
const stack = (l: number[][]) => { const t = new THREE.DataArrayTexture(new Uint8Array(l.flat()), 1, 1, l.length); t.needsUpdate = true; return { value: t as THREE.Texture }; };
/** The 64 rooms start as a very small picture in the code itself, so a shop never is a black hole. */
const tinyRooms = () => { const t = new THREE.DataArrayTexture(Uint8Array.from(atob(ROOMS), c => c.charCodeAt(0)), ROOMS_SIZE, ROOMS_SIZE, 2); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
export const rooms = { value: tinyRooms() as THREE.Texture }, parts = stack([[180, 180, 180, 128], [128, 128, 230, 255]]), bare = { value: .5 };
const noParts = parts.value, ARRAYS = { rooms, parts }, arrayNames = (t: TextureTier) => (t === 'low' ? ['rooms'] : ['rooms', 'parts']) as (keyof typeof ARRAYS)[], arraySize = (t: TextureTier) => t === 'low' ? 1024 : t === 'medium' || !desk() ? 2048 : 4096, arrayUrl = (k: string, n: number) => new URL(`${base}${n}/facade_${k}.ktx2`, document.baseURI).href;
let base = './assets/textures/', renderer: THREE.WebGLRenderer | null = null, tier: TextureTier | null = null, loader: KTX2Loader | null = null, queue: TextureQueue | null = null;
const loaded = new Map<string, { size: number; tex: THREE.Texture; bytes: number }>();
/** Kerbs, cladding and glass are never seen from close by, so 2048 is their largest size. */
const FAR_SETS = new Set<SetName>(['kerb', 'metal', 'glass']);
/** What a driver sees from close by. A computer gets these at 4096 on the high tier too. A phone or tablet keeps 2048, its memory is short. */
const NEAR_SETS = new Set<SetName>(['asphalt', 'asphalt_new', 'pavers', 'plaster', 'concrete']); const desk = () => typeof matchMedia === 'function' && !matchMedia('(pointer: coarse)').matches;
const sizeOf = (s: SetName, n: number) => n === 4096 && FAR_SETS.has(s) ? 2048 : n === 2048 && NEAR_SETS.has(s) && desk() ? 4096 : n;
const url = (s: SetName, k: Kind, size: number) => new URL(`${base}${size}/${s}_${k}.ktx2`, document.baseURI).href;
const kinds = (s: SetName): Kind[] => colourless(s) ? ['nra'] : ['albedo', 'nra'];

/** Relief of the old quarters, see heritage.ts. */ export const heritageSize = (t: TextureTier | null) => !t || t === 'low' || !desk() ? 512 : 1024, heritageUrl = (n: number) => new URL(`${base}${n}/heritage.ktx2`, document.baseURI).href;
/** Plants, street furniture, awnings and roof units, see street.ts. */ const STREET = ['plants.glb', 'street.glb', 'roofs.glb', 'leaf_color.ktx2', 'leaf_data.ktx2', 'tree_color.ktx2', 'tree_data.ktx2'];
/** Every file a tier needs, with the models beside the road. Hand the list to the offline cache. */
export function textureUrls(t: TextureTier): string[] {
  return [...['js', 'wasm'].map(e => new URL(`${base}basis/basis_transcoder.${e}`, document.baseURI).href), signUrl('medium'), signUrl(t), heritageUrl(heritageSize(t)), ...arrayNames(t).flatMap(k => [1024, arraySize(t)].map(n => arrayUrl(k, n))), ...ORDER.flatMap(s => kinds(s).flatMap(k => [512, sizeOf(s, TIER_SIZE[t])].map(n => url(s, k, n)))), ...STREET.map(f => new URL(`${base}../plants/${f}`, document.baseURI).href)].filter((u, i, l) => l.indexOf(u) === i);
}
/** Texture memory in bytes, counted from the uploaded mip levels. */
export const textureMemory = () => [...loaded.values()].reduce((a, l) => a + l.bytes, 0);
export const textureState = () => ({ tier, size: tier ? TIER_SIZE[tier] : 0, loaded: [...loaded].filter(([k, l]) => k !== 'signs' && !(k in ARRAYS) && tier && l.size >= Math.min(2048, TIER_SIZE[tier])).length, of: ORDER.reduce((a, s) => a + kinds(s).length, 0), bytes: textureMemory(), lost: [...queue?.lost.keys() ?? []], pictures: satWait });

/** Files up to this rank are loaded before play: road, walls, shop boards, rooms, fronts, all in a small size. The wanted size follows while you drive. */
export const NEAR = 2;
/** What a tier loads and in which order. The rank says when, the bytes are known for the near set. */
export function texturePlan(t: TextureTier): { key: string; what: SetName | 'rooms' | 'parts' | 'signs'; kind: Kind; size: number; rank: number; bytes: number }[] {
  const out: ReturnType<typeof texturePlan> = [], want = TIER_SIZE[t], put = (what: (typeof out)[number]['what'], kind: Kind, size: number, rank: number, file: string) => { const key = what in SETS ? `${what}_${kind}` : what; if (!out.some(o => o.key === key && o.size === size)) out.push({ key, what, kind, size, rank, bytes: BYTES[file] ?? 0 }); };
  const first: SetName[] = ['asphalt', 'pavers'], walls: SetName[] = ['asphalt_new', 'sand', 'plaster', 'concrete', 'kerb'], small = (l: SetName[], rank: number) => { for (const s of l) for (const k of kinds(s)) put(s, k, 512, rank, `512/${s}_${k}.ktx2`); };
  small(first, 0); put('signs', 'albedo', 2048, 1, 'shopsigns_2048.webp'); put('rooms', 'albedo', 1024, 1, '1024/facade_rooms.ktx2'); if (t !== 'low') put('parts', 'albedo', 1024, 1, '1024/facade_parts.ktx2'); small(walls, 2); small(ORDER.filter(s => !first.includes(s) && !walls.includes(s)), 3);
  put('signs', 'albedo', want > 1024 ? 4096 : 2048, 4, ''); for (const k of arrayNames(t)) put(k, 'albedo', arraySize(t), 5, ''); ORDER.forEach((s, i) => { for (const k of kinds(s)) put(s, k, sizeOf(s, want), i < 6 ? 4 : i < 8 ? 5 : 6, ''); });
  return out.sort((a, b) => a.rank - b.rank);
}

/** Starts streaming. Materials call this on first draw, so nothing else has to. Call again to change the tier. */
export function setTextures(r: THREE.WebGLRenderer, t: TextureTier, path?: string): Promise<void> {
  if (path) base = path; const cap = r.capabilities.maxTextureSize; while (TIER_SIZE[t] > cap && t !== 'low') t = t === 'ultra' ? 'high' : t === 'high' ? 'medium' : 'low';
  if (r === renderer && t === tier) return Promise.resolve(); if (r !== renderer) { r.domElement.addEventListener('webglcontextrestored', () => { empty(); void stream(); }); if (!renderer && typeof addEventListener === 'function') addEventListener('online', retryTextures); } renderer = r; tier = t; return stream();
}
/** Used by materials when nobody has picked a tier yet. */
export function touchTextures(r: THREE.WebGLRenderer, t: TextureTier) { if (!tier) void setTextures(r, t); }
/** Asks again for files that never came. The game calls it whenever it opens a place, and the loader does every 30 seconds. */
export const retryTextures = () => queue?.again();
/** Bytes of the near set that are here, and in total. */
export const nearProgress = () => queue?.progress(NEAR) ?? { got: 0, of: 1 };
/** True when the near set is here or was tried often enough. */
export const nearReady = () => !!queue?.idle(NEAR);
/** True when every texture of this tier and every ground picture of the loaded tiles is in its final size. For pictures and tests. */
export const texturesReady = () => !!queue && queue.idle() && !queue.lost.size && !satWait && !coming.n;
/** Files that other modules load themselves. */ export const coming = { n: 0 };

const EMPTY = new Uint8Array(0); // The GPU holds the only copy. A lost context streams the files again.
/** After a lost context nothing of the old textures is left on the card. */
function empty() { loaded.clear(); bare.value = .5; for (const s of ORDER) for (const k of kinds(s)) maps[`${k === 'albedo' ? 't' : 'n'}_${s}`].value = standIn(s, k); rooms.value = tinyRooms(); parts.value = noParts; signs.value = flat(0, 0, 0, 255, false); }
async function stream() {
  const r = renderer!, t = tier!; queue?.stop(); loader ??= unpacker(r, `${base}basis/`);
  if (t === 'low' && loaded.has('parts')) { bare.value = .5; const old = loaded.get('parts')!; parts.value = noParts; old.tex.dispose(); loaded.delete('parts'); }
  const q: TextureQueue = queue = new TextureQueue({ lanes: rank => rank <= NEAR ? 6 : rank < 5 ? 4 : 2 }), live = () => queue === q, fresh = !loaded.size;
  const jobs: Job[] = texturePlan(t).filter(p => (fresh || p.rank > NEAR && !(p.rank === 3 && loaded.has(p.key))) && loaded.get(p.key)?.size !== p.size).map(p => ({ key: p.key, rank: p.rank, bytes: p.bytes, run: got => p.what === 'signs' ? boards(r, live, p.size, got) : p.what in SETS ? ground(r, t, live, p.what as SetName, p.kind, p.size, got) : facade(r, t, live, p.what as keyof typeof ARRAYS, p.size, got) }));
  q.add(...jobs); await q.settled(); while (live() && q.lost.size) { await new Promise(f => setTimeout(f, 30000)); q.again(); await q.settled(); }
}
/** The whole file, with news on the way. A line that is silent for 25 seconds counts as cut. */
async function file(u: string, got: (n: number) => void): Promise<ArrayBuffer> {
  const stop = new AbortController(); let timer = setTimeout(() => stop.abort(), 25000); const alive = () => { clearTimeout(timer); timer = setTimeout(() => stop.abort(), 25000); };
  try {
    const res = await fetch(u, { signal: stop.signal }); if (!res.ok || res.headers.get('content-type')?.includes('html')) throw new Error(`${res.status} ${u}`); if (!res.body) return await res.arrayBuffer();
    const part: Uint8Array[] = [], rd = res.body.getReader(); let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; part.push(value); got(n += value.length); alive(); }
    const all = new Uint8Array(n); n = 0; for (const p of part) { all.set(p, n); n += p.length; } return all.buffer;
  } finally { clearTimeout(timer); }
}
const unpack = async (u: string, got: (n: number) => void) => { const b = await file(u, got); return new Promise<THREE.CompressedTexture>((ok, no) => loader!.parse(b, ok, no)); };
/** Bytes of a texture that go to the graphics card in one piece. A 4096 picture has 22 MB: in one go it holds up a frame. Behind a loading screen nobody sees that. */
export const pace = { most: Infinity };
/** The graphics card gets one texture at a time with a pause between, so frames stay smooth. */
let gate: Promise<void> = Promise.resolve(); const rest = (ms: number) => new Promise<void>(q => setTimeout(q, ms)), turn = (f: () => void | Promise<void>) => gate = gate.catch(() => {}).then(async () => { await f(); await rest(30); });
/** All of it but the last use: a piece, a pause, a piece. */
async function pieces(r: THREE.WebGLRenderer, tex: THREE.Texture) { const b = Blocks.of(tex, r); if (b) while (!b.done) { b.send(pace.most); if (!b.done) await rest(16); } }
/** Puts a texture on the card and turns it sharp within 200 ms, from the size that was there before. */
function show(r: THREE.WebGLRenderer, tex: THREE.Texture, size: number, before: number) {
  const mips = tex.mipmaps as { data: Uint8Array }[] | undefined, bytes = mips?.reduce((a, m) => a + m.data.byteLength, 0) ?? 0; r.initTexture(tex); for (const m of mips ?? []) m.data = EMPTY;
  const gl = r.getContext() as WebGL2RenderingContext, id = (r.properties.get(tex) as { __webglTexture?: WebGLTexture }).__webglTexture, target = (tex as THREE.CompressedArrayTexture).isCompressedArrayTexture ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, from = Math.log2(size / Math.max(1, before)); if (!id || from <= 0) return bytes;
  const t0 = performance.now(), step = () => { const k = Math.min(1, (performance.now() - t0) / 200); if ((r.properties.get(tex) as { __webglTexture?: WebGLTexture }).__webglTexture !== id) return; r.state.activeTexture(gl.TEXTURE0); r.state.bindTexture(target, id); gl.texParameterf(target, gl.TEXTURE_MIN_LOD, k < 1 ? from * (1 - k) : -1000); r.state.unbindTexture(); if (k < 1) setTimeout(step, 16); }; step(); return bytes;
}
async function ground(r: THREE.WebGLRenderer, t: TextureTier, live: () => boolean, s: SetName, k: Kind, size: number, got: (n: number) => void) {
  const key = `${s}_${k}`, tex = await unpack(url(s, k, size), got);
  await turn(async () => {
    if (!live()) { tex.dispose(); return; } tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = Math.min(ANISO[t], r.capabilities.getMaxAnisotropy()); tex.colorSpace = k === 'albedo' ? THREE.SRGBColorSpace : THREE.NoColorSpace; tex.needsUpdate = true; await pieces(r, tex); if (!live()) { tex.dispose(); return; }
    const have = loaded.get(key), bytes = show(r, tex, size, have?.size ?? 1); maps[`${k === 'albedo' ? 't' : 'n'}_${s}`].value = tex; have?.tex.dispose(); loaded.set(key, { size, tex, bytes });
  });
}
/** Rooms and relief of the facades. */
async function facade(r: THREE.WebGLRenderer, t: TextureTier, live: () => boolean, k: keyof typeof ARRAYS, size: number, got: (n: number) => void) {
  const tex = await unpack(arrayUrl(k, size), got);
  await turn(async () => {
    if (!live()) { tex.dispose(); return; } tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = Math.min(ANISO[t], 4, r.capabilities.getMaxAnisotropy()); tex.colorSpace = THREE.NoColorSpace; tex.needsUpdate = true; await pieces(r, tex); if (!live()) { tex.dispose(); return; }
    const have = loaded.get(k), bytes = show(r, tex, size, have?.size ?? (k === 'rooms' ? ROOMS_SIZE : size)); ARRAYS[k].value = tex; if (k === 'parts') bare.value = 0; have?.tex.dispose(); loaded.set(k, { size, tex, bytes });
  });
}
/** A decoded picture in strips of rows, then its small copies. */
export async function strips(r: THREE.WebGLRenderer, tex: THREE.Texture, im: ImageBitmap) {
  if (pace.most === Infinity) return; const gl = r.getContext() as WebGL2RenderingContext, n = Math.max(16, Math.floor(pace.most / im.width)); tex.source.dataReady = false; r.initTexture(tex);
  for (let y = 0; y < im.height; y += n) {
    const h = Math.min(n, im.height - y), cut = await createImageBitmap(im, 0, y, im.width, h, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), card = (r.properties.get(tex) as { __webglTexture?: WebGLTexture }).__webglTexture; if (!card) { cut.close(); return; }
    r.state.bindTexture(gl.TEXTURE_2D, card); const S = r.state as unknown as { pixelStorei(k: number, v: number | boolean): void }; S.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); S.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); S.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, gl.RED, gl.UNSIGNED_BYTE, cut); cut.close(); await rest(16);
  }
  const card = (r.properties.get(tex) as { __webglTexture?: WebGLTexture }).__webglTexture; if (card) { r.state.bindTexture(gl.TEXTURE_2D, card); gl.generateMipmap(gl.TEXTURE_2D); }
}
/** The lettering of the shops. */
async function boards(r: THREE.WebGLRenderer, live: () => boolean, size: number, got: (n: number) => void) {
  const im = await createImageBitmap(new Blob([await file(signUrl(size > 2048 ? 'ultra' : 'medium'), got)]), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  await turn(async () => {
    if (!live()) { im.close(); return; } const tex = new THREE.Texture(im); tex.format = THREE.RedFormat; tex.flipY = false; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = Math.min(ANISO[tier!], r.capabilities.getMaxAnisotropy()); tex.needsUpdate = true; await strips(r, tex, im); if (!live()) { tex.dispose(); im.close(); return; }
    const have = loaded.get('signs'); show(r, tex, size, have?.size ?? 1); signs.value = tex; have?.tex.dispose(); loaded.set('signs', { size, tex, bytes: im.width * im.height * 4 / 3 });
  });
}

let satWait = 0; const sat = new Map<string, { tex: THREE.Texture; users: number }>(), images = new THREE.ImageLoader();
/** Sentinel-2 ground colour of one map tile. Returns null through `done` when the tile has none. */
export function satellite(key: string, path: string, done: (t: THREE.Texture | null) => void): () => void {
  let e = sat.get(key), dead = false; const release = () => { if (dead) return; dead = true; const s = sat.get(key); if (s && s === e && --s.users <= 0) { s.tex.dispose(); sat.delete(key); } };
  if (e) { e.users++; done(e.tex); return release; }
  const tex = new THREE.Texture(); tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; sat.set(key, e = { tex, users: 1 });
  // A picture that did not come leaves the table, so the tile asks again the next time you come by.
  satWait++; images.load(new URL(`${path}sat/${key}.webp`, document.baseURI).href, im => { satWait--; if (dead) return; tex.image = im; tex.needsUpdate = true; done(tex); }, undefined, () => { satWait--; if (sat.get(key)?.tex === tex) sat.delete(key); if (!dead) done(null); });
  return release;
}
