import { useEffect, useState } from 'preact/hooks';
import { Front } from '../Cover';
import { useStore, useUi } from '../ctx';
import { dict, languages } from '../i18n';
import { minutesLeft } from '../../core/shelf';
import { Icon } from '../icons';
import { Btn, Seg } from '../parts';
import { Wait } from '../Wait';

/** A phone that goes dark stops the page, and the download with it. */
function useAwake(on: boolean) {
  useEffect(() => {
    if (!on) return; let lock: { release(): Promise<void> } | null = null, gone = false; const nav = navigator as Navigator & { wakeLock?: { request(t: 'screen'): Promise<{ release(): Promise<void> }> } };
    const wake = () => { if (document.visibilityState === 'visible') nav.wakeLock?.request('screen').then(l => { if (gone) void l.release(); else lock = l; }, () => {}); }; wake(); document.addEventListener('visibilitychange', wake);
    return () => { gone = true; void lock?.release().catch(() => {}); document.removeEventListener('visibilitychange', wake); };
  }, [on]);
}

/** Before the first drive: the whole game comes to the device. First its size and one button, then how far it is. See src/game/stock.ts. */
export function Download() {
  const { api, tr, fmt, lang } = useUi(), v = useStore(api.stock.view), mb = (n: number) => tr('u_mb', { n: fmt.num(Math.max(1, Math.round(n / 1e6))) }), runs = v.phase === 'get' || v.phase === 'wait' || v.phase === 'hold' || v.phase === 'save', p = v.of ? Math.min(100, Math.floor(v.got / v.of * 100)) : 0;
  useAwake(runs && !v.back); const [min, setMin] = useState<number | null>(null); useEffect(() => { const id = setInterval(() => { const s = api.stock.view.value; setMin(m => minutesLeft(s.of - s.got, s.rate, m)); }, 1000); return () => clearInterval(id); }, [api]);
  if (runs) return <Front><div class="get-run">{v.phase !== 'hold' && <Wait />}<div class="front-load" role="progressbar" aria-valuenow={p} aria-valuemin={0} aria-valuemax={100} aria-label={tr('get_title')}><span class="front-track"><i style={{ width: `${p}%` }} /></span>
    <span class="get-line"><b>{tr('get_of', { n: fmt.num(Math.round(v.got / 1e6)), of: mb(v.of) })}</b><b class="get-time">{v.phase === 'wait' ? tr('get_wait') : v.phase === 'hold' ? tr('get_hold') : v.phase === 'save' ? tr('get_save') : min === null ? tr('get_count') : min ? tr('get_left', { n: fmt.num(min) }) : tr('get_soon')}</b></span><b>{fmt.num(p)}%</b>{v.phase !== 'hold' && <span>{tr(v.back ? 'get_leave' : v.update ? 'get_new' : 'get_open')}</span>}</div>{v.phase === 'hold' && <div class="acts"><Btn look="go" ic="download" onClick={() => api.stock.start()}>{tr('get_here')}</Btn></div>}</div></Front>;
  const bad = v.phase === 'space' || v.phase === 'stop';
  return <Front><div class="front-card get-card" role={bad ? 'alert' : undefined}>{!bad && <Seg label={dict(lang).name} value={lang} onPick={l => api.settings.patch({ lang: l })} items={languages.map(id => ({ id, label: dict(id).name }))} />}<h2>{tr('get_title')}</h2>
      {bad ? <p class="problem"><Icon n="hazard" size={20} /><span>{v.phase === 'space' ? tr('get_space', { n: mb(v.short) }) : tr('get_stop')}</span></p> : <><p>{tr('get_d')}</p><p class="hint">{tr(v.back ? 'get_leave' : 'get_open')}</p></>}
      <div class="acts"><Btn look="go" ic={bad ? 'restart' : 'download'} onClick={() => api.stock.start()}>{bad ? tr('retry') : tr('get_do', { n: mb(v.left) })}</Btn>{bad && <Btn look="quiet" onClick={() => api.stock.without()}>{tr('get_without')}</Btn>}</div>
    </div></Front>;
}
