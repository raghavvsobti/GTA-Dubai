import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Beat, StoryView } from '../../game/story/types';
import { useStore, useUi } from '../ctx';
import { Icon } from '../icons';
import { Orbit } from '../Orbit';
import { Face } from './Face';
import { Shot } from './Docs';
import { pieces } from './logic';
import { Aloud, Dashes, Glyph, useAdvance, useFocus, useReveal, useStill, useWord, Words } from './parts';
import { nameOf, say } from './words';

export interface StorySceneProps { view: StoryView; name: string; onNext(): void; onSkipScene(): void; /** the drawn portrait beside the text, true by default */ faces?: boolean }
/** Dialogue over the live city. The bars hold every control, so the middle of the picture stays free. */
export function StoryScene({ view, name, onNext, onSkipScene, faces = true }: StorySceneProps) {
  const { lang, place, fmt, api } = useUi(), t = useWord(), from = useRef({ x: 0, y: 0 }), still = useStill(), beat = view.beat?.t === 'scene' ? view.beat : null, lines = beat?.lines ?? [], i = Math.max(0, Math.min(view.line, lines.length - 1)), line = lines[i], text = line ? say(line.text, lang, name) : '';
  const list = useMemo(() => pieces(text), [text]), key = `${beat?.id}/${i}/${lang}`, [shown, all] = useReveal(list, key, still), [log, setLog] = useState(false), main = useFocus<HTMLButtonElement>(log);
  const next = () => { if (log) return; if (shown < list.length) all(); else onNext(); }, press = useAdvance(next, log ? undefined : onNext);
  if (!beat || !line) return null; const who = line.name ? say(line.name, lang) : nameOf(line.who, lang, name), look = view.state?.look;
  return <main class="st-scene" aria-label={say(beat.title, lang, name)} onPointerDown={e => { from.current = { x: e.clientX, y: e.clientY }; if (!(e.target as Element).closest?.('.st-bar-top, .st-log')) press.down(e); }} onClick={e => { if (!press.ran() && Math.hypot(e.clientX - from.current.x, e.clientY - from.current.y) < 9) next(); }}>
    {(beat.live || beat.room) && <Orbit cls="st-look" />}
    <header class="st-bar st-bar-top" onClick={e => e.stopPropagation()}>
      <div class="st-where"><b>{place(beat.at)}</b><small>{t('day', { n: fmt.num(beat.day) })}</small></div>
      {beat.live === 'dune-ride' && api.seat && <button type="button" class="btn st-ghost" onClick={() => api.seat?.()}><span>{t('seat')}</span></button>}
      <button type="button" class="btn st-ghost" onClick={() => setLog(true)} aria-label={t('log')}><Glyph n="log" /></button>
      <button type="button" class="btn st-ghost" data-back={log ? undefined : true} aria-label={t('skip_scene')} onClick={onSkipScene}><span>{t('skip')}</span><Icon n="next" size={18} flip /></button>
    </header>
    {line.photo && <div class="st-hand" key={key}><Shot photo={line.photo} name={name} look={look} day={beat.day} /></div>}
    <section class={`st-bar st-bar-talk ${line.who === 'hero' ? 'st-hero-talks' : ''}`}>
      {faces && <div class="st-speaker" key={line.who}><Face who={line.who} look={look} name={name} size={5.5} /></div>}
      <div class="st-says"><h2 class="st-name"><span dir="auto">{who}</span></h2><p class="st-line" dir="auto"><Words list={list} shown={shown} /></p></div>
      <div class="st-go"><Dashes n={lines.length} at={i + 1} label={t('line_of', { n: fmt.num(i + 1), of: fmt.num(lines.length) })} /><button ref={main} data-run type="button" class="btn btn-go" onClick={e => { e.stopPropagation(); if (!press.ran()) next(); }}><span>{t('next')}</span><Icon n="chevron" size={20} flip /></button>{beat.day <= 1 && lines.length > 2 && <small class="st-run">{t('run')}</small>}</div>
      <Aloud>{`${who}: ${text}`}</Aloud>
    </section>
    {log && <div class="st-log" role="dialog" aria-modal="true" aria-label={t('log')} onClick={e => e.stopPropagation()}>
      <header><h2>{t('log')}</h2><button type="button" class="tool" data-back aria-label={t('close')} onClick={() => setLog(false)} autofocus><Icon n="close" /></button></header>
      <Transcript lines={lines.slice(0, i + 1)} name={name} view={view} />
    </div>}
  </main>;
}

/** Lines to read again, with who said them. */
export function Transcript({ lines, name, view }: { lines: { who: Parameters<typeof nameOf>[0]; text: Parameters<typeof say>[0]; name?: Parameters<typeof say>[0] }[]; name: string; view: StoryView }) {
  const { lang } = useUi();
  return <ol class="st-script">{lines.map((l, i) => { const again = i > 0 && lines[i - 1].who === l.who; return <li key={i} class={again ? 'again' : ''}>{again ? <span /> : <Face who={l.who} look={view.state?.look} size={2.25} />}<div>{!again && <b dir="auto">{l.name ? say(l.name, lang) : nameOf(l.who, lang, name)}</b>}<p dir="auto">{say(l.text, lang, name)}</p></div></li>; })}</ol>;
}

export interface StoryCardProps { beat: Extract<Beat, { t: 'card' }>; onNext(): void }
/** Night between two parts of the story: lane marks light up one after the other while the days pass. */
export function StoryCard({ beat, onNext }: StoryCardProps) {
  const { lang, fmt, api } = useUi(), t = useWord(), profile = useStore(api.profile), main = useFocus<HTMLButtonElement>(beat.id), text = say(beat.text, lang, profile.name); useAdvance(onNext);
  return <main class="st-card" aria-label={text} onClick={onNext}>
    <NightRoad />
    <div class="st-card-text"><h1 dir="auto">{text}</h1><p>{t('day', { n: fmt.num(beat.day) })}</p></div>
    <button ref={main} type="button" class="btn btn-go" onClick={e => { e.stopPropagation(); onNext(); }}><span>{t('cont')}</span></button>
    <Aloud>{`${text}. ${t('day', { n: fmt.num(beat.day) })}`}</Aloud>
  </main>;
}
/** The road of the loading screen at night. */
export function NightRoad({ lit = 11 }: { lit?: number }) {
  return <svg class="st-night" viewBox="0 0 1600 500" preserveAspectRatio="xMidYMin slice" aria-hidden="true"><path d="M792 0H808L1500 500H100Z" fill="#0c2027" /><path d="M792 0L100 500M808 0L1500 500" stroke="#8a6420" stroke-opacity=".55" stroke-width="3" />
    {Array.from({ length: 11 }, (_, i) => { const a = 1 / (1 + (10 - i) * .55), b = 1 / (1 + (10 - i) * .55 + .24), y = (k: number) => 500 * (k - .12) / .88, x = (k: number) => 8 * k; return <path key={i} class="st-mark" style={{ '--i': i }} fill={i < lit ? '#f5a623' : '#33454b'} d={`M${800 - x(a)} ${y(a)}L${800 - x(b)} ${y(b)}H${800 + x(b)}L${800 + x(a)} ${y(a)}Z`} />; })}
  </svg>;
}
