/** The line for cheat codes at the top of the drive, the small word that shows while one is on, and the button that repairs the car. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { chw } from '../../game/cheats/words';
import { useHud, useStore, useUi } from '../ctx';
import { Icon } from '../icons';
import { Hold } from '../hud/Touch';
import '../css/cheats.css';

/** Opens the line. The key left of the 1 works on every keyboard, L as long as the player has not given it to something else. */
const OPEN = 'Backquote', LETTER = 'KeyL';
const field = (e: Event) => /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as Element)?.tagName ?? '');
export function CheatLine() {
  const { api, lang, settings } = useUi(), s = useStore(api.cheats.state), [text, setText] = useState(''), box = useRef<HTMLInputElement>(null), now = useRef(''), put = (v: string) => { now.current = v; setText(v); };
  /* the letters that came before the field stay in it */ const enter = () => { const b = box.current; if (!b) return; if (b.value !== now.current) b.value = now.current; b.focus(); };
  useEffect(() => {
    const C = api.cheats, shut = () => { C.line(false); put(''); box.current?.blur(); };
    const stop = (e: Event) => { e.preventDefault(); e.stopImmediatePropagation(); };
    const key = (e: KeyboardEvent) => {
      if (C.state.value.line) {
        /* every letter belongs to the line, none to the car */ e.stopImmediatePropagation(); if (e.isComposing) return;
        if (e.code === 'Escape' || e.code === OPEN) { stop(e); shut(); } else if (e.code === 'Enter' || e.code === 'NumpadEnter') { stop(e); if (e.repeat) return; if (!now.current.trim() || C.run(now.current).ok) shut(); else box.current?.select(); } else if (e.code === 'ArrowUp') { stop(e); put(C.state.value.last); } else if (e.code === 'Tab') stop(e); else if (document.activeElement !== box.current) { /* a quick finger: the field is not there yet */ if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) { stop(e); put(now.current + e.key); } enter(); } return;
      }
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || field(e)) return;
      if (e.code === 'Backspace' && e.shiftKey && C.hurt) { stop(e); C.run('GARAGE'); return; }
      if (e.code === OPEN || e.code === LETTER && !e.shiftKey && !Object.values(settings.keys).some(l => l.includes(LETTER))) { stop(e); put(''); C.line(true); }
    }, up = (e: KeyboardEvent) => { if (C.state.value.line) e.stopImmediatePropagation(); };
    addEventListener('keydown', key, true); addEventListener('keyup', up, true); return () => { removeEventListener('keydown', key, true); removeEventListener('keyup', up, true); if (C.state.value.line) C.line(false); };
  }, [api, settings.keys]);
  useEffect(() => { if (s.line) enter(); }, [s.line]);
  /* NOTEXT and MOVIE: the style sheet reads the codes from the page */ useEffect(() => { const r = document.documentElement; r.dataset.cheats = s.on.filter(c => c === 'NOTEXT' || c === 'MOVIE').join(' '); return () => { delete r.dataset.cheats; }; }, [s.on]);
  return <>
    <FlyPad />{s.on.includes('MOVIE') && <div class="cheat-bars" aria-hidden="true"><i /><i /></div>}
    {s.line && <div class="cheat-line" role="dialog" aria-label={chw('title', lang)}><input ref={box} dir="ltr" value={text} maxLength={24} placeholder={chw('type', lang)} aria-label={chw('type', lang)} autocomplete="off" autocapitalize="characters" spellcheck={false} onInput={e => put(e.currentTarget.value.replace(/`/g, ''))} onBlur={() => { if (api.cheats.state.value.line) setTimeout(() => { if (api.cheats.state.value.line) box.current?.focus(); }, 0); }} /><p aria-live="polite" class={s.say ? 'cheat-say' : ''}>{s.say || chw('how', lang)}</p></div>}
    {!s.line && s.on.length > 0 && <div class="cheat-word" aria-label={`${chw('title', lang)}: ${s.on.join(', ')}`}>{chw('cheat', lang)}{s.on.length > 1 && <b>{s.on.length}</b>}</div>}
  </>;
}
/** The height while something flies, and on a phone the two arrows for up and down. */
function FlyPad() {
  const { api, lang, hands, fmt } = useUi(), fly = useHud(() => api.cheats.fly), high = useHud(() => { const h = api.cheats.height; return h > 100 ? Math.round(h / 5) * 5 : h; }), broken = useHud(() => api.cheats.broken); if (!fly) return null;
  return <><div class="cheat-high" dir={lang === 'ar' ? 'rtl' : 'ltr'}>{broken ? chw('broken', lang) : <>{chw('height', lang)} <b dir="ltr">{fmt.num(high)} m</b></>}</div>{hands === 'touch' && <div class="cheat-lift"><Hold a="handbrake" label="act_gearUp"><Icon n="chevron" size={30} /></Hold><Hold a="run" label="act_gearDown"><Icon n="chevron" size={30} /></Hold></div>}</>;
}
/** Only while the car is damaged. */
export function Repair() {
  const { api, lang, hands } = useUi(), on = useHud(() => api.cheats.hurt); if (!on) return null; const t = chw('repair', lang);
  return <button type="button" class="photo-key foot-door cheat-fix" aria-label={t} title={t} onClick={() => { api.cheats.run('GARAGE'); }}><Icon n="wrench" size={20} /><span>{t}</span>{hands === 'keys' && <kbd class="foot-cap" dir="ltr">⇧⌫</kbd>}</button>;
}
