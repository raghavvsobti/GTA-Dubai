import { useEffect } from 'preact/hooks';
import { useUi } from '../ctx';
import { pw, type PlayWord } from './words';

type P = Record<string, string | number>;
export const usePlay = () => { const { lang } = useUi(); return { w: (k: PlayWord, p?: P) => pw(k, lang, p) }; };
/** Enter starts at once: the go button takes the focus when it is ready and nobody has chosen another control. */
export const useGo = (ready: boolean) => useEffect(() => { if (!ready) return; const id = setTimeout(() => { if (!document.activeElement?.closest('.brief :is(button, input)')) document.querySelector<HTMLElement>('.brief .btn-go:not(:disabled)')?.focus({ preventScroll: true }); }, 80); return () => clearTimeout(id); }, [ready]);
