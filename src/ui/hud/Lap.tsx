import { lapText } from '../../game/play/track';
import { useHud, useUi } from '../ctx';
import { Icon } from '../icons';
import { usePlay } from '../play/use';
import { whyText } from '../play/words';

/** The clock of a track day and the next bend. */
export function LapBox() {
  const { fmt, lang } = useUi(), { w } = usePlay(), on = useHud(h => !!h.track), t = useHud(h => h.track?.t == null ? -1 : Math.floor(h.track.t * 10) / 10), no = useHud(h => h.track?.no ?? 0), best = useHud(h => h.track?.best ?? -1), last = useHud(h => h.track?.last?.time ?? -1), lastOk = useHud(h => !!h.track?.last?.clean), clean = useHud(h => h.track?.clean !== false), why = useHud(h => h.track?.why ? whyText(h.track.why, lang) : ''), gap = useHud(h => h.track?.gap == null ? 99999 : Math.round(h.track.gap * 10) / 10); if (!on) return null;
  return <section class="lap" aria-label={w('t_day')}><small>{t < 0 ? w('t_first') : w('t_lap', { n: fmt.num(no) })}</small><b class="lap-t" dir="ltr">{t < 0 ? '0:00.0' : lapText(t).slice(0, -1)}</b>
    {gap !== 99999 && clean && <span class={gap > 0 ? 'lap-slow' : 'lap-fast'}><span dir="ltr" aria-hidden="true">{gap > 0 ? '+' : gap < 0 ? '-' : ''}{Math.abs(gap).toFixed(1)}</span><span class="sr">{w(gap > 0 ? 't_behind' : 't_ahead', { s: Math.abs(gap).toFixed(1) })}</span></span>}
    {!clean && t >= 0 && <p role="status"><Icon n="hazard" size={16} /> {w('t_dirty')}. {why}</p>}
    <dl>{last > 0 && <div><dt>{w('t_last')}</dt><dd dir="ltr" class={lastOk ? '' : 'lap-off'}>{lapText(last)}</dd></div>}{best > 0 && <div><dt>{w('t_record')}</dt><dd dir="ltr">{lapText(best)}</dd></div>}</dl></section>;
}
export function BendSign() {
  const { fmt } = useUi(), { w } = usePlay(), k = useHud(h => { const b = h.track?.bend; return b && b.dist < 320 ? `${b.n}|${b.way}|${b.kmh}|${b.dist <= 0 ? 0 : Math.ceil(b.dist / 20) * 20}` : ''; }); if (!k) return null; const [n, way, v, d] = k.split('|'), now = d === '0';
  return <section class={`bend ${now ? 'bend-now' : ''}`} aria-live="off"><span class={way === "right" ? 'bend-i bend-r' : 'bend-i'}><Icon n="back" size={44} /></span><div><b>{now ? w('t_brake') : w('t_brake_in', { d: fmt.dist(+d) })}</b><span>{w('t_bend', { n: fmt.num(+n) })}: {w(way === 'left' ? 't_left' : 't_right', { v: fmt.num(+v) })}</span></div></section>;
}
