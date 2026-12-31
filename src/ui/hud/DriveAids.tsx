import { useEffect, useRef, useState } from 'preact/hooks';
import { useHud, useUi } from '../ctx';
import { sw } from '../screens/setWords';
import '../css/aids.css';

/** The speed readout remains in its original slot on all three displays. */
export function DriveAids() {
  const { api, lang, tr } = useUi();
  const [open, setOpen] = useState(false), [offset, setOffset] = useState(0);
  const box = useRef<HTMLSpanElement>(null);
  const cruise = useHud(h => h.cruiseKmh), driver = useHud(h => h.chauffeur);
  const allowed = useHud(h => h.canCruise), available = useHud(h => h.canChauffeur), moving = useHud(h => h.speed >= 20 && h.gear !== 'R' && !h.handbrake);
  const hidden = useHud(h => h.ride || !!h.yard || !!h.track);
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const close = () => setOpen(false);
    const timer = setTimeout(close, 6500);
    document.addEventListener('pointerdown', outside, true);
    window.addEventListener('resize', close);
    return () => { clearTimeout(timer); document.removeEventListener('pointerdown', outside, true); window.removeEventListener('resize', close); };
  }, [open]);
  if (hidden) return null;
  const current = driver ? sw('chauffeur', lang) : cruise ? sw('cruise', lang) + ' ' + Math.round(cruise) + ' ' + tr('kmh') : '';
  return <span class="aid-anchor" ref={box} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
    <button type="button" class="aid-open" aria-expanded={open} aria-label={sw('drive', lang) + ' ' + current} title={sw('driveMenu', lang)} onClick={e => {
      const r = e.currentTarget.getBoundingClientRect(), x = r.left + r.width / 2;
      const margin = Math.min(112, innerWidth / 2);
      setOffset(Math.max(margin, Math.min(x, innerWidth - margin)) - x);
      setOpen(!open);
    }}><span aria-hidden="true" /></button>
    {!open && current && <span class="aid-active">{current}</span>}
    {open && <span class="aid-menu" style={{ marginLeft: offset }} role="group" aria-label={sw('drive', lang)}>
      <button type="button" aria-pressed={!!cruise} disabled={!cruise && (!allowed || !moving || driver)} onClick={() => { api.toggleCruise(); setOpen(false); }}>
        {sw('cruise', lang)}{cruise ? ' ' + Math.round(cruise) : !moving && <small>{sw('cruiseMin', lang)}</small>}
      </button>
      <button type="button" aria-pressed={driver} disabled={!driver && !available} onClick={() => { api.toggleChauffeur(); setOpen(false); }}>
        {sw('chauffeur', lang)}{!driver && !available && <small>{sw('routeFirst', lang)}</small>}
      </button>
    </span>}
  </span>;
}
