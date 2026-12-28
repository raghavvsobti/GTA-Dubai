/** Gangster mode on the drive screen: a ring for your health and the cash beside the small map, what comes in, what can be bought here, and the dark when you are out. */
import '../css/gang.css';
import { useEffect, useRef, useState } from 'preact/hooks';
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
  const { lang, fmt } = useUi(), on = useGang(v => v.on), hp = useGang(v => Math.round(v.health)), cash = useGang(v => v.cash), guard = useGang(v => v.guard); if (!on) return null;
  return <div class="gang-bar"><svg class={`gang-ring ${hp < 35 ? 'gang-low' : ''} ${guard ? 'gang-guard' : ''}`} viewBox="0 0 44 44" role="img" aria-label={`${gw('health', lang)} ${fmt.num(hp)}`}><circle class="gang-back" cx="22" cy="22" r={R} /><circle class="gang-hp" cx="22" cy="22" r={R} stroke-dasharray={`${ROUND * hp / 100} ${ROUND}`} transform="rotate(-90 22 22)" /><path d="M14 23.5v-6a2 2 0 0 1 4 0v-1.2a2 2 0 0 1 4 0v1.2a2 2 0 0 1 4 0v1.6a2 2 0 0 1 4 0V25c0 4-3 6.5-7.5 6.5S14 29 14 25z" /></svg>
    <b class="gang-cash">{gw('aed', lang, { n: fmt.num(cash) })}</b></div>;
}
/** News and offers over the lower middle of the picture, and the dark. */
export function GangFront() {
  const { api, lang, fmt, input } = useUi(), on = useGang(v => v.on), key = useGang(v => v.pops.map(p => p.id).join()), offers = useGang(v => v.offers.map(o => o.id + o.price).join()), dark = useGang(v => Math.round(v.dark * 20) / 20); void key; void offers; if (!on) return null; const v = api.gang.view, keys = input === 'keyboard';
  return <>{dark > 0 && <div class="gang-dark" style={{ opacity: dark }} aria-hidden="true" />}<div class="gang-mid">
    <div class="gang-pops" role="status">{v.pops.map(p => <p key={p.id} class={`gang-pop gang-${p.kind}`} dir="auto">{p.text}</p>)}</div>
    {v.offers.length > 0 && <div class="gang-offers">{v.offers.map((o, i) => <button type="button" key={o.id} class="gang-offer" onClick={() => api.gang.buy(o.id)}>{keys && <kbd dir="ltr">{i + 1}</kbd>}<span>{gw(o.id, lang)}</span><b>{gw('aed', lang, { n: fmt.num(o.price) })}</b></button>)}</div>}</div></>;
}
/** For the right thumb, beside run and jump. */
export function GangPads() {
  const { api, lang } = useUi(), on = useGang(v => v.on), [held, set] = useState(false), hold = (b: boolean) => { set(b); api.gang.guard(b); }; useEffect(() => () => api.gang.guard(false), [api]); if (!on) return null;
  return <><button type="button" class="touch-btn foot-run gang-punch" onContextMenu={e => e.preventDefault()} onPointerDown={() => api.gang.punch()} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') api.gang.punch(); }}>{gw('punch', lang)}</button>
    <button type="button" class="touch-btn foot-run gang-hold" data-down={held} aria-pressed={held} onContextMenu={e => e.preventDefault()} onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); hold(true); }} onPointerUp={() => hold(false)} onPointerCancel={() => hold(false)}>{gw('guard', lang)}</button></>;
}
