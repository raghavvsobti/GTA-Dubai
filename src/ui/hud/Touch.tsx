import { useEffect, useRef, useState } from 'preact/hooks';
import type { Action } from '../../game/api';
import { onFrame, useHud, useUi } from '../ctx';
import { Icon, type IconName } from '../icons';
import type { Key } from '../i18n';

/** Largest turn of the on-screen wheel, degrees. */
const LOCK = 135;

/** Sends a held button to the game. Works with several fingers at once. */
function Hold({ a, label, children, cls = '' }: { a: Action; label: Key; children: preact.ComponentChildren; cls?: string }) {
  const { api, tr } = useUi(), [down, set] = useState(false), send = (v: boolean) => { set(v); api.action(a, v); };
  return <button class={`touch-btn ${cls}`} data-down={down} aria-label={tr(label)} onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); send(true); }} onPointerUp={() => send(false)} onPointerCancel={() => send(false)} onContextMenu={e => e.preventDefault()}>{children}</button>;
}

/** Pedal. The higher the finger, the harder the press. */
function Pedal({ kind }: { kind: 'throttle' | 'brake' }) {
  const { api, tr } = useUi(), el = useRef<HTMLDivElement>(null);
  const press = (e: PointerEvent) => { const r = el.current!.getBoundingClientRect(), v = Math.max(.12, Math.min(1, 1 - (e.clientY - r.top - r.height * .12) / (r.height * .76))); el.current!.style.setProperty('--press', String(v)); api.touch({ [kind]: v }); };
  const lift = () => { el.current!.style.setProperty('--press', '0'); api.touch({ [kind]: 0 }); };
  return <div class={`pedal pedal-${kind}`} ref={el} role="slider" aria-label={tr(kind === 'throttle' ? 'gas' : 'brake')} aria-valuemin={0} aria-valuemax={1} aria-valuenow={0} onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); press(e); }} onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) press(e); }} onPointerUp={lift} onPointerCancel={lift}><i /><span>{tr(kind === 'throttle' ? 'gas' : 'brake')}</span></div>;
}

/** Rim that follows the finger around its centre and returns to straight when released. */
function Wheel() {
  const { api, tr } = useUi(), el = useRef<HTMLDivElement>(null), st = useRef({ turn: 0, last: 0, held: false });
  const show = () => { el.current!.style.setProperty('--turn', `${st.current.turn}deg`); api.touch({ steer: st.current.turn / LOCK }); };
  const at = (e: PointerEvent) => { const r = el.current!.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180 / Math.PI; };
  useEffect(() => onFrame(() => { const s = st.current; if (!s.held && s.turn) { s.turn = Math.abs(s.turn) < 1.5 ? 0 : s.turn * .8; show(); } }), []);
  return <div class="touch-wheel" ref={el} role="slider" aria-label={tr('wheel')} aria-valuemin={-100} aria-valuemax={100} aria-valuenow={0}
    onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); st.current.last = at(e); st.current.held = true; }}
    onPointerMove={e => { const s = st.current; if (!s.held) return; const a = at(e); let d = a - s.last; if (d > 180) d -= 360; else if (d < -180) d += 360; s.last = a; s.turn = Math.max(-LOCK, Math.min(LOCK, s.turn + d)); show(); }}
    onPointerUp={() => { st.current.held = false; }} onPointerCancel={() => { st.current.held = false; }}>
    <svg viewBox="0 0 160 160" aria-hidden="true"><circle cx="80" cy="80" r="68" fill="none" stroke="#0b2a33" stroke-opacity=".75" stroke-width="20" /><circle cx="80" cy="80" r="68" fill="none" stroke="#eef2ea" stroke-width="2" opacity=".75" /><path d="M13 76h44a24 24 0 0 1 46 0h44v12h-46L88 104v43H72v-43L59 88H13z" fill="#0b2a33" fill-opacity=".75" /><path d="M72 13h16v14H72z" fill="#f5a623" /></svg>
  </div>;
}

/** iOS asks for permission before a page may read motion, so tilt needs one tap there. */
function Tilt() {
  const { api, tr, settings } = useUi(), motion = window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> } | undefined, [ok, setOk] = useState(!motion?.requestPermission);
  useEffect(() => {
    if (!ok) return;
    const read = (e: DeviceOrientationEvent) => { const flip = (screen.orientation?.angle ?? 90) === 270 ? -1 : 1, v = (e.beta ?? 0) * flip / settings.tiltRange, dead = settings.steerDeadzone; api.touch({ steer: Math.abs(v) < dead ? 0 : Math.max(-1, Math.min(1, v)) }); };
    addEventListener('deviceorientation', read); return () => { removeEventListener('deviceorientation', read); api.touch({ steer: 0 }); };
  }, [ok, settings.tiltRange, settings.steerDeadzone]);
  return ok ? null : <button class="btn btn-go" onClick={() => void motion?.requestPermission?.().then(r => setOk(r === 'granted'))}><span>{tr('tilt_allow')}</span></button>;
}

export function Touch() {
  const { settings } = useUi(), manual = useHud(h => h.manual), rev = useHud(h => h.gear === 'R'), yard = useHud(h => !!h.yard), layout = settings.input === 'tilt' ? 'tilt' : settings.touchLayout;
  const small = (a: Action, n: IconName) => <Hold a={a} label={`act_${a}`}><Icon n={n} size={24} /></Hold>;
  return <div class="touch" dir="ltr" style={{ '--ts': settings.touchScale }}>
    <div class="touch-steer">
      {layout === 'wheel' ? <Wheel /> : layout === 'buttons' ? <div class="steer-btns"><Hold a="left" label="act_left" cls="big"><Icon n="back" size={36} /></Hold><Hold a="right" label="act_right" cls="big"><Icon n="chevron" size={36} /></Hold></div> : <Tilt />}
      <div class="touch-ind"><Hold a="indicatorLeft" label="act_indicatorLeft"><svg viewBox="0 0 20 20" width="24" height="24"><path d="M1 10L10 2v5h9v6h-9v5z" fill="currentColor" /></svg></Hold><Hold a="indicatorRight" label="act_indicatorRight"><svg viewBox="0 0 20 20" width="24" height="24"><path d="M19 10L10 2v5H1v6h9v5z" fill="currentColor" /></svg></Hold></div>
    </div>
    <div class="touch-side">{small('handbrake', 'handbrake')}{small('lights', 'low')}{small('horn', 'horn')}{small('seatbelt', 'belt')}{yard && <Hold a="mirrorRight" label="act_mirrorRight"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M2 17h4l2-3M7 6h12a2 2 0 0 1 2 2v5a3 3 0 0 1-3 3h-7a4 4 0 0 1-4-4z" /></svg></Hold>}</div>
    <div class="touch-feet">{manual ? <div class="gears">{small('gearUp', 'plus')}{small('gearDown', 'minus')}</div> : <div class="gears"><Hold a="gearDown" label="act_reverse" cls={rev ? 'touch-rev' : ''}><b class="touch-r">{rev ? 'D' : 'R'}</b></Hold></div>}<Pedal kind="brake" /><Pedal kind="throttle" /></div>
  </div>;
}
