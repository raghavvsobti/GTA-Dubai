/** The rows of the settings for a phone: screen, steering, tilt strength, vibration. */
import type { Settings } from '../../game/api';
import { useUi } from '../ctx';
import { fits } from '../../game/device';
import { Drop, Field, Seg, Slide, Switch } from '../parts';
import { retry, useMotion } from './motion';
import { word, type Word } from './words';

interface P { s: Settings; set: (p: Partial<Settings>) => void }
const useNow = (s: Settings) => { const { layout } = useMotion(); return s.touchAuto ? layout : s.touchLayout; };
/** What the thumbs or the phone do to steer: arrow keys on the glass, a steering wheel, or the motion sensor. With motion also how strong. */
export function SteerRow({ s, set }: P) {
  const { tr, fmt, lang, device } = useUi(), fit = fits(device, 'touch'), w = (k: Word) => word(k, lang), now = useNow(s), strength = Math.round(30 / s.tiltRange * 20) / 20;
  const pick = (touchLayout: Settings['touchLayout']) => { set({ touchLayout, touchAuto: false }); if (touchLayout !== 'tilt') return; retry(); void ((globalThis as { DeviceOrientationEvent?: unknown }).DeviceOrientationEvent as { requestPermission?: () => Promise<string> } | undefined)?.requestPermission?.().catch(() => {}); };
  return <>
    <Field label={w('steering')} hint={w(`${now}_d`)}><Drop label={w('steering')} value={now} onPick={pick} items={[{ id: 'buttons', label: w('arrows') }, { id: 'wheel', label: w('wheel') }, ...(fit.tilt ? [{ id: 'tilt' as const, label: w('tilt') }] : [])]} /></Field>
    {now === 'tilt' && <Slide label={w('strength')} hint={`${w('strength_d')} ${tr('u_deg', { n: fmt.num(Math.round(s.tiltRange)) })}`} value={strength} min={.5} max={3} step={.05} show={`${fmt.num(Math.round(strength * 100))}%`} onPick={v => set({ tiltRange: Math.round(30 / v * 10) / 10 })} />}
  </>;
}
export function PhoneRows({ s, set }: P) {
  const { lang, device } = useUi(), fit = fits(device, 'touch'), w = (k: Word) => word(k, lang);
  return <>
    <SteerRow s={s} set={set} />
    <Field label={w('screen')}><Seg label={w('screen')} value={s.touchScreen} onPick={touchScreen => set({ touchScreen })} items={(['clean', 'all'] as const).map(id => ({ id, label: w(id) }))} /></Field>
    {fit.vibrate && <Switch label={w('vibrate')} hint={w('vibrate_d')} value={s.vibrate} onPick={vibrate => set({ vibrate })} />}
  </>;
}
