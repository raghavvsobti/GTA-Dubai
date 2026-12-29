/** The few words somebody calls out of a window or from the pavement, over the one who says them. */
import '../css/shouts.css';
import { useEffect, useRef, useState } from 'preact/hooks';
import { RTL } from '../../game/streetWords';
import { useUi } from '../ctx';

export function Shouts() {
  const { api, lang } = useUi(), box = useRef<HTMLDivElement>(null), [key, setKey] = useState(''), was = useRef('');
  useEffect(() => { let id = 0; const step = () => { id = requestAnimationFrame(step); const l = api.shouts, k = l.map(s => s.id).join(); if (k !== was.current) { was.current = k; setKey(k); } if (!l.length) return; for (const el of box.current?.children ?? []) { const s = l.find(s => String(s.id) === (el as HTMLElement).dataset.id); if (!s) continue; const half = (el as HTMLElement).offsetWidth / 2 + 8; (el as HTMLElement).style.transform = `translate(-50%, -100%) translate(${Math.max(half, Math.min(innerWidth - half, s.x * innerWidth)).toFixed(1)}px, ${Math.max((el as HTMLElement).offsetHeight + 8, s.y * innerHeight).toFixed(1)}px)`; (el as HTMLElement).dataset.on = String(s.on && s.t > .25); } }; id = requestAnimationFrame(step); return () => cancelAnimationFrame(id); }, [api]);
  void key; return <div class="shouts" ref={box} aria-hidden="true">{api.shouts.map(s => <p key={s.id} data-id={s.id} class="shout"><b dir={RTL.has(s.of) ? 'rtl' : 'ltr'} lang={s.of}>{s.text}</b>{s.mean && <small dir={lang === 'ar' ? 'rtl' : 'ltr'}>{s.mean}</small>}</p>)}</div>;
}
