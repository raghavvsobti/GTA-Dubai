import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { useUi } from '../ctx';
import { w, type Word } from './words';

/** Story icons on the same grid as src/ui/icons.tsx. */
const PATHS = {
  chat: 'M4 5h16v11H11l-5 4v-4H4z', call: 'M6 4h3l1.5 4.5L8 10a12 12 0 0 0 6 6l1.5-2.5L20 15v3a2 2 0 0 1-2 2A14 14 0 0 1 4 6a2 2 0 0 1 2-2z', doc: 'M3 6h18v12H3zM7 10a1.6 1.6 0 1 0 3.2 0 1.6 1.6 0 0 0-3.2 0zM5.8 15c.6-2 5-2 5.6 0M14 10.5h4M14 14h4', list: 'M4 7l1.5 1.5L8 6M4 15l1.5 1.5L8 14M12 7.5h8M12 15.5h8',
  album: 'M4 4h16v13H4zM4 14l5-5 4 4 3-3 4 4M15.500 7.500h.01M8 20.500h8',
  send: 'M4 11.5L20 4l-5 16-4-6.5zM11 13.5L20 4', log: 'M5 6h14M5 11h9M5 16h12', dice: 'M5 5h14v14H5zM9 9h.01M15 9h.01M12 12h.01M9 15h.01M15 15h.01', shirt: 'M8 4L3 8l2.5 3.5L7 10.5V20h10v-9.5l1.5 1L21 8l-5-4a4 4 0 0 1-8 0z', hair: 'M6.5 13C4 6 8 4 12 4s8 2 5.5 9M8 11v3a4 4 0 0 0 8 0v-3c-3 0-5-1-6-3-.5 1.5-1 2.5-2 3zM10 20h4', body: 'M12 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM5 20c0-9 14-9 14 0z', sms: 'M4 6h16v12H4zM4 7l8 6 8-6',
};
export type GlyphName = keyof typeof PATHS;
export const Glyph = ({ n, size = 24, flip }: { n: GlyphName; size?: number; flip?: boolean }) => <svg class={flip ? 'ic flip' : 'ic'} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={PATHS[n]} /></svg>;
/** Hang up is the call icon, turned. */
export const HangUp = ({ size = 28 }: { size?: number }) => <span class="st-hang"><Glyph n="call" size={size} /></span>;

export const useWord = () => { const { lang } = useUi(); return (k: Word, p?: Record<string, string | number>) => w(k, lang, p); };
/** No movement: the player's setting or the setting of the device. */
export function useStill() { const { settings } = useUi(), sys = useMemo(() => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches, []); return settings.reduceMotion || sys; }
/** Follows a media query, such as a wide and low screen. */
export function useMedia(query: string) {
  const list = useMemo(() => typeof matchMedia === 'function' ? matchMedia(query) : null, [query]), [on, set] = useState(!!list?.matches);
  useEffect(() => { if (!list) return; const f = () => set(list.matches); f(); list.addEventListener('change', f); return () => list.removeEventListener('change', f); }, [list]);
  return on;
}

/** Lane marks that light up along the way, like on the loading screen. */
export function Dashes({ n, at, label }: { n: number; at: number; label?: string }) {
  return <span class="st-dashes" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : 'true'}>{Array.from({ length: n }, (_, i) => <i key={i} class={i < at ? 'on' : ''} />)}</span>;
}

/** Shows a text word by word. The hidden rest keeps its room, so nothing jumps. */
export function useReveal(words: string[], key: string, still: boolean): [shown: number, all: () => void] {
  const [at, set] = useState({ key, n: 0 }), n = still ? words.length : at.key === key ? at.n : 0;
  useEffect(() => { if (n >= words.length) return; const id = setTimeout(() => set({ key, n: n + 1 }), 24 + words[n].length * 9); return () => clearTimeout(id); }, [n, key, words.length]);
  return [n, () => set({ key, n: words.length })];
}
export const Words = ({ list, shown }: { list: string[]; shown: number }) => <span aria-hidden="true">{list.slice(0, shown).join('')}<span class="st-rest">{list.slice(shown).join('')}</span></span>;

/** A press this long runs, one line each RUN_STEP ms. */
const RUN_AFTER = 420, RUN_STEP = 150;
/** Space or Enter goes on when no control has the focus. With `run`, a held key, button or finger goes through the lines fast.
 *  `down` starts a held press of the pointer, `ran` tells a click that its press already went through lines. */
export function useAdvance(go: () => void, run?: () => void) {
  const cur = useRef({ go, run }), id = useRef<ReturnType<typeof setTimeout>>(undefined), done = useRef(false), at = useRef({ x: 0, y: 0 }); cur.current = { go, run };
  const stop = () => clearTimeout(id.current), start = () => { stop(); done.current = false; const step = () => { if (!cur.current.run) return; done.current = true; cur.current.run(); id.current = setTimeout(step, RUN_STEP); }; if (cur.current.run) id.current = setTimeout(step, RUN_AFTER); };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== ' ' && e.key !== 'Enter') return; if (e.repeat) { e.preventDefault(); return; }
      const el = document.activeElement, main = !!el?.matches('[data-run]'); if (el && el !== document.body && !main && el.matches('button, a, input, textarea, [tabindex]')) return; start(); if (main) return; e.preventDefault(); cur.current.go();
    }, move = (e: PointerEvent) => { if (Math.hypot(e.clientX - at.current.x, e.clientY - at.current.y) > 9) stop(); };
    addEventListener('keydown', key); addEventListener('keyup', stop); addEventListener('pointerup', stop); addEventListener('pointercancel', stop); addEventListener('pointermove', move); addEventListener('blur', stop);
    return () => { stop(); removeEventListener('keydown', key); removeEventListener('keyup', stop); removeEventListener('pointerup', stop); removeEventListener('pointercancel', stop); removeEventListener('pointermove', move); removeEventListener('blur', stop); };
  }, []);
  return { down: (e: { clientX: number; clientY: number }) => { at.current = { x: e.clientX, y: e.clientY }; start(); }, ran: () => { const r = done.current; done.current = false; return r; } };
}
/** Puts the focus on the main button when a screen opens or changes. */
export function useFocus<T extends HTMLElement>(dep: unknown) { const ref = useRef<T>(null), { input } = useUi(); useEffect(() => { ref.current?.focus({ preventScroll: true, focusVisible: input === 'keyboard' || input === 'gamepad' } as FocusOptions); }, [dep]); return ref; }
/** Read to a screen reader, not shown. */
export const Aloud = ({ children }: { children: string }) => <p class="st-aloud" aria-live="polite">{children}</p>;
