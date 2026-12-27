/** While driving on a touch device: the screen stays on, Android in a browser goes full screen and sideways, and no gesture zooms the page. */
import { useEffect } from 'preact/hooks';

type Sentinel = { release(): Promise<void> };
export function useComfort(on: boolean) {
  useEffect(() => {
    if (!on) return; let lock: Sentinel | null = null, gone = false;
    const nav = navigator as Navigator & { wakeLock?: { request(t: 'screen'): Promise<Sentinel> } };
    const wake = () => { if (document.visibilityState === 'visible') nav.wakeLock?.request('screen').then(l => { if (gone) void l.release(); else lock = l; }, () => {}); };
    const still = (e: Event) => e.preventDefault();
    // The app is already full screen and sideways. A browser allows both only from a finger.
    const full = () => { if (!/Android/i.test(navigator.userAgent) || 'Capacitor' in window || document.fullscreenElement) return; document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).then(() => (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape')).catch(() => {}); };
    wake(); document.addEventListener('visibilitychange', wake); addEventListener('pointerup', full); document.addEventListener('gesturestart', still); document.addEventListener('contextmenu', still);
    return () => { gone = true; void lock?.release().catch(() => {}); document.removeEventListener('visibilitychange', wake); removeEventListener('pointerup', full); document.removeEventListener('gesturestart', still); document.removeEventListener('contextmenu', still); };
  }, [on]);
}
