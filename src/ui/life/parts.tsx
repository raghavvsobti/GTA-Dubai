import type { ComponentChildren } from 'preact';
import type { Text } from '../../game/story/types';
import { photoOf } from '../art';
import { useUi } from '../ctx';
import { Pic } from '../parts';
import { lw, type LifeWord } from './words';

export const useLife = () => { const { lang, tx } = useUi(); return { w: (k: LifeWord, p?: Record<string, string | number>) => lw(k, lang, p), txt: (s: Text | string) => typeof s === 'string' ? tx(s) : s[lang] }; };

/** A receipt: one line for each amount, the sum under a double rule. */
export const Bill = ({ children }: { children: ComponentChildren }) => <dl class="lf-bill">{children}</dl>;
export function Amount({ label, n, sign, kind = '' }: { label: string; n: number; sign?: '+' | '-'; kind?: 'sum' | 'side' | '' }) {
  const { fmt } = useUi(); return <div class={kind && `lf-${kind}`}><dt>{label}</dt><dd><bdi>{sign === '-' ? '\u2212\u2009' : sign === '+' ? '+\u2009' : ''}{fmt.money(n)}</bdi></dd></div>;
}

const PLACE: Record<string, number> = { dhow: 27, skydeck: 13, beachclub: 79 };
/** The picture of an outing. Without one, the photo of a place like it. */
export const outArt = (id: string, src: string) => PLACE[id] ? photoOf(PLACE[id]) : src;
export const OutPic = ({ id, src }: { id: string; src: string }) => <Pic src={outArt(id, src)} eager />;
