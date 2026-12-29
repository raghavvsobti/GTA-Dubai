/** The car hall: one car large on the terrace, few words beside it, all others in a line below. The garage, the car market, Explore Dubai and Race all stand on it. */
import '../css/garage.css';
import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { SPECS } from '../../core/vehicle';
import type { CarSpec } from '../../game/api';
import { FILTERS, kindOf, pickBars } from '../../game/fun/cars';
import { BIKE_CARS } from '../../game/fun/bikes';
import { photosIn } from '../../game/photos';
import { unlocked } from '../../game/fun/rewards';
import { fw, three, type FunKey } from '../../game/fun/words';
import { BikeArt, CarArt } from '../CarArt';
import { useStore, useUi } from '../ctx';
import type { Key } from '../i18n';
import { Icon } from '../icons';
import { Stage } from '../Orbit';
import { carSide, ownLook, PAINTS } from '../paints';
import { Btn, Strip, useInRow } from '../parts';
import { usePlay } from '../play/use';
import { Status } from '../Status';
import { aw, groundOf } from './words';

const PAINT_NAMES: Key[] = ['col_white', 'col_silver', 'col_black', 'col_sand', 'col_teal', 'col_blue', 'col_red', 'col_amber'];
/** The paints of every car, then those of the sticker book. */
function usePaints(): [hex: string, name: string][] {
  const { tr, api, lang } = useUi(), stamps = photosIn(useStore(api.profile).discovered).size;
  return [...PAINTS.map((hex, i): [string, string] => [hex, tr(PAINT_NAMES[i])]), ...unlocked(stamps).filter(r => r.paint).map((r): [string, string] => [r.paint!, three(r.name, lang)])];
}
export function Paints({ value, onPick }: { value: string; onPick: (hex: string) => void }) {
  const { tr } = useUi(), all = usePaints(), name = all.find(([h]) => h === value)?.[1];
  return <div class="hall-paint"><h3>{tr('colour')}{name && <span>{name}</span>}</h3><div class="hall-paints" role="radiogroup" aria-label={tr('colour')}>{all.map(([hex, n]) => <button key={hex} type="button" role="radio" aria-checked={hex === value} aria-label={n} title={n} style={{ '--swatch': hex }} onClick={() => onPick(hex)}>{hex === value && <Icon n="check" size={20} />}</button>)}</div></div>;
}

/** One car of the line, from the side and all in one scale, so a pickup is longer than a small car. */
export function LineCar({ car, colour, on, tag, sub, off, onPick }: { car: CarSpec; colour?: string; on: boolean; tag?: ComponentChildren; sub?: string; /** does not fit */ off?: boolean; onPick: () => void }) {
  const { tx } = useUi(), box = useInRow(on), src = carSide(car.id, colour), [gone, setGone] = useState('');
  return <button ref={box} type="button" class="line-car" data-off={off ? '' : undefined} aria-pressed={on} onClick={onPick}>
    <span class="line-pic">{gone === src ? car.bike ? <BikeArt id={car.id} colour={colour ?? ownLook(car.id)} /> : <CarArt category={car.category} colour={colour ?? ownLook(car.id)} /> : <img src={src} width={360} height={130} alt="" loading="lazy" decoding="async" onError={() => setGone(src)} />}</span>
    <b dir="auto">{tx(car.name)}</b>{tag ? <small class="line-tag">{tag}</small> : sub && <small>{sub}</small>}</button>;
}

/** The clear area with the car. Drag, wheel, pinch, Q and E or the right stick turn it and come closer. */
function Turn({ car, colour }: { car: CarSpec; colour: string }) {
  const { api, tx, hands } = useUi(), { w } = usePlay();
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if ((e.target as HTMLElement).closest?.('input, textarea') || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase(), x = k === 'q' ? 60 : k === 'e' ? -60 : 0, z = k === '+' || k === '=' ? 2 : k === '-' ? -2 : 0; if (!x && !z) return; e.preventDefault(); api.orbit(x, 0, z); };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  }, [api]);
  useEffect(() => {
    if (hands !== 'pad') return; let id = 0; const step = () => { id = requestAnimationFrame(step); const a = navigator.getGamepads?.().find(Boolean)?.axes, dead = (v = 0) => Math.abs(v) < .18 ? 0 : v, x = dead(a?.[2]), y = dead(a?.[3]); if (x || y) api.orbit(x * -7, 0, -y * .25); };
    id = requestAnimationFrame(step); return () => cancelAnimationFrame(id);
  }, [api, hands]);
  return <div class="hall-view" role="img" aria-label={`${tx(car.name)}. ${w(`g_hint_${hands}`)}`}><Stage car={car} colour={colour} cls="hall-stage" /></div>;
}

/** Three facts that matter, large. With another car to compare with, the difference stands below each. */
function Facts({ car, had }: { car: CarSpec; had?: CarSpec }) {
  const { tr, tx, fmt, lang } = useUi(), other = had && had.id !== car.id ? had : undefined, minus = '\u2212';
  const diff = (a: number, b: number, less: boolean, digits = 0) => { const d = +(a - b).toFixed(digits); return <small data-good={d === 0 ? undefined : d < 0 === less}>{d === 0 ? aw('same', lang) : <bdi>{`${d > 0 ? '+' : minus}${fmt.num(Math.abs(d), digits)}`}</bdi>}</small>; };
  const num = (key: 'u_kmh' | 'u_sec', n: string) => { const [a, b] = tr(key, { n: '#' }).split('#'); return <>{a && <i>{a.trim()}</i>}<bdi>{n}</bdi>{b && <i>{b.trim()}</i>}</>; };
  return <div class="hall-facts"><dl>
    <div><dt>{tr('top_speed')}</dt><dd>{num('u_kmh', fmt.num(car.topSpeed))}</dd>{other && diff(car.topSpeed, other.topSpeed, false)}</div>
    <div><dt>{tr('zero100')}</dt><dd>{car.zeroTo100 ? num('u_sec', fmt.num(car.zeroTo100, 1)) : <span>{aw('never', lang)}</span>}</dd>{other && (car.zeroTo100 && other.zeroTo100 ? diff(car.zeroTo100, other.zeroTo100, true, 1) : <small />)}</div>
    <div><dt>{aw('ground', lang)}</dt><dd><span>{aw(groundOf(car, SPECS[car.id]), lang)}</span></dd>{other && <small>{aw(groundOf(other, SPECS[other.id]), lang)}</small>}</div>
  </dl>{other && <p class="hall-than">{aw('than', lang, { n: tx(other.name) })}</p>}</div>;
}
/** Seats of the real car in its usual version for the Gulf. Cars that are not in the list have five. */
const SEATS: Record<string, number> = { mini: 4, p911: 4, mustang: 4, fortuner: 7, pajero: 7, lc300: 7, lx600: 7, patrol: 8, yukon: 8 };
/** What fewer people ask for: the other bars, against the best car of the game, and the plain data. */
function Rest({ car }: { car: CarSpec }) {
  const { api, tr, fmt, lang } = useUi(), { w } = usePlay(), bars = useMemo(() => pickBars(car.bike ? [...api.cars, ...BIKE_CARS] : api.cars, SPECS, car.id).filter(([k]) => k !== 'speed' && k !== 'quick'), [car.id]);
  const label: Record<string, string> = { pull: fw('pull', lang), strength: fw('strength', lang), sand: fw('sand', lang), grip: fw('grip', lang) };
  return <div class="hall-rest"><dl class="hall-bars">{bars.map(([k, v]) => <div key={k}><dt>{label[k]}</dt><dd aria-label={`${Math.round(v * 100)} / 100`}><i style={{ '--v': v }} /></dd></div>)}</dl>
    <dl class="hall-data"><div><dt>{tr('power')}</dt><dd>{tr('u_hp', { n: fmt.num(car.power) })}</dd></div><div><dt>{tr('mass')}</dt><dd>{tr('u_kg', { n: fmt.num(car.mass) })}</dd></div>{!car.bike && <><div><dt>{w('g_seats')}</dt><dd>{fmt.num(SEATS[car.id] ?? 5)}</dd></div><div><dt>{tr(`drive_${car.drive}`)}</dt></div></>}</dl></div>;
}

export type Kind = (typeof FILTERS)[number] | 'bike';
export const ofKind = (c: CarSpec, k: Kind) => k === 'all' || kindOf(c, SPECS[c.id]).includes(k);
/** The classes as tabs. Only those that have a car. */
export function Kinds({ cars, value, onPick }: { cars: readonly CarSpec[]; value: Kind; onPick: (k: Kind) => void }) {
  const { lang } = useUi(), has = useMemo(() => ([...FILTERS, 'bike'] as Kind[]).filter(k => cars.some(c => ofKind(c, k))), [cars]);
  return <nav class="tabs hall-tabs" aria-label={aw('classes', lang)}>{has.map(k => <button key={k} type="button" aria-current={k === value ? 'true' : undefined} onClick={() => onPick(k)}>{fw((k === 'all' ? 'all' : `f_${k}`) as FunKey, lang)}</button>)}</nav>;
}

export interface StandProps {
  title: string; car: CarSpec; colour: string; /** one line below the name */ line: ComponentChildren; onPaint?: (hex: string) => void; /** the car to compare with */ had?: CarSpec;
  /** the main button, always in the same corner */ go: ComponentChildren; /** quieter ways, before the main button */ also?: ComponentChildren; /** below the facts */ children?: ComponentChildren; /** at the end of "More" */ rest?: ComponentChildren;
  tabs?: ComponentChildren; /** the line of cars, LineCar */ cars: ComponentChildren; onBack?: () => void;
}
export function Stand({ title, car, colour, line, onPaint, had, go, also, children, rest, tabs, cars, onBack }: StandProps) {
  const { back, tr, tx, lang, api, toast, hands } = useUi(), { w } = usePlay(), [side, setSide] = useState<'' | 'more' | 'paint'>(''), main = useRef<HTMLElement>(null), turn = (s: typeof side) => setSide(side === s ? '' : s);
  const photo = async () => { const b = await api.snap(true); if (!b) { toast(w('g_photo_no')); return; } const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `drive-dubai-${car.id}.jpg`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast(w('g_photo_ok')); };
  return <main class="hall" data-side={side || undefined} ref={main}>
    <Turn car={car} colour={colour} />
    <header class="hall-top"><button type="button" class="sign-back" aria-label={tr('back')} data-back onClick={onBack ?? back}><Icon n="back" flip /></button><h1>{title}</h1><Status /></header>
    <section class="hall-card" aria-live="polite"><header><h2 dir="auto">{tx(car.name)}</h2><p>{line}</p></header>
      <Facts car={car} had={had} />{side === 'more' && <><Rest car={car} />{rest}</>}
      {onPaint && <div class="hall-colours"><Paints value={colour} onPick={onPaint} /></div>}{children}
      <div class="hall-keys"><button type="button" class="hall-key" aria-expanded={side === 'more'} onClick={() => turn('more')}><Icon n={side === 'more' ? 'minus' : 'plus'} size={20} />{aw(side === 'more' ? 'less' : 'more', lang)}</button>{onPaint && <button type="button" class="hall-key hall-key-paint" aria-expanded={side === 'paint'} onClick={() => turn('paint')}><i style={{ '--swatch': colour }} />{aw(side === 'paint' ? 'done' : 'colour', lang)}</button>}<button type="button" class="hall-key" aria-label={w('g_photo')} title={w('g_photo')} onClick={() => void photo()}><Icon n="camera" size={20} /></button></div></section>
    {hands !== 'touch' && <p class="hall-hint">{hands === 'pad' ? <span>{aw('turn_pad', lang)} <b>{aw('turn', lang)}</b></span> : <><span dir="ltr"><kbd>Q</kbd><kbd>E</kbd></span><b>{aw('turn', lang)}</b><span dir="ltr"><kbd>+</kbd><kbd>−</kbd></span><b>{aw('zoom', lang)}</b></>}</p>}
    {tabs}
    <div class="hall-line" role="group" aria-label={aw('cars', lang)}><Strip>{cars}</Strip></div>
    <footer class="hall-go">{also}{go}</footer>
  </main>;
}
/** The main button of the hall. */
export const Go = ({ text, ic, off, onPick }: { text: string; ic?: import('../icons').IconName; off?: boolean; onPick(): void }) => <Btn look="go" ic={ic} disabled={off} onClick={onPick}>{text}</Btn>;
