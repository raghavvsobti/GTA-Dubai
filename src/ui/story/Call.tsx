import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { reading } from '../../game/story/engine';
import type { Line, Look, Who } from '../../game/story/types';
import { useUi } from '../ctx';
import { Icon } from '../icons';
import { Shot } from './Docs';
import { Face } from './Face';
import { pieces } from './logic';
import { Aloud, Glyph, HangUp, useAdvance, useFocus, useReveal, useStill, useWord, Words } from './parts';
import { nameOf, roleOf, say } from './words';

export interface CallProps { who: Who; ringing: boolean; line: Line | null; name: string; onAnswer(): void; onHangUp(): void }
export interface CallScreenProps extends CallProps { onNext(): void; /** ends the whole call */ onSkip?(): void; look?: Look }

/** The inside of a call. Phone shows it on its own screen. */
export function CallView({ who, ringing, line, name, look, onAnswer, onHangUp, onNext, onSkip }: CallScreenProps) {
  const { lang, fmt } = useUi(), t = useWord(), still = useStill(), text = line && !ringing ? say(line.text, lang, name) : '', list = useMemo(() => pieces(text), [text]), [shown, all] = useReveal(list, text, still), main = useFocus<HTMLButtonElement>(ringing), [sec, setSec] = useState(0);
  const go = () => ringing ? onAnswer() : shown < list.length ? all() : onNext(), press = useAdvance(go, ringing ? undefined : onNext), tap = () => { if (!press.ran()) go(); };
  useEffect(() => { if (ringing) { setSec(0); return; } const id = setInterval(() => setSec(s => s + 1), 1000); return () => clearInterval(id); }, [ringing]);
  const caller = nameOf(who, lang, name), other = line && line.who !== who;
  return <section class={`st-call ${ringing ? 'st-ringing' : ''}`} aria-label={t('call_with', { who: caller })}>
    <header>{!ringing && onSkip && <button type="button" class="btn st-ghost st-skip" onClick={onSkip}><span>{t('skip')}</span><Icon n="next" size={18} flip /></button>}<h2 dir="auto">{caller}</h2><p>{ringing ? roleOf(who, lang) : fmt.timer(sec)}</p></header>
    <div class="st-call-face"><i /><i /><Face who={who} look={look} size={9} /></div>
    {ringing ? <p class="st-call-state" role="status">{t('incoming')}</p> : <div class="st-call-line" onPointerDown={press.down} onClick={tap}>{line?.photo && <Shot photo={line.photo} name={name} look={look} />}{other && <b dir="auto">{nameOf(line.who, lang, name)}</b>}<p dir="auto"><Words list={list} shown={shown} /></p><Aloud>{`${line ? nameOf(line.who, lang, name) : ''}: ${text}`}</Aloud></div>}
    <footer>
      <button type="button" class="st-round st-round-stop" onClick={onHangUp}><HangUp /><span>{t(ringing ? 'decline' : 'hang_up')}</span></button>
      <button ref={main} type="button" class="st-round st-round-go" data-run onPointerDown={press.down} onClick={tap}>{ringing ? <Glyph n="call" size={28} /> : <Icon n="chevron" size={30} flip />}<span>{t(ringing ? 'answer' : 'next')}</span></button>
    </footer>
  </section>;
}
/** A call on the whole screen, outside a drive and outside the phone. */
export const CallScreen = (p: CallScreenProps) => <main class="st-call-full"><CallView {...p} /></main>;

/** A call or the voice of the person beside you, during a drive. It sits under the small map or in the upper corner, away from the road, the sign and the speed. */
export function CallBar({ who, ringing, line, name, look, onAnswer, onHangUp }: CallProps & { look?: Look }) {
  const { lang, input, settings } = useUi(), t = useWord(), box = useRef<HTMLParagraphElement>(null), beside = who === 'instructor' || who === 'examiner' || who === 'driver', touch = input === 'touch' || input === 'tilt', text = line ? say(line.text, lang, name) : '', caller = nameOf(who, lang, name);
  // A long line in a small box turns its pages by itself, so the hands stay on the wheel.
  useEffect(() => {
    const el = box.current; if (!el || !line) return; el.scrollTop = 0; const pages = Math.ceil(el.scrollHeight / Math.max(1, el.clientHeight) - .1); if (pages < 2) return;
    let k = 0; const id = setInterval(() => { if (++k >= pages) clearInterval(id); else el.scrollTop = k * el.clientHeight; }, reading(line) * 1000 / pages); return () => clearInterval(id);
  }, [text]);
  return <aside class={`st-callbar ${touch ? 'st-touch' : ''} ${touch && settings.touchSwap ? 'st-swap' : ''}`} aria-label={t('call_with', { who: caller })}>
    <header><Face who={who} look={look} size={touch ? 1.875 : 2.5} /><div><b dir="auto">{caller}</b><small>{ringing ? t('incoming') : t(beside ? 'beside' : 'handsfree')}</small></div></header>
    {ringing ? <div class="st-callbar-acts"><button type="button" class="st-round-stop" aria-label={t('decline')} onClick={onHangUp}><HangUp size={22} /></button><button type="button" class="st-round-go" aria-label={t('answer')} onClick={onAnswer}><Glyph n="call" size={22} /></button></div> : text && <p ref={box} role="status" dir="auto" key={text}>{text}</p>}
  </aside>;
}
