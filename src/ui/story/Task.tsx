import type { RefObject } from 'preact';
import { useEffect, useId, useMemo, useRef, useState } from 'preact/hooks';
import type { Look, Step, StoryView, Text } from '../../game/story/types';
import { useUi } from '../ctx';
import { Icon } from '../icons';
import { Orbit } from '../Orbit';
import { Bust, Face } from './Face';
import { pieces } from './logic';
import { Aloud, Dashes, Glyph, useAdvance, useFocus, useReveal, useStill, useWord, Words } from './parts';
import { Find, Grab, LineUp, PourHand, Rock, Serve, Snap } from './Toys';
import { nameOf, say } from './words';

export interface TaskSceneProps { view: StoryView; name: string; /** the player starts to act, once for each step */ onAct?(step: string): void; /** the step is over */ onNext(): void; onSkipScene(): void }
/** A scene in a room with something to do. A person speaks, the player acts, the person answers. view.line is the index of the step. */
export function TaskScene({ view, name, onAct, onNext, onSkipScene }: TaskSceneProps) {
  const { lang, place, fmt } = useUi(), t = useWord(), beat = view.beat?.t === 'task' ? view.beat : null, all = beat?.steps ?? [], i = Math.max(0, Math.min(view.line, all.length - 1)), step = all[i];
  if (!beat || !step) return null;
  return <main class="st-scene st-task" aria-label={say(beat.title, lang, name)}>
    {(beat.room || beat.live) && <Orbit cls="st-look" />}
    <header class="st-bar st-bar-top">
      <div class="st-where"><b>{place(beat.at)}</b><small>{t('day', { n: fmt.num(beat.day) })}</small></div>
      <Dashes n={all.length} at={i + 1} label={t('step_of', { n: fmt.num(i + 1), of: fmt.num(all.length) })} />
      <button type="button" class="btn st-ghost" data-back aria-label={t('skip_scene')} onClick={onSkipScene}><span>{t('skip')}</span><Icon n="next" size={18} flip /></button>
    </header>
    <StepView key={`${beat.id}/${i}`} step={step} goal={say(beat.goal, lang, name)} name={name} look={view.state?.look} onAct={part => onAct?.(part ? `${step.id}-${part}` : step.id)} onNext={onNext} />
  </main>;
}

/** What every control gets. label = the words on the button, act = the hands move, done = finished. */
interface Hands { step: Step; label: string; name: string; look?: Look; main: RefObject<HTMLButtonElement | null>; act(part?: string): void; /** other words in the bar for now, null brings the first ones back */ tell(t: Text | null): void; done(): void }
const HANDS = { press: Press, hold: Hold, fingers: Fingers, look: Photo, sign: Sign, grab: Grab, find: Find, pour: PourHand, rock: Rock, line: LineUp, serve: Serve, snap: Snap };
/** Toys have their own way to go on: Space and Enter belong to them. */
const OWN = new Set<Step['do']>(['pour']);

function StepView({ step, goal, name, look, onAct, onNext }: { step: Step; goal: string; name: string; look?: Look; onAct(part?: string): void; onNext(): void }) {
  const { lang } = useUi(), t = useWord(), still = useStill(), [over, setOver] = useState(false), [told, setTold] = useState<Text | null>(null), started = useRef(false), line = over ? step.after : told ? undefined : step.say, text = line ? say(line.text, lang, name) : told && !over ? say(told, lang, name) : goal, who = line && (line.name ? say(line.name, lang) : nameOf(line.who, lang, name));
  const list = useMemo(() => pieces(text), [text]), [shown] = useReveal(list, `${step.id}/${over}/${told?.en}/${lang}`, still), main = useFocus<HTMLButtonElement>(over), Control = HANDS[step.do], label = say(step.text, lang, name);
  useAdvance(() => { if (over || !OWN.has(step.do)) main.current?.click(); });
  const act = (part?: string) => { if (part) onAct(part); if (!started.current) { started.current = true; onAct(); } };
  return <section class={`st-bar st-bar-talk st-bar-do st-do-${over ? 'after' : step.do} ${line?.who === 'hero' ? 'st-hero-talks' : ''}`}>
    {line && <div class="st-speaker" key={line.who}><Face who={line.who} look={look} name={name} size={5.5} /></div>}
    <div class="st-says">{who && <h2 class="st-name"><span dir="auto">{who}</span></h2>}<p class="st-line" dir="auto"><Words list={list} shown={shown} /></p></div>
    {over ? <div class="st-hands"><button ref={main} type="button" class="btn btn-go" onClick={onNext}><span>{t('next')}</span><Icon n="chevron" size={20} flip /></button></div>
      : <Control step={step} label={label} name={name} look={look} main={main} act={act} tell={setTold} done={() => { act(); if (step.after) setOver(true); else onNext(); }} />}
    <Aloud>{who ? `${who}: ${text}` : text}</Aloud>
  </section>;
}

function Press({ label, main, done }: Hands) { return <div class="st-hands"><button ref={main} type="button" class="btn btn-go st-big" onClick={done}><span>{label}</span></button></div>; }

/** A tap shorter than this starts the ring, which then fills by itself. */
const TAP = 300;
/** Keep pressed until the ring is full. Letting go only pauses it: there is no wrong moment and no limit. */
function Hold({ step, label, main, act, done }: Hands) {
  const { fmt } = useUi(), t = useWord(), ms = Math.max(.5, step.sec ?? 3) * 1000, [part, setPart] = useState(0), [run, setRun] = useState<'no' | 'held' | 'alone' | 'rest'>('no'), since = useRef(0), full = useRef(false), end = useRef(done); end.current = done;
  const on = run === 'held' || run === 'alone';
  useEffect(() => {
    if (!on) return; let id = 0, last = performance.now(), sum = part;
    const tick = () => { const now = performance.now(); sum = Math.min(1, sum + (now - last) / ms); last = now; setPart(sum); if (sum < 1) id = requestAnimationFrame(tick); else if (!full.current) { full.current = true; id = 0; end.current(); } };
    id = requestAnimationFrame(tick); return () => cancelAnimationFrame(id);
  }, [on]);
  const down = () => { if (run === 'alone') return; act(); since.current = performance.now(); setRun('held'); }, up = () => { if (run === 'held') setRun(performance.now() - since.current < TAP ? 'alone' : 'rest'); }, key = (e: KeyboardEvent) => e.key === ' ' || e.key === 'Enter';
  return <div class="st-hands st-hold">
    <button ref={main} type="button" class="st-ring" data-on={on} aria-label={`${label}. ${t('hold_how')}`} onPointerDown={e => { if (e.button) return; e.currentTarget.setPointerCapture?.(e.pointerId); down(); }} onPointerUp={up} onPointerCancel={up} onContextMenu={e => e.preventDefault()}
      onKeyDown={e => { if (!key(e)) return; e.preventDefault(); if (!e.repeat) down(); }} onKeyUp={e => { if (key(e)) { e.preventDefault(); up(); } }} onBlur={up} onClick={e => { if (!e.detail && !on) { act(); setRun('alone'); } }}>
      <svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44" /><circle class="st-ring-on" cx="50" cy="50" r="44" pathLength="1" stroke-dasharray={`${part} 2`} /></svg>
      {on || part > 0 ? <b aria-hidden="true">{fmt.num(Math.ceil((1 - part) * ms / 1000))}</b> : <Hand />}
    </button>
    <div><b dir="auto">{label}</b><p role="status">{t(on ? 'hold_on' : run === 'rest' ? 'hold_rest' : 'hold_how')}</p></div>
  </div>;
}
const Hand = () => <svg class="st-ring-hand" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 13V5.500a1.500 1.500 0 0 1 3 0V11l5 1.200a2.500 2.500 0 0 1 1.900 2.800l-.7 4A2.500 2.500 0 0 1 15.700 21H12a4 4 0 0 1-3.300-1.700L5.500 14.700a1.500 1.500 0 0 1 2.300-1.900L9 14M6.500 6a4 4 0 0 1 8 0" /></svg>;

/** Centre and tilt of the four fingers, then the thumb, on a glass of 320 by 170. */
const PADS = [[58, 104, -8], [124, 66, -3], [192, 62, 3], [258, 88, 9]] as const, THUMB = [160, 88, -14] as const;
/** The lines of a print grow from a small loop. Own drawing, the same for every player. */
const Print = ({ at: [x, y, r], on }: { at: readonly [number, number, number]; on: boolean }) => <g transform={`translate(${x} ${y}) rotate(${r})`} class={on ? 'st-print on' : 'st-print'}><ellipse rx="25" ry="35" /><path d="M-3 16C-5 6-5-2 0-3S6 4 5 18M-10 22C-13 4-11-10 0-11S13 2 12 22M-17 20C-20-2-15-18 0-19S20-2 18 20M-20-6C-17-20-9-27 1-27S19-18 21-6M-2 26V12M8 28L9 22" /></g>;
/** Four fingers, then the thumb. */
function Fingers({ label, main, act, done }: Hands) {
  const { fmt } = useUi(), t = useWord(), still = useStill(), [thumb, setThumb] = useState(false), [on, setOn] = useState<boolean[]>([false, false, false, false]), [busy, setBusy] = useState(false), end = useRef(done), pads: readonly (readonly [number, number, number])[] = thumb ? [THUMB] : PADS; end.current = done;
  const count = on.filter(Boolean).length, need = pads.length, ready = count >= need;
  useEffect(() => { if (!ready) return; setBusy(true); const id = setTimeout(() => { setBusy(false); if (thumb) end.current(); else { setThumb(true); setOn([false]); } }, still ? 500 : 1100); return () => clearTimeout(id); }, [ready, thumb]);
  /** Several fingers at once arrive as several touches. Each lights the nearest free place. */
  const touch = (e: PointerEvent) => {
    if (busy || ready) return; act(); const r = (e.currentTarget as Element).getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 320, y = (e.clientY - r.top) / r.height * 170;
    setOn(q => { let k = -1, d = 1e9; pads.forEach(([px, py], i) => { const n = Math.hypot(px - x, py - y); if (!q[i] && n < d) { d = n; k = i; } }); return q.map((v, i) => v || i === k); });
  };
  const text = busy ? t('fin_check') : thumb ? t('fin_now') : count ? t('fin_n', { n: fmt.num(count) }) : t('fin_how');
  return <div class="st-hands st-desk"><div class={`st-glass ${busy ? 'is-busy' : ''}`} onPointerDown={touch} aria-hidden="true"><svg viewBox="0 0 320 170">{pads.map((p, i) => <Print key={`${thumb}${i}`} at={p} on={!!on[i]} />)}</svg><i /></div>
    <p role="status">{text}</p><button ref={main} type="button" class="btn btn-go" aria-disabled={busy || ready} onClick={() => { if (busy || ready) return; act(); setOn(pads.map(() => true)); }}><span>{thumb ? t('fin_thumb') : label}</span></button></div>;
}

/** The face sits in the frame, the shutter does the rest. */
function Photo({ label, look, main, act, done }: Hands) {
  const t = useWord(), id = useId(), [at, setAt] = useState<'ready' | 'still' | 'taken'>('ready'), end = useRef(done); end.current = done;
  useEffect(() => { if (at === 'ready') return; const x = setTimeout(() => at === 'still' ? setAt('taken') : end.current(), at === 'still' ? 1200 : 1100); return () => clearTimeout(x); }, [at]);
  return <div class="st-hands st-desk"><div class={`st-finder is-${at}`} aria-hidden="true"><svg viewBox="0 0 120 130"><clipPath id={id}><rect width="120" height="130" rx="4" /></clipPath><g clip-path={`url(#${id})`}><rect width="120" height="130" fill="#dfe6e3" /><g class="st-finder-face" transform="translate(10 30)"><Bust look={look} /></g></g>
    <ellipse class="st-finder-oval" cx="60" cy="74" rx="31" ry="39" /><path class="st-finder-frame" d="M8 26V8H26M94 8H112V26M112 104V122H94M26 122H8V104" /></svg><i /></div>
    <p role="status">{t(at === 'taken' ? 'look_done' : at === 'still' ? 'look_now' : 'look_how')}</p><button ref={main} type="button" class="btn btn-go" aria-disabled={at !== 'ready'} onClick={() => { if (at !== 'ready') return; act(); setAt('still'); }}><Icon n="camera" size={22} /><span>{label}</span></button></div>;
}

/** A signature for everybody who does not want to draw one. */
const AUTO = 'M62 92C78 40 96 34 92 62S64 116 74 104S112 58 120 62S104 98 116 96S142 60 148 66S138 98 152 92S176 48 184 54S166 104 182 94S214 66 224 72S214 94 236 86S262 78 282 70';
/** Draw on the line, or let the button sign. */
function Sign({ label, main, act, done }: Hands) {
  const t = useWord(), still = useStill(), [ink, setInk] = useState<string[]>([]), [auto, setAuto] = useState(false), pen = useRef<number | null>(null), end = useRef(done); end.current = done;
  useEffect(() => { if (!auto) return; const id = setTimeout(() => end.current(), still ? 600 : 1500); return () => clearTimeout(id); }, [auto]);
  const at = (e: PointerEvent) => { const r = (e.currentTarget as Element).getBoundingClientRect(); return `${((e.clientX - r.left) / r.width * 340).toFixed(1)} ${((e.clientY - r.top) / r.height * 150).toFixed(1)}`; };
  const down = (e: PointerEvent) => { if (auto || pen.current !== null) return; act(); pen.current = e.pointerId; (e.currentTarget as Element).setPointerCapture?.(e.pointerId); const p = at(e); setInk(q => [...q, `M${p}L${p}`]); }, move = (e: PointerEvent) => { if (pen.current !== e.pointerId) return; const p = at(e); setInk(q => [...q.slice(0, -1), `${q.at(-1)}L${p}`]); }, up = (e: PointerEvent) => { if (pen.current === e.pointerId) pen.current = null; };
  const drawn = ink.join('').length > 60;
  return <div class="st-hands st-desk"><div class="st-paper-sign" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} aria-hidden="true"><svg viewBox="0 0 340 150"><path class="st-paper-line" d="M40 112H300M40 96l10 10M50 96l-10 10" /><path class={`st-ink ${auto ? 'st-ink-auto' : ''}`} pathLength={auto ? 1 : undefined} d={auto ? AUTO : ink.join('')} /></svg><small>{t('sign_here')}</small></div>
    <p>{t('sign_how')}</p><div class="st-sign-acts">{drawn && !auto && <button type="button" class="btn st-ghost" onClick={() => setInk([])}><span>{t('sign_clear')}</span></button>}<button ref={main} type="button" class="btn btn-go" aria-disabled={auto} onClick={() => { if (auto) return; act(); if (drawn) end.current(); else { setInk([]); setAuto(true); } }}>{drawn && <Glyph n="send" size={20} flip />}<span>{drawn ? t('sign_take') : label}</span></button></div></div>;
}
