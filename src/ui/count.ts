import { useEffect, useState } from 'preact/hooks';
import { useStill } from './story/parts';

/** A number that runs up to its value. With reduced motion it stands at once. */
export function useCount(to: number, from = 0, wait = 0, ms = 900) {
  const still = useStill(), [n, set] = useState(still ? to : from);
  useEffect(() => {
    if (still || from === to || typeof requestAnimationFrame !== 'function') { set(to); return; } let id = 0, t0 = 0;
    const step = (t: number) => { t0 ||= t + wait; const p = Math.max(0, Math.min(1, (t - t0) / ms)); set(p === 1 ? to : from + (to - from) * (1 - (1 - p) ** 3)); if (p < 1) id = requestAnimationFrame(step); };
    id = requestAnimationFrame(step); return () => cancelAnimationFrame(id);
  }, [to, from, still]); return n;
}
