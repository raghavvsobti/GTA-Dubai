import type { ComponentChildren } from 'preact';
import type { ManeuverKind } from '../core/guidance';
import type { Weather } from '../game/api';

/** Interface icons, drawn on a 24 unit grid with a 2 unit stroke. */
const PATHS = {
  back: 'M15 5l-7 7 7 7', close: 'M6 6l12 12M18 6L6 18', check: 'M5 12.5l4.5 4.5L19 7.5', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', chevron: 'M9 5l7 7-7 7', down: 'M5 9l7 7 7-7',
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5L20 20', pin: 'M12 21s7-6.2 7-11.5a7 7 0 1 0-14 0C5 14.8 12 21 12 21zM12 7.2a2.4 2.4 0 1 0 0 4.8 2.4 2.4 0 0 0 0-4.8z',
  star: 'M6 4h12v16l-6-4.5L6 20z', clock: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v4.5l3 2', locate: 'M12 5v3M12 16v3M5 12h3M16 12h3M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', layers: 'M12 4l8 4.5-8 4.5-8-4.5zM4 13l8 4.5 8-4.5',
  road: 'M8 4L4 20M16 4l4 16M12 5v3M12 11v3M12 17v3', free: 'M4 18c4 0 3-11 8-11s4 11 8 11M4 18h.01M20 18h.01', flag: 'M6 21V4M6 5h11l-2.5 3.5L17 12H6', commute: 'M5 20V9l5-4 5 4v11M5 20h10M18 20V11l3 1.5V20h-3', school: 'M3 9l9-4 9 4-9 4zM7 11v5c3 2 7 2 10 0v-5M21 9v6',
  wrench: 'M20 7.5a5 5 0 0 1-6.6 5.6L7 19.5a2 2 0 0 1-2.8-2.8l6.4-6.4A5 5 0 0 1 16.2 3.8l-2.7 3 .6 2.8 2.8.6z', garage: 'M4 20V9l8-5 8 5v11M7 20v-8h10v8M7 16h10', showroom: 'M3 15l1.6-5.2A2.5 2.5 0 0 1 7 8h10a2.5 2.5 0 0 1 2.4 1.8L21 15v4h-3v-2H6v2H3zM3.5 13h17M7 15h1M16 15h1', home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', progress: 'M4 20h16M7 20v-5M12 20V9M17 20V4', settings: 'M4 7h9M17 7h3M15 4.5v5M4 17h3M11 17h9M9 14.5v5',
  keyboard: 'M3 7h18v10H3zM7 10.5h.01M10.5 10.5h.01M14 10.5h.01M17 10.5h.01M8 14h8', gamepad: 'M8 7h8a5 5 0 0 1 5 5l.5 4a2 2 0 0 1-3.6 1.2L16 15H8l-1.9 2.2A2 2 0 0 1 2.5 16l.5-4a5 5 0 0 1 5-5zM8 9.5v3M6.5 11h3M15.5 10h.01M17.5 12h.01', wheel: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM4.5 11l5.5.7M19.5 11l-5.5.7M12 14v6',
  pause: 'M8 5v14M16 5v14', prev: 'M6 5v14M19 5L9.5 12l9.5 7z', next: 'M18 5v14M5 5l9.5 7L5 19z', play: 'M7 4.5v15l12-7.5z', camera: 'M4 8h3l2-3h6l2 3h3v11H4zM12 10a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4z', restart: 'M5 12a7 7 0 1 0 2.2-5.1M7 3v4.3h4.3', reset: 'M12 3v8M8.5 7.5L12 11l3.5-3.5M4 15l2-1h12l2 1v4H4z', exit: 'M14 4h5v16h-5M4 12h10M10 8l4 4-4 4', lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  low: 'M10 6c5 0 9 2 9 6s-4 6-9 6zM7 8L3 9.5M7 12l-4 1.5M7 16l-4 1.5', high: 'M10 6c5 0 9 2 9 6s-4 6-9 6zM7 8H3M7 12H3M7 16H3', belt: 'M12 3.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM6 20v-6a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v6M8 10.5l9 9', handbrake: 'M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM12 9v3.5M12 15h.01M4 6a10 10 0 0 0 0 12M20 6a10 10 0 0 1 0 12', horn: 'M4 10v4l3 .5L16 18V6l-9 3.5zM19 9a4 4 0 0 1 0 6',
  suitcase: 'M4 8h16v11H4zM9 8V5h6v3M8 8v11M16 8v11', radio: 'M4 9h16v11H4zM7 9l9-5M8 14.5h.01M12 13h5M12 16h5', hazard: 'M12 4l9 16H3zM12 10v4.5M12 17h.01', sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 3v1.5M12 19.5V21M3 12h1.5M19.5 12H21M5.6 5.6l1.1 1.1M17.3 17.3l1.1 1.1M5.6 18.4l1.1-1.1M17.3 6.7l1.1-1.1', moon: 'M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z', cloudy: 'M7 19a4 4 0 0 1-.3-8A5.5 5.5 0 0 1 17.3 10.6 4.2 4.2 0 0 1 17 19z',
  rain: 'M7 14.5a4 4 0 0 1-.3-8A5.5 5.5 0 0 1 17.3 6.1 4.2 4.2 0 0 1 17 14.5zM8 18l-1 2.5M12.5 18l-1 2.5M17 18l-1 2.5', storm: 'M7 14.5a4 4 0 0 1-.3-8A5.5 5.5 0 0 1 17.3 6.1 4.2 4.2 0 0 1 17 14.5M12.5 11.5L10 16.5h4L11.5 21', fog: 'M4 8h11M18 8h2M4 12h3M10 12h10M4 16h9M16 16h4', dust: 'M3 9h10a2.5 2.5 0 1 0-2.5-2.5M3 13h15a2.5 2.5 0 1 1-2.5 2.5M3 17h7', wipers: 'M3 16C6 9 18 9 21 16M12 19L7 9M12 19h.01', bulb: 'M9 17h6M10 20h4M8 13.5a5.5 5.5 0 1 1 8 0c-1 1-1.5 2-1.5 3.5h-5c0-1.5-.5-2.5-1.5-3.5z', info: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 11v5M12 8h.01', shield: 'M12 4l7 2.5V12c0 4-3 6.8-7 8-4-1.2-7-4-7-8V6.5z', download: 'M12 4v11M7.5 10.5L12 15l4.5-4.5M5 20h14', trash: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13', user: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 20c1-4 4-5.5 8-5.5s7 1.5 8 5.5', phone: 'M7 3h10v18H7zM11 18h2', film: 'M4 5h16v14H4zM8 5v14M16 5v14M4 12h4M16 12h4', parking: 'M9 19V6h4a4 4 0 0 1 0 8H9', swap: 'M7 4L4 7l3 3M4 7h13M17 14l3 3-3 3M20 17H7',
} as const;
export type IconName = keyof typeof PATHS;

export function Icon({ n, size = 24, flip }: { n: IconName; size?: number; flip?: boolean }) {
  return <svg class={flip ? 'ic flip' : 'ic'} width={`${size / 16}rem`} height={`${size / 16}rem`} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={PATHS[n]} /></svg>;
}

/** Arrow head at x, y pointing along a, degrees clockwise from up. */
const Head = ({ x, y, a }: { x: number; y: number; a: number }) => <path class="head" d="M0-6.5L6.5 4H-6.5z" transform={`translate(${x} ${y}) rotate(${a})`} />;

const right: Record<string, ComponentChildren> = {
  right: <><path d="M10 29V17a5 5 0 0 1 5-5h6" /><Head x={24} y={12} a={90} /></>,
  slight_right: <><path d="M11 29V19l8-8" /><Head x={21.5} y={8.5} a={45} /></>,
  sharp_right: <><path d="M9 29V9l10 9" /><Head x={21.5} y={20.3} a={132} /></>,
  exit_right: <><path class="dim" d="M9 29V3" /><path d="M9 25l11-13" /><Head x={22.5} y={9} a={40} /></>,
  keep_right: <><path class="dim" d="M16 20L8 6" /><path d="M16 29v-9l5-9" /><Head x={22.8} y={8} a={29} /></>,
};
const other: Record<string, ComponentChildren> = {
  straight: <><path d="M16 29V10" /><Head x={16} y={8} a={0} /></>,
  uturn: <><path d="M23 29V13a6.5 6.5 0 0 0-13 0v6" /><Head x={10} y={21.5} a={180} /></>,
  roundabout: <><circle class="dim" cx="16" cy="15" r="6.5" /><path d="M16 29v-7.5a6.5 6.5 0 0 0 6.5-6.5" /><Head x={23} y={8} a={35} /></>,
  merge: <><path class="dim" d="M12 29V8" /><path d="M24 29c0-7-10-6-11.5-14V10" /><Head x={12.5} y={8} a={0} /></>,
  arrive: <><path d="M16 28s8-7 8-13.5a8 8 0 1 0-16 0C8 21 16 28 16 28z" /><circle cx="16" cy="14" r="1.5" /></>,
};

export function ManeuverIcon({ kind, size = 48 }: { kind: ManeuverKind; size?: number }) {
  const left = kind.endsWith('left'), art = left ? right[kind.replace('left', 'right')] : right[kind] ?? other[kind] ?? other.straight;
  return <svg class="mv" width={`${size / 16}rem`} height={`${size / 16}rem`} viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="4.2" stroke-linejoin="round" aria-hidden="true"><g transform={left ? 'matrix(-1 0 0 1 32 0)' : undefined}>{art}</g></svg>;
}

const LANE: Record<string, ComponentChildren> = {
  through: <><path d="M12 30V8" /><Head x={12} y={6} a={0} /></>,
  right: <><path d="M12 30V18h5" /><Head x={19} y={18} a={90} /></>, left: <><path d="M12 30V18H7" /><Head x={5} y={18} a={-90} /></>,
  slight_right: <><path d="M12 30V20l5-6" /><Head x={18.5} y={12} a={40} /></>, slight_left: <><path d="M12 30V20l-5-6" /><Head x={5.5} y={12} a={-40} /></>,
  reverse: <><path d="M15 30V14a4 4 0 0 0-8 0v5" /><Head x={7} y={21} a={180} /></>,
};
const ALIAS: Record<string, string> = { sharp_right: 'right', sharp_left: 'left', merge_to_right: 'slight_right', merge_to_left: 'slight_left', none: 'through' };

/** Painted lane arrow. Lanes without mapped arrows show a plain lane line, not an invented arrow. */
export function LaneArrow({ turns }: { turns: string[] | null }) {
  const use = turns?.length ? turns.map(x => ALIAS[x] ?? x).filter(x => LANE[x]) : [];
  return <svg class="lane-arrow" viewBox="0 0 24 32" fill="none" stroke="currentColor" stroke-width="3.2" aria-hidden="true">{use.length ? use.map(x => <g key={x}>{LANE[x]}</g>) : <path d="M12 29V5" stroke-dasharray="6 4" />}</svg>;
}

export const SKY_ICON: Record<Weather, IconName> = { clear: 'sun', clouds: 'cloudy', overcast: 'cloudy', drizzle: 'rain', rain: 'rain', storm: 'storm', haze: 'fog', fog: 'fog', dust: 'dust', sandstorm: 'dust' };
