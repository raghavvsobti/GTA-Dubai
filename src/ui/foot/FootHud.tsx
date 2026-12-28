import { useEffect, useRef, useState } from 'preact/hooks';
import { footText } from '../../game/foot/text';
import { waterText } from '../../game/waterText';
import { useHud, useRoadNames, useUi } from '../ctx';
import { FunHud } from '../fun/FunHud';
import { Plate, reading, useFresh } from '../hud/Clean';
import { Hud } from '../hud/Hud';
import { Minimap } from '../hud/Minimap';
import { GangBar, GangFront, GangPads, useGang } from '../gang/GangHud';
import { Icon } from '../icons';
import { Heat, PoliceCard } from '../play/Heat';
import { Repair } from '../cheats/CheatLine';
import { Cap, Door } from './DoorKey';

/** The screen while you play: that of the car, or that of the person on foot. */
export function OnRoad() { const on = useHud(h => !!h.foot?.on); return on ? <FootScreen /> : <Hud />; }

function FootScreen() {
  const { api, lang, tr, hands, settings } = useUi(), touch = hands === 'touch', near = useHud(h => !!h.foot?.near), dist = useHud(h => { const d = h.foot?.dist ?? 0; return d < 10 ? Math.round(d) : Math.round(d / 5) * 5; }), t = (k: Parameters<typeof footText>[0]) => footText(k, lang), { fmt } = useUi(), gang = useGang(v => v.on);
  return <main class={`hud foot ${touch ? 'foot-touch' : ''} ${settings.touchSwap ? 'foot-swap' : ''}`}>
    <div class="foot-map"><div class="map-frame"><Minimap /><Heat />{!touch && <Street />}</div><GangBar />{touch ? gang && !near && <Away /> : <Area />}</div>
    {gang ? <GangFront /> : <FunHud />}
    <div class="foot-mid"><Strength /><PoliceCard />{touch && <Plate />}<Notice /><Greeting />{touch && <Sight />}</div>
    <div class="foot-keys"><button class="tool" aria-label={t('view')} title={t('view')} onClick={() => api.foot.view()}><Icon n="camera" /></button><button class="tool" aria-label={tr('act_pause')} data-back onClick={() => api.pause()}><Icon n="pause" /></button></div>
    {!touch && <Sight />}
    <div class="foot-car"><Repair />{near ? <button type="button" class="photo-key foot-door" onClick={() => api.foot.door()}><Door /><span>{t('in')}</span><Cap a="door" /></button> : touch ? dist > 25 && !gang && <button type="button" class="foot-bring" onClick={() => api.foot.bring()}>{t('bring')}<b dir="ltr">{fmt.dist(dist)}</b></button> : <>
      <Away />{dist > 25 && !gang && <button type="button" class="foot-bring" onClick={() => api.foot.bring()}>{t('bring')}<Cap a="reset" /></button>}</>}</div>
    {touch && <><Pads /><GangPads /></>}
  </main>;
}
/** What is left of a swimmer. */
function Strength() { const { lang, fmt } = useUi(), v = useHud(h => h.foot?.power ?? -1); return v < 0 ? null : <div class={`foot-power ${v < 33 ? 'foot-tired' : ''}`} role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={v} aria-label={`${waterText('power', lang)} ${fmt.num(v)}`}><span>{waterText('power', lang)}</span><i><b style={{ width: `${v}%` }} /></i></div>; }
/** How far your car is. */
function Away() { const { lang, fmt } = useUi(), dist = useHud(h => { const d = h.foot?.dist ?? 0; return d < 10 ? Math.round(d) : Math.round(d / 5) * 5; }); return <span class="foot-dist"><i aria-hidden="true" /><span>{footText('car', lang)}</span><b dir="ltr">{fmt.dist(dist)}</b></span>; }
function Area() { const a = useHud(h => h.district); return <b class="foot-area" dir="auto">{a}</b>; }
function Street() { const { lang } = useUi(), raw = useHud(h => h.road), named = useHud(h => h.roadNamed), [road, second] = useRoadNames()(raw), o = lang === 'ar' ? 'en' : 'ar'; return road ? <section key={raw} class={`road-plate ${named ? '' : 'road-plain'}`} aria-live="polite"><b>{road}</b>{named && second && <span lang={o} dir={o === 'ar' ? 'rtl' : 'ltr'}>{second}</span>}</section> : null; }
/** On a phone a note leaves after a few seconds; what holds you stays. */
function Notice() { const { lang, hands } = useUi(), all = useHud(h => h.notice), fresh = useFresh(all ?? '', reading(all ?? '')), n = hands !== 'touch' || fresh ? all : null, held = useHud(h => !!h.foot?.held); return n || held ? <div class="voice" role="status"><Icon n={held ? 'hazard' : 'info'} size={22} /><p>{held ? footText('held', lang) : n}</p></div> : null; }
/** The words of somebody on the pavement. */
function Greeting() { const s = useHud(h => h.foot?.hello ?? ''); return s ? <p class="foot-hello" role="status" dir="auto">{s}</p> : null; }

/** What stands in front of you. The first time with a sentence about it, later the name is enough. On a phone the sentence comes on a tap, so the view stays free. */
function Sight() {
  const { api, lang, hands } = useUi(), touch = hands === 'touch', n = useHud(h => h.foot?.sight?.n ?? 0), photo = useHud(h => !!h.foot?.sight?.photo), gang = useGang(v => v.on), name = useHud(h => h.foot?.sight?.name ?? ''), text = useHud(h => h.foot?.sight?.text ?? ''), [read, setRead] = useState(0), said = useRef(new Set<number>());
  useEffect(() => { if (!n || touch) return; if (said.current.has(n)) { setRead(0); return; } said.current.add(n); setRead(n); const id = setTimeout(() => setRead(0), 14000); return () => clearTimeout(id); }, [n]);
  if (!n) return null; return <section class="foot-sight"><button type="button" class="foot-name" aria-expanded={read === n} onClick={() => setRead(read === n ? 0 : n)}><b>{name}</b><Icon n="info" size={18} /></button>{read === n && <p>{text}</p>}{photo && !gang && <button type="button" class="photo-key" onClick={() => void api.photo()}><Icon n="camera" size={20} /><span>{footText('photo', lang)}</span></button>}</section>;
}

/** Left thumb: a stick that starts where the finger comes down. Right: run. Any other finger turns the camera. */
function Pads() {
  const { api, lang, settings } = useUi(), el = useRef<HTMLDivElement>(null), from = useRef<{ id: number; x: number; y: number } | null>(null), [run, setRun] = useState(false), R = 46 * (settings.touchScale || 1);
  const go = (x: number, y: number) => { const l = Math.hypot(x, y), k = l > R ? R / l : 1, v = Math.min(1, l / R), m = v < .14 ? 0 : v / (l || 1); el.current!.style.setProperty('--x', `${x * k}px`); el.current!.style.setProperty('--y', `${y * k}px`); api.foot.stick(x * m, -y * m); };
  const end = () => { from.current = null; go(0, 0); const s = el.current!; s.dataset.on = 'false'; s.style.left = s.style.top = ''; }; useEffect(() => () => { api.foot.stick(0, 0); api.foot.run(false); }, [api]);
  return <><div class="foot-zone" role="application" aria-label={footText('stick', lang)} onPointerDown={e => { if (from.current) return; const r = e.currentTarget.getBoundingClientRect(), x = Math.max(r.left + R + 12, Math.min(r.right - R - 4, e.clientX)), y = Math.max(r.top + R + 4, Math.min(r.bottom - R - 12, e.clientY)); e.currentTarget.setPointerCapture(e.pointerId); from.current = { id: e.pointerId, x, y }; const s = el.current!; s.style.left = `${x - r.left}px`; s.style.top = `${y - r.top}px`; s.dataset.on = 'true'; go(e.clientX - x, e.clientY - y); }}
    onPointerMove={e => { const f = from.current; if (f?.id === e.pointerId) go(e.clientX - f.x, e.clientY - f.y); }} onPointerUp={e => { if (from.current?.id === e.pointerId) end(); }} onPointerCancel={e => { if (from.current?.id === e.pointerId) end(); }}>
    <div class="foot-stick" ref={el} data-on="false" style={{ '--R': `${R}px` }}><i /></div></div>
    <button type="button" class="touch-btn foot-run" data-down={run} aria-pressed={run} onContextMenu={e => e.preventDefault()} onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); setRun(true); api.foot.run(true); }} onPointerUp={() => { setRun(false); api.foot.run(false); }} onPointerCancel={() => { setRun(false); api.foot.run(false); }}>{footText('run', lang)}</button>
    <button type="button" class="touch-btn foot-run foot-jump" onContextMenu={e => e.preventDefault()} onPointerDown={() => api.foot.jump()} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') api.foot.jump(); }}>{footText('jump', lang)}</button></>;
}
