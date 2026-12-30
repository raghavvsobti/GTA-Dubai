import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { LaneAdvice } from '../core/guidance';
import { useUi } from './ctx';
import type { Key } from './i18n';
import { Icon, LaneArrow, type IconName } from './icons';
import { Status } from './Status';

type BtnProps = Omit<JSX.IntrinsicElements['button'], 'icon'> & { look?: 'go' | 'plain' | 'quiet' | 'danger'; ic?: IconName; children?: ComponentChildren };
export function Btn({ look = 'plain', ic, children, class: cls = '', ...rest }: BtnProps) {
  return <button type="button" class={`btn btn-${look} ${cls}`} {...rest}>{ic && <Icon n={ic} size={20} />}{children && <span>{children}</span>}</button>;
}

/** A picture that fills its box. It leaves when the file is missing. */
export function Pic({ src, eager }: { src: string; eager?: boolean }) {
  const [gone, set] = useState(false); useEffect(() => set(false), [src]);
  return <span class="pic" aria-hidden="true">{!gone && <img src={src} alt="" loading={eager ? 'eager' : 'lazy'} decoding="async" onError={() => set(true)} />}</span>;
}
type TileProps = Omit<JSX.IntrinsicElements['button'], 'title'> & { art: string; title: string; /** one short line below the title */ sub?: ComponentChildren; /** in the upper corner */ tag?: ComponentChildren; /** why it is closed */ lock?: string; eager?: boolean };
/** A picture to press. A closed one is grey and says what opens it. */
export function Tile({ art, title, sub, tag, lock, eager, class: cls = '', ...rest }: TileProps) {
  return <button type="button" class={`tile ${cls}`} aria-disabled={lock ? true : undefined} {...rest} onClick={lock ? undefined : rest.onClick}><Pic src={art} eager={eager} />{tag && <span class="tile-tag">{tag}</span>}<span class="tile-text"><b dir="auto">{title}</b>{lock ? <small><Icon n="lock" size={16} />{lock}</small> : sub && <small>{sub}</small>}</span></button>;
}

/** What you earned: one to three stars, from your best score. */
export const starsOf = (score: number) => score >= 90 ? 3 : score >= 75 ? 2 : score >= 50 ? 1 : 0;
export function Stars({ score, size = 18 }: { score: number; size?: number }) {
  const { fmt } = useUi(), n = starsOf(score); return <span class="stars" role="img" aria-label={`${fmt.num(Math.round(score))} / ${fmt.num(100)}`}>{[1, 2, 3].map(i => <svg key={i} viewBox="0 0 24 24" width={size} height={size} class={i <= n ? 'star-on' : ''} aria-hidden="true"><path d="M12 3l2.7 5.8 6.3.8-4.6 4.3 1.2 6.3L12 17.1l-5.6 3.1 1.2-6.3L3 9.6l6.3-.8z" /></svg>)}</span>;
}

interface SheetProps { title: Key; children: ComponentChildren; foot?: ComponentChildren; side?: ComponentChildren; onBack?: () => void; note?: ComponentChildren; /** over the whole screen, for tiles */ wide?: boolean }
/** A screen: a panel of dark glass, the live scene beside it. */
export function Sheet({ title, children, foot, side, onBack, note, wide }: SheetProps) {
  const { back, tr } = useUi();
  return <main class={wide ? 'sheet sheet-full' : 'sheet'}>
    <header class="sheet-sign"><button class="sign-back" aria-label={tr('back')} onClick={onBack ?? back} data-back><Icon n="back" flip /></button><h1>{tr(title)}</h1>{note && <div class="sheet-note">{note}</div>}{wide && <Status />}</header>
    {side}
    <div class="sheet-body">{children}</div>
    {foot && <footer class="sheet-foot">{foot}</footer>}
  </main>;
}

interface FrameProps { title: Key; /** before the hour, the level and the money */ note?: ComponentChildren; /** what fills the screen */ view: ComponentChildren; card: ComponentChildren; act?: ComponentChildren; /** above the row of pictures */ steps?: ComponentChildren; strip: ComponentChildren; cls?: string }
/** One thing fills the screen: a car, a room, a place, a drive. Its words lie on the picture, the others slide by in a row below. */
export function Frame({ title, note, view, card, act, steps, strip, cls = '' }: FrameProps) {
  const { back, tr } = useUi();
  return <main class={`show ${cls}`}>
    {view}
    <header class="show-top"><button class="sign-back" aria-label={tr('back')} data-back onClick={back}><Icon n="back" flip /></button><h1>{tr(title)}</h1>{note}<Status /></header>
    <section class="show-card"><div class="show-info">{card}</div>{act && <footer>{act}</footer>}</section>
    <div class="show-row">{steps}<Strip>{strip}</Strip></div>
  </main>;
}
/** The row slides with the wheel of the mouse, a finger, the arrow keys and the gamepad. With keys the picture under the mark is the one that fills the screen. */
export function Strip({ children }: { children: ComponentChildren }) {
  return <div class="show-strip" onFocusCapture={e => { const b = (e.target as HTMLElement).closest<HTMLElement>('[aria-pressed="false"], [aria-checked="false"]'); if (b && b.closest<HTMLElement>('.dd')?.dataset.keys !== undefined) b.click(); }} onWheel={e => { const b = e.currentTarget; if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && b.scrollWidth > b.clientWidth) b.scrollLeft += e.deltaY * (getComputedStyle(b).direction === 'rtl' ? -1 : 1); }}>{children}</div>;
}
/** The picture behind a frame. A new one comes in over the old one. */
export function Behind({ src }: { src: string }) {
  const [two, set] = useState<[string, string]>(['', src]); if (two[1] !== src) set([two[1], src]);
  return <div class="show-back" aria-hidden="true">{two[0] && <Pic key={`a${two[0]}`} src={two[0]} eager />}<Pic key={`b${two[1]}`} src={two[1]} eager /></div>;
}
/** One picture of the row in a frame. */
export function Shot({ id, art, title, sub, tag, on, onPick }: { id: string | number; art: string; title: string; sub?: ComponentChildren; tag?: ComponentChildren; on: boolean; onPick(): void }) {
  const box = useInRow(on);
  return <button ref={box} type="button" class="car-tile" data-n={id} aria-pressed={on} onClick={onPick}><span class="car-photo"><Pic src={art} /></span>{tag && <span class="tile-tag">{tag}</span>}<b dir="auto">{title}</b>{sub && <small>{sub}</small>}</button>;
}
/** Keeps the picked picture of a row in sight. Only the row moves, never the screen around it. */
export function useInRow(on: boolean) {
  const box = useRef<HTMLButtonElement>(null);
  useEffect(() => { const e = box.current, row = e?.closest?.<HTMLElement>('.show-strip'); if (!on || !e || !row?.scrollBy) return; const a = e.getBoundingClientRect(), b = row.getBoundingClientRect(); row.scrollBy({ left: a.left + a.width / 2 - b.left - b.width / 2, behavior: row.closest('[data-still="false"]') ? 'smooth' : 'auto' }); }, [on]);
  return box;
}

export function Tabs<T extends string>({ items, value, onPick, label, first }: { items: { id: T; label: string }[]; value: T; onPick: (v: T) => void; label: string; /** keys and gamepad begin here */ first?: boolean }) {
  return <nav class="tabs" aria-label={label}>{items.map(i => <button key={i.id} data-id={i.id} data-first={first && i.id === value ? '' : undefined} aria-current={i.id === value ? 'page' : undefined} onClick={() => onPick(i.id)}>{i.label}</button>)}</nav>;
}

/** One value of many, with a key to each side. The sideways keys and the gamepad turn it too. */
export function Step<T extends string | number>({ items, value, onPick, label }: { items: { id: T; label: string; ic?: IconName }[]; value: T; onPick: (v: T) => void; label: string }) {
  const { tr } = useUi(), i = Math.max(0, items.findIndex(x => x.id === value)), box = useRef<HTMLDivElement>(null), go = (d: number) => onPick(items[(i + d + items.length) % items.length].id), last = useRef(go); last.current = go;
  useEffect(() => { const e = box.current, f = (x: Event) => { x.preventDefault(); last.current((x as CustomEvent<number>).detail); }; e?.addEventListener('dd-step', f); return () => e?.removeEventListener('dd-step', f); }, []);
  return <div class="step" role="group" aria-label={label} ref={box}><button type="button" class="tool" aria-label={`${label}, ${tr('back')}`} onClick={() => go(-1)}><Icon n="back" flip /></button><b role="status">{items[i].ic && <Icon n={items[i].ic} />}{items[i].label}</b><button type="button" class="tool" aria-label={`${label}, ${tr('next')}`} onClick={() => go(1)}><Icon n="chevron" flip /></button></div>;
}

/** Pick one of a few values. */
export function Seg<T extends string | number>({ items, value, onPick, label }: { items: { id: T; label: string }[]; value: T; onPick: (v: T) => void; label: string }) {
  return <div class="seg" role="radiogroup" aria-label={label}>{items.map(i => <button type="button" key={i.id} role="radio" aria-checked={i.id === value} onClick={() => onPick(i.id)}>{i.label}</button>)}</div>;
}

/** A list that opens. The phone shows its own picker for it. */
export function Drop<T extends string>({ items, value, onPick, label }: { items: { id: T; label: string }[]; value: T; onPick: (v: T) => void; label: string }) {
  return <span class="drop"><select aria-label={label} value={value} onChange={e => onPick(e.currentTarget.value as T)}>{items.map(i => <option key={i.id} value={i.id} selected={i.id === value}>{i.label}</option>)}</select><Icon n="chevron" size={20} /></span>;
}

export function Field({ label, hint, children, stack }: { label: string; hint?: ComponentChildren; children: ComponentChildren; stack?: boolean }) {
  return <div class={`field ${stack ? 'field-stack' : ''}`}><div class="field-label">{label}{hint && <small>{hint}</small>}</div><div class="field-control">{children}</div></div>;
}
export function Switch({ label, hint, value, onPick }: { label: string; hint?: string; value: boolean; onPick: (v: boolean) => void }) {
  const { tr } = useUi();
  return <button class="field switch" role="switch" aria-checked={value} onClick={() => onPick(!value)}><span class="field-label">{label}{hint && <small>{hint}</small>}</span><span class="switch-state">{tr(value ? 'on' : 'off')}</span><span class="switch-track"><i /></span></button>;
}
export function Slide({ label, hint, value, min, max, step, show, onPick }: { label: string; hint?: string; value: number; min: number; max: number; step: number; show: string; onPick: (v: number) => void }) {
  return <label class="field"><span class="field-label">{label}{hint && <small>{hint}</small>}</span><span class="field-control slide"><input type="range" min={min} max={max} step={step} value={value} style={{ '--at': `${(value - min) / (max - min) * 100}%` }} onInput={e => onPick(+e.currentTarget.value)} /><output>{show}</output></span></label>;
}

/** Level bar. value is 0 to 100, null means there is no measurement. */
export function Bar({ value, tone }: { value: number | null; tone?: 'low' }) {
  return <span class={`bar ${value === null ? 'bar-none' : ''} ${tone ? `bar-${tone}` : ''}`}><i style={{ width: `${value ?? 0}%` }} /></span>;
}

/** Short points. Mission text may be in another language than the interface, so each line sets its own direction. */
export const Points = ({ ic, items }: { ic: IconName; items: string[] }) => <ul class="ticks">{items.map(x => <li key={x}><Icon n={ic} size={18} /><span dir="auto">{x}</span></li>)}</ul>;
/** Map data credit, required by the licences on every map view. */
export function Credit() { const { tr } = useUi(); return <p class="credit" dir="ltr">{tr('attribution')}</p>; }

export const Empty = ({ ic, children, action }: { ic: IconName; children: ComponentChildren; action?: ComponentChildren }) => <div class="empty"><Icon n={ic} size={36} /><p>{children}</p>{action}</div>;

/** Lanes at a decision point, left to right in every language because roads do not mirror. */
export function LaneStrip({ lanes, own = -1 }: { lanes: LaneAdvice; own?: number }) {
  const { tr } = useUi();
  const good = lanes.good.flatMap((g, i) => g ? [i + 1] : []);
  return <div class={`lanes ${lanes.trust === 'mapped' ? '' : 'lanes-est'}`} dir="ltr" role="img" aria-label={`${tr('lane_good')}: ${good.join(', ')}. ${tr(lanes.trust === 'mapped' ? 'lanes_mapped' : 'lanes_est')}`}>
    {lanes.good.map((g, i) => <span key={i} class={`lane ${g ? 'lane-good' : ''} ${lanes.exitOnly[i] ? 'lane-exit' : ''} ${i === own ? 'lane-own' : ''}`}><LaneArrow turns={lanes.arrows?.[i] ?? null} /></span>)}
  </div>;
}
