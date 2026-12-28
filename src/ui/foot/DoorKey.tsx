import { footText } from '../../game/foot/text';
import { useHud, useUi } from '../ctx';
import { Repair } from '../cheats/CheatLine';
import { keyName } from '../screens/Settings';
import '../css/foot.css';

export const Door = () => <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="4.2" r="2.2" /><path d="M9 8.4v6l-3 6.6M9 14.4l3.4 6.6M4.8 12.6L9 8.6l3.8 3.2M15.5 12h6M18.8 9l3 3-3 3" /></svg>;
export const Cap = ({ a }: { a: 'door' | 'run' | 'reset' | 'camera' }) => { const { settings, input, hands } = useUi(); return hands === 'touch' ? null : <kbd class="foot-cap" dir="ltr">{hands === 'pad' && input !== 'wheel' ? { door: 'Y', run: 'A', reset: '', camera: 'Y' }[a] || keyName(settings.keys[a][0] ?? '') : keyName((settings.keys[a][0] ?? '').replace(/(Left|Right)$/, ''))}</kbd>; };
/** In the car, while it stands: get out. */
export function DoorKey() {
  const { api, lang } = useUi(), can = useHud(h => !!h.foot?.can);
  return <><Repair />{can && <button type="button" class="photo-key foot-door" onClick={() => api.foot.door()}><Door /><span>{footText('out', lang)}</span><Cap a="door" /></button>}</>;
}
