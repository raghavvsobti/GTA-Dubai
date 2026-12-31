import type { ComponentChildren } from 'preact';
import { useEffect, useId } from 'preact/hooks';
import { keep, photo, photos, place } from '../../core/photos';
import { LOOK, type Look, type Who } from '../../game/story/types';
import { useStore, useUi } from '../ctx';
import { Glyph } from './parts';
import { nameOf } from './words';

/** Colours behind the numbers of a Look. The 3D figure uses the same order. */
export const SKIN = ['#f0c9a4', '#dfae82', '#c98f62', '#ad7348', '#8a5634', '#653c26'], HAIR = ['#17181b', '#3a2619', '#6e3a22', '#8d8f90'], CLOTH = ['#eef0ea', '#147078', '#24406e', '#a8452f', '#d39a2d', '#5d6b3c'];

/** What a portrait needs beyond a Look. */
interface Person { look: Look; back: string; cloth?: string; cap?: string; scarf?: string; tash?: boolean; badge?: boolean; lanyard?: string; tie?: string; drape?: string; rings?: boolean; brow?: string }
const L = (o: Partial<Look>): Look => ({ body: 'a', skin: 3, hair: 1, hairColour: 0, beard: 0, outfit: 0, colour: 1, glasses: false, ...o });
export const CAST: Record<Exclude<Who, 'hero' | 'system'>, Person> = {
  friend: { look: L({ skin: 3, hair: 1, beard: 2, outfit: 4, colour: 4 }), back: '#8cc0ba' },
  hr: { look: L({ body: 'b', skin: 2, hair: 3, hairColour: 1, outfit: 4, colour: 2 }), back: '#e3c998', lanyard: '#f5a623', rings: true },
  agent: { look: L({ skin: 1, hair: 1, hairColour: 1, beard: 1, outfit: 4, colour: 5 }), back: '#d9ddd2', tie: '#a8452f' },
  instructor: { look: L({ body: 'b', skin: 2, hair: 5, outfit: 4, colour: 1, glasses: true }), back: '#f0c078', scarf: '#d9c39a', badge: true },
  examiner: { look: L({ skin: 3, hair: 0, hairColour: 3, outfit: 0, colour: 2 }), back: '#c6d3d4', cloth: '#1d3142', cap: '#1d3142', tash: true, badge: true, brow: '#c3c8c8' },
  clerk: { look: L({ body: 'b', skin: 1, hair: 4, outfit: 0, colour: 0 }), back: '#6fa7a4', lanyard: '#147078' },
  driver: { look: L({ skin: 4, hair: 0, outfit: 2, colour: 0 }), back: '#cf8a5e', cloth: '#cfd9cf', tash: true, badge: true },
  family: { look: L({ body: 'b', skin: 3, hair: 4, hairColour: 3, outfit: 3, colour: 3 }), back: '#e7d3b0', drape: '#d39a2d', rings: true },
  flatmate: { look: L({ skin: 1, hair: 2, outfit: 1, colour: 1 }), back: '#a9c9dc' },
  guide: { look: L({ skin: 2, hair: 0, beard: 2, outfit: 2, colour: 5 }), back: '#e0b070' },
  rival: { look: L({ body: 'b', skin: 2, hair: 3, outfit: 4, colour: 3 }), back: '#f0a35e', rings: true },
  elder: { look: L({ skin: 3, hair: 0, hairColour: 3, beard: 2, outfit: 2, colour: 0 }), back: '#cfc09a', brow: '#c3c8c8' },
  auntie: { look: L({ body: 'b', skin: 2, hair: 4, hairColour: 3, outfit: 3, colour: 3 }), back: '#c7a9bd', rings: true },
};
/** The colour behind a person, also for the name in a chat list. */
export const backOf = (who: Who) => who === 'hero' ? '#f3d59b' : who === 'system' ? '#0b2a33' : CAST[who].back;

const HEAD = { a: 'M28.5 40C28.5 25 37 17 50 17S71.5 25 71.5 40V50C71.5 63 61 73.5 50 73.5S28.5 63 28.5 50Z', b: 'M29.5 40C29.5 25 38 17 50 17S70.5 25 70.5 40V48C70.5 61 58 74 50 74S29.5 61 29.5 48Z' };
const CURLS: [x: number, y: number, r: number][] = [[30, 34, 7.5], [34, 24, 8], [42, 17, 8.5], [52, 14, 9], [61, 18, 8.5], [68, 25, 8], [70.5, 34, 7], [45, 26, 6], [56, 26, 6]];

/** Hair in front of the face. */
const FRONT: ComponentChildren[] = [
  <path d="M27.5 43C25.5 23 36 13 50 13S74.5 23 72.5 43C71 36 69.5 32 66 28.5C58 25 42 25 34 28.5C30.5 32 29 36 27.5 43Z" />,
  <path d="M27 44C22 22 33 8 53 8C70 8 78 21 73 44C72 37 70 33 66.5 30C56 31.5 46 28 40 21.5C38 29 31 34 27 44Z" />,
  <g>{CURLS.map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} />)}<path d="M27 44C26 36 28 30 33 26L31 38ZM73 44C74 36 72 30 67 26L69 38Z" /></g>,
  <path d="M26.5 52C22 26 34 11 50 11S78 26 73.5 52C72 40 65 31 52 19C41 31 29 38 26.5 52Z" />,
  <path d="M27.5 43C25 23 36 12 50 12S75 23 72.5 43C69 32 61 24.5 50 24.5S31 32 27.5 43Z" />,
  null,
  <path d="M28 45C26.5 38 27 33 29 29C24.5 19 33 6 49 5C66 3 78 12 73.5 28C74 33 73.5 38 72 45C71.4 38 70 33.5 67.5 29.5C61 24 53 22.5 46 24.5C40 26 35 27.5 32.5 30C30 34 28.6 38 28 45Z" />,
  <path d="M28 44C27 38 27.4 34 29.5 30C27 20 36 9 50 8C64 7 76 15 72.8 29C73.6 34 73.2 38 72 44C71.4 38 70 34 67.6 30C62 25.5 54 24 47 25.5C41 26.8 35.5 28.2 32.4 31C30 35 28.8 38 28 44ZM35 13C40 6.5 52 4.5 60 7.5C52 7 43 9 35 13Z" />,
];
/** Hair behind the head. */
const BACK: ComponentChildren[] = [null, null, null, <path d="M25 44C19 19 33 8 50 8S81 19 75 44C75 62 80 74 77 88H23C20 74 25 62 25 44Z" />, <circle cx="50" cy="9.5" r="9" />, null, null, null];

const darker = (o = .16) => ({ fill: '#0b1f27', opacity: o });

/** Shoulders and clothes. */
function Clothes({ look, main, tee = '#f4f5f0' }: { look: Look; main: string; tee?: string }) {
  const body = 'M6 102C7 86 20 80.5 38 77L50 84L62 77C80 80.5 93 86 94 102Z', light = look.colour === 0 && main === CLOTH[0], line = light ? '#9fb0ac' : '#0b1f27';
  switch (look.outfit) {
    case 0: return <><path d={body} fill={main} /><path d="M38 76L50 86L43.5 93L33 79ZM62 76L50 86L56.5 93L67 79Z" fill={main} stroke={line} stroke-opacity=".35" /><path d="M50 87V102" stroke={line} stroke-opacity=".35" stroke-width="1.2" /></>;
    case 1: return <><path d={body} fill={main} /><path d="M37.5 77C40 87 60 87 62.5 77" fill="none" stroke={line} stroke-opacity=".3" stroke-width="2.5" /></>;
    case 2: return <><path d={body} fill={main} /><path d="M37 76.5L50 85L45 91L33.5 80.5ZM63 76.5L50 85L55 91L66.5 80.5Z" fill={light ? CLOTH[1] : '#f4f5f0'} opacity=".9" /><path d="M50 86V97" stroke={line} stroke-opacity=".4" stroke-width="1.5" /></>;
    case 3: return <><path d={body} fill={main} /><path d="M39 75C41 82 59 82 61 75L63 79C60 87 40 87 37 79Z" fill={main} stroke={line} stroke-opacity=".35" /><path d="M47 86H53V102H47Z" fill="#f0d79f" /><g fill={line} opacity=".6"><circle cx="50" cy="91" r="1" /><circle cx="50" cy="97" r="1" /></g></>;
    case 4: return <><path d={body} fill={tee} /><path d="M40 77L50 86L46 91L36.5 80ZM60 77L50 86L54 91L63.5 80Z" fill={tee} stroke="#0b1f27" stroke-opacity=".25" /><path d="M6 102C7 86 20 80.5 36 77.5L46 102ZM94 102C93 86 80 80.5 64 77.5L54 102Z" fill={main} /><path d="M36 77.5L46 102L39 95L34 90L37 88L30 80ZM64 77.5L54 102L61 95L66 90L63 88L70 80Z" fill={line} opacity=".22" /></>;
    case 6: { const blue = look.colour === 2 ? '#3f6690' : main; return <><path d={body} fill="#c3c6c9" /><path d="M38 78C41 86 59 86 62 78" fill="none" stroke="#0b1f27" stroke-opacity=".3" stroke-width="2" /><path d="M6 102C7 86 20 80.5 36 77.5L42 102ZM94 102C93 86 80 80.5 64 77.5L58 102Z" fill={blue} /><path d="M36 77L43 86L36 95L27 80ZM64 77L57 86L64 95L73 80Z" fill={blue} stroke={line} stroke-opacity=".4" /><path d="M18 93H31V102M82 93H69V102M39.5 92L42 102M60.5 92L58 102" fill="none" stroke="#e7c48a" stroke-opacity=".8" stroke-width="1" stroke-dasharray="2 1.4" /></>; }
    case 7: return <><path d={body} fill="#dcdad4" /><path d="M38 77.5C41 86.5 59 86.5 62 77.5" fill="none" stroke="#0b1f27" stroke-opacity=".25" stroke-width="2" /><path d="M6 102C7 86 20 80.5 36 77.5L40 102ZM94 102C93 86 80 80.5 64 77.5L60 102Z" fill={main} /><path d="M36 76.5L41 84L33 91L26 80ZM64 76.5L59 84L67 91L74 80Z" fill={main} stroke={line} stroke-opacity=".45" /><path d="M17 93H31V102M69 102V93H83M17 96.5L24 98L31 96.5M69 96.5L76 98L83 96.5" fill="none" stroke={line} stroke-opacity=".45" stroke-width="1.1" /></>;
    default: return <><path d={body} fill={main} /><path d="M29 82C32 70 68 70 71 82C66 92 34 92 29 82Z" fill={main} stroke={line} stroke-opacity=".35" /><path d="M36 79C40 88 60 88 64 79" fill={line} opacity=".25" /><path d="M43 87V98M57 87V98" stroke={light ? CLOTH[1] : '#f4f5f0'} stroke-width="1.6" stroke-linecap="round" /></>;
  }
}

/** The picture of the 3D model. The drawing below stands in while there is none. */
function Art({ p, who }: { p: Person; who?: Who }) {
  useStore(photos); useStore(place); const mine = who === undefined || who === 'hero', key = mine ? JSON.stringify(p.look) : who, url = photo(key); useEffect(() => { if (who === 'hero' && url?.startsWith('data:')) keep(key); }, [url]);
  return url ? <image href={url} width="100" height="100" /> : <Drawing p={p} />;
}
function Drawing({ p }: { p: Person }) {
  const id = useId(), { look } = p, skin = SKIN[look.skin], hair = HAIR[look.hairColour], main = p.cloth ?? CLOTH[look.colour], b = look.body === 'b', covered = look.hair === 5, scarf = p.scarf ?? main, veil = covered && b, brow = p.brow ?? (look.hairColour === 3 ? '#6f7172' : hair), dark = look.skin > 3 ? '#1d0f0a' : '#2a1812', lip = b || look.beard === 2 ? ['#c0685c', '#b25a4c', '#a34e40', '#8c4034', '#74332a', '#5a2620'][look.skin] : dark;
  return <>
    <g fill={hair}>{BACK[look.hair]}</g>
    {veil && <path d="M50 7C27 7 20 25 22 47C23 66 26 80 17 94H83C74 80 77 66 78 47C80 25 73 7 50 7Z" fill={scarf} />}
    <Clothes look={look} main={main} />
    <path d="M40 62H60V76C60 82 50 86.5 50 86.5S40 82 40 76Z" fill={skin} /><path d="M40 68C45 76 55 76 60 68V75C56 79 46 79 40 72Z" {...darker(.2)} />
    {!veil && <g fill={skin}><ellipse cx="28" cy="47" rx="4" ry="6" /><ellipse cx="72" cy="47" rx="4" ry="6" /></g>}
    {p.rings && !veil && <g fill="#f5c542"><circle cx="27.5" cy="55" r="2" /><circle cx="72.5" cy="55" r="2" /></g>}
    <clipPath id={id}><path d={HEAD[look.body]} /></clipPath><path d={HEAD[look.body]} fill={skin} />
    <g clip-path={`url(#${id})`}>
      <path d="M58 10H80V80H50C63 72 66 40 58 10Z" {...darker(.09)} />
      {look.beard === 1 && <path d="M28 49C33 55 34 58 38 57.5C44 54.5 56 54.5 62 57.5C66 58 67 55 72 49V76H28Z" fill={hair} opacity=".3" />}
      {look.beard === 2 && <path d="M28 44C30 53 33 58 37.5 58C43 53.5 57 53.5 62.5 58C67 58 70 53 72 44V77H28Z" fill={hair} />}
    </g>
    {look.beard === 2 && <path d="M43 61C46 60 54 60 57 61C56 66.5 44 66.5 43 61Z" fill={lip} />}
    {(look.beard > 0 || p.tash) && <path d="M39.5 59.5C42 55 47 55 50 56.8C53 55 58 55 60.5 59.5C56 58.8 53 59 50 59.4C47 59 44 58.8 39.5 59.5Z" fill={p.tash ? brow : hair} />}
    <g fill="none" stroke-linecap="round"><path d={b ? 'M35 39.5C38 36.8 42 37 44 38.8M56 38.8C58 37 62 36.8 65 39.5' : 'M34.5 39.5C37.5 36.8 42 37 44.5 39M55.5 39C58 37 62.5 36.8 65.5 39.5'} stroke={brow} stroke-width={b ? 1.8 : 2.6} />
      <path d="M50 46C49.5 49.5 47.8 51.5 48.5 52.8C49.3 53.8 50.8 53.8 51.8 53" stroke={dark} stroke-opacity=".45" stroke-width="1.6" />
      <path d={look.beard === 2 ? 'M44.5 61.2C47 62.4 53 62.4 55.5 61.2' : 'M43 61.8C46.5 65.2 53.5 65.2 57 61.8'} stroke={look.beard === 2 ? '#fff' : lip} stroke-width={b ? 2.6 : 2} />{b && <path d="M35.5 44.5C37 42.3 42 42.3 43.8 45M56.2 45C58 42.3 63 42.3 64.5 44.5" stroke="#0f1416" stroke-width="1.6" />}</g>
    <g fill="#14100e"><ellipse cx="39.8" cy="46" rx="2.3" ry="2.7" /><ellipse cx="60.2" cy="46" rx="2.3" ry="2.7" /></g><g fill="#fff"><circle cx="40.7" cy="45" r=".8" /><circle cx="61.1" cy="45" r=".8" /></g>
    <g fill={hair}>{FRONT[look.hair]}</g>
    {covered && !b && <g><path d="M25.5 38C21 15 34 3.5 50 3.5S79 15 74.5 38C68 28 60 25 50 25S32 28 25.5 38Z" fill={scarf} /><path d="M27 31C36 17 50 12 71 13M26 24C33 14 44 8 60 6.5M50 25C56 20 66 17 75 22M50 25C44 20 35 21 26 33" fill="none" stroke="#0b1f27" stroke-opacity=".28" stroke-width="1.8" stroke-linecap="round" /></g>}
    {veil && <><path d="M28 50C25 26 36 14 50 14S75 26 72 50C71 34 62 24 50 24S29 34 28 50Z" fill={scarf} /><path d="M27.5 48C29 66 41 76.5 50 76.5S71 66 72.5 48C77 62 78 74 84 90C66 100 34 100 16 90C22 74 23 62 27.5 48Z" fill={scarf} /><path d="M29 50C30 65 41 75 50 75S70 65 71 50M34 79C46 87 62 86 76 74M27 88C44 97 62 95 80 84" fill="none" stroke="#0b1f27" stroke-opacity=".2" stroke-width="1.6" stroke-linecap="round" /></>}
    {p.cap && <><path d="M25 32C22 12 36 6 50 6S78 12 75 32C66 27.5 34 27.5 25 32Z" fill={p.cap} /><path d="M24 33C34 25.5 66 25.5 76 33C74 37.5 66 35.5 50 35.5S26 37.5 24 33Z" fill="#0b1720" /><path d="M46 13h8v6l-4 4-4-4z" fill="#d9c39a" /></>}
    {look.glasses && <g fill="rgb(255 255 255 / .22)" stroke="#1b2529" stroke-width="2"><rect x="31.5" y="39.5" width="16" height="12.5" rx="5" /><rect x="52.5" y="39.5" width="16" height="12.5" rx="5" /><path d="M47.5 44.5C49 43.3 51 43.3 52.5 44.5M31.5 44L28 43M68.5 44L72 43" fill="none" /></g>}
    {p.lanyard && <path d="M35 79L47 102M65 79L53 102" stroke={p.lanyard} stroke-width="2.6" fill="none" />}
    {p.tie && <path d="M47.5 86.5H52.5L51.8 90L54 102H46L48.2 90Z" fill={p.tie} />}
    {p.drape && <path d="M62 77C78 80 93 86 94 102H40C52 98 60 90 62 77Z" fill={p.drape} opacity=".95" />}
    {p.badge && <><rect x="68" y="90" width="13" height="4.5" rx="1" fill="#fbfcf8" /><path d="M70 92.2H79" stroke="#0b2a33" stroke-opacity=".6" /></>}
  </>;
}

interface FaceProps { who: Who; look?: Look; /** size in rem */ size?: number; name?: string; /** the name is not written next to it */ alone?: boolean; back?: string }
/** A portrait. The hero comes from the player's own look. */
export function Face({ who, look, size = 3, name, alone, back }: FaceProps) {
  const { lang } = useUi(), label = alone ? { role: 'img' as const, 'aria-label': nameOf(who, lang, name) } : { 'aria-hidden': 'true' as const }, box = { width: `${size}rem`, height: `${size}rem`, background: back ?? backOf(who) };
  if (who === 'system') return <span class="st-face st-face-sms" style={box} {...label}><Glyph n="sms" size={24} /></span>;
  return <span class="st-face" style={box} {...label}><svg viewBox="0 0 100 100" aria-hidden="true"><Art who={who} p={who === 'hero' ? { look: look ?? LOOK, back: '' } : CAST[who]} /></svg></span>;
}
/** The portrait of a person without a frame, for documents and cards. */
export const Bust = ({ look }: { look?: Look }) => <Art p={{ look: look ?? LOOK, back: '' }} />;
/** Clothes on their own, for the wardrobe. */
export const Garment = ({ look }: { look: Look }) => <svg viewBox="4 66 92 36" aria-hidden="true"><path d="M40 62H60V76C60 82 50 86.5 50 86.5S40 82 40 76Z" fill={SKIN[look.skin]} /><Clothes look={look} main={CLOTH[look.colour]} /></svg>;
