import type { Hud } from '../../game/api';
import { lookOf } from '../../game/look';
import type { Look } from '../../game/story/types';
import { useStore, useUi } from '../ctx';
import { Icon } from '../icons';
import { DocCard } from './Docs';
import { Aloud, Dashes, useAdvance, useFocus, useWord } from './parts';
import { NightRoad } from './Talk';

/** The licence arrives: every lane mark lights up and the card turns to its face. */
export function LicenceMoment({ name, look, day, onDone }: { name: string; look?: Look; day?: number; onDone(): void }) {
  const t = useWord(), { api } = useUi(), profile = useStore(api.profile), main = useFocus<HTMLButtonElement>(0); useAdvance(onDone);
  return <main class="st-licence" aria-label={t('lic_title')}><NightRoad />
    <div class="st-licence-in"><h1>{t('lic_title')}</h1><p dir="auto">{t('lic_text', { name })}</p><div class="st-turn"><DocCard doc="licence" name={name} look={look ?? lookOf(profile)} day={day} /></div>
      <button ref={main} type="button" class="btn btn-go" onClick={onDone}><span>{t('lic_go')}</span></button></div>
    <Aloud>{`${t('lic_title')}. ${t('lic_text', { name })}`}</Aloud>
  </main>;
}

/** What the training yard asks for now. count and at show the place in a run with several tasks. */
export function YardPanel({ yard, count = yard?.of ?? 0, at = yard?.at ?? 0 }: { yard: Hud['yard']; count?: number; at?: number }) {
  const t = useWord(), { fmt, tr } = useUi(); if (!yard) return null;
  return <section class={`st-yard ${yard.test ? 'st-yard-test' : ''}`}>
    <header><h2 dir="auto">{yard.title}</h2>{count > 1 && <Dashes n={count} at={at} label={t('task_of', { n: fmt.num(at), of: fmt.num(count) })} />}<span>{t('points', { n: fmt.num(Math.round(yard.score)) })}</span></header>
    <p role="status" dir="auto"><span class="sr">{yard.title}. </span>{yard.text}{!!yard.speed && <> <b>{t('reach', { n: tr('u_kmh', { n: fmt.num(yard.speed) }) })}</b></>}</p>
    <footer><span><b>{t(yard.test ? 'yard_test' : 'yard')}</b> {yard.tries > 0 ? t('try_n', { n: fmt.num(yard.tries + 1) }) : t(yard.test ? 'yard_strict' : 'yard_help')}</span>{!!yard.left && <b role="timer">{t('left', { t: fmt.timer(yard.left) })}</b>}</footer>
    {yard.note && <small dir="auto">{yard.note}</small>}
  </section>;
}
/** Somebody else drives. */
export function RideBar({ onSkip }: { onSkip(): void }) { const t = useWord(); return <aside class="st-ride"><Icon n="showroom" size={22} /><span class="st-ride-text">{t('ride')}</span><button type="button" onClick={onSkip}><span>{t('ride_skip')}</span><Icon n="next" size={18} flip /></button></aside>; }
