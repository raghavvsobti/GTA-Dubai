import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { useUi } from './ctx';
import { Icon } from './icons';

export interface WordItem { id: string; title: string; sub?: ComponentChildren; /** at the end of the line, short */ tag?: ComponentChildren; /** why it is closed */ lock?: string; go(): void }

/** The arrow that is painted on a lane. It lies beside the word that Enter opens. */
export const LaneMark = () => <svg class="lane-mark flip" viewBox="0 0 64 24" aria-hidden="true"><path d="M0 9h36V2l28 10-28 10v-7H0z" fill="currentColor" /></svg>;

/** A list of big words. The mouse, the arrow keys and the gamepad move one mark over it. A closed word says what opens it. */
export function Words({ items, label, start, onAt, cls = '' }: { items: WordItem[]; label: string; /** the word that has the mark first */ start?: string; onAt?: (id: string) => void; cls?: string }) {
  const { toast } = useUi(), box = useRef<HTMLElement>(null), [at, setAt] = useState(start && items.some(i => i.id === start) ? start : items[0]?.id), now = items.some(i => i.id === at) ? at : items[0]?.id;
  useEffect(() => { if (now) onAt?.(now); }, [now]);
  useEffect(() => { box.current?.querySelector?.<HTMLElement>('[data-on="true"]')?.focus({ preventScroll: true }); }, []);
  return <nav class={`words ${cls}`} aria-label={label} ref={box} data-n={items.length}>{items.map(i => <button key={i.id} type="button" class="word" data-id={i.id} data-on={i.id === now} aria-disabled={i.lock ? true : undefined} onFocus={() => setAt(i.id)} onMouseEnter={() => setAt(i.id)} onClick={() => i.lock ? toast(i.lock) : i.go()}>
    <span class="word-in"><LaneMark /><b dir="auto">{i.title}</b>{i.lock ? <small><Icon n="lock" size={18} />{i.lock}</small> : i.sub && <small>{i.sub}</small>}</span>{i.tag && <em>{i.tag}</em>}</button>)}</nav>;
}
