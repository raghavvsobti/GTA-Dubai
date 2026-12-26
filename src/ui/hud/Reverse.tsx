import { useEffect, useRef } from 'preact/hooks';
import { step } from '../../core/sensors';
import type { Lever } from '../../core/vehicle';
import type { Action } from '../../game/api';
import { onFrame, useHud, useUi } from '../ctx';

const POS: Lever[] = ['P', 'R', 'N', 'D'];
/** The selector of an automatic car. tall = beside the pedals, for a thumb. */
export function Gears({ tall = false }: { tall?: boolean }) {
  const { api, tr } = useUi(), gear = useHud(h => h.gear);
  return <div class={`selector ${tall ? 'selector-tall' : ''}`} role="radiogroup" aria-label={tr('s_gearbox')} dir="ltr">{POS.map(k => <button key={k} type="button" role="radio" class={k === 'R' ? 'selector-r' : ''} aria-checked={gear === k} aria-label={`${k}, ${tr(`gear_${k}`)}`} title={tr(`gear_${k}`)} onPointerDown={e => { e.preventDefault(); api.action(`gear${k}` as Action, true); }} onClick={e => { if (!e.detail) api.action(`gear${k}` as Action, true); }}>{k}</button>)}</div>;
}

const COL = ['none', '#4fd68a', '#ffb52e', '#ff4a3d'], SIDE = [[-1, 0], [0, 0], [1, 0]];
/** One arc of the sensor picture: zone 0 to 2 from left to right, ring 0 is next to the car. */
const arc = (zone: number, ring: number) => { const r = 15 + ring * 7, a = (zone - 1) * 38, p = (d: number) => `${40 + Math.sin(d * Math.PI / 180) * r * 1.25} ${46 + Math.cos(d * Math.PI / 180) * r}`; return `M${p(a - 17)}A${r * 1.25} ${r} 0 0 0 ${p(a + 17)}`; };
/** The car from above. Three arcs behind it and in front of it fill towards the car when something comes near. */
function SensorPicture({ rear, front }: { rear: number[]; front: number[] }) {
  const rings = (z: number[], flip: boolean) => <g transform={flip ? 'rotate(180 40 40)' : undefined}>{SIDE.map((_, k) => [0, 1, 2].map(i => { const zone = flip ? 2 - k : k, n = z[zone], on = n > 0 && i >= 3 - n; return <path key={`${k}${i}`} d={arc(k, i)} class={on ? 'sens-on' : 'sens-off'} style={on ? { stroke: COL[n] } : undefined} />; }))}</g>;
  return <svg class="sens" viewBox="0 0 80 88" width="80" height="88" aria-hidden="true"><g transform="translate(0 4)"><rect x="29" y="20" width="22" height="40" rx="7" class="sens-car" /><path d="M32 30h16l-2-5H34zM33 52h14l1 4H32z" fill="#0b2a33" />{rings(rear, false)}{front.some(Boolean) && rings(front, true)}</g></svg>;
}

/** Everything you need while the car is in R: the picture behind the car, and what the sensors measure. */
export function RearPanel() {
  const { api, tr, fmt, settings } = useUi(), on = useHud(h => !!h.rear), shot = useHud(h => !!h.rear?.picture) && settings.camera !== 'cockpit', sens = useHud(h => !!h.rear?.zones), rear = useHud(h => h.rear?.zones?.map(step).join('') ?? ''), front = useHud(h => h.rear?.front?.map(step).join('') ?? ''), far = useHud(h => { const m = Math.min(...(h.rear?.zones ?? [Infinity])); return Number.isFinite(m) ? Math.round(m * 10) / 10 : -1; }), side = useHud(h => { const z = h.rear?.zones; if (!z) return 1; const m = Math.min(...z); return z[1] - m < .1 ? 1 : z.indexOf(m); }), ahead = useHud(h => { const m = Math.min(...(h.rear?.front ?? [Infinity])); return Number.isFinite(m) ? Math.round(m * 10) / 10 : -1; });
  const el = useRef<HTMLDivElement>(null), old = useRef('');
  // The 3D engine draws the picture into this frame, so it has to know where the frame is.
  useEffect(() => { if (!on || !shot) return; const stop = onFrame(() => { const r = el.current?.getBoundingClientRect(); if (!r) return; const k = [r.left, r.top, r.width, r.height].map(Math.round).join(); if (k !== old.current) { old.current = k; api.rearView({ x: r.left, y: r.top, w: r.width, h: r.height }); } }); return () => { stop(); old.current = ''; api.rearView(null); }; }, [on, shot]);
  if (!on || !shot && !sens) return null; const n = (v: number) => tr('u_m', { n: fmt.num(v, 1) }).replace(' ', '\u00a0'), text = far < 0 ? tr('rear_free') : tr('rear_at', { l: tr(`rear_side_${side as 0 | 1 | 2}`), n: n(far) });
  return <section class="rear" aria-label={tr('rear_cam')}>{shot && <div class="rear-shot" ref={el} />}{sens && <div class="rear-sens"><SensorPicture rear={[...rear].map(Number)} front={[...front].map(Number)} /><p role="status"><b>{text}</b>{ahead >= 0 && <span>{tr('front_at', { n: n(ahead) })}</span>}</p></div>}</section>;
}
