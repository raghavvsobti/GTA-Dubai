import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { FILE_PACKS, pack } from '../src/core/packs.ts';
import { DEVICES, HASH, type Item, type Level, type Shelf, weigh } from '../src/core/shelf.ts';

/** Bytes. Smaller files travel in boxes of about BOX. */
const SMALL = 400e3, BOX = 3e6;
const TEX: Record<Level, number> = { low: 512, medium: 1024, high: 2048, ultra: 4096 }, ROOM: Record<Level, number> = { low: 1024, medium: 2048, high: 4096, ultra: 4096 };
/** As in src/render/textures.ts: never seen from close by, and seen from close by on a computer. */
const FAR = new Set(['kerb', 'metal', 'glass']), NEAR = new Set(['asphalt', 'asphalt_new', 'pavers', 'plaster', 'concrete']);
const OWN = /^[bh]_hero2?_/;

/**
 * Does this device need this file? The rules follow the loaders: textures.ts, cast.ts, rooms.ts, peds.ts, skyPhoto.ts. tests/shelf.test.ts holds them together.
 * sizes = the sizes in which a picture with several sizes exists.
 */
export function needs(path: string, level: Level, phone: boolean, sizes: (dir: string, file: string) => number[]): boolean {
  const p = path.split('/'), file = p[p.length - 1], most = (dir: string, cap: number) => Math.max(0, ...sizes(dir, file).filter(n => n <= cap)), fine = level === 'high' || level === 'ultra'; let m;
  if (path.startsWith('assets/textures/')) {
    if (p[2] === 'basis' || file === 'museum_script.ktx2' || file === 'shopsigns_2048.webp') return true; if (file === 'shopsigns_4096.webp') return fine; const n = +p[2];
    if (m = /^facade_(rooms|parts)\./.exec(file)) return (m[1] === 'rooms' || level !== 'low') && (n === 1024 || n === (level === 'low' ? 1024 : level === 'medium' || phone ? 2048 : 4096));
    const set = file.replace(/_(albedo|nra)\.ktx2$/, ''), want = TEX[level]; return n === 512 || n === (want === 4096 && FAR.has(set) ? 2048 : want === 2048 && NEAR.has(set) && !phone ? 4096 : want);
  }
  if (path.startsWith('assets/models/cast/')) {
    const dir = 'assets/models/cast';
    if (p.length > 4) { const n = +p[3], caps = level === 'low' || phone ? [512, 1024] : level === 'medium' ? [2048] : [2048, 4096]; if (OWN.test(file)) caps.push(4096); /* the player alone on the screen: full pictures on every device */ return caps.some(c => most(dir, c) === n); }
    if (m = /^(.*)_(low|medium|high)\.glb$/.exec(file)) { const own = OWN.test(file), has = existing(`public/${dir}/${m[1]}_medium.glb`); return own && m[2] === 'high' || m[2] === (fine ? 'high' : level === 'low' ? 'low' : has ? 'medium' : m[1][0] === 'h' ? 'high' : 'low'); } return true;
  }
  if (/^assets\/rooms\/\d+\//.test(path)) { const n = +p[2], cap = ROOM[level]; /* some pictures have a largest size below that of the level */ return n === most('assets/rooms', cap) || n === most('assets/rooms', Math.min(cap, 2048)); }
  if (path.startsWith('assets/models/walkers/')) return /^(steps|gaits)\.bin$/.test(file) || (/^fine/.test(file) ? fine : fine ? false : file === 'people.glb' || file === (level === 'low' ? 'people_small.ktx2' : 'people.ktx2'));
  if (path.startsWith('assets/sky/')) return level !== 'low' && (file.endsWith('.bin') || file.endsWith('_m.webp') === !fine);
  return true;
}
const seen = new Map<string, boolean>(), existing = (f: string) => { let h = seen.get(f); if (h === undefined) seen.set(f, h = existsSync(f)); return h; };

/** Files of the folder public that no player asks for: they lie in packs, or another form of them is used. The covers are on the screen before anything else is, in the one size that fits. */
const SKIP = /(^|\/)LICENSE|\.txt$|^assets\/cover\/(wide|tall)-|^world\/(sat|city)\/|^world\/shops\/(?!tiles\.json)|^icons\/|^app\.webmanifest$|^assets\/models\/manifest\.json$/;

/** The list and the boxes of a build. extra = files that the build writes itself, the packs. */
export function makeShelf(dir: string, extra: { name: string; data: Uint8Array }[], towers: string[] = []): { files: { name: string; data: Uint8Array }[]; list: Shelf[]; name: string; id: string } {
  const packed = new Set([...Object.values(FILE_PACKS).flat(), ...towers]), names: string[] = [], walk = (d: string) => { for (const e of readdirSync(d ? `${dir}/${d}` : dir, { withFileTypes: true })) { const p = d ? `${d}/${e.name}` : e.name; if (e.isDirectory()) walk(p); else if (!SKIP.test(p) && !packed.has(p)) names.push(p); } }; walk('');
  const own = new Map(extra.map(f => [f.name, f.data])), size = (p: string) => own.get(p)?.length ?? statSync(`${dir}/${p}`).size, read = (p: string) => own.get(p) ?? new Uint8Array(readFileSync(`${dir}/${p}`)), sha = (b: Uint8Array | string) => createHash('sha256').update(b).digest('hex');
  const known = new Map<string, number[]>(), sizes = (d: string, f: string) => { let l = known.get(`${d}/${f}`); if (!l) known.set(`${d}/${f}`, l = [512, 1024, 2048, 4096].filter(n => existsSync(`${dir}/${d}/${n}/${f}`))); return l; };
  // Files with the same need lie together, so nobody gets a box with things for another device.
  const groups = new Map<string, { mask: number; lang: string; files: Item[] }>();
  for (const p of [...names, ...own.keys()].sort()) { const mask = DEVICES.reduce((a, d) => needs(p, d.level, d.phone, sizes) ? a | d.bit : a, 0); if (!mask) continue; const lang = /^assets\/voice\/(\w+)\//.exec(p)?.[1] ?? '', k = `${mask} ${lang}`; (groups.get(k) ?? groups.set(k, { mask, lang, files: [] }).get(k)!).files.push([p, size(p), sha(read(p)).slice(0, HASH)]); }
  const list: Shelf[] = [], files: { name: string; data: Uint8Array }[] = [];
  for (const g of groups.values()) {
    const small = g.files.filter(f => f[1] < SMALL), big = g.files.filter(f => f[1] >= SMALL), n = Math.max(1, Math.round(weigh(small) / BOX)), boxes: Item[][] = Array.from({ length: n }, () => []);
    /* the place comes from the name alone: a file that changes stays in its box */ for (const f of small) boxes[parseInt(sha(f[0]).slice(0, 8), 16) % n].push(f);
    for (const b of boxes) { if (b.length < 2) { big.push(...b); continue; } const data = pack(b.map(f => [f[0], read(f[0])])), name = `assets/box-${sha(data).slice(0, 12)}.bin`; files.push({ name, data }); list.push({ box: name, mask: g.mask, lang: g.lang, files: b }); }
    if (big.length) list.push({ box: '', mask: g.mask, lang: g.lang, files: big });
  }
  // What every device needs comes first, the voices last.
  const rank = (s: Shelf) => s.lang ? 2 : s.mask === 255 ? 0 : 1; list.sort((a, b) => rank(a) - rank(b) || Number(!a.box) - Number(!b.box)); const text = JSON.stringify(list), id = sha(text).slice(0, 12), name = `assets/shelf-${id}.json`; files.push({ name, data: new TextEncoder().encode(text) });
  return { files, list, name, id };
}
