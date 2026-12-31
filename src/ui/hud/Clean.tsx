import { DriveAids } from './DriveAids';
/** The drive screen of a phone: speed and limit, one arrow, a round map, pause, two pedals, and what steers. The rest comes when it is needed. */
import '../css/clean.css';
import { pressOf } from '../../core/tilt';
import { DoorKey } from '../foot/DoorKey';
import { FunHud } from '../fun/FunHud';
import { GangBar, GangFront, useGang } from '../gang/GangHud';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { CameraMode } from '../../game/api';
import { useHud, useRoadNames, useStore, useUi } from '../ctx';
import { nearly } from '../format';
import { Icon, ManeuverIcon } from '../icons';
import { Orbit } from '../Orbit';
import { BendSign, LapBox } from './Lap';
import { Edge, Life } from '../foot/Life';
import { Minimap } from './Minimap';
import { Heat, PoliceCard } from '../play/Heat';
import { TiltOffer, TiltSensor, useMotion } from './motion';
import { RadioKey, RadioTalk } from './Radio';
import { RearPanel } from './Reverse';
import { Hold, Mirror, Wheel } from './Touch';
import { RideBar } from '../story';
import { SkipAhead } from '../shifts';
import { word } from './words';

/** The standard on a phone, whatever steers. The other choice shows all keys all the time. */
export function useClean(): boolean { return useUi().settings.touchScreen === 'clean'; }
/** Capers that listen to the horn. */
const HONK = new Set(['duck', 'key', 'rescue', 'stunt', 'treasure', 'valet']);

/** True for ms after key changed to a new text. */
export function useFresh(key: string, ms: number) {
  const [gone, set] = useState('');
  useEffect(() => { set(''); const id = setTimeout(() => set(key), ms); return () => clearTimeout(id); }, [key]);
  return !!key && gone !== key;
}

type Part = () => preact.ComponentChildren;
export interface Parts { Call: Part; Photo: Part; Sand: Part; Parking: Part; Signal: Part; Held: Part; Yard: Part }
const CAMERAS: CameraMode[] = ['cockpit', 'chase', 'bonnet', 'bumper', 'top'];
const ARROW = { left: 'M1 10L10 2v5h9v6h-9v5z', right: 'M19 10L10 2v5H1v6h9v5z' };

export function Clean({ Call, Photo, Sand, Parking, Signal, Held, Yard }: Parts) {
  const { api, tr, settings, lang } = useUi(), { layout, offer, allow, listen } = useMotion(), ride = useHud(h => h.ride), yard = useHud(h => !!h.yard), honk = HONK.has(useStore(api.capers.state).id ?? '');
  const rear = useHud(h => !!h.rear?.picture || !!h.rear?.zones), lap = useHud(h => !!h.track), rules = useHud(h => !h.explore), gang = useGang(v => v.on), manual = useHud(h => h.manual), still = useHud(h => Math.abs(h.speed) < 1.5), gear = useHud(h => h.gear), belt = useHud(h => h.seatbelt), hand = useHud(h => h.handbrake);
  const [more, setMore] = useState(false), idle = useRef(0);
  const wake = () => { clearTimeout(idle.current); idle.current = window.setTimeout(() => setMore(false), 4000); };
  useEffect(() => () => clearTimeout(idle.current), []);
  const key = gear === 'D' ? 'R' : 'D';
  return <main class={`hud hud-clean cl-by-${ride ? 'none' : layout} ${settings.touchSwap ? 'hud-swap' : ''} ${yard ? 'cl-yard' : ''}`} style={{ '--ts': settings.touchScale / settings.textScale }}>
    <Orbit cls="hud-look" />
    <Edge /><TiltSensor listen={listen} />
    {gang ? <GangFront /> : <FunHud />}
    {!ride && <><Zone kind="brake" /><Zone kind="throttle" />{layout === 'wheel' ? <div class="cl-steer"><Wheel /></div> : layout === 'buttons' && <div class="cl-steer" dir="ltr"><Hold a="left" label="act_left"><Icon n="back" size={34} /></Hold><Hold a="right" label="act_right"><Icon n="chevron" size={34} /></Hold></div>}</>}
    <div class="hud-ahead"><PoliceCard />{yard ? <Yard /> : !rear && (lap ? <BendSign /> : <Arrow />)}<RearPanel /><Parking /><Plate /><Notes /><Held /><Call /><RadioTalk />{lap && <LapBox />}<Sand />{!lap && !yard && !ride && <Photo />}{offer && !ride && <TiltOffer allow={allow} />}</div>
    <div class="cl-map"><div class="cl-round"><Minimap /></div><Heat /><Life /><GangBar />{rules && <Signal />}</div>
    <div class="cl-top"><button type="button" class="tool cl-more" aria-label={word('more', lang)} aria-expanded={more} onClick={() => { setMore(!more); wake(); }}><svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2.2" /><circle cx="12" cy="12" r="2.2" /><circle cx="19" cy="12" r="2.2" /></svg></button><button type="button" class="tool" aria-label={tr('act_pause')} data-back onClick={() => api.pause()}><Icon n="pause" /></button></div>
    {more && <section class="cl-panel" dir="ltr" aria-label={word('more', lang)} onPointerDown={wake} onPointerUp={wake} onInput={wake}>
      {!rules && !ride && <><Ind side="left" /><Ind side="right" /></>}
      {!ride && <>{!yard && <Hold a="handbrake" label="act_handbrake"><Icon n="handbrake" /></Hold>}<Hold a="lights" label="act_lights"><Icon n="low" /></Hold><Hold a="horn" label="act_horn"><Icon n="horn" /></Hold><Hold a="seatbelt" label="act_seatbelt"><Icon n="belt" /></Hold></>}
      <button type="button" class="touch-btn" aria-label={tr('act_camera')} onClick={() => api.setCamera(CAMERAS[(CAMERAS.indexOf(api.settings.value.camera) + 1) % CAMERAS.length])}><Icon n="camera" /></button><RadioKey />
    </section>}
    <Speed rules={rules} by={layout} />
    {!ride && <><div class="cl-keys cl-brake-side">{rules && <Ind side="left" />}{!yard && <DoorKey />}{(hand || yard) && <Hold a="handbrake" label="act_handbrake" cls={hand ? 'cl-warn' : ''}><Icon n="handbrake" /></Hold>}{!belt && <Hold a="seatbelt" label="act_seatbelt" cls="cl-warn"><Icon n="belt" /></Hold>}</div>
    <div class="cl-keys cl-gas-side">{rules && <Ind side="right" />}{manual ? <><Hold a="gearUp" label="act_gearUp"><Icon n="plus" /></Hold><Hold a="gearDown" label="act_gearDown"><Icon n="minus" /></Hold></> : (still || yard) && <Hold a={`gear${key}`} label={`act_gear${key}`} cls="cl-gear"><b>{key}</b></Hold>}{honk && <Hold a="horn" label="act_horn"><Icon n="horn" /></Hold>}{yard && <Hold a="mirrorRight" label="act_mirrorRight"><Mirror /></Hold>}</div></>}
    {ride && <RideBar onSkip={() => api.endDrive()} />}<SkipAhead />
  </main>;
}

function Ind({ side }: { side: 'left' | 'right' }) {
  const on = useHud(h => (h.indicator === side || h.indicator === 'hazard') && h.blink), a = side === 'left' ? 'indicatorLeft' as const : 'indicatorRight' as const;
  return <Hold a={a} label={`act_${a}`} cls={`cl-ind ${on ? 'cl-lit' : ''}`}><svg viewBox="0 0 20 20" width="22" height="22" aria-hidden="true"><path d={ARROW[side]} fill="currentColor" /></svg></Hold>;
}

/** A large area under a thumb with one faint pedal. The higher the finger, the harder the press. */
function Zone({ kind }: { kind: 'throttle' | 'brake' }) {
  const { api, tr } = useUi(), el = useRef<HTMLDivElement>(null);
  const set = (v: number) => { el.current!.style.setProperty('--press', String(v)); el.current!.setAttribute('aria-valuenow', v.toFixed(2)); api.touch({ [kind]: v }); };
  // The travel of the pedal is at the bottom of the area, as long as the pedal of the screen with all keys.
  const press = (e: PointerEvent) => { const r = el.current!.getBoundingClientRect(), h = Math.min(r.height, 150); set(pressOf(r.bottom - e.clientY, h)); };
  useEffect(() => () => { api.touch({ [kind]: 0 }); }, []);
  return <div class={`cl-zone cl-${kind}`} ref={el} role="slider" aria-label={tr(kind === 'throttle' ? 'gas' : 'brake')} aria-valuemin={0} aria-valuemax={1} aria-valuenow={0} onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); press(e); }} onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) press(e); }} onPointerUp={() => set(0)} onPointerCancel={() => set(0)} onContextMenu={e => e.preventDefault()}>
    <span class="cl-sign" aria-hidden="true"><i />{kind === 'throttle' ? <svg viewBox="0 0 32 56" width="32" height="56"><path d="M9 3h14l3 47a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3z" /><path class="cl-rib" d="M11 14h10M11 24h10M11 34h10M11 44h10" /></svg> : <svg viewBox="0 0 48 40" width="48" height="40"><rect x="3" y="5" width="42" height="30" rx="7" /><path class="cl-rib" d="M11 14h26M11 20h26M11 26h26" /></svg>}</span>
  </div>;
}

/** The speed, and the limit where rules count. The game moves the picture up so that they do not stand on the car. */
function Speed({ rules, by }: { rules: boolean; by: string }) {
  const { api, tr } = useUi(), el = useRef<HTMLDivElement>(null), speed = useHud(h => Math.round(Math.abs(h.speed))), limit = useHud(h => h.limit), est = useHud(h => h.limitEstimated), over = rules && limit > 0 && speed - limit > 2;
  useEffect(() => {
    const read = () => { const r = el.current!.getBoundingClientRect(); api.hudFloor(r.width ? r.top / innerHeight : 1); };
    read(); addEventListener('resize', read); return () => { removeEventListener('resize', read); api.hudFloor(1); };
  }, [limit > 0, by]);
  return <div class="cl-low" dir="ltr" ref={el}><b class={`cl-speed ${over ? 'cl-over' : ''}`} aria-label={`${speed} ${tr('kmh')}`}>{speed}<DriveAids /></b>{limit > 0 && <span class={`limit ${est ? 'limit-est' : ''}`} aria-label={`${tr('limit')} ${limit}${est ? `, ${tr('est')}` : ''}`}><b>{limit}</b></span>}</div>;
}

/** One arrow and the distance, while there is a route. A second line only when the lane has to change now. */
function Arrow() {
  const { tr, fmt } = useUi(), state = useHud(h => !h.nav ? 'none' : h.nav.hidden ? 'hidden' : h.nav.offRoute ? 'off' : 'on'), kind = useHud(h => h.nav?.kind ?? 'straight'), dist = useHud(h => nearly(h.nav?.dist ?? 0)), exitNo = useHud(h => h.nav?.exitNo ?? 0), shift = useHud(h => h.nav?.shiftUrgent ? h.nav.shift : 0);
  if (state === 'none') return null;
  if (state !== 'on') return <section class="cl-nav sign"><Icon n={state === 'hidden' ? 'lock' : 'restart'} size={22} /><b>{tr(state === 'hidden' ? 'from_memory' : 'off_route')}</b></section>;
  return <section class="cl-nav sign" aria-live="polite" aria-label={tr(`mv_${kind}`)}><ManeuverIcon kind={kind} size={34} /><b>{fmt.dist(dist)}</b>{shift ? <small>{tr(shift < 0 ? 'move_l' : 'move_r', { n: Math.abs(shift) })}</small> : kind === 'roundabout' && exitNo > 0 && <small>{tr('mv_roundabout_n', { n: exitNo })}</small>}</section>;
}

/** Place and road, for three seconds after one of them changes. The limit stands beside the speed. */
export function Plate() {
  const district = useHud(h => h.district), raw = useHud(h => h.road), [road] = useRoadNames()(raw), key = `${district}|${road}`, on = useFresh(district || road ? key : '', 3000);
  if (!on) return null;
  return <section class="cl-plate" key={key}><span><b dir="auto">{road || district}</b>{road && <small dir="auto">{district}</small>}</span></section>;
}

/** Three seconds, longer only for a sentence that needs more to read. */
export const reading = (t: string) => Math.max(3000, Math.min(7000, t.length * 60));
/** The newest line of the instructor or of the game, else a new goal. One at a time, on top, then the road is free again. */
function Notes() {
  const { api, tr } = useUi(), id = useHud(h => h.coach[h.coach.length - 1]?.id ?? -1), notice = useHud(h => h.notice), goal = useHud(h => h.objective);
  const c = api.hud.coach.find(x => x.id === id), said = useFresh(id < 0 ? '' : String(id), reading(c?.text ?? '')), told = useFresh(notice ?? '', reading(notice ?? '')), aim = useFresh(goal ?? '', reading(goal ?? ''));
  if (c && said) return <div class={`voice voice-${c.tone}`} role="status" key={c.id}><p><b>{tr(`tone_${c.tone}`)}</b> {c.text}</p></div>;
  if (told) return <div class="voice voice-info" role="status" key={notice}><p>{notice}</p></div>;
  return aim ? <div class="voice voice-info cl-goal" role="status" key={goal}><Icon n="flag" size={16} /><p>{goal}</p></div> : null;
}
