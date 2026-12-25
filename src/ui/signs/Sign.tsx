import type { ComponentChildren } from 'preact';
import type { SignId } from '../../game/theory/pictures';

/** UAE traffic signs, drawn on a 120 unit grid. Signs never mirror. */
const RED = '#c1121f', BLUE = '#0b4ea2', INK = '#111416', PAINT = '#fbfcf8', GREEN = '#0a6b3d', BROWN = '#6b3f1d';
const line = { fill: 'none', stroke: INK, 'stroke-width': 7, 'stroke-linecap': 'butt', 'stroke-linejoin': 'round' } as const, white = { ...line, stroke: PAINT, 'stroke-width': 9 } as const;
const Tri = ({ children }: { children?: ComponentChildren }) => <><path d="M60 9L113 101H7z" fill={RED} stroke={RED} stroke-width="8" stroke-linejoin="round" /><path d="M60 27L97 92H23z" fill={PAINT} stroke={PAINT} stroke-width="3" stroke-linejoin="round" />{children}</>;
const Ring = ({ children, bar }: { children?: ComponentChildren; bar?: boolean }) => <><circle cx="60" cy="60" r="55" fill={RED} /><circle cx="60" cy="60" r="43" fill={PAINT} />{children}{bar && <path d="M29.5 29.5L90.5 90.5" stroke={RED} stroke-width="10" />}</>;
const Disc = ({ children }: { children?: ComponentChildren }) => <><circle cx="60" cy="60" r="55" fill={PAINT} /><circle cx="60" cy="60" r="52" fill={BLUE} />{children}</>;
const Board = ({ children, fill = BLUE }: { children?: ComponentChildren; fill?: string }) => <><rect x="8" y="8" width="104" height="104" rx="10" fill={PAINT} /><rect x="12" y="12" width="96" height="96" rx="7" fill={fill} />{children}</>;
/** Arrow head: the tip is at x, y. a = degrees clockwise from up. */
const Tip = ({ x, y, a = 0, s = 1, c = INK }: { x: number; y: number; a?: number; s?: number; c?: string }) => <path d="M0 0L11 17H-11z" fill={c} transform={`translate(${x} ${y}) rotate(${a}) scale(${s})`} />;
const T = ({ x = 60, y, s, c = INK, children, font = 'Arial, "Liberation Sans", sans-serif' }: { x?: number; y: number; s: number; c?: string; children: ComponentChildren; font?: string }) => <text x={x} y={y} font-size={s} font-family={font} font-weight="700" text-anchor="middle" fill={c} style="direction:ltr;unicode-bidi:plaintext">{children}</text>;
/** A person in mid step. The feet are at 0, 0, the height is 40. */
const Walker = ({ x, y, s = 1, c = INK, flip }: { x: number; y: number; s?: number; c?: string; flip?: boolean }) => <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`} fill="none" stroke={c} stroke-linecap="round" stroke-linejoin="round"><circle cx="1" cy="-36" r="4.6" fill={c} stroke="none" /><path d="M0-29L-1-16" stroke-width="7" /><path d="M-1-15L6-8 8 0M-1-15L-4-7-10-1" stroke-width="4.2" /><path d="M0-28L8-22 11-17M0-28L-7-22-9-16" stroke-width="3.4" /></g>;
const Car = ({ x, y, c = INK, s = 1 }: { x: number; y: number; c?: string; s?: number }) => <path d="M-13 0v-9l3-9q1-3 4-3H6q3 0 4 3l3 9V0h-5v-3H-8v3zM-9-11H9l-2-6H-7z" fill={c} fill-rule="evenodd" transform={`translate(${x} ${y}) scale(${s})`} />;
const Truck = ({ x, y, c = INK }: { x: number; y: number; c?: string }) => <g transform={`translate(${x} ${y})`} fill={c}><path d="M-30-26H8V-6H-30zM11-19h10l8 9v4H11z" /><circle cx="-20" cy="-4" r="5.5" stroke={PAINT} stroke-width="1.5" /><circle cx="18" cy="-4" r="5.5" stroke={PAINT} stroke-width="1.5" /></g>;
const Bike = ({ x, y, c = INK }: { x: number; y: number; c?: string }) => <g transform={`translate(${x} ${y})`} fill="none" stroke={c} stroke-width="3.5" stroke-linejoin="round"><circle cx="-16" cy="-11" r="10" /><circle cx="16" cy="-11" r="10" /><path d="M-16-11L-7-27H9L16-11M-7-27L1-11 9-27M-16-11H1M-11-31h7M9-27L7-34h7" /></g>;

const ART: Record<SignId, (n: number | string) => ComponentChildren> = {
  stop: () => <><path d="M37 5h46l32 32v46l-32 32H37L5 83V37z" fill={PAINT} /><path d="M39 9.5h42L110.5 39v42L81 110.5H39L9.5 81V39z" fill={RED} /><T y={51} s={34} c={PAINT} font="'Readex Pro Variable', Arial, sans-serif">قف</T><T y={89} s={30} c={PAINT}>STOP</T></>,
  giveway: () => <><path d="M60 111L7 19h106z" fill={RED} stroke={RED} stroke-width="8" stroke-linejoin="round" /><path d="M60 92L24 29h72z" fill={PAINT} /></>,
  noentry: () => <><circle cx="60" cy="60" r="55" fill={PAINT} /><circle cx="60" cy="60" r="52" fill={RED} /><rect x="24" y="49" width="72" height="22" fill={PAINT} /></>,
  closed: () => <Ring />,
  noleft: () => <Ring bar><path d="M71 87V56a8 8 0 0 0-8-8H49" {...line} stroke-width="9" /><Tip x={32} y={48} a={-90} s={1.15} /></Ring>,
  noright: () => <Ring bar><path d="M49 87V56a8 8 0 0 1 8-8h14" {...line} stroke-width="9" /><Tip x={88} y={48} a={90} s={1.15} /></Ring>,
  nouturn: () => <Ring bar><path d="M74 88V50a14 14 0 0 0-28 0v16" {...line} stroke-width="9" /><Tip x={46} y={83} a={180} s={1.15} /></Ring>,
  noovertake: () => <Ring><Car x={44} y={74} c={RED} s={1.15} /><Car x={76} y={74} s={1.15} /></Ring>,
  nostop: () => <><circle cx="60" cy="60" r="55" fill={RED} /><circle cx="60" cy="60" r="43" fill={BLUE} /><path d="M29.5 29.5l61 61M90.5 29.5l-61 61" stroke={RED} stroke-width="10" /></>,
  nopark: () => <><circle cx="60" cy="60" r="55" fill={RED} /><circle cx="60" cy="60" r="43" fill={BLUE} /><path d="M29.5 29.5l61 61" stroke={RED} stroke-width="10" /></>,
  nohorn: () => <Ring bar><path d="M30 66q-3 0-3-4t3-4h10l34-14v38L48 68h-4v8a6 6 0 0 1-12 0v-10z" fill={INK} /><path d="M80 52l9-5M81 62h11M80 72l9 5" {...line} stroke-width="4" /></Ring>,
  notrucks: () => <Ring><Truck x={60} y={75} /></Ring>,
  nopeople: () => <Ring bar><Walker x={60} y={86} s={1.35} /></Ring>,
  nobikes: () => <Ring><Bike x={60} y={78} /></Ring>,
  maxheight: n => <Ring><path d="M60 22l10 11H50zM60 98l10-11H50z" fill={INK} /><T y={70} s={27}>{n || '4.5'} m</T></Ring>,
  maxweight: n => <Ring><T y={71} s={34}>{n || '8'} t</T></Ring>,
  limit: n => <Ring><T y={String(n || 60).length > 2 ? 75 : 77} s={String(n || 60).length > 2 ? 42 : 50}>{n || 60}</T></Ring>,
  endlimit: () => <><circle cx="60" cy="60" r="55" fill={INK} /><circle cx="60" cy="60" r="51" fill={PAINT} /><path d="M27 85L85 27M34 92L92 34M20 78L78 20M41 99L99 41" stroke={INK} stroke-width="4" /></>,
  ahead: () => <Disc><path d="M60 94V48" {...white} stroke-width="13" /><Tip x={60} y={22} s={1.7} c={PAINT} /></Disc>,
  turnright: () => <Disc><path d="M44 92V62a9 9 0 0 1 9-9h18" {...white} stroke-width="13" /><Tip x={97} y={53} a={90} s={1.7} c={PAINT} /></Disc>,
  keepright: () => <Disc><path d="M34 34l32 32" {...white} stroke-width="13" /><Tip x={87} y={87} a={135} s={1.8} c={PAINT} /></Disc>,
  circle: () => <Disc>{[0, 120, 240].map(a => <g key={a} transform={`rotate(${a} 60 60)`}><path d="M60 88A28 28 0 0 0 86.3 69.6" {...white} /><Tip x={88} y={52} a={12} s={1} c={PAINT} /></g>)}</Disc>,
  cycles: () => <Disc><Bike x={60} y={80} c={PAINT} /></Disc>,
  bendright: () => <Tri><path d="M52 90V72q0-9 9-12l8-4" {...line} stroke-width="8" /><Tip x={83} y={51} a={65} s={.9} /></Tri>,
  bends: () => <Tri><path d="M54 91V80q0-6 6-9t6-9-6-9" {...line} stroke-width="8" /><Tip x={56} y={41} a={-20} s={.9} /></Tri>,
  cross: () => <Tri><path d="M60 45v45M39 70h42" {...line} stroke-width="9" /></Tri>,
  tee: () => <Tri><path d="M60 90V62M39 62h42" {...line} stroke-width="9" /></Tri>,
  sideroad: () => <Tri><path d="M57 45v45" {...line} stroke-width="10" /><path d="M57 69h22" {...line} stroke-width="6" /></Tri>,
  circleahead: () => <Tri>{[0, 120, 240].map(a => <g key={a} transform={`rotate(${a} 60 70)`}><path d="M60 85A15 15 0 0 0 73.6 76.3" {...line} stroke-width="5" /><Tip x={76} y={65} a={12} s={.6} /></g>)}</Tri>,
  signals: () => <Tri><rect x="50" y="44" width="20" height="46" rx="4" fill={INK} /><circle cx="60" cy="53" r="5.5" fill="#e02b2b" /><circle cx="60" cy="67" r="5.5" fill="#f5b400" /><circle cx="60" cy="81" r="5.5" fill="#1fa35a" /></Tri>,
  peopleahead: () => <Tri><Walker x={60} y={89} s={1.05} /></Tri>,
  children: () => <Tri><Walker x={50} y={90} s={.95} /><Walker x={71} y={90} s={.75} /></Tri>,
  camels: () => <Tri><path d="M35 54q1-4 5-4l5 1v6l1 9q1 4 5 2l3-6q4-9 9-9t8 8q8 1 9 8l1 6-2 1-1 14h-4l-1-10-4-4H58l-1 14h-4l-1-10-2 10h-4l1-15q-6-3-6-12v-4l-6 1z" fill={INK} /></Tri>,
  hump: () => <Tri><path d="M34 86h10q4-15 16-15t16 15h10" {...line} stroke-width="6" /><path d="M44 86q4-15 16-15t16 15z" fill={INK} /></Tri>,
  slippery: () => <Tri><Car x={60} y={68} s={.95} /><path d="M50 90q-6-5 0-9t0-9M72 90q-6-5 0-9t0-9" {...line} stroke-width="4" /></Tri>,
  narrows: () => <Tri><path d="M43 90V78l9-12V46M77 90V78l-9-12V46" {...line} stroke-width="6" /></Tri>,
  works: () => <Tri><circle cx="56" cy="50" r="5" fill={INK} /><path d="M54 57l-6 14 7 7-2 11M48 71l-5 18M54 60l12 8M47 59l26 16" {...line} stroke-width="4.5" stroke-linecap="round" /><path d="M68 90q3-13 10-13t10 13z" fill={INK} /></Tri>,
  steep: () => <Tri><path d="M34 90L86 64v26z" fill={INK} /><T x={56} y={64} s={15}>10%</T></Tri>,
  sand: () => <Tri><path d="M36 90q8-20 20-22 5 9 13 11 9 1 16 11z" fill={INK} /><path d="M62 55h14M66 62h15" {...line} stroke-width="3" /></Tri>,
  twoway: () => <Tri><path d="M51 60v29M69 86V57" {...line} stroke-width="7" /><Tip x={51} y={46} s={.9} /><Tip x={69} y={90} a={180} s={.9} /></Tri>,
  merge: () => <Tri><path d="M56 90V58" {...line} stroke-width="9" /><Tip x={56} y={43} /><path d="M76 90q-1-14-17-19" {...line} stroke-width="6" /></Tri>,
  wind: () => <Tri><path d="M40 88V52" {...line} stroke-width="4" /><path d="M42 50l40 6v7l-40 8z" fill={INK} /><path d="M54 52v17M66 54v12" stroke={PAINT} stroke-width="4" /></Tri>,
  stopahead: () => <Tri><path d="M54 52h12l9 9v12l-9 9H54l-9-9V61z" fill={RED} /><path d="M60 92v-9" {...line} /></Tri>,
  danger: () => <Tri><path d="M55 44h10l-2 28h-6z" fill={INK} /><circle cx="60" cy="82" r="5.5" fill={INK} /></Tri>,
  parking: () => <Board><T y={88} s={82} c={PAINT}>P</T></Board>,
  disabled: () => <Board><circle cx="54" cy="30" r="7" fill={PAINT} /><path d="M54 40v24h22l9 22h8" {...white} stroke-width="8" /><path d="M46 56a22 22 0 1 0 28 27" {...white} stroke-width="7" /><path d="M54 50h17" {...white} stroke-width="6" /></Board>,
  crossing: () => <Board><path d="M60 20L99 94H21z" fill={PAINT} /><path d="M30 91l8-13h6l-5 13zM48 91l4-13h6l-1 13zM66 91l-1-13h6l4 13zM84 91l-6-13h6l8 13z" fill={INK} /><Walker x={60} y={83} s={1} /></Board>,
  hospital: () => <Board><rect x="26" y="26" width="68" height="68" fill={PAINT} /><path d="M53 34h14v19h19v14H67v19H53V67H34V53h19z" fill={RED} /></Board>,
  fuel: () => <Board><rect x="26" y="22" width="68" height="76" fill={PAINT} /><path d="M38 88V36q0-4 4-4h20q4 0 4 4v52zM43 38v15h18V38z" fill={INK} fill-rule="evenodd" /><path d="M66 60h7v16a5 5 0 0 0 10 0V48l-8-9" {...line} stroke-width="4" /></Board>,
  deadend: () => <Board><path d="M60 100V48" {...white} stroke-width="16" /><path d="M32 38h56" stroke={RED} stroke-width="18" /></Board>,
  uturn: () => <Board><path d="M76 98V52a16 16 0 0 0-32 0v14" {...white} stroke-width="12" /><Tip x={44} y={92} a={180} s={1.5} c={PAINT} /></Board>,
  bus: () => <Board><rect x="26" y="30" width="68" height="52" rx="7" fill={PAINT} /><path d="M33 38h54v20H33z" fill={BLUE} /><circle cx="42" cy="84" r="8" fill={PAINT} stroke={BLUE} stroke-width="3" /><circle cx="78" cy="84" r="8" fill={PAINT} stroke={BLUE} stroke-width="3" /></Board>,
  route: n => <><path d="M18 14q42-12 84 0 12 48-42 96Q6 62 18 14z" fill={PAINT} stroke={INK} stroke-width="4" /><T y={68} s={31}>{n || 'E 11'}</T></>,
  sight: () => <><rect x="2" y="26" width="116" height="68" rx="6" fill={PAINT} /><rect x="5" y="29" width="110" height="62" rx="4" fill={BROWN} /><T x={50} y={55} s={18} c={PAINT} font="'Readex Pro Variable', Arial, sans-serif">متحف</T><T x={50} y={78} s={18} c={PAINT}>Museum</T><path d="M101 82V52" {...white} stroke-width="6" /><Tip x={101} y={38} s={1} c={PAINT} /></>,
  exit: n => <><rect x="2" y="22" width="116" height="76" rx="6" fill={PAINT} /><rect x="5" y="25" width="110" height="70" rx="4" fill={GREEN} /><T x={48} y={52} s={16} c={PAINT} font="'Readex Pro Variable', Arial, sans-serif">مخرج</T><T x={48} y={80} s={20} c={PAINT}>EXIT {n || 50}</T><path d="M95 84V66l8-12" {...white} stroke-width="6" /><Tip x={109} y={44} a={35} s={1} c={PAINT} /></>,
};
/** Signs we have drawn. */
export const SIGNS = Object.keys(ART) as SignId[];

/** One sign. Without a label it is hidden from screen readers. */
export function Sign({ id, n = '', size, label }: { id: SignId; n?: number | string; size?: number | string; label?: string }) {
  return <svg class="tsign" viewBox="0 0 120 120" width={size} height={size} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : 'true'}>{ART[id](n)}</svg>;
}
