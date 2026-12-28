import '../css/health.css';
import { useEffect, useRef, useState } from 'preact/hooks';
import { lifeText } from '../../game/drink';
import { LOW } from '../../game/health';
import { useHud, useUi } from '../ctx';
import { Cap } from './DoorKey';

/** Your health at the small map: a strip of four fields. Full and calm it is only a thin line. */
export function Life() {
  const { lang, fmt, settings } = useUi(), v = useHud(h => h.body ? Math.ceil(h.body.v) : -1), n = useHud(h => h.body?.n ?? 0), up = useHud(h => !!h.body?.up), guard = useHud(h => !!h.body?.guard), breath = useHud(h => h.body?.breath ?? -1), [awake, setAwake] = useState(true), [said, setSaid] = useState(''), was = useRef(false);
  const busy = v < 100 || guard; useEffect(() => { setAwake(true); if (busy) return; const id = setTimeout(() => setAwake(false), 4000); return () => clearTimeout(id); }, [busy, n]);
  useEffect(() => { if (v < 0) return; if (v < LOW && !was.current) { was.current = true; setSaid(lifeText('low', lang)); } else if (v >= 100 && was.current) { was.current = false; setSaid(lifeText('fine', lang)); } }, [v, lang]);
  if (v < 0) return null; const low = v < LOW, number = awake && (low || settings.textScale >= 1.15);
  return <div class="life" data-calm={!awake} data-low={low} data-up={up} data-guard={guard}>
    <div class="life-row"><svg viewBox="0 0 16 16" aria-hidden="true"><path d={guard ? 'M8 1l6 2v5c0 3.500-2.500 6-6 7-3.500-1-6-3.500-6-7V3z' : low ? 'M8 1.500l7 13H1zM7.200 6h1.600v4.200H7.200zM7.200 11.300h1.600v1.600H7.200z' : 'M6 1h4v5h5v4h-5v5H6v-5H1V6h5z'} fill-rule="evenodd" /></svg>
      <div class="life-bar" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={v} aria-label={lifeText('health', lang)}><i class="life-lost" style={{ width: `${v}%` }} /><i class="life-is" style={{ width: `${v}%` }} /></div>{number && <b dir="ltr">{fmt.num(v)}</b>}</div>
    {breath >= 0 && <div class="life-row life-air" data-low={breath < 33}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 6a3.500 3.500 0 1 1 0 7 3.500 3.500 0 0 1 0-7zM12 2a2.500 2.500 0 1 1 0 5 2.500 2.500 0 0 1 0-5zM12.500 9.500a1.500 1.500 0 1 1 0 3 1.500 1.500 0 0 1 0-3z" /></svg><div class="life-bar" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={breath} aria-label={lifeText('breath', lang)}><i class="life-is" style={{ width: `${breath}%` }} /></div>{(breath < 33 || settings.textScale >= 1.15) && <b dir="ltr">{fmt.num(breath)}</b>}</div>}
    <span class="life-said" role="status">{said}</span></div>;
}
/** The edge of the picture on the side that the hit came from. */
export function Edge() { const n = useHud(h => h.body?.n ?? 0), side = useHud(h => h.body?.side ?? 'all'), first = useRef(n); return n && n !== first.current ? <i key={n} class={`life-edge life-${side}`} aria-hidden="true" /> : null; }
/** At a counter, when you are not at your best. */
export function Drink() { const { api, lang, fmt } = useUi(), what = useHud(h => h.body?.drink ?? ''), n = useHud(h => h.body?.price ?? 0); return what ? <button type="button" class="photo-key life-drink" onClick={() => api.drink()}><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d={what === 'karak' ? 'M5 8h12v2h1.500a3 3 0 0 1 0 6H16.700l-.7 4H6zM17 12v2h1.500a1 1 0 0 0 0-2zM8 2h2v4H8zM12 2h2v4h-2z' : 'M9.500 2h5v3l1.500 2.500V21a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V7.500L9.500 5z'} /></svg><span>{lifeText(what as 'karak', lang)} <small>{n ? lifeText('aed', lang, { n: fmt.num(n) }) : lifeText('free', lang)}</small></span><Cap a="door" /></button> : null; }
