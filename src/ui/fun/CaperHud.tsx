/** The screen of a caper: who talks, what to do, the bar with its own picture, the choice, and the card at the end. */
import { useEffect, useRef } from 'preact/hooks';
import { Capers, type CaperCard, type CaperState } from '../../game/capers/capers';
import { caper } from '../../game/capers/list';
import { at3, cw } from '../../game/capers/words';
import { useStore, useUi } from '../ctx';
import { Icon } from '../icons';

export function Medals({ n, bonus }: { n: number; bonus?: boolean }) { return <span class="cap-medals" role="img" aria-label={`${n} / 3`}>{[1, 2, 3].map(i => <svg key={i} viewBox="0 0 24 24" class={i <= n ? 'cap-on' : ''} aria-hidden="true"><path d="M12 3l2.7 5.8 6.3.8-4.6 4.3 1.2 6.3L12 17.1l-5.6 3.1 1.2-6.3L3 9.6l6.3-.8z" /></svg>)}{bonus && <i aria-hidden="true">+</i>}</span>; }
/** A small face on the line. The mouth moves while the words are new. */
export function Face({ hue, seed }: { hue: string; seed: string }) {
  const s = [...seed].reduce((a, c) => a + c.charCodeAt(0), 0), skin = ['#c98d62', '#a9764f', '#8a5a3a', '#d9a47c'][s % 4], hair = ['#1d1a19', '#3a2a20', '#5b5550'][s % 3], k = s % 4;
  return <svg class="cap-face" viewBox="0 0 48 48" style={{ '--hue': hue }} aria-hidden="true"><circle cx="24" cy="24" r="24" fill="var(--hue)" /><path d="M9 48c1-9 7-12 15-12s14 3 15 12z" fill="#f3ead8" /><ellipse cx="24" cy="24" rx="10" ry="12" fill={skin} />
    {k === 0 ? <path d="M13 23c-1-10 4-14 11-14s12 4 11 14c-2-6-6-8-11-8s-9 2-11 8z" fill={hair} /> : k === 1 ? <path d="M12 34c-3-18 2-26 12-26s15 8 12 26l-4 2c3-14 1-20-8-20s-11 6-8 20z" fill={hair} /> : k === 2 ? <><path d="M12 22c0-9 5-13 12-13s12 4 12 13l-3-3H15z" fill="#f6f1e4" /><path d="M13 19h22v3H13z" fill="#1d1a19" /></> : <><path d="M14 19c0-7 4-10 10-10s10 3 10 10z" fill={hair} /><path d="M17 29c2 6 12 6 14 0v4c-2 5-12 5-14 0z" fill={hair} /></>}
    <circle cx="20" cy="24" r="1.5" fill="#1d1a19" /><circle cx="28" cy="24" r="1.5" fill="#1d1a19" /><ellipse class="cap-mouth" cx="24" cy="30" rx="3" ry="1.6" fill="#6b2420" /></svg>;
}
type M = NonNullable<CaperState['meter']>;
/** The bar. The cake leans, the faces change, the signal has five bars. */
function Bar({ m }: { m: M }) {
  const pct = Math.round(m.v * 100), low = m.v < .35;
  if (m.kind === 'cake') { const L = m.layers ?? []; let x = 0; return <div class="cap-cake"><svg viewBox="0 0 120 84" role="meter" aria-label={m.label} aria-valuenow={pct}><path d="M14 78h92" stroke="#d9a441" stroke-width="5" stroke-linecap="round" />{L.map((l, i) => { x += l * 7; const w = 68 - i * 12; return <g key={i} transform={`translate(${60 + x} ${70 - i * 13}) rotate(${l * 9})`}><rect x={-w / 2} y="-7" width={w} height="13" rx="3" fill={i % 2 ? '#e9a9b4' : '#f6f1e8'} /><path d={`M${-w / 2 + 3} -7h${w - 6}`} stroke={i % 2 ? '#f6f1e8' : '#d9a441'} stroke-width="3" stroke-linecap="round" /></g>; })}</svg><b class={low ? 'cap-low' : ''}>{pct}%</b></div>; }
  if (m.kind === 'mood') return <div class="cap-bar"><svg viewBox="0 0 24 24" width="34" height="34" aria-hidden="true"><circle cx="12" cy="12" r="11" fill={low ? '#d2694f' : m.v < .65 ? '#e3b34b' : '#6fae72'} /><circle cx="8.5" cy="10" r="1.4" /><circle cx="15.5" cy="10" r="1.4" /><path d={`M7 ${16.5 - (m.v - .5) * 2}Q12 ${16.5 + (m.v - .5) * 7} 17 ${16.5 - (m.v - .5) * 2}`} fill="none" stroke="#000" stroke-width="1.7" stroke-linecap="round" /></svg><Line m={m} low={low} /></div>;
  if (m.kind === 'signal') return <div class="cap-bar" role="meter" aria-label={m.label} aria-valuenow={pct}><span class="cap-signal">{[0, 1, 2, 3, 4].map(i => <i key={i} class={m.v > i / 5 ? 'cap-on' : ''} style={{ height: `${30 + i * 17}%` }} />)}</span><span class="cap-name">{m.label}</span></div>;
  if (m.a !== undefined) return <div class="cap-two" role="meter" aria-label={m.label} aria-valuenow={pct}><span class="cap-name">{m.label}</span><div class="cap-lane"><i class="cap-me" style={{ insetInlineStart: `${m.a * 100}%` }} />{m.b !== undefined && <i class="cap-they" style={{ insetInlineStart: `${m.b * 100}%` }} />}</div>{m.marks && <div class="cap-ends">{m.marks.map(t => <small key={t}>{t}</small>)}</div>}</div>;
  return <div class="cap-bar"><Line m={m} low={low} /></div>;
}
const Line = ({ m, low }: { m: M; low: boolean }) => <div class="cap-line" role="meter" aria-label={m.label} aria-valuenow={Math.round(m.v * 100)}><span class="cap-name">{m.label}</span><div><i class={low ? 'cap-low' : ''} style={{ width: `${m.v * 100}%` }} /></div></div>;

export function CaperHud() {
  const { api, lang, fmt, input } = useUi(), s = useStore(api.capers.state), d = s.id ? caper(s.id) : null, i = at3(lang), keys = input === 'keyboard';
  useEffect(() => { if (!s.choice && !s.offer?.phone && !s.over) return; const f = (e: KeyboardEvent) => { const n = /^(?:Digit|Numpad)([1-3])$/.exec(e.code)?.[1]; if (n) { e.preventDefault(); if (s.choice) api.capers.answer(+n - 1); else if (s.over) { if (n === '1') api.capers.retry(); else if (n === '2') api.capers.leave(); } else api.capers.phone(n === '2'); } }; addEventListener('keydown', f, true); return () => removeEventListener('keydown', f, true); }, [s.choice, s.offer, s.over]);
  const cap = (n: number) => keys && <kbd>{n}</kbd>, press = (f: () => void) => (e: Event) => { (e.currentTarget as HTMLElement).blur(); f(); };
  if (!d) { const o = s.offer && caper(s.offer.id); if (!o) return null; const who = Capers.caller(o.id); return <section class={`cap-offer ${s.offer!.phone ? 'cap-rings' : ''}`} role="status"><Face hue={who.hue} seed={who.name[0]} /><div><small dir="auto">{s.offer!.phone ? cw('calls', lang, { n: who.name[i] }) : o.name[i]}</small><b dir="auto">{o.hook[i]}</b>
    <span class="cap-keys">{s.offer!.phone ? <><button type="button" onClick={press(() => api.capers.phone(false))}>{cap(1)}{cw('later', lang)}</button><button type="button" class="cap-go" onClick={press(() => api.capers.phone(true))}>{cap(2)}{cw('answer', lang)}</button></> : <><small>{cw('stop', lang)}</small><button type="button" class="cap-go" onClick={press(() => api.capers.start(o.id))}>{cw('start', lang)}</button></>}</span></div></section>; }
  if (s.ready) { const who = Capers.caller(d.id); return <section class="cap-offer cap-start" role="status" key={d.id}><Face hue={who.hue} seed={who.name[0]} /><div><small dir="auto">{d.name[i]}</small><b dir="auto">{d.hook[i]}</b><p dir="auto">{d.rule[i]}</p><i aria-hidden="true" /></div></section>; }
  return <>
    {!s.over && <div class="cap" key={d.id}><section class="cap-card">
      {s.meter && <Bar m={s.meter} />}
      <p class="cap-task" dir="auto">{s.task || d.rule[i]}</p>
      <div class="cap-row">{s.goal && <><span class="fun-arrow" style={{ '--turn': `${s.goal.turn}deg` }} aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22"><path d="M12 3l8 17-8-4-8 4z" fill="currentColor" /></svg></span><span class="fun-dist">{fmt.dist(s.goal.dist)}</span></>}
        {s.clock !== null && <b class={`cap-clock ${s.clock <= 10 ? 'cap-low' : ''}`}>{fmt.num(s.clock)}</b>}{s.count && <span class="cap-count">{s.count.of ? cw('done', lang, { k: fmt.num(s.count.n), n: fmt.num(s.count.of) }) : cw('take', lang, { n: fmt.num(s.count.n) })}</span>}
        <span class="cap-tools"><button type="button" class="cap-small" aria-label={cw('retry', lang)} title={cw('retry', lang)} onClick={press(() => api.capers.retry())}><Icon n="restart" size={20} /></button><button type="button" class="cap-small" aria-label={cw('leave', lang)} title={cw('leave', lang)} onClick={press(() => api.capers.leave())}><Icon n="close" size={20} /></button></span></div>
    </section></div>}
    {s.call && <section class="cap-call" key={s.call.n} role="status"><Face hue={s.call.hue} seed={s.call.who} /><p dir="auto"><small>{s.call.name}</small>{s.call.text}</p></section>}
    {s.choice && <section class="cap-choice" role="group" aria-label={s.choice.q}><b dir="auto">{s.choice.q}</b><div>{s.choice.list.map((t, n) => <button type="button" key={t} onClick={press(() => api.capers.answer(n))}>{cap(n + 1)}{t}</button>)}</div><i style={{ width: `${s.choice.left * 100}%` }} /></section>}
    {s.over && <End o={s.over} id={d.id} keys={keys} />}
  </>;
}

/** The picture with its title, the medal, the last word and what it brought. */
function End({ o, id, keys }: { o: CaperCard; id: string; keys: boolean }) {
  const { api, lang, fmt } = useUi(), d = caper(id)!, i = at3(lang), go = useRef<HTMLButtonElement>(null); useEffect(() => { const t = setTimeout(() => go.current?.focus({ preventScroll: true }), 500); return () => clearTimeout(t); }, []);
  const who = Capers.caller(id);
  return <section class={`cap-end ${o.won ? '' : 'cap-lost'}`} role="dialog" aria-label={o.title}>
    {o.won && <div class="cap-poster">{o.picture ? <img src={o.picture} alt="" /> : <span class="cap-wait" />}<div><h2 dir="auto">{o.title}</h2><Medals n={o.stars} bonus={o.bonus} /></div></div>}
    <div class="cap-text">{!o.won && <h2>{cw('lost', lang)}</h2>}
      <p class="cap-last" dir="auto"><Face hue={who.hue} seed={o.who} />{o.line}</p>
      {o.won && <p class="cap-pay"><b>{cw('paid', lang, { n: fmt.num(o.pay) })}</b>{o.bonus && <span>{cw('bonus', lang)}: {d.bonus[i]}</span>}{o.item && <span>{cw('new_item', lang, { n: o.item })}</span>}{!o.item && o.stars < 3 && <span>{cw('more', lang)}</span>}{!o.bonus && <span class="cap-dim">{cw('bonus', lang)}: {d.bonus[i]}</span>}</p>}
      <div class="cap-keys">{o.picture && <button type="button" onClick={() => void savePoster(o, d.name[i])}><Icon n="camera" size={18} />{cw('save', lang)}</button>}<button type="button" ref={o.won ? undefined : go} class={o.won ? '' : 'cap-go'} onClick={() => api.capers.retry()}>{keys && <kbd>1</kbd>}{cw(o.won ? 'again' : 'retry', lang)}</button><button type="button" ref={o.won ? go : undefined} class={o.won ? 'cap-go' : ''} onClick={() => api.capers.leave()}>{keys && <kbd>2</kbd>}{cw('go_on', lang)}</button></div></div>
  </section>;
}

/** A poster to keep: the picture, the title, the medal. Made on the device, sent nowhere. */
export async function savePoster(o: { picture: string | null; title: string; stars: number }, name: string) {
  if (!o.picture) return; const im = new Image(); im.src = o.picture; await im.decode(); const c = document.createElement('canvas'), W = c.width = 1080, H = c.height = 1080, g = c.getContext('2d')!; g.fillStyle = '#0b2a33'; g.fillRect(0, 0, W, H); g.drawImage(im, 40, 40, 1000, 625); g.textAlign = 'center'; g.fillStyle = '#f7f1e3'; const rtl = /[\u0600-\u06ff]/.test(o.title); g.direction = rtl ? 'rtl' : 'ltr';
  let px = 104; do g.font = `800 ${px}px "Readex Pro Variable", Arial, sans-serif`; while (g.measureText(o.title).width > 980 && (px -= 6) > 30); g.fillText(o.title, W / 2, 800); for (let i = 0; i < 3; i++) { g.save(); g.translate(W / 2 + (i - 1) * 110, 890); g.beginPath(); for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2 - Math.PI / 2, r = k % 2 ? 18 : 42; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fillStyle = i < o.stars ? '#f0b53a' : '#27474f'; g.fill(); g.restore(); } g.font = '600 34px "Readex Pro Variable", Arial, sans-serif'; g.fillStyle = '#b9cfd0'; g.fillText('Drive Dubai', W / 2, 1010);
  const b = await new Promise<Blob | null>(ok => c.toBlob(ok, 'image/jpeg', .9)); if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `drive-dubai-${name.replace(/\s+/g, '-').toLowerCase()}.jpg`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
