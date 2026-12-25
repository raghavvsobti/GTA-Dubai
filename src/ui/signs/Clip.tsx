import { useEffect, useRef, useState } from 'preact/hooks';
import { Clock, PRESSES } from '../../game/theory/engine';
import type { Clip as ClipData } from '../../game/theory/clips';
import { useFrame, useSize } from '../ctx';
import { drawClip } from './clipDraw';

function paint(cv: HTMLCanvasElement | null, w: number, clip: ClipData, t: number) {
  if (!cv || !w) return; const d = Math.min(2, devicePixelRatio || 1), W = Math.round(w * d), H = Math.round(W * 9 / 16); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const g = cv.getContext('2d'); if (g) { g.setTransform(1, 0, 0, 1, 0, 0); drawClip(g, W, H, clip, t); }
}
/** One picture of a clip. */
export function ClipStill({ clip, at, label }: { clip: ClipData; at: number; label: string }) {
  const [box, size] = useSize<HTMLDivElement>(), cv = useRef<HTMLCanvasElement>(null); useEffect(() => paint(cv.current, size.w, clip, at), [clip, at, size.w]);
  return <div class="clip" ref={box}><canvas ref={cv} role="img" aria-label={label} /></div>;
}
/** Plays a clip once and collects the presses. It stands still while the page is hidden. steps = one new picture per second, for players who want less motion. */
export function ClipPlayer({ clip, steps, paused, label, press, count, onEnd }: { clip: ClipData; steps: boolean; paused: boolean; label: string; press: string; count: (n: number) => string; onEnd: (presses: number[]) => void }) {
  const [box, size] = useSize<HTMLDivElement>(), cv = useRef<HTMLCanvasElement>(null), clock = useRef(new Clock()), hits = useRef<number[]>([]), [n, setN] = useState(0), over = useRef(false), last = useRef(-1e9), armed = useRef(false), btn = useRef<HTMLButtonElement>(null), bar = useRef<HTMLElement>(null), stop = useRef(paused); stop.current = paused;
  useEffect(() => { if (!paused) btn.current?.focus({ preventScroll: true }); }, [paused]);
  useFrame(now => {
    if (over.current) return; const t = clock.current.tick(now, document.hidden || paused); paint(cv.current, size.w, clip, steps ? Math.floor(t) : t); if (bar.current) bar.current.style.width = `${Math.min(100, t / clip.length * 100)}%`;
    if (t >= clip.length) { over.current = true; onEnd(hits.current); }
  }, [size.w]);
  const hit = () => { const now = performance.now(); if (over.current || now - last.current < 250 || hits.current.length > PRESSES) return; last.current = now; hits.current.push(clock.current.time); setN(hits.current.length); };
  // A pointer or a key counts when it goes down, and the click after it does not count again. Screen readers and gamepads send only a click.
  useEffect(() => { const key = (e: KeyboardEvent) => { if (stop.current || e.key !== ' ' && e.key !== 'Enter' || (e.target as Element)?.closest?.('[data-back]')) return; e.preventDefault(); if (!e.repeat) hit(); }; addEventListener('keydown', key); return () => removeEventListener('keydown', key); }, []);
  return <div class="clip-play">
    <div class="clip" ref={box} onPointerDown={e => { if (e.button === 0) hit(); }}><canvas ref={cv} role="img" aria-label={label} /><span class="clip-time"><i ref={bar} /></span></div>
    <button ref={btn} type="button" class="btn btn-go clip-press" onPointerDown={e => { if (e.button === 0) { armed.current = true; hit(); } }} onKeyUp={e => { if (e.key === ' ') e.preventDefault(); }} onClick={() => { if (armed.current) armed.current = false; else hit(); }}><span>{press}</span></button>
    <p class="clip-count" role="status">{n > 0 && count(n)}</p>
  </div>;
}
