import type { Action } from '../../game/api';
import { useStore, useUi } from '../ctx';
import { Icon } from '../icons';
import { Bi, Btn } from '../parts';
import { keyName } from './Settings';

const SHOWN: Action[] = ['throttle', 'brake', 'left', 'right', 'indicatorLeft', 'indicatorRight', 'handbrake', 'lights', 'horn', 'seatbelt', 'camera', 'reset'];

export function Pause() {
  const { api, tr, open, input } = useUi(), s = useStore(api.settings);
  const row = (k: 'm_map' | 'restart' | 'put_back' | 'm_settings', ic: 'pin' | 'restart' | 'reset' | 'settings', go: () => void) => <button class="dest" onClick={go}><Icon n={ic} size={22} /><Bi k={k} /></button>;
  return <main class="gantry gantry-pause"><div class="gantry-beam" aria-hidden="true" /><div class="gantry-signs">
    <nav class="sign hang gantry-sign" aria-label={tr('paused')}><h1><Bi k="paused" /></h1>
      <Btn look="go" ic="play" onClick={() => api.resume()} data-back>{tr('resume')}</Btn>
      {row('m_map', 'pin', () => open('map'))}{row('put_back', 'reset', () => { api.resetCar(); api.resume(); })}{row('restart', 'restart', () => api.restart())}{row('m_settings', 'settings', () => open('settings'))}
      <Btn look="quiet" ic="exit" onClick={() => api.endDrive()}>{tr('end_drive')}</Btn>
    </nav>
    {input === 'keyboard' && <section class="hang plate plate-keys" aria-label={tr('controls')}><h2>{tr('controls')}</h2><ul>{SHOWN.map(a => <li key={a}><span>{tr(`act_${a}`)}</span><span class="caps" dir="ltr">{s.keys[a].slice(0, 2).map(k => <kbd key={k}>{keyName(k)}</kbd>)}</span></li>)}</ul></section>}
  </div></main>;
}

/** Replay plays in the scene. The bars name the mistake and what to do instead. */
export function Replay({ index }: { index: number }) {
  const { api, tr, watch } = useUi(), r = useStore(api.result), i = r?.incidents[index];
  return <main class="replay"><header><Icon n="film" /><b>{tr('replay')}</b>{i && <span>{i.title}</span>}</header>
    <footer>{i && <p><b>{tr('r_fix')}</b> {i.fix}</p>}<div class="acts">
      <Btn ic="restart" onClick={() => watch(index)}>{tr('r_replay')}</Btn><Btn ic="camera" onClick={() => { api.action('camera', true); api.action('camera', false); }}>{tr('act_camera')}</Btn><Btn look="go" data-back onClick={() => api.go('results')}>{tr('r_exit')}</Btn></div></footer></main>;
}
