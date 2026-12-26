/** Who the people are: a head and a body from the avatars of Microsoft Rocketbox (see docs/CHARACTERS.md), and colours for skin, hair and clothes. No real person, company or authority. */
import type { CastMember, Look, Pose, Who } from '../game/story/types';
import files from './castFiles.json';
import type { Weave } from './castMaterials';

export type Body = 'a' | 'b';
/** Colours behind the numbers of a Look, the same as in src/ui/story/Face.tsx. */
export const SKIN = [0xf0c9a4, 0xdfae82, 0xc98f62, 0xad7348, 0x8a5634, 0x653c26], HAIR = [0x17181b, 0x3a2619, 0x6e3a22, 0x8d8f90], CLOTH = [0xeef0ea, 0x147078, 0x24406e, 0xa8452f, 0xd39a2d, 0x5d6b3c];
/** Colours of parts of the clothes. A part that is missing keeps the colour of the picture. */
export interface Dyes { top?: number; bottom?: number; shoes?: number; inner?: number }
export interface Person { body: Body; /** names of the files h_<head> and b_<wear> */ head: string; wear: string; /** colour of the cheeks, null = as in the picture */ skin: number | null; hair: number | null; /** 0..1, stubble to a full beard */ beard?: number; dye?: Dyes; weave?: [Weave, Weave]; glasses?: boolean; tall?: number }

/** Threads of the clothes, top and bottom. */
const WEAVE: Record<string, [Weave, Weave]> = { business_m06: ['poplin', 'twill'], wood_m01: ['denim', 'denim'], m_a07: ['twill', 'denim'], m_a20: ['jersey', 'denim'], m_a17: ['jersey', 'denim'], m_a16: ['jersey', 'denim'], m_a11: ['poplin', 'denim'], m_a02: ['jersey', 'twill'], m_a12: ['denim', 'denim'], f_a17: ['jersey', 'denim'], f_a01: ['poplin', 'denim'], f_a05: ['twill', 'denim'], f_a08: ['jersey', 'denim'], f_a14: ['jersey', 'denim'], f_a04: ['twill', 'twill'], business_f01: ['twill', 'twill'], business_f03: ['twill', 'twill'], business_f04: ['twill', 'twill'], business_m01: ['twill', 'twill'], business_m02: ['twill', 'twill'], business_m03: ['twill', 'twill'], f_a11: ['jersey', 'jersey'] };
const P = (body: Body, head: string, wear = head, o: Partial<Person> = {}): Person => ({ body, head, wear, skin: null, hair: null, ...(WEAVE[wear] ? { weave: WEAVE[wear] } : {}), ...o });

/** Everybody has files: a head or a body that is not packed gives way to a finished one of the same kind. */
export function packed(p: Person, seed = 0): Person {
  const has = (n: string) => n in files.piece, h = has('h_' + p.head), w = has('b_' + p.wear); if (h && w) return p; if (p.body === 'b') return h && w ? p : { ...p, head: 'f_a10', wear: 'f_a10', hair: null, dye: {} };
  return { ...p, head: h ? p.head : ['m_a02', 'business_m06', 'business_m05', 'm_a17'][seed % 4], ...(w ? {} : { wear: ['business_m06', 'wood_m01'][(seed >> 2) % 2], weave: undefined }) };
}

/** Heads for the six hairstyles, clothes for the six outfits of the character screen. */
export const HEADS: Record<Body, readonly string[]> = { a: ['business_m06', 'm_a02', 'm_a06', 'medical_m01', 'm_a09', 'm_a15'], b: ['business_f01', 'f_a05', 'f_party02', 'f_a08', 'medical_f01', 'f_a06'] };
export const BODIES: Record<Body, readonly string[]> = { a: ['business_m06', 'm_a16', 'm_a11', 'm_a15', 'm_a07', 'm_a20'], b: ['f_a15', 'f_a17', 'f_a01', 'f_a06', 'business_f01', 'f_a04'] };
/** A person from the numbers of the character screen. */
export function fromLook(l: Look): Person {
  const c = CLOTH[l.colour] ?? CLOTH[1], wear = BODIES[l.body][l.outfit] ?? BODIES[l.body][0], wrap = l.hair === 5;
  return P(l.body, HEADS[l.body][l.hair] ?? HEADS[l.body][1], wear, { skin: SKIN[l.skin] ?? SKIN[3], hair: wrap ? null : HAIR[l.hairColour] ?? HAIR[0], glasses: l.glasses, beard: l.body === 'a' ? [0, .5, .95][l.beard] : 0, dye: { top: c, ...(l.outfit === 0 && l.body === 'a' ? { bottom: l.colour === 2 ? 0x8d8577 : 0x2b3140 } : {}) } });
}
/** The people with a name. */
export const NAMED: Record<Exclude<Who, 'hero' | 'system'>, () => Person> = {
  friend: () => P('a', 'm_a17', 'wood_m01', { tall: 1.01 }),
  hr: () => P('b', 'f_a08', 'business_f04', { tall: 1.01 }),
  agent: () => P('a', 'm_a07', 'm_a07', { tall: 1.03 }),
  instructor: () => P('b', 'f_a06', 'f_a06', { glasses: true, dye: { top: 0x1c5a60, bottom: 0x23282c }, tall: 1.01 }),
  examiner: () => P('a', 'medical_m03', 'business_m06', { skin: 0xb98058, dye: { top: 0xcfd9dc, bottom: 0x1d2836 }, tall: .99 }),
  clerk: () => P('b', 'f_a10', 'f_a10', { skin: 0xd3a27a, tall: .99 }),
  driver: () => P('a', 'm_a15', 'm_a15', { dye: { top: 0xc9d2c4, bottom: 0xc9d2c4 }, tall: .98 }),
  family: () => P('b', 'business_f03', 'f_a11', { skin: 0xb57f58, tall: .96 }),
  flatmate: () => P('a', 'business_m02', 'm_a16', { skin: 0xc99a6c, tall: .97 }),
  guide: () => P('a', 'm_a21', 'm_a21', { tall: 1.02 }),
};
/** People who work in a room of the story and share one name there. */
const STAFF: Record<string, () => Person> = { 'blood-room': () => P('b', 'medical_f01'), 'xray-room': () => P('a', 'medical_m03', 'medical_m03', { skin: 0xc48a62 }), 'medical-hall': () => P('b', 'medical_f02') };
/** Guests who are asked for by name, see Cast.person. */
export const GUESTS = {
  sheikh: () => P('a', 'm_a19', 'm_a19', { tall: 1.02 }),
  star: () => P('a', 'medical_m01', 'm_a07', { skin: 0xb9825a, hair: 0x1c1714, dye: { top: 0x15171c, inner: 0xeceae4, bottom: 0x15171c }, tall: 1.02 }),
};
export const whoIs = (m: Pick<CastMember, 'who' | 'seed' | 'pose'>, look: Look, room?: string): Person => m.who === 'hero' || m.who === 'system' ? fromLook(look) : m.who === 'extra' ? fromSeed(m.seed ?? 1, m.pose) : m.who === 'clerk' && room && STAFF[room] ? STAFF[room]() : NAMED[m.who]();

export const rng = (s: number) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** Poses of an evening out: nobody comes in work clothes. */
const OUT: Pose[] = ['dance1', 'dance2', 'dance3', 'dance4', 'dj', 'bar', 'floor', 'floortalk', 'cup', 'photo', 'lounge'];
const SHIRT = [0xeef0ea, 0x9fb6cc, 0x24406e, 0x5a2f35, 0x2e3a34, 0xd8cdb8, 0x7d97b5, 0x1d2126], TROUSER = [0x2b3140, 0x4b5058, 0x8d8064, 0x1b1d22], TEE = [0xeef0ea, 0x147078, 0x24406e, 0xa8452f, 0x5d6b3c, 0x1d2126, 0x9c4f63], NIGHT = [0x15171c, 0x5a1626, 0x173a4a, 0xeceae4, 0x2b2140, 0x7c5a22];
/** A passer-by. The same seed gives the same person. */
export function fromSeed(seed: number, pose: Pose = 'stand'): Person {
  const out = OUT.includes(pose), party = out && pose !== 'floor' && pose !== 'floortalk' && pose !== 'cup', r = rng(seed * 7919 + 13), pick = <T>(a: readonly T[]) => a[Math.floor(r() * a.length)], k = r(), tall = 1 + (r() * 2 - 1) * .035;
  if (k < .17 && pose !== 'cheer' && !party) return pick([() => P('a', 'm_a21', 'm_a21', { tall }), () => P('a', 'm_a19', 'm_a19', { tall }), () => P('a', 'm_a15', 'm_a15', { tall, dye: { top: pick([0xeeeae0, 0xb9c3cc, 0xc8b48e]), bottom: 0xeeeae0 } })])();
  if (k < .31 && !party) return pick([() => P('b', 'f_a10', 'f_a10', { tall }), () => P('b', 'f_a06', 'f_a06', { tall, dye: { top: pick([0x26282c, 0x4a2b38, 0x23404a, 0x6d5a3c]) } })])();
  if (k < .43 && pose !== 'luggage' && !out) return P('a', pick(['construction_m08', 'construction_m03']), pick(['construction_m07', 'construction_m08']), { tall });
  if (r() < .55) {
    const head = pick(['business_m05', 'business_m06', 'm_a17', 'm_a07', 'm_a10', 'business_m02', 'm_a02', 'm_a12', 'm_a04', 'm_a03', 'm_a08', 'wood_m01', 'medical_m01']), wear = party ? pick(['business_m06', 'm_a07', 'm_a11', 'business_m01', 'm_a08']) : pose === 'luggage' ? pick(['m_a16', 'm_a20', 'm_a17']) : pick(['business_m06', 'business_m06', 'm_a16', 'm_a11', 'm_a07', 'm_a02', 'm_a20', 'wood_m01', 'business_m01', 'business_m03', 'm_a12', 'm_a08', 'm_a17']);
    const dye: Dyes = wear === 'business_m06' || wear === 'm_a11' || wear === 'm_a08' ? { top: pick(party ? NIGHT : SHIRT), bottom: pick(TROUSER) } : wear === 'm_a16' || wear === 'm_a20' || wear === 'm_a02' ? { top: pick(TEE) } : wear === 'm_a07' && party ? { top: pick(NIGHT) } : {}; return P('a', head, wear, { tall, dye, glasses: r() < .12 });
  }
  const head = pick(['f_a08', 'f_a05', 'f_party02', 'medical_f01', 'business_f01', 'business_f04', 'f_a15', 'f_a03', 'f_a07']), wear = party ? pick(['f_party02', 'f_a03', 'f_a11', 'f_a11']) : pose === 'luggage' ? pick(['f_a17', 'f_a04', 'f_a01']) : pick(['f_a15', 'f_a17', 'f_a01', 'business_f04', 'business_f01', 'business_f03', 'f_a08', 'f_a14', 'f_a05', 'f_a11']);
  const dye: Dyes = party && wear !== 'f_party02' ? { top: pick(NIGHT), ...(wear === 'f_a11' ? { bottom: 0x15171c } : {}) } : ['f_a15', 'f_a17', 'f_a01', 'f_a14'].includes(wear) ? { top: pick(TEE) } : {}; return P('b', head, wear, { tall, dye, glasses: r() < .12 });
}
