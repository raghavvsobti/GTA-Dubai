import type { ComponentChildren, JSX } from 'preact';
import type { LaneAdvice } from '../core/guidance';
import { useUi } from './ctx';
import type { Key, Params } from './i18n';
import { Icon, LaneArrow, type IconName } from './icons';

/** Both sign languages at equal weight, the player's language first. */
export function Bi({ k, p }: { k: Key; p?: Params }) {
  const { tr, tr2, lang } = useUi();
  return <span class="bi"><span class="bi-a">{tr(k, p)}</span><span class="bi-b" lang={lang === 'ar' ? 'en' : 'ar'} dir={lang === 'ar' ? 'ltr' : 'rtl'}>{tr2(k, p)}</span></span>;
}

type BtnProps = Omit<JSX.IntrinsicElements['button'], 'icon'> & { look?: 'go' | 'plain' | 'quiet' | 'danger'; ic?: IconName; children?: ComponentChildren };
export function Btn({ look = 'plain', ic, children, class: cls = '', ...rest }: BtnProps) {
  return <button type="button" class={`btn btn-${look} ${cls}`} {...rest}>{ic && <Icon n={ic} size={20} />}{children && <span>{children}</span>}</button>;
}

interface SheetProps { title: Key; children: ComponentChildren; foot?: ComponentChildren; side?: ComponentChildren; onBack?: () => void; note?: ComponentChildren }
/** A screen: a sign on top, a daylight panel below it, the live scene beside it. */
export function Sheet({ title, children, foot, side, onBack, note }: SheetProps) {
  const { back, tr } = useUi();
  return <main class="sheet">
    <header class="sheet-sign sign"><button class="sign-back" aria-label={tr('back')} onClick={onBack ?? back} data-back><Icon n="back" flip /></button><h1><Bi k={title} /></h1>{note && <div class="sheet-note">{note}</div>}</header>
    {side}
    <div class="sheet-body">{children}</div>
    {foot && <footer class="sheet-foot">{foot}</footer>}
  </main>;
}

export function Tabs<T extends string>({ items, value, onPick, label }: { items: { id: T; label: string }[]; value: T; onPick: (v: T) => void; label: string }) {
  return <nav class="tabs" aria-label={label}>{items.map(i => <button key={i.id} aria-current={i.id === value ? 'page' : undefined} onClick={() => onPick(i.id)}>{i.label}</button>)}</nav>;
}

/** Pick one of a few values. */
export function Seg<T extends string | number>({ items, value, onPick, label }: { items: { id: T; label: string }[]; value: T; onPick: (v: T) => void; label: string }) {
  return <div class="seg" role="radiogroup" aria-label={label}>{items.map(i => <button key={i.id} role="radio" aria-checked={i.id === value} onClick={() => onPick(i.id)}>{i.label}</button>)}</div>;
}

export function Field({ label, hint, children, stack }: { label: string; hint?: string; children: ComponentChildren; stack?: boolean }) {
  return <div class={`field ${stack ? 'field-stack' : ''}`}><div class="field-label">{label}{hint && <small>{hint}</small>}</div><div class="field-control">{children}</div></div>;
}
export function Switch({ label, hint, value, onPick }: { label: string; hint?: string; value: boolean; onPick: (v: boolean) => void }) {
  const { tr } = useUi();
  return <button class="field switch" role="switch" aria-checked={value} onClick={() => onPick(!value)}><span class="field-label">{label}{hint && <small>{hint}</small>}</span><span class="switch-state">{tr(value ? 'on' : 'off')}</span><span class="switch-track"><i /></span></button>;
}
export function Slide({ label, value, min, max, step, show, onPick }: { label: string; value: number; min: number; max: number; step: number; show: string; onPick: (v: number) => void }) {
  return <label class="field"><span class="field-label">{label}</span><span class="field-control slide"><input type="range" min={min} max={max} step={step} value={value} style={{ '--at': `${(value - min) / (max - min) * 100}%` }} onInput={e => onPick(+e.currentTarget.value)} /><output>{show}</output></span></label>;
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
