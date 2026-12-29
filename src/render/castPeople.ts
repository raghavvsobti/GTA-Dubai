/** Who the people are: a head and a body from the avatars of Microsoft Rocketbox (see docs/CHARACTERS.md), and colours for skin, hair and clothes. No real person, company or authority. */
import type { CastMember, Look, Pose, Who } from '../game/story/types';
import type { Weave } from './castMaterials';

export type Body = 'a' | 'b';
/** Colours behind the numbers of a Look, the same as in src/ui/story/Face.tsx. */
/** black with brown in it: the forms of the hero's hair stay readable in the shade */ const SOFT_BLACK = 0x271d18;
export const SKIN = [0xf0c9a4, 0xdfae82, 0xc98f62, 0xad7348, 0x8a5634, 0x653c26], HAIR = [0x17181b, 0x3a2619, 0x6e3a22, 0x8d8f90], CLOTH = [0xeef0ea, 0x147078, 0x24406e, 0xa8452f, 0xd39a2d, 0x5d6b3c];
/** Colours of parts of the clothes. A part that is missing keeps the colour of the picture. */
export interface Dyes { top?: number; bottom?: number; shoes?: number; inner?: number; /** a long skirt over the shoes */ extra?: number }
export interface Person { body: Body; /** names of the files h_<head> and b_<wear> */ head: string; wear: string; /** colour of the cheeks, null = as in the picture */ skin: number | null; hair: number | null; /** 0..1, stubble to a full beard */ beard?: number; dye?: Dyes; weave?: [Weave, Weave]; /** smooth cloth with a soft shine */ satin?: boolean; glasses?: boolean; tall?: number; /** how friendly the face is at rest, 0..1 */ smile?: number }

/** Threads of the clothes, top and bottom. */
const WEAVE: Record<string, [Weave, Weave]> = { business_m06: ['poplin', 'twill'], wood_m01: ['denim', 'denim'], m_a07: ['twill', 'denim'], m_a20: ['jersey', 'denim'], m_a17: ['jersey', 'denim'], m_a16: ['jersey', 'denim'], m_a11: ['poplin', 'denim'], m_a02: ['jersey', 'twill'], m_a12: ['denim', 'denim'], f_a17: ['jersey', 'denim'], f_a01: ['poplin', 'denim'], f_a05: ['twill', 'denim'], f_a08: ['jersey', 'denim'], f_a14: ['jersey', 'denim'], f_a04: ['twill', 'twill'], business_f01: ['twill', 'twill'], business_f03: ['twill', 'twill'], business_f04: ['twill', 'twill'], business_m01: ['twill', 'twill'], business_m02: ['twill', 'twill'], business_m03: ['twill', 'twill'], f_a11: ['jersey', 'jersey'], hero: ['denim', 'denim'], hero2: ['twill', 'denim'] };
const P = (body: Body, head: string, wear = head, o: Partial<Person> = {}): Person => ({ body, head, wear, skin: null, hair: null, ...(WEAVE[wear] ? { weave: WEAVE[wear] } : {}), ...o });

/** Heads for the hairstyles, clothes for the outfits of the character screen. The last two are for body a: the figures of the hero, pipeline/blender/people_hero.py and people_hero2.py. */
export const HEADS: Record<Body, readonly string[]> = { a: ['business_m05', 'business_m06', 'm_a06', 'm_a02', 'm_a09', 'm_a15', 'hero', 'hero2'], b: ['business_f01', 'f_a05', 'f_party_02', 'f_a08', 'medical_f01', 'f_a06'] };
export const BODIES: Record<Body, readonly string[]> = { a: ['business_m06', 'm_a16', 'm_a11', 'm_a15', 'm_a07', 'm_a20', 'hero', 'hero2'], b: ['f_a01', 'f_a08', 'f_a17', 'f_a14', 'f_a05', 'f_a04'] };
/** The body with the figure of a model. Its legs are longer and its shoulders wider than the skeleton of body a, so it brings its own. LEG = how much longer thigh and shin are, RISE = metres that the hips stand higher, WIDE = metres on each side. */
export const HERO = 'hero', RISE = .046, WIDE = .013;
/** The second figure, a man who trains, in an open overshirt. Its shoulders are wider still, and four more bones move the tail of the shirt: TAIL = name, place at rest in metres. They hang on the hips and rest still until somebody turns them. */
export const HERO2 = 'hero2', WIDE2 = .020, /** its upper arms hang this much further out, radians */ SWING = 6 * Math.PI / 180, TAIL: readonly (readonly [string, number, number, number])[] = [['cloth_frontL', .09, .96, .09], ['cloth_frontR', -.09, .96, .09], ['cloth_backL', .08, .96, -.11], ['cloth_backR', -.08, .96, -.11]];
/** One of the figures that were made for the player. */ export const own = (n: string) => n === HERO || n === HERO2;
/** A person from the numbers of the character screen. */
export function fromLook(l: Look): Person {
  const c = CLOTH[l.colour] ?? CLOTH[1], wear = BODIES[l.body][l.outfit] ?? BODIES[l.body][4], wrap = l.hair === 5;
  return P(l.body, HEADS[l.body][l.hair] ?? HEADS[l.body][1], wear, { skin: SKIN[l.skin] ?? SKIN[3], hair: wrap || l.body === 'a' && l.hair === 7 && !l.hairColour /* black as it grows on this head */ ? null : l.body === 'a' && l.hair === 6 && !l.hairColour ? SOFT_BLACK : HAIR[l.hairColour] ?? HAIR[0], glasses: l.glasses, beard: l.body === 'a' && l.hair < 6 /* the others have theirs in the model */ ? [0, .5, .95][l.beard] : 0, dye: wear === HERO ? /* navy is the blue of the jacket itself */ l.colour === 2 ? {} : { top: c } : wear === HERO2 ? /* olive is the cloth itself */ l.colour === 5 ? {} : { top: c } : { top: c, ...(l.outfit === 0 && l.body === 'a' ? { bottom: l.colour === 2 ? 0x8d8577 : 0x2b3140 } : {}) } });
}
/** Millimetres that glasses move forward on a face, so that the rims stand clear of cheeks and brows. */
export const SPECS: Record<string, number> = { business_f01: 12, business_f04: 8, business_m05: 12, business_m06: 16, construction_m03: 10, construction_m08: 12, f_a03: 7, f_a05: 8, f_a06: 11, f_a07: 9, f_a08: 9, f_a10: 10, f_a15: 12, f_party_02: 8, guest_msheikh: 22, m_a02: 12, m_a03: 14, m_a04: 15, m_a06: 9, m_a07: 13, m_a08: 20, m_a09: 6, m_a10: 8, m_a12: 10, m_a15: 16, m_a17: 11, m_a19: 22, m_a21: 13, hero: 16, hero2: 16, medical_f01: 4, medical_f02: 8, medical_m01: 11, wood_m01: 11 };
/** Deep black with a soft shine. */
const ABAYA: Partial<Person> = { satin: true, dye: { top: 0x121216, bottom: 0x121216 } };
/** The people with a name. */
export const NAMED: Record<Exclude<Who, 'hero' | 'system'>, () => Person> = {
  friend: () => P('a', 'm_a17', 'wood_m01', { tall: 1.01, smile: .85 }),
  hr: () => P('b', 'business_f04', 'business_f03', { dye: { top: 0xd6c4a6, bottom: 0xece4d6, inner: 0xf2efe8 }, tall: 1.01, smile: .85 }),
  agent: () => P('a', 'm_a07', 'm_a07', { tall: 1.03 }),
  instructor: () => P('b', 'f_a06', 'f_a06', { glasses: true, dye: { top: 0x1c5a60, bottom: 0x23282c }, tall: 1.01 }),
  examiner: () => P('a', 'business_m05', 'business_m06', { skin: 0xa9744e, dye: { top: 0xcfd9dc, bottom: 0x1d2836 }, tall: .99 }),
  clerk: () => P('b', 'f_a10', 'f_a10', { skin: 0xd3a27a, tall: .99, smile: .36, ...ABAYA }),
  driver: () => P('a', 'm_a15', 'm_a15', { dye: { top: 0xc9d2c4, bottom: 0xc9d2c4 }, tall: .98 }),
  family: () => P('b', 'f_a07', 'f_a01', { skin: 0xb57f58, hair: 0x2a1c15, dye: { top: 0xc9857a, bottom: 0xe6dccb }, tall: .96 }),
  flatmate: () => P('a', 'm_a08', 'm_a16', { skin: 0xc4946a, hair: 0x2a1c15, tall: .97 }),
  guide: () => P('a', 'm_a21', 'm_a21', { tall: 1.02 }),
  rival: () => P('b', 'f_a03', 'f_a05', { skin: 0xc08a60, hair: 0x1a1411, dye: { top: 0xe2611c, inner: 0xf4efe2, bottom: 0x24303a }, tall: 1.01, smile: .7 }),
  elder: () => P('a', 'm_a19', 'm_a19', { tall: .96, smile: .7 }),
  auntie: () => P('b', 'f_a10', 'f_a10', { skin: 0xc08a62, satin: true, dye: { top: 0x3a1f33, bottom: 0x3a1f33 }, tall: .94, smile: .85 }),
};
/** People who work in a room of the story and share one name there. */
const STAFF: Record<string, () => Person> = { 'blood-room': () => P('b', 'medical_f01', 'medical_f01', { smile: .75 }), 'xray-room': () => P('a', 'm_a12', 'medical_m03', { smile: .36 }), 'medical-hall': () => P('b', 'medical_f02', 'medical_f02', { smile: .7 }) };
/** Guests who are asked for by name, see Cast.person. */
export const GUESTS = {
  sheikh: () => P('a', 'guest_msheikh', 'guest_msheikh', { tall: 1.03 }),
  star: () => P('a', 'medical_m01', 'm_a07', { skin: 0xb9825a, hair: 0x1c1714, dye: { top: 0x15171c, inner: 0xeceae4, bottom: 0x15171c, shoes: 0x141414 }, tall: 1.02, smile: .7 }),
  lady: () => P('b', 'f_a15', 'guest_fstar', { skin: 0xd2a07c, hair: 0x20140f, satin: true, dye: { top: 0x5a1220, extra: 0x5a1220, shoes: 0x9a7b45 }, tall: 1.05, smile: .6 }),
};
/** Guests of an evening, by the number of a person in a room. */
const EVENING: Record<string, Record<number, keyof typeof GUESTS>> = { club: { 121: 'sheikh', 133: 'star', 24: 'lady' } };
export const whoIs = (m: Pick<CastMember, 'who' | 'seed' | 'pose'>, look: Look, room?: string): Person => m.who === 'hero' || m.who === 'system' ? fromLook(look) : m.who === 'extra' ? EVENING[room ?? '']?.[m.seed ?? 1] ? GUESTS[EVENING[room!][m.seed!]]() : fromSeed(m.seed ?? 1, m.pose) : m.who === 'clerk' && room && STAFF[room] ? STAFF[room]() : NAMED[m.who]();

export const rng = (s: number) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** Poses of an evening out: nobody comes in work clothes. */
const OUT: Pose[] = ['dance1', 'dance2', 'dance3', 'dance4', 'dj', 'bar', 'floor', 'floortalk', 'cup', 'photo', 'lounge'];
const SHIRT = [0xeef0ea, 0x9fb6cc, 0xd8cdb8, 0xb9c7b6, 0x24406e, 0xe2c9b8, 0x7d97b5, 0x5a2f35], LINEN = [0xe9e2d2, 0xd3c2a4, 0xb9aa8c, 0x8d8064, 0x4b5058, 0x2b3140], TEE = [0xeef0ea, 0x147078, 0xb9c7cc, 0xa8452f, 0x8b9a78, 0xd9c39a, 0x9c4f63], NIGHT = [0x15171c, 0x5a1626, 0x173a4a, 0xeceae4, 0x2b2140, 0x7c5a22];
/** Heads of the passers-by. The people with a name keep their own. */
const MEN = ['m_a10', 'm_a02', 'm_a04', 'm_a03', 'wood_m01', 'm_a06', 'm_a09'], WOMEN = ['f_a05', 'f_party_02', 'business_f01', 'business_f04', 'f_a03'];
/** Light cloth for hot days: blouses, blazers and suits of the women. */
const BLOUSE = [0xf0ede6, 0xbcd3cf, 0xe0b3a6, 0xa9bccd, 0xe4d3a2, 0xb7c3a4, 0xb5664e, 0xd7c6dc], BLAZER = [0xe6d6c2, 0xd9c7a8, 0xc6d0d2, 0xe4c3b7, 0xf0ece2, 0x3c4a5c], PALE = [0xefe8da, 0xe2d6c0, 0xd3c2a4, 0x9aa7b2];
/** A passer-by. The same seed gives the same person. */
export function fromSeed(seed: number, pose: Pose = 'stand'): Person {
  const out = OUT.includes(pose), party = out && pose !== 'floor' && pose !== 'floortalk' && pose !== 'cup', r = rng(seed * 7919 + 13), pick = <T>(a: readonly T[]) => a[Math.floor(r() * a.length)], k = r(), tall = 1 + (r() * 2 - 1) * .035;
  if (k < .17 && pose !== 'cheer' && !party) return pick([() => P('a', 'm_a21', 'm_a21', { tall }), () => P('a', 'm_a19', 'm_a19', { tall }), () => P('a', 'm_a15', 'm_a15', { tall, dye: { top: pick([0xeeeae0, 0xb9c3cc, 0xc8b48e]), bottom: 0xeeeae0 } })])();
  if (k < .31 && !party) return pick([() => P('b', 'f_a10', 'f_a10', { tall, ...ABAYA }), () => P('b', 'f_a06', 'f_a06', { tall, dye: { top: pick([0x26282c, 0x4a2b38, 0x23404a, 0x6d5a3c]) } })])();
  if (k < .43 && pose !== 'luggage' && !out) return P('a', pick(['construction_m08', 'construction_m03']), pick(['construction_m07', 'construction_m08']), { tall });
  if (r() < .55) {
    const head = pick(MEN), wear = party ? pick(['business_m06', 'm_a07', 'm_a11', 'business_m01', 'm_a08']) : pose === 'luggage' ? pick(['m_a16', 'm_a11', 'm_a17']) : pick(['business_m06', 'business_m06', 'm_a16', 'm_a11', 'm_a11', 'm_a07', 'm_a08', 'm_a08', 'wood_m01', 'business_m01', 'business_m03', 'm_a17']);
    const dye: Dyes = wear === 'business_m06' || wear === 'm_a11' || wear === 'm_a08' ? { top: pick(party ? NIGHT : SHIRT), bottom: pick(LINEN) } : wear === 'm_a16' || wear === 'm_a20' || wear === 'm_a02' ? { top: pick(TEE) } : wear === 'm_a07' && party ? { top: pick(NIGHT) } : {}; return P('a', head, wear, { tall, dye, glasses: r() < .12 });
  }
  const head = pick(WOMEN), wear = party ? pick(['f_party_02', 'f_a03', 'f_a03']) : pose === 'luggage' ? pick(['f_a17', 'f_a01', 'f_a08']) : pick(['f_a01', 'f_a01', 'f_a05', 'f_a05', 'f_a08', 'f_a17', 'business_f01', 'business_f03', 'business_f03', 'business_f04']), jeans = r() < .45;
  const dye: Dyes = party ? wear === 'f_a03' ? { top: pick(NIGHT) } : {} : wear === 'business_f03' || wear === 'business_f04' ? { top: pick(BLAZER), bottom: pick(PALE), inner: 0xf2efe8 } : wear === 'f_a05' ? { top: pick(BLAZER), inner: pick([0xf4f2ec, 0xc9d6de]), ...(jeans ? {} : { bottom: pick(PALE) }) } : wear === 'business_f01' ? {} : { top: pick(wear === 'f_a01' ? BLOUSE : TEE), ...(jeans ? {} : { bottom: pick(PALE) }) };
  if (wear === 'business_f04') dye.bottom = dye.top; return P('b', head, wear, { tall, dye, glasses: r() < .12 });
}
