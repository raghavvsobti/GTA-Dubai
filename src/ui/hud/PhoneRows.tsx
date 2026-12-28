/** The rows of the settings for a phone: screen, steering, tilt strength, vibration. */
import type { Settings } from '../../game/api';
import { useUi } from '../ctx';
import { fits } from '../../game/device';
import { Field, Seg, Slide, Switch } from '../parts';
import { retry, useMotion } from './motion';
import { word, type Word } from './words';

export function PhoneRows({ s, set }: { s: Settings; set: (p: Partial<Settings>) => void }) {
  const { tr, fmt, lang, device } = useUi(), fit = fits(device, 'touch'), w = (k: Word) => word(k, lang), { layout } = useMotion(), now = s.touchAuto ? layout : s.touchLayout, strength = Math.round(30 / s.tiltRange * 20) / 20;
  const pick = (touchLayout: Settings['touchLayout']) => { set({ touchLayout, touchAuto: false }); if (touchLayout !== 'tilt') return; retry(); void (window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> } | undefined)?.requestPermission?.().catch(() => {}); };
  return <>
    <Field label={w('screen')} stack><Seg label={w('screen')} value={s.touchScreen} onPick={touchScreen => set({ touchScreen })} items={(['clean', 'all'] as const).map(id => ({ id, label: w(id) }))} /></Field>
    <Field label={w('steering')} stack><Seg label={w('steering')} value={now} onPick={pick} items={[...(fit.tilt ? [{ id: 'tilt' as const, label: w('tilt') }] : []), { id: 'wheel', label: w('wheel') }, { id: 'buttons', label: w('arrows') }]} /></Field>
    {now === 'tilt' && <Slide label={w('strength')} value={strength} min={.5} max={3} step={.05} show={`${fmt.num(Math.round(strength * 100))}%`} onPick={v => set({ tiltRange: Math.round(30 / v * 10) / 10 })} />}
    {now === 'tilt' && <p class="hint">{w('strength_d')} {tr('u_deg', { n: fmt.num(Math.round(s.tiltRange)) })}</p>}
    {fit.vibrate && <Switch label={w('vibrate')} hint={w('vibrate_d')} value={s.vibrate} onPick={vibrate => set({ vibrate })} />}
  </>;
}
