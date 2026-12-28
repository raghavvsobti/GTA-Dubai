import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { PICTURES } from '../../game/story/pictures';
import type { Script, StoryState, StoryView, Who } from '../../game/story/types';
import { useUi } from '../ctx';
import { Icon } from '../icons';
import { CallView } from './Call';
import { DocCard, DocSlot, Shot } from './Docs';
import { Face } from './Face';
import { Failed, Money } from './Goal';
import { calls, chapters, live, papers, pause, steps, threads, verb, wallet, type Doc, type Live, type Status, type Stop, type Thread } from './logic';
import { Dashes, Glyph, useAdvance, useFocus, useMedia, useWord, type GlyphName } from './parts';
import { Transcript } from './Talk';
import { Old } from './Old';
import { nameOf, roleOf, say, type Word } from './words';

export interface PhoneProps { view: StoryView; script: Script; name: string; onPlay(): void; onNext(): void; onChoose(option: string): void; onRead(beat: string): void; onClose(): void; onAnswer(): void; onHangUp(): void; /** ends the running call or chat at once */ onSkip?(): void }
type App = 'messages' | 'calls' | 'documents' | 'todo' | 'album';
const APPS: [App, GlyphName][] = [['messages', 'chat'], ['calls', 'call'], ['documents', 'doc'], ['todo', 'list']], ALBUM: [App, GlyphName] = ['album', 'album'];
/** The album is there from the first picture on. */
const found = (s: StoryState | null) => PICTURES.filter(p => s?.done[p.beat]);
/** A chat or choice that already runs, so the phone opens on it. */
const running = (v: StoryView): Who | null => { const b = v.beat; return b && (v.state || v.visit) && (b.t === 'chat' && v.line >= 0 || b.t === 'choice' && (!!v.visit || !v.state!.unread.includes(b.id))) ? b.from : null; };

/** The player's phone. On a low, wide screen it lies on its side and shows the home view next to an app. */
export function Phone(q: PhoneProps) {
  // An evening out keeps no answers in the save, so the phone remembers the last one.
  const [said, setSaid] = useState({ beat: '', id: '' }), view = useMemo(() => q.view.visit ? { ...q.view, picked: q.view.beat?.id === said.beat ? said.id : undefined } : q.view, [q.view, said]), p: PhoneProps = { ...q, view, onChoose: id => { if (view.visit && view.beat) setSaid({ beat: view.beat.id, id }); q.onChoose(id); } };
  const { script, name } = p, { lang, fmt } = useUi(), t = useWord(), b = view.beat, side = useMedia('(max-height: 480px) and (min-width: 600px)'), talk = running(view);
  const [app, setApp] = useState<App | null>(talk ? 'messages' : null), [who, setWho] = useState<Who | null>(talk), [open, setOpen] = useState<string | null>(null), list = useMemo(() => threads(script, view), [script, view]), talking = !!view.call;
  // The next beat opens its own chat.
  useEffect(() => { const w = running(view); if (w) { setApp('messages'); setWho(w); } }, [b?.id, view.line >= 0]);
  const go = (a: App | null) => { setApp(a); setWho(null); setOpen(null); }, unread = list.filter(x => x.unread).length, missed = b?.t === 'call' ? 1 : 0, shown = app ?? (side ? 'messages' : null), thread = who && shown === 'messages' ? list.find(x => x.who === who) ?? null : null, l = thread && b && 'from' in b && b.from === who ? live(view) : null;
  const apps = found(view.state).length ? [...APPS, ALBUM] : APPS;
  const read = (x: Thread) => { setApp('messages'); setWho(x.who); if (b && (b.t === 'chat' || b.t === 'choice') && b.from === x.who && x.unread) { p.onRead(b.id); if (b.t === 'chat' && view.line < 0) p.onPlay(); } };
  const play = () => { const x = b && (b.t === 'chat' || b.t === 'choice') ? list.find(q => q.who === b.from) : null; if (x && !x.unread) { setApp('messages'); setWho(x.who); } else if (x && b!.t === 'choice') read(x); else p.onPlay(); };
  const busy = !!l && !(l.shown.length === 0), title = thread ? nameOf(thread.who, lang) : open ? t('calls') : shown ? t(shown) : '', up = () => { if (open) setOpen(null); else if (who) setWho(null); else go(null); };

  if (view.call && b?.t === 'call') return <main class="st-phone-room"><div class="st-phone" data-side={side}><CallView who={view.call.from} ringing={view.call.ringing} line={view.call.line} name={name} look={view.state?.look} onAnswer={p.onAnswer} onHangUp={p.onHangUp} onNext={p.onNext} onSkip={p.onSkip} /></div></main>;
  return <main class="st-phone-room" aria-label={t('phone')}><div class="st-phone" data-side={side} data-app={app ?? 'home'} data-talk={talking}>
    <div class="st-status"><span>{t('day', { n: fmt.num(b?.day ?? script.beats.at(-1)?.day ?? 1) })}</span><button type="button" class="st-close" aria-label={t('close_phone')} onClick={p.onClose} data-back={(side ? !who && !open : !app) || undefined}><Icon n="close" size={22} /></button></div>
    {(!app || side) && <div class="st-home"><Wallpaper />
      <Goal {...p} onPlay={play} quiet={busy} />
      <nav class="st-apps" data-n={apps.length} aria-label={t('apps')}>{apps.map(([a, ic]) => { const n = a === 'messages' ? unread : a === 'calls' ? missed : 0; return <button key={a} type="button" aria-current={side && shown === a ? 'page' : undefined} onClick={() => go(a)}><span class={`st-app-icon st-app-${a}`}><Glyph n={ic} size={30} />{n > 0 && <em aria-hidden="true">{fmt.num(n)}</em>}</span><span>{t(a)}</span>{n > 0 && <span class="st-aloud">{a === 'messages' ? t('unread', { n: fmt.num(n) }) : t('wants_call')}</span>}</button>; })}</nav>
    </div>}
    {shown && <section class="st-app" aria-label={title}>
      <header class="st-app-head">{(app && !side || who || open) && <button type="button" class="tool" aria-label={t('back')} onClick={up} data-back><Icon n="back" flip /></button>}{thread && <Face who={thread.who} look={view.state?.look} size={2.5} />}<div><h2 dir="auto">{title}</h2>{thread && <small>{roleOf(thread.who, lang)}</small>}</div>{busy && !l!.asks && p.onSkip && <button type="button" class="btn st-ghost st-skip" onClick={p.onSkip}><span>{t('skip')}</span><Icon n="next" size={18} flip /></button>}</header>
      {thread ? <Chat key={thread.who} {...p} thread={thread} now={l} />
        : <div class="st-app-body">
          {shown === 'messages' && <Inbox list={list} onOpen={read} />}
          {shown === 'calls' && <Calls {...p} open={open} onOpen={setOpen} />}
          {shown === 'documents' && <Wallet {...p} />}
          {shown === 'todo' && <Todo {...p} />}
          {shown === 'album' && <Album {...p} />}
        </div>}
      {!side && !busy && <Goal {...p} onPlay={play} small />}
    </section>}
  </div></main>;
}

/** The next step with its one button. */
function Goal({ view, name, onPlay, small, quiet }: PhoneProps & { small?: boolean; quiet?: boolean }) {
  const { lang } = useUi(), t = useWord(), b = view.beat, main = useFocus<HTMLButtonElement>(b?.id);
  return <section class={`st-next ${small ? 'st-next-small' : ''}`} aria-label={t('goal')}>
    {!small && view.chapter && <h1 dir="auto">{say(view.chapter.title, lang, name)}</h1>}
    <Failed view={view} /><p class="st-goal" dir="auto">{b ? say(b.goal, lang, name) : t('story_over')}</p>{!small && <Money aed={b?.money} family={b?.t === 'call' && b.from === 'family'} />}
    {b && !quiet && <button ref={main} type="button" class="btn btn-go" onClick={onPlay}><span>{t(verb(b, view.failed))}</span></button>}
  </section>;
}

function Inbox({ list, onOpen }: { list: Thread[]; onOpen(t: Thread): void }) {
  const { lang, fmt } = useUi(), t = useWord(); if (!list.length) return <Nothing ic="chat" text={t('no_messages')} />;
  return <ul class="st-rows">{list.map(x => { const part = x.parts.at(-1), last = part?.lines.at(-1); return <li key={x.who}><button type="button" class={x.unread ? 'st-unread' : ''} onClick={() => onOpen(x)}><Face who={x.who} size={3} /><span><b dir="auto">{nameOf(x.who, lang)}</b><small dir="auto">{x.unread ? t('new_message') : last ? say(last.text, lang) : ''}</small></span>{x.unread ? <em aria-hidden="true" /> : part && <time>{t('day', { n: fmt.num(part.day) })}</time>}</button></li>; })}</ul>;
}
const Nothing = ({ ic, text }: { ic: GlyphName; text: string }) => <div class="st-nothing"><Glyph n={ic} size={40} /><p>{text}</p></div>;

/** One chat. Its last part can still be running: then the next message comes by itself, and a tap brings it at once. */
function Chat({ view, name, thread, now, onNext, onChoose }: PhoneProps & { thread: Thread; now: Live | null }) {
  const { lang, fmt } = useUi(), t = useWord(), inner = useRef<HTMLDivElement>(null), body = useRef<HTMLDivElement>(null), next = now?.next ?? null, last = now?.shown.at(-1), who = nameOf(thread.who, lang), b = view.beat, key = `${b?.id}/${now?.shown.length ?? 0}`, look = view.state?.look, mine = next?.who === 'hero', main = useFocus<HTMLButtonElement>(`${b?.id}/${now?.asks}`);
  const cur = useRef(onNext); cur.current = onNext;
  useEffect(() => { if (!next) return; const id = setTimeout(() => cur.current(), pause(last ? say(last.text, lang) : '', say(next.text, lang)) + (mine ? 1200 : 0)); return () => clearTimeout(id); }, [key, !!next]);
  // Stays at the newest message, also when a picture or the answer field changes the room.
  useEffect(() => { const el = body.current; if (!el || typeof ResizeObserver === 'undefined') return; const o = new ResizeObserver(() => { el.scrollTop = el.scrollHeight; }); o.observe(el); o.observe(inner.current!); return () => o.disconnect(); }, []);
  const go = () => { if (now && !now.asks) onNext(); }, press = useAdvance(go, now && !now.asks ? onNext : undefined), tap = () => { if (!press.ran()) go(); };
  return <>
    <div class="st-chat" ref={body} role="log" aria-label={t('chat_with', { who })} tabIndex={0} onPointerDown={press.down} onClick={() => { if (!press.ran() && next) onNext(); }}><div ref={inner}>
      {thread.parts.map((part, i) => <section key={part.beat.id}>{(!i || thread.parts[i - 1].day !== part.day) && <p class="st-date">{t('day', { n: fmt.num(part.day) })}</p>}
        {part.lines.map((m, j) => { const again = j > 0 && part.lines[j - 1].who === m.who, me = m.who === 'hero'; return <div key={j} class={`st-msg ${me ? 'st-mine' : ''} ${again ? 'again' : ''} ${part.live ? 'st-new' : ''}`}><span class="st-aloud">{nameOf(m.who, lang, name)}: </span>{!me && m.who !== thread.who && !again && <b dir="auto">{nameOf(m.who, lang)}</b>}{m.photo && <Shot photo={m.photo} name={name} look={look} day={part.day} />}<p dir="auto">{say(m.text, lang, name)}</p></div>; })}</section>)}
      {next && !mine && <div class="st-msg st-typing" role="status" aria-label={t('typing', { who: nameOf(next.who, lang) })}><i /><i /><i /></div>}
    </div></div>
    {now && b?.t === 'choice' && now.asks ? <div class="st-options" role="group" aria-label={t('your_answer')}>{b.options.map((o, i) => <button key={o.id} ref={i ? undefined : main} type="button" onClick={() => onChoose(o.id)}><span dir="auto"><b>{say(o.text, lang, name)}</b>{o.note && <small>{say(o.note, lang, name)}</small>}{o.home && <small class="st-with-icon"><Icon n="home" size={16} />{t('new_home')}</small>}</span><Money aed={o.money} own /></button>)}</div>
      : now && <div class="st-composer"><p class={mine ? '' : 'st-idle'} dir="auto">{mine ? say(next!.text, lang, name) : ''}</p><button ref={main} type="button" data-run class={`btn ${next && !mine ? 'st-soft' : 'btn-go'}`} onPointerDown={press.down} onClick={tap}>{mine && <Glyph n="send" size={20} flip />}<span>{t(mine ? 'send' : next ? 'skip_wait' : 'cont')}</span></button></div>}
  </>;
}

function Calls({ script, view, name, open, onOpen }: PhoneProps & { open: string | null; onOpen(id: string): void }) {
  const { lang, fmt } = useUi(), t = useWord(), all = calls(script, view), one = all.find(c => c.beat.id === open); if (!all.length) return <Nothing ic="call" text={t('no_calls')} />;
  if (one) return <><div class="st-call-top"><Face who={one.beat.from} look={view.state?.look} size={4} /><div><h3 dir="auto">{nameOf(one.beat.from, lang)}</h3><p dir="auto">{say(one.beat.title, lang, name)}</p><small>{t('day', { n: fmt.num(one.beat.day) })}</small></div></div><Transcript lines={one.beat.lines} name={name} view={view} /></>;
  return <ul class="st-rows">{all.map(({ beat: b, waiting }) => <li key={b.id}>{waiting ? <div class="st-unread"><Face who={b.from} size={3} /><span><b dir="auto">{nameOf(b.from, lang)}</b><small>{t('wants_call')}</small></span><em aria-hidden="true" /></div>
    : <button type="button" onClick={() => onOpen(b.id)}><Face who={b.from} size={3} /><span><b dir="auto">{nameOf(b.from, lang)}</b><small dir="auto">{say(b.title, lang, name)}</small></span><time>{t('day', { n: fmt.num(b.day) })}</time></button>}</li>)}</ul>;
}

/** Cards that lie on top of each other. The open one shows its whole face. */
/** The twelve pictures of 1994. A found one turns over to the page of the notebook. The day the place was found stands below. */
function Album({ view, name }: PhoneProps) {
  const { lang, fmt } = useUi(), t = useWord(), have = found(view.state), [open, setOpen] = useState(have.at(-1)?.n ?? 0);
  return <><p class="st-hint">{t('album_n', { n: fmt.num(have.length) })}</p>
    <ul class="st-album">{PICTURES.map(p => { const got = have.includes(p), on = got && open === p.n; return <li key={p.n} data-open={on}>{got ? <button type="button" aria-expanded={on} onClick={() => setOpen(on ? 0 : p.n)}><Old n={p.n} lazy /><b dir="auto">{say(p.title, lang, name)}</b>{on && <><q dir="auto">{say(p.note, lang, name)}</q><small dir="auto">{say(p.now, lang, name)}</small></>}</button> : <span><i aria-hidden="true">{fmt.num(p.n)}</i><small>{t('album_empty')}</small></span>}</li>; })}</ul>
    <p class="st-hint">{t('made_for_game')}</p></>;
}
function Wallet(p: PhoneProps) {
  const { script, view, name } = p, { fmt } = useUi(), t = useWord(), all = wallet(script, view.state), have = all.filter(d => d.day !== null), [open, setOpen] = useState<Doc | null>(have.at(-1)?.id ?? null);
  return <><p class="st-hint">{t('wallet', { n: fmt.num(have.length), of: fmt.num(all.length) })}</p>
    <div class="st-wallet">{have.map(d => <button key={d.id} type="button" aria-expanded={d.id === open} onClick={() => setOpen(d.id)}><DocCard doc={d.id} name={name} look={view.state?.look} day={d.day} /></button>)}</div>
    <Papers {...p} /><div class="st-slots">{all.filter(d => d.day === null).map(d => <DocSlot key={d.id} doc={d.id} />)}</div></>;
}

const Mark = ({ s, n }: { s: Status; n?: string }) => <span class={`st-mark-${s}`} aria-hidden="true">{s === 'done' ? <Icon n="check" size={18} /> : n}</span>;
/** A way with stops, drawn as a road. */
function Road({ way, kind, note }: { way: Stop[]; kind: 's' | 'p'; note?: (x: Stop) => string | null | undefined }) {
  const { fmt } = useUi(), t = useWord();
  return <ol class="st-road">{way.map((x, i) => { const n = note?.(x); return <li key={x.id} class={`is-${x.status}`} aria-current={x.status === 'now' ? 'step' : undefined}><Mark s={x.status} n={fmt.num(i + 1)} /><div><b>{t(`${kind}_${x.id}` as Word)}</b>{n && <small>{n}</small>}</div><span>{x.status === 'done' && x.day ? <><span class="st-aloud">{t('st_done')}, </span>{t('day', { n: fmt.num(x.day) })}</> : t(`st_${x.status}`)}</span></li>; })}</ol>;
}
/** From the contract to the Emirates ID. */
const Papers = ({ script, view }: PhoneProps) => { const t = useWord(), way = papers(script, view.state); return <><h3>{t('papers')}</h3><Road way={way} kind="p" /></>; };
/** The papers until the Emirates ID is there, then the way to the licence. */
function Todo(p: PhoneProps) {
  const { script, view, name } = p, { lang, fmt } = useUi(), t = useWord(), s = view.state, way = steps(script, s), parts = chapters(script, s), les = s?.lessons;
  const first = papers(script, s).at(-1)!.status !== 'done';
  return <>
    {first && <Papers {...p} />}<h3>{t('path')}</h3>
    {!!les?.km && <p class="st-hint">{t('lessons', { d: fmt.dist(les.km * 1000), t: fmt.time(les.min * 60) })}</p>}
    <Road way={way} kind="s" note={x => { const q = way.find(y => y.id === x.id)?.test; return q && t('tries', { n: fmt.num(q.tries), b: fmt.num(q.best) }); }} />
    <p class="st-hint">{t('not_rta')}</p>
    <h3>{t('story')}</h3><Dashes n={parts.length} at={parts.filter(c => c.status === 'done').length} />
    <ol class="st-chapters">{parts.map(({ chapter: c, status }) => <li key={c.id} class={`is-${status}`} aria-current={status === 'now' ? 'step' : undefined}><Mark s={status} /><div><b dir="auto">{say(c.title, lang, name)}</b><small dir="auto">{say(c.place, lang)}</small></div><span>{t(`st_${status}`)}</span></li>)}</ol>
  </>;
}

/** The picture of the start screen, taken from the game, is the wallpaper too. */
const Wallpaper = () => <picture class="st-paper" aria-hidden="true"><source type="image/avif" srcset="./assets/cover/tall-720.avif" /><img src="./assets/cover/tall-720.webp" alt="" decoding="async" draggable={false} /></picture>;
