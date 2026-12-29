import { useEffect, useState } from 'preact/hooks';
import { going } from '../explore/plan';
import { Front } from '../Cover';
import { useStore, useUi } from '../ctx';
import type { Key } from '../i18n';
import { Btn, Pic } from '../parts';
import { ART } from '../art';
import { gw } from '../../game/gang/text';
import { Wait } from '../Wait';
import { usePlay } from '../play/use';

/** Where the drive goes, in the place where the name of the game stands, then something worth reading while the streets come. */
export function Loading({ cards }: { /** something else is there to read */ cards?: boolean }) {
  const { api, tr, fmt } = useUi(), { stage, pct } = useStore(api.loading), p = Math.max(0, Math.min(100, pct)), [to] = useState(() => going.now); useEffect(() => () => { going.now = null; }, []);
  return <Front to={to} bar={<div class="front-load" role="progressbar" aria-valuenow={Math.round(p)} aria-valuemin={0} aria-valuemax={100} aria-label={tr('loading')}><span class="front-track"><i style={{ width: `${p}%` }} /></span><span>{stage ? tr(`load_${stage}` as Key) : tr('load_wait')}</span><b>{fmt.num(p)}%</b></div>}>{!cards && <Wait />}</Front>;
}

export function ErrorScreen() {
  const { api, tr, tx } = useUi(), text = useStore(api.error);
  return <Front><div class="front-card" role="alert"><h2>{tr('error_title')}</h2><p>{tx(text)}</p><p>{tr('error_help')}</p>
    <div class="acts"><Btn look="go" ic="restart" onClick={() => location.reload()}>{tr('retry')}</Btn><Btn look="quiet" onClick={() => api.go('menu')}>{tr('open_menu')}</Btn></div>
  </div></Front>;
}

/** Three pictures: the open city first, Gangster mode and the story of the newcomer beside it. The story waits on the menu for a player who explores first. The name is a small line below them that may stay empty; everything else has a good start value and stays in the profile and the settings. */
export function Onboarding() {
  const { api, tr, lang } = useUi(), { w } = usePlay(), [name, setName] = useState('');
  const explore = () => { api.createProfile(name.trim(), true, false); api.go('explore'); }, gang = () => { api.createProfile(name.trim(), true, false); api.go('gang'); }, live = () => api.createProfile(name.trim(), true);
  return <Front><div class="front-card front-first">
    <h2 class="sr">{w('o_start')}</h2>
    <div class="front-two"><button type="button" class="front-way" onClick={explore}><Pic src={ART.firstCity} eager /><span><b>{w('x_go')}</b><small>{w('x_sub')}</small></span></button><button type="button" class="front-way" onClick={gang}><Pic src={ART.firstGang} eager /><span><b>{gw('title', lang)}</b><small>{gw('sub', lang)}</small></span></button><button type="button" class="front-way" onClick={live}><Pic src={ART.firstStory} eager /><span><b>{w('o_story')}</b><small>{w('o_story_d')}</small></span></button></div>
    <div class="front-low"><label class="front-field"><b>{w('o_name')}</b><input maxLength={24} autocomplete="nickname" placeholder={tr('ob_name_ph')} value={name} onInput={e => setName(e.currentTarget.value)} /></label>
    <details class="front-notice"><summary><span>{w('o_short')}</span> <u>{w('o_more')}</u></summary><p>{w('o_agree')}</p><ul><li>{tr('ob_notice_1')}</li><li>{tr('ob_notice_2')}</li><li>{tr('ob_notice_3')}</li></ul></details></div>
  </div></Front>;
}
