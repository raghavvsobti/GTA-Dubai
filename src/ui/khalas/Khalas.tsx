import '../css/khalas.css';
import { useEffect } from 'preact/hooks';
import { ODDS } from '../../game/khalas/book';
import { causeLine, kw, pick3 } from '../../game/khalas/causes';
import { newKhalas } from '../../game/khalas/ending';
import { BILL, NAMES } from '../../game/khalas/scenes';
import { useStore, useUi } from '../ctx';
import { Sheet } from '../parts';

const day = (d: string, l: string) => { const [y, m, n] = d.split('-').map(Number); return y ? new Date(y, m - 1, n).toLocaleDateString(l === 'ar' ? 'ar-AE' : l === 'hi' ? 'hi-IN' : 'en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : ''; };
/** The form with the stamp, then the bed in the hospital with its words and the bill. */
export function KhalasScreen() {
  const { api, lang, hands, fmt } = useUi(), k = api.khalas, v = useStore(k.view), p = v.phase, w = (x: Parameters<typeof kw>[0]) => kw(x, lang);
  useEffect(() => { const key = (e: KeyboardEvent) => { if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return; e.preventDefault(); e.stopImmediatePropagation(); if (e.key === 'Escape') k.skip(); else k.press(); }; addEventListener('keydown', key, true); return () => removeEventListener('keydown', key, true); }, [k]);
  if (p === 'off') return null; const line = causeLine(v.cause, v.line, lang, { by: v.by, kmh: v.kmh }), s = v.said[v.at], calls = s?.who === 'boss' || s?.who === 'friend' && v.phone, hint = w(hands === 'touch' ? 'skip_touch' : hands === 'pad' ? 'skip_pad' : 'skip_keys'), bill = v.bill && (v.at >= Math.max(1, v.said.length - 2) || v.said.length < 3);
  return <div class={`kh kh-${p} ${v.room ? 'kh-room' : ''}`} role="dialog" aria-modal="true" aria-label={w('word')} onPointerDown={e => { if (!(e.target as HTMLElement).closest('button')) k.press(); }}>
    {p === 'stamp' && <section class="kh-form"><header><b>{w('office')}</b></header>
      <dl><dt>{w('cause')}</dt><dd>{line}</dd><dt>{w('place')}</dt><dd dir="auto">{v.place}</dd><dt>{w('date')}</dt><dd>{day(v.day, lang)}</dd><dt>{w('no')}</dt><dd>{fmt.num(v.no)}</dd></dl>
      <div class="kh-mark"><strong lang={lang}>{w('word')}</strong><span>{lang === 'ar' ? 'KHALAS' : 'خلاص'}</span><i>{w('under')}</i></div></section>}
    {p === 'stamp' && <p class="kh-hint">{hint}</p>}
    {p === 'dark' && <i class="kh-line" aria-hidden="true" />}
    {p === 'bed' && <><i class="kh-lids" aria-hidden="true" />{!v.room && <i class="kh-lamp" aria-hidden="true" />}
      {s && <p key={v.at} class={`kh-said kh-${s.who}`} role="status"><b>{pick3(NAMES[s.who], lang)}{calls && <Ring />}</b><span>{pick3(s.text, lang)}</span></p>}
      {bill && v.bill && <aside class="kh-bill"><h2>{pick3(BILL.title, lang)}</h2><ul>{v.bill.rows.map(r => <li key={r.k}><span>{pick3(BILL[r.k], lang)}</span><b dir="ltr">{r.k === 'arms' ? '×' : fmt.num(r.n)}</b></li>)}</ul><p><span>{pick3(BILL.you, lang)}</span><b dir="ltr">AED {fmt.num(v.bill.pay)}</b></p></aside>}
      <button type="button" class="kh-go" onClick={() => k.skip()}>{w('again')}</button></>}
  </div>;
}
const Ring = () => <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M6.6 10.8a15 15 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z" /></svg>;

/** The small page with the stamps. */
export function KhalasBook() {
  const { api, lang, fmt } = useUi(), s = useStore(api.profile).khalas ?? newKhalas(), w = (x: Parameters<typeof kw>[0]) => kw(x, lang);
  return <Sheet wide title="x_title"><div class="kh-book"><header><div><h2>{w('book')}</h2><p class="hint">{w('book_sub')}</p></div><p class="kh-count"><span>{w('visits')}</span><b dir="ltr">{fmt.num(s.n)}</b></p><p class="kh-count"><span>{w('odd')}</span><b dir="ltr">{fmt.num(s.odd.length)} / {fmt.num(ODDS.length)}</b></p></header>
    <ul class="kh-odds">{ODDS.map((o, i) => { const has = s.odd.includes(o.id); return <li key={o.id} class={has ? 'kh-has' : ''} style={{ '--tilt': `${(i * 37 % 7) - 3}deg` }}><i><b>{fmt.num(i + 1)}</b></i><span>{has ? pick3(o.name, lang) : w('hidden')}<small>{pick3(o.hint, lang)}</small></span></li>; })}</ul>
    {s.log.length ? <ol class="kh-log">{[...s.log].reverse().map((q, i) => <li key={i}><span>{causeLine(q.c, q.l, lang, { by: q.by, kmh: q.kmh })}</span><small>{day(q.day, lang)}</small></li>)}</ol> : <p class="empty">{w('none')}</p>}</div></Sheet>;
}
