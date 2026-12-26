import { useEffect, useRef, useState } from 'preact/hooks';
import { nextStation, type Station } from '../../game/play/stations';
import { useHud, useUi } from '../ctx';
import { Icon } from '../icons';
import { usePlay } from '../play/use';

const NAME = { off: 'r_none', oud: 'st_oud', night: 'st_night', calm: 'st_calm', talk: 'st_talk' } as const;
/** One key in the row of keys. It opens the radio: previous, next, off and volume. A new station shows its name for a moment. */
export function RadioKey() {
  const { api, settings } = useUi(), { w } = usePlay(), [open, setOpen] = useState(false), [fresh, setFresh] = useState(false), st = settings.radio, was = useRef(st), last = useRef<Station>('oud'), idle = useRef(0); if (st !== 'off') last.current = st;
  const wake = () => { clearTimeout(idle.current); idle.current = window.setTimeout(() => setOpen(false), 7000); };
  useEffect(() => { if (was.current === st) return; was.current = st; setFresh(true); const id = setTimeout(() => setFresh(false), 2600); return () => clearTimeout(id); }, [st]); useEffect(() => () => clearTimeout(idle.current), []);
  const set = (radio: Station) => { api.settings.patch({ radio }); wake(); };
  return <div class="radio"><button type="button" class="tool" aria-label={`${w(open ? 'r_close' : 'r_open')}. ${w(NAME[st])}`} aria-expanded={open} onClick={() => { setOpen(!open); if (!open) wake(); }}><Icon n="radio" /></button>
    {open ? <section class="radio-box" aria-label={w('radio')} onPointerDown={wake}>
      <div class="radio-row" dir="ltr"><button type="button" class="tool" aria-label={w('r_prev')} onClick={() => set(nextStation(st, -1))}><Icon n="prev" /></button><b aria-live="polite" dir="auto">{w(NAME[st])}</b><button type="button" class="tool" aria-label={w('r_next')} onClick={() => set(nextStation(st, 1))}><Icon n="next" /></button></div>
      <label class="radio-vol"><span>{w('r_vol')}</span><input type="range" min={0} max={1} step={.05} value={settings.music} style={{ '--at': `${settings.music * 100}%` }} onInput={e => { api.settings.patch({ music: +e.currentTarget.value }); wake(); }} /></label>{settings.music === 0 && st !== 'off' && <small>{w('r_mute')}</small>}
      <button type="button" class="btn btn-plain" onClick={() => set(st === 'off' ? last.current : 'off')}>{w(st === 'off' ? 'r_on' : 'r_off')}</button>
    </section> : fresh && <div class="radio-name" role="status">{w('radio')}: <b>{w(NAME[st])}</b></div>}</div>;
}
/** What the talk station says, as text. News of the traffic carry the mark of the simulation. */
export function RadioTalk() {
  const { w } = usePlay(), line = useHud(h => h.radio?.line ?? ''), news = useHud(h => !!h.radio?.news); if (!line) return null;
  return <p class="radio-talk" role="status" key={line}><small>{w('st_talk')}, {w(news ? 'r_news' : 'r_tip')}</small><span>{line}</span></p>;
}
