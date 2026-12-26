import { useState } from 'preact/hooks';
import { FIRST_LESSON } from '../../game/content';
import type { Lang } from '../../game/api';
import { Front } from '../Cover';
import { useStore, useUi } from '../ctx';
import { dict, languages, type Key } from '../i18n';
import { Btn, Seg } from '../parts';
import { Icon } from '../icons';
import { explore } from './Menu';
import { usePlay } from '../play/use';

export function Loading() {
  const { api, tr, fmt } = useUi(), { stage, pct } = useStore(api.loading), p = Math.max(0, Math.min(100, pct));
  return <Front bar={<div class="front-load" role="progressbar" aria-valuenow={Math.round(p)} aria-valuemin={0} aria-valuemax={100} aria-label={tr('loading')}><span class="front-track"><i style={{ width: `${p}%` }} /></span><span>{stage ? tr(`load_${stage}` as Key) : tr('load_wait')}</span><b>{fmt.num(p)}%</b></div>} />;
}

export function ErrorScreen() {
  const { api, tr, tx } = useUi(), text = useStore(api.error);
  return <Front><div class="front-card" role="alert"><h2>{tr('error_title')}</h2><p>{tx(text)}</p><p>{tr('error_help')}</p>
    <div class="acts"><Btn look="go" ic="restart" onClick={() => location.reload()}>{tr('retry')}</Btn><Btn look="quiet" onClick={() => api.go('menu')}>{tr('open_menu')}</Btn></div>
  </div></Front>;
}

/** Language, name and one choice. Everything else has a good start value and stays in the settings. */
export function Onboarding() {
  const { api, tr, lang } = useUi(), { w } = usePlay(), [name, setName] = useState('');
  return <Front><form class="front-card" onSubmit={e => { e.preventDefault(); api.createProfile(name.trim(), true); }}>
    <Seg label={tr('ob_hello')} value={lang} onPick={(l: Lang) => api.settings.patch({ lang: l })} items={languages.map(id => ({ id, label: dict(id).name }))} />
    <label class="front-field"><b>{w('o_name')}</b><input maxLength={24} autocomplete="nickname" placeholder={tr('ob_name_ph')} value={name} onInput={e => setName(e.currentTarget.value)} /></label>
    <h2>{w('o_start')}</h2><button type="submit" class="btn btn-go front-way"><Icon n="suitcase" size={28} /><span><b>{tr('ob_story')}</b><small>{w('o_story_d')}</small></span></button><button type="button" class="btn btn-plain front-way" onClick={() => { api.createProfile(name.trim(), false); void explore(api); }}><Icon n="road" size={28} /><span><b>{w('x_go')}</b><small>{w('x_sub')}</small></span></button><Btn look="quiet" class="front-now" ic="school" onClick={() => { api.createProfile(name.trim(), false); void api.start({ mode: 'school', mission: FIRST_LESSON }); }}>{w('o_drive')}</Btn>
    <details class="front-notice"><summary><span>{w('o_short')}</span> <u>{w('o_more')}</u></summary><p>{w('o_agree')}</p><ul><li>{tr('ob_notice_1')}</li><li>{tr('ob_notice_2')}</li><li>{tr('ob_notice_3')}</li></ul></details>
  </form></Front>;
}
