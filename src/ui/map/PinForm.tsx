import { useState } from 'preact/hooks';
import type { PinTag, PlacePoint } from '../../game/api';
import { NAME_MAX, pinOf, TAGS } from '../../game/pins';
import { useUi } from '../ctx';
import { Btn, Seg } from '../parts';
import { mapWord } from './words';

/** Your own name and sign for a spot on the map: My home, a friend's home, the office. */
export function PinForm({ at, onDone }: { at: PlacePoint; onDone: (p: PlacePoint | null) => void }) {
  const { api, tr, toast, lang } = useUi(), old = at.kind === 'mine', [name, setName] = useState(old ? at.name : ''), [tag, setTag] = useState<PinTag>(at.tag ?? 'home'), w = (k: Parameters<typeof mapWord>[0]) => mapWord(k, lang);
  return <form class="pin-form" onSubmit={e => { e.preventDefault(); const p = pinOf(at, name.trim() || w(`e_${tag}`), tag); api.savePlace(p); toast(tr('place_saved')); onDone(p); }}>
    <Seg label={w('sign')} value={tag} onPick={setTag} items={TAGS.map(id => ({ id, label: w(`t_${id}`) }))} />
    <input autoFocus maxLength={NAME_MAX} dir="auto" placeholder={w(`e_${tag}`)} aria-label={w('name')} value={name} onInput={e => setName(e.currentTarget.value)} />
    <div class="acts"><Btn look="go" ic="check" type="submit">{tr('save')}</Btn><Btn look="quiet" onClick={() => onDone(null)}>{tr('cancel')}</Btn></div>
  </form>;
}
