import type { Action } from '../../game/api';
import { fw } from '../../game/fun/words';
import { gw } from '../../game/gang/text';
import { say } from '../../game/text';
import { useStore, useUi } from '../ctx';
import { Icon } from '../icons';
import { Btn } from '../parts';
import { keyName } from './Settings';
import { CentreRow } from '../hud/motion';

const SHOWN: Action[] = ['throttle', 'brake', 'left', 'right', 'door', 'run', 'handbrake', 'camera', 'lookBack', 'horn', 'lights', 'radioNext', 'indicatorLeft', 'indicatorRight', 'gearR', 'gearD', 'seatbelt', 'reset'];

export function Pause() {
  const { api, tr, open, hands } = useUi(), s = useStore(api.settings);
  const gang = () => { if (api.gang.save.adult) void api.gang.play(); else open('gang'); }, row = (k: 'm_map' | 'restart' | 'put_back' | 'm_settings' | 'end_drive' | 'x_travel' | 'x_photo' | 'route_end', ic: 'pin' | 'close' | 'restart' | 'reset' | 'settings' | 'exit' | 'free' | 'camera', go: () => void) => <button type="button" class="pause-row" onClick={go}><Icon n={ic} size={24} /><b>{tr(k)}</b></button>;
  return <main class="pause"><nav class="pause-menu" aria-label={tr('paused')}><h1>{tr('paused')}</h1>{api.hud.lowered && <p class="pause-note">{say('quality_now', s.lang)}</p>}
    <Btn look="go" ic="play" onClick={() => api.resume()} data-back>{tr('resume')}</Btn>
    {api.hud.travel && row('x_travel', 'free', () => open('explore', 'travel'))}{api.hud.travel && <Btn ic="showroom" onClick={() => open('explore', 'car')}>{fw('change', s.lang)}</Btn>}{api.hud.travel && <Btn ic="star" onClick={() => open('explore', 'book')}>{fw('book', s.lang)}</Btn>}{api.hud.travel && <button type="button" class="pause-row" onClick={gang}><Icon n="flag" size={24} /><b>{gw('title', s.lang)}</b></button>}{!api.hud.ride && !api.hud.yard && !api.gang.view.on && row('x_photo', 'camera', () => { api.resume(); void api.photo(); })}{api.cheats.open && <button type="button" class="pause-row" onClick={() => open('explore', 'cheats')}><Icon n="star" size={24} /><b>{tr('x_cheats')}</b></button>}{!api.race.state.value.on && row('m_map', 'pin', () => open('map'))}{api.hud.travel && api.activeRoute.value && row('route_end', 'close', () => { api.guideTo(null); api.resume(); })}<CentreRow />{row('put_back', 'reset', () => { api.resetCar(); api.resume(); })}{row('restart', 'restart', () => api.restart())}{row('m_settings', 'settings', () => open('settings'))}{row('end_drive', 'exit', () => api.endDrive())}
  </nav>
    {hands === 'keys' && <section class="glass pause-keys" aria-label={tr('controls')}><ul>{SHOWN.map(a => <li key={a}><span>{tr(a === 'handbrake' ? 'act_space' : `act_${a}`)}</span><span class="caps" dir="ltr">{s.keys[a].slice(0, 2).map(k => <kbd key={k}>{keyName(k)}</kbd>)}</span></li>)}</ul></section>}
  </main>;
}
