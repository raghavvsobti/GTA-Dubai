import type { ComponentChildren } from 'preact';
import { useEffect, useId, useState } from 'preact/hooks';
import type { Text } from '../../game/story/types';
import { useStore, useUi } from '../ctx';
import { lw, type LifeWord } from './words';

export const useLife = () => { const { lang, tx } = useUi(); return { w: (k: LifeWord, p?: Record<string, string | number>) => lw(k, lang, p), txt: (s: Text | string) => typeof s === 'string' ? tx(s) : s[lang] }; };
export const Balance = () => { const { api, fmt, tr } = useUi(), p = useStore(api.profile); return <span class="balance"><small>{tr('balance')}</small><b>{fmt.money(p.money)}</b></span>; };

/** A receipt: one line for each amount, the sum under a double rule. */
export const Bill = ({ children }: { children: ComponentChildren }) => <dl class="lf-bill">{children}</dl>;
export function Amount({ label, n, sign, kind = '' }: { label: string; n: number; sign?: '+' | '-'; kind?: 'sum' | 'side' | '' }) {
  const { fmt } = useUi(); return <div class={kind && `lf-${kind}`}><dt>{label}</dt><dd><bdi>{sign === '-' ? '\u2212\u2009' : sign === '+' ? '+\u2009' : ''}{fmt.money(n)}</bdi></dd></div>;
}

/** The picture of an outing. Until it is there, a drawing in the light of its hour. */
export function OutPic({ id, src }: { id: string; src: string }) {
  const [gone, set] = useState(!src); useEffect(() => set(!src), [src]);
  return <span class="lf-pic" aria-hidden="true">{gone ? <Draw id={id} /> : <img src={src} alt="" decoding="async" onError={() => set(true)} />}</span>;
}
const SKY: Record<string, [string, string, string]> = { club: ['#0b1d3a', '#3b2a5c', '#12213a'], safari: ['#e9a15a', '#f6d9a4', '#c4793b'], dhow: ['#0d2a45', '#33638a', '#0a3347'], skydeck: ['#16325c', '#e08a5a', '#16293f'], beachclub: ['#5fb7d4', '#d9f0ee', '#e6cf9f'] };
const LAND: Record<string, string> = {
  club: 'M0 100V64h8V46h14v18h8V36h10V26h4v10h10v26h9V52h16v12h8V40h12v24h9V48h18v20h12V44h8v-8h6v8h8v56z', safari: 'M0 100V70Q30 48 62 66T120 58T160 64V100z', dhow: 'M0 100V74H40Q46 86 58 86H108Q120 84 126 66L134 60 122 74H60L58 60H64V68H104V56H70L84 30 86 56H104V74H160V100z',
  skydeck: 'M0 100V74h10V60h14v14h10V52h8v22h22V60l4-10V24l3-16 3 16v26l4 10v14h14V56h14v18h12V62h10v12h20V100z', beachclub: 'M0 100V74Q60 64 160 72V100zM112 72L114 40Q100 34 94 44Q102 28 114 36Q112 24 100 24Q116 18 118 35Q126 20 138 28Q124 30 120 38Q136 34 138 48Q128 38 118 41L117 72z',
};
function Draw({ id }: { id: string }) {
  const g = useId(), [a, b, c] = SKY[id] ?? SKY.skydeck; return <svg viewBox="0 0 160 100" preserveAspectRatio="xMidYMax slice"><linearGradient id={g} x2="0" y2="1"><stop stop-color={a} /><stop offset="1" stop-color={b} /></linearGradient><rect width="160" height="100" fill={`url(#${g})`} /><circle cx="126" cy="22" r="7" fill="#fff" opacity=".75" /><path d={LAND[id] ?? LAND.skydeck} fill={c} /></svg>;
}
