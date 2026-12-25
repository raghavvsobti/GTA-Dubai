import type { StoryView } from '../../game/story/types';
import { useStore, useUi } from '../ctx';
import { Icon } from '../icons';
import { verb } from './logic';
import { Dashes, Glyph, useWord } from './parts';
import { say } from './words';

/** Why the last try did not count. The words of the script come first. */
export function Failed({ view }: { view: StoryView }) {
  const { lang, api } = useUi(), t = useWord(), name = useStore(api.profile).name, b = view.beat; if (!view.failed || !b) return null;
  return <p class="st-failed" role="status"><Icon n="restart" size={20} /><span dir="auto">{b.t === 'drive' && b.retry ? say(b.retry, lang, name) : t('failed')}</span></p>;
}
/** Money that a beat costs or brings. */
export function Money({ aed, own }: { aed?: number; /** the player pays with a choice */ own?: boolean }) { const { fmt } = useUi(), t = useWord(); return aed ? <span class="st-money"><b>{t(aed < 0 ? own ? 'pay' : 'costs' : 'pays', { m: fmt.money(Math.abs(aed)) })}</b></span> : null; }

export interface StoryPlateProps { view: StoryView; onPlay(): void; onPhone(): void }
/** The story on the main menu: where the player is, what comes next and one button. */
export function StoryPlate({ view, onPlay, onPhone }: StoryPlateProps) {
  const { lang, fmt, api } = useUi(), t = useWord(), name = useStore(api.profile).name, { beat: b, chapter, state } = view; if (!state) return null; const unread = state.unread.length;
  return <section class="hang plate st-plate" aria-label={t('story')}>
    <header><div><h2 dir="auto">{chapter ? say(chapter.title, lang, name) : t('story')}</h2>{b && <small>{t('day', { n: fmt.num(b.day) })}</small>}</div>
      <button type="button" class="st-plate-phone" onClick={onPhone} aria-label={unread ? `${t('phone')}. ${t('unread', { n: fmt.num(unread) })}` : t('phone')}><Glyph n="chat" size={26} />{unread > 0 && <em aria-hidden="true">{fmt.num(unread)}</em>}</button></header>
    <Dashes n={16} at={Math.round(view.progress * 16)} label={`${t('progress')}: ${fmt.num(Math.round(view.progress * 100))}%`} />
    <Failed view={view} />
    {b ? <><p class="st-goal" dir="auto">{say(b.goal, lang, name)}</p><Money aed={b.money} /><button type="button" class="btn btn-go" onClick={onPlay}><span>{t(verb(b, view.failed))}</span></button></> : <p class="st-goal">{t('story_over')}</p>}
  </section>;
}
