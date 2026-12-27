import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { photo } from '../../core/photos';
import { STORY_MISSIONS } from '../../game/story/missions';
import type { Beat, StoryView, Who } from '../../game/story/types';
import { ART, usePhotos } from '../art';
import { useStore, useUi } from '../ctx';
import { Icon } from '../icons';
import { Pic } from '../parts';
import { verb } from './logic';
import { Glyph, useWord } from './parts';
import { say, type Word } from './words';

/** Why the last try did not count. The words of the script come first. */
export function Failed({ view }: { view: StoryView }) {
  const { lang, api } = useUi(), t = useWord(), name = useStore(api.profile).name, b = view.beat; if (!view.failed || !b) return null;
  return <p class="st-failed" role="status"><Icon n="restart" size={20} /><span dir="auto">{b.t === 'drive' && b.retry ? say(b.retry, lang, name) : t('failed')}</span></p>;
}
/** Money that a beat costs or brings. */
export function Money({ aed, own, family }: { aed?: number; /** the player pays with a choice */ own?: boolean; /** money for the people at home */ family?: boolean }) { const { fmt } = useUi(), t = useWord(); return aed ? <span class="st-money"><b>{t(aed < 0 ? family ? 'for_family' : own ? 'pay' : 'costs' : 'pays', { m: fmt.money(Math.abs(aed)) })}</b></span> : null; }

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
    <Failed view={view} />{b && <div class="now-go"><button type="button" class="btn btn-go" onClick={onPlay}><span>{t(verb(b, view.failed))}</span></button><Money aed={b.money} family={b.t === 'call' && b.from === 'family'} /></div>}
  </NowCard>;
}

/** Below the word Continue: what comes next, the day, and how far the story has come. */
export function StoryNext({ view }: { view: StoryView }) {
  const { lang, fmt, api } = useUi(), t = useWord(), name = useStore(api.profile).name, { beat: b, chapter } = view; if (!b) return null;
  return <span class="story-next"><span class="story-goal" dir="auto">{say(b.goal, lang, name)}</span><span class="story-where"><span dir="auto">{[t('day', { n: fmt.num(b.day) }), chapter && say(chapter.title, lang, name)].filter(Boolean).join(' · ')}</span><Money aed={b.money} family={b.t === 'call' && b.from === 'family'} /></span>
    <span class="lane-way" role="img" aria-label={`${t('progress')}: ${fmt.num(Math.round(view.progress * 100))}%`}>{Array.from({ length: 12 }, (_, i) => <i key={i} class={view.progress * 12 >= i + .5 ? 'on' : ''} />)}</span><Failed view={view} /></span>;
}

type Won = NonNullable<StoryView['won']>;
/** What a part of the story brought, as short lines. */
export function useWon() {
  const { lang, fmt } = useUi(), t = useWord();
  return (w: Won): { ic: 'star' | 'doc' | 'wallet'; text: string }[] => [...(w.money > 0 ? [{ ic: 'wallet' as const, text: `\u2066+${fmt.money(w.money)}\u2069` }] : []), ...(w.gives ? [{ ic: 'doc' as const, text: w.gives === 'car' ? t('won_car') : t(`doc_${w.gives}` as Word) }] : []), ...(w.opens ? [{ ic: 'star' as const, text: say(w.opens, lang) }] : [])];
}
export const WonIcon = ({ ic }: { ic: 'star' | 'doc' | 'wallet' }) => ic === 'doc' ? <Glyph n="doc" /> : <Icon n={ic === 'star' ? 'star' : 'check'} />;

/** The reward runs across the top for a moment, then the next step stands below it. It takes no press. */
export function WonStrip({ view, name, show }: { view: StoryView; name: string; show: boolean }) {
  const { lang } = useUi(), t = useWord(), lines = useWon(), w = view.won, seen = useRef(w?.beat ?? ''), [on, set] = useState<Won | null>(null);
  useEffect(() => { if (!w) { seen.current = ''; return; } if (w.beat === seen.current || !show) { if (!show) seen.current = w.beat; return; } seen.current = w.beat; if (lines(w).length) set(w); }, [w, show]);
  useEffect(() => { if (!on) return; globalThis.dispatchEvent?.(new Event('dd-win')); const id = setTimeout(() => set(null), 3200); return () => clearTimeout(id); }, [on]);
  if (!on || !show) return null; const b = view.beat;
  return <div class="won" role="status"><ul>{lines(on).map(l => <li key={l.text}><WonIcon ic={l.ic} /><b dir="auto">{l.text}</b></li>)}</ul>{b && <p dir="auto"><small>{t('won_next')}</small> {say(b.goal, lang, name)}</p>}</div>;
}
