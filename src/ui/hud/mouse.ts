/** Looking round with the mouse, as in a big console game: a click into the street takes the mouse, the next click gives it back, Esc pauses. */
import { useEffect } from 'preact/hooks';
import type { GameApi, Lang } from '../../game/api';
import { word } from './words';

/** The player had the mouse in the street, so it goes back there after a pause. */
let wish = false, told = false;
/** A press that moved further is a drag, not a click. */
const STILL = 5;

export function useMouseLook(on: boolean, api: GameApi, lang: Lang, toast: (t: string) => void) {
  useEffect(() => {
    /* the whole page holds the mouse: the layer below changes when you get out of the car */ const el = document.body; if (!on || !el.requestPointerLock) return; let x = 0, y = 0, off = false;
    const mine = () => document.pointerLockElement === el, take = () => { try { const p = el.requestPointerLock() as unknown as Promise<void> | undefined; p?.catch?.(() => {}); } catch { /* no mouse to take: dragging still works */ } };
    const down = (e: PointerEvent) => { x = e.clientX; y = e.clientY; };
    const click = (e: MouseEvent) => { const kind = (e as PointerEvent).pointerType; if (kind && kind !== 'mouse' || !e.detail) return; if (mine()) { if (api.gang.holds) return; /* there a click is a blow, Esc gives the mouse back */ wish = false; document.exitPointerLock(); } else if ((e.target as Element)?.classList?.contains('orbit') && Math.hypot(e.clientX - x, e.clientY - y) < STILL) { wish = true; take(); } };
    const move = (e: MouseEvent) => { if (mine() && Math.abs(e.movementX) < 400 && Math.abs(e.movementY) < 400 /* some systems jump once at the start */) api.orbit(e.movementX, e.movementY); };
    const wheel = (e: WheelEvent) => { if (mine()) api.orbit(0, 0, Math.max(-3, Math.min(3, -e.deltaY * (e.deltaMode ? 33 : 1) / 100))); };
    const change = () => { if (mine()) { if (!told) { told = true; toast(word('mouse', lang)); } } else if (wish && !off) setTimeout(() => { if (!off && wish && api.screen.value === 'driving' && document.hasFocus()) api.pause(); }); };
    const l: [string, (e: any) => void][] = [['pointerdown', down], ['click', click], ['mousemove', move], ['wheel', wheel], ['pointerlockchange', change]]; for (const [n, f] of l) document.addEventListener(n, f, { passive: true }); if (wish) take();
    return () => { off = true; for (const [n, f] of l) document.removeEventListener(n, f); if (mine()) document.exitPointerLock(); };
  }, [on]);
}
