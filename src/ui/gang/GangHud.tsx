/** Gangster mode on the drive screen: a ring for your health and the cash beside the small map, what comes in, what can be bought here, and the dark when you are out. */
import '../css/gang.css';
import { useEffect, useRef, useState } from 'preact/hooks';
import { ARMS, isThrown, type ArmId } from '../../game/gang/arms';
import type { GangView } from '../../game/gang/mode';
import { gw } from '../../game/gang/text';
import { onFrame, useUi } from '../ctx';

export function useGang<T extends string | number | boolean>(pick: (v: GangView) => T): T {
  const { api } = useUi(), cur = useRef(pick); cur.current = pick; const [v, set] = useState(() => pick(api.gang.view)), last = useRef(v);
  useEffect(() => onFrame(() => { const n = cur.current(api.gang.view); if (n !== last.current) { last.current = n; set(() => n); } }), [api]); return v;
}
const R = 17, ROUND = 2 * Math.PI * R;
/** Beside the small map. */
export function GangBar() {
  const { lang, fmt } = useUi(), on = useGang(v => v.on), hp = useGang(v => Math.round(v.health)), cash = useGang(v => v.cash), guard = useGang(v => v.guard), run = useGang(v => v.run); if (!on) return null;
  return <div class="gang-bar"><svg class={`gang-ring ${hp < 35 ? 'gang-low' : ''} ${guard ? 'gang-guard' : ''}`} viewBox="0 0 44 44" role="img" aria-label={`${gw('health', lang)} ${fmt.num(hp)}`}><circle class="gang-back" cx="22" cy="22" r={R} /><circle class="gang-hp" cx="22" cy="22" r={R} stroke-dasharray={`${ROUND * hp / 100} ${ROUND}`} transform="rotate(-90 22 22)" /><path d="M14 23.5v-6a2 2 0 0 1 4 0v-1.2a2 2 0 0 1 4 0v1.2a2 2 0 0 1 4 0v1.6a2 2 0 0 1 4 0V25c0 4-3 6.5-7.5 6.5S14 29 14 25z" /></svg>
    <Rounds /><b class="gang-cash" dir={run ? 'ltr' : undefined}>{run || gw('aed', lang, { n: fmt.num(cash) })}</b></div>;
}
/** What is loaded and what is beside it. */
function Rounds() {
  const { lang, fmt } = useUi(), arm = useGang(v => v.arm), a = useGang(v => v.loaded), b = useGang(v => v.beside), load = useGang(v => v.loading), bomb = useGang(v => v.bomb); if (!ARMS[arm].clip) return null;
  return <p class="gang-rounds" data-low={!a} data-load={load}><ArmIcon id={arm} /><b dir="ltr">{bomb && arm === 'halwa' ? gw('blow', lang) : isThrown(arm) ? fmt.num(a + b) : <>{fmt.num(a)}<small> / {fmt.num(b)}</small></>}</b></p>;
}
const SHAPE: Record<ArmId, string> = {
  fists: 'M7 12v-3a1.5 1.5 0 0 1 3 0V8a1.5 1.5 0 0 1 3 0v1a1.5 1.5 0 0 1 3 0v1a1.5 1.5 0 0 1 3 0v4c0 3.5-2.5 5.5-6 5.5S7 17.5 7 14z', bat: 'M4 20l4.5-4.5 1.5 1.5L5.5 21.5zM9 14.5 17.5 5c1-1 2.5-1 3.300-.2s.8 2.300-.2 3.300L11 16.5z', karak: 'M3 7h17v4h-7l-1 3H9l-1.5 6H4l2-9H3z', samoom: 'M2 8h15l1 1.5h4v2h-5L16 13h-3l1 6h-3l-1.5-6H8l-1 4H4.5L5 13H2z', haboob: 'M1.5 13.5 7 10h15.5v2H15v1.800H9L7 13l-4 4H1.5z', halwa: 'M5 8h14v9H5zM8 11h8v3H8zM11 4h2v3h-2z', shamal: 'M10 9h4l1.5 3v9h-7v-9zM11 6h2v2h-2zM12 1.5c2 1.5 1.5 2.700.6 3.700h-1.200c-1-1-.6-2.200.6-3.700z',
};
function ArmIcon({ id }: { id: ArmId }) { return <svg class="gang-arm" viewBox="0 0 24 24" aria-hidden="true"><path d={SHAPE[id]} /></svg>; }
/** The dot in the middle, as wide as the shots go. */
function Dot() { const on = useGang(v => v.aim), cone = useGang(v => Math.round(v.cone * 400) / 400), what = useGang(v => v.dot ?? ''), still = useGang(v => v.loading); if (!on) return null; const r = 5 + cone * 620; return <svg class="gang-dot" data-on={what} data-load={still} viewBox="-60 -60 120 120" aria-hidden="true"><circle r="1.9" />{[0, 90, 180, 270].map(a => <path key={a} d={`M${r} 0h7`} transform={`rotate(${a})`} />)}</svg>; }
/** All that you can hold, in a ring. */
function Wheel() {
  const { api, lang, fmt, hands } = useUi(), open = useGang(v => v.wheel), now = useGang(v => v.arm), ref = useRef<HTMLDivElement>(null); useEffect(() => { if (open) ref.current?.querySelector<HTMLElement>('[data-now=true]')?.focus({ preventScroll: true }); }, [open]); if (!open) return null; const l = api.gang.arms(), keys = hands === 'keys';
  return <div class="gang-over" onPointerDown={e => { if (e.target === e.currentTarget) api.gang.wheel(false); }}><div class="gang-wheel" ref={ref} role="menu" aria-label={gw('wheel', lang)}>{l.map((q, i) => { const a = i / l.length * Math.PI * 2 - Math.PI / 2; return <button type="button" role="menuitem" key={q.id} data-now={q.id === now} disabled={!q.has} style={{ left: `${50 + Math.cos(a) * 37}%`, top: `${50 + Math.sin(a) * 37}%` }} onClick={() => api.gang.hand(q.id)}><ArmIcon id={q.id} /><span>{q.has && q.n >= 0 ? fmt.num(q.n) : ''}</span>{keys && <kbd dir="ltr">{ARMS[q.id].key}</kbd>}</button>; })}<b class="gang-named">{ARMS[now].name[lang]}</b></div></div>;
}
/** News and offers over the lower middle of the picture, and the dark. */
export function GangFront() {
  const { api, lang, fmt, hands } = useUi(), on = useGang(v => v.on), key = useGang(v => v.pops.map(p => p.id).join()), offers = useGang(v => v.offers.map(o => o.id + o.price).join()), dark = useGang(v => Math.round(v.dark * 20) / 20); void key; void offers; if (!on) return null; const v = api.gang.view, keys = hands === 'keys';
  return <>{dark > 0 && <div class="gang-dark" style={{ opacity: dark }} aria-hidden="true" />}<Dot /><Wheel /><CarFire /><div class="gang-mid">
    <div class="gang-pops" role="status">{v.pops.map(p => <p key={p.id} class={`gang-pop gang-${p.kind}`} dir="auto">{p.text}</p>)}</div>
    {v.offers.length > 0 && <div class="gang-offers">{v.offers.map((o, i) => <button type="button" key={o.id} class="gang-offer" onClick={() => api.gang.buy(o.id)}>{keys && <kbd dir="ltr">{['7', '8', '9', '0', '-'][i] ?? ''}</kbd>}<span>{o.name ? o.name : o.id in ARMS ? ARMS[o.id as ArmId].name[lang] + (o.more ? ` +${fmt.num(o.more)}` : '') : gw(o.id as 'paint', lang)}</span>{o.price > 0 && <b>{gw('aed', lang, { n: fmt.num(o.price) })}</b>}</button>)}</div>}</div></>;
}
/** For the right thumb, beside run and jump. */
export function GangPads() {
  const { api, lang } = useUi(), on = useGang(v => v.on), arm = useGang(v => v.arm), bomb = useGang(v => v.bomb), [fire, setFire] = useState(false), [held, set] = useState(false), pull = (b: boolean) => { setFire(b); api.gang.trigger(b); }, gun = ARMS[arm].rays > 0, thrown = isThrown(arm), hold = (b: boolean) => { set(b); api.gang.guard(b); }; useEffect(() => () => { api.gang.guard(false); api.gang.trigger(false); }, [api]); if (!on) return null;
  return <><button type="button" class="touch-btn foot-run gang-punch" data-down={fire} onContextMenu={e => e.preventDefault()} onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); pull(true); }} onPointerUp={() => pull(false)} onPointerCancel={() => pull(false)} onPointerMove={e => { if (fire && (gun || thrown)) api.orbit(e.movementX, e.movementY); }}>{gw(gun ? 'fire' : arm === 'halwa' ? bomb ? 'blow' : 'stick' : thrown ? 'throw' : arm === 'bat' ? 'hit' : 'punch', lang)}</button>
    <button type="button" class="touch-btn foot-run gang-pick" aria-label={gw('wheel', lang)} onContextMenu={e => e.preventDefault()} onClick={() => api.gang.wheel()}><ArmIcon id={arm} /></button>
    <button type="button" class="touch-btn foot-run gang-hold" data-down={held} aria-pressed={held} onContextMenu={e => e.preventDefault()} onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); /* aiming stays until the next press, so the thumb is free for the view */ hold(gun || thrown ? !held : true); }} onPointerUp={() => { if (!gun && !thrown) hold(false); }} onPointerCancel={() => hold(false)}>{gw(gun || thrown ? 'aim' : 'guard', lang)}</button></>;
}
/** Fire out of the window, only for a thumb and only with something loaded. */
function CarFire() { const { api, lang, hands } = useUi(), on = useGang(v => v.car), bomb = useGang(v => v.bomb), touch = hands === 'touch'; if (!on || !touch) return null; return <button type="button" class="touch-btn gang-window" onContextMenu={e => e.preventDefault()} onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); api.gang.trigger(true); }} onPointerUp={() => api.gang.trigger(false)} onPointerCancel={() => api.gang.trigger(false)}>{gw(bomb ? 'blow' : 'fire', lang)}</button>; }
