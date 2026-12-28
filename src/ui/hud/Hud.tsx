import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { FunHud } from '../fun/FunHud';
import type { CameraMode } from '../../game/api';
import { aim, photosIn } from '../../game/photos';
import { useHud, useRoadNames, useStore, useUi } from '../ctx';
import { nearly } from '../format';
import { Icon, ManeuverIcon, SKY_ICON } from '../icons';
import { Orbit } from '../Orbit';
import { Btn, LaneStrip } from '../parts';
import { CallBar, RideBar, YardPanel } from '../story';
import { SkipAhead, ShiftPaid } from '../shifts';
import { BendSign, LapBox } from './Lap';
import { DoorKey } from '../foot/DoorKey';
import { Edge, Life } from '../foot/Life';
import { Minimap } from './Minimap';
import { GangBar, GangFront, useGang } from '../gang/GangHud';
import { Gears, RearPanel } from './Reverse';
import { usePlay } from '../play/use';
import { RadioKey, RadioTalk } from './Radio';
import { Clean, useClean } from './Clean';
import { Heat, PoliceCard } from '../play/Heat';
import { useComfort } from './comfort';
import { Touch } from './Touch';

const CAMERAS: CameraMode[] = ['cockpit', 'chase', 'bonnet', 'bumper', 'top'];

export function Hud() {
  const { api, tr, hands, settings } = useUi(), touch = hands === 'touch', ride = useHud(h => h.ride), yard = useHud(h => !!h.yard), over = useHud(h => !!h.yard?.result), rear = useHud(h => !!h.rear?.picture || !!h.rear?.zones), lap = useHud(h => !!h.track), free = useHud(h => !!h.explore), gang = useGang(v => v.on);
  const pads = touch && !ride && !over, clean = useClean(); useComfort(touch);
  if (clean && touch && !over) return <Clean Call={Call} Photo={PhotoKey} Sand={SandStop} Parking={Parking} Signal={Signal} Held={Held} Yard={Yard} />;
  return <main class={`hud ${touch ? 'hud-touch' : ''} ${pads ? 'hud-pads' : ''} ${settings.touchSwap ? 'hud-swap' : ''} ${yard ? 'hud-yard' : ''}`}>
    {!over && <Orbit cls="hud-look" />}<Edge />
    <div class="hud-ahead"><PoliceCard />{yard ? <Yard /> : !rear && (lap ? <BendSign /> : <Gantry />)}<RearPanel /><Parking /><Voice /><Held /></div>{!pads && <Call />}
    <div class="hud-map"><div class="map-frame"><Minimap /><Heat /><Road /></div><Life /><GangBar /><Where />{!pads && !yard && <Zoom />}{pads && <><Call /><RadioTalk /></>}</div>
    <div class="hud-end"><div class="hud-top">{!ride && !yard && !lap && !free && <Score />}{!ride && <RadioKey />}<button class="tool" aria-label={tr('act_camera')} onClick={() => { const c = CAMERAS[(CAMERAS.indexOf(api.settings.value.camera) + 1) % CAMERAS.length]; api.setCamera(c); }}><Icon n="camera" /></button><button class="tool" aria-label={tr('act_pause')} data-back onClick={() => api.pause()}><Icon n="pause" /></button></div>{!ride && !yard && !lap && <><DoorKey />{!gang && <PhotoKey />}</>}<SandStop />{lap ? <LapBox /> : <Task />}<Signal />{!ride && !pads && <RadioTalk />}</div>
    <Low pads={pads} />
    {gang ? <GangFront /> : <FunHud />}
    {pads && <Touch />}{ride && <RideBar onSkip={() => api.endDrive()} />}<SkipAhead />
  </main>;
}

/** Nearer and farther, held or tapped. The wheel of the mouse and the keys do the same, two fingers on a phone. */
function Zoom() {
  const { api, tr } = useUi(), key = (a: 'zoomIn' | 'zoomOut', n: 'plus' | 'minus') => <button class="tool" aria-label={tr(`act_${a}`)} onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); api.orbit(0, 0, a === 'zoomIn' ? 1.5 : -1.5); api.action(a, true); }} onPointerUp={() => api.action(a, false)} onPointerCancel={() => api.action(a, false)} onClick={e => { if (!e.detail) api.orbit(0, 0, a === 'zoomIn' ? 3 : -3); }} onContextMenu={e => e.preventDefault()}><Icon n={n} /></button>;
  return <div class="hud-zoom">{key('zoomIn', 'plus')}{key('zoomOut', 'minus')}</div>;
}

/** The bar with speed, limit and gear. In a corner with a keyboard, between the thumbs on a phone. Where it stands in front of the car, the game moves the picture up. */
function Low({ pads }: { pads: boolean }) {
  const { api } = useUi(), el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const map = el.current?.parentElement?.querySelector('.hud-map'), read = () => { const H = innerHeight; let y = 1; for (const e of [el.current, map]) { const r = e?.getBoundingClientRect(); if (r?.width && r.top > H / 2 && r.left < innerWidth / 2 + H * .24 && r.right > innerWidth / 2 - H * .24) y = Math.min(y, r.top / H); } api.hudFloor(y); };
    read(); addEventListener('resize', read); const o = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(read); for (const e of [el.current, map]) if (e) o?.observe(e);
    return () => { removeEventListener('resize', read); o?.disconnect(); api.hudFloor(1); };
  }, [pads]);
  return <div class="hud-low" ref={el}><Cluster /></div>;
}

/** The practice yard: what to do now, then the result. */
function Yard() {
  const { api, tr, fmt } = useUi(), key = useHud(h => { const y = h.yard; return y ? `${y.title}|${y.text}|${y.tries}|${y.score}|${y.at}|${Math.ceil(y.left ?? 0)}|${!!y.result}` : ''; }), y = api.hud.yard; void key;
  if (!y) return null; const r = y.result;
  if (!r) return <YardPanel yard={y} />;
  return <section class="yard-result" role="dialog" aria-label={y.title}><h2 class={r.passed ? 'yard-ok' : 'yard-no'}><Icon n={r.passed ? 'check' : 'restart'} size={28} />{tr(r.passed ? 'st_pass' : 'st_fail')}</h2>
    <ShiftPaid aed={y.pay} /><ul>{r.tasks.map((t, i) => <li key={i} class={t.passed ? '' : 'yard-no'}><b>{t.title}</b><span>{fmt.num(Math.round(t.score))}</span>{t.faults.map(f => <small key={f}>{f}</small>)}</li>)}</ul>{r.reasons.map(q => <p key={q}>{q}</p>)}
    <div class="acts"><Btn look="go" onClick={() => r.passed ? api.endDrive() : api.restart()}>{tr(r.passed ? 'st_go' : 'st_again')}</Btn>{!r.passed && <Btn look="quiet" onClick={() => api.go('menu')}>{tr('open_menu')}</Btn>}</div><small>{y.note}</small>
  </section>;
}

/** A call from a friend while you drive. */
function Call() {
  const { api } = useUi(), v = useStore(api.story.view), name = useStore(api.profile).name; if (!v.call) return null;
  return <CallBar {...v.call} who={v.call.from} name={name} look={v.state?.look} onAnswer={() => api.story.answer()} onHangUp={() => api.story.hangUp()} />;
}

/** The next decision, built like the sign over the road. */
function Gantry() {
  const { api, tr, fmt, lang } = useUi(), nav = () => api.hud.nav;
  const state = useHud(h => !h.nav ? 'none' : h.nav.hidden ? 'hidden' : h.nav.offRoute ? 'off' : 'on'), kind = useHud(h => h.nav?.kind ?? 'straight'), dist = useHud(h => nearly(h.nav?.dist ?? 0)), road = useHud(h => h.nav?.road ?? ''), exitNo = useHud(h => h.nav?.exitNo ?? 0), ref = useHud(h => h.nav?.ref ?? ''), after = useHud(h => h.nav?.after ?? '');
  const toward = useHud(h => h.nav?.toward.join('|') ?? ''), lanesKey = useHud(h => { const l = h.nav?.lanes; return l ? `${l.count}${l.good.join()}${l.exitOnly.join()}${l.trust}${l.arrows?.join('/') ?? ''}` : ''; }), own = useHud(h => h.nav?.lanes && h.nav.lanes.count === h.lanes ? h.own : -1);
  const shift = useHud(h => h.nav?.shift ?? 0), urgent = useHud(h => !!h.nav?.shiftUrgent), remaining = useHud(h => h.nav ? nearly(h.nav.remaining) : 0), eta = useHud(h => h.nav ? Math.max(1, Math.round(h.nav.eta / 60)) : 0);
  const lanes = useMemo(() => nav()?.lanes ?? null, [lanesKey]), [name, second] = useRoadNames()(road);
  // The full sign shows for four seconds after a change. Between two decisions one line is enough, near the turn it is full again.
  const fresh = `${state}|${kind}|${road}|${shift}|${dist < 400 ? 0 : dist < 1600 ? 1 : 2}`, [seen, setSeen] = useState(''), slim = seen === fresh && dist >= 400; useEffect(() => { const id = setTimeout(() => setSeen(fresh), 4000); return () => clearTimeout(id); }, [fresh]);
  if (state === 'none') return null;
  if (state !== 'on') return <section class="gantry-nav hang sign nav-plain"><Icon n={state === 'hidden' ? 'lock' : 'restart'} size={22} /><b>{tr(state === 'hidden' ? 'from_memory' : 'off_route')}</b></section>;
  const showLanes = lanes && lanes.count > 1 && dist < 1600;
  return <section class={`gantry-nav hang ${slim ? 'nav-slim' : ''}`} aria-live="polite">
    {ref && <div class="exit-tab">{tr('exit_ref', { ref })}</div>}
    <div class="sign nav-sign">
      <ManeuverIcon kind={kind} size={56} />
      <div class="nav-text"><div class="nav-dist">{fmt.dist(dist)}</div>
        <div class="nav-road"><b>{name || (exitNo ? tr('mv_roundabout_n', { n: exitNo }) : tr(`mv_${kind}`))}</b>{second && <span lang={lang === 'ar' ? 'en' : 'ar'} dir={lang === 'ar' ? 'ltr' : 'rtl'}>{second}</span>}</div>
        {kind === 'roundabout' && road && exitNo > 0 && <small>{tr('mv_roundabout_n', { n: exitNo })}</small>}{toward && <small>{tr('toward', { places: fmt.list(toward.split('|').slice(0, 3)) })}</small>}</div>
      {after && after !== 'arrive' && dist < 400 && <div class="nav-after"><small>{tr('then')}</small><ManeuverIcon kind={after} size={26} /></div>}
      <div class="nav-rest"><span>{fmt.dist(remaining)}</span><span>{fmt.time(eta * 60)}</span></div>
    </div>
    {showLanes && <div class={`nav-lanes ${urgent ? 'nav-urgent' : ''}`}><LaneStrip lanes={lanes} own={own} /><div class="nav-lane-text"><b>{shift ? tr(shift < 0 ? 'move_l' : 'move_r', { n: Math.abs(shift) }) : own >= 0 && lanes.exitOnly[own] ? tr('exit_only') : ''}</b><small class={lanes.trust === 'mapped' ? 'trust' : 'trust trust-est'}>{tr(lanes.trust === 'mapped' ? 'lanes_mapped' : 'lanes_est')}</small></div></div>}
  </section>;
}

/** Hour and weather of the game, in steps of five minutes. */
function Clock() {
  const { tr, fmt } = useUi(), at = useHud(h => Math.floor(h.clock * 12 + .001) / 12), w = useHud(h => h.weather), dark = at < 6 || at > 18.6, time = fmt.clock(Math.round(at * 3600));
  return <span class="clock" role="img" aria-label={`${time}, ${tr(`weather_${w}`)}`}><Icon n={w === 'clear' && dark ? 'moon' : SKY_ICON[w]} size={20} /><span dir="ltr">{time}</span></span>;
}
function Where() { const district = useHud(h => h.district); return <div class="where"><b><span class="here" dir="auto">{district}</span><Clock /></b></div>; }

/** The road you are on, always on screen, built like a Dubai street sign. A road without a name on the map gets a plain plate with a description. */
function Road() {
  const { lang } = useUi(), raw = useHud(h => h.road), named = useHud(h => h.roadNamed), ref = useHud(h => h.roadRef), [road, second] = useRoadNames()(raw), other = lang === 'ar' ? 'en' : 'ar';
  if (!road) return null;
  return <section key={raw} class={`road-plate ${named ? '' : 'road-plain'}`} aria-live="polite"><b>{ref && ref !== road && <><span class="ref" dir="ltr">{ref}</span> </>}{road}</b>{named && second && <span lang={other} dir={other === 'ar' ? 'rtl' : 'ltr'}>{second}</span>}</section>;
}

/** no comparison at this place */
const NONE = -1000;
function Score() {
  const { tr, fmt } = useUi(), score = useHud(h => Math.round(h.score)), graded = useHud(h => h.score >= 0);
  const best = useHud(h => h.best?.score ?? -1), diff = useHud(h => h.best?.diff ?? NONE), { w } = usePlay(); if (!graded) return null;
  // The same place on the way, never the time: a faster drive shows no plus here.
  return <div class="score"><small>{tr('score')}</small><b>{fmt.num(score)}</b>{best >= 0 && <span class="score-best" title={w('best')}><small>{w('best')} {fmt.num(Math.round(best))}</small>{diff !== NONE && <b class={diff < 0 ? 'score-less' : ''}><span aria-hidden="true" dir="ltr">{diff > 0 ? '+' : ''}{fmt.num(diff)}</span><span class="sr">{diff ? w(diff > 0 ? 'best_up' : 'best_down', { n: fmt.num(Math.abs(diff)) }) : w('best_same')}</span></b>}</span>}</div>;
}

/** Speed, limit and the lamps a driver checks on a real dashboard. */
function Cluster() {
  const { tr, api, hands } = useUi(), touch = hands === 'touch', ride = useHud(h => h.ride), manual = useHud(h => h.manual), speed = useHud(h => Math.round(Math.abs(h.speed))), limit = useHud(h => h.limit), est = useHud(h => h.limitEstimated), gear = useHud(h => h.gear), free = useHud(h => !!h.explore), over = !free && speed - limit > 2 ? speed - limit : 0;
  const ind = useHud(h => h.indicator), blink = useHud(h => h.blink), lights = useHud(h => h.lights), belt = useHud(h => h.seatbelt), hand = useHud(h => h.handbrake);
  const lamp = (side: 'left' | 'right') => <span class={`turn turn-${side} ${(ind === side || ind === 'hazard') && blink ? 'turn-on' : ''}`} aria-label={ind === side ? tr(side === 'left' ? 'act_indicatorLeft' : 'act_indicatorRight') : undefined}><svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d={side === 'left' ? 'M1 10L10 2v5h9v6h-9v5z' : 'M19 10L10 2v5H1v6h9v5z'} fill="currentColor" /></svg></span>;
  return <section class={`cluster ${limit && over > 0 ? 'cluster-over' : ''}`} dir="ltr">
    {lamp('left')}
    <div class="speed"><b>{speed}</b><small>{limit && over > 0 ? tr('over_by', { n: over }) : tr('kmh')}</small></div>
    {limit > 0 && <div class={`limit ${est ? 'limit-est' : ''}`} aria-label={`${tr('limit')} ${limit}${est ? `, ${tr('est')}` : ''}`}><b>{limit}</b>{est && <small>{tr('est')}</small>}</div>}
    {manual ? <button type="button" class="gear" aria-label={`${tr('act_reverse')}, ${gear}`} title={tr('act_reverse')} onPointerDown={e => e.preventDefault()} onClick={() => { api.action('gearDown', true); api.action('gearDown', false); }}><b>{gear}</b></button> : touch && !ride ? null : ride ? <div class="gear"><b>{gear}</b></div> : <Gears />}
    <div class="lamps">{lights !== 'off' && <span class={`lamp lamp-${lights}`} aria-label={tr(`lights_${lights}`)}><Icon n={lights} size={20} /></span>}{hand && <span class="lamp lamp-bad" aria-label={tr('handbrake')}><Icon n="handbrake" size={20} /></span>}{!belt && <span class="lamp lamp-bad" aria-label={tr('belt')}><Icon n="belt" size={20} /></span>}</div>
    {lamp('right')}
  </section>;
}

/** The car is caught: what holds it and what to press. */
function Held() { const t = useHud(h => h.stuck ?? ''); return t ? <div class="voice voice-warn" role="status"><Icon n="hazard" size={22} /><p>{t}</p></div> : null; }

const VOICE_MS = 6500;
/** The newest instructor line. The game may drop it early, and it never stays longer than VOICE_MS. */
function Voice() {
  const { api, tr } = useUi(), seen = useRef({ id: -1, at: 0 }), id = useHud(h => {
    const c = h.coach[h.coach.length - 1], s = seen.current; if (!c) return -1;
    if (c.id !== s.id) seen.current = { id: c.id, at: performance.now() }; else if (performance.now() - s.at > VOICE_MS) return -1;
    return c.id;
  }), notice = useHud(h => h.notice), c = api.hud.coach.find(x => x.id === id);
  if (!c && !notice) return null;
  return <div class={`voice voice-${c?.tone ?? 'info'}`} role="status" key={c?.id ?? notice}><Icon n={!c || c.tone === 'info' ? 'info' : c.tone === 'good' ? 'check' : c.tone === 'warn' ? 'hazard' : 'close'} size={22} /><p>{c && <b>{tr(`tone_${c.tone}`)}</b>} {c?.text ?? notice}</p></div>;
}

/** The photo stop of the drive over the sand: your picture of the sunset, or straight on to the camp. */
function SandStop() {
  const { api } = useUi(), take = useHud(h => h.sandStop?.take ?? ''), on = useHud(h => h.sandStop?.on ?? '');
  return take ? <><button type="button" class="photo-key" onClick={() => void api.photo()}><Icon n="camera" size={20} /><span>{take}</span></button><button type="button" class="photo-key" onClick={() => api.endDrive()}><Icon n="flag" size={20} /><span>{on}</span></button></> : null;
}

/** Beside one of the 99 places, while the car stands: take your own picture. Gone when you have it. */
function PhotoKey() {
  const { api, tr } = useUi(), at = useRef(0), was = useRef(0), n = useHud(h => {
    if (Math.abs(h.speed) > 1.5) return was.current = 0; const t = performance.now(); if (t - at.current < 400) return was.current; at.current = t;
    const a = aim(api.sights.list.value, { x: h.x, y: h.y, v: 0, look: h.heading }), s = a.ok || a.why === 'turn' ? a.s.n : 0; return was.current = s && !photosIn(api.profile.value.discovered).has(s) ? s : 0;
  });
  return n ? <button type="button" class="photo-key" onClick={() => void api.photo()}><Icon n="camera" size={20} /><span>{tr('x_photo')}</span></button> : null;
}
function Task() { const text = useHud(h => h.objective); return text ? <div class="task"><Icon n="flag" size={18} /><span>{text}</span></div> : null; }

function Signal() {
  const { tr, fmt } = useUi(), state = useHud(h => h.signal && h.signal.dist < 160 ? h.signal.state : ''), dist = useHud(h => h.signal ? nearly(h.signal.dist) : 0);
  if (!state) return null;
  return <div class={`signal signal-${state}`} role="status"><span class="signal-head"><i /><i /><i /></span><span><b>{tr(`sig_${state}`)}</b><small>{fmt.dist(dist)}</small></span></div>;
}

function Parking() {
  const { tr, fmt } = useUi(), on = useHud(h => !!h.parking), inside = useHud(h => !!h.parking?.inside), dist = useHud(h => Math.round((h.parking?.dist ?? 0) * 10) / 10), angle = useHud(h => Math.round(h.parking?.angle ?? 0)), hold = useHud(h => Math.round((h.parking?.hold ?? 0) * 20) * 5);
  if (!on) return null;
  return <section class={`parking ${inside ? 'parking-in' : ''}`} role="status"><svg viewBox="0 0 80 80" width="80" height="80" aria-hidden="true"><path d="M20 70V10h40v60" fill="none" stroke="currentColor" stroke-width="3" /><g transform={`translate(${40 + Math.max(-14, Math.min(14, dist * 3)) * (inside ? 0 : 1)} 40) rotate(${angle})`}><rect x="-12" y="-22" width="24" height="44" rx="6" class="parking-car" /><path d="M-7-10h14" stroke="#0b2a33" stroke-width="4" /></g></svg>
    <div>{inside ? <><b>{tr('park_in')}</b><span class="bar"><i style={{ width: `${hold}%` }} /></span></> : <><b>{dist < 100 ? tr('park_dist', { d: tr('u_m', { n: fmt.num(dist, 1) }) }) : tr('park_dist', { d: fmt.dist(dist) })}</b><small>{tr('park_angle', { n: angle })}</small></>}</div></section>;
}
