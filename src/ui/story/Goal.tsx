import type { ComponentChildren } from 'preact';
import { photo } from '../../core/photos';
import { STORY_MISSIONS } from '../../game/story/missions';
import type { Beat, StoryView, Who } from '../../game/story/types';
import { ART, usePhotos } from '../art';
import { useStore, useUi } from '../ctx';
import { Icon } from '../icons';
import { Pic } from '../parts';
import { verb } from './logic';
import { Glyph, useWord } from './parts';
import { say } from './words';

/** Why the last try did not count. The words of the script come first. */
export function Failed({ view }: { view: StoryView }) {
  const { lang, api } = useUi(), t = useWord(), name = useStore(api.profile).name, b = view.beat; if (!view.failed || !b) return null;
  return <p class="st-failed" role="status"><Icon n="restart" size={20} /><span dir="auto">{b.t === 'drive' && b.retry ? say(b.retry, lang, name) : t('failed')}</span></p>;
}
/** Money that a beat costs or brings. */
export function Money({ aed, own }: { aed?: number; /** the player pays with a choice */ own?: boolean }) { const { fmt } = useUi(), t = useWord(); return aed ? <span class="st-money"><b>{t(aed < 0 ? own ? 'pay' : 'costs' : 'pays', { m: fmt.money(Math.abs(aed)) })}</b></span> : null; }

/** The big card of the menu: a picture, a person, what comes next and one button. */
export function NowCard({ art, face, kicker, title, text, children, corner, progress, label }: { art: string; face?: string | null; kicker?: string; title: string; text?: string; children?: ComponentChildren; corner?: ComponentChildren; progress?: ComponentChildren; label?: string }) {
  return <section class="now" aria-label={label}><Pic src={art} eager />{face && <img class="now-face" src={face} alt="" aria-hidden="true" />}{corner}
    <div class="now-text">{kicker && <small dir="auto">{kicker}</small>}<h2 dir="auto">{title}</h2>{text && <p class="st-goal" dir="auto">{text}</p>}{progress}{children}</div></section>;
}
/** The photo and the person of a step. */
export function useBeatArt() {
  const { api } = useUi(), near = usePhotos();
  return (b: Beat | null): { art: string; face: string | null } => {
    const m = b && 'mission' in b ? [...api.missions, ...STORY_MISSIONS].find(x => x.id === b.mission) : undefined, who = b && 'from' in b ? b.from : b?.t === 'drive' || b?.t === 'yard' ? 'instructor' : b && 'cast' in b ? b.cast.find(c => c.who !== 'hero' && c.who !== 'extra')?.who as Who | undefined : undefined;
    return { art: b && 'at' in b ? near(b.at, ART.story) : m ? near(m.to, ART.free) : b?.t === 'theory' || b?.t === 'yard' ? ART.school : ART.story, face: who && who !== 'system' && who !== 'hero' ? photo(who) : null };
  };
}

export interface StoryPlateProps { view: StoryView; art?: string; face?: string | null; onPlay(): void; onPhone(): void }
/** The story on the main menu: where the player is, what comes next and one button. */
export function StoryPlate({ view, art = ART.story, face, onPlay, onPhone }: StoryPlateProps) {
  const { lang, fmt, api } = useUi(), t = useWord(), name = useStore(api.profile).name, { beat: b, chapter, state } = view; if (!state) return null; const unread = state.unread.length;
  return <NowCard label={t('story')} art={art} face={face} kicker={[chapter && say(chapter.title, lang, name), b && t('day', { n: fmt.num(b.day) })].filter(Boolean).join(' · ')} title={b ? say(b.goal, lang, name) : t('story_over')}
    corner={unread > 0 && <button type="button" class="now-phone" onClick={onPhone} aria-label={`${t('phone')}. ${t('unread', { n: fmt.num(unread) })}`}><Glyph n="chat" size={24} /><em aria-hidden="true">{fmt.num(unread)}</em></button>}
    progress={<span class="now-way" role="img" aria-label={`${t('progress')}: ${fmt.num(Math.round(view.progress * 100))}%`}><i style={{ width: `${view.progress * 100}%` }} /></span>}>
    <Failed view={view} />{b && <div class="now-go"><button type="button" class="btn btn-go" onClick={onPlay}><span>{t(verb(b, view.failed))}</span></button><Money aed={b.money} /></div>}
  </NowCard>;
}
