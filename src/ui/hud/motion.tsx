/** The motion sensor of a phone: what steers now, the listening, the question of an iPhone and the fallback to the wheel. */
import { useEffect } from 'preact/hooks';
import { Store } from '../../core/store';
import { steering, Tilt, type Steering } from '../../core/tilt';
import { useStore, useUi } from '../ctx';
import { Icon } from '../icons';
import { word } from './words';

/** Without an event after this time there is no sensor. */
const WAIT = 2000;
type Motion = { requestPermission?: () => Promise<string> };
const events = (): Motion | undefined => (typeof window === 'undefined' ? undefined : window.DeviceOrientationEvent as unknown as Motion | undefined);
/** For this visit only: dead = no sensor or no permission, granted = the browser said yes. */
const state = new Store({ dead: false, granted: false });
const tilt = new Tilt();
let watching = false;
/** Only iPhone and iPad have to ask. Chrome has the question too, but Android gives the events without it, and a page without them falls back anyway. */
const apple = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || /Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;

export const recentre = () => tilt.recentre();
/** The player chose tilt again: try once more. */
export const retry = () => { state.patch({ dead: false }); tilt.recentre(); };

export function useMotion(): { layout: Steering; offer: boolean; allow: () => void; listen: boolean } {
  const { api, settings, lang, toast } = useUi(), s = useStore(state), m = events(), ask = !!m?.requestPermission && apple(), coarse = matchMedia('(pointer: coarse)').matches;
  // A new drive takes its neutral from the hold at its start. A pause keeps it.
  useEffect(() => { if (watching) return; watching = true; api.screen.subscribe(v => { if (v !== 'driving' && v !== 'paused' && v !== 'settings' && v !== 'map') tilt.recentre(); }); }, []);
  const layout = steering({ layout: settings.touchLayout, auto: settings.touchAuto, forced: settings.input === 'tilt', motion: !!m, ask: ask && !s.granted, coarse, dead: s.dead });
  const offer = !!m && ask && !s.granted && !s.dead && coarse && settings.touchAuto && !settings.tiltAsked;
  const answer = (ok: boolean) => { state.patch(ok ? { granted: true } : { dead: true }); if (!ok) toast(word('denied', lang)); };
  const request = () => m?.requestPermission?.().then(r => answer(r === 'granted'), () => answer(false));
  const allow = () => { api.settings.patch({ tiltAsked: true }); void request()?.then(() => { if (state.value.granted) api.settings.patch({ touchLayout: 'tilt', touchAuto: false }); else api.settings.patch({ touchLayout: 'wheel', touchAuto: false }); }); };
  // Said yes on an earlier visit: the browser wants the question again, from a finger. It goes with the first touch.
  const again = layout === 'tilt' && ask && !s.granted;
  useEffect(() => { if (!again) return; const go = () => void request(); addEventListener('pointerup', go, { once: true }); return () => removeEventListener('pointerup', go); }, [again]);
  return { layout, offer, allow, listen: layout === 'tilt' && (!ask || s.granted) };
}

/** Listens while it is on the screen and turns the angles of the phone into the wheel. */
export function TiltSensor({ listen }: { listen: boolean }) {
  const { api, settings, lang, toast } = useUi(), range = settings.tiltRange;
  useEffect(() => {
    if (!listen) return; let heard = false;
    const read = (e: DeviceOrientationEvent) => { if (e.beta === null || e.gamma === null) return; heard = true; const angle = screen.orientation?.angle ?? (window as unknown as { orientation?: number }).orientation ?? 0; api.touch({ tilt: tilt.step(e.beta, e.gamma, (angle + 360) % 360, e.timeStamp, range) }); };
    addEventListener('deviceorientation', read);
    const late = setTimeout(() => { if (heard) return; state.patch({ dead: true }); toast(word('nosensor', lang)); }, WAIT);
    return () => { clearTimeout(late); removeEventListener('deviceorientation', read); api.touch({ tilt: 0 }); };
  }, [listen, range]);
  return null;
}

/** An iPhone is asked once, at the first drive. Leaving that drive without an answer counts as no. */
export function TiltOffer({ allow }: { allow: () => void }) {
  const { api, lang } = useUi();
  useEffect(() => () => { if (api.screen.value === 'results' || api.screen.value === 'menu') api.settings.patch({ tiltAsked: true }); }, []);
  return <button type="button" class="btn btn-go tilt-offer" onClick={allow}><Icon n="phone" size={20} /><span>{word('offer', lang)}</span></button>;
}

/** In the pause menu, while the phone steers. */
export function CentreRow() {
  const { api, lang } = useUi(), { layout } = useMotion(); if (layout !== 'tilt' || !matchMedia('(pointer: coarse)').matches) return null;
  return <button type="button" class="pause-row" onClick={() => { recentre(); api.resume(); }}><Icon n="phone" size={24} /><b>{word('centre', lang)}</b></button>;
}
