import type { RefObject } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { PICTURES } from '../../game/story/pictures';
import { BAGS, develop, inReach, lineHint, lineOff, poured, toy } from '../../game/story/toys';
import type { Step, Text, Want } from '../../game/story/types';
import { useFrame, useUi } from '../ctx';
import { Icon } from '../icons';
import { Old } from './Old';
import { Glyph, useStill, useWord } from './parts';
import { say, type Word } from './words';

/** What every control of a step gets. label = the words on the button, act = the hands move, tell = other words in the bar, done = finished. */
export interface Hands { step: Step; label: string; name: string; main: RefObject<HTMLButtonElement | null>; act(part?: string): void; tell(t: Text | null): void; done(): void }

/** The case on the belt. A wrong hand gets an answer, never a penalty. */
export function Grab({ label, main, act, tell, done }: Hands) {
  const t = useWord(), [took, setTook] = useState(false), last = useRef({ t: -1, at: performance.now() }), end = useRef(done); end.current = done;
  useFrame(now => { if (toy.belt.t !== last.current.t) last.current = { t: toy.belt.t, at: now }; });
  useEffect(() => { if (!took) return; const id = setTimeout(() => end.current(), 2100); return () => clearTimeout(id); }, [took]);
  const grab = () => { if (took) return; const dead = performance.now() - last.current.at > 1500, b = dead ? 'blue' : inReach(toy.belt.t); if (b === 'blue') { toy.belt.took = b; act(); tell(null); setTook(true); } else tell(BAG_TEXT[b ?? 'air']); };
  return <div class="st-hands"><button ref={main} type="button" class="btn btn-go st-big" aria-disabled={took} onPointerDown={e => { if (!e.button) grab(); }} onClick={e => { if (!e.detail) grab(); }}><span>{took ? t('bag_yours') : label}</span></button></div>;
}
const T = (en: string, ar: string, hi: string): Text => ({ en, ar, hi });
export const BAG_TEXT: Record<(typeof BAGS)[number] | 'air', Text> = {
  air: T('Only air. Wait until it lies in front of you.', 'هواء فقط. انتظر حتى تصل أمامك.', 'बस हवा। सामने आने तक रुकें।'), red: T('Red. Yours is blue.', 'حمراء. حقيبتك زرقاء.', 'लाल। आपका सूटकेस नीला है।'), sack: T('Somebody packed for the army. Not you.', 'أحدهم جهّز أمتعته للجيش. لست أنت.', 'किसी ने फ़ौज के लिए पैक किया है। आपने नहीं।'),
  stroller: T('A stroller. The baby is over there, and he looks angry.', 'عربة أطفال. صاحبها هناك، ويبدو غاضباً.', 'बच्चे की गाड़ी। मालिक वहाँ है, और ग़ुस्से में है।'), blue: T('Blue!', 'زرقاء!', 'नीला!'), blue2: T('Blue, but a hand in orange is on it already. Wait for the other one.', 'زرقاء، لكن يداً برتقالية سبقتك إليها. انتظر الأخرى.', 'नीला, पर नारंगी आस्तीन वाला हाथ पहले पहुँच गया। दूसरे का इंतज़ार करें।'),
  green: T('Green. A man says thank you and takes it from your hand.', 'خضراء. رجل يشكرك ويأخذها من يدك.', 'हरा। एक आदमी शुक्रिया कहकर हाथ से ले जाता है।'), cooler: T('A cool box. It smells of fish. Put it back.', 'صندوق تبريد. رائحته سمك. أعده.', 'ठंडा डिब्बा। मछली की गंध। वापस रखें।'), box: T('Twelve kilos of mangoes. Tempting. Put it back.', 'اثنا عشر كيلوغراماً من المانجو. مغرٍ. أعده.', 'बारह किलो आम। मन तो है। वापस रखें।'), gold: T('Gold. In your dreams. Blue.', 'ذهبية. في أحلامك. الزرقاء.', 'सुनहरा। सपने में। नीला वाला।'),
};

/** Rings on the things in the picture. The button takes the next one, so one key is enough. */
export function Find({ step, label, main, act, tell, done }: Hands) {
  const { fmt } = useUi(), t = useWord(), parts = step.parts ?? [], [seen, setSeen] = useState<string[]>([]), refs = useRef(new Map<string, HTMLButtonElement>()), all = seen.length >= parts.length, end = useRef(done); end.current = done;
  useEffect(() => { toy.found = []; return () => { toy.found = []; }; }, []);
  useFrame(() => { for (const [id, el] of refs.current) { const p = toy.spots[id]; el.style.visibility = p && p.x > .02 && p.x < .98 && p.y > .08 && p.y < .9 ? 'visible' : 'hidden'; if (p) el.style.transform = `translate(${(p.x * innerWidth).toFixed(1)}px,${(p.y * innerHeight).toFixed(1)}px) translate(-50%,-50%)`; } });
  const look = (id: string) => { const p = parts.find(q => q.id === id)!; act(id); toy.found = [...toy.found.filter(q => q !== id), id]; setSeen(s => s.includes(id) ? s : [...s, id]); tell(p.text); };
  return <><div class="st-spots">{parts.map((p, i) => <button key={p.id} type="button" tabIndex={-1} ref={el => { if (el) refs.current.set(p.id, el); else refs.current.delete(p.id); }} class={seen.includes(p.id) ? 'is-seen' : ''} aria-label={t('look_at', { n: fmt.num(i + 1), of: fmt.num(parts.length) })} onClick={() => look(p.id)}><i /></button>)}</div>
    <div class="st-hands"><button ref={main} type="button" class="btn btn-go st-big" onClick={() => all ? end.current() : look(parts.find(p => !seen.includes(p.id))!.id)}><span>{all ? t('next') : seen.length ? t('look_next', { n: fmt.num(seen.length), of: fmt.num(parts.length) }) : label}</span>{all && <Icon n="chevron" size={20} flip />}</button></div></>;
}

/** Three seconds without a clock. Held, or one tap to start and one to stop. */
export function PourHand({ label, main, act, tell, done }: Hands) {
  const { fmt } = useUi(), t = useWord(), [st, setSt] = useState<'ready' | 'on' | 'judged'>('ready'), from = useRef(0), down = useRef(false), tries = useRef(0), end = useRef(done), box = useRef<HTMLDivElement>(null); end.current = done;
  useEffect(() => { toy.pour.live = true; toy.pour.sec = 0; return () => { toy.pour.live = false; toy.pour.on = false; }; }, []);
  useFrame(now => { if (st === 'on') { toy.pour.sec = (now - from.current) / 1000; box.current?.style.setProperty('--fill', String(Math.min(1.16, toy.pour.sec / 3))); if (toy.pour.sec > 4.6) stop(); } }, [st]);
  const start = () => { act(); from.current = performance.now(); toy.pour.sec = 0; toy.pour.on = true; setSt('on'); };
  const stop = () => { if (!toy.pour.on) return; toy.pour.on = false; const s = toy.pour.sec = (performance.now() - from.current) / 1000, r = poured(s); tries.current++; const good = r === 'right' || tries.current >= 3; if (r === 'right') toy.pour.cups++; const p = { n: fmt.num(Math.round(s * 10) / 10) }, w = (k: Word) => say3(k, p); tell(w(r === 'right' ? 'pour_right' : tries.current >= 3 ? 'pour_enough' : r === 'short' ? 'pour_short' : 'pour_long')); setSt('judged'); setTimeout(() => { if (good) end.current(); else { toy.pour.sec = 0; box.current?.style.setProperty('--fill', '0'); setSt('ready'); } }, good ? 1900 : 1500); };
  const press = () => { if (st === 'ready') { down.current = true; start(); } else if (st === 'on') stop(); }, lift = () => { if (down.current && performance.now() - from.current > 350) stop(); down.current = false; }, key = (e: KeyboardEvent) => e.key === ' ' || e.key === 'Enter';
  return <div class="st-hands st-pour" ref={box}><button ref={main} type="button" class="st-ring" data-on={st === 'on'} aria-label={`${label}. ${t('pour_how')}`} aria-disabled={st === 'judged'} onPointerDown={e => { if (e.button) return; e.currentTarget.setPointerCapture?.(e.pointerId); press(); }} onPointerUp={lift} onPointerCancel={lift} onContextMenu={e => e.preventDefault()} onKeyDown={e => { if (key(e)) { e.preventDefault(); if (!e.repeat) press(); } }} onKeyUp={e => { if (key(e)) { e.preventDefault(); lift(); } }}><svg class="st-cup" viewBox="0 0 48 48" aria-hidden="true"><path class="st-cup-tea" d="M13 10h22l-3 30H16z" /><path d="M12 8h24l-3.500 33h-17z" fill="none" stroke="currentColor" stroke-width="2.500" stroke-linejoin="round" /></svg></button><div><b dir="auto">{label}</b><p role="status">{t('pour_how')}</p></div></div>;
}
/** One word in all languages, for the line in the bar. */
function say3(k: Word, p?: Record<string, string>): Text { return { en: wordIn(k, 'en', p), ar: wordIn(k, 'ar', p), hi: wordIn(k, 'hi', p) }; }

/** Red light, a tray, and a city that comes out of white paper. */
export function Rock({ step, label, main, act, tell, done }: Hands) {
  const t = useWord(), still = useStill(), tray = useRef<HTMLDivElement>(null), s = useRef({ at: 0, v: 0, part: 0, hold: null as number | null, x: 0, knocked: 0, last: 0 }), [out, setOut] = useState(false), end = useRef(done); end.current = done;
  useFrame(now => {
    const q = s.current, dt = Math.min(.05, (now - (q.last || now)) / 1000); q.last = now; if (q.hold === null) { q.v += (-q.at * 26 - q.v * 1.1) * dt; q.at += q.v * dt; } const swing = Math.min(1, Math.abs(q.v) * .55); if (!out) q.part = Math.min(1, q.part + develop(swing, dt)); const el = tray.current; if (!el) return;
    el.style.setProperty('--tilt', String(still ? q.at * .25 : q.at)); el.style.setProperty('--part', q.part.toFixed(3)); if (step.parts) step.parts.forEach((p, i) => { if (q.knocked === i && q.part > (i + 1) / (step.parts!.length + 1)) { q.knocked = i + 1; tell(p.text); } }); if (q.part >= 1 && !out) { setOut(true); tell(null); }
  }, [out]);
  const push = (n: number) => { act(); s.current.v += n; };
  return <><div class="st-dark"><div class="st-tray" ref={tray} onPointerDown={e => { act(); e.currentTarget.setPointerCapture(e.pointerId); s.current.hold = e.pointerId; s.current.x = e.clientX; }} onPointerMove={e => { const q = s.current; if (q.hold !== e.pointerId) return; const d = (e.clientX - q.x) / 90; q.x = e.clientX; q.at = Math.max(-1, Math.min(1, q.at + d)); q.v = q.v * .8 + d * 9; }} onPointerUp={() => { s.current.hold = null; }} onPointerCancel={() => { s.current.hold = null; }}><div class="st-paperwet"><Old n={step.pic ?? 1} /></div><i class="st-wave" /></div></div>
    <div class="st-hands"><button ref={main} type="button" class="btn btn-go st-big" onClick={() => out ? end.current() : push(s.current.v >= 0 ? 2.3 : -2.3)}><span>{out ? t('hang_up_pic') : label}</span></button><p role="status">{out ? '' : t('rock_how')}</p></div></>;
}

const ARROW: Record<string, string> = { left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', up: 'M5 15l7-7 7 7', down: 'M5 9l7 7 7-7', nearer: 'M12 5v14M5 12h14', wider: 'M5 12h14', wait: 'M12 6v6l4 3' };
/** The old picture over the city of today. Turn, zoom, press the shutter: then the years run and the picture opens into the present. */
export function LineUp({ step, label, main, act, tell, done }: Hands) {
  const { api, fmt } = useUi(), t = useWord(), still = useStill(), p = PICTURES[(step.pic ?? 1) - 1], frame = useRef<HTMLDivElement>(null), [hint, setHint] = useState<ReturnType<typeof lineHint>>('left'), [at, setAt] = useState<'look' | 'fade' | 'free'>('look'), [year, setYear] = useState(1994), [part, setPart] = useState(0), from = useRef(0), /** when the pictures last lay on each other: a finger is slower than a boat. Every miss makes the next try easier */ good = useRef(-1e9), miss = useRef(0), keys = useRef(new Set<string>()), end = useRef(done); end.current = done;
  useEffect(() => { tell(p.note); const k = keys.current, d = (e: KeyboardEvent) => { if (e.key.startsWith('Arrow') || e.key === '+' || e.key === '-') { if ((e.target as Element)?.matches?.('input')) return; e.preventDefault(); k.add(e.key); } }, u = (e: KeyboardEvent) => k.delete(e.key); addEventListener('keydown', d); addEventListener('keyup', u); return () => { removeEventListener('keydown', d); removeEventListener('keyup', u); toy.line.frame = null; }; }, []);
  useFrame(now => {
    const L = toy.line, r = frame.current?.getBoundingClientRect(); if (r) L.frame = { x: r.left / innerWidth, y: r.top / innerHeight, w: r.width / innerWidth, h: r.height / innerHeight }; const k = keys.current; if (k.size && at === 'look') api.orbit((k.has('ArrowLeft') ? 5 : 0) - (k.has('ArrowRight') ? 5 : 0), (k.has('ArrowUp') ? 5 : 0) - (k.has('ArrowDown') ? 5 : 0), k.has('+') ? .12 : k.has('-') ? -.12 : 0);
    if (at === 'look') { const h = L.live ? lineHint(L.yaw, L.pitch, L.zoom, L.side) : 'now'; if (h === 'now') good.current = now; if (h !== hint) { setHint(h); if (h === 'now' && miss.current) tell(p.note); /* an old hint must not contradict the gold frame */ } } else if (at === 'fade') { const u = Math.min(1, Math.max(0, (now - from.current - 900) / (still ? 900 : 4200))), e = u * u * (3 - 2 * u); setYear(Math.round(1994 + e * (new Date().getFullYear() - 1994))); setPart(e); if (u >= 1) { setAt('free'); tell(p.now); } }
  }, [at, hint]);
  const plain = (n: number) => fmt.num(n).replace(/[,٬]/g, '');
  const snap = () => { if (at === 'free') { end.current(); return; } if (at !== 'look') return; if (toy.line.live && lineOff(toy.line.yaw, toy.line.pitch, toy.line.zoom, toy.line.side) >= 1 + miss.current * .25 && performance.now() - good.current > 800) { miss.current++; tell(HINT[lineHint(toy.line.yaw, toy.line.pitch, toy.line.zoom, toy.line.side)]); return; } act(); tell(p.note); toy.line.snap = true; from.current = performance.now(); setAt('fade'); };
  return <><div class={`st-then is-${at}`} data-ok={hint === 'now'}><div class="st-then-frame" ref={frame}><Old n={p.n} style={at === 'look' ? undefined : { clipPath: at === 'free' ? `inset(0 ${(part * 100).toFixed(2)}% 0 0)` : undefined, opacity: at === 'fade' ? 1 - part : 1 }} /><i />{at === 'free' && part > .01 && part < .99 && <b class="st-then-edge" style={{ left: `${(1 - part) * 100}%` }} />}{at === 'look' && hint !== 'now' && <svg class="st-then-hint" viewBox="0 0 24 24" aria-hidden="true"><path d={ARROW[hint]} /></svg>}{at === 'fade' && <strong>{plain(year)}</strong>}{at === 'free' && <><strong data-off={part > .8}>{plain(1994)}</strong><strong class="st-then-late" data-off={part < .2}>{plain(new Date().getFullYear())}</strong></>}{at !== 'fade' && <p class="st-then-tip" role="status">{t(at === 'free' ? 'line_free' : hint === 'now' ? 'line_now' : 'line_how')}</p>}<small>{t('made_for_game')}</small></div></div>
    <div class="st-hands st-shutter">{at === 'free' && <input class="st-years" type="range" min="0" max="100" value={Math.round(part * 100)} aria-label={t('then_now')} onInput={e => setPart(+e.currentTarget.value / 100)} />}<button ref={main} type="button" class={`btn ${hint === 'now' || at !== 'look' ? 'btn-go' : 'st-soft'} st-big`} aria-disabled={at === 'fade'} onClick={snap}>{at !== 'free' && <Icon n="camera" size={22} />}<span>{at === 'free' ? t('next') : label}</span></button>{at === 'look' && <button type="button" class="btn st-ghost" onClick={() => { toy.line.help = true; }}><span>{t('line_help')}</span></button>}</div></>;
}
const HINT: Record<string, Text> = { left: T('A little to the left.', 'قليلاً إلى اليسار.', 'थोड़ा बाएँ।'), right: T('A little to the right.', 'قليلاً إلى اليمين.', 'थोड़ा दाएँ।'), up: T('A little higher.', 'أعلى قليلاً.', 'थोड़ा ऊपर।'), down: T('A little lower.', 'أخفض قليلاً.', 'थोड़ा नीचे।'), nearer: T('Closer. Zoom in.', 'أقرب. كبّر الصورة.', 'पास। ज़ूम करें।'), wider: T('Too close. Zoom out.', 'قريب جداً. صغّر الصورة.', 'बहुत पास। ज़ूम घटाएँ।'), wait: T('The boat swings. Wait for the right moment.', 'القارب يتمايل. انتظر اللحظة المناسبة.', 'नाव हिल रही है। सही पल का इंतज़ार करें।'), now: T('Now.', 'الآن.', 'अभी।') };

/** The thirteenth picture: a flash, and the people on the screen become the print. */
export function Snap({ label, main, act, done }: Hands) {
  const { fmt } = useUi(), t = useWord(), still = useStill(), [on, setOn] = useState(false), end = useRef(done); end.current = done;
  useEffect(() => { toy.group = true; }, []);
  useEffect(() => { if (!on) return; const id = setTimeout(() => end.current(), still ? 2200 : 4200); return () => clearTimeout(id); }, [on]);
  return <><div class={`st-then st-snap ${on ? 'is-fade' : 'is-look'}`} data-ok="true"><div class="st-then-frame">{on && <i />}{on && <strong>{fmt.num(13)}</strong>}</div></div>
    <div class="st-hands st-shutter"><button ref={main} type="button" class="btn btn-go st-big" aria-disabled={on} onClick={() => { if (on) return; act(); setOn(true); }}><Icon n="camera" size={22} /><span>{on ? t('look_done') : label}</span></button></div></>;
}

const MENU: { id: Want; word: Word }[] = [{ id: 'karak', word: 'menu_karak' }, { id: 'plain', word: 'menu_plain' }, { id: 'toast', word: 'menu_toast' }];
/** The queue at the van: hear, take, hand over. No clock. A wrong cup costs a laugh. */
export function Serve({ step, act, tell, done, main }: Hands) {
  const t = useWord(), { fmt } = useUi(), guests = step.parts ?? [], [i, setI] = useState(0), [tray, setTray] = useState<Want[]>([]), [note, setNote] = useState<Word | null>(null), end = useRef(done), wait = useRef(false); end.current = done; const g = guests[i];
  useEffect(() => { toy.serve.guest = i; if (g) tell(g.text); setNote(null); setTray([]); }, [i]);
  const add = (w: Want) => { if (!g || wait.current) return; act(); const want = g.want ?? [], left = [...want]; for (const x of tray) left.splice(left.indexOf(x), 1); if (!left.includes(w)) { setNote('serve_wrong'); return; } const now = [...tray, w]; setTray(now); setNote(null); if (now.length === want.length) { wait.current = true; toy.serve.happy++; setNote('serve_ok'); setTimeout(() => { wait.current = false; if (i + 1 >= guests.length) end.current(); else setI(i + 1); }, 900); } };
  return <div class="st-hands st-serve"><p role="status">{note ? t(note) : t('guest_of', { n: fmt.num(Math.min(i + 1, guests.length)), of: fmt.num(guests.length) })}</p><div>{MENU.map((m, k) => <button key={m.id} ref={k ? undefined : main} type="button" class="btn st-item" data-n={tray.filter(x => x === m.id).length || undefined} onClick={() => add(m.id)}><MenuArt id={m.id} /><span>{t(m.word)}</span>{tray.includes(m.id) && <em>{fmt.num(tray.filter(x => x === m.id).length)}</em>}</button>)}</div></div>;
}
const MenuArt = ({ id }: { id: Want }) => <svg viewBox="0 0 48 48" width="40" height="40" aria-hidden="true">{id === 'toast' ? <><path d="M9 20c-4-9 6-12 15-12s19 3 15 12l-2 18H11z" fill="#c98a45" /><path d="M13 20c-2-6 4-8 11-8s13 2 11 8l-1 15H14z" fill="#f2cf8e" /><path d="M17 20l5 4 4-5 6 5-4 6-6-2-5 3z" fill="#e39a1f" /></> : <><path d="M13 12h22l-3 29H16z" fill={id === 'karak' ? '#b9722f' : '#8a4a22'} /><path d="M12 8h24l-3.500 34h-17z" fill="none" stroke="#fff4df" stroke-width="2.200" stroke-linejoin="round" />{id === 'plain' && <path d="M30 30h12v10H30zM29 42L43 27" fill="#fff" stroke="#a8452f" stroke-width="2.500" />}</>}</svg>;
import { w as wordIn } from './words';
export { Glyph };
